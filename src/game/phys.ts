import { CELL, T, walkable, type Dungeon } from '../core/dungeon.ts';

export interface Disc { x: number; z: number; r: number; }
export const cellOf = (v: number): number => Math.floor(v / CELL);
export const mid = (c: number): number => (c + 0.5) * CELL;

/** Collisions : murs en cases, meubles en cercles, barrières ajoutées en cours de partie. */
export class Grid {
  d: Dungeon; gates = new Set<number>(); private near: Disc[][];
  constructor(d: Dungeon, discs: Disc[]) { this.d = d; this.near = Array.from({ length: d.w * d.h }, () => []); discs.forEach(c => this.add(c)); }
  private cells(c: Disc): number[] { const o: number[] = []; for (let y = cellOf(c.z - c.r - 1.6); y <= cellOf(c.z + c.r + 1.6); y++) for (let x = cellOf(c.x - c.r - 1.6); x <= cellOf(c.x + c.r + 1.6); x++) if (x >= 0 && y >= 0 && x < this.d.w && y < this.d.h) o.push(y * this.d.w + x); return o; }
  add(c: Disc): Disc { for (const i of this.cells(c)) this.near[i].push(c); return c; }
  remove(c: Disc): void { for (const i of this.cells(c)) { const l = this.near[i], k = l.indexOf(c); if (k >= 0) l.splice(k, 1); } }
  idx(x: number, z: number): number { const cx = cellOf(x), cy = cellOf(z); return cx < 0 || cy < 0 || cx >= this.d.w || cy >= this.d.h ? -1 : cy * this.d.w + cx; }
  tile(x: number, z: number): number { const i = this.idx(x, z); return i < 0 ? T.WALL : this.d.tiles[i]; }
  solidCell(cx: number, cy: number): boolean { if (cx < 0 || cy < 0 || cx >= this.d.w || cy >= this.d.h) return true; const i = cy * this.d.w + cx; return !walkable(this.d.tiles[i]) || this.gates.has(i); }
  solid(x: number, z: number): boolean { return this.solidCell(cellOf(x), cellOf(z)); }
  /** Déplace un disque et le fait glisser le long des obstacles. Renvoie vrai s'il a touché quelque chose. */
  move(p: { x: number; z: number }, r: number, dx: number, dz: number, ghost = false): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.35)); let hit = false;
    for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; if (ghost) { p.x = Math.max(2, Math.min(this.d.w * CELL - 2, p.x)); p.z = Math.max(2, Math.min(this.d.h * CELL - 2, p.z)); } else if (this.push(p, r)) hit = true; } return hit;
  }
  /** Meubles puis murs, en trois passes : le mur a toujours le dernier mot, sinon un coffre peut enfoncer un corps dans la paroi. */
  push(p: { x: number; z: number }, r: number): boolean { let hit = false; for (let k = 0; k < 3 && this.pass(p, r); k++) hit = true; return hit; }
  private pass(p: { x: number; z: number }, r: number): boolean {
    let hit = false; const i = this.idx(p.x, p.z); if (i >= 0) for (const c of this.near[i]) { const ex = p.x - c.x, ez = p.z - c.z, l = Math.hypot(ex, ez), m = c.r + r; if (l < m - 1e-4 && l > 1e-5) { p.x = c.x + (ex / l) * m; p.z = c.z + (ez / l) * m; hit = true; } }
    const cx = cellOf(p.x), cy = cellOf(p.z);
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (!this.solidCell(x, y)) continue; const x0 = x * CELL, z0 = y * CELL, qx = Math.max(x0, Math.min(x0 + CELL, p.x)), qz = Math.max(z0, Math.min(z0 + CELL, p.z)); let ex = p.x - qx, ez = p.z - qz; const l = Math.hypot(ex, ez);
      if (l >= r - 1e-4) continue; hit = true; if (l < 1e-5) { ex = p.x - mid(x); ez = p.z - mid(y); if (Math.abs(ex) > Math.abs(ez)) p.x = mid(x) + Math.sign(ex || 1) * (CELL / 2 + r); else p.z = mid(y) + Math.sign(ez || 1) * (CELL / 2 + r); } else { p.x = qx + (ex / l) * r; p.z = qz + (ez / l) * r; }
    }
    return hit;
  }
  /** Ligne libre pour un corps de rayon r (projectiles, poursuite en ligne droite). */
  clear(x0: number, z0: number, x1: number, z1: number, floorOnly = false): boolean {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 0.5); for (let i = 1; i < n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; if (this.solid(x, z) || (floorOnly && this.tile(x, z) === T.HAZARD)) return false; } return true;
  }
  /** Case dégagée la plus proche : ni mur, ni porte, ni meuble autour. Un coffre posé là ne ferme jamais un passage. */
  roomy(x: number, z: number): { x: number; z: number } {
    const cx = cellOf(x), cy = cellOf(z); let best = 1e9, o: { x: number; z: number } | null = null;
    for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) {
      const a = cx + u, b = cy + v, e = Math.hypot(mid(a) - x, mid(b) - z); if (e >= best || this.solidCell(a, b) || !this.clear(x, z, mid(a), mid(b))) continue; let ok = true;
      for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) if (this.solidCell(a + i, b + j) || this.d.tiles[(b + j) * this.d.w + a + i] !== T.FLOOR) ok = false;
      if (!ok || this.near[b * this.d.w + a].some(c => Math.hypot(c.x - mid(a), c.z - mid(b)) < c.r + 1.5)) continue; best = e; o = { x: mid(a), z: mid(b) };
    }
    return o ?? this.free(x, z, 0.9);
  }
  field(x: number, z: number): Int32Array {
    const { w, h, tiles } = this.d, out = new Int32Array(w * h).fill(-1), s = cellOf(z) * w + cellOf(x); if (s < 0 || s >= out.length) return out;
    // Parcours par coût croissant : une case occupée par un meuble coûte 5 pas, on la contourne donc quand c'est possible.
    const q: number[][] = [[s]]; const cost = new Int32Array(w * h).fill(1e9); cost[s] = 0;
    for (let k = 0; k < q.length; k++) for (const i of q[k] ?? []) { if (out[i] >= 0) continue; out[i] = k; for (const o of [1, -1, w, -w]) { const j = i + o; if (tiles[j] !== T.FLOOR || out[j] >= 0) continue; const x2 = mid(j % w), z2 = mid(Math.floor(j / w)); const c = k + (this.near[j].some(c => c.r > 0.35 && Math.abs(c.x - x2) < 0.8 && Math.abs(c.z - z2) < 0.8) ? 5 : 1); if (c < cost[j]) { cost[j] = c; (q[c] ??= []).push(j); } } }
    return out;
  }
  /** Point libre le plus proche, pour ne jamais faire apparaître un corps dans un mur. */
  free(x: number, z: number, r = 0.6): { x: number; z: number } {
    const p = { x, z }; if (this.tile(x, z) !== T.FLOOR || this.solid(x, z)) { const cx = cellOf(x), cy = cellOf(z); let best = 1e9; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { if (this.solidCell(cx + u, cy + v) || this.d.tiles[(cy + v) * this.d.w + cx + u] !== T.FLOOR) continue; const e = u * u + v * v; if (e < best) { best = e; p.x = mid(cx + u); p.z = mid(cy + v); } } } this.push(p, r); return p;
  }
}
