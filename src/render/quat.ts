/** Bêtes et monstres réalistes : clips d'origine s'ils existent, sinon des os posés d'après la forme du corps et animés par code. */
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { borne, EYE, prep, type CharUniforms } from './assets.ts';
import type { Actor, PlayOpts } from './model.ts';
import { reel, want } from './reel.ts';
import { clamp, ease, Puppet } from './special.ts';

export type Kind = 'quad' | 'bird' | 'wing' | 'snake' | 'bug' | 'blob' | 'man';
export interface Bete { real: string; kind?: Kind; /** Taille voulue en mètres (hauteur), sinon celle du modèle. */ h?: number; k?: number; hue?: number; glow?: number; }
const KIND: Record<string, Kind> = {};
const set = (k: Kind, s: string): void => { for (const n of s.split(' ')) KIND[n] = k; };
set('bird', 'crow chicken duck owl eagle cockatrice velociraptor harpy'); set('wing', 'griffin manticore dragon baby-dragon wyvern bone-dragon crystal-dragon chimera sphinx phoenix'); set('snake', 'snake cobra basilisk kraken'); set('bug', 'giant-forest-spider scorpion crab lobster'); set('blob', 'slime frog'); set('man', 'treant lich ogre minotaur medusa frost-giant kobold magma-elemental mothman horror-monster stone-gargoyle treasure-chest-mimic');
KIND['treasure-chest-mimic'] = 'blob';
export const kindOf = (n: string): Kind => KIND[n] ?? 'quad';

const st = (a: number, b: number, x: number): number => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
interface Rig { bones: [string, number, number, number, number][]; geo: THREE.BufferGeometry[]; h: number; leg: number; mat: THREE.MeshStandardMaterial; }
const rigs = new WeakMap<object, Rig>();

