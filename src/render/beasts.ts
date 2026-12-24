/** Créatures de l'histoire, animées par code : champignon, loup, feu follet, chevalier de cire, Vieille Souche, Reine Gelée. */
import * as THREE from 'three';
import { prep } from './assets.ts';
import { Slime } from './critter.ts';
import { orb } from './fx.ts';
import { clamp, ease, Puppet } from './special.ts';

const BALL = new THREE.SphereGeometry(1, 16, 12), CAP = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), CONE = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
const LIMB = new THREE.CylinderGeometry(0.6, 1, 1, 7).translate(0, 0.5, 0), WAX = (() => { const p = [[0.001, 0], [1.12, 0], [1.2, 0.06], [1, 0.14], [0.94, 0.5], [0.98, 0.8], [0.9, 0.96], [0.7, 1], [0.001, 0.94]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 18); })();
const FLAME = (() => { const p = [[0.001, 0], [0.7, 0.16], [1, 0.42], [0.72, 0.9], [0.34, 1.5], [0.001, 2.1]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 12); })();

abstract class Beast extends Puppet {
  protected g = new THREE.Group();
  constructor(size: number) { super(); this.g.scale.setScalar(size); this.root.add(this.g); }
  protected mat(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial { const m = prep(new THREE.MeshStandardMaterial(o), { char: true }, this.u); this.owned.push(m); return m; }
  protected put(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; }
  protected eyes(p: THREE.Object3D, col: number, x: number, y: number, z: number, r: number): void { for (const s of [-1, 1]) { const e = orb(col, r); e.position.set(s * x, y, z); p.add(e); } }
  /** Recul au choc : -1 à 1. */
  protected get flinch(): number { return this.name.startsWith('Hit') ? Math.sin(this.p * 9) * (1 - this.p) : 0; }
  protected get dead(): number { return this.name === 'die' ? ease(this.p) : 0; }
}

/** Champignon : il se gonfle, puis crache ses spores. */
export class Champi extends Beast {
  private hat = new THREE.Group(); private feet: THREE.Mesh[] = [];
  constructor(size = 1, col = 0xd04a3a) {
    super(size); const top = this.mat({ color: col, roughness: 0.45 }), dot = this.mat({ color: 0xfff2d8, roughness: 0.8, emissive: 0x4a4030 }), skin = this.mat({ color: 0xe8d8b8, roughness: 0.8 }), ink = this.mat({ color: 0x120c0a, roughness: 0.3 });
    this.put(this.g, WAX, skin, 0, 0.12, 0, 0.3, 0.6, 0.3); this.hat.position.y = 0.6; this.put(this.hat, CAP, top, 0, 0, 0, 0.66, 0.52, 0.66); this.put(this.hat, CAP, skin, 0, 0.02, 0, 0.6, -0.08, 0.6);
    for (const [a, b, r] of [[0.4, 0.5, 0.12], [2.1, 0.7, 0.1], [3.6, 0.45, 0.14], [5, 0.8, 0.09], [1.2, 1.05, 0.08], [4.3, 1.1, 0.08], [0, 0, 0.13]]) { const k = Math.sin(b), o = this.put(this.hat, BALL, dot, Math.cos(a) * k * 0.65, Math.cos(b) * 0.51, Math.sin(a) * k * 0.65, r, r * 0.45, r); o.castShadow = false; }
    for (const s of [-1, 1]) { this.put(this.g, BALL, ink, s * 0.11, 0.42, 0.27, 0.045, 0.08, 0.03); this.feet.push(this.put(this.g, BALL, skin, s * 0.16, 0.08, 0.06, 0.13, 0.09, 0.18)); } const brow = this.put(this.g, BALL, ink, 0, 0.29, 0.29, 0.07, 0.022, 0.02); brow.castShadow = false;
    this.g.add(this.hat);
  }
  protected pose(): void {
    const w = this.wind, h = this.hit, k = this.t * 11, puff = w * (1 - ease(clamp(h * 4))), d = this.dead;
    this.hat.scale.set(1 + puff * 0.35, 1 + puff * 0.45 - (h > 0 ? Math.sin(h * 3.14) * 0.35 : 0), 1 + puff * 0.35); this.hat.rotation.z = Math.sin(k) * 0.12 * this.run + this.flinch * 0.4 + Math.sin(this.t * 2) * 0.04; this.g.rotation.z = Math.sin(k) * 0.09 * this.run; this.g.rotation.x = -d * 1.5 - this.flinch * 0.3;
    this.g.position.y = Math.abs(Math.sin(k)) * 0.08 * this.run; this.feet[0].position.z = 0.06 + Math.sin(k) * 0.14 * this.run; this.feet[1].position.z = 0.06 - Math.sin(k) * 0.14 * this.run;
  }
}

/** Loup de brume, ou molosse de braise quand `hot` : quatre pattes, galop, morsure, hurlement. */
export class Wolf extends Beast {
  private body = new THREE.Group(); private head = new THREE.Group(); private jaw: THREE.Mesh; private tail = new THREE.Group(); private legs: { a: THREE.Group; b: THREE.Group; f: number; s: number }[] = [];
  constructor(size = 1, hot = false, tenue?: 'griffon' | 'os') {
    super(size); const fur = this.mat({ color: tenue === 'griffon' ? 0xb0803a : tenue ? 0xd8ceb4 : hot ? 0x2a1c1a : 0x7e8698, roughness: 0.9 }), pale = this.mat({ color: hot ? 0x3a2420 : 0xc8ccd6, roughness: 0.9 }), dark = this.mat({ color: hot ? 0x120c0c : 0x3c4252, roughness: 0.8 }), lava = this.mat({ color: 0xff6a20, emissive: 0xff5a10, emissiveIntensity: 1.6 }), fang = this.mat({ color: 0xf4ecd8, roughness: 0.4 });
    this.body.position.y = 0.78; this.put(this.body, BALL, fur, 0, 0.04, 0.3, 0.3, 0.33, 0.4); this.put(this.body, BALL, fur, 0, 0, -0.28, 0.24, 0.26, 0.42); this.put(this.body, BALL, pale, 0, -0.1, 0.36, 0.2, 0.22, 0.34); for (const [z, r] of [[0.42, 0.26], [0.2, 0.22], [-0.05, 0.16]]) this.put(this.body, CONE, dark, 0, 0.2, z, 0.12, r, 0.16).rotation.x = -0.6;
    if (hot) for (const [x, y, z] of [[0.24, 0.16, 0.34], [-0.24, 0.16, 0.34], [0.2, 0.12, -0.2], [-0.2, 0.12, -0.2], [0, 0.28, -0.35]]) this.put(this.body, BALL, lava, x, y, z, 0.05, 0.03, 0.15).castShadow = false;
    this.head.position.set(0, 0.24, 0.66); this.put(this.head, BALL, fur, 0, 0, 0, 0.21, 0.2, 0.22); this.put(this.head, BALL, pale, 0, -0.03, 0.22, 0.11, 0.09, 0.2); this.put(this.head, BALL, dark, 0, 0.01, 0.42, 0.045); this.jaw = this.put(this.head, BALL, hot ? lava : dark, 0, -0.1, 0.18, 0.085, 0.04, 0.18);
    for (const s of [-1, 1]) { this.put(this.head, CONE, dark, s * 0.13, 0.12, -0.04, 0.075, 0.24, 0.05).rotation.z = -s * 0.25; this.put(this.head, CONE, fang, s * 0.06, -0.06, 0.34, 0.02, -0.08, 0.02); } this.eyes(this.head, hot ? 0xffb030 : 0x9ae8ff, 0.1, 0.05, 0.17, 0.04); this.body.add(this.head);
    this.tail.position.set(0, 0.08, -0.64); const tl = this.put(this.tail, BALL, hot ? lava : fur, 0, 0, -0.26, 0.09, 0.09, 0.32); void tl; this.body.add(this.tail);
    for (const f of [1, -1]) for (const s of [-1, 1]) { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.17, -0.06, f * 0.34 - 0.02); this.put(a, LIMB, fur, 0, 0, 0, 0.1, -0.4, 0.12); b.position.y = -0.36; this.put(b, LIMB, dark, 0, 0, 0, 0.055, -0.36, 0.06); this.put(b, BALL, dark, 0, -0.35, 0.05, 0.075, 0.045, 0.11); a.add(b); this.body.add(a); this.legs.push({ a, b, f, s }); }
    this.g.add(this.body);
    if (tenue) { const p = this.mat({ color: tenue === 'os' ? 0x8a7f68 : 0xe8d8b0, roughness: 0.9, side: THREE.DoubleSide }); if (tenue === 'griffon') { const b = this.put(this.head, CONE, this.mat({ color: 0xe0a030, roughness: 0.4, metalness: 0.4 }), 0, 0.02, 0.2, 0.13, 0.5, 0.15); b.rotation.x = 1.9; } else for (const s of [-1, 1]) this.put(this.head, CONE, p, s * 0.12, 0.14, -0.05, 0.05, 0.5, 0.05).rotation.set(-1, 0, -s * 0.3); for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.18, 0.22, 0.2); for (let i = 0; i < 5; i++) { const q = this.put(a, BALL, tenue === 'os' ? p : i % 2 ? fur : p, s * (0.42 + i * 0.1), 0.18 - i * 0.05, -i * 0.13, 0.55 - i * 0.05, 0.02, tenue === 'os' ? 0.035 : 0.1); q.rotation.y = s * (0.15 + i * 0.16); q.rotation.z = s * 0.35; } this.body.add(a); this.wings.push(a); } }
  }
  private wings: THREE.Group[] = [];
  protected pose(): void {
    this.wings.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (Math.sin(this.t * (3 + this.run * 6)) * (0.12 + this.wind * 0.5) + 0.1); });
    const w = this.wind, h = this.hit, n = this.name, d = this.dead, k = this.t * 13, r = this.run, back = h > 0 ? 1 - ease(clamp(h * 5)) : w, snap = h > 0 ? Math.sin(Math.min(1, h * 2.4) * 3.14) : 0, howl = n === 'hurle' ? w * (1 - ease(clamp((h - 0.5) * 2))) : 0, low = howl ? 0 : back;
    this.body.position.y = 0.78 + Math.abs(Math.sin(k)) * 0.1 * r - low * 0.22 - d * 0.5 + Math.sin(this.t * 2.6) * 0.012; this.body.position.z = -low * 0.2 + snap * 0.35; this.body.rotation.set(Math.sin(k) * 0.12 * r + low * 0.12 - snap * 0.3 - howl * 0.2, 0, d * 1.5 + this.flinch * 0.2);
    this.head.rotation.x = -howl * 1.1 + low * 0.25 - Math.sin(k) * 0.1 * r + Math.sin(this.t * 1.3) * 0.05; this.head.rotation.y = Math.sin(this.t * 0.7) * 0.2 * (1 - r) * (n ? 0 : 1); this.jaw.rotation.x = Math.max(low * 0.6, howl * 0.5, snap * 0.2) ; this.jaw.position.y = -0.1 - this.jaw.rotation.x * 0.1;
    this.tail.rotation.set(0.5 - r * 0.5 + howl * 0.4, Math.sin(this.t * 4) * 0.25, 0); for (const q of this.legs) { const o = k + (q.f > 0 ? 0 : 2.4) + q.s * 0.35, a = Math.sin(o) * 0.85 * r; q.a.rotation.x = a - low * 0.5 * q.f - snap * 0.8 * q.f; q.b.rotation.x = Math.max(0, Math.cos(o)) * 1.1 * r + low * 0.7 + d * 0.6; }
  }
}

