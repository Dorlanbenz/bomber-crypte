/** Décors d'extérieur : sol, herbe, arbres, maisons, ciel. Tout est fabriqué par le code, rien à télécharger. */
import { NAT } from './nature.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, T, type Dungeon } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import { U, prep } from './assets.ts';
import { NOISE, type World } from './world.ts';

/** Densité de l'herbe, baissée sur les petites machines. */
export const lush = { k: 1 };

export interface OutDef {
  /** Herbe sombre, herbe claire, chemin. */
  low: number; high: number; path: number;
  trees: 'rond' | 'pin' | 'mort' | 'cire'; leaf: [number, number]; bark: number; dense: number;
  /** Brins par case, fleurs, champignons ou braises au sol. */
  grass: number; flowers: number[]; glow?: number;
  /** Lanternes accrochées aux arbres. */
  lamps?: number;
  sky: { top: number; mid: number; low: number; sun: number; stars?: number; dir?: [number, number] };
  far: number;
}
export type House = { x: number; y: number; w: number; h: number; face: 0 | 1 | 2 | 3; wall: number; roof: number; floors?: number; sign?: string; lit?: boolean };

const C = new THREE.Color(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const M = (x: number, y: number, z: number, ry: number, s: number, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, sy, s));
const rgb = (c: number, k = 1): [number, number, number] => { C.setHex(c); return [C.r * k, C.g * k, C.b * k]; };

/** Peintre : des formes simples colorées, réunies dans un seul maillage. */
export class Paint {
  p: number[] = []; n: number[] = []; c: number[] = []; t: number[] = []; i: number[] = []; m = new THREE.Matrix4(); k: number | null = null; s: number[] = []; readonly reel = NAT.on;
  at(x: number, y: number, z: number, ry = 0, s = 1): this { this.m = M(x, y, z, ry, s); return this; }
  quad(v: number[][], col: number, k: number[] = [1, 1, 1, 1]): void {
    const b = this.p.length / 3, a = new THREE.Vector3(...v[0]).applyMatrix4(this.m), d = new THREE.Vector3(...v[1]).applyMatrix4(this.m), e = new THREE.Vector3(...v[2]).applyMatrix4(this.m), f = new THREE.Vector3(...v[3]).applyMatrix4(this.m), n = d.clone().sub(a).cross(f.clone().sub(a)).normalize();
    if (!n.lengthSq()) n.copy(e).sub(d).cross(f.clone().sub(d)).normalize();
    if (NAT.on) { NAT.quad(this, [a, d, e, f], n, col, k); return; }
    [a, d, e, f].forEach((q, j) => { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(...rgb(col, k[j])); this.t.push((q.x + q.z) * 0.22, (q.y + q.z * Math.abs(n.y)) * 0.22); }); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: number, lo = 0.75, hi = 1): void {
    const s = [lo, lo, hi, hi];
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, s); this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], col, s);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], col, s); this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], col, s);
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], col, [hi, hi, hi, hi]);
  }
  /** Tronc de cône vertical. */
  tube(x: number, z: number, y0: number, y1: number, r0: number, r1: number, col: number, n = 8, lo = 0.7, hi = 1, x1 = x, z1 = z): void {
    if (NAT.on) n *= 2; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, P = (t: number, r: number, y: number, X: number, Z: number) => [X + Math.sin(t) * r, y, Z + Math.cos(t) * r]; if (NAT.on && Math.abs(y1 - y0) > 0.01) { const s = (r0 - r1) / Math.max(0.05, Math.abs(y1 - y0)), N = (t: number) => { V.set(Math.sin(t), s, Math.cos(t)).normalize().transformDirection(this.m); return [V.x, V.y, V.z]; }; NAT.nr = [N(a), N(b), N(b), N(a)]; } this.quad([P(a, r0, y0, x, z), P(b, r0, y0, x, z), P(b, r1, y1, x1, z1), P(a, r1, y1, x1, z1)], col, [lo, lo, hi, hi]); NAT.nr = null; }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.s.length) NAT.range(this, g); else g.setIndex(this.i); return g;
  }
}

let grainT: THREE.Texture | null = null, leafT: THREE.Texture | null = null;
/** Grain de pinceau commun au sol et aux murs peints. */
export function grain(): THREE.Texture {
  if (grainT) return grainT; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, r = new Rng(77); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const x = r.range(0, n), y = r.range(0, n), l = r.range(4, 18), a = r.range(-0.5, 0.5) + 1.2, v = r.chance(0.5); g.strokeStyle = v ? `rgba(255,255,255,${r.range(0.05, 0.22)})` : `rgba(70,70,70,${r.range(0.04, 0.16)})`; g.lineWidth = r.range(0.7, 2.6); for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  grainT = new THREE.CanvasTexture(c); grainT.wrapS = grainT.wrapT = THREE.RepeatWrapping; grainT.colorSpace = THREE.SRGBColorSpace; grainT.anisotropy = 4; return grainT;
}
function leaves(): THREE.Texture {
  if (leafT) return leafT; const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, r = new Rng(9);
  for (let i = 0; i < 46; i++) { const a = r.range(0, 6.28), d = Math.sqrt(r.next()) * 44, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, v = r.int(170, 255); g.save(); g.translate(x, y); g.rotate(a + r.range(-0.7, 0.7)); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 16, 7.5, 0, 0, 6.3); g.fill(); g.restore(); }
  leafT = new THREE.CanvasTexture(c); leafT.colorSpace = THREE.SRGBColorSpace; return leafT;
}

