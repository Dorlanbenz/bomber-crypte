import { Rng } from './rng.ts';
import type { Town } from '../story/sites.ts';
import type { House, Paint } from '../render/outdoor.ts';

/** Taille d'une case en unités 3D. */
export const CELL = 2;

/** Alphabet hérité des cartes BomberBUT : C = mur, M = mur cassable, E = prise, P = joueur. */
export const T = { WALL: 0, FLOOR: 1, CRACKED: 2, HAZARD: 3, PILLAR: 4, BLOCK: 5 } as const;

export type RoomKind = 'spawn' | 'exit' | 'guardian' | 'combat' | 'arena' | 'treasure' | 'bomber' | 'shrine' | 'secret' | 'shop' | 'trap' | 'trial' | 'puzzle' | 'cell';

export interface Room { id: number; x: number; y: number; w: number; h: number; kind: RoomKind; doors: number[]; depth: number; }

export interface Placed { kind: string; x: number; y: number; rot: number; room: number; data?: string; }

export interface Dungeon {
  /** Piliers bas, pour les grilles vues de haut. */
  low?: boolean;
  /** Extérieur : maisons, cases pavées, cases sans arbre, décor peint en plus. */
  /** Pays ouvert : décor dressé quartier par quartier, pour ne dessiner que les plus proches. */
  open?: boolean; /** Gros rochers des entrées de grotte (PC) : x, z, tour, taille, modèle. */ rocs?: [number, number, number, number, 'falaise' | 'falaise2' | 'rochers'][]; quartiers?: { houses: House[]; paint: (P: Paint, L: Paint) => void }[];
  houses?: House[]; pave?: Set<number>; bare?: Set<number>; paint?: (P: Paint, L: Paint) => void;
  /** Lumières fixes : x, y, z, couleur, force, portée, hauteur de flamme (0 = sans flamme). */
  lamps?: [number, number, number, number, number, number, number][];
  /** Sols pavés dehors, en mètres : ovale [x, z, rayon x, rayon z] ou allée [x0, z0, x1, z1]. */
  slab?: { c?: [number, number, number, number]; r?: [number, number, number, number] }[];
  /** Lieux habités : postes de travail, promenades, bêtes. */
  towns?: Town[];
  /** Rien autour : le vide et le ciel. */
  void?: boolean;
  w: number; h: number; tiles: Uint8Array; roomAt: Int16Array; rooms: Room[];
  spawn: { x: number; y: number }; exit: { x: number; y: number }; guardian: { x: number; y: number };
  things: Placed[]; torches: { x: number; y: number; dx: number; dy: number }[];
}

export interface DungeonParams {
  rooms: number; size: number; hazard: number; chests: number; sockets: number; traps: number; finalBoss?: boolean;
  /** Salles spéciales voulues pour l'étage, dans l'ordre de priorité. */
  kinds?: RoomKind[];
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function walkable(t: number): boolean { return t === T.FLOOR || t === T.HAZARD; }

/** Distances en cases depuis un point : le flood fill de la SAE BomberIA. */
export function floodFill(d: { w: number; h: number; tiles: Uint8Array }, sx: number, sy: number, pass: (t: number) => boolean = walkable): Int32Array {
  const dist = new Int32Array(d.w * d.h).fill(-1);
  const queue = new Int32Array(d.w * d.h);
  let head = 0, tail = 0;
  dist[sy * d.w + sx] = 0; queue[tail++] = sy * d.w + sx;
  while (head < tail) {
    const c = queue[head++]; const x = c % d.w, y = (c / d.w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h) continue;
      const n = ny * d.w + nx;
      if (dist[n] !== -1 || !pass(d.tiles[n])) continue;
      dist[n] = dist[c] + 1; queue[tail++] = n;
    }
  }
  return dist;
}

/** Construit un donjon jouable. Réessaie avec une autre graine si une contrainte n'est pas tenue. */
export function generate(seed: number, p: DungeonParams): Dungeon {
  // D'abord un plan où toutes les salles se visitent sans passer par le gardien ; à défaut, n'importe quel plan valable.
  for (let k = 0; k < 60; k++) { const d = attempt(new Rng(seed + k * 104729), p, true); if (d) return d; }
  for (let k = 0; k < 400; k++) {
    const d = attempt(new Rng(seed + k * 7919), p);
    if (d) return d;
  }
  throw new Error('Génération impossible');
}