/** Feu follet : une flamme qui a froid. */
export class Wisp extends Beast {
  private a: THREE.Mesh; private b: THREE.Mesh; private sat: THREE.Mesh[] = [];
  constructor(size = 1, col = 0x60d8ff) {
    super(size); const c = new THREE.Color(col), out = this.mat({ color: c, emissive: c, emissiveIntensity: 0.9, transparent: true, opacity: 0.55, depthWrite: false }), core = this.mat({ color: 0xffffff, emissive: c.clone().lerp(new THREE.Color(0xffffff), 0.6), emissiveIntensity: 1.4 }), ink = this.mat({ color: 0x0a1420 });
    this.a = this.put(this.g, FLAME, out, 0, 0, 0, 0.42); this.b = this.put(this.g, FLAME, core, 0, 0.1, 0, 0.23); this.a.castShadow = false; for (const s of [-1, 1]) this.put(this.g, BALL, ink, s * 0.12, 0.28, 0.24, 0.05, 0.09, 0.04); for (let i = 0; i < 3; i++) { const o = orb(col, 0.07); this.g.add(o); this.sat.push(o); }
  }
  protected pose(): void {
    const w = this.wind, h = this.hit, t = this.t, f = 1 + Math.sin(t * 13) * 0.07 + Math.sin(t * 21) * 0.04, big = 1 + w * 0.35 - h * 0.35, d = 1 - this.dead; this.g.position.y = 0.75 + Math.sin(t * 2.4) * 0.14; this.g.rotation.set(this.run * 0.35, 0, this.flinch * 0.6 + Math.sin(t * 3) * 0.08);
    this.a.scale.set(0.42 * big * d, 0.42 * f * big * d + 0.001, 0.42 * big * d); this.b.scale.set(0.23 * big, 0.23 * (2 - f) * big * d + 0.001, 0.23 * big); this.sat.forEach((o, i) => { const a = t * (2 + w * 5) + i * 2.09, r = 0.55 + w * 0.15; o.position.set(Math.sin(a) * r, 0.35 + Math.sin(t * 3 + i) * 0.15, Math.cos(a) * r); });
  }
}

