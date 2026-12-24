import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { borne, EYE, lib, prep, type CharUniforms } from './assets.ts';
import { BASE, reel, want } from './reel.ts';
import { ARMES, pc } from './pc.ts';

export interface PlayOpts { fade?: number; speed?: number; once?: boolean; from?: number; hold?: boolean; }
type Layer = 'l' | 'u';

/** Ce que le jeu attend d'un corps animé, qu'il vienne d'un squelette ou d'une animation par code. */
export interface Actor {
  root: THREE.Group; u: CharUniforms; readonly busy: boolean;
  base(name: string, o?: PlayOpts): void;
  act(name: string, o?: PlayOpts & { upper?: boolean; time?: number }): number;
  release(): void; windup(name: string, t: number): void; cock(name: string, t: number): void; keep(): void; strike(name: string, t: number): void;
  update(dt: number): void; dispose(): void;
  /** Déplacement : v en m/s, rel = angle entre le corps et la marche. */
  loco?(v: number, rel: number, run: string, walk: string, fade?: number): void;
  /** Vitesse dans le repère du corps, pour l'inclinaison. */
  sway?(lx: number, lz: number): void;
  /** Secousse du buste vers (lx, lz), repère du corps. */
  kick?(lx: number, lz: number, p: number): void;
  pop?(k: number): void;
  blade?(side: 'r' | 'l', base: THREE.Vector3, tip: THREE.Vector3): boolean;
  onStep?: ((side: number) => void) | null;
}
/** Vitesse au sol de chaque foulée (m/s), mesurée à l'échelle 0,82 : les pieds ne patinent plus. */
const STRIDE: Record<string, number> = { Running_A: 2.94, Running_B: 1.57, Running_C: 3.16, Walking_A: 0.61, Walking_C: 0.38, Walking_D_Skeletons: 0.41, Walking_Backwards: 0.6 };
/** Moments du cycle où chaque pied se pose. */
const PLANT: Record<string, [number, number]> = { Running_A: [0.07, 0.57], Running_B: [0.03, 0.53], Running_C: [0.07, 0.57], Walking_A: [0.47, 0.97], Walking_C: [0.48, 0.98], Walking_D_Skeletons: [0.02, 0.5], Walking_Backwards: [0.45, 0.97] };
const RSTRIDE: Record<string, number> = { Running_A: 2.9, Running_B: 2.9, Running_C: 2.9, Walking_A: 1.23, Walking_C: 1.23, Walking_D_Skeletons: 1.23, Walking_Backwards: 2.74, 'f:Walking_A': 0.93, 'f:Running_A': 2.07 };
const RPLANT: Record<string, [number, number]> = { Running_A: [0.03, 0.53], Walking_A: [0.06, 0.56], Walking_C: [0.06, 0.56], Walking_D_Skeletons: [0.06, 0.56], Walking_Backwards: [0.35, 0.8], 'f:Walking_A': [0.05, 0.55], 'f:Running_A': [0, 0.5] };
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clampA = (a: number, m: number) => Math.max(-m, Math.min(m, a));
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E1 = new THREE.Euler();
/** Ressort amorti : suit une cible avec un léger dépassement, ce qui donne du poids. */
class Spring { x = 0; v = 0; k: number; d: number; constructor(k: number, d: number) { this.k = k; this.d = d; } step(to: number, dt: number): number { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; } }
/** Part de chaque animation qui correspond à l'élan, avant le coup. */
const WIND: Record<string, number> = { Spellcast_Raise: 0.45, Spellcast_Summon: 0.5, Spellcast_Long: 0.45, Spellcasting: 0.3, Throw: 0.4, Taunt: 0.5, '1H_Melee_Attack_Slice_Diagonal': 0.34, '1H_Melee_Attack_Slice_Horizontal': 0.19, '1H_Melee_Attack_Chop': 0.49, '1H_Melee_Attack_Stab': 0.19, '1H_Melee_Attack_Jump_Chop': 0.49, '2H_Melee_Attack_Slice': 0.29, '2H_Melee_Attack_Spinning': 0.3, '2H_Melee_Attack_Chop': 0.39, '2H_Melee_Attack_Spin': 0.24, Dualwield_Melee_Attack_Slice: 0.44, Dualwield_Melee_Attack_Chop: 0.29 };

