/** La carte du pays : une seule grande vallée, toujours la même, avec ses bourgs, ses routes et les vraies entrées des lieux de l'histoire. */
import { CELL, floodFill, T, type Dungeon, type Room } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import type { Paint } from '../render/outdoor.ts';
import { LAMP, curb, dressPosts, fence, stall, shop, type Post, type Town } from './sites.ts';
import type { ZoneId } from './zones.ts';

const W = 136, H = 136, EDGE = 7;
const M = (c: number): number => (c + 0.5) * CELL;

/** Une entrée : la case où l'on se tient, et le côté où se dresse la façade (angle, 0 = au sud). */
export interface Porte { id: ZoneId; x: number; y: number; a: number; look: 'arche' | 'grotte' | 'crypte' | 'arene' | 'ruine' | 'fort'; }
const N = Math.PI, E = Math.PI / 2, O = -Math.PI / 2;
export const PORTES: Porte[] = [
  { id: 'pre', x: 44, y: 18, a: N, look: 'arche' }, { id: 'caves', x: 92, y: 17, a: N, look: 'grotte' }, { id: 'bois', x: 13, y: 74, a: O, look: 'arche' }, { id: 'catacombes', x: 44, y: 86, a: O, look: 'crypte' },
  { id: 'arene', x: 92, y: 73, a: E, look: 'arene' }, { id: 'forges', x: 18, y: 119, a: O, look: 'grotte' }, { id: 'biblio', x: 122, y: 76, a: E, look: 'ruine' }, { id: 'landes', x: 70, y: 124, a: 0, look: 'arche' }, { id: 'trone', x: 118, y: 119, a: E, look: 'fort' },
];
/** Les régions : qui rôde, à quelle force, et ce qu'on y ramasse. La plus proche l'emporte. */
export interface Region { x: number; y: number; name: string; power: number; lvl: number; foes: string[]; bag: string; }
export const REGIONS: Region[] = [
  { x: 48, y: 26, name: 'Les Prés Hauts', power: 0.85, lvl: 1, foes: ['gelee', 'gelette', 'gelette', 'champi'], bag: 'gelee' },
  { x: 94, y: 26, name: 'Les Roches Grises', power: 1, lvl: 3, foes: ['minion', 'minion', 'archer', 'gelee'], bag: 'os' },
  { x: 68, y: 44, name: 'La Vallée', power: 0.95, lvl: 3, foes: ['gelee', 'loup', 'minion', 'champi'], bag: 'gelee' },
  { x: 16, y: 68, name: 'L’Orée du Bois', power: 1.2, lvl: 5, foes: ['loup', 'loup', 'araignee', 'follet', 'epouvantail'], bag: 'champi' },
  { x: 46, y: 86, name: 'Les Tertres', power: 1.35, lvl: 7, foes: ['minion', 'warrior', 'archer', 'ghost'], bag: 'os' },
  { x: 92, y: 88, name: 'La Plaine du Flambeau', power: 1.5, lvl: 8, foes: ['loup', 'warrior', 'archer', 'bomber'], bag: 'champi' },
  { x: 22, y: 118, name: 'Le Pied des Monts', power: 1.8, lvl: 10, foes: ['molosse', 'bomber', 'warrior', 'golem'], bag: 'fer' },
  { x: 120, y: 74, name: 'La Rive Noyée', power: 1.9, lvl: 11, foes: ['ghost', 'mage', 'assassin', 'minion'], bag: 'miel' },
  { x: 72, y: 118, name: 'La Lisière de Cendre', power: 2.2, lvl: 13, foes: ['molosse', 'ciergeux', 'epouvantail', 'mage'], bag: 'cendre' },
  { x: 114, y: 114, name: 'Les Marches du Trône', power: 2.5, lvl: 15, foes: ['warrior', 'assassin', 'mage', 'ciergeux'], bag: 'cendre' },
];
export const regionAt = (cx: number, cy: number): Region => { let b = REGIONS[0], m = 1e9; for (const r of REGIONS) { const d = Math.hypot(r.x - cx, r.y - cy); if (d < m) { m = d; b = r; } } return b; };