/** Ciergeux : garde de cire du château. Sa flamme est aussi sa tête. */
export class Waxman extends Beast {
  private top = new THREE.Group(); private arms: THREE.Group[] = []; private fire: THREE.Mesh; private hot: THREE.Mesh;
  constructor(size = 1, col = 0xf2e4c0) {
    super(size); const wax = this.mat({ color: col, roughness: 0.35, emissive: 0x2a1c08 }), brass = this.mat({ color: 0xb8842c, roughness: 0.35, metalness: 0.7, emissive: 0x201404 }), ink = this.mat({ color: 0x140c06 }), fl = this.mat({ color: 0xffa030, emissive: 0xff8a20, emissiveIntensity: 1.5, transparent: true, opacity: 0.75, depthWrite: false }), wh = this.mat({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 1.6 });
    this.put(this.g, WAX, brass, 0, 0, 0, 0.46, 0.16, 0.46); this.put(this.top, WAX, wax, 0, 0.1, 0, 0.34, 1.35, 0.34); for (const [a, y, r] of [[0.6, 1.2, 0.09], [1.9, 1.05, 0.07], [3.4, 1.15, 0.1], [4.8, 0.9, 0.08], [5.6, 1.25, 0.06]]) this.put(this.top, BALL, wax, Math.cos(a) * 0.32, y, Math.sin(a) * 0.32, r * 0.8, r * 2.6, r * 0.8);
    for (const s of [-1, 1]) { this.put(this.top, BALL, ink, s * 0.12, 1.04, 0.29, 0.05, 0.1, 0.04); const a = new THREE.Group(); a.position.set(s * 0.36, 0.86, 0); this.put(a, LIMB, wax, 0, 0, 0, 0.1, -0.5, 0.1); this.put(a, BALL, wax, 0, -0.52, 0, 0.13); if (s > 0) { const p = this.put(a, LIMB, brass, 0, -0.52, 0, 0.045, 1.5, 0.045); p.rotation.x = 1.57; p.position.z = -0.4; const tip = this.put(a, CONE, brass, 0, -0.52, 1.05, 0.1, 0.34, 0.05); tip.rotation.x = 1.57; } this.arms.push(a); this.top.add(a); }
    this.put(this.top, BALL, ink, 0, 0.86, 0.32, 0.09, 0.025, 0.02); this.put(this.top, LIMB, ink, 0, 1.4, 0, 0.025, 0.16, 0.025); this.fire = this.put(this.top, FLAME, fl, 0, 1.48, 0, 0.2); this.hot = this.put(this.top, FLAME, wh, 0, 1.52, 0, 0.1); this.fire.castShadow = this.hot.castShadow = false; this.g.add(this.top);
  }
  protected pose(): void {
    const w = this.wind, h = this.hit, n = this.name, t = this.t, k = t * 9, d = this.dead, up = h > 0 ? 1 - ease(clamp(h * 5)) : w, st = h > 0 ? Math.sin(Math.min(1, h * 2) * 3.14) : 0, f = 1 + Math.sin(t * 14) * 0.1;
    this.g.position.y = Math.abs(Math.sin(k)) * 0.12 * this.run; this.top.scale.set(1 + d * 0.7, 1 - d * 0.82 - Math.abs(Math.sin(k)) * 0.05 * this.run, 1 + d * 0.7); this.top.rotation.set(-up * 0.25 + st * 0.35, n === 'pique' ? -up * 0.6 + st * 0.3 : 0, Math.sin(k) * 0.08 * this.run + this.flinch * 0.25);
    this.arms[1].rotation.x = n === 'pique' ? up * 0.5 - st * 0.4 : n ? -up * 2.4 : -0.1 + Math.sin(k) * 0.2 * this.run; this.arms[1].position.z = n === 'pique' ? -up * 0.35 + st * 0.6 : 0; this.arms[0].rotation.x = n && n !== 'pique' ? -up * 2.4 - st : -Math.sin(k) * 0.3 * this.run; const q = (1 - d) * (1 + w * 0.7); this.fire.scale.set(0.2 * q + 0.001, 0.22 * f * q + 0.001, 0.2 * q + 0.001); this.hot.scale.set(0.1 * q + 0.001, 0.12 * (2 - f) * q + 0.001, 0.1 * q + 0.001);
  }
}