/** Pose des os d'après les sommets : pattes trouvées au sol, tête devant, queue derrière. L'avant du modèle est +z. */
function rig(scene: THREE.Object3D, kind: Kind): Rig {
  const old = rigs.get(scene); if (old) return old;
  const ms: THREE.Mesh[] = []; scene.traverse(o => { if ((o as THREE.Mesh).isMesh) ms.push(o as THREE.Mesh); }); ms.sort((a, b) => Number(/loin/.test(a.name)) - Number(/loin/.test(b.name)));
  const P = ms[0].geometry.attributes.position, N = P.count, lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(); const v = new THREE.Vector3(); for (let i = 0; i < N; i++) { v.fromBufferAttribute(P, i); lo.min(v); hi.max(v); } const H = hi.y - lo.y, L = hi.z - lo.z, W = Math.max(hi.x, -lo.x);
  const B: Rig['bones'] = [['body', -1, 0, H * 0.5, 0]]; const add = (n: string, p: number, x: number, y: number, z: number): number => B.push([n, p, x, y, z]) - 1; const wt: ((x: number, y: number, z: number) => [number, number][]) [] = []; let leg = H * 0.45;
  /** Centre et étendue des sommets au ras du sol d'un quart du corps. */
  const foot = (f: (x: number, z: number) => boolean, t = 0.09): { x: number; z: number; r: number } => { let n = 0, X = 0, Z = 0; const l: number[] = []; for (let i = 0; i < N; i++) { const x = P.getX(i), y = P.getY(i) - lo.y, z = P.getZ(i); if (y < H * t && f(x, z)) { X += x; Z += z; n++; l.push(z); } } l.sort((a, b) => a - b); return n ? { x: X / n, z: Z / n, r: Math.max(H * 0.06, (l[Math.floor(n * 0.93)] - l[Math.floor(n * 0.07)]) / 2) } : { x: 0, z: 0, r: H * 0.1 }; };
  if (kind === 'quad' || kind === 'wing') {
    leg = H * 0.46; const zm = (() => { const l: number[] = []; for (let i = 0; i < N; i++) if (P.getY(i) - lo.y < H * 0.07) l.push(P.getZ(i)); l.sort((a, b) => a - b); return (l[Math.floor(l.length * 0.05)] + l[Math.floor(l.length * 0.95)]) / 2; })();
    const F = [foot((x, z) => x > 0 && z > zm), foot((x, z) => x < 0 && z > zm), foot((x, z) => x > 0 && z <= zm), foot((x, z) => x < 0 && z <= zm)], fz = (F[0].z + F[1].z) / 2, bz = (F[2].z + F[3].z) / 2, nz = fz + (hi.z - fz) * 0.3, hd = add('head', 0, 0, H * 0.72, nz), tl = add('tail', 0, 0, H * 0.6, bz - Math.abs(bz - lo.z) * 0.35);
    F.forEach((f, i) => { const a = add('leg' + i, 0, f.x, leg, f.z), b = add('shin' + i, a, f.x, leg * 0.5, f.z), s = i % 2 ? -1 : 1, r = Math.max(f.r, H * 0.09); wt.push((x, y, z) => { const w = st(leg * 1.12, leg * 0.72, y) * st(-0.012 * H, 0.02 * H, x * s) * st(r * 2.3, r * 1.3, Math.abs(z - f.z)), l = st(leg * 0.62, leg * 0.42, y); return [[a, w * (1 - l)], [b, w * l]]; }); });
    wt.push((x, y, z) => [[hd, st(nz - L * 0.04, nz + L * 0.12, z + (y - H * 0.6) * 0.25) * st(leg * 0.75, leg * 1.15, y)]]); const tz = B[tl][4]; wt.push((x, y, z) => [[tl, st(tz + L * 0.02, tz - L * 0.12, z) * st(H * 0.05, H * 0.2, y + (tz - z))]]);
    if (kind === 'wing') for (const s of [1, -1]) { const w = add(s > 0 ? 'wingL' : 'wingR', 0, s * W * 0.2, H * 0.62, (fz + bz) / 2); wt.push((x, y) => [[w, st(W * 0.22, W * 0.42, x * s) * st(leg * 0.6, leg * 1.05, y)]]); }
  } else if (kind === 'bird') {
    leg = H * 0.3; const F = [foot(x => x > 0), foot(x => x < 0)], hd = add('head', 0, 0, H * 0.68, (F[0].z + F[1].z) / 2 + L * 0.08), tl = add('tail', 0, 0, H * 0.45, -L * 0.18); F.forEach((f, i) => { const a = add('leg' + i, 0, f.x, leg, f.z), b = add('shin' + i, a, f.x, leg * 0.5, f.z), s = i ? -1 : 1; wt.push((x, y) => { const w = st(leg * 1.1, leg * 0.75, y) * st(-0.01 * H, 0.015 * H, x * s), l = st(leg * 0.6, leg * 0.4, y); return [[a, w * (1 - l)], [b, w * l]]; }); });
    wt.push((x, y) => [[hd, st(H * 0.62, H * 0.74, y)]]); wt.push((x, y, z) => [[tl, st(-L * 0.16, -L * 0.34, z) * st(leg * 0.5, leg, y)]]); for (const s of [1, -1]) { const w = add(s > 0 ? 'wingL' : 'wingR', 0, s * W * 0.45, H * 0.58, 0); wt.push((x, y) => [[w, st(W * 0.5, W * 0.75, x * s) * st(leg * 0.8, leg * 1.2, y) * 0.9]]); }
  } else if (kind === 'man') {
    leg = H * 0.46; const F = [foot(x => x > 0), foot(x => x < 0)], hd = add('head', 0, 0, H * 0.82, 0), sh = H * 0.13; F.forEach((f, i) => { const s = i ? -1 : 1, a = add('leg' + i, 0, f.x * 0.7, leg, 0), b = add('shin' + i, a, f.x * 0.9, leg * 0.52, f.z * 0.5); wt.push((x, y) => { const w = st(leg * 1.08, leg * 0.8, y) * st(-0.01 * H, 0.03 * H, x * s), l = st(leg * 0.6, leg * 0.44, y); return [[a, w * (1 - l)], [b, w * l]]; }); });
    for (const s of [1, -1]) { const a = add(s > 0 ? 'armL' : 'armR', 0, s * sh, H * 0.75, 0); wt.push((x, y) => [[a, st(sh * 0.95, sh * 1.5, x * s) * st(H * 0.26, H * 0.36, y) * st(H * 1.02, H * 0.88, y - Math.max(0, x * s - sh * 1.6))]]); } wt.push((x, y) => [[hd, st(H * 0.8, H * 0.86, y) * st(sh * 1.7, sh * 1.1, Math.abs(x))]]);
  } else if (kind === 'snake') {
    leg = H * 0.2; const hd = add('head', 0, 0, H * 0.45, L * 0.05), tl = add('tail', 0, 0, H * 0.1, -L * 0.15); wt.push((x, y) => [[hd, st(H * 0.35, H * 0.7, y)]], (x, y, z) => [[tl, st(-L * 0.1, -L * 0.35, z) * st(H * 0.4, H * 0.25, y)]]);
  } else if (kind === 'bug') {
    leg = H * 0.6; for (let i = 0; i < 8; i++) { const s = i % 2 ? -1 : 1, q = i >> 1, a = (0.22 + q * 0.19) * Math.PI, dx = Math.sin(a) * s, dz = Math.cos(a), r0 = Math.min(W, L / 2) * 0.32, b = add('leg' + i, 0, dx * r0, H * 0.5, dz * r0); wt.push((x, _y, z) => { const r = Math.hypot(x, z), an = Math.atan2(x * s, z); return [[b, st(r0 * 1.05, r0 * 1.7, r) * (x * s > 0 ? st(0.2, 0.06, Math.abs(an - a) / Math.PI) : 0)]]; }); }
  }
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const l = wt.flatMap(f => f(P.getX(i), P.getY(i) - lo.y, P.getZ(i))).filter(q => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3), s = l.reduce((a, q) => a + q[1], 0), k = s > 1 ? 1 / s : 1; l.forEach((q, j) => { si[i * 4 + j] = q[0]; sw[i * 4 + j] = q[1] * k; }); if (s < 1) sw[i * 4 + 3] = 1 - s; }
  const A = new THREE.BufferAttribute(si, 4), Bw = new THREE.BufferAttribute(sw, 4); const geo = ms.map(m => { m.geometry.setAttribute('skinIndex', A); m.geometry.setAttribute('skinWeight', Bw); return m.geometry; });
  for (const b of B) b[3] += lo.y; const r: Rig = { bones: B, geo, h: H, leg, mat: ms[0].material as THREE.MeshStandardMaterial }; rigs.set(scene, r); return r;
}
/** Vitesse au sol d'un clip : celle d'un pied pendant qu'il porte. */
const paces = new WeakMap<THREE.AnimationClip, number>();
function pace(root: THREE.Object3D, c: THREE.AnimationClip): number {
  const o = paces.get(c); if (o !== undefined) return o; const m = new THREE.AnimationMixer(root), a = m.clipAction(c); a.play(); const f = ['frontToeL', 'frontToeR', 'rearToeL', 'rearToeR'].map(n => root.getObjectByName(n)).filter(b => b) as THREE.Object3D[], n = 40, dt = c.duration / n, V = new THREE.Vector3(), tr = f.map(() => [] as [number, number][]); const inv = new THREE.Matrix4();
  for (let i = 0; i <= n; i++) { m.setTime(Math.min(c.duration - 1e-3, i * dt)); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); f.forEach((b, j) => { V.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); tr[j].push([V.y, V.z]); }); }
  const s: number[] = []; for (const t of tr) { const l = Math.min(...t.map(q => q[0])), h = Math.max(...t.map(q => q[0])); for (let i = 0; i < n; i++) if (t[i][0] < l + (h - l) * 0.22 && t[i + 1][0] < l + (h - l) * 0.22) s.push((t[i][1] - t[i + 1][1]) / dt); } s.sort((a, b) => a - b); const r = Math.max(0.3, s.length ? s[s.length >> 1] : 1); m.stopAllAction(); m.uncacheRoot(root); paces.set(c, r); return r;
}

