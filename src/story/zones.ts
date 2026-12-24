/** Les lieux de l'histoire : dix zones, plus le village. Une zone = un décor (LevelDef), une carte et une ambiance. */
import { bureau as meubleBureau, salle as meubleSalle } from './rooms.ts';
import type { TrackId } from '../audio/music.ts';
import { generate, T, type Dungeon, type Placed, type Room } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import { LEVELS, type LevelDef } from '../data/levels.ts';
import type { OutDef, Paint } from '../render/outdoor.ts';
import { LAMP, curb, dressPosts, fence, stall, shop, type Post, type Town } from './sites.ts';

import { land, REGIONS } from './land.ts';
export type ZoneId = 'lumignon' | 'pays' | 'pre' | 'caves' | 'bois' | 'catacombes' | 'arene' | 'forges' | 'siege' | 'biblio' | 'landes' | 'trone' | 'bougie' | 'bureau' | 'salle' | 'ventre' | 'follets' | 'pluie' | 'premier';
export interface Zone { id: ZoneId; name: string; sub: string; level: number; def: LevelDef; make: (seed: number, ch: number) => Dungeon; tune: [TrackId, TrackId, TrackId]; lvl: number; safe?: boolean; }

const DAY: OutDef['sky'] = { top: 0x3f7fd0, mid: 0x9cc8ee, low: 0xffe6b8, sun: 0xffe0a0, dir: [3.75, 0.42] }, DUSK: OutDef['sky'] = { top: 0x2c2a62, mid: 0xb8608a, low: 0xffb060, sun: 0xffa050, stars: 0.25, dir: [3.75, 0.14] }, NIGHT: OutDef['sky'] = { top: 0x070b1e, mid: 0x142448, low: 0x2c4470, sun: 0x9ab8e8, stars: 1, dir: [3.75, 0.5] }, ASH: OutDef['sky'] = { top: 0x1c1418, mid: 0x5a3230, low: 0xd06a38, sun: 0xff6a30, dir: [3.75, 0.2] };

const field = (b: LevelDef, o: Partial<LevelDef>): LevelDef => ({ ...b, wall: 'mossy_stone_wall', floor: 'monastery_stone_floor', wallTint: 0xb8b4a4, floorTint: 0xb8ac98, wallScale: 4, floorScale: 5, banner: 'banner_patternA_blue', hazard: 'water', hazardDmg: 0, sight: 60, fogH: 0.06, ...o });
const dayLight = { sun: [0xffe6bc, 1.75] as [number, number], sky: [0xa8ccff, 0x6e8040, 0.72] as [number, number, number], fog: 0x9fc0d8, rim: 0xfff0c8, env: 0.2, torch: [0xffb060, 20] as [number, number], hero: 0xfff0d8, heroK: 2.5, grade: { exposure: 1.04, tint: 0xfffaf2, shadow: 0xc4d4f4, sat: 1.0, vignette: 0.7, bloom: 0.1 } };
const nightLight = { sun: [0x9ab8f4, 1.35] as [number, number], sky: [0x4c70b4, 0x283444, 0.8] as [number, number, number], fog: 0x1c2c50, rim: 0x86b0ff, env: 0.12, torch: [0xffa048, 34] as [number, number], hero: 0xffd8a0, grade: { exposure: 1.25, tint: 0xf4f4ff, shadow: 0xa8bcf0, sat: 1.08, vignette: 1, bloom: 0.16 } };

const PRE: LevelDef = field(LEVELS[0], { ...dayLight, name: 'Le Pré aux Gelées', tag: 'Dehors', intro: 'De l’herbe, du soleil, et des choses molles qui ont faim.',
  params: { rooms: 8, size: 46, hazard: 0.5, chests: 4, sockets: 1, traps: 0, kinds: ['treasure', 'cell', 'bomber'] }, foes: [['gelee', 3], ['gelette', 4], ['champi', 3], ['loup', 1.2]], perRoom: [3, 4], power: 0.85, boss: 'reine',
  deco: [{ from: 'decor', name: 'boulder_01', scale: 0.7, w: 2, r: 0.7 }, { from: 'decor', name: 'rock_07', scale: 4, w: 3, r: 0.4 }, { from: 'props', name: 'keg', scale: 0.8, w: 0.6, r: 0.85 }],
  out: { low: 0x4f8448, high: 0x8fb45c, path: 0xb8935c, trees: 'rond', leaf: [0x2c6636, 0x8fc05a], bark: 0x6e4e34, dense: 1, grass: 5, flowers: [0xffffff, 0xffd84a, 0xf07a9a, 0x9a8cff], sky: DAY, far: 0xa9c8d8 } });
const BOIS: LevelDef = field(LEVELS[1], { ...nightLight, name: 'Le Bois aux Lanternes', tag: 'Dehors, la nuit', intro: 'Chaque lanterne a été accrochée par quelqu’un qui n’est pas revenu.',
  params: { rooms: 10, size: 50, hazard: 0.4, chests: 5, sockets: 1, traps: 0, kinds: ['treasure', 'shrine', 'shop', 'trial', 'bomber'] }, foes: [['loup', 4], ['champi', 2.4], ['follet', 2.4], ['araignee', 2], ['epouvantail', 1.6]], perRoom: [3, 5], power: 1.2, boss: 'souche',
  deco: [{ from: 'decor', name: 'root_cluster_01', scale: 0.8, w: 3, r: 0 }, { from: 'decor', name: 'boulder_01', scale: 0.8, w: 2, r: 0.8 }, { from: 'props', name: 'candle_melted', scale: 0.9, w: 2, r: 0.15, light: [0xffb060, 10, 7, 0.8] }],
  out: { low: 0x1e4636, high: 0x3c7a56, path: 0x5a5248, trees: 'rond', leaf: [0x12352e, 0x4a9a70], bark: 0x4a3a34, dense: 1.05, grass: 4, flowers: [0x7ad8ff, 0xc89aff], lamps: 0.3, sky: NIGHT, far: 0x16264a } });