function attempt(rng: Rng, p: DungeonParams, fair = false): Dungeon | null {
  const w = p.size, h = p.size;
  const tiles = new Uint8Array(w * h);
  const roomAt = new Int16Array(w * h).fill(-1);
  const rooms: Room[] = [];
  const at = (x: number, y: number) => y * w + x;

  // 1. Salles sans chevauchement
  const bigFirst = p.finalBoss ? [[17, 15]] : [[13, 12]];
  for (let tries = 0; tries < 900 && rooms.length < p.rooms; tries++) {
    const big = rooms.length < bigFirst.length;
    const rw = big ? bigFirst[rooms.length][0] : rng.int(6, 11);
    const rh = big ? bigFirst[rooms.length][1] : rng.int(6, 11);
    const x = rng.int(3, w - rw - 4), y = rng.int(3, h - rh - 4);
    if (rooms.some(r => x < r.x + r.w + 3 && x + rw + 3 > r.x && y < r.y + r.h + 3 && y + rh + 3 > r.y)) continue;
    rooms.push({ id: rooms.length, x, y, w: rw, h: rh, kind: 'combat', doors: [], depth: 0 });
  }
  if (rooms.length < Math.max(6, p.rooms - 3)) return null;
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { tiles[at(x, y)] = T.FLOOR; roomAt[at(x, y)] = r.id; }

  // 2. Liaisons : arbre couvrant minimal, plus quelques boucles pour l'effet labyrinthe
  const cx = (r: Room) => r.x + (r.w >> 1), cy = (r: Room) => r.y + (r.h >> 1);
  const linked = new Set([0]); const edges: [number, number][] = [];
  while (linked.size < rooms.length) {
    let best: [number, number] | null = null, bd = Infinity;
    for (const a of linked) for (const b of rooms) {
      if (linked.has(b.id)) continue;
      const dd = Math.abs(cx(rooms[a]) - cx(b)) + Math.abs(cy(rooms[a]) - cy(b));
      if (dd < bd) { bd = dd; best = [a, b.id]; }
    }
    edges.push(best!); linked.add(best![1]);
  }
  for (let i = 0; i < Math.round(rooms.length * 0.4); i++) {
    const a = rng.int(0, rooms.length - 1);
    const near = rooms.filter(r => r.id !== a && !edges.some(e => (e[0] === a && e[1] === r.id) || (e[1] === a && e[0] === r.id)))
      .sort((u, v) => Math.hypot(cx(u) - cx(rooms[a]), cy(u) - cy(rooms[a])) - Math.hypot(cx(v) - cx(rooms[a]), cy(v) - cy(rooms[a])));
    if (near[0]) edges.push([a, near[0].id]);
  }
  const dig = (x: number, y: number) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = at(x + i, y + j); if (tiles[c] === T.WALL) tiles[c] = T.FLOOR; } };
  for (const [a, b] of edges) {
    const A = rooms[a], B = rooms[b];
    let x = rng.int(A.x + 1, A.x + A.w - 3), y = rng.int(A.y + 1, A.y + A.h - 3);
    const tx = rng.int(B.x + 1, B.x + B.w - 3), ty = rng.int(B.y + 1, B.y + B.h - 3);
    let horiz = rng.chance(0.5); let run = 0;
    while (x !== tx || y !== ty) {
      dig(x, y); run++;
      if (x === tx) horiz = false; else if (y === ty) horiz = true;
      else if (run > 5 && rng.chance(0.16)) { horiz = !horiz; run = 0; }
      if (horiz) x += Math.sign(tx - x); else y += Math.sign(ty - y);
    }
    dig(x, y);
  }

  // 3. Rôles des salles
  const bossRoom = rooms[0];
  const distBoss = floodFill({ w, h, tiles }, cx(bossRoom), cy(bossRoom));
  const others = rooms.slice(1).sort((a, b) => distBoss[at(cx(b), cy(b))] - distBoss[at(cx(a), cy(a))]);
  if (others.some(r => distBoss[at(cx(r), cy(r))] < 0)) return null;
  bossRoom.kind = 'guardian';
  const spawnRoom = others[0]; spawnRoom.kind = 'spawn';
  const spawn = { x: cx(spawnRoom), y: cy(spawnRoom) };
  const distSpawn = floodFill({ w, h, tiles }, spawn.x, spawn.y);
  for (const r of rooms) r.depth = distSpawn[at(cx(r), cy(r))];
  let exitRoom: Room | null = null;
  if (!p.finalBoss) {
    exitRoom = rooms.filter(r => r.kind === 'combat').sort((a, b) => b.depth - a.depth)[0];
    exitRoom.kind = 'exit';
  }
  if (fair) {
    const B = bossRoom, shut = Uint8Array.from(tiles, (t, i) => { const x = i % w, y = (i / w) | 0; return x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h ? T.WALL : t; });
    const open = floodFill({ w, h, tiles: shut }, spawn.x, spawn.y); if (rooms.some(r => r !== B && r !== exitRoom && open[at(cx(r), cy(r))] < 0)) return null;
  }
  const free = rng.shuffle(rooms.filter(r => r.kind === 'combat'));
  const kinds: RoomKind[] = p.kinds ? [...p.kinds] : ['treasure', 'bomber', 'arena', 'shrine', 'shop'];
  if (!p.kinds) { if (p.traps > 0) kinds.push('trap'); if (rooms.length > 11) kinds.push('arena', 'treasure', 'bomber'); }
  // Il reste toujours quelques salles de simple combat
  for (const k of kinds) { if (free.length <= (p.kinds ? 2 : 3)) break; free.pop()!.kind = k; }

  // 4. Portes de chaque salle (cases de couloir juste devant)
  for (const r of rooms) {
    const seen = new Set<number>();
    for (let x = r.x - 1; x <= r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) if (x >= r.x && x < r.x + r.w && tiles[at(x, y)] === T.FLOOR) seen.add(at(x, y));
    for (let y = r.y - 1; y <= r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) if (y >= r.y && y < r.y + r.h && tiles[at(x, y)] === T.FLOOR) seen.add(at(x, y));
    r.doors = [...seen];
  }

  const things: Placed[] = [];
  const used = new Set<number>();
  const nearDoor = (r: Room, x: number, y: number, m = 2) => r.doors.some(c => Math.abs((c % w) - x) + Math.abs(((c / w) | 0) - y) <= m);
  const put = (kind: string, x: number, y: number, room: number, rot = 0, data?: string) => { things.push({ kind, x, y, rot, room, data }); used.add(at(x, y)); };

  // 5. Contenu des salles
  for (const r of rooms) {
    const inner: [number, number][] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) inner.push([x, y]);
    const center = (x: number, y: number) => Math.abs(x - cx(r)) <= 1 && Math.abs(y - cy(r)) <= 1;

    if (r.kind === 'bomber') {
      // La salle Bomberman : piliers une case sur deux et blocs cassables, comme map0.txt
      for (const [x, y] of inner) {
        const i = x - r.x, j = y - r.y;
        if (i % 2 === 1 && j % 2 === 1 && i < r.w - 1 && j < r.h - 1) tiles[at(x, y)] = T.PILLAR;
        else if (i > 0 && j > 0 && i < r.w - 1 && j < r.h - 1 && !nearDoor(r, x, y, 3) && rng.chance(0.42)) tiles[at(x, y)] = T.BLOCK;
      }
    } else if (r.w >= 9 && r.h >= 9 && r.kind !== 'spawn' && r.kind !== 'trap') {
      // Colonnes symétriques
      const mx = 2, my = 2;
      for (const [x, y] of [[r.x + mx, r.y + my], [r.x + r.w - 1 - mx, r.y + my], [r.x + mx, r.y + r.h - 1 - my], [r.x + r.w - 1 - mx, r.y + r.h - 1 - my]])
        if (!nearDoor(r, x, y, 2)) tiles[at(x, y)] = T.PILLAR;
    }

    if ((r.kind === 'combat' || r.kind === 'arena' || r.kind === 'treasure') && rng.chance(p.hazard)) {
      // Fosse, lave ou eau selon le thème : tache organique loin des portes
      const hx = rng.int(r.x + 2, r.x + r.w - 3), hy = rng.int(r.y + 2, r.y + r.h - 3);
      for (const [x, y] of inner)
        if (Math.hypot(x - hx, (y - hy) * 1.15) < rng.range(1.2, 2.3) && !center(x, y) && !nearDoor(r, x, y, 2) && tiles[at(x, y)] === T.FLOOR && x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1) tiles[at(x, y)] = T.HAZARD;
    }

    const freeCell = (edge: boolean, tries = 60): [number, number] | null => {
      for (let i = 0; i < tries; i++) {
        const [x, y] = rng.pick(inner);
        const onEdge = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1;
        if (tiles[at(x, y)] !== T.FLOOR || used.has(at(x, y)) || onEdge !== edge || nearDoor(r, x, y, 2) || center(x, y)) continue;
        return [x, y];
      }
      return null;
    };
    /** Rotation pour tourner le dos au mur le plus proche. */
    const face = (x: number, y: number) => {
      if (y === r.y) return 0; if (y === r.y + r.h - 1) return Math.PI;
      if (x === r.x) return Math.PI / 2; if (x === r.x + r.w - 1) return -Math.PI / 2;
      return rng.range(0, Math.PI * 2);
    };
    const place = (kind: string, edge: boolean, data?: string) => { const c = freeCell(edge); if (c) put(kind, c[0], c[1], r.id, edge ? face(c[0], c[1]) : rng.range(0, 6.28), data); };

    if (r.kind === 'treasure') { place('chest', true, 'rare'); place('chest', true, 'common'); if (rng.chance(0.55)) place('mimic', true); }
    if (r.kind === 'trial') put('gong', cx(r), cy(r), r.id, 0.7);
    if (r.kind === 'cell') put('cell', cx(r), cy(r), r.id, 0.7);
    if (r.kind === 'puzzle') { let n = 0; for (const [x, y] of rng.shuffle([[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]])) if (n < 3 && tiles[at(x, y)] === T.FLOOR && !used.has(at(x, y))) { put('seal', x, y, r.id); n++; } for (; n < 3; n++) place('seal', false); }
    if (r.kind === 'shrine') put('shrine', cx(r), cy(r), r.id);
    if (r.kind === 'shop') put('merchant', cx(r), cy(r), r.id);
    if (r.kind === 'arena') place('chest', true, 'rare');
    if (r.kind === 'trap') { place('chest', true, 'rare'); for (const [x, y] of inner) if (tiles[at(x, y)] === T.FLOOR && !used.has(at(x, y)) && !nearDoor(r, x, y, 1) && (x + y) % 2 === 0 && rng.chance(0.55)) put('spikes', x, y, r.id, 0, String((x + y) % 4)); }
    if (r.kind === 'bomber') { let n = 0; for (const [x, y] of rng.shuffle([...inner])) { if (n >= 1 + (p.sockets > 2 ? 1 : 0)) break; if ((x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1) && tiles[at(x, y)] === T.FLOOR && !nearDoor(r, x, y, 3) && !used.has(at(x, y))) { put('socket', x, y, r.id, face(x, y)); n++; } } }
    if (r.kind !== 'spawn' && r.kind !== 'shop') {
      const props = rng.int(3, 6);
      for (let i = 0; i < props; i++) place(rng.weighted([['barrel', 4], ['crate', 3], ['vase', 3], ['powder', 1.8]] as const), rng.chance(0.75));
    }
    const decos = r.kind === 'bomber' ? 1 : rng.int(3, 6);
    for (let i = 0; i < decos; i++) place('deco', true);
    if (r.kind === 'combat' && rng.chance(0.3)) place('chest', true, 'common');
  }

  // 6. Salles secrètes derrière un mur fissuré : il faut une bombe
  let secrets = 0;
  for (let tries = 0; tries < 500 && secrets < 2 + (p.chests > 5 ? 1 : 0); tries++) {
    const sw = rng.int(3, 4), sh = rng.int(3, 4);
    const x = rng.int(2, w - sw - 3), y = rng.int(2, h - sh - 3);
    let ok = true;
    for (let j = -1; j <= sh && ok; j++) for (let i = -1; i <= sw && ok; i++) if (tiles[at(x + i, y + j)] !== T.WALL) ok = false;
    if (!ok) continue;
    // Jamais derrière un coffre ou un meuble : il barrerait la salle secrète pour de bon.
    const open = (a: number, b: number) => tiles[at(a, b)] === T.FLOOR && !used.has(at(a, b));
    const links: number[] = [];
    for (let i = 0; i < sw; i++) { if (open(x + i, y - 2)) links.push(at(x + i, y - 1)); if (open(x + i, y + sh + 1)) links.push(at(x + i, y + sh)); }
    for (let j = 0; j < sh; j++) { if (open(x - 2, y + j)) links.push(at(x - 1, y + j)); if (open(x + sw + 1, y + j)) links.push(at(x + sw, y + j)); }
    if (!links.length) continue;
    const id = rooms.length;
    rooms.push({ id, x, y, w: sw, h: sh, kind: 'secret', doors: [], depth: 0 });
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { tiles[at(x + i, y + j)] = T.FLOOR; roomAt[at(x + i, y + j)] = id; }
    tiles[rng.pick(links)] = T.CRACKED;
    put('chest', x + (sw >> 1), y + (sh >> 1), id, 0, 'epic');
    put('gold', x, y, id); if (rng.chance(0.6)) put('gold', x + sw - 1, y + sh - 1, id);
    secrets++;
  }
  if (secrets === 0) return null;

  // 7. Vérification : sans bombe, spawn, gardien et sortie restent reliés
  const reach = floodFill({ w, h, tiles }, spawn.x, spawn.y, t => t === T.FLOOR);
  const okAt = (x: number, y: number) => reach[at(x, y)] >= 0;
  if (!okAt(cx(bossRoom), cy(bossRoom)) || (exitRoom && !okAt(cx(exitRoom), cy(exitRoom)))) return null;
  for (const r of rooms) if (r.kind !== 'secret' && r.kind !== 'bomber' && !okAt(cx(r), cy(r))) return null;

  // 8. Torches : régulières sur les murs, orientées vers le sol
  const torches: Dungeon['torches'] = [];
  const cand: { x: number; y: number; dx: number; dy: number }[] = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (tiles[at(x, y)] !== T.WALL) continue;
    for (const [dx, dy] of DIRS) if (tiles[at(x + dx, y + dy)] === T.FLOOR) cand.push({ x, y, dx, dy });
  }
  // Caméra de biais : seules les faces tournées vers +x et +y se voient
  const vu = (c: { dx: number; dy: number }) => (c.dy === 1 || c.dx === 1 ? 1 : 0);
  rng.shuffle(cand);
  for (const c of cand) if (vu(c) && !torches.some(t => Math.hypot(t.x - c.x, t.y - c.y) < 5.2)) torches.push(c);

  return {
    w, h, tiles, roomAt, rooms, spawn,
    exit: exitRoom ? { x: cx(exitRoom), y: cy(exitRoom) } : { x: cx(bossRoom), y: cy(bossRoom) },
    guardian: { x: cx(bossRoom), y: cy(bossRoom) }, things, torches,
  };
}

/** Ligne de vue sur la grille (parcours pas à pas). */
export function lineOfSight(d: { w: number; tiles: Uint8Array }, x0: number, y0: number, x1: number, y1: number): boolean {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5);
  for (let i = 1; i < n; i++) {
    const x = Math.floor(x0 + ((x1 - x0) * i) / n), y = Math.floor(y0 + ((y1 - y0) * i) / n);
    if (!walkable(d.tiles[y * d.w + x])) return false;
  }
  return true;
}

/** Cases touchées par une bombe en croix, arrêtée par les murs (règle BomberBUT). */
export function blastCells(d: { w: number; h: number; tiles: Uint8Array }, x: number, y: number, range: number): { x: number; y: number; step: number }[] {
  const out = [{ x, y, step: 0 }];
  for (const [dx, dy] of DIRS) for (let i = 1; i <= range; i++) {
    const nx = x + dx * i, ny = y + dy * i;
    if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h) break;
    const t = d.tiles[ny * d.w + nx];
    if (t === T.WALL || t === T.PILLAR) break;
    out.push({ x: nx, y: ny, step: i });
    if (t === T.CRACKED || t === T.BLOCK) break;
  }
  return out;
}
