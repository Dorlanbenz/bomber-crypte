/** Bêtes de tous les jours : le modèle réaliste sur PC, une petite forme animée par code dans l'ancien dessin. */
import * as THREE from 'three';
import { prep } from './assets.ts';
import type { Actor, PlayOpts } from './model.ts';
import { creature, type Bete } from './quat.ts';
import { Puppet } from './special.ts';

const BALL = new THREE.SphereGeometry(1, 12, 9), LEG = new THREE.CylinderGeometry(1, 0.75, 1, 6).translate(0, -0.5, 0), CONE = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
interface Race extends Bete { /** Pelage, tête et pattes. */ a: number; b: number; /** Longueur, largeur, hauteur des pattes, en part de la taille. */ l: number; w: number; p: number; two?: boolean; horn?: 'corne' | 'bois' | 'criniere' | 'crete'; ear?: number; tail?: number; wool?: boolean; v: number; }
export const RACES: Record<string, Race> = {
  poule: { real: 'chicken', h: 0.42, a: 0xe8dcc8, b: 0xe0a030, l: 0.42, w: 0.3, p: 0.3, two: true, horn: 'crete', v: 0.9 }, canard: { real: 'duck', h: 0.4, a: 0xd8d4c8, b: 0xe09028, l: 0.5, w: 0.3, p: 0.22, two: true, v: 0.7 },
  mouton: { real: 'sheep', h: 0.95, a: 0xe8e2d4, b: 0x4a3e38, l: 0.55, w: 0.36, p: 0.4, wool: true, ear: 0.1, v: 0.7 }, chevre: { real: 'goat', h: 0.95, a: 0xc8b8a0, b: 0x6a5442, l: 0.5, w: 0.24, p: 0.46, horn: 'corne', ear: 0.12, v: 0.9 },
  vache: { real: 'cow', h: 1.45, a: 0xd8c8b0, b: 0x7a4a30, l: 0.66, w: 0.3, p: 0.42, horn: 'corne', ear: 0.1, tail: 0.4, v: 0.7 }, cochon: { real: 'pig', h: 0.75, a: 0xe0a090, b: 0xc88078, l: 0.68, w: 0.36, p: 0.3, ear: 0.14, v: 0.8 },
  chien: { real: 'german-shepherd', h: 0.72, a: 0x9a6c40, b: 0x3c2c20, l: 0.55, w: 0.2, p: 0.48, ear: 0.16, tail: 0.4, v: 1.9 }, chat: { real: 'cat', h: 0.36, a: 0xd89048, b: 0x8a5428, l: 0.55, w: 0.2, p: 0.42, ear: 0.18, tail: 0.6, v: 1.2 },
  cheval: { real: 'arabian-horse', h: 1.85, a: 0x8a5a34, b: 0x2c1c14, l: 0.5, w: 0.18, p: 0.52, horn: 'criniere', ear: 0.08, tail: 0.5, v: 1.5 }, ane: { real: 'donkey', h: 1.35, a: 0x8c8278, b: 0x4c4440, l: 0.52, w: 0.2, p: 0.48, ear: 0.24, tail: 0.4, v: 1.1 },
  cerf: { real: 'red-deer-stag', h: 1.75, a: 0x9a6a40, b: 0x5a3c26, l: 0.46, w: 0.17, p: 0.54, horn: 'bois', ear: 0.1, v: 2 }, biche: { real: 'deer', h: 1.4, a: 0xa8784c, b: 0x6a4830, l: 0.48, w: 0.17, p: 0.54, ear: 0.14, v: 2 }, renard: { real: 'fox', h: 0.6, a: 0xd86a28, b: 0x2c2018, l: 0.66, w: 0.2, p: 0.42, ear: 0.18, tail: 0.7, v: 1.8 },
  lapin: { real: 'rabbit', h: 0.36, a: 0xb09878, b: 0x8a745c, l: 0.55, w: 0.32, p: 0.26, ear: 0.36, v: 1.8 }, sanglier: { real: 'wild-boar', h: 0.95, a: 0x5a4436, b: 0x2c221c, l: 0.66, w: 0.28, p: 0.36, ear: 0.12, v: 1.4 }, ours: { real: 'bear', h: 1.5, a: 0x6a4830, b: 0x3a281c, l: 0.7, w: 0.34, p: 0.38, ear: 0.08, v: 1.2 },
};