const LANDES: LevelDef = field(LEVELS[4], { ...nightLight, name: 'Les Landes de Cendre', tag: 'Dehors, sans jour', intro: 'La cire coule du ciel depuis cent ans. Ici, elle a gagné.',
  sun: [0xffb080, 1.5], sky: [0xa87a80, 0x4a3430, 0.85], fog: 0x4a2420, rim: 0xff9060, hero: 0xffc890, grade: { exposure: 1.18, tint: 0xfff0e2, shadow: 0xc8b0c0, sat: 1.02, vignette: 1.05, bloom: 0.16 },
  params: { rooms: 10, size: 52, hazard: 0.9, chests: 5, sockets: 1, traps: 0, kinds: ['treasure', 'shrine', 'shop', 'trial', 'arena'] }, foes: [['molosse', 3.4], ['ciergeux', 3], ['epouvantail', 2], ['mage', 1.6], ['follet', 1.6], ['assassin', 1.5]], perRoom: [4, 6], power: 2.45, boss: 'nox', hazard: 'lava', hazardDmg: 9,
  deco: [{ from: 'decor', name: 'gothic_statue', scale: 1.25, w: 2, r: 0.8 }, { from: 'props', name: 'sword_shield_broken', scale: 0.8, w: 2, r: 0.3, y: 0.7 }, { from: 'props', name: 'candle_melted', scale: 1.4, w: 3, r: 0.3, light: [0xff9040, 12, 7, 1] }],
  out: { low: 0x6a5e66, high: 0xa89a98, path: 0xc0a898, trees: 'cire', leaf: [0, 0], bark: 0xd8c4a0, dense: 0.6, grass: 1.2, flowers: [], sky: ASH, far: 0x4c2826 } });

/** Bourg : jour, crépuscule ou nuit selon le chapitre. */
const bourg = (ch: number): LevelDef => { const night = ch === 4, dusk = ch === 3 || ch === 5; return field(LEVELS[0], { ...(night ? nightLight : dayLight), ...(dusk ? { sun: [0xffb070, 1.55], sky: [0xb890c8, 0x6a5038, 0.68], fog: 0xb07a7a, rim: 0xffc890, grade: { exposure: 1.08, tint: 0xfff0dc, shadow: 0xc4b8e4, sat: 1.12, vignette: 0.85, bloom: 0.13 } } as Partial<LevelDef> : {}),
  name: 'Lumignon', tag: 'Village', intro: 'Quarante habitants, un grand cierge, et une guilde que personne ne prend au sérieux.', params: LEVELS[0].params, foes: [], boss: '', deco: [], floor: 'stone_tiles_02', floorTint: 0xd8c8b0, floorScale: 4,
  out: { low: 0x4f8048, high: 0x8cae5c, path: 0xb8935c, trees: 'rond', leaf: [0x2c6636, 0x8aba5a], bark: 0x6e4e34, dense: 0.95, grass: 3.4, flowers: [0xffffff, 0xffd84a, 0xf07a9a], lamps: night ? 0.05 : 0, sky: night ? NIGHT : dusk ? DUSK : DAY, far: night ? 0x16264a : dusk ? 0xa87088 : 0xa9c8d8 } }); };
/** Le pays autour de Lumignon : même ciel que le village, et tous ceux qui y rôdent. */
const contree = (ch: number): LevelDef => { const b = bourg(ch); return { ...b, name: 'Le Pays des Cierges', tag: 'Dehors', intro: 'Cinq bourgs, neuf portes, et des kilomètres de mauvaises rencontres.', heroK: 4, foes: [...new Set(REGIONS.flatMap(r => r.foes))].map(f => [f, 1]), out: { ...b.out!, dense: 0.9, grass: 2.2 } }; };
const ARENE: LevelDef = field(LEVELS[1], { ...bourg(3), name: 'L’Arène du Flambeau', tag: 'Tournoi', intro: 'Trois duels. Dix villages dans les gradins. Un seul nom sur la coupe.', power: 1.5, floor: 'large_floor_tiles_02', floorTint: 0xf4e8d0, heroK: 5, sun: [0xffc890, 2.1], sky: [0xb8a8d8, 0x7a6450, 0.95] });

/** Rend une carte de donjon organique : couloirs élargis, coins de salles mangés par la forêt. */
export function wild(seed: number, p: LevelDef['params']): Dungeon {
  const d = generate(seed, p), r = new Rng(seed ^ 0x3c3c), at = (x: number, y: number) => y * d.w + x, shut = new Set(d.rooms.filter(o => ['arena', 'guardian', 'secret', 'treasure', 'trial', 'puzzle'].includes(o.kind)).map(o => o.id)), src = d.tiles.slice(), used = new Set(d.things.map(t => at(t.x, t.y)));
  for (let y = 2; y < d.h - 2; y++) for (let x = 2; x < d.w - 2; x++) { if (src[at(x, y)] !== T.WALL) continue; let way = false, bad = false; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = at(x + u, y + v); if (d.roomAt[k] >= 0) { if (shut.has(d.roomAt[k])) bad = true; } else if (src[k] === T.FLOOR) way = true; if (src[k] === T.CRACKED) bad = true; } if (way && !bad && r.chance(0.78)) d.tiles[at(x, y)] = T.FLOOR; }
  const doors = new Set(d.rooms.flatMap(o => o.doors));
  for (const o of d.rooms) { if (shut.has(o.id) || o.kind === 'exit' || o.w < 5 || o.h < 5) continue; for (const [cx, cy, sx, sy] of [[o.x, o.y, 1, 1], [o.x + o.w - 1, o.y, -1, 1], [o.x, o.y + o.h - 1, 1, -1], [o.x + o.w - 1, o.y + o.h - 1, -1, -1]]) { const n = r.int(1, o.w > 7 ? 3 : 2); for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) { const x = cx + i * sx, y = cy + j * sy, k = at(x, y); let near = used.has(k) || src[k] !== T.FLOOR; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (doors.has(at(x + u, y + v)) || (d.roomAt[at(x + u, y + v)] < 0 && src[at(x + u, y + v)] === T.FLOOR)) near = true; if (!near) d.tiles[k] = T.WALL; } } }
  d.torches = []; return d;
}