import { dyed, type Dye } from './dye.ts';
export interface LookDef { char: string; scale: number; head: number; hide?: RegExp; right?: string; left?: string; tint?: number; dye?: Dye; rough?: number; metal?: number; leg?: number; /** Modèle réaliste de la version PC, et sa teinte. */ real?: string; hue?: number; /** Teinture des habits du modèle réaliste : tour de teinte, saturation, clarté, hâle. */ teint?: [number, number, number, number?]; /** Correction d'échelle, grosseur de tête et carrure propres au modèle réaliste. */ rs?: number; rh?: number; rw?: number; woman?: boolean; }

/** Personnage animé : jambes et buste ont chacun leur piste, pour attaquer en marchant. */
export class Model implements Actor {
  root = new THREE.Group();
  inner!: THREE.Object3D;
  mixer!: THREE.AnimationMixer;
  u: CharUniforms = { uFlash: { value: 0 }, uDis: { value: 0 }, uTint: { value: new THREE.Color(0xffffff) }, uTintK: { value: 0 } };
  hand!: Record<'r' | 'l', THREE.Object3D>;
  private cur: Record<Layer, THREE.AnimationAction | null> = { l: null, u: null };
  private curName: Record<Layer, string> = { l: '', u: '' };
  /** Fin prévue de l'action ponctuelle de chaque couche. */
  private lock: Record<Layer, number> = { l: 0, u: 0 };
  private t = 0;
  private mats: THREE.Material[] = [];
  private bones: THREE.Object3D[] = []; private raw: THREE.Quaternion[] = [];
  private back = false; private twist = 0; private hip = 0; private going = false; private ph = -1; private runK = 0; private gait = 0; private ax = 0; private az = 0; private lx = 0; private lz = 0;
  private leanX = new Spring(110, 13); private leanZ = new Spring(110, 13); private hitX = new Spring(210, 15); private hitZ = new Spring(210, 15); private sq = new Spring(260, 17);
  private edge: Record<'r' | 'l', [THREE.Vector3, THREE.Vector3] | null> = { r: null, l: null };
  onStep: ((side: number) => void) | null = null;

  look: LookDef;

  /** Corps réaliste en place ; ses deux finesses, la proche et la lointaine. */
  real = false; private lod: THREE.Object3D[] = []; private near = true; private held: Record<'r' | 'l', [string, number, number | undefined] | null> = { r: null, l: null }; private gone = false; private woman = false;