/** Ancienne forme : un corps, une tête, des pattes qui marchent. */
class Bestiole extends Puppet {
  private g = new THREE.Group(); private head = new THREE.Group(); private tail = new THREE.Group(); private legs: THREE.Group[] = []; private r: Race; private y0: number;
  constructor(r: Race) {
    super(); this.r = r; const H = r.h!, M = (color: number) => { const m = prep(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), { char: true }, this.u); this.owned.push(m); return m; }, a = M(r.a), b = M(r.b), ink = M(0x14100e);
    const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x * H, y * H, z * H); o.scale.set(sx * H, sy * H, sz * H); o.castShadow = true; p.add(o); return o; };
    const top = r.two ? 0.72 : 0.8, bw = r.w * 0.62, y = r.p + bw * 0.75; this.y0 = y * H;
    if (r.two) { put(this.g, BALL, a, 0, y, 0, bw, bw * 0.95, r.l * 0.6); put(this.g, CONE, a, 0, y + 0.02, -r.l * 0.4, bw * 0.6, 0.34, bw * 0.4).rotation.x = -0.9; for (const s of [-1, 1]) put(this.g, BALL, a, s * bw * 0.9, y, -0.04, 0.05, bw * 0.7, r.l * 0.42); }
    else { put(this.g, BALL, a, 0, y, r.l * 0.26, bw, bw * 1.05, r.l * 0.4); put(this.g, BALL, a, 0, y - 0.01, -r.l * 0.26, bw * 0.96, bw, r.l * 0.42); if (r.wool) for (let i = 0; i < 9; i++) put(this.g, BALL, a, Math.sin(i * 2.4) * bw * 0.6, y + 0.08 + (i % 3) * 0.03, -r.l * 0.5 + (i / 8) * r.l, bw * 0.5); }
    const nz = r.two ? r.l * 0.34 : r.l * 0.62, hs = r.two ? 0.15 : 0.13 + r.w * 0.12, neck = put(this.g, LEG, r.wool ? b : a, 0, top + 0.02, nz + 0.05, hs * 0.72, top - y + 0.12, hs * 0.72); neck.rotation.x = 0.45;
    this.head.position.set(0, top * H, (nz + 0.06) * H); put(this.head, BALL, r.wool ? b : a, 0, 0, 0, hs, hs * 0.95, hs * 1.1); for (const s of [-1, 1]) put(this.head, BALL, ink, s * hs * 0.72, hs * 0.3, hs * 0.62, hs * 0.16);
    if (r.two) put(this.head, CONE, b, 0, -0.02, hs * 0.8, 0.06, 0.16, 0.06).rotation.x = 1.57; else { put(this.head, BALL, r.wool ? b : a, 0, -hs * 0.25, hs * 1.15, hs * 0.62, hs * 0.55, hs * 0.85); put(this.head, BALL, ink, 0, -hs * 0.1, hs * 1.92, hs * 0.22); }
    if (r.ear) for (const s of [-1, 1]) put(this.head, CONE, b, s * hs * 0.7, hs * 0.55, -hs * 0.2, r.ear * 0.35, r.ear, r.ear * 0.2).rotation.z = -s * 0.45;
    if (r.horn === 'corne') for (const s of [-1, 1]) put(this.head, CONE, M(0xe8dcc0), s * hs * 0.5, hs * 0.8, 0, 0.03, 0.18, 0.03).rotation.z = -s * 0.7; if (r.horn === 'crete') put(this.head, BALL, M(0xd83028), 0, hs * 1.05, 0, 0.03, 0.08, 0.1);
    if (r.horn === 'bois') for (const s of [-1, 1]) for (const [t, k] of [[0.35, 0.36], [0.9, 0.24]]) put(this.head, CONE, M(0xc8a878), s * (hs * 0.5 + (t > 0.5 ? 0.08 : 0)), hs * 0.7 + (t > 0.5 ? 0.1 : 0), 0, 0.022, k, 0.022).rotation.z = -s * t;
    if (r.horn === 'criniere') for (let i = 0; i < 5; i++) put(this.g, BALL, b, 0, top - i * 0.045 + 0.06, nz - i * 0.05 - 0.02, 0.03, 0.075, 0.06);
    if (r.tail) { this.tail.position.set(0, (y + bw * 0.6) * H, -r.l * 0.62 * H); put(this.tail, LEG, b, 0, 0, 0, 0.035 + r.tail * 0.03, r.tail, 0.035 + r.tail * 0.03); this.g.add(this.tail); }
    for (const [x, z] of r.two ? [[1, 0], [-1, 0]] : [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const l = new THREE.Group(); l.position.set(x * bw * 0.62 * H, (r.p + 0.04) * H, z * r.l * 0.42 * H); put(l, LEG, b, 0, 0, 0, r.two ? 0.03 : 0.045 + r.w * 0.05, r.p + 0.04, r.two ? 0.03 : 0.045 + r.w * 0.05); this.legs.push(l); this.g.add(l); }
    this.g.add(this.head); this.root.add(this.g);
  }
  loco(v: number): void { this.gait = v < 0.1 ? 0 : Math.min(1.2, 0.45 + v * 0.2); this.sp = v; } private sp = 0; private ph = 0;
  base(n: string, o: PlayOpts = {}): void { super.base(n, o); if (!this.gait) this.sp = 0; }
  protected pose(dt: number): void {
    const r = this.run, H = this.r.h!; this.ph += dt * (3 + this.sp * 3.2 / Math.sqrt(H)); this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 * r; }); this.g.position.y = Math.abs(Math.sin(this.ph)) * 0.05 * H * r;
    const eat = r < 0.1 ? Math.max(0, Math.sin(this.t * 0.45)) ** 3 : 0; this.head.position.y = (this.r.two ? 0.72 : 0.8) * H - eat * H * 0.42; this.head.rotation.set(eat * 0.9 + (this.r.two ? Math.sin(this.ph * 2) * 0.12 * r : 0), Math.sin(this.t * 0.6) * 0.3 * (1 - r) * (1 - eat), 0); this.tail.rotation.set(0.35 + r * 0.5, 0, Math.sin(this.t * 3) * 0.25); if (this.name === 'die') this.g.rotation.z = Math.min(1.5, this.p * 2.2);
  }
}
export function bete(id: string): Actor { const r = RACES[id]; return creature({ real: r.real, h: r.h, kind: r.kind }, () => new Bestiole(r)); }