/** Le grand cierge de la place. `k` : hauteur de cire restante, elle fond au fil de l'histoire. */
function bigCandle(P: Paint, L: Paint, x: number, z: number, k: number): void {
  P.at(x, 0, z); for (const [r, y, c] of [[3.1, 0.22, 0xa89c88], [2.5, 0.44, 0xb4a894], [1.9, 0.7, 0xc0b49e]] as const) { P.tube(0, 0, y - 0.24, y, r, r, c, 20, 0.6, 0.85); P.tube(0, 0, y, y + 0.001, r, 0.01, c, 20, 1, 1); }
  const h = 0.7 + 4.4 * k; P.tube(0, 0, 0.7, h, 1.15, 1.02, 0xf2e2bc, 18, 0.72, 1.08); P.tube(0, 0, h, h - 0.12, 1.02, 0.02, 0xf8e8c0, 18, 1.15, 0.9); for (let i = 0; i < 11; i++) { const a = i * 2.39, l = 0.5 + ((i * 7) % 5) * 0.5 * k; P.tube(Math.sin(a) * 1.05, Math.cos(a) * 1.05, h - l, h + 0.04, 0.17, 0.12, 0xf8ecca, 6, 1, 1.1); } P.tube(0, 0, h - 0.1, h + 0.45, 0.06, 0.04, 0x1c1008, 6); void L;
}

export const PLACE = { x: 34, z: 34 };
/** Où se tiennent les habitants, en cases. */
export const SPOTS: Record<string, [number, number, number]> = { braise: [17, 11, 0], perle: [20, 11, 0], fulbert: [9, 15, 0.8], garance: [25, 19, -0.8], yse: [11, 21, 2], osric: [21, 22, 0.8], forge: [26, 13, 0], ruche: [12, 12, 0.6], gamin: [15, 21, 0], aurelien: [22, 15, -1.2], nox: [7, 20, 1.2], premier: [13, 14, 0.4], carte: [17, 27, 0] };