/** Corps réaliste d'une bête ou d'un monstre. */
export class Real extends Puppet {
  g = new THREE.Group(); private mixer: THREE.AnimationMixer | null = null; private clips = new Map<string, THREE.AnimationAction>(); private cur = ''; private b: Record<string, THREE.Bone> = {}; private rest: Record<string, THREE.Vector3> = {}; private lod: THREE.Object3D[] = []; private near = true; private ph = Math.random() * 6; private speed = -1; private k: number; private rg: Rig | null = null; private yaw = 0; private kind: Kind; private skip = 0; onStep: ((i: number) => void) | null = null; private gone = false; private flap = 0;
  /** Figée dans une activité : couchée, broutant. */
  low = 0; graze = 0;
  constructor(o: Bete, u?: CharUniforms) {
    super(); if (u) this.u = u; const src = reel(o.real)!, S = src.scene; this.kind = o.kind ?? kindOf(o.real); const col = new THREE.Color(o.hue ?? 0xffffff); let mat!: THREE.MeshStandardMaterial; const dress = (s: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => { const m = s.clone(); m.color.copy(col); if (o.glow !== undefined) { m.emissive.set(o.glow); m.emissiveMap = m.map; m.emissiveIntensity = 0.8; } prep(m, { char: true, real: true }, this.u); this.owned.push(m); return m; };
    let H = 1;
    if (src.animations.length) {
      const c = skClone(S); c.traverse(q => { const m = q as THREE.SkinnedMesh; if (!m.isMesh) return; mat ??= dress(m.material as THREE.MeshStandardMaterial); m.material = mat; this.lod[/loin/.test(m.name) ? 1 : 0] = m; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); H = m.geometry.boundingBox!.max.y; }); this.g.add(c); this.mixer = new THREE.AnimationMixer(c); for (const a of src.animations) this.clips.set(a.name, this.mixer.clipAction(a)); this.k = o.h ? o.h / H : o.k ?? 1; for (const n of ['walk', 'run', 'canter']) { const a = this.clips.get(n); if (a) pace(c, a.getClip()); }
    } else {
      const R = this.rg = rig(S, this.kind); H = R.h; mat = dress(R.mat); const bs = R.bones.map(([n, , x, y, z]) => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; void x; void y; void z; return b; }); R.bones.forEach(([n, p, x, y, z], i) => { const q = p >= 0 ? R.bones[p] : [0, 0, 0, 0, 0] as const; bs[i].position.set(x - (q[2] as number), y - (q[3] as number), z - (q[4] as number)); this.rest[n] = bs[i].position.clone(); if (p >= 0) bs[p].add(bs[i]); });
      this.g.add(bs[0]); this.g.updateMatrixWorld(true); const sk = new THREE.Skeleton(bs); this.owned.push(sk); R.geo.forEach((ge, i) => { const m = new THREE.SkinnedMesh(ge, mat); m.bind(sk, new THREE.Matrix4()); this.lod[i] = m; this.g.add(m); }); this.k = o.h ? o.h / H : o.k ?? 1;
    }
    for (const m of this.lod) { m.castShadow = m.receiveShadow = true; } borne(this.lod as THREE.SkinnedMesh[]); if (this.lod[1]) this.lod[1].visible = false; this.g.scale.setScalar(this.k); this.root.add(this.g); this.pose(0);
  }
  /** Vitesse réelle au sol : les pas suivent. */
  loco(v: number): void { this.speed = v; this.gait = v < 0.12 ? 0 : Math.min(1, 0.35 + v * 0.16); }
  base(name: string, o: PlayOpts = {}): void { super.base(name, o); if (!this.gait) this.speed = 0; else if (this.speed <= 0) this.speed = -1; }
  update(dt: number): void { const d = this.root.position.distanceToSquared(EYE), n = d < (this.near ? 210 : 170); if (n !== this.near && this.lod[1]) { this.near = n; this.lod[0].visible = n; this.lod[1].visible = !n; } if (d > 900) { this.skip += dt; if (this.skip < 0.1) return; dt = this.skip; this.skip = 0; } super.update(dt); }
  private play(n: string, rate: number, dt: number): void { const c = this.clips.get(n); if (!c) return; if (this.cur !== n) { const o = this.clips.get(this.cur); c.reset(); if (/death|jump/.test(n)) { c.setLoop(THREE.LoopOnce, 1); c.clampWhenFinished = true; } c.play(); if (o) c.crossFadeFrom(o, 0.22, false); this.cur = n; } c.timeScale = rate; this.mixer!.update(dt); }
  protected pose(dt: number): void {
    const w = this.wind, h = this.hit, d = this.name === 'die' || /^Death/.test(this.name) ? ease(this.p) : 0, act = this.name && !d && !this.name.startsWith('Hit'), back = act ? (h > 0 ? 1 - ease(clamp(h * 5)) : w) : 0, snap = act && h > 0 ? Math.sin(Math.min(1, h * 2.2) * Math.PI) : 0, fl = this.name.startsWith('Hit') ? Math.sin(this.p * 9) * (1 - this.p) : 0, r = this.run, g = this.g, t = this.t, roar = /roar|hurle|cri|Taunt|howl/.test(this.name) ? back : 0, jump = /bond/.test(this.name) && h > 0 ? Math.sin(h * Math.PI) : 0, H = (this.rg?.h ?? 1) * this.k;
    const v = this.speed >= 0 ? this.speed : r > 0.8 ? 3.4 : r * 2;
    if (this.mixer) {
      const has = (n: string): boolean => this.clips.has(n); if (d && has('death')) this.play('death', 1, dt); else if (roar && has('howl')) this.play('howl', 1, dt); else if (v < 0.12 || r < 0.05) this.play('idle', 1, dt); else { const W = pace(this.g.children[0], this.clips.get('walk')!.getClip()) * this.k, F = has('canter') && v < 7 ? 'canter' : 'run', n = v < W * 1.7 ? 'walk' : F, q = n === 'walk' ? W : pace(this.g.children[0], this.clips.get(n)!.getClip()) * this.k; this.play(n, Math.min(2.2, Math.max(0.4, v / q)), dt); }
      const dd = d && !has('death') ? d : 0; g.rotation.set(-back * 0.16 + snap * 0.24 - jump * 0.2, 0, dd * 1.5 + fl * 0.12); g.position.set(0, jump * 0.5 + dd * 0.18 - back * 0.03, -back * 0.22 + snap * 0.45); return;
    }
    const R = this.rg!, leg = R.leg * this.k, A = this.kind === 'bug' ? 0.3 : 0.24 + 0.3 * Math.min(1, v / (leg * 7)), step = Math.max(0.2, 4 * leg * Math.sin(A)); const old = this.ph; this.ph += dt * (v / step) * Math.PI * 2; if (this.onStep && r > 0.2 && Math.floor(old / Math.PI) !== Math.floor(this.ph / Math.PI)) this.onStep(Math.floor(this.ph / Math.PI) % 2);
    const p = this.ph, on = Math.min(1, r * 2), B = this.b, gal = clamp((v / leg - 5) / 3), br = Math.sin(t * 1.9), Y = this.rest.body.y; this.yaw += ((v < 0.12 && !act ? Math.sin(t * 0.43) * Math.sin(t * 0.17 + 2) * 0.55 : 0) - this.yaw) * Math.min(1, dt * 3);
    const swing = (i: number, o: number, bend = 1): void => { const a = B['leg' + i], b = B['shin' + i]; if (!a) return; const q = p + o; a.rotation.x = -Math.sin(q) * A * on; if (b) b.rotation.x = Math.max(0, Math.cos(q)) * A * 1.7 * on * bend; };
    B.body.position.y = Y; B.body.rotation.set(0, 0, 0); g.rotation.set(0, 0, 0); g.position.set(0, 0, 0);
    if (this.kind === 'quad' || this.kind === 'wing') {
      const o = gal; swing(0, 0); swing(1, Math.PI * (1 - o * 0.82)); swing(2, Math.PI * (1 - o * 0.2)); swing(3, o * Math.PI * 1.05); for (const i of [0, 1]) { B['leg' + i].rotation.x -= snap * 0.5 + this.low * 1.2; B['shin' + i].rotation.x += this.low * 2; } for (const i of [2, 3]) { B['leg' + i].rotation.x -= this.low * 1.2; B['shin' + i].rotation.x += this.low * 2; }
      B.body.rotation.x = Math.sin(p + 0.6) * 0.07 * gal * on + back * 0.1 - snap * 0.16 - roar * 0.2; B.body.position.y = Y + (Math.abs(Math.sin(p)) * 0.05 * on * (0.3 + gal) + br * 0.004 - back * 0.05 - this.low * 0.42) * R.h; g.position.z = (-back * 0.14 + snap * 0.42) * H; g.position.y = jump * 0.55 * H;
      B.head.rotation.set(-roar * 0.5 + back * 0.2 - snap * 0.25 + Math.sin(p * 2) * 0.04 * on + br * 0.02 + this.graze * 0.85, this.yaw * (1 - this.graze), 0); B.tail.rotation.set(-0.1 * on, Math.sin(t * 2.1 + p) * 0.22, 0);
      if (B.wingL) { this.flap += dt * (2 + r * 3 + (act ? 9 : 0)); const q = Math.sin(this.flap) * (0.05 + r * 0.08 + back * 0.3 + snap * 0.35) + roar * 0.35; B.wingL.rotation.z = q; B.wingR.rotation.z = -q; }
    } else if (this.kind === 'bird') {
      swing(0, 0); swing(1, Math.PI); B.body.position.y = Y + Math.abs(Math.sin(p)) * 0.03 * R.h * on; B.body.rotation.x = back * -0.15 + snap * 0.35; B.head.rotation.set(Math.sin(p * 2) * 0.12 * on + this.graze * 1.1 * Math.max(0, Math.sin(t * 5) * 0.3 + 0.7) - roar * 0.4 + snap * 0.5, this.yaw * 1.3, 0); B.head.position.z = this.rest.head.z + Math.sin(p * 2) * 0.03 * R.h * on; B.tail.rotation.x = Math.sin(t * 2) * 0.06; this.flap += dt * (3 + (act ? 14 : 0)); const q = Math.max(0, back + snap) * (0.7 + Math.sin(this.flap) * 0.5); B.wingL.rotation.z = q; B.wingR.rotation.z = -q; g.position.set(0, jump * 0.6 * H, (snap * 0.4 - back * 0.1) * H);
    } else if (this.kind === 'man') {
      swing(0, 0); swing(1, Math.PI); const two = /marteau|slam|racines|cri|roar|graines|throw/.test(this.name), s = Math.sin(p) * A * 0.8 * on; B.armL.rotation.set(s - (two ? back * 2.3 : 0) + (two ? snap * 0.7 : 0), 0, br * 0.03 + (two ? 0 : back * 0.25)); B.armR.rotation.set(-s - back * 2 + snap * 0.8, 0, -br * 0.03); B.body.position.y = Y + (Math.abs(Math.cos(p)) * 0.02 * on + br * 0.003 - snap * 0.05) * R.h; B.body.rotation.set(-back * 0.18 + snap * 0.4 + on * 0.05, (back * 0.4 - snap * 0.5) * (two ? 0 : -1), Math.sin(p) * 0.04 * on); for (const i of [0, 1]) B['leg' + i].rotation.x -= B.body.rotation.x; B.head.rotation.set(-roar * 0.4 + back * 0.1, this.yaw, 0); g.position.z = (snap * 0.2 - back * 0.06) * H;
    } else if (this.kind === 'snake') {
      B.body.rotation.y = Math.sin(p) * 0.14 * on; B.body.rotation.z = Math.sin(p + 1) * 0.05 * on; B.head.rotation.set(-back * 0.5 + snap * 0.75 + br * 0.04 - roar * 0.3, Math.sin(p + 1.4) * 0.2 * on + this.yaw * 0.7, Math.sin(t * 1.3) * 0.05); B.tail.rotation.y = Math.sin(p - 1.5) * 0.35 * on + Math.sin(t * 1.5) * 0.1; g.position.z = (snap * 0.45 - back * 0.12) * H;
    } else if (this.kind === 'bug') {
      for (let i = 0; i < 8; i++) { const q = p + ((i >> 1) % 2 === i % 2 ? 0 : Math.PI), s = i % 2 ? -1 : 1, b = B['leg' + i]; b.rotation.set(0, Math.sin(q) * 0.24 * on, s * Math.max(0, Math.cos(q)) * 0.22 * on); if (i < 2) { b.rotation.x = -back * 0.9 + snap * 0.3; } } B.body.position.y = Y + (br * 0.012 - back * 0.08) * R.h; B.body.rotation.x = -back * 0.25 + snap * 0.3; g.position.set(0, jump * 0.7 * H, (snap * 0.5 - back * 0.15) * H);
    } else {
      const q = Math.sin(p * 2), hop = Math.max(0, q) * on; g.position.y = (hop * 0.18 + jump * 0.6) * H; const s = 1 + (q * 0.1 * on + br * 0.02 - back * 0.22 + snap * 0.2 + jump * 0.12); g.scale.set(this.k * (2 - s), this.k * s, this.k * (2 - s)); g.position.z = (snap * 0.45 - back * 0.1) * H; B.body.rotation.x = -back * 0.25 + snap * 0.4;
    }
    if (d) { g.rotation.z = d * (this.kind === 'blob' || this.kind === 'bug' ? 0 : 1.45); if (this.kind === 'man') { g.rotation.z = 0; g.rotation.x = -d * 1.5; } if (this.kind === 'bug') { g.rotation.z = d * 3.05; g.position.y = d * H * 0.8; } if (this.kind === 'blob') g.scale.set(this.k * (1 + d * 0.6), this.k * (1 - d * 0.8), this.k * (1 + d * 0.6)); if (/quad|wing|bird/.test(this.kind)) g.position.y = d * H * 0.14; } else if (fl) g.rotation.z = fl * 0.12;
  }
  dispose(): void { this.gone = true; this.mixer?.stopAllAction(); super.dispose(); }
}