/** Feuillage : des touffes de feuilles posées sur des boules, normales tournées vers l'extérieur. */
function crown(r: Rng, blobs: number[][], per: number, size: number, dark: number, light: number): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], t: number[] = [], c: number[] = [], ix: number[] = []; const a = new THREE.Color(dark), b = new THREE.Color(light), lo = Math.min(...blobs.map(o => o[1] - o[3])), hi = Math.max(...blobs.map(o => o[1] + o[3]));
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < per; i++) {
    const y = 1 - (2 * (i + 0.5)) / per, q = Math.sqrt(1 - y * y), an = i * 2.39996 + r.range(-0.3, 0.3), d = new THREE.Vector3(Math.cos(an) * q, y, Math.sin(an) * q), o = new THREE.Vector3(bx, by, bz).addScaledVector(d, br * r.range(0.72, 1));
    const f = d.clone().add(new THREE.Vector3(r.range(-0.5, 0.5), r.range(0, 0.6), r.range(-0.5, 0.5))).normalize(), u = new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).cross(f).normalize(), v = f.clone().cross(u), s = size * r.range(0.8, 1.2), e = p.length / 3;
    const nn = d.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.45, 0)).normalize(), k = Math.min(1, Math.max(0, (o.y - lo) / (hi - lo) * 0.85 + d.y * 0.25 + r.range(-0.1, 0.1))); C.copy(a).lerp(b, k);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(o.x + (u.x * su + v.x * sv) * s, o.y + (u.y * su + v.y * sv) * s, o.z + (u.z * su + v.z * sv) * s); n.push(nn.x, nn.y, nn.z); t.push(su * 0.5 + 0.5, sv * 0.5 + 0.5); c.push(C.r, C.g, C.b); } ix.push(e, e + 1, e + 2, e, e + 2, e + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
function trunk(r: Rng, h: number, w: number, col: number, dead = false): THREE.BufferGeometry {
  const P = new Paint(), bx = r.range(-0.3, 0.3), bz = r.range(-0.3, 0.3); P.tube(0, 0, 0, 0.4, w * 1.7, w, col, 7, 0.45, 0.7); P.tube(0, 0, 0.4, h * 0.55, w, w * 0.72, col, 7, 0.7, 0.95, bx, bz); P.tube(bx, bz, h * 0.55, h, w * 0.72, dead ? 0.05 : w * 0.45, col, 7, 0.9, 1, bx * 2.4, bz * 2.4);
  for (let i = 0; i < (dead ? 6 : 2); i++) { const a = r.range(0, 6.28), y = h * r.range(0.4, 0.8), l = r.range(0.7, dead ? 1.7 : 1.1); P.tube(bx, bz, y, y + l * r.range(0.5, 1), w * 0.4, dead ? 0.02 : w * 0.16, col, 5, 0.8, 1, bx + Math.sin(a) * l, bz + Math.cos(a) * l); }
  return P.build();
}
function pine(r: Rng, dark: number, light: number): THREE.BufferGeometry {
  const P = new Paint(), n = 11; for (let k = 0; k < 5; k++) { const y0 = 1 + k * 0.92, y1 = y0 + 1.5, R = 1.75 - k * 0.32, tw = r.range(0, 6); const col = new THREE.Color(dark).lerp(new THREE.Color(light), 0.15 + k * 0.2).getHex();
    for (let i = 0; i < n; i++) { const A = (i / n) * 6.283 + tw, B = ((i + 1) / n) * 6.283 + tw, m = (A + B) / 2, ra = R * 0.78; P.quad([[Math.sin(A) * ra, y0 + 0.16, Math.cos(A) * ra], [Math.sin(m) * R, y0 - 0.12, Math.cos(m) * R], [Math.sin(B) * ra, y0 + 0.16, Math.cos(B) * ra], [0, y1, 0]], col, [0.62, 0.8, 0.62, 1.15]); } }
  return P.build();
}
function tuft(r: Rng, low: number, high: number): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], n: number[] = [], a = rgb(low, 0.8), b = rgb(high, 1.12); for (let i = 0; i < 8; i++) { const an = r.range(0, 6.28), d = r.range(0, 0.42), x = Math.cos(an) * d, z = Math.sin(an) * d, h = r.range(0.24, 0.58), w = r.range(0.035, 0.06), t = r.range(0, 3.14), lx = r.range(-0.16, 0.16), lz = r.range(-0.16, 0.16); p.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + lx, h, z + lz); c.push(...a, ...a, ...b); for (let k = 0; k < 3; k++) n.push(lx * 0.8, 1, lz * 0.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

/** Une maison à colombages, un toit de tuiles posé rang par rang, des fenêtres. */
function house(P: Paint, L: Paint, o: House, r: Rng): void {
  const W = o.w * CELL - 0.5, D = o.h * CELL - 0.5, cx = (o.x + o.w / 2) * CELL, cz = (o.y + o.h / 2) * CELL, side = o.face % 2 === 1, w = side ? D : W, d = side ? W : D, H = 2.5 * (o.floors ?? 1), wood = 0x4a3020;
  P.at(cx, 0, cz, (o.face * Math.PI) / 2); L.m.copy(P.m); const hw = w / 2, hd = d / 2;
  P.box(-hw - 0.12, 0, -hd - 0.12, hw + 0.12, 0.5, hd + 0.12, 0x8a8478, 0.55, 0.9); P.k = NAT.on ? 3 : null; P.box(-hw, 0.5, -hd, hw, H, hd, o.wall, 0.8, 1); P.k = null;
  for (let f = 0; f <= (o.floors ?? 1); f++) { const y = Math.max(0.5, f * 2.5 - 0.1); P.box(-hw - 0.07, y, -hd - 0.07, hw + 0.07, y + 0.2, hd + 0.07, wood); }
  const nb = Math.max(2, Math.round(w / 1.6)); for (let i = 0; i <= nb; i++) { const x = -hw + (w * i) / nb + (i ? i === nb ? -0.03 : 0 : 0.03); if (!i || i === nb) for (const e of [-hd, hd]) P.box(x - 0.12, 0.5, e - 0.12, x + 0.12, H, e + 0.12, wood); else P.box(x - 0.09, 0.5, -hd - 0.06, x + 0.09, H, hd + 0.06, wood); } const nd = Math.max(2, Math.round(d / 1.8)); for (let i = 1; i < nd; i++) { const z = -hd + (d * i) / nd; P.box(-hw - 0.06, 0.5, z - 0.09, hw + 0.06, H, z + 0.09, wood); }
  // Porte et fenêtres côté rue
  P.box(-0.62, 0, hd, 0.62, 2.05, hd + 0.13, wood, 0.7, 0.9); P.box(-0.48, 0.05, hd + 0.05, 0.48, 1.9, hd + 0.17, 0x7a4a28, 0.8, 1); P.box(0.28, 0.9, hd + 0.17, 0.38, 1, hd + 0.23, 0xd8a840); P.box(-0.8, 0, hd, 0.8, 0.16, hd + 0.6, 0x9a9488);
  for (let f = 0; f < (o.floors ?? 1); f++) for (let i = 0; i < nb; i++) { const x = -hw + (w * (i + 0.5)) / nb, y = f * 2.5 + 1.2; if (f === 0 && Math.abs(x) < 1.1) continue; P.box(x - 0.42, y - 0.08, hd, x + 0.42, y + 0.9, hd + 0.1, wood); (o.lit === false || NAT.c?.k === 0.55 && r.chance(0.8) ? P : L).box(x - 0.32, y, hd + 0.03, x + 0.32, y + 0.8, hd + 0.12, o.lit === false ? 0x2a3038 : 0xffb45a, 0.8, 1.1); P.box(x - 0.025, y, hd + 0.1, x + 0.025, y + 0.8, hd + 0.15, wood); P.box(x - 0.5, y - 0.2, hd, x + 0.5, y - 0.06, hd + 0.28, 0x6a4a2a); if (r.chance(0.6)) for (let k = 0; k < 4; k++) P.box(x - 0.42 + k * 0.22, y - 0.06, hd + 0.06, x - 0.26 + k * 0.22, y + r.range(0.06, 0.16), hd + 0.24, r.pick([0xe05a6a, 0xf0c04a, 0xe8e0f0, 0x6aa04a])); }
  // Toit : rangs de tuiles, chacun un peu décalé et teinté
  P.k = NAT.on ? 4 : null; const ov = 0.55, rh = Math.min(3.1, hd * 1.05 + 0.5), rows = 7, cols = Math.max(4, Math.round((w + 2 * ov) / 0.62)); const wd = (w + 2 * ov) / cols;
  for (const s of [1, -1]) for (let j = 0; j < rows; j++) { const k0 = j / rows, k1 = (j + 1.25) / rows, z0 = s * (hd + ov) * (1 - k0), z1 = s * (hd + ov) * Math.max(0, 1 - k1), y0 = H - 0.35 + (rh + 0.35) * k0, y1 = H - 0.35 + (rh + 0.35) * Math.min(1.02, k1); for (let i = 0; i < cols; i++) { const x0 = -w / 2 - ov + i * wd, x1 = x0 + wd * 0.97, l = 0.07 + r.range(0, 0.05), k = r.range(0.72, 1.08), v = s > 0 ? [[x0, y0 + l, z0], [x1, y0 + l, z0], [x1, y1, z1], [x0, y1, z1]] : [[x1, y0 + l, z0], [x0, y0 + l, z0], [x0, y1, z1], [x1, y1, z1]]; P.quad(v, o.roof, [k * 0.82, k * 0.82, k, k]); const e = s > 0 ? [[x0, y0 - 0.06, z0], [x1, y0 - 0.06, z0], [x1, y0 + l, z0], [x0, y0 + l, z0]] : [[x1, y0 - 0.06, z0], [x0, y0 - 0.06, z0], [x0, y0 + l, z0], [x1, y0 + l, z0]]; P.quad(e, o.roof, [0.4, 0.4, 0.6, 0.6]); } }
  for (const s of [1, -1]) { const x = s * hw, v = s > 0 ? [[x, H, hd], [x, H, -hd], [x, H + rh * 0.98, 0], [x, H + rh * 0.98, 0]] : [[x, H, -hd], [x, H, hd], [x, H + rh * 0.98, 0], [x, H + rh * 0.98, 0]]; P.k = NAT.on ? 3 : null; P.quad(v, o.wall, [0.85, 0.85, 1, 1]); P.k = null; P.box(x - 0.08, H, -0.1, x + 0.08, H + rh * 0.9, 0.1, wood); }
  P.k = NAT.on ? 4 : null; P.box(-hw - ov, H + rh - 0.1, -0.13, hw + ov, H + rh + 0.12, 0.13, o.roof, 0.7, 0.8); P.k = null; P.box(hw * 0.45, H + rh * 0.3, -hd * 0.55 - 0.35, hw * 0.45 + 0.7, H + rh + 0.75, -hd * 0.55 + 0.35, 0x8a7a70, 0.6, 1);
  if (o.sign) { P.box(-1.15, 2.2, hd + 0.05, 1.15, 2.32, hd + 0.75, wood); P.box(-0.95, 1.95, hd + 0.62, 0.95, 2.78, hd + 0.74, 0xc89a50, 0.85, 1); P.box(-0.8, 2.05, hd + 0.74, 0.8, 2.68, hd + 0.77, 0x3a2414); if (o.sign === 'guilde') { L.box(-0.1, 2.12, hd + 0.77, 0.1, 2.4, hd + 0.8, 0xffe8c0); L.box(-0.06, 2.42, hd + 0.77, 0.06, 2.6, hd + 0.8, 0xff9a30); } else L.box(-0.28, 2.2, hd + 0.77, 0.28, 2.52, hd + 0.8, o.sign === 'soin' ? 0x7adf6a : o.sign === 'forge' ? 0xff7a30 : 0xffd27a); }
}

export interface Sky { mesh: THREE.Mesh; u: { rev: { value: number }; sun: { value: THREE.Vector3 }; dim: { value: number }; stars: { value: number }; pk: { value: number }; top: { value: THREE.Color }; mid: { value: THREE.Color }; low: { value: THREE.Color }; far: { value: THREE.Color } } }
function dome(o: OutDef): Sky {
  const s = o.sky, u = { uTime: U.uTime, top: { value: new THREE.Color(s.top) }, mid: { value: new THREE.Color(s.mid) }, low: { value: new THREE.Color(s.low) }, col: { value: new THREE.Color(s.sun) }, far: { value: new THREE.Color(o.far) }, stars: { value: s.stars ?? 0 }, rev: { value: 0 }, dim: { value: 1 }, pano: { value: NAT.on ? NAT.ciel : null }, pk: { value: NAT.on && NAT.ciel && NAT.c ? (NAT.c.k ? 1 : 0) : 0 }, pg: { value: new THREE.Vector2(NAT.gain, NAT.tour) }, sun: { value: new THREE.Vector3(...(() => { const [a, e] = s.dir ?? [3.6, 0.32]; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)] as [number, number, number]; })()) } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 v=viewMatrix*vec4(position*80.+cameraPosition,1.); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 d; uniform float uTime,stars,rev,dim,pk; uniform sampler2D pano; uniform vec2 pg; uniform vec3 top,mid,low,col,far,sun; ${NOISE}
      void main(){ vec3 n=normalize(d); float e=n.y; vec3 c=mix(low,mid,smoothstep(0.,.22,e)); c=mix(c,top,smoothstep(.18,.8,e));
        float az=atan(n.x,n.z), sa=atan(sun.x,sun.z), a=az-sa; a=mod(a+3.14159,6.28318)-3.14159; float se=asin(sun.y), el=asin(clamp(e,-1.,1.)); vec2 p=vec2(a*cos(el),el-se);
        vec2 q=n.xz/(abs(e)+.18); float cl=fbm(q*1.3+uTime*.008); float cl2=fbm(q*2.9-uTime*.012+cl); float cm=smoothstep(.46,.74,cl*.65+cl2*.42)*smoothstep(.01,.2,e); c=mix(c,mix(mid,vec3(1.),.35)+col*.25*exp(-dot(p,p)*3.),cm*.6);
        if(stars>0.){ vec2 g=vec2(az*34.,el*44.); vec2 i=floor(g); float h=h2(i); vec2 f=fract(g)-.5; float tw=.6+.4*sin(uTime*(1.+h*3.)+h*40.); c+=stars*vec3(.9,.95,1.)*step(.93,h)*smoothstep(.22,.0,length(f))*tw*smoothstep(.05,.3,e)*(1.-cm); }
        if(pk>0.){ float pa=az-pg.y; vec3 ph=textureLod(pano,vec2(fract(atan(cos(pa),sin(pa))/6.28318+.5),asin(clamp(max(e,.004),-1.,1.))/3.14159+.5),0.).rgb*pg.x; ph=min(ph,vec3(3.)); c=mix(c,ph*dot(mix(mid,top,.4),vec3(.33))*mix(vec3(1.),c/max(dot(c,vec3(.33)),.01),.35),pk*.92); }
        // La grande bougie, visible quand on la regarde enfin
        float bw=.085+.03*smoothstep(.0,-.6,p.y); float drip=.012*sin(p.y*40.)*vn(vec2(p.y*9.,1.)); float body=smoothstep(bw+.012,bw-.006,abs(p.x)+drip)*smoothstep(-.115,-.135,p.y); vec3 wax=mix(vec3(.62,.5,.36),vec3(1.4,1.05,.6),smoothstep(-.6,-.1,p.y))*(.65+.5*smoothstep(-bw,bw,p.x)); c=mix(c,wax,body*rev); c=mix(c,vec3(.05,.03,.02),rev*smoothstep(.009,.004,abs(p.x+.01*sin(p.y*30.)))*smoothstep(-.125,-.12,p.y)*smoothstep(-.02,-.04,p.y));
        float wob=(vn(vec2(p.y*9.-uTime*1.5,uTime*.7))-.5)*.05; float r=mix(length(p),length(vec2((p.x+wob*smoothstep(-.05,.2,p.y))*(1.35+p.y*3.2),p.y*.62+.012)),.35+.65*rev); float disk=smoothstep(.1,.055,r); c+=col*(disk*2.6+.5*exp(-r*7.)+.16*exp(-r*2.2))*dim; c=mix(c,vec3(2.6,2.2,1.5)*dim,disk*.7);
        float hl=.012+.075*fbm(vec2(az*2.2,3.))+.03*vn(vec2(az*9.,1.)); c=mix(c,far*(.75+.5*vn(vec2(az*30.,el*40.))*.4),smoothstep(hl+.004,hl-.004,e)); float hh=.004+.04*fbm(vec2(az*4.,9.)); c=mix(c,far*.78,smoothstep(hh+.004,hh-.004,e)); gl_FragColor=vec4(c*mix(1.,dim,.55),1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), m); mesh.frustumCulled = false; mesh.renderOrder = 4; return { mesh, u: u as Sky['u'] };
}