/** Les postes de Lumignon, en mètres : qui travaille où, et tourné vers quoi. */
export function lumignonTown(ch: number): Town {
  const posts: Post[] = [...shop(21, 30, 1.1, '-'), ...shop(47.5, 31, -0.5, '-'), ...(ch >= 2 ? shop(22.5, 45, 2.2, '-') : []),
    { x: 30.6, z: 23.2, rot: 0.4, k: 'balai' }, { x: 48.4, z: 27.6, rot: 0.5, k: 'forge', own: true }, { x: 53.5, z: 39.5, rot: -1.9, k: 'bois' }, { x: 19, z: 40.6, rot: -1.1, k: 'beche', own: true }, { x: 49.5, z: 41.6, rot: -2.6, k: 'beche' }, { x: 44, z: 39.6, rot: Math.PI, k: 'puits' }, { x: 45.6, z: 38, rot: -1.57, k: 'puits' },
    { x: 27.6, z: 38.4, rot: 2.18, k: 'banc' }, { x: 26.6, z: 31, rot: 1.2, k: 'banc' }, { x: 39.6, z: 41.2, rot: -2.5, k: 'banc' }, { x: 41.8, z: 28.8, rot: -0.98, k: 'banc' }, { x: 25.2, z: 23.4, rot: 0.3, k: 'table' }, { x: 25.9, z: 25.4, rot: 2.9, k: 'client' }, { x: 31.2, z: 55.4, rot: 0.25, k: 'garde', own: true }, { x: 36.8, z: 55.4, rot: -0.25, k: 'garde', own: true },
    { x: 17.4, z: 37.4, rot: -1.7, k: 'cueille' }, { x: 45.4, z: 24.8, rot: 2.6, k: 'regarde' }, { x: 34, z: 28.8, rot: 0, k: 'regarde' }];
  return { id: 'lumignon', name: 'Lumignon', x: 34, z: 34, r: 24, n: 22, posts, spots: [[34, 27], [27, 28], [41, 31.5], [28, 41], [40, 38], [34, 45], [46, 34], [22, 34], [34, 51], [25, 41], [48, 36], [45, 28], [24.5, 28.5], [36, 23.5]], beasts: [['poule', 20, 38, 3], ['poule', 20, 38, 3], ['poule', 21, 37, 3], ['chien', 36, 42, 9], ['chat', 28, 26, 6], ['mouton', 50, 44, 3], ['mouton', 48, 45, 3], ['canard', 46, 40, 3]] };
}
export function lumignon(ch: number): Dungeon {
  const w = 34, h = 32, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(0), at = (x: number, y: number) => y * w + x, pave = new Set<number>(), bare = new Set<number>(), room: Room = { id: 0, x: 1, y: 1, w: w - 2, h: h - 2, kind: 'spawn', doors: [], depth: 0 };
  const fl = (x: number, y: number, p = false) => { tiles[at(x, y)] = T.FLOOR; if (p) pave.add(at(x, y)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - 17) / 12.2, dy = (y + 0.5 - 17) / 9.4; if (dx * dx + dy * dy < 1) fl(x, y); const q = Math.hypot(x + 0.5 - 17, y + 0.5 - 17); if (q < 5.4) fl(x, y, true); }
  for (let y = 22; y < 29; y++) for (const x of [16, 17]) fl(x, y, true); for (const [x, y] of [[15, 26], [18, 26], [15, 27], [18, 27], [15, 25], [18, 25]]) fl(x, y); for (let y = 10; y < 12; y++) for (let x = 15; x < 21; x++) fl(x, y, true); for (let x = 22; x < 28; x++) fl(x, 16, true); for (let x = 7; x < 12; x++) fl(x, 17, true);
  const houses: Dungeon['houses'] = [
    { x: 14, y: 5, w: 7, h: 5, face: 0, wall: 0xe8d8b4, roof: 0xa8432e, floors: 2, sign: 'guilde' }, { x: 7, y: 9, w: 4, h: 4, face: 0, wall: 0xdcd4c0, roof: 0x4a7a6a, sign: 'soin' }, { x: 24, y: 8, w: 5, h: 4, face: 0, wall: 0xc8b89c, roof: 0x54586c, sign: 'forge' }, { x: 3, y: 14, w: 4, h: 4, face: 1, wall: 0xeadcb8, roof: 0xb0662e }, { x: 28, y: 14, w: 4, h: 4, face: 3, wall: 0xdccaa8, roof: 0x8a3a4a }, { x: 5, y: 21, w: 4, h: 4, face: 1, wall: 0xe4d4b0, roof: 0x5a7a3e }, { x: 25, y: 22, w: 5, h: 4, face: 2, wall: 0xe8dcc4, roof: 0xb8783a }, { x: 10, y: 26, w: 4, h: 3, face: 2, wall: 0xdccdb0, roof: 0x8a4a34 }, { x: 20, y: 26, w: 4, h: 3, face: 2, wall: 0xe0d0ac, roof: 0x47607a },
  ].map((o, i) => ({ ...o, lit: ch >= 4 ? i < 3 || ch > 4 : true })) as NonNullable<Dungeon['houses']>;
  for (const o of houses) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) { tiles[at(x, y)] = T.WALL; pave.delete(at(x, y)); }
  for (let y = 16; y < 18; y++) for (let x = 16; x < 18; x++) { tiles[at(x, y)] = T.WALL; pave.delete(at(x, y)); bare.add(at(x, y)); }
  const things: Placed[] = []; const lamps: NonNullable<Dungeon['lamps']> = [[34, 6.6, 34, 0xffb050, ch >= 4 ? 70 : 34, 24, 2.2]]; const L0: [number, number][] = [[24, 26], [43, 25], [25, 42], [44, 42], [31, 53]]; for (const [x, z] of L0) lamps.push([x + 0.5, 2.1, z, 0xffa850, ch >= 3 ? 22 : 7, 10, 0]);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] === T.WALL) roomAt[k] = -1;
  const town = lumignonTown(ch); return { w, h, tiles, roomAt, rooms: [room], towns: [town], spawn: { x: 17, y: 25 }, exit: { x: 17, y: 28 }, guardian: { x: 17, y: 28 }, things, torches: [], houses, pave, bare, lamps, slab: [{ c: [34, 34, 10.8, 10.8] }, { r: [32, 43, 36, 58] }, { r: [31, 20, 39, 25] }, { r: [43, 32.4, 56, 35.4] }, { r: [14, 32.6, 25, 35.6] }], paint: (P, L) => {
    curb(P, 34, 34, 10.8, 10.8); bigCandle(P, L, 34, 34, [1, 0.94, 0.86, 0.72, 0.4, 0.3][Math.min(5, ch)]); for (const [x, z] of L0) LAMP(P, L, x, z);
    stall(P, 21, 30, 1.1, 0xd8483a, 0xf4e8d0); stall(P, 47.5, 31, -0.5, 0x3a7ab8, 0xf4e8d0); if (ch >= 2) stall(P, 22.5, 45, 2.2, 0xe0a030, 0xf4e8d0);
    dressPosts(P, L, town.posts); fence(P, 44, 48, 50, 43.5); fence(P, 14, 36, 18, 41); fence(P, 38, 53, 38, 57.5); fence(P, 30, 53.5, 30, 57.5);
    // Puits
    P.at(44, 0, 38); P.tube(0, 0, 0, 0.85, 0.95, 0.9, 0x9a9284, 12, 0.6, 1); P.tube(0, 0, 0.86, 0.6, 0.72, 0.7, 0x5a564e, 12, 0.5, 0.3); P.tube(0, 0, 0.45, 0.46, 0.8, 0.01, 0x2a4a60, 12); for (const s of [-1, 1]) P.box(s * 0.85 - 0.07, 0.6, -0.07, s * 0.85 + 0.07, 2.3, 0.07, 0x5a3e26); P.quad([[-1.2, 2.1, 0.8], [1.2, 2.1, 0.8], [1.2, 2.8, 0], [-1.2, 2.8, 0]], 0xa8432e); P.quad([[1.2, 2.1, -0.8], [-1.2, 2.1, -0.8], [-1.2, 2.8, 0], [1.2, 2.8, 0]], 0xa8432e);
    // Guirlandes de fanions tendues entre les réverbères
    P.at(0, 0, 0); L.at(0, 0, 0); const cols = [0xe05a4a, 0xf0c050, 0x5aa0d8, 0x7ac060, 0xf4ecd8]; for (const [a, b] of [[L0[0], L0[1]], [L0[2], L0[0]], [L0[3], L0[1]]]) { const n = 18; for (let i = 0; i < n; i++) { const p = (k: number) => { const u = k / n; return [a[0] + (b[0] - a[0]) * u, 3.2 - Math.sin(u * 3.14) * 0.75, a[1] + (b[1] - a[1]) * u]; }, u = p(i), v = p(i + 0.62), m = p(i + 0.31); P.quad([u, v, [m[0], m[1] - 0.42, m[2]], [m[0], m[1] - 0.42, m[2]]], cols[i % 5]); } for (const e of [a, b]) P.box(e[0] - 0.05, 2.4, e[1] - 0.05, e[0] + 0.05, 3.3, e[1] + 0.05, 0x3a2a1c); }
  } };
}