  constructor(look: LookDef) { if (!look.real && BASE[look.char]) look = { ...look, real: BASE[look.char] }; this.look = look; this.build(); if (look.real && !this.real) void want(look.real).then(ok => { if (ok && !this.gone) this.swap(); }); }
  /** Le modèle réaliste vient d'arriver : il prend la place de l'ancienne forme, dans la même posture. */
  private swap(): void {
    const n = this.curName.l || 'Idle', h = this.held; this.mixer.stopAllAction(); this.inner.removeFromParent(); for (const m of this.mats) m.dispose(); this.mats = []; this.cur = { l: null, u: null }; this.curName = { l: '', u: '' }; this.lock = { l: 0, u: 0 }; const l = this.look; this.look = { ...l, right: undefined, left: undefined }; this.build(); this.look = l;
    for (const s of ['r', 'l'] as const) { const q = h[s]; this.hold(s, q ? q[0] : null, q?.[1], q?.[2]); } this.base(n);
  }
  private build(): void {
    const look = this.look, R = reel(look.real); this.real = !!R; if (R) { this.body(R.scene); return; }
    const src = lib.chars.get(look.char)!;
    this.inner = skClone(src);
    const seen = new Map<THREE.Material, THREE.Material>();
    this.inner.traverse(o => {
      const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
      if (look.hide?.test(m.name)) { m.visible = false; return; }
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      const s = m.material as THREE.MeshStandardMaterial;
      if (!seen.has(s)) {
        const c = s.clone(); c.roughness = look.rough ?? 0.62; c.metalness = look.metal ?? 0.18; c.envMapIntensity = 1.4;
        if (look.tint !== undefined) c.color.set(look.tint);
        if (look.dye && c.map) c.map = dyed(c.map, look.dye);
        if (/eye|glow/i.test(m.name) || /glow|eye/i.test(s.name)) { c.emissive.set(0xffffff); c.emissiveIntensity = 1.6; if (c.map) c.emissiveMap = c.map; }
        prep(c, { char: true }, this.u); seen.set(s, c); this.mats.push(c);
      }
      m.material = seen.get(s)!;
    });
    const bone = (n: string) => this.inner.getObjectByName(n)!;
    bone('head').scale.setScalar(look.head);
    // Jambes un peu plus longues : on s'éloigne du style « figurine »
    const leg = look.leg ?? 1.16;
    for (const s of ['l', 'r']) { bone('lowerleg' + s).position.multiplyScalar(leg); bone('foot' + s).position.multiplyScalar(leg); }
    { const l: THREE.SkinnedMesh[] = []; this.inner.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) l.push(o as THREE.SkinnedMesh); }); if (l.length) borne(l); }
    this.rig();
  }
  /** Corps réaliste : ses textures parlent d'elles-mêmes, on ne les repeint pas. */
  private body(src: THREE.Object3D): void {
    const look = this.look; this.inner = skClone(src); this.lod = []; let mat: THREE.MeshStandardMaterial | null = null;
    this.inner.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!mat) { mat = (m.material as THREE.MeshStandardMaterial).clone(); if (look.hue !== undefined) mat.color.set(look.hue); const D = look.teint; if (D) { const b = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!); this.u.uDye = { value: new THREE.Vector4(D[0], D[1] * (/skeleton/.test(look.real ?? '') ? 0.55 : 0.85), D[2], D[3] ?? 0) }; this.u.uDyeY = { value: /skeleton|knight/.test(look.real ?? '') ? 1e3 : b.min.y + (b.max.y - b.min.y) * 0.845 }; } prep(mat, { char: true, real: true, dye: !!D }, this.u); this.mats.push(mat); } m.material = mat; if (/loin/.test(m.name)) { this.lod[1] = m; m.visible = false; } else this.lod[0] = m; }); borne(this.lod as THREE.SkinnedMesh[]);
    this.near = true; this.woman = !!look.woman; if (look.rh) this.inner.getObjectByName('head')?.scale.setScalar(look.rh); this.rig(); this.inner.scale.multiplyScalar(1.2); if (look.rs) this.inner.scale.multiplyScalar(look.rs); if (look.rw) { this.inner.scale.x *= look.rw; this.inner.scale.z *= look.rw; }
  }
  private rig(): void {
    const look = this.look, bone = (n: string) => this.inner.getObjectByName(n)!; this.inner.scale.setScalar(look.scale); this.root.add(this.inner);
    this.hand = { r: bone('handslotr'), l: bone('handslotl') };
    if (look.right) this.hold('r', look.right); if (look.left) this.hold('l', look.left);
    this.mixer = new THREE.AnimationMixer(this.inner); this.bones = ['hips', 'spine', 'chest', 'upperarmr', 'upperarml', 'head'].map(bone); this.raw = this.bones.map(b => b.quaternion.clone()); this.inner.rotation.order = 'YXZ';
  }

  hold(side: 'r' | 'l', name: string | null, scale = 1, tint?: number): void {
    const h = this.hand[side]; h.clear(); this.edge[side] = null; this.held[side] = name ? [name, scale, tint] : null; if (!name) return;
    const w = ((this.real && pc(ARMES[name] ?? '')) || lib.arms.get(name)!).clone(true); w.scale.setScalar(this.real ? scale * (/shield/.test(name) ? 0.6 : 0.72) : scale);
    if (tint !== undefined) w.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.emissive.set(tint); c.emissiveIntensity = 0.55; if (c.map) c.emissiveMap = c.map; prep(c); m.material = c; this.mats.push(c); } });
    if (/sword|axe|dagger|hammer|blade|staff/i.test(name)) { const b = new THREE.Box3().setFromObject(w), z = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), ax = z.y >= z.x && z.y >= z.z ? 'y' : z.x > z.z ? 'x' : 'z', hi = Math.abs(b.max[ax]) > Math.abs(b.min[ax]) ? b.max[ax] : b.min[ax], tip = c.clone(), base = c.clone(); tip[ax] = hi; base[ax] = hi * 0.36; this.edge[side] = [base, tip]; }
    h.add(w);
  }
  blade(side: 'r' | 'l', base: THREE.Vector3, tip: THREE.Vector3): boolean { const e = this.edge[side], h = this.hand[side]; if (!e) return false; h.updateWorldMatrix(true, false); base.copy(e[0]).applyMatrix4(h.matrixWorld); tip.copy(e[1]).applyMatrix4(h.matrixWorld); return true; }

  static has(name: string): boolean { return lib.clips.has(name + '|l'); }
  static dur(name: string): number { return lib.clips.get(name + '|l')?.duration ?? 1; }

  private pre(n: string): string { const f = this.woman && lib.clips.has(`r:f:${n}|l`) ? 'f:' : ''; return this.real ? `r:${f}${n}` : n; }
  private dur(n: string): number { return lib.clips.get(this.pre(n) + '|l')?.duration ?? Model.dur(n); }
  private set(layer: Layer, name: string, o: PlayOpts): void {
    const clip = lib.clips.get(`${this.pre(name)}|${layer}`); if (!clip) return;
    const a = this.mixer.clipAction(clip); const prev = this.cur[layer]; const fade = o.fade ?? 0.13;
    if (prev === a && !o.once) { a.timeScale = o.speed ?? 1; return; }
    a.reset(); a.timeScale = o.speed ?? 1; a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true;
    if (o.from) a.time = o.from; else if (!o.once && prev && PLANT[name] && PLANT[this.curName[layer]]) a.time = (prev.time / prev.getClip().duration) * clip.duration;
    if (!o.once && layer === 'u' && this.cur.l && this.curName.l === name) a.time = this.cur.l.time;
    a.setEffectiveWeight(1).play();
    if (prev && prev !== a) { prev.fadeOut(fade); a.fadeIn(fade); }
    this.cur[layer] = a; this.curName[layer] = name;
  }

  /** Animation de fond (marche, attente) : ignorée tant qu'une action ponctuelle est en cours. */
  loco(v: number, rel: number, run: string, walk: string, fade = 0.14): void {
    const k = this.look.scale / 0.82, a = Math.abs(rel); if (this.back ? a < 1.65 : a > 2) this.back = !this.back;
    const n = this.real ? (v > 2.1 * k ? run : walk) : v > 2.5 * k ? run : v > 1.05 * k ? 'Running_B' : walk, rate = Math.max(0.5, Math.min(n === walk ? 2 : 1.75, v / (((this.real ? RSTRIDE : STRIDE)[n] ?? 1) * k)));
    this.base(n, { fade, speed: this.back ? -rate : rate }); this.twist = clampA(this.back ? wrapA(rel - Math.PI) : rel, 1.25); this.going = true;
  }
  sway(lx: number, lz: number): void { this.lx = lx; this.lz = lz; }
  kick(lx: number, lz: number, p: number): void { this.hitX.v += lz * p; this.hitZ.v -= lx * p; }
  pop(k: number): void { this.sq.v += k; }
  base(name: string, o: PlayOpts = {}): void { this.going = false; this.twist = 0; for (const l of ['l', 'u'] as Layer[]) if (this.t >= this.lock[l]) this.set(l, name, o); }

  /** Action ponctuelle ; `upper` laisse les jambes libres. Renvoie sa durée. */
  act(name: string, o: PlayOpts & { upper?: boolean; time?: number } = {}): number {
    const full = this.dur(name) - (o.from ?? 0); const speed = o.time ? full / o.time : (o.speed ?? 1); const dur = full / speed;
    for (const l of (o.upper ? ['u'] : ['l', 'u']) as Layer[]) { this.set(l, name, { fade: 0.08, ...o, speed, once: true }); this.lock[l] = o.hold ? Infinity : this.t + dur - 0.09; }
    return dur;
  }
  /** Élan : joue le début de l'attaque pendant `t` secondes puis garde la pose. */
  windup(name: string, t: number): void { const d = this.dur(name), f = WIND[name] ?? 0.34; this.act(name, { speed: (f * d) / t, hold: true, fade: 0.14 }); }
  strike(name: string, t: number): void { const d = this.dur(name), f = WIND[name] ?? 0.34; this.act(name, { from: f * d, speed: Math.max(0.9, ((1 - f) * d) / Math.max(0.35, t)), fade: 0.03 }); }

  /** Coup chargé : le haut du corps arme l'attaque, les jambes restent libres ; `keep` fige la pose. */
  cock(name: string, t: number): void { const d = this.dur(name), f = WIND[name] ?? 0.34; this.act(name, { speed: (f * d) / t, hold: true, upper: true, fade: 0.12 }); }
  keep(): void { if (this.cur.u && this.lock.u === Infinity) this.cur.u.timeScale = 0; }

  /** Interrompt l'action en cours : la prochaine animation de fond reprend la main. */
  release(): void { this.lock.l = this.lock.u = 0; }
  get busy(): boolean { return this.t < this.lock.u; }

  /** Tourne un os autour d'axes du corps, quelle que soit la pose de ses parents. */
  private turn(b: THREE.Object3D, x: number, y: number, z: number): void {
    Q1.identity(); for (let p = b.parent; p && p !== this.inner; p = p.parent) Q1.premultiply(p.quaternion);
    Q2.setFromEuler(E1.set(x, y, z, 'YXZ')); Q3.copy(Q1).invert().multiply(Q2).multiply(Q1); b.quaternion.premultiply(Q3);
  }
  private overlay(dt: number): void {
    this.hip += (this.twist - this.hip) * Math.min(1, dt * 13); const S = 1 / 5.4;
    const e = Math.min(1, dt * 7); this.ax += (this.lx - this.ax) * e; this.az += (this.lz - this.az) * e; // surtout l'accélération penche le corps, à peine la vitesse
    const lx = this.leanX.step(clampA(this.lz * S * 0.03 + (this.lz - this.az) * S * 0.2, 0.3), dt), lz = this.leanZ.step(-clampA(this.lx * S * 0.03 + (this.lx - this.ax) * S * 0.2, 0.3), dt), hx = clampA(this.hitX.step(0, dt), 0.6), hz = clampA(this.hitZ.step(0, dt), 0.6), q = clampA(this.sq.step(0, dt), 0.22), k = this.look.scale;
    this.inner.rotation.x = lx + hx * 0.25; this.inner.rotation.z = lz + hz * 0.25; this.inner.scale.set(k * (1 - q * 0.5), k * (1 + q), k * (1 - q * 0.5));
    const [h, s, c, ar, al, hd] = this.bones, a = this.cur.l, run = !this.real && this.going && a && this.curName.l.startsWith('Running'); this.runK += ((run ? 1 : 0) - this.runK) * Math.min(1, dt * 10);
    if (a && this.runK > 0.01) { // course : buste redressé, bras qui balancent, petit rebond
      if (run) this.gait = (a.time / a.getClip().duration) * Math.PI * 2; const w = this.runK, g = Math.sin(this.gait + 0.4), up = this.busy ? 0.15 : 1; this.inner.position.y = Math.abs(Math.cos(this.gait - 0.45)) * 0.07 * w * k;
      this.turn(s, -0.16 * w, g * 0.1 * w, 0); this.turn(c, -0.12 * w, g * 0.1 * w, 0); this.turn(hd, -0.1 * w, -g * 0.16 * w, 0); this.turn(ar, -g * 0.75 * w * up, 0, 0); this.turn(al, g * 0.6 * w * up, 0, 0);
    } else this.inner.position.y = 0; if (Math.abs(this.hip) > 0.004) { this.turn(h, 0, this.hip, 0); this.turn(s, 0, -this.hip * 0.6, 0); this.turn(c, 0, -this.hip * 0.4, 0); }
    if (Math.abs(hx) + Math.abs(hz) > 0.004) { this.turn(s, hx * 0.5, 0, hz * 0.5); this.turn(c, hx * 0.55, 0, hz * 0.55); }
  }
  private steps(): void {
    const a = this.cur.l, P = (this.real ? RPLANT : PLANT)[this.curName.l]; if (!this.going || !a || !P || !this.onStep) { this.ph = -1; return; }
    const p = a.time / a.getClip().duration, o = this.ph; this.ph = p; if (o < 0) return; let d = p - o; if (d > 0.5) d -= 1; else if (d < -0.5) d += 1; for (let i = 0; i < 2; i++) { const r = (((P[i] - o) % 1) + 1) % 1; if (d > 0 ? r > 0 && r <= d : d < 0 && 1 - r <= -d) this.onStep(i); }
  }

  private wait = 0;
  /** Invisible, il ne s'anime que quatre fois par seconde ; le temps passé est rattrapé. */
  update(dt: number): void { dt += this.wait; if (!this.root.visible && dt < 0.25) { this.wait = dt; return; } this.wait = 0; this.t += dt; for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.copy(this.raw[i]); this.mixer.update(dt); for (let i = 0; i < this.bones.length; i++) this.raw[i].copy(this.bones[i].quaternion); this.overlay(dt); this.steps(); if (this.lod[1]) { const d = this.root.position.distanceToSquared(EYE), n = d < (this.near ? 210 : 170); if (n !== this.near) { this.near = n; this.lod[0].visible = n; this.lod[1].visible = !n; } } this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 6); }
  dispose(): void { this.gone = true; this.mixer.stopAllAction(); this.mats.forEach(m => m.dispose()); this.root.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()); this.root.removeFromParent(); }
}