/** Habille une carte d'extérieur. Appelé par World à la place des murs et des torches. */
export function dressOut(w: World, o: OutDef, seed: number, own: (x: { dispose(): void }) => void, cull: (im: THREE.InstancedMesh) => void): Sky {
  const d = w.d, r = new Rng(seed ^ 0x77aa), G = w.group, dens = lush.k;
  const t = (x: number, y: number) => (x < 0 || y < 0 || x >= d.w || y >= d.h ? T.WALL : d.tiles[y * d.w + x]), idx = (x: number, y: number) => y * d.w + x, built = new Set<number>(); for (const h of d.houses ?? []) for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) built.add(idx(x, y));
  // Distance au terrain praticable : la lisière d'abord, la forêt derrière
  const far = new Uint8Array(d.w * d.h).fill(99); let q: number[] = []; for (let i = 0; i < far.length; i++) if (d.tiles[i] !== T.WALL || d.bare?.has(i)) { far[i] = 0; q.push(i); } while (q.length) { const n: number[] = []; for (const i of q) { const x = i % d.w, y = (i / d.w) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= d.w || Y >= d.h) continue; const k = idx(X, Y); if (far[k] > far[i] + 1) { far[k] = far[i] + 1; n.push(k); } } } q = n; }
  const F = (x: number, y: number) => (x < 0 || y < 0 || x >= d.w || y >= d.h ? 5 : far[idx(x, y)]);
  const ns = (x: number, z: number, k: number) => { const X = x * k + 31.7, Z = z * k + 11.3, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453; return s - Math.floor(s); }, e = (v: number) => v * v * (3 - 2 * v), u = e(f), v = e(g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  // Sol : grille d'un mètre, colline douce sous les arbres, chemins de terre
  const low = new THREE.Color(o.low), high = new THREE.Color(o.high), path = new THREE.Color(o.path), PAD = 14, B = 12;
  const hgt = (X: number, Z: number) => { let m = 9; for (const a of [-1, 0]) for (const b of [-1, 0]) m = Math.min(m, F(Math.floor((X + a * 0.5) / CELL), Math.floor((Z + b * 0.5) / CELL))); return m < 1 ? 0 : Math.min(2.2, (m - 0.7) * 0.5) * (0.5 + ns(X, Z, 0.14)); };
  const way = (x: number, y: number) => (x < 0 || y < 0 || x >= d.w || y >= d.h ? 0 : d.tiles[idx(x, y)] !== T.WALL && (d.roomAt[idx(x, y)] < 0 || d.pave?.has(idx(x, y))) ? 1 : 0);
  const tint = (X: number, Z: number) => { const n = ns(X, Z, 0.16) * 0.65 + ns(X, Z, 0.55) * 0.35; C.copy(low).lerp(high, n); let p = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) p += way(Math.floor(X / CELL) + u, Math.floor(Z / CELL) + v); p = Math.max(0, Math.min(1, p / 4.5 + ns(X, Z, 0.7) - 0.75 + (ns(X, Z, 0.1) > 0.74 ? 0.4 : 0))); NAT.p = p; if (!NAT.on) C.lerp(path, p); const f = F(Math.floor(X / CELL), Math.floor(Z / CELL)); return f > 1 ? 0.62 : f ? 0.8 : 1; };
  const gm = NAT.on ? NAT.sol() : prep(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 1 })); own(gm);
  if (!d.void) for (let by = -PAD; by < d.h + PAD; by += B) for (let bx = -PAD; bx < d.w + PAD; bx += B) {
    const n = B * CELL, p: number[] = [], c: number[] = [], uv: number[] = [], pz: number[] = [], ix: number[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const X = bx * CELL + i, Z = by * CELL + j; const k = tint(X, Z); pz.push(NAT.p); p.push(X, hgt(X, Z) - 0.012, Z); c.push(C.r * k, C.g * k, C.b * k); NAT.on ? uv.push(X * 0.36, Z * 0.36) : uv.push(X * 0.21, Z * 0.21); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const cx = bx + (i >> 1), cy = by + (j >> 1); if (t(cx, cy) === T.HAZARD ) continue; const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (NAT.on) g.setAttribute('aP', new THREE.Float32BufferAttribute(pz, 1)); g.setIndex(ix); g.computeVertexNormals(); own(g); const m = new THREE.Mesh(g, gm); m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m);
  }
  const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], ms: THREE.Matrix4[], shadow = false, garde = false) => { if (!ms.length) { if (!garde) g.dispose(); return; } const im = new THREE.InstancedMesh(g, m, ms.length); ms.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); im.frustumCulled = false; G.add(im); own(im); if (!garde) own(g); cull(im); };
  const grassM = prep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { wind: 0.16 }), leafM = prep(new THREE.MeshStandardMaterial({ map: leaves(), vertexColors: true, roughness: 0.9, alphaTest: 0.42, side: THREE.DoubleSide }), { wind: 0.02, cut: true }), barkM = prep(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { cut: true }); own(grassM); own(leafM); own(barkM);
  // Arbres, buissons, rochers en lisière
  const V3 = 2, trees: THREE.Matrix4[][] = Array.from({ length: V3 }, () => []), bush: THREE.Matrix4[] = [], stones: THREE.Matrix4[] = [], bulbs: THREE.Matrix4[] = [];
  const cols = new Paint(), cobble = d.void || o.dense < 0.7 || !!d.bare && !d.open; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (t(x, y) === T.PILLAR) {
    const X = (x + 0.5) * CELL, Z = (y + 0.5) * CELL; if (!cobble) { trees[r.int(0, V3 - 1)].push(M(X, hgt(X, Z) - 0.1, Z, r.range(0, 6), 1.25)); continue; }
    const s = 0xb8ac98, H = d.void ? 2.2 : 3.2; cols.at(X, 0, Z, 0); cols.box(-0.75, 0, -0.75, 0.75, 0.35, 0.75, s, 0.7, 1); cols.tube(0, 0, 0.35, H, 0.5, 0.42, 0xd0c4ac, 12, 0.75, 1); cols.box(-0.62, H, -0.62, 0.62, H + 0.3, 0.62, s, 0.85, 1); cols.tube(0, 0, H + 0.3, H + 0.55, 0.3, 0.42, 0x4a3a2c, 10); }
  if (cols.p.length) put(cols.build(), NAT.on ? NAT.mats : barkM, [new THREE.Matrix4()], true);
  if (!d.void) for (let y = -4; y < d.h + 4; y++) for (let x = -4; x < d.w + 4; x++) {
    const f = F(x, y); if (!f || f > 5 || built.has(idx(x, y)) && x >= 0 && x < d.w || d.bare?.has(idx(x, y))) continue; const X = (x + r.range(0.25, 0.75)) * CELL, Z = (y + r.range(0.25, 0.75)) * CELL, h = hgt(X, Z);
    if (r.chance((f === 1 ? 0.42 : f === 2 ? 0.62 : 0.4) * o.dense)) { const s = r.range(0.82, 1.22) * (f > 2 ? 1.12 : 1); trees[r.int(0, V3 - 1)].push(M(X, h - 0.1, Z, r.range(0, 6.28), s)); if (o.lamps && r.chance(o.lamps)) bulbs.push(M(X + r.range(-0.9, 0.9), h + r.range(1.7, 2.7), Z + r.range(-0.9, 0.9), 0, r.range(0.8, 1.3))); }
    else if (f === 1 || NAT.on && r.chance(0.5)) { if (r.chance(0.3)) stones.push(M(X, h - 0.1, Z, r.range(0, 6), r.range(0.6, 1.25))); else bush.push(M(X, h, Z, r.range(0, 6), r.range(0.75, 1.2))); }
  }
  const rr = new Rng(5), grand: THREE.Matrix4[] = [], petit: THREE.Matrix4[] = [], foug: THREE.Matrix4[] = [];
  const vrai = NAT.on && o.trees !== 'cire', S = new THREE.Vector3(), gros = (m: THREE.Matrix4[], a: number, b: number) => m.map(x => x.clone().scale(S.setScalar(rr.range(a, b))));
  if (vrai) { NAT.seme('frene', gros(trees.flat(), 0.78, 1), rr, put, true); bush.forEach((m, i) => { if (i % 6 === 0) grand.push(m); else if (i % 3) petit.push(m); else foug.push(m); }); NAT.seme('arbuste', gros(grand, 0.8, 1.1), rr, put, true); NAT.seme('buisson', gros(petit, 1.8, 2.8), rr, put, true); NAT.seme('fougere', gros(foug, 1.6, 2.4), rr, put, false); }
  for (let k = 0; k < V3 && !vrai; k++) {
    if (o.trees === 'pin') { put(trunk(rr, 1.8, 0.2, o.bark), barkM, trees[k], true); put(pine(rr, o.leaf[0], o.leaf[1]), barkM, trees[k], true); }
    else if (o.trees === 'mort') put(trunk(rr, k ? 4.6 : 3.8, 0.26, o.bark, true), barkM, trees[k], true);
    else if (o.trees === 'cire') { const P = new Paint(), h = k ? 3.6 : 2.3; P.tube(0, 0, 0, 0.35, 1.05, 0.72, o.bark, 10, 0.6, 0.85); P.tube(0, 0, 0.35, h, 0.62, 0.55, o.bark, 10, 0.85, 1.1); P.tube(0, 0, h, h + 0.02, 0.55, 0.02, o.bark, 10, 1.1, 0.8); for (let i = 0; i < 5; i++) { const a = rr.range(0, 6.28), l = rr.range(0.5, 1.6); P.tube(Math.sin(a) * 0.58, Math.cos(a) * 0.58, h - l, h - 0.05, 0.13, 0.08, o.bark, 5, 1, 1.15); } P.tube(0, 0, h, h + 0.3, 0.04, 0.02, 0x201008, 5); put(P.build(), barkM, trees[k], true); }
    else { const h = k ? 3.4 : 2.7; put(trunk(rr, h, 0.24, o.bark), barkM, trees[k], true); put(crown(rr, k ? [[0, h + 0.9, 0, 1.35], [0.95, h + 0.2, 0.5, 0.95], [-0.8, h + 0.35, -0.55, 1]] : [[0, h + 0.7, 0, 1.45], [0.7, h - 0.1, -0.6, 0.9]], k ? 34 : 40, 0.62, o.leaf[0], o.leaf[1]), leafM, trees[k], true); }
  }
  if (vrai) { /* déjà semés */ } else if (o.trees !== 'mort' && o.trees !== 'cire') put(crown(rr, [[0, 0.45, 0, 0.72], [0.6, 0.32, 0.25, 0.5]], 20, 0.42, o.leaf[0], o.leaf[1]), leafM, bush); else { const P = new Paint(); for (let i = 0; i < 7; i++) { const a = rr.range(0, 6.28); P.tube(0, 0, 0, rr.range(0.5, 1.1), 0.07, 0.01, o.bark, 4, 0.7, 1, Math.sin(a) * 0.7, Math.cos(a) * 0.7); } put(P.build(), barkM, bush); }
  if (NAT.on && d.rocs) for (const n of ['falaise', 'falaise2', 'rochers'] as const) NAT.seme(n, d.rocs.filter(q => q[4] === n).map(q => M(q[0], n === 'rochers' ? 0.25 * q[3] : -0.1, q[1], q[2], q[3])), rr, put, true);
  if (NAT.on) { NAT.seme('rochers', gros(stones.filter((_, i) => i % 2), 0.8, 1.3), rr, put, true); NAT.seme('rochers2', gros(stones.filter((_, i) => !(i % 2)), 0.9, 1.5), rr, put, true); } else { const g = new THREE.IcosahedronGeometry(1, 1), p = g.getAttribute('position'), c: number[] = [], b = rgb(o.trees === 'mort' ? 0x5a5250 : 0x8c8a84); const seen = new Map<string, number>(); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const key = V.toArray().map(v => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, rr.range(0.72, 1.12)); const s = seen.get(key)!; p.setXYZ(i, V.x * s, V.y * s * 0.8 + 0.35, V.z * s); const k = 0.6 + 0.4 * (V.y * 0.5 + 0.5); c.push(b[0] * k, b[1] * k, b[2] * k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); put(g, barkM, stones, true); }
  if (bulbs.length) { const P = new Paint(); P.tube(0, 0, -0.16, 0.16, 0.11, 0.13, 0xffa23c, 6, 1, 1); P.tube(0, 0, 0.16, 0.24, 0.16, 0.03, 0x3a2412, 6); P.tube(0, 0, 0.24, 1.3, 0.012, 0.012, 0x3a2412, 3); const bm = prep(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xff9a3a, emissiveIntensity: 0.9, side: THREE.DoubleSide }), { wind: 0.03 }); own(bm); put(P.build(), bm, bulbs); }
  // Herbe et fleurs sur le terrain praticable et la lisière
  const tufts: THREE.Matrix4[][] = [[], [], []], fl: THREE.Matrix4[][] = o.flowers.map(() => []);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const f = F(x, y), k = t(x, y), i = idx(x, y); if (f > 1 || d.bare?.has(i) || built.has(i) || d.pave?.has(i) || k === T.HAZARD || k === T.PILLAR) continue; const pth = way(x, y), n = NAT.on ? 0 : o.grass * dens * (f ? 1.2 : pth ? 0.25 : 1) * (0.35 + 1.3 * ns(x * 2, y * 2, 0.17));
    for (let j = 0; j < n; j++) { if (j + r.next() > n) continue; const X = (x + r.next()) * CELL, Z = (y + r.next()) * CELL; tufts[r.int(0, 1)].push(M(X, hgt(X, Z), Z, r.range(0, 6.28), r.range(0.7, 1.25))); }
    if (NAT.on && o.grass > 1) for (let j = 0; j < 5; j++) { const X = (x + (j % 2) * 0.5 + r.range(0, 0.5)) * CELL, Z = (y + ((j >> 1) % 2) * 0.5 + r.range(0, 0.5)) * CELL; tint(X, Z); const q = NAT.p + (ns(X, Z, 0.9) - 0.5) * 0.3; if (q > 0.42) continue; const s = r.range(0.85, 1.15); tufts[j % 2].push(M(X, hgt(X, Z), Z, r.range(0, 6.28), s, s * (0.55 + 0.9 * ns(X, Z, 0.3)) * (1 - Math.max(0, q) * 1.2))); if (r.chance(0.12)) tufts[2].push(M(X, hgt(X, Z), Z, r.range(0, 6.28), r.range(1.2, 2))); }
    if (fl.length && !pth && ns(x * 2, y * 2, 0.23) > 0.6 && r.chance(0.6)) for (let j = 0; j < 3; j++) { const X = (x + r.next()) * CELL, Z = (y + r.next()) * CELL; fl[(Math.floor(ns(X, Z, 0.09) * 7)) % fl.length].push(M(X, hgt(X, Z), Z, r.range(0, 6), r.range(0.8, 1.3))); } }
  if (NAT.on) { const nb = (v: THREE.Mesh[]) => v[0].geometry.index!.count / 3; const bm = NAT.brins(); own(bm); for (const k of [0, 1]) put(NAT.nappe(rr, o.low, o.high), bm, tufts[k]); NAT.seme('herbe', tufts[2], rr, put, false, (_, v) => nb(v) > 200 && nb(v) < 400); NAT.seme('celandine', gros(fl.flat(), 1, 1.8), rr, put, false, (_, v) => nb(v) < 700); fl.length = 0; }
  else tufts.slice(0, 2).forEach(m => put(tuft(rr, o.low, o.high), grassM, m));
  if (!NAT.on) fl.forEach((m, k) => { const P = new Paint(); for (const [x, z, h] of [[0, 0, 0.42], [0.2, 0.12, 0.32], [-0.14, 0.2, 0.36]]) { P.tube(x, z, 0, h, 0.014, 0.012, 0x4a7a34, 3); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, b = a + 0.75; P.quad([[x, h, z], [x + Math.sin(a) * 0.09, h + 0.03, z + Math.cos(a) * 0.09], [x + Math.sin((a + b) / 2) * 0.12, h + 0.02, z + Math.cos((a + b) / 2) * 0.12], [x + Math.sin(b) * 0.09, h + 0.03, z + Math.cos(b) * 0.09]], o.flowers[k], [1.1, 0.95, 0.95, 0.95]); } P.box(x - 0.025, h, z - 0.025, x + 0.025, h + 0.05, z + 0.025, 0xf4c83a); } const g = P.build(); put(g, grassM, m); });
  if (d.void) { const p: number[] = [], c: number[] = [], uv: number[] = [], ix: number[] = [], cx = d.w, cz = d.h; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.2832, R = j * 2, X = cx + Math.sin(a) * R, Z = cz + Math.cos(a) * R; p.push(X, -0.012, Z); C.copy(low).lerp(high, ns(X, Z, 0.2) * 0.6 + ns(X, Z, 0.7) * 0.4); c.push(C.r, C.g, C.b); uv.push(X * 0.21, Z * 0.21); if (j < 8 && i < 48) { const k = j * 49 + i; ix.push(k, k + 49, k + 1, k + 1, k + 49, k + 50); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); own(g); const m = new THREE.Mesh(g, gm); m.receiveShadow = true; G.add(m); }
  // Maisons
  if (d.houses?.length || d.quartiers) {
    const pm = prep(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), { cut: true }), lm = prep(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa040, emissiveIntensity: 0.75, roughness: 1 }), { cut: true }); own(pm); own(lm);
    // Un maillage par quartier : dans un grand pays, seul ce qui est à l'écran est dessiné.
    for (const q of d.quartiers ?? [{ houses: d.houses!, paint: (P: Paint, L: Paint) => d.paint?.(P, L) }]) { const P = new Paint(), L = new Paint(); for (const h of q.houses) house(P, L, h, r); q.paint(P, L); if (P.p.length) { const a = P.build(); own(a); const m = new THREE.Mesh(a, NAT.on ? NAT.mats : pm); m.castShadow = m.receiveShadow = true; G.add(m); } if (L.p.length) { const b = L.build(); own(b); G.add(new THREE.Mesh(b, lm)); } }
  } else if (d.paint) { const P = new Paint(), L = new Paint(); d.paint(P, L); const pm = prep(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), { cut: true }), lm = prep(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa040, emissiveIntensity: 0.75 }), {}); own(pm); own(lm); for (const [g0, mt] of [[P, pm], [L, lm]] as const) if (g0.p.length) { const g = g0.build(); own(g); const m = new THREE.Mesh(g, NAT.on && mt === pm ? NAT.mats : mt); m.castShadow = m.receiveShadow = mt === pm; G.add(m); } }
  const s = dome(o); own(s.mesh.geometry); own(s.mesh.material as THREE.Material); G.add(s.mesh); void mergeGeometries; void Q; return s;
}
/** Meubles peints d'une pièce fermée. */
export function furnish(G: THREE.Object3D, d: Dungeon, own: (o: { dispose(): void }) => void): void {
  if (!d.paint) return; const P = new Paint(), L = new Paint(); d.paint(P, L); const pm = prep(new THREE.MeshStandardMaterial({ map: grain(), vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), {}), lm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); lm.color.setScalar(1.7); own(pm); own(lm);
  for (const [g0, mt] of [[P, pm], [L, lm]] as const) if (g0.p.length) { const g = g0.build(); own(g); const m = new THREE.Mesh(g, NAT.on && mt === pm ? NAT.mats : mt); m.castShadow = m.receiveShadow = mt === pm; G.add(m); }
}