/** Arène du tournoi : un ovale, des gradins, des bannières. */
export function colosse(): Dungeon {
  const w = 34, h = 34, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1), at = (x: number, y: number) => y * w + x, pave = new Set<number>(), bare = new Set<number>(), room: Room = { id: 0, x: 9, y: 11, w: 16, h: 13, kind: 'spawn', doors: [], depth: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = Math.hypot((x + 0.5 - 17) / 1.18, y + 0.5 - 17); if (q < 6.6) { tiles[at(x, y)] = T.FLOOR; pave.add(at(x, y)); roomAt[at(x, y)] = 0; } else if (q < 12.6) bare.add(at(x, y)); }
  return { w, h, tiles, roomAt, rooms: [room], spawn: { x: 17, y: 21 }, exit: { x: 17, y: 17 }, guardian: { x: 17, y: 12 }, things: [], torches: [], pave, bare, slab: [{ c: [34, 34, 15.7, 13.3] }], lamps: [[20, 3.4, 24, 0xffa850, 30, 14, 1], [48, 3.4, 24, 0xffa850, 30, 14, 1], [34, 3.8, 18, 0xffa850, 34, 16, 1.2]], paint: (P, L) => {
    const cx = 34, cz = 34, N = 44, cols = [0xd8483a, 0x3a7ab8, 0xe0a030, 0x7a5aa8, 0x5aa060, 0xe8dcc0], r = new Rng(12); P.at(0, 0, 0); L.at(0, 0, 0);
    for (let s = 0; s < 5; s++) { const R = 13.6 + s * 1.5, y = 1 + s * 0.85, front = (a: number) => Math.cos(a) > 0.55; for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, b = ((i + 1) / N) * 6.2832; if (front((a + b) / 2) && s > 0) continue; const p = (t: number, rr: number, yy: number) => [cx + Math.sin(t) * rr * 1.18, yy, cz + Math.cos(t) * rr]; P.quad([p(a, R, y - (s ? 0.85 : 1)), p(a, R, y), p(b, R, y), p(b, R, y - (s ? 0.85 : 1))], 0xb8a688, [0.6, 0.9, 0.9, 0.6]); P.quad([p(a, R, y), p(a, R + 1.5, y), p(b, R + 1.5, y), p(b, R, y)], 0xc8b698, [0.95, 0.75, 0.75, 0.95]);
      // Le public : des bustes colorés, assez pour faire une foule
      if (s > 0) for (let k = 0; k < 2; k++) if (r.chance(0.82)) { const t = a + (b - a) * (k + 0.5) / 2 + r.range(-0.015, 0.015), q = p(t, R + 0.75, y), c = r.pick(cols), hh = r.range(0.5, 0.75); P.at(q[0], y, q[2], t + Math.PI); P.box(-0.24, 0, -0.16, 0.24, hh, 0.16, c, 0.6, 1); P.box(-0.17, hh + 0.02, -0.15, 0.17, hh + 0.36, 0.17, r.pick([0xf0c8a0, 0xd8a078, 0x9a6a48, 0xe8dcc0]), 0.85, 1); P.box(-0.19, hh + 0.28, -0.18, 0.19, hh + 0.44, 0.12, r.pick([0x3a2414, 0x8a5a2a, 0xd8b060, 0x5a5a62, 0xb84a3a]), 0.8, 1); P.at(0, 0, 0); } } }
    for (const a of [2.2, 2.9, 3.5, 4.1]) { const x = cx + Math.sin(a) * 15.2, z = cz + Math.cos(a) * 13; P.at(x, 0, z, a + Math.PI); P.box(-0.09, 0, -0.09, 0.09, 5.4, 0.09, 0x4a3422); P.box(-0.75, 5, -0.05, 0.75, 5.12, 0.05, 0x4a3422); P.quad([[-0.65, 3, 0.02], [0.65, 3, 0.02], [0.65, 5, 0.02], [-0.65, 5, 0.02]], a < 3.2 ? 0xd8483a : 0xe0a030, [0.8, 0.8, 1, 1]); L.at(x, 0, z, a + Math.PI); L.quad([[-0.18, 3.7, 0.05], [0.18, 3.7, 0.05], [0, 4.6, 0.05], [0, 4.6, 0.05]], 0xffe0a0); }
  } };
}