/** Vieille Souche : un arbre qui n'a jamais aimé les bûcherons. */
export class Stump extends Beast {
  private cous: THREE.Group[] = [];
  private trunk = new THREE.Group(); private arms: { a: THREE.Group; b: THREE.Group; s: number }[] = []; private leaf: THREE.Mesh[] = []; private maw: THREE.Mesh; private roots: THREE.Mesh[] = [];
  constructor(size = 1, hydre = false) {
    super(size); const bark = this.mat({ color: hydre ? 0x2e6a58 : 0x5a3d28, roughness: 0.95 }), pale = this.mat({ color: 0x8a6242, roughness: 0.9 }), moss = this.mat({ color: 0x5c8a34, roughness: 0.95, emissive: 0x0c1804 }), ink = this.mat({ color: 0x0c0604 }), glow = this.mat({ color: 0xffa030, emissive: 0xff7a10, emissiveIntensity: 1.3 });
    this.put(this.trunk, LIMB, bark, 0, 0, 0, 0.78, 1.7, 0.7); this.put(this.trunk, LIMB, pale, 0, 1.5, 0, 0.56, 0.35, 0.5); this.put(this.trunk, BALL, bark, 0, 1.25, 0.32, 0.5, 0.16, 0.26).rotation.x = 0.3; this.put(this.trunk, CONE, bark, 0, 1.02, 0.48, 0.11, 0.42, 0.12).rotation.x = 1.9; this.maw = this.put(this.trunk, BALL, ink, 0, 0.62, 0.5, 0.33, 0.12, 0.2); this.put(this.trunk, BALL, glow, 0, 0.6, 0.46, 0.22, 0.07, 0.18).castShadow = false; this.eyes(this.trunk, 0xffb040, 0.24, 1.06, 0.55, 0.085);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.55; this.put(this.trunk, CONE, bark, Math.cos(a) * 0.4, 1.7, Math.sin(a) * 0.36, 0.1, 0.35 + (i % 3) * 0.16, 0.1); this.leaf.push(this.put(this.trunk, BALL, moss, Math.cos(a) * r, 2.05 + (i % 2) * 0.24, Math.sin(a) * r, 0.42, 0.34, 0.42)); const q = this.put(this.g, LIMB, bark, Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.5, 0.17, 0.85, 0.15); q.rotation.set(Math.sin(a) * 1.45, 0, -Math.cos(a) * 1.45); this.roots.push(q); }
    for (const s of [-1, 1]) { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.6, 1.3, 0.05); this.put(a, LIMB, bark, 0, 0, 0, 0.19, -0.95, 0.19); b.position.y = -0.88; this.put(b, LIMB, pale, 0, 0, 0, 0.16, -0.85, 0.16); for (let i = -1; i < 2; i++) this.put(b, CONE, bark, i * 0.13, -0.8, 0.02, 0.07, -0.42, 0.07).rotation.z = i * 0.35; this.put(b, BALL, moss, 0, -0.1, 0, 0.24, 0.16, 0.24); a.add(b); this.trunk.add(a); this.arms.push({ a, b, s }); }
    this.g.add(this.trunk); if (hydre) for (const s of [-1, 0, 1]) { const c = new THREE.Group(); c.position.set(s * 0.42, 1.75, 0.1); this.put(c, LIMB, bark, 0, 0, 0, 0.2, 1.1, 0.2); this.put(c, BALL, bark, 0, 1.15, 0.14, 0.24, 0.2, 0.36); this.put(c, BALL, pale, 0, 1.06, 0.24, 0.16, 0.07, 0.28); this.eyes(c, 0xffe060, 0.13, 1.24, 0.34, 0.05); c.rotation.z = -s * 0.4; this.trunk.add(c); this.cous.push(c); }
  }
  protected pose(): void {
    this.cous.forEach((c, i) => { c.rotation.x = Math.sin(this.t * 1.7 + i * 2) * 0.16 + this.wind * -0.4 + (this.hit > 0 ? 0.6 * Math.sin(Math.min(1, this.hit * 2) * 3.14) : 0); });
    const w = this.wind, h = this.hit, n = this.name, t = this.t, d = this.dead, k = t * 5, up = h > 0 ? 1 - ease(clamp(h * 5)) : w, dn = ease(clamp(h * 5)) * (1 - ease(clamp((h - 0.5) * 2)));
    this.trunk.rotation.set(-up * 0.2 + dn * 0.42 + d * 1.35, 0, Math.sin(k) * 0.07 * this.run + Math.sin(t * 1.1) * 0.02 + this.flinch * 0.08); this.g.position.y = Math.abs(Math.sin(k)) * 0.05 * this.run - d * 0.3; this.maw.scale.y = 0.12 + (n === 'graines' || n === 'cri' ? up * 0.26 + dn * 0.2 : up * 0.1) + Math.sin(t * 2) * 0.01;
    for (const q of this.arms) { q.a.rotation.set(-0.25 + Math.sin(k + q.s) * 0.25 * this.run, 0, q.s * (0.35 + Math.sin(t * 1.3) * 0.05)); q.b.rotation.set(-0.5, 0, 0); if (n === 'marteau' || n === 'racines') { q.a.rotation.x = -2.7 * up - 1.1 * dn; q.b.rotation.x = -0.5 * up; } else if (n === 'balaye' && q.s > 0) { q.a.rotation.set(-1.4, 0, 1.3 * up - 1.4 * dn); q.b.rotation.x = -0.2; } else if (n) { q.a.rotation.z = q.s * (0.35 + up * 1.5); } }
    this.leaf.forEach((o, i) => { o.position.y = 2.05 + (i % 2) * 0.24 + Math.sin(t * 2 + i) * 0.03 + dn * Math.sin(t * 40 + i) * 0.06; }); this.roots.forEach((o, i) => { o.scale.y = 0.85 + (n === 'racines' ? up * -0.4 + dn * 0.5 : Math.sin(k + i * 2) * 0.1 * this.run); });
  }
}