/** Les bourgs. `ring` : rayon du cercle de maisons ; `sell` : ce que vendent les étals de la place. */
interface Bourg { id: string; name: string; x: number; y: number; r: number; place: number; houses: number; n: number; sell: string[]; jobs: Post['k'][]; beasts: [string, number][]; walls: number[]; roofs: number[]; inn?: boolean; }
const MURS = [0xe8d8b4, 0xdcd4c0, 0xc8b89c, 0xeadcb8, 0xdccaa8];
export const BOURGS: Bourg[] = [
  { id: 'cirebourg', name: 'Cirebourg', x: 66, y: 62, r: 17, place: 6, houses: 17, n: 26, sell: ['soin', 'mat', 'armes', 'outils', 'pain', 'mat'], jobs: ['forge', 'balai', 'puits', 'puits', 'banc', 'banc', 'banc', 'table', 'client', 'regarde', 'bois', 'regarde'], beasts: [['chien', 2], ['chat', 2], ['poule', 3], ['cheval', 1]], walls: MURS, roofs: [0xa8432e, 0xb0662e, 0x8a3a4a, 0xb8783a], inn: true },
  { id: 'portsuif', name: 'Port-Suif', x: 107, y: 46, r: 13, place: 4, houses: 9, n: 15, sell: ['soin', 'poisson', 'outils'], jobs: ['balai', 'puits', 'banc', 'banc', 'table', 'client', 'bois', 'regarde'], beasts: [['canard', 5], ['chat', 2], ['chien', 1]], walls: [0xdcd4c0, 0xd0d4cc, 0xe0dccc], roofs: [0x47607a, 0x4a7a6a, 0x54586c], inn: true },
  { id: 'fontmeche', name: 'Fontmèche', x: 24, y: 44, r: 12, place: 3, houses: 6, n: 12, sell: ['pain', 'mat'], jobs: ['beche', 'beche', 'beche', 'cueille', 'cueille', 'puits', 'bois', 'banc', 'balai'], beasts: [['mouton', 6], ['vache', 3], ['poule', 5], ['cheval', 1], ['chien', 1]], walls: [0xeadcb8, 0xe4d4b0, 0xe8dcc4], roofs: [0xc8a050, 0xb8963e, 0xa8803a] },
  { id: 'haltecendre', name: 'Haltecendre', x: 38, y: 108, r: 12, place: 3, houses: 7, n: 12, sell: ['armes', 'soin', 'mat'], jobs: ['forge', 'forge', 'bois', 'bois', 'puits', 'banc', 'table', 'client'], beasts: [['chien', 2], ['cheval', 2], ['poule', 2]], walls: [0xb8ac98, 0xc0b4a0, 0xa89c8c], roofs: [0x54586c, 0x4a4448, 0x6a4a44], inn: true },
  { id: 'relais', name: 'Le Relais du Bout', x: 100, y: 103, r: 9, place: 3, houses: 3, n: 7, sell: ['soin', 'outils'], jobs: ['bois', 'table', 'client', 'banc', 'puits'], beasts: [['cheval', 3], ['chien', 1], ['poule', 2]], walls: [0xc8b89c, 0xd0bc98], roofs: [0x8a4a34, 0x6e4a3a], inn: true },
];
const R0 = (id: string): [number, number] => { const b = BOURGS.find(q => q.id === id)!; return [b.x, b.y]; }, P0 = (id: ZoneId): [number, number] => { const p = PORTES.find(q => q.id === id)!; return [p.x, p.y]; };
export const GATE = { x: 68, y: 11 };
const ROUTES: [number, number][][] = [
  [[GATE.x, 8], [68, 18], [67, 28], [69, 40], [67, 50], R0('cirebourg')], [[67, 28], [57, 25], [50, 27], P0('pre')], [[67, 28], [78, 26], [86, 24], P0('caves')],
  [R0('cirebourg'), [50, 57], [38, 48], R0('fontmeche')], [R0('fontmeche'), [22, 56], [17, 66], P0('bois')], [R0('cirebourg'), [80, 57], [92, 50], R0('portsuif')], [R0('portsuif'), [110, 58], [114, 68], P0('biblio')],
  [R0('cirebourg'), [80, 67], P0('arene')], [R0('cirebourg'), [67, 76], [63, 84], [64, 94]], [[64, 94], [55, 90], P0('catacombes')], [[64, 94], [54, 101], R0('haltecendre')], [R0('haltecendre'), [28, 113], P0('forges')],
  [[64, 94], [80, 98], R0('relais')], [R0('relais'), [109, 110], P0('trone')], [[64, 94], [66, 106], [71, 115], P0('landes')],
];
/** Lac de Port-Suif et étangs, en cases : centre et rayons. */
const EAUX: [number, number, number, number][] = [[125, 42, 9, 15], [32, 68, 5, 4], [84, 112, 5, 4], [54, 38, 4, 3]];

/** Un repaire : là où les ennemis attendent, et le tas de choses qu'on y ramasse. */
export interface Nid { x: number; z: number; reg: Region; n: number; }
export interface Pays extends Dungeon { nids: Nid[]; cueille: { x: number; z: number; k: string }[]; portes: Porte[]; /** Feux de camp, tours de guet, terre retournée, et routes suivies par les voyageurs, en mètres. */ feux: Lieu[]; tours: Lieu[]; tresors: Lieu[]; pistes: [number, number][][]; }
export interface Lieu { x: number; z: number; name: string }
let carte: Pays | null = null;