/** Le sommet de la Bougie : une île de cire dans le ciel. */
function sommet(): Dungeon {
  const w = 32, h = 32, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1), at = (x: number, y: number) => y * w + x, bare = new Set<number>(), room: Room = { id: 0, x: 8, y: 8, w: 16, h: 16, kind: 'spawn', doors: [], depth: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (q < 7.6) { tiles[at(x, y)] = T.FLOOR; roomAt[at(x, y)] = 0; } else bare.add(at(x, y)); }
  return { w, h, tiles, roomAt, rooms: [room], spawn: { x: 16, y: 21 }, exit: { x: 16, y: 16 }, guardian: { x: 16, y: 11 }, things: [], torches: [], bare, void: true, lamps: [[32, 5, 32, 0xffc070, 22, 26, 0], [22, 2, 22, 0xffa040, 22, 12, 1.1], [42, 2, 22, 0xffa040, 22, 12, 1.1], [32, 2, 17, 0xffa040, 30, 14, 1.6]], paint: (P) => {
    P.at(32, 0, 32); P.tube(0, 0, -14, -0.3, 15.5, 16.4, 0xe8cfa0, 44, 0.25, 0.8); P.tube(0, 0, -0.3, 0.25, 16.4, 16, 0xf8e4b8, 44, 0.8, 1.05); P.tube(0, 0, 0.25, 0.02, 16, 15.2, 0xf8e8c4, 44, 1.05, 0.9); for (let i = 0; i < 40; i++) { const a = i * 2.39996, l = 2 + ((i * 13) % 9); P.tube(Math.sin(a) * 16.1, Math.cos(a) * 16.1, -l, 0.2, 0.55, 0.8, 0xf4dcae, 7, 0.45, 1); }
    for (const [x, z, k] of [[-10, -10, 1.6], [10, -10, 1.6], [0, -14.6, 2.3], [-14, 0, 1], [14, 0, 1]]) { P.tube(x, z, 0, k, 0.55, 0.48, 0xf6e6c2, 10, 0.75, 1.05); P.tube(x, z, k, k + 0.01, 0.48, 0.01, 0xfff0d0, 10); P.tube(x, z, k, k + 0.25, 0.04, 0.03, 0x20140c, 5); }
  } };
}

/** Bureau de Dame Cierge et salle machine : des décors de cinéma, une seule pièce. */
function piece(n: number, m: number): Dungeon {
  const w = n + 6, h = m + 6, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1), room: Room = { id: 0, x: 3, y: 3, w: n, h: m, kind: 'spawn', doors: [], depth: 0 }; for (let y = 3; y < 3 + m; y++) for (let x = 3; x < 3 + n; x++) { tiles[y * w + x] = T.FLOOR; roomAt[y * w + x] = 0; }
  const c = { x: 3 + (n >> 1), y: 3 + (m >> 1) }; return { w, h, tiles, roomAt, rooms: [room], spawn: c, exit: { x: 0, y: 0 }, guardian: c, things: [], torches: [], paint: n > 9 ? meubleBureau : meubleSalle, lamps: n > 9 ? [[17, 2.6, 12.6, 0xffc880, 15, 13, 0], [10, 3, 16, 0xffb060, 12, 11, 0], [24, 3, 16, 0xffb060, 12, 11, 0]] : [[15, 1.5, 12.9, 0x80c0ff, 14, 7, 0], [8, 1.6, 8, 0xffa060, 7, 6, 0], [23.4, 2.6, 7.2, 0x50ff90, 6, 6, 0], [21, 1.6, 12.8, 0x70a8e0, 5, 5, 0]] };
}
/** L’intérieur d’un coffre qui a eu faim : caisses, langue et dents. */
function ventre(seed: number): Dungeon {
  const d = piece(12, 10), r = new Rng(seed); for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) if (Math.hypot(x - 6, y - 5) > 2 && r.chance(0.36)) d.tiles[(y + 3) * d.w + x + 3] = T.BLOCK;
  d.lamps = [[18, 4, 16, 0xffb060, 26, 18, 0], [9, 2.5, 9, 0xff8a60, 12, 10, 0], [27, 2.5, 9, 0xff8a60, 16, 10, 0], [18, 2.5, 24, 0xffc050, 16, 11, 0]];
  d.paint = P => { P.at(18, 0, 16); P.box(-2.6, 0.01, -9.8, 2.6, 0.07, 9.4, 0x9a6a68, 0.7, 1); P.box(-0.12, 0.07, -9.6, 0.12, 0.1, 9.2, 0x6a4248, 0.8, 1); for (let i = 0; i < 12; i++) { const x = 7 + i * 2, h = 1.1 + ((i * 7) % 5) * 0.16; P.at(x, 0, 6.35); P.tube(0, 0, 0, h, 0.42, 0.03, 0xf4e8cc, 7, 0.6, 1.1); P.at(x, 3.4, 6.2); P.tube(0, 0, -h, 0, 0.03, 0.45, 0xf4e8cc, 7, 1.1, 0.7); } for (let i = 0; i < 10; i++) for (const x of [6.35, 29.65]) { P.at(x, 0, 7 + i * 2); P.tube(0, 0, 0, 0.9 + ((i * 5) % 4) * 0.16, 0.4, 0.03, 0xf4e8cc, 7, 0.6, 1.1); } };
  return d;
}
/** Une île ronde posée sur le vide. */
function ile(R: number, top: number, edge: number, lamp: number, more?: (P: Paint) => void): Dungeon {
  const d = sommet(), c = 16; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const i = y * d.w + x, q = Math.hypot(x + 0.5 - c, y + 0.5 - c); if (q < R) { d.tiles[i] = T.FLOOR; d.roomAt[i] = 0; d.bare!.delete(i); } else { d.tiles[i] = T.WALL; d.roomAt[i] = -1; d.bare!.add(i); } }
  const m = R * 2 + 0.8; d.spawn = { x: 16, y: 19 }; d.exit = { x: 0, y: 0 }; d.lamps = [[32, 5, 32, lamp, 24, 26, 0]]; d.paint = P => { P.at(32, 0, 32); P.tube(0, 0, -9, -0.3, m * 0.5, m, edge, 36, 0.2, 0.7); P.tube(0, 0, -0.3, 0.2, m, m - 0.3, top, 36, 0.8, 1.05); P.tube(0, 0, 0.2, 0.02, m - 0.3, m - 1, top, 36, 1.05, 0.9); more?.(P); }; return d;
}
const BUREAU: LevelDef = { ...LEVELS[3], name: 'Quelque part entre deux', tag: '', deco: [], sun: [0xffe8c0, 1.4], sky: [0xd8c8a8, 0x4a3a2c, 0.7], fog: 0x4a3c2c, fogH: 0.7, wallTint: 0xe8dcc4, floorTint: 0xe0d0b4, sight: 30, grade: { exposure: 1.12, tint: 0xfff6e2, shadow: 0xd8ccc0, sat: 0.9, vignette: 1.2, bloom: 0.18 } };
const SALLE: LevelDef = { ...LEVELS[0], name: 'La salle machine', tag: '', deco: [], wall: 'medieval_blocks_03', floor: 'slab_tiles', wallTint: 0x9aa4b4, floorTint: 0x8a94a4, sun: [0x7090c8, 0.8], sky: [0x3a4c70, 0x141820, 0.6], fog: 0x101828, fogH: 0.2, sight: 26, grade: { exposure: 1.2, tint: 0xf0f6ff, shadow: 0xa8b8e0, sat: 0.9, vignette: 1.3, bloom: 0.16 } };