/** Reine Gelée : une gelée, en trois fois plus grand, avec une couronne et des principes. */
export class Queen extends Slime {
  private crown = new THREE.Group(); private z: number;
  constructor(size = 2.4, color = 0xf0b030) {
    super(color, size); this.z = size; const gold = prep(new THREE.MeshStandardMaterial({ color: 0xffd050, roughness: 0.25, metalness: 0.7, emissive: 0x8a5808 }), { char: true }, this.u), gem = prep(new THREE.MeshStandardMaterial({ color: 0xe03050, emissive: 0xa01030 }), { char: true }, this.u); this.owned.push(gold, gem);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, c = new THREE.Mesh(CONE, gold); c.position.set(Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24); c.scale.set(0.09, 0.26, 0.05); c.rotation.y = a; const b = new THREE.Mesh(BALL, gem); b.position.set(Math.sin(a) * 0.25, 0.03, Math.cos(a) * 0.25); b.scale.setScalar(0.035); this.crown.add(c, b); } const r = new THREE.Mesh(LIMB, gold); r.scale.set(0.28, 0.07, 0.28); this.crown.add(r); this.crown.scale.setScalar(size); this.root.add(this.crown);
  }
  protected pose(): void { super.pose(); const b = this.root.children[0], y = b.scale.y; this.crown.position.y = b.position.y + y * 1.2; this.crown.rotation.set(Math.sin(this.t * 2.3) * 0.06 + b.rotation.x, this.t * 0.2, Math.sin(this.t * 1.7) * 0.08); this.crown.scale.setScalar(this.z * (this.name === 'die' ? 1 : 1)); }
}

/** Fabrique la créature d'un ennemi de l'histoire, ou rien si ce n'en est pas une. */
export function beast(id: string, size: number, tint?: number): Puppet | null {
  switch (id) {
    case 'champi': return new Champi(size, tint); case 'loup': return new Wolf(size); case 'molosse': return new Wolf(size, true); case 'follet': return new Wisp(size, tint);
    case 'ciergeux': return new Waxman(size, tint); case 'souche': return new Stump(size); case 'reine': return new Queen(size, tint); case 'griffon': return new Wolf(size, false, 'griffon'); case 'dragonos': return new Wolf(size, false, 'os'); case 'hydre': return new Stump(size, true); default: return null;
  }
}