export const well = (P: Paint, x: number, z: number, roof = 0xa8432e): void => {
  P.at(x, 0, z); P.tube(0, 0, 0, 0.85, 0.95, 0.9, 0x9a9284, 12, 0.6, 1); P.tube(0, 0, 0.86, 0.6, 0.72, 0.7, 0x5a564e, 12, 0.5, 0.3); P.tube(0, 0, 0.45, 0.46, 0.8, 0.01, 0x2a4a60, 12); for (const s of [-1, 1]) P.box(s * 0.85 - 0.07, 0.6, -0.07, s * 0.85 + 0.07, 2.3, 0.07, 0x5a3e26);
  P.quad([[-1.2, 2.1, 0.8], [1.2, 2.1, 0.8], [1.2, 2.8, 0], [-1.2, 2.8, 0]], roof); P.quad([[1.2, 2.1, -0.8], [-1.2, 2.1, -0.8], [-1.2, 2.8, 0], [1.2, 2.8, 0]], roof);
};
/** Rocher en facettes, pour les falaises des entrées. */
const roc = (P: Paint, x: number, z: number, r: number, h: number, c: number, k: number): void => { if (P.reel) return; for (let i = 0; i < 3; i++) { const a = k * 2.1 + i * 2.3, q = r * (0.75 - i * 0.12); P.tube(x + Math.sin(a) * r * 0.35, z + Math.cos(a) * r * 0.35, -0.3, h * (1 - i * 0.24), q, q * 0.42, c, 6 + (i % 2), 0.55, 1.1); } };
/** La façade d'une entrée : l'avant du dessin (+z) regarde celui qui arrive. */
function facade(P: Paint, L: Paint, p: Porte): void {
  const s = 2.6, x = M(p.x) + Math.sin(p.a) * s, z = M(p.y) + Math.cos(p.a) * s, ry = p.a + Math.PI, st = p.look === 'fort' ? 0x5a5058 : p.look === 'ruine' ? 0x9aa49c : p.look === 'arene' ? 0xd8c094 : 0x9a9284; P.at(x, 0, z, ry); L.at(x, 0, z, ry);
  const noir = (w: number, h: number, c = 0x0c0a10): void => P.quad([[-w, 0, -0.35], [w, 0, -0.35], [w, h, -0.35], [-w, h, -0.35]], c);
  const torch = (u: number): void => { P.box(u - 0.05, 1.3, 0.55, u + 0.05, 1.95, 0.65, 0x3a2a1c); L.tube(u, 0.6, 1.95, 2.3, 0.12, 0.02, 0xffa040, 6, 1, 1.2); };
  if (p.look === 'grotte') { noir(1.35, 2.5); for (const [u, v, r, h] of [[-2.4, -0.6, 1.7, 3.6], [2.5, -0.5, 1.8, 3.9], [-4.6, -1, 1.9, 2.8], [4.8, -1.2, 2, 2.6], [0, -2.4, 3.2, 5], [-1.6, -1.6, 1.8, 4.4], [1.7, -1.7, 1.8, 4.2]]) roc(P, u, v, r, h, 0x86807a, u + v); P.box(-1.6, 0, -0.2, -1.3, 2.4, 0.15, 0x6a4a2c); P.box(1.3, 0, -0.2, 1.6, 2.4, 0.15, 0x6a4a2c); P.box(-1.9, 2.4, -0.25, 1.9, 2.75, 0.2, 0x7a5630); torch(-1.9); torch(1.9); return; }
  if (p.look === 'arche') { for (const u of [-1.7, 1.7]) { P.box(u - 0.5, 0, -0.5, u + 0.5, 0.5, 0.5, st, 0.7, 1); P.box(u - 0.36, 0.5, -0.36, u + 0.36, 3, 0.36, st, 0.8, 1); P.box(u - 0.48, 3, -0.48, u + 0.48, 3.3, 0.48, st); } P.box(-2.3, 3.3, -0.4, 2.3, 3.8, 0.4, st, 0.8, 1); P.quad([[-2.4, 3.8, 0.5], [2.4, 3.8, 0.5], [0, 4.7, 0], [0, 4.7, 0]], p.id === 'landes' ? 0x4a3a3c : p.id === 'bois' ? 0x3a5a44 : 0x7a9a4a); P.quad([[2.4, 3.8, -0.5], [-2.4, 3.8, -0.5], [0, 4.7, 0], [0, 4.7, 0]], p.id === 'landes' ? 0x4a3a3c : p.id === 'bois' ? 0x3a5a44 : 0x7a9a4a); L.box(-0.16, 2.5, -0.16, 0.16, 2.95, 0.16, p.id === 'bois' ? 0x8ad8ff : 0xffb050); P.box(-0.03, 2.95, -0.03, 0.03, 3.3, 0.03, 0x2a2018); return; }
  if (p.look === 'crypte') { P.box(-2.4, 0, -3.2, 2.4, 2.7, -0.4, st, 0.6, 1); noir(1, 2.1); P.box(-2.7, 2.7, -3.4, 2.7, 3, 0.1, st, 0.9, 1.05); for (const k of [-1, 1]) P.quad([[k * 2.7, 3, -3.4], [k * 2.7, 3, 0.1], [0, 4.3, 0.1], [0, 4.3, -3.4]], 0x6a6660); P.quad([[-2.7, 3, 0.1], [2.7, 3, 0.1], [0, 4.3, 0.1], [0, 4.3, 0.1]], st); for (const u of [-1.4, 1.4]) P.tube(u, 0, 0, 2.7, 0.26, 0.22, 0xb4aa98, 9, 0.7, 1); for (const [u, v] of [[-4, 0.6], [4.2, 0.2], [-4.6, -2], [4.8, -2.2]]) { P.box(u - 0.35, 0, v - 0.1, u + 0.35, 0.95, v + 0.1, 0x8c887e, 0.6, 1); P.tube(u, v, 0.9, 1.15, 0.33, 0.1, 0x8c887e, 8); } torch(-1.9); torch(1.9); return; }
  if (p.look === 'arene') { P.k = 2; for (let i = -5; i <= 5; i++) { const a = i * 0.21, R = 13, u = Math.sin(a) * R, v = -R + Math.cos(a) * R - 0.4; if (Math.abs(i) > 0) { P.box(u - 0.55, 0, v - 0.55, u + 0.55, 4.6, v + 0.55, st, 0.65, 1); P.box(u - 1.45, 3.4, v - 0.35, u + 1.45, 5.2, v + 0.35, st, 0.85, 1.05); } if (i % 2) { P.k = null; const c = i % 3 ? 0xb83a34 : 0xe0a030; P.box(u - 0.03, 5.2, v - 0.03, u + 0.03, 7, v + 0.03, 0x4a3422); P.quad([[u, 6.9, v], [u + 1.1, 6.7, v], [u + 1.1, 6.1, v], [u, 5.9, v]], c); P.k = 2; } } P.box(-1.9, 3.4, -0.75, 1.9, 5.6, 0, st, 0.9, 1.1); P.k = null; noir(1.6, 3.4); torch(-2.1); torch(2.1); return; }
  if (p.look === 'ruine') { noir(1.1, 2.6, 0x0c1a22); for (const [u, h] of [[-1.7, 4.4], [1.7, 4.4], [-3.9, 3.2], [3.9, 1.7], [-5.8, 1.2]]) { P.tube(u, 0, 0, 0.35, 0.62, 0.62, st, 10, 0.6, 1); P.tube(u, 0, 0.35, h, 0.44, 0.38, st, 10, 0.7, 1); } P.box(-2.4, 4.4, -0.5, 2.4, 5, 0.5, st, 0.85, 1.05); P.box(-4.6, 0, -1.9, 4.6, 2.9, -0.5, 0x8a948c, 0.5, 1); P.box(-1.1, 0, -0.5, 1.1, 2.6, -0.42, 0x0c1a22); for (const [u, v] of [[-3, 1.4], [3.3, 1.7]]) P.tube(u, v, 0, 0.6, 0.5, 0.44, st, 9, 0.7, 1, u + 0.5, v); torch(-2.5); torch(2.5); return; }
  for (const u of [-3.6, 3.6]) { P.tube(u, -0.6, 0, 7.4, 1.7, 1.5, st, 12, 0.5, 1); P.tube(u, -0.6, 7.4, 8, 1.8, 1.8, st, 12, 0.9, 1.1); P.tube(u, -0.6, 8, 10.6, 1.9, 0.05, 0x3a2230, 12, 0.7, 1); L.box(u - 0.16, 4.6, 0.92, u + 0.16, 5.4, 1.02, 0xff7a30); } P.box(-2.2, 0, -1.3, 2.2, 5.6, -0.4, st, 0.5, 1); noir(1.3, 3.2); for (let i = -2; i <= 2; i++) { P.box(i * 0.9 - 0.25, 5.6, -1.3, i * 0.9 + 0.25, 6.2, -0.4, st); P.box(i * 0.5 - 0.04, 0, -0.34, i * 0.5 + 0.04, 3.1, -0.28, 0x2a2428); } torch(-1.7); torch(1.7);
}