const gen = (d: LevelDef) => (seed: number) => generate(seed, d.params), sauvage = (d: LevelDef) => (seed: number) => wild(seed, d.params);
export const ZONES: Record<ZoneId, Zone> = {
  pays: { id: 'pays', name: 'Le Pays des Cierges', sub: 'La route est ouverte', level: 0, def: contree(1), make: () => land(), tune: ['village', 'combat', 'boss'], lvl: 1 },
  lumignon: { id: 'lumignon', name: 'Lumignon', sub: 'Le village', level: 0, def: bourg(1), make: (_s, ch) => lumignon(ch), tune: ['village', 'combat', 'boss'], lvl: 0, safe: true },
  pre: { id: 'pre', name: 'Le Pré aux Gelées', sub: 'Dehors, plein soleil', level: 0, def: PRE, make: sauvage(PRE), tune: ['dehors', 'combat', 'boss'], lvl: 1 },
  caves: { id: 'caves', name: 'Les Caves', sub: 'Sous le village', level: 0, def: LEVELS[0], make: gen(LEVELS[0]), tune: ['donjon', 'combat', 'boss'], lvl: 3 },
  bois: { id: 'bois', name: 'Le Bois aux Lanternes', sub: 'Dehors, la nuit', level: 1, def: BOIS, make: sauvage(BOIS), tune: ['dehors', 'combat', 'boss'], lvl: 5 },
  catacombes: { id: 'catacombes', name: 'Les Catacombes', sub: 'Sous le bois', level: 1, def: LEVELS[1], make: gen(LEVELS[1]), tune: ['donjon', 'combat', 'boss'], lvl: 7 },
  arene: { id: 'arene', name: 'L’Arène du Flambeau', sub: 'Le tournoi', level: 2, def: ARENE, make: () => colosse(), tune: ['tournoi', 'tournoi', 'tournoi'], lvl: 9 },
  forges: { id: 'forges', name: 'Les Forges Englouties', sub: 'Sous la montagne', level: 2, def: LEVELS[2], make: gen(LEVELS[2]), tune: ['donjon', 'combat', 'boss'], lvl: 10 },
  siege: { id: 'siege', name: 'Lumignon, la nuit', sub: 'Le siège', level: 2, def: { ...bourg(4), name: 'La nuit sans matin', tag: 'Siège', intro: 'Le soleil ne s’est pas levé. Tout ce qui a faim marche vers la dernière lumière.', power: 1.8 }, make: () => lumignon(4), tune: ['triste', 'combat', 'boss'], lvl: 12 },
  biblio: { id: 'biblio', name: 'La Bibliothèque Noyée', sub: 'Ce que tout le monde a oublié', level: 3, def: LEVELS[3], make: gen(LEVELS[3]), tune: ['donjon', 'combat', 'boss'], lvl: 13 },
  landes: { id: 'landes', name: 'Les Landes de Cendre', sub: 'Dehors, sans jour', level: 4, def: LANDES, make: sauvage(LANDES), tune: ['dehors', 'combat', 'boss'], lvl: 15 },
  trone: { id: 'trone', name: 'Le Trône de Braise', sub: 'Le château du Roi', level: 4, def: LEVELS[4], make: gen(LEVELS[4]), tune: ['donjon', 'combat', 'boss'], lvl: 17 },
  bougie: { id: 'bougie', name: 'La Bougie', sub: 'Tout en haut', level: 4, def: { ...LANDES, name: 'La Bougie', tag: 'Le sommet du ciel', intro: 'Il n’y a jamais eu de soleil. Seulement des volontaires.', floorTint: 0xf0dcb4, heroK: 5, sun: [0xffc890, 1.3], sky: [0x8a7ab8, 0x5a3c3c, 0.7], grade: { exposure: 1.02, tint: 0xfff4e6, shadow: 0xb0a4dc, sat: 0.98, vignette: 1.05, bloom: 0.14 }, out: { ...LANDES.out!, low: 0xb8a490, high: 0xd8c8b0, path: 0xd8c8b0, dense: 0, grass: 0, sky: { top: 0x0a0a20, mid: 0x4a2a50, low: 0xff9a50, sun: 0xffc070, stars: 1, dir: [3.75, 0.35] } } }, make: () => sommet(), tune: ['triste', 'boss', 'boss'], lvl: 19 },
  bureau: { id: 'bureau', name: '', sub: '', level: 0, def: BUREAU, make: () => piece(11, 9), tune: ['triste', 'triste', 'triste'], lvl: 0, safe: true },
  salle: { id: 'salle', name: '', sub: '', level: 0, def: SALLE, make: () => piece(9, 7), tune: ['triste', 'triste', 'triste'], lvl: 0, safe: true },
  ventre: { id: 'ventre', name: 'Le Ventre du Coffre', sub: 'Il t’a mangé', level: 1, def: { ...SALLE, name: 'Le Ventre du Coffre', wallTint: 0xb88068, floorTint: 0xb08470, sun: [0xffd0a8, 1.3], sky: [0xa87868, 0x3a2420, 0.9], fog: 0x3a1414, fogH: 0.3, grade: { exposure: 1.12, tint: 0xfff0e4, shadow: 0xe0a8a0, sat: 1.06, vignette: 1.2, bloom: 0.16 } }, make: seed => ventre(seed), tune: ['tournoi', 'tournoi', 'tournoi'], lvl: 0 },
  follets: { id: 'follets', name: 'La Nuit des Follets', sub: 'Ils n’attendent que toi', level: 1, def: { ...LANDES, name: 'La Nuit des Follets', floorTint: 0x9ac8a8, fog: 0x20283c, heroK: 4, out: { ...LANDES.out!, low: 0x3e6a4c, high: 0x86b47c, sky: NIGHT } }, make: () => ile(8.4, 0x6a9a58, 0x5a4634, 0x90c8ff, P => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 16.4 - (i % 3) * 0.5; P.at(32 + Math.sin(a) * r, 0, 32 + Math.cos(a) * r, a); for (let k = 0; k < 3; k++) P.tube((k - 1) * 0.2, 0, 0, 0.6 + ((i + k) % 4) * 0.2, 0.07, 0.01, 0x8ac070, 5, 0.6, 1.2); }
    // Ronds de champignons luisants, et trois géants au bord.
    const champi = (x: number, z: number, h: number, c: number) => { P.at(x, 0, z, x * 3); P.tube(0, 0, 0, h, h * 0.16, h * 0.11, 0xe8e0d0, 6, 0.6, 1); P.tube(0, 0, h * 0.86, h, h * 0.62, h * 0.55, c, 9, 0.8, 1.6); P.tube(0, 0, h, h * 1.42, h * 0.55, h * 0.06, c, 9, 1.8, 2.8); };
    for (const [x, z, r, n, c] of [[32, 32, 3.4, 13, 0x58c8d8], [24.5, 27, 1.7, 8, 0xd88ad0], [39.5, 38, 1.9, 9, 0x8ad878], [26, 40, 1.4, 7, 0xe0b058], [39, 25, 1.5, 7, 0x58c8d8]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; champi(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.16 + (i * 7 % 5) * 0.045, c); }
    for (const [a, h, c] of [[0.6, 2.6, 0x58c8d8], [2.5, 3.3, 0xd88ad0], [3.9, 2.9, 0x58c8d8], [5.3, 2.3, 0x8ad878]]) { champi(32 + Math.sin(a) * 16.9, 32 + Math.cos(a) * 16.9, h, c); champi(32 + Math.sin(a + 0.13) * 16.4, 32 + Math.cos(a + 0.13) * 16.4, h * 0.45, c); }
  }), tune: ['titre', 'titre', 'titre'], lvl: 0 },
  pluie: { id: 'pluie', name: 'Sous la Pluie de Bombes', sub: 'Personne ne sait qui les lance', level: 1, def: { ...LANDES, name: 'Sous la Pluie de Bombes', floorTint: 0xf0dcb4, fog: 0x4a3a34, heroK: 4.5, sun: [0xffd0a0, 1.6], sky: [0xb8a0b0, 0x5a4a40, 0.9], out: { ...LANDES.out!, low: 0x9a8264, high: 0xdcc494, sky: DUSK } }, make: () => ile(6.8, 0xe0b088, 0x8a5a44, 0xffb070), tune: ['combat', 'combat', 'combat'], lvl: 0 },
  premier: { id: 'premier', name: 'Avant la première mèche', sub: 'Là où les noms s’éteignent', level: 4, def: { ...LANDES, name: 'Avant la première mèche', floorTint: 0xd8e0f4, fog: 0x20283c, heroK: 5, sun: [0xd0dcff, 1.4], sky: [0x8090c0, 0x303850, 0.9], out: { ...LANDES.out!, low: 0x6a7698, high: 0xc4d0ec, sky: NIGHT } }, make: () => { const d = ile(8.2, 0xd8def0, 0x606a88, 0xc0d4ff, P => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; P.at(32 + Math.sin(a) * 16.3, 0, 32 + Math.cos(a) * 16.3); P.tube(0, 0, 0, 1.1, 0.34, 0.3, 0xe8ecf6, 10, 0.75, 1.05); P.tube(0, 0, 1.1, 1.3, 0.04, 0.03, 0x20242c, 5); } }); d.spawn = { x: 16, y: 21 }; return d; }, tune: ['triste', 'rival', 'rival'], lvl: 19 },
};
/** Le décor du village suit le chapitre. */
export const defOf = (id: ZoneId, ch: number): LevelDef => (id === 'lumignon' ? bourg(ch) : id === 'pays' ? contree(ch) : ZONES[id].def);