/** Acteur qui montre l'ancienne forme tant que le modèle réaliste n'est pas là, puis change de corps. */
export class Relais implements Actor {
  root = new THREE.Group(); u: CharUniforms; onStep: ((i: number) => void) | null = null; private a: Actor; private gone = false; private last = 'Idle';
  constructor(old: Actor, name: string, make: (u: CharUniforms) => Actor) { this.a = old; this.u = old.u; this.root.add(old.root); void want(name).then(ok => { if (!ok || this.gone) return; const n = make(this.u); this.a.root.removeFromParent(); const o = this.a; this.a = n; n.onStep = i => this.onStep?.(i); this.root.add(n.root); n.base(this.last); if (o instanceof Puppet) o.dispose(); else o.dispose(); }); }
  get busy(): boolean { return this.a.busy; }
  base(n: string, o?: PlayOpts): void { this.last = n; this.a.base(n, o); } act(n: string, o?: PlayOpts & { upper?: boolean; time?: number }): number { return this.a.act(n, o); } release(): void { this.a.release(); } windup(n: string, t: number): void { this.a.windup(n, t); } cock(n: string, t: number): void { this.a.cock(n, t); } keep(): void { this.a.keep(); } strike(n: string, t: number): void { this.a.strike(n, t); }
  update(dt: number): void { this.a.update(dt); } dispose(): void { this.gone = true; this.a.dispose(); this.root.removeFromParent(); }
  loco(v: number, rel: number, run: string, walk: string, fade?: number): void { if (this.a.loco) this.a.loco(v, rel, run, walk, fade); else this.a.base(v < 0.12 ? 'Idle' : v > 2 ? run : walk, { fade }); }
}
/** Crée la bête réaliste, ou garde l'ancienne forme si le modèle manque. */
export function creature(o: Bete, old: () => Actor, u?: CharUniforms): Actor { return reel(o.real) ? new Real(o, u) : new Relais(old(), o.real, v => new Real(o, v)); }
