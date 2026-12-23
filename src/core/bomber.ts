import { blastCells, T, walkable } from './dungeon.ts';

/** Cerveau des poseurs de l'Arène des bombes. Aucun lien avec le rendu : une grille, des bombes, une décision. */
export interface Board { w: number; h: number; tiles: Uint8Array; }
/** Une bombe posée, ou un bloc qui va tomber (range 0), et le temps qu'il lui reste. */
export interface Charge { cell: number; range: number; left: number; }
export interface Me { cell: number; step: number; bombs: number; range: number; fuse: number; }
export interface Move { to: number; bomb: boolean; why: 'fuir' | 'poser' | 'prendre' | 'casser' | 'chasser' | 'attendre'; }

const reach = (b: Board, c: Charge): number[] => blastCells(b, c.cell % b.w, Math.floor(c.cell / b.w), c.range).map(q => q.y * b.w + q.x);

/** Instant de l'explosion sur chaque case, réactions en chaîne comprises. Infinity : la case est sûre. */
export function dangers(b: Board, charges: Charge[]): Float64Array {
  const D = new Float64Array(b.w * b.h).fill(Infinity), open = charges.map(c => ({ c, t: c.left, cells: reach(b, c) }));
  while (open.length) {
    let k = 0; for (let i = 1; i < open.length; i++) if (open[i].t < open[k].t) k = i;
    const [q] = open.splice(k, 1); for (const i of q.cells) { D[i] = Math.min(D[i], q.t); if (q.c.range) for (const o of open) if (o.c.cell === i && o.c.range) o.t = Math.min(o.t, q.t + 0.07); }
  }
  return D;
}

/** Parcours en largeur dans le temps : on ne traverse jamais une case au moment où elle explose. */
export function search(b: Board, from: number, step: number, D: Float64Array, blocked: Set<number>): { dist: Map<number, number>; prev: Map<number, number> } {
  const dist = new Map([[from, 0]]), prev = new Map<number, number>(), q = [from];
  for (let k = 0; k < q.length; k++) {
    const c = q[k], n = dist.get(c)! + 1;
    for (const i of [c + 1, c - 1, c + b.w, c - b.w]) {
      if (dist.has(i) || !walkable(b.tiles[i]) || blocked.has(i)) continue; const t = D[i]; if (t > (n - 1) * step - 0.3 && t < (n + 0.5) * step + 0.2) continue;
      dist.set(i, n); prev.set(i, c); q.push(i);
    }
  }
  return { dist, prev };
}

const first = (prev: Map<number, number>, from: number, to: number): number => { let c = to; while (prev.has(c) && prev.get(c) !== from) c = prev.get(c)!; return c; };

/** Ce que rapporterait une bombe ici : caisses cassées et adversaires touchés. */
export function worth(b: Board, cell: number, range: number, foes: number[]): number {
  let v = 0; for (const i of reach(b, { cell, range, left: 0 })) { if (b.tiles[i] === T.BLOCK) v += 2; if (foes.includes(i)) v += 5; } return v;
}

/** Une décision. `bold` va de 0 (prudent) à 1 (il chasse), `rnd` rend les adversaires moins prévisibles. */
export function plan(b: Board, me: Me, charges: Charge[], foes: number[], prizes: number[], bold = 0.5, rnd: () => number = Math.random): Move {
  const D = dangers(b, charges), blocked = new Set(charges.filter(c => c.range).map(c => c.cell)), S = search(b, me.cell, me.step, D, blocked);
  if (D[me.cell] < Infinity) {
    let best = me.cell, bs = -Infinity;
    for (const [c, n] of S.dist) { const s = D[c] === Infinity ? 1000 - n * 10 + rnd() : D[c] - n; if (s > bs) { bs = s; best = c; } }
    return { to: first(S.prev, me.cell, best), bomb: false, why: 'fuir' };
  }
  const v = me.bombs > 0 && !blocked.has(me.cell) ? worth(b, me.cell, me.range, foes) : 0;
  if (v > 0) {
    const all = [...charges, { cell: me.cell, range: me.range, left: me.fuse }], D2 = dangers(b, all), S2 = search(b, me.cell, me.step, D2, blocked);
    // Jamais de bombe sans sortie : il faut une case sûre à portée, avec de la marge
    for (const [c, n] of S2.dist) if (n && D2[c] === Infinity && n * me.step < me.fuse - 0.5) return { to: me.cell, bomb: true, why: 'poser' };
  }
  let best = me.cell, bs = -Infinity, why: Move['why'] = 'attendre';
  for (const [c, n] of S.dist) {
    if (D[c] < Infinity) continue; const p = prizes.includes(c) ? 9 : 0, w = me.bombs > 0 && n ? worth(b, c, me.range, foes) * (0.7 + bold * 0.6) : 0;
    let near = 99; for (const f of foes) near = Math.min(near, Math.abs(f % b.w - c % b.w) + Math.abs(Math.floor(f / b.w) - Math.floor(c / b.w)));
    const s = p + Math.min(w, 8) - n * 0.55 - near * 0.25 * bold + rnd() * 0.4; if (s > bs) { bs = s; best = c; why = p ? 'prendre' : w ? 'casser' : c === me.cell ? 'attendre' : 'chasser'; }
  }
  return { to: first(S.prev, me.cell, best), bomb: false, why };
}

/** Ordre de chute des murs en fin de manche : une spirale vers le centre, qui laisse un carré libre. */
export function spiral(x0: number, y0: number, w: number, h: number, keep: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []; let a = x0, b = y0, c = x0 + w - 1, d = y0 + h - 1;
  while (c - a + 1 > keep && d - b + 1 > keep) {
    for (let x = a; x <= c; x++) out.push({ x, y: b }); for (let y = b + 1; y <= d; y++) out.push({ x: c, y });
    for (let x = c - 1; x >= a; x--) out.push({ x, y: d }); for (let y = d - 1; y > b; y--) out.push({ x: a, y }); a++; b++; c--; d--;
  }
  return out;
}