export function land(): Pays {
  if (carte) return carte; const rng = new Rng(0x5a17), n = W * H, tiles = new Uint8Array(n).fill(T.WALL), roomAt = new Int16Array(n), at = (x: number, y: number) => y * W + x, pave = new Set<number>(), bare = new Set<number>(), inn = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const room: Room = { id: 0, x: 1, y: 1, w: W - 2, h: H - 2, kind: 'spawn', doors: [], depth: 0 };
  const h2 = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + 4.2) * 43758.5453; return s - Math.floor(s); }, noise = (x: number, y: number, k: number) => { const X = x * k, Y = y * k, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
  // Routes : courbes douces passant par les points, avec la distance de chaque case à la route la plus proche
  const route = new Float32Array(n).fill(99), pts: [number, number][] = [], cuts: number[] = [];
  for (const l of ROUTES) for (let i = (cuts.push(pts.length), 0); i + 1 < l.length; i++) { const a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(l.length - 1, i + 2)], k = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2); for (let j = 0; j <= k; j++) { const t = j / k, q = (u: 0 | 1) => 0.5 * (2 * b[u] + (c[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t + (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t * t * t); pts.push([q(0), q(1)]); } }
  for (const [px, py] of pts) for (let y = Math.floor(py) - 6; y <= py + 6; y++) for (let x = Math.floor(px) - 6; x <= px + 6; x++) if (inn(x, y)) route[at(x, y)] = Math.min(route[at(x, y)], Math.hypot(x - px, y - py));
  const near = (x: number, y: number) => { let m = 1e9; for (const b of BOURGS) m = Math.min(m, Math.hypot(b.x - x, b.y - y) - b.r); for (const p of PORTES) m = Math.min(m, Math.hypot(p.x - x, p.y - y) - 4); return Math.min(m, Math.hypot(GATE.x - x, GATE.y - y) - 5); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y), bord = Math.min(x, y, W - 1 - x, H - 1 - y) - EDGE - (noise(x, y, 0.13) - 0.4) * 6, lieu = near(x, y), rt = route[i];
    if (bord > 0 || lieu < 0 || rt < 3 && Math.min(x, y, W - 1 - x, H - 1 - y) > 2) tiles[i] = T.FLOOR;
    if (tiles[i] === T.FLOOR && lieu > 1.5 && rt > 3.4) { const f = noise(x, y, 0.1) * 0.7 + noise(x, y, 0.27) * 0.3, reg = regionAt(x, y); if (f > (reg.bag === 'champi' ? 0.56 : reg.bag === 'cendre' ? 0.68 : 0.62)) tiles[i] = T.WALL; else if (rng.chance(0.012)) tiles[i] = T.PILLAR; }
    if (rt < 1.25 && tiles[i] === T.FLOOR) pave.add(i);
  }
  for (const [cx, cy, rx, ry] of EAUX) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x, y, 0.2) - 0.5) * 0.25, i = at(x, y); if (q < 1 && route[i] > 2) { tiles[i] = T.HAZARD; pave.delete(i); } else if (q < 1.35 && tiles[i] !== T.HAZARD && Math.min(x, W - 1 - x) > 3) tiles[i] = T.FLOOR; }

  const houses: NonNullable<Dungeon['houses']> = [], towns: Town[] = [], lamps: NonNullable<Dungeon['lamps']> = [], slab: NonNullable<Dungeon['slab']> = [], quartiers: NonNullable<Dungeon['quartiers']> = [];
  for (const b of BOURGS) {
    const first = houses.length, taken: [number, number, number][] = [], posts: Post[] = [], X = M(b.x) - 1, Z = M(b.y) - 1, R = b.place * CELL, lampes: [number, number][] = [], libre = (x: number, z: number, r: number) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); return tiles[at(cx, cz)] === T.FLOOR && taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r); }, add = (p: Post, r = 1.3) => { posts.push(p); taken.push([p.x, p.z, r]); };
    for (let y = b.y - b.place - 1; y <= b.y + b.place + 1; y++) for (let x = b.x - b.place - 1; x <= b.x + b.place + 1; x++) if (Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) < b.place + 0.4) { tiles[at(x, y)] = T.FLOOR; pave.add(at(x, y)); }
    slab.push({ c: [X, Z, R - 0.6, R - 0.6] });
    // Maisons : la façade vers la place, jamais sur une route, une ruelle entre deux
    const want = b.houses; for (let k = 0, tries = 0; k < want && tries < 900; tries++) {
      const ring = b.place + 2.6 + (tries % 3) * 3.1 + (tries > 300 ? rng.range(0, b.r - b.place - 5) : 0), a = rng.range(0, 6.283), inne = b.inn && k === 0, w = inne ? 6 : rng.int(3, 5), h = inne ? 5 : rng.int(3, 4), cx = b.x + Math.sin(a) * ring, cy = b.y + Math.cos(a) * ring, x = Math.round(cx - w / 2), y = Math.round(cy - h / 2); if (Math.hypot(cx - b.x, cy - b.y) > b.r) continue; let ok = true;
      for (let v = y - 1; v <= y + h && ok; v++) for (let u = x - 1; u <= x + w && ok; u++) ok = inn(u, v) && tiles[at(u, v)] === T.FLOOR && !pave.has(at(u, v)) && !bare.has(at(u, v)); if (!ok) continue;
      const dx = b.x - (x + w / 2), dy = b.y - (y + h / 2), face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2; houses.push({ x, y, w, h, face, wall: rng.pick(b.walls), roof: rng.pick(b.roofs), floors: inne || b.id === 'cirebourg' && rng.chance(0.5) ? 2 : 1, ...(inne ? { sign: 'guilde' } : {}), lit: true } as NonNullable<Dungeon['houses']>[number]);
      for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) { tiles[at(u, v)] = T.WALL; bare.add(at(u, v)); }
      // Le seuil : un bout de chemin, et l'aubergiste devant l'auberge
      const F = [[0, 1], [1, 0], [0, -1], [-1, 0]][face], sx = (x + w / 2 + F[0] * (w / 2 + 0.7)) * CELL, sz = (y + h / 2 + F[1] * (h / 2 + 0.7)) * CELL, ry = Math.atan2(F[0], F[1]); pave.add(at(Math.floor(sx / CELL), Math.floor(sz / CELL))); if (inne) add({ x: sx + F[1] * 1.6, z: sz + F[0] * 1.6, rot: ry, k: 'regarde', own: true, sell: 'auberge' }); taken.push([sx, sz, 0.9]); k++;
    }
    // Étals en couronne sur la place, puits au centre, lampes entre deux
    const stalls: [number, number, number][] = [], ns = b.sell.length; b.sell.forEach((s, i) => { const a = 0.55 + (i / ns) * 6.283, x = X + Math.sin(a) * (R * 0.72), z = Z + Math.cos(a) * (R * 0.72), ry = a + Math.PI; stalls.push([x, z, ry]); const l = shop(x, z, ry, s); l.forEach((p, j) => { if (!j || i % 2 === 0 || j === 1) posts.push(p); }); taken.push([x, z, 2]); });
    const pz = b.place > 4 ? 0 : 0.6; taken.push([X + pz, Z - pz, 1.4]);
    for (let i = 0; i < 4; i++) { const a = 0.55 + ((i + 0.5) / Math.max(4, ns)) * 6.283 * (ns > 4 ? 1.5 : 1), x = X + Math.sin(a) * (R + 0.6), z = Z + Math.cos(a) * (R + 0.6); lampes.push([x, z]); taken.push([x, z, 0.6]); lamps.push([x + 0.5, 2.1, z, 0xffa850, 7, 10, 0]); }
    // Postes : les bancs et les tables près de la place, les métiers entre les maisons, tournés vers le centre
    for (const k of b.jobs) for (let t = 0; t < 80; t++) {
      if (k === 'puits') { const a = rng.range(0, 6.283); const x = X + pz + Math.sin(a) * 1.7, z = Z - pz + Math.cos(a) * 1.7; if (posts.some(p => Math.hypot(p.x - x, p.z - z) < 1.2)) continue; posts.push({ x, z, rot: a + Math.PI, k }); break; }
      const place = k === 'banc' || k === 'table' || k === 'balai' || k === 'regarde' || k === 'client', a = rng.range(0, 6.283), d = place ? rng.range(R * 0.45, R + 3) : rng.range(R + 3, b.r * CELL - 3), x = X + Math.sin(a) * d, z = Z + Math.cos(a) * d, ci = at(Math.floor(x / CELL), Math.floor(z / CELL)); if (!libre(x, z, place ? 1.5 : 2.2) || !place && pave.has(ci)) continue;
      const rot = k === 'beche' || k === 'cueille' ? Math.round(rng.range(0, 4)) * E : a + Math.PI + rng.range(-0.4, 0.4); if (!place && !libre(x + Math.sin(rot) * 1.8, z + Math.cos(rot) * 1.8, 1.2)) continue; add({ x, z, rot, k, own: k === 'forge' || k === 'beche' }, place ? 1.3 : 2); break;
    }
    // Gardes à chaque route qui entre au bourg
    for (const l of ROUTES) for (const [q, w] of [[l[0], l[1]], [l[l.length - 1], l[l.length - 2]]]) if (q[0] === b.x && q[1] === b.y) { const a = Math.atan2(w[0] - q[0], w[1] - q[1]); for (let r = b.r * 0.92; r > 3; r -= 0.5) { const x = X + Math.sin(a + 0.13) * r * CELL, z = Z + Math.cos(a + 0.13) * r * CELL; if (libre(x, z, 1)) { add({ x, z, rot: a, k: 'garde', own: true }); break; } } }
    if (b.id === 'portsuif') for (const [x, y] of [[116, 38], [115, 43], [115, 48], [117, 53]]) { let u = x; while (u < 124 && tiles[at(u + 1, y)] !== T.HAZARD) u++; if (tiles[at(u, y)] === T.FLOOR) add({ x: M(u) + 0.5, z: M(y), rot: E, k: 'peche', own: true }); }
    const spots: [number, number][] = []; for (let t = 0; t < 400 && spots.length < Math.max(10, b.n * 0.8); t++) { const a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * b.r * CELL * 0.95, x = X + Math.sin(a) * d, z = Z + Math.cos(a) * d; if (libre(x, z, 0.7) && spots.every(q => Math.hypot(q[0] - x, q[1] - z) > 3)) spots.push([x, z]); }
    const beasts: Town['beasts'] = []; for (const [race, c] of b.beasts) { let x = X, z = Z; for (let t = 0; t < 60; t++) { const a = rng.range(0, 6.283), d = rng.range(R, b.r * CELL * 0.9); x = X + Math.sin(a) * d; z = Z + Math.cos(a) * d; if (libre(x, z, 2)) break; } if (race === 'canard') { x = M(114); z = M(45); } for (let i = 0; i < c; i++) beasts.push([race, x, z, race === 'chien' || race === 'chat' ? 8 : 4]); }
    towns.push({ id: b.id, name: b.name, x: X, z: Z, r: b.r * CELL, n: b.n, posts, spots, beasts });
    const tint = [[0xd8483a, 0xf4e8d0], [0x3a7ab8, 0xf4e8d0], [0xe0a030, 0xf4e8d0], [0x4a8a5a, 0xf4e8d0], [0x8a4a8a, 0xf4e8d0]]; quartiers.push({ houses: houses.slice(first), paint: (P, L) => {
      curb(P, X, Z, R - 0.6, R - 0.6); well(P, X + pz, Z - pz, b.roofs[0]); for (const [x, z] of lampes) LAMP(P, L, x, z); stalls.forEach(([x, z, ry], i) => stall(P, x, z, ry, tint[(i + b.x) % 5][0], tint[0][1])); dressPosts(P, L, posts);
      for (const p of posts) if (p.k === 'beche') { const s = Math.sin(p.rot), c = Math.cos(p.rot), f = (u: number, v: number): [number, number] => [p.x + c * u + s * v, p.z - s * u + c * v], q = [f(-2, 3.4), f(2, 3.4), f(-2, 0.2), f(2, 0.2)]; fence(P, ...q[0], ...q[1]); fence(P, ...q[0], ...q[2]); fence(P, ...q[1], ...q[3]); }
      if (b.id === 'portsuif') for (const p of posts) if (p.k === 'peche') { P.at(p.x, 0, p.z, p.rot); for (let i = -1; i < 5; i++) P.box(-0.8, 0.02, i * 0.62, 0.8, 0.12, i * 0.62 + 0.56, i % 2 ? 0x8a6a44 : 0x7a5c3a); for (const u of [-0.8, 0.8]) for (const v of [0.4, 2.8]) P.tube(u, v, -0.6, 0.6, 0.1, 0.09, 0x5a3e26, 6); P.box(1.6, -0.1, 0.8, 2.7, 0.32, 3.4, 0x6a4a2c, 0.6, 1); P.box(1.75, 0.2, 0.95, 2.55, 0.34, 3.25, 0x3a2a1c); }
    } });
  }
  // Panneaux aux carrefours, façades des entrées, palissade et tours devant Lumignon
  for (const p of PORTES) { const bx = Math.sin(p.a), bz = Math.cos(p.a); for (let k = 1; k <= 3; k++) for (let u = -3; u <= 3; u++) { if (k === 1 && Math.abs(u) < 2) continue; const x = Math.round(p.x + bx * k + bz * u), y = Math.round(p.y + bz * k - bx * u); if (inn(x, y) && tiles[at(x, y)] !== T.HAZARD) { tiles[at(x, y)] = T.WALL; bare.add(at(x, y)); pave.delete(at(x, y)); } } const c = p.look === 'fort' ? 0xff6a30 : p.id === 'bois' ? 0x8ad8ff : 0xffa850; lamps.push([M(p.x) + bx * 1.6, 2.2, M(p.y) + bz * 1.6, c, 12, 9, 0]); quartiers.push({ houses: [], paint: (P, L) => facade(P, L, p) }); }
  for (let x = GATE.x - 9; x <= GATE.x + 9; x++) for (let y = 5; y <= 7; y++) { tiles[at(x, y)] = T.WALL; bare.add(at(x, y)); pave.delete(at(x, y)); }
  quartiers.push({ houses: [], paint: (P, L) => {
    const z = 15.2, x0 = M(GATE.x); for (let i = -14; i <= 14; i++) { const x = x0 + i * 0.62 + Math.sign(i) * 2.2; if (i) P.tube(x, z + (i % 2) * 0.05, 0, 3.1 + (i % 3) * 0.12, 0.3, 0.26, i % 2 ? 0x7a5630 : 0x6c4a2a, 7, 0.6, 1), P.tube(x, z + (i % 2) * 0.05, 3.1 + (i % 3) * 0.12, 3.6 + (i % 3) * 0.12, 0.26, 0.02, 0xa07848, 7); }
    for (const u of [-3.1, 3.1]) { P.at(x0 + u, 0, z - 0.4); for (const a of [-0.9, 0.9]) for (const b of [-0.9, 0.9]) P.box(a - 0.13, 0, b - 0.13, a + 0.13, 4.6, b + 0.13, 0x5a3e26); P.box(-1.2, 3.1, -1.2, 1.2, 3.3, 1.2, 0x7a5630); P.box(-1.2, 3.3, 1.1, 1.2, 4, 1.2, 0x8a6238); for (const k of [-1, 1]) P.quad([[-1.5, 4.5, k * 1.5], [1.5, 4.5, k * 1.5], [0, 6, 0], [0, 6, 0]], 0xa8432e), P.quad([[k * 1.5, 4.5, -1.5], [k * 1.5, 4.5, 1.5], [0, 6, 0], [0, 6, 0]], 0x8a3626); } P.at(0, 0, 0); L.at(0, 0, 0); P.box(x0 - 2, 3.7, z - 0.7, x0 + 2, 4, z - 0.4, 0x6c4a2a);
    for (const u of [-3.1, 3.1]) L.box(x0 + u - 0.13, 2.5, z + 0.75, x0 + u + 0.13, 2.9, z + 1, 0xffb050);
  } }); for (const u of [-3.1, 3.1]) lamps.push([M(GATE.x) + u, 2.6, 16.4, 0xffa850, 12, 10, 0]);
  for (const [x, y] of [[67, 28], [64, 94]]) { const px = M(x) + 3.4, pz = M(y) - 3.2; quartiers.push({ houses: [], paint: P => { P.at(px, 0, pz, 0.5); P.box(-0.09, 0, -0.09, 0.09, 2.7, 0.09, 0x5a3e26); [[2.2, 0.3, 1], [1.75, -0.7, -1], [1.3, 1.1, 1]].forEach(([h, r, s]) => { P.at(px, 0, pz, 0.5 + r); P.box(s > 0 ? 0 : -1.15, h, -0.05, s > 0 ? 1.15 : 0, h + 0.32, 0.05, 0xa8804c); }); } }); }

  // Tout ce qu'on ne peut pas atteindre à pied redevient forêt
  const spawn = { x: GATE.x, y: GATE.y + 2 }, dist = floodFill({ w: W, h: H, tiles }, spawn.x, spawn.y); for (let i = 0; i < n; i++) { if (tiles[i] === T.FLOOR && dist[i] < 0) { tiles[i] = T.WALL; pave.delete(i); } roomAt[i] = tiles[i] === T.WALL ? -1 : 0; }

  // Repaires, espacés, jamais au bord d'un bourg ; et cueillettes un peu partout
  const nids: Nid[] = [], cueille: Pays['cueille'] = [], clair = (x: number, y: number) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (tiles[at(x + u, y + v)] !== T.FLOOR) return false; return true; };
  for (let t = 0; t < 6000 && nids.length < 58; t++) { const x = rng.int(9, W - 10), y = rng.int(12, H - 10); if (!clair(x, y) || near(x, y) < 7 || route[at(x, y)] < 3 || Math.hypot(x - spawn.x, y - spawn.y) < 14 || nids.some(o => Math.hypot(o.x / 2 - x, o.z / 2 - y) < 11)) continue; nids.push({ x: M(x), z: M(y), reg: regionAt(x, y), n: rng.int(2, 4) }); }
  for (let t = 0; t < 6000 && cueille.length < 90; t++) { const x = rng.int(8, W - 9), y = rng.int(12, H - 9); if (!clair(x, y) || near(x, y) < 1 || pave.has(at(x, y)) || cueille.some(o => Math.hypot(o.x / 2 - x, o.z / 2 - y) < 7)) continue; cueille.push({ x: M(x), z: M(y), k: regionAt(x, y).bag }); }
  // Haltes du voyageur : feux au bord des routes, tours de guet, et quelques endroits où la terre a été retournée
  const cale = (cx: number, cy: number, r0: number, r1: number, name: string): Lieu => { let best = 1e9, bx = cx, by = cy; for (let y = cy - 12; y <= cy + 12; y++) for (let x = cx - 12; x <= cx + 12; x++) { if (!inn(x, y) || !clair(x, y) || near(x, y) < 4 || route[at(x, y)] < r0 || route[at(x, y)] > r1) continue; const d = Math.hypot(x - cx, y - cy); if (d < best) { best = d; bx = x; by = y; } } return { x: M(bx), z: M(by), name }; };
  const feux = ([[84, 40, 'Halte des Roches'], [40, 58, 'Halte des Tertres'], [52, 98, 'Halte de la Plaine'], [112, 88, 'Halte de la Rive'], [84, 104, 'Halte des Cendres']] as const).map(([x, y, n]) => cale(x, y, 2.2, 5.5, n));
  const tours = ([[112, 22, 'Tour des Roches'], [46, 28, 'Tour des Prés'], [54, 84, 'Tour des Tertres'], [16, 104, 'Tour des Monts'], [122, 66, 'Tour de la Rive'], [92, 118, 'Tour des Cendres']] as const).map(([x, y, n]) => cale(x, y, 2.6, 6, n));
  for (const l of [...feux, ...tours]) for (let i = nids.length - 1; i >= 0; i--) if (Math.hypot(nids[i].x - l.x, nids[i].z - l.z) < 20) nids.splice(i, 1);
  const tresors: Lieu[] = []; for (let t = 0; t < 8000 && tresors.length < 10; t++) { const x = rng.int(9, W - 10), y = rng.int(12, H - 10); if (clair(x, y) && near(x, y) > 6 && route[at(x, y)] > 5 && [...tresors, ...feux, ...tours].every(o => Math.hypot(o.x / 2 - x, o.z / 2 - y) > 14)) tresors.push({ x: M(x), z: M(y), name: 'Terre retournée' }); }
  for (const f of feux) { lamps.push([f.x, 0.35, f.z, 0xff9a40, 16, 10, 0.55]); quartiers.push({ houses: [], paint: P => { for (let i = 0; i < 9; i++) { const a = i * 0.698; P.at(f.x + Math.sin(a) * 0.62, 0, f.z + Math.cos(a) * 0.62, a); P.box(-0.17, 0, -0.12, 0.17, 0.2, 0.12, 0x7a746a); } for (let i = 0; i < 4; i++) { P.at(f.x, 0.08, f.z, i * 0.8); P.tube(0, 0, 0, 0.07, 0.09, 0.42, 0x3a2618, 6); P.box(-0.5, 0, -0.06, 0.5, 0.12, 0.06, 0x4a3220); } for (const a of [0.9, 2.6, 4.6]) { P.at(f.x + Math.sin(a) * 1.75, 0, f.z + Math.cos(a) * 1.75, a); P.box(-0.75, 0, -0.17, 0.75, 0.36, 0.17, 0x5e4229); P.box(-0.72, 0.36, -0.13, 0.72, 0.4, 0.13, 0x8a6a44); } } }); }
  for (const t of tours) { lamps.push([t.x, 5.6, t.z, 0xffb060, 14, 13, 0.4]); quartiers.push({ houses: [], paint: P => {
    const B = 0x5a3e26, C = 0x7a5836; P.at(t.x, 0, t.z, 0.4); for (const u of [-1, 1]) for (const v of [-1, 1]) { P.box(u * 1.05 - 0.12, 0, v * 1.05 - 0.12, u * 1.05 + 0.12, 7, v * 1.05 + 0.12, B); P.box(u * 1.05 - 0.22, 0, v * 1.05 - 0.22, u * 1.05 + 0.22, 0.35, v * 1.05 + 0.22, 0x8a8478); }
    for (const y of [1.5, 3]) for (const s of [-1, 1]) { P.box(-1.05, y, s * 1.05 - 0.07, 1.05, y + 0.14, s * 1.05 + 0.07, C); P.box(s * 1.05 - 0.07, y + 0.4, -1.05, s * 1.05 + 0.07, y + 0.54, 1.05, C); }
    for (let i = 0; i < 9; i++) P.box(-1.5 + i * 0.334, 4.5, -1.5, -1.5 + i * 0.334 + 0.31, 4.62, 1.5, i % 2 ? C : 0x6e4f30); for (const s of [-1, 1]) for (const y of [5, 5.4]) { P.box(-1.45, y, s * 1.42 - 0.05, 1.45, y + 0.1, s * 1.42 + 0.05, B); P.box(s * 1.42 - 0.05, y, -1.45, s * 1.42 + 0.05, y + 0.1, 1.45, B); }
    for (let i = 0; i < 5; i++) { const r = 1.75 - i * 0.36; P.box(-r, 6.9 + i * 0.26, -r, r, 7.18 + i * 0.26, r, i % 2 ? 0x8a3f2c : 0x9c4a34); } for (let i = 0; i < 11; i++) P.box(-0.3, 0.3 + i * 0.4, 1.16, 0.3, 0.37 + i * 0.4, 1.24, C); for (const s of [-1, 1]) P.box(s * 0.32 - 0.05, 0, 1.14, s * 0.32 + 0.05, 5.2, 1.24, B);
  } }); }
  const pistes = cuts.map((c, i) => pts.slice(c, cuts[i + 1]).map(([x, y]): [number, number] => [x * 2 + 1, y * 2 + 1]));
  // Entrées de grotte : vrais rochers photographiés sur PC, placés autour de la porte noire
  const rocs: Pays['rocs'] = []; for (const p of PORTES) if (p.look === 'grotte') { const c = Math.cos(p.a + Math.PI), s = Math.sin(p.a + Math.PI), X = M(p.x) + Math.sin(p.a) * 2.6, Z = M(p.y) + Math.cos(p.a) * 2.6;
    for (const [u, v, t, k, n] of [[0, -2.1, 0, 1.55, 'falaise'], [-3.3, -0.5, 0.5, 1.15, 'falaise'], [3.3, -0.6, -0.5, 1.2, 'falaise'], [-5.6, -0.2, 0.7, 1.3, 'rochers'], [5.7, 0, 2.2, 1.2, 'rochers'], [-3.2, 1.4, 1.9, 0.55, 'rochers'], [3.4, 1.5, 0.3, 0.6, 'rochers']] as [number, number, number, number, 'falaise' | 'rochers'][]) rocs.push([X + u * c + v * s, Z - u * s + v * c, p.a + Math.PI + t, k, n]); }
  return carte = { rocs, feux, tours, tresors, pistes, open: true, w: W, h: H, tiles, roomAt, rooms: [room], towns, spawn, exit: { x: GATE.x, y: 8 }, guardian: { x: GATE.x, y: 8 }, things: [], torches: [], houses, quartiers, pave, bare, lamps, slab, nids, cueille, portes: PORTES };
}
