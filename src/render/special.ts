import * as THREE from 'three';
import { clone, lib, prep, U, type CharUniforms } from './assets.ts';
import type { Actor, PlayOpts } from './model.ts';
import { orb } from './fx.ts';
import { flameMat, flatCache, NOISE } from './world.ts';

const uni = (): CharUniforms => ({ uFlash: { value: 0 }, uDis: { value: 0 }, uTint: { value: new THREE.Color(0xffffff) }, uTintK: { value: 0 } });
export const ease = (x: number) => x * x * (3 - 2 * x);
export const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Base des corps animés par code : une action a un élan (0 → 0,5) puis un coup (0,5 → 1). */
export abstract class Puppet implements Actor {
  root = new THREE.Group(); u = uni(); t = Math.random() * 9;
  protected name = ''; protected p = 0; protected v = 0; protected cap = 1; protected gait = 0; protected run = 0;
  protected owned: { dispose(): void }[] = [];
  base(name: string, o: PlayOpts = {}): void { this.gait = /Walk/.test(name) ? 0.6 : /Run/.test(name) ? 1 : 0; void o; }
  act(name: string, o: PlayOpts & { time?: number } = {}): number { const d = o.time ?? 0.7; this.name = name; this.p = 0; this.v = 1 / d; this.cap = 1; return d; }
  windup(name: string, t: number): void { this.name = name; this.p = 0; this.v = 0.5 / t; this.cap = 0.5; }
  strike(name: string, t: number): void { this.name = name; this.p = 0.5; this.v = 0.5 / Math.max(0.3, t); this.cap = 1; }
  release(): void { this.name = ''; this.p = 0; } cock(): void {} keep(): void {}
  get busy(): boolean { return this.name !== ''; }
  update(dt: number): void {
    this.t += dt; this.run += (this.gait - this.run) * Math.min(1, dt * 8); this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 6);
    if (this.name) { this.p = Math.min(this.cap, this.p + this.v * dt); if (this.p >= 1) { this.name = ''; this.p = 0; } }
    this.pose(dt);
  }
  /** Élan (0-1) et coup (0-1) de l'action courante. */
  protected get wind(): number { return this.name ? ease(clamp(this.p * 2)) * (1 - this.hit * 0.0) : 0; }
  protected get hit(): number { return this.name ? clamp((this.p - 0.5) * 2) : 0; }
  protected abstract pose(dt: number): void;
  dispose(): void { this.owned.forEach(o => o.dispose()); this.root.removeFromParent(); }
}

const LATHE = (() => { const p: THREE.Vector2[] = []; for (let i = 0; i <= 26; i++) { const k = i / 26; const y = 1.75 - k * 1.6; const r = k < 0.24 ? 0.42 * Math.sqrt(1 - Math.pow(1 - k / 0.24, 2)) : 0.42 + (k - 0.24) * 0.26; p.push(new THREE.Vector2(Math.max(0.001, r), y)); } return new THREE.LatheGeometry(p, 36); })();

/** Fantôme du réseau : le fantôme de BomberBUT, en drap lumineux. */
export class Ghost extends Puppet {
  private body: THREE.Mesh; private m: THREE.ShaderMaterial;
  constructor(color = 0x7fd0ff, scale = 1) {
    super();
    this.m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { ...this.u, uTime: U.uTime, C: { value: new THREE.Color(color) }, A: { value: 0 }, uVis: U.uVis, uVisSize: U.uVisSize },
      vertexShader: `varying vec3 n,v,o,w; uniform float uTime,A; void main(){ vec3 q=position; float k=smoothstep(1.3,.1,q.y); float a=atan(q.x,q.z); q.y+=sin(a*6.+uTime*2.5)*.11*smoothstep(.6,.0,q.y-.12); q.x+=sin(uTime*2.3+q.y*3.)*.13*k; q.z-=k*k*.42*(1.-A)+sin(uTime*1.7+q.y*2.4)*.06*k; q.xz*=1.+A*.28*(1.-k*.4); o=position; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(q,1.); w=(modelMatrix*vec4(q,1.)).xyz; v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec3 n,v,o,w; uniform float uTime,uFlash,uDis,uTintK,A; uniform vec3 C,uTint; uniform sampler2D uVis; uniform vec2 uVisSize; ${NOISE}
        void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); float q=fbm(vec2(atan(o.x,o.z)*2.,o.y*2.-uTime*.7)); float d=fbm(o.xy*5.+o.z*3.); if(d<uDis*1.1-.05) discard;
        vec3 c=C*(.26+f*1.35+q*.4)+vec3(.12); float e=1.; if(o.z>0.){ vec2 l=(o.xy-vec2(sign(o.x)*.15,1.4))/vec2(.075,.115); vec2 m=(o.xy-vec2(0.,1.1))/vec2(.05+A*.1,.03+A*.17); e=smoothstep(.75,1.15,length(l))*smoothstep(.7,1.15,length(m)); }
        c=mix(vec3(.01,.012,.03),c,e); c=mix(c,uTint,uTintK*.6)+uFlash*1.6; c+=C*3.*smoothstep(.12,.0,abs(d-uDis*1.1))*step(.01,uDis); float al=clamp(.45+f*.55+(1.-e)+A*.2,0.,1.)*smoothstep(.12,.55,o.y+q*.35); gl_FragColor=vec4(c,al*texture2D(uVis,w.xz/uVisSize).r); }` });
    this.body = new THREE.Mesh(LATHE, this.m); this.body.renderOrder = 5; this.body.scale.setScalar(scale); this.root.add(this.body); this.owned.push(this.m);
    const g = orb(color, 0.16); g.position.set(0, 1.0, 0); this.body.add(g);
  }
  protected pose(): void { const w = this.wind, h = this.hit; this.m.uniforms.A.value = w * (1 - h * h); this.body.position.y = 0.18 + Math.sin(this.t * 2.1) * 0.12 + w * 0.25 * (1 - h); this.body.rotation.x = this.run * 0.28 - w * 0.3 + h * 0.5 * (1 - h) * 3; }
}

function part(src: THREE.Object3D, u: CharUniforms, owned: { dispose(): void }[], sx: number, sy: number, sz: number, tint: number, emis = 0): THREE.Object3D {
  const o = src.clone(true); const box = new THREE.Box3().setFromObject(src), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  o.traverse(q => { const m = q as THREE.Mesh; if (!m.isMesh) return; const k = (m.material as THREE.MeshStandardMaterial).clone(); k.color.set(tint); if (emis) { k.emissive.set(emis); k.emissiveIntensity = 0.1; } k.roughness = 0.95; prep(k, { char: true }, u); m.material = k; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; owned.push(k); });
  const g = new THREE.Group(); o.position.set(-c.x, -c.y, -c.z); const h = new THREE.Group(); h.scale.set(sx / s.x, sy / s.y, sz / s.z); h.add(o); g.add(h); return g;
}

/** Golem fait de blocs de roche articulés, un cœur incandescent entre les pierres. */
export class Golem extends Puppet {
  private torso = new THREE.Group(); private head = new THREE.Group(); private arm: THREE.Group[] = []; private fore: THREE.Group[] = []; private leg: THREE.Group[] = []; private core: THREE.Mesh; private hip = new THREE.Group();
  private glow: THREE.Mesh[] = [];
  constructor(scale = 1, color = 0x59d0ff, tint = 0xb9b2a6) {
    super(); const R = flatCache('decor', 'boulder_01'), S = flatCache('decor', 'rock_07'); const o = this.owned, u = this.u;
    const mk = (src: THREE.Object3D, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => { const q = part(src, u, o, sx, sy, sz, tint, color); q.position.set(x, y, z); q.rotation.y = ry; return q; };
    const g = new THREE.Group(); g.scale.setScalar(scale); this.root.add(g); g.add(this.hip); this.hip.position.y = 1.02; this.hip.add(this.torso, mk(R, 0, 0.02, 0, 0.95, 0.55, 0.75, 1));
    this.torso.position.y = 0.25; this.torso.add(mk(R, 0, 0.72, -0.03, 1.72, 1.25, 1.15, 0.3), mk(R, 0, 0.18, 0, 1.05, 0.6, 0.85, 2), mk(S, -0.42, 1.28, -0.2, 0.55, 0.5, 0.5, 1), mk(S, 0.5, 1.22, -0.25, 0.5, 0.65, 0.45, 2));
    this.core = orb(color, 0.3); this.core.position.set(0, 0.62, 0.5); this.torso.add(this.core); this.glow.push(this.core);
    this.head.position.set(0, 1.36, 0.22); this.head.add(mk(R, 0, 0.12, 0, 0.62, 0.55, 0.62, 1.4)); this.torso.add(this.head);
    for (const s of [-1, 1]) { const e = orb(color, 0.085); e.position.set(s * 0.14, 0.14, 0.31); this.head.add(e); this.glow.push(e);
      const a = new THREE.Group(); a.position.set(s * 0.98, 1.02, 0); a.add(mk(R, s * 0.05, 0, 0, 0.72, 0.68, 0.72, s), mk(R, s * 0.12, -0.42, 0, 0.45, 0.72, 0.48, 2)); const f = new THREE.Group(); f.position.set(s * 0.14, -0.78, 0); f.add(mk(R, 0, -0.32, 0.05, 0.62, 0.85, 0.65, s * 2), mk(R, 0, -0.78, 0.08, 0.82, 0.62, 0.8, s)); a.add(f); this.arm.push(a); this.fore.push(f); this.torso.add(a);
      const l = new THREE.Group(); l.position.set(s * 0.36, 0, 0); l.add(mk(R, 0, -0.38, 0, 0.52, 0.8, 0.55, s), mk(R, 0, -0.84, 0.1, 0.62, 0.36, 0.82, 0.4)); this.leg.push(l); this.hip.add(l); }
  }
  protected pose(): void {
    const t = this.t, w = this.wind, h = this.hit, k = Math.sin(t * 6.4) * this.run, up = w * (1 - ease(clamp(h * 5))), dn = ease(clamp(h * 5)) * (1 - ease(clamp((h - 0.45) / 0.55)));
    this.leg[0].rotation.x = k * 0.55; this.leg[1].rotation.x = -k * 0.55; this.hip.position.y = 1.02 + Math.abs(Math.cos(t * 6.4)) * 0.08 * this.run - dn * 0.22; this.torso.rotation.set(Math.sin(t * 1.5) * 0.03 + this.run * 0.12, k * 0.12, 0); this.head.rotation.set(0, Math.sin(t * 0.7) * 0.25 * (1 - w), 0);
    const [a, b] = this.arm, [c, d] = this.fore; a.rotation.set(-k * 0.45, 0, 0.12 + Math.sin(t * 1.5) * 0.03); a.rotation.z *= -1; b.rotation.set(k * 0.45, 0, 0.12); c.rotation.x = d.rotation.x = -0.35;
    if (this.name === 'slam') { for (const q of this.arm) q.rotation.x = -2.75 * up - 0.95 * dn; for (const q of this.fore) q.rotation.x = -0.6 * up - 0.1; this.torso.rotation.x += -0.35 * up + 0.75 * dn; }
    else if (this.name === 'throw') { b.rotation.x = -2.9 * up - 1.2 * dn; d.rotation.x = -0.8 * up; a.rotation.x = -0.7 * up; this.torso.rotation.y = 0.5 * up - 0.5 * dn; this.torso.rotation.x += 0.35 * dn; }
    else if (this.name === 'roar') { for (const s of [0, 1]) { this.arm[s].rotation.z = (s ? 1 : -1) * (0.15 + 0.95 * up); this.arm[s].rotation.x = -0.4 * up; } this.torso.rotation.x += -0.3 * up + 0.35 * dn; this.head.rotation.x = -0.5 * up; }
    else if (this.name === 'die') { const q = ease(clamp(this.p * 1.4)); this.torso.rotation.x += q * 1.2; this.hip.position.y -= q * 0.7; }
    const s = 1 + Math.sin(t * 5) * 0.06 + w * 0.5; this.core.scale.setScalar(0.3 * s);
  }
}

/** Partie mobile du coffre, articulée sur sa charnière arrière. */
function chestParts(own?: { u: CharUniforms; owned: { dispose(): void }[] }): { root: THREE.Group; lid: THREE.Group } {
  const src = lib.decor.get('treasure_chest')!.clone(true); const root = new THREE.Group(), lid = new THREE.Group(); src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), c = box.getCenter(new THREE.Vector3()); let lidY = box.max.y * 0.6; const L: THREE.Mesh[] = [], B: THREE.Mesh[] = [];
  src.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const inLid = (n: THREE.Object3D | null): boolean => !!n && (/lid|lock/i.test(n.name) || inLid(n.parent)); (inLid(m) ? L : B).push(m); });
  if (L.length) { const b = new THREE.Box3(); L.forEach(m => { if (!/lock/i.test(m.name + m.parent?.name)) b.expandByObject(m); }); if (!b.isEmpty()) lidY = b.min.y; }
  lid.position.set(0, lidY, box.min.z - c.z + 0.02); root.add(lid);
  const put = (m: THREE.Mesh, to: THREE.Group, off: THREE.Vector3) => { const q = new THREE.Mesh(m.geometry, m.material); if (own) { const k = (m.material as THREE.Material).clone(); prep(k, { char: true }, own.u); own.owned.push(k); q.material = k; } q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld).premultiply(new THREE.Matrix4().makeTranslation(-off.x, -off.y, -off.z)); q.castShadow = q.receiveShadow = true; to.add(q); };
  for (const m of B) put(m, root, new THREE.Vector3(c.x, box.min.y, c.z)); for (const m of L) put(m, lid, new THREE.Vector3(c.x, lidY + box.min.y, box.min.z + 0.02));
  return { root, lid };
}

export class Chest {
  root = new THREE.Group(); private lid: THREE.Group; private k = 0; opened = false; private glow: THREE.Mesh; private mat: THREE.ShaderMaterial;
  constructor(color: number, scale = 1.7) {
    const p = chestParts(); p.root.scale.setScalar(scale); this.lid = p.lid; this.root.add(p.root);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { C: { value: new THREE.Color(color) }, a: { value: 0 }, uTime: U.uTime }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform vec3 C; uniform float a,uTime; ${NOISE} void main(){ float n=fbm(vec2(u.x*8.,u.y*1.5-uTime*.5)); gl_FragColor=vec4(C*pow(clamp(1.-u.y,0.,1.),1.6)*(.4+n*1.4)*a,1.); }` });
    this.glow = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.5, 1.7, 20, 1, true).translate(0, 0.85, 0), this.mat); this.glow.position.y = 0.5; this.glow.scale.set(1, 1, 0.6); this.glow.renderOrder = 7; this.glow.visible = false; this.root.add(this.glow);
  }
  open(): void { this.opened = true; this.glow.visible = true; }
  dispose(): void { this.glow.geometry.dispose(); this.mat.dispose(); }
  update(dt: number): void { if (!this.opened || this.k >= 6) return; this.k += dt; const q = clamp(this.k / 0.55); this.lid.rotation.x = -1.9 * (1 - Math.pow(1 - q, 3)) + Math.sin(Math.min(1, this.k / 0.9) * 9) * 0.08 * Math.max(0, 1 - this.k); this.mat.uniforms.a.value = Math.min(1, this.k * 3) * Math.max(0, 1 - this.k / 5) * 1.1; }
}

/** Le coffre qui mord. */
export class Mimic extends Puppet {
  private lid: THREE.Group; private g: THREE.Group; private tongue: THREE.Mesh; awake = 0;
  constructor(scale = 1.75) {
    super(); const p = chestParts({ u: this.u, owned: this.owned }); this.g = p.root; this.lid = p.lid; this.g.scale.setScalar(scale); this.root.add(this.g);
    const tm = prep(new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4 }), { char: true }, this.u), cone = new THREE.ConeGeometry(0.035, 0.13, 5); this.owned.push(tm, cone);
    for (let i = 0; i < 8; i++) { const x = -0.36 + i * 0.103; const a = new THREE.Mesh(cone, tm); a.position.set(x, this.lid.position.y + 0.03, 0.22); this.g.add(a); const b = new THREE.Mesh(cone, tm); b.position.set(x + 0.05, 0, 0.45); b.rotation.x = Math.PI; this.lid.add(b); a.castShadow = true; }
    const tg = prep(new THREE.MeshStandardMaterial({ color: 0xa02038, roughness: 0.3 }), { char: true }, this.u), tgeo = new THREE.CapsuleGeometry(0.1, 0.5, 6, 12); tgeo.scale(1, 1, 0.45); this.owned.push(tg, tgeo); this.tongue = new THREE.Mesh(tgeo, tg); this.tongue.position.set(0, this.lid.position.y + 0.02, 0.2); this.tongue.rotation.x = 1.4; this.g.add(this.tongue);
    for (const s of [-1, 1]) { const e = orb(0xffb020, 0.05); e.position.set(s * 0.17, 0.16, 0.44); this.lid.add(e); }
  }
  protected pose(dt: number): void {
    this.awake = Math.min(1, this.awake + dt * 3); const w = this.wind, h = this.hit, j = Math.abs(Math.sin(this.t * 7)) * this.run;
    this.lid.rotation.x = -(0.35 + 0.18 * Math.sin(this.t * 5) + j * 0.35 + w * 1.1) * this.awake * (1 - ease(clamp(h * 6)) * 0.95); this.g.position.y = j * 0.42 + w * 0.15 * (1 - h); this.g.rotation.x = -w * 0.35 * (1 - h) + (h > 0 ? 0.35 * Math.sin(Math.min(1, h * 3) * 3.14) : 0); this.g.rotation.z = Math.sin(this.t * 7) * 0.09 * this.run; this.tongue.rotation.x = 1.4 + Math.sin(this.t * 6) * 0.15; this.tongue.scale.setScalar(this.awake); this.tongue.scale.y = this.awake * (0.8 + w * 0.6);
  }
}

const IRON = () => prep(new THREE.MeshStandardMaterial({ color: 0x23242b, roughness: 0.42, metalness: 0.65 }));
let ironM: THREE.MeshStandardMaterial | null = null, hotM: THREE.MeshStandardMaterial | null = null, brassM: THREE.MeshStandardMaterial | null = null, ropeM: THREE.MeshStandardMaterial | null = null, fuseM: THREE.ShaderMaterial | null = null;
const SPH = new THREE.SphereGeometry(1, 22, 16), CYL = new THREE.CylinderGeometry(1, 1, 1, 16), QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0);
const mats = () => { ironM ??= IRON(); hotM ??= prep(new THREE.MeshStandardMaterial({ color: 0x401008, emissive: 0xff3a10, emissiveIntensity: 1.4 })); brassM ??= prep(new THREE.MeshStandardMaterial({ color: 0xb98a3c, roughness: 0.35, metalness: 0.8 })); ropeM ??= prep(new THREE.MeshStandardMaterial({ color: 0x9a7c50, roughness: 1 })); fuseM ??= flameMat(0xfff0b0, 0xff7018); };

/** Bombe à mèche : elle gonfle et rougit avant d'exploser. */
const tint = new Map<number, THREE.MeshStandardMaterial>();
export class BombMesh {
  root = new THREE.Group(); private ball: THREE.Mesh; private hot: THREE.Mesh; private spark: THREE.Mesh; private t = 0;
  constructor(r = 0.42, foe = false, color = 0) {
    mats(); this.ball = new THREE.Mesh(SPH, foe ? brassM! : ironM!); this.hot = new THREE.Mesh(SPH, hotM!); for (const m of [this.ball, this.hot]) { m.scale.setScalar(r); m.position.y = r; m.castShadow = true; }
    this.hot.visible = false; const cap = new THREE.Mesh(CYL, foe ? ironM! : brassM!); cap.scale.set(r * 0.34, r * 0.3, r * 0.34); cap.position.y = r * 2.02; const f = new THREE.Mesh(CYL, ropeM!); f.scale.set(0.028, r * 0.75, 0.028); f.position.set(r * 0.13, r * 2.4, 0); f.rotation.z = -0.45;
    if (color) { const m = tint.get(color) ?? prep(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.35), roughness: 0.3, metalness: 0.5, emissive: color, emissiveIntensity: 0.35 })); tint.set(color, m); this.ball.material = m; }
    this.spark = new THREE.Mesh(QUAD, fuseM!); this.spark.position.set(r * 0.32, r * 2.65, 0); this.spark.scale.setScalar(0.5); this.spark.renderOrder = 7; this.root.add(this.ball, this.hot, cap, f, this.spark);
  }
  /** k : 0 à la pose, 1 à l'explosion. */
  update(dt: number, k: number): void { this.t += dt * (5 + k * k * 26); const s = 1 + Math.sin(this.t) * (0.03 + k * 0.06); this.root.scale.set(s, 2 - s, s); const on = k > 0.45 && Math.sin(this.t) > 0.2; this.hot.visible = on; this.ball.visible = !on; }
}

export function mineMesh(): THREE.Group { mats(); const g = new THREE.Group(); const b = new THREE.Mesh(CYL, ironM!); b.scale.set(0.34, 0.14, 0.34); b.position.y = 0.09; const t = new THREE.Mesh(CYL, brassM!); t.scale.set(0.2, 0.1, 0.2); t.position.y = 0.18; const l = orb(0xff4020, 0.1); l.position.y = 0.28; b.castShadow = true; g.add(b, t, l); return g; }

/** Piques qui sortent du sol. */
export class Spikes {
  root = new THREE.Group(); private pins = new THREE.Group(); private y = -1;
  constructor() {
    mats(); const plate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 1.7), ironM!); plate.position.y = 0.015; plate.receiveShadow = true; const c = new THREE.ConeGeometry(0.075, 1, 7);
    const sm = prep(new THREE.MeshStandardMaterial({ color: 0xaab0ba, roughness: 0.32, metalness: 0.75 })); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(c, sm); m.position.set(-0.6 + i * 0.4, 0.5, -0.6 + j * 0.4); m.castShadow = true; this.pins.add(m); }
    this.root.add(plate, this.pins);
  }
  set(target: number, dt: number): void { this.y += (target - this.y) * Math.min(1, dt * (target > this.y ? 26 : 7)); this.pins.position.y = this.y; this.pins.visible = this.y > -0.98; }
}

/** Prise Ethernet : les fantômes de BomberBUT en sortent toujours. */
export class Socket {
  root = new THREE.Group(); private led: THREE.Mesh; private hole: THREE.ShaderMaterial; hp = 90; k = 0; u = uni();
  constructor(color = 0x59d0ff) {
    mats(); const st = prep(new THREE.MeshStandardMaterial({ color: 0x4a4742, roughness: 0.8 }), { char: true }, this.u), me = prep(new THREE.MeshStandardMaterial({ color: 0x8e8a80, roughness: 0.4, metalness: 0.6 }), { char: true }, this.u);
    const box = (m: THREE.Material, x: number, y: number, z: number, a: number, b: number, c: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.root.add(o); return o; };
    box(st, 0, 0.12, 0, 1.5, 0.24, 0.9); box(st, 0, 1.05, -0.2, 1.36, 1.7, 0.42); box(me, 0, 1.08, 0.02, 1.08, 1.2, 0.08); box(st, 0, 1.98, -0.2, 1.52, 0.18, 0.56);
    this.hole = new THREE.ShaderMaterial({ transparent: true, uniforms: { uTime: U.uTime, C: { value: new THREE.Color(color) }, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float uTime,k; uniform vec3 C; ${NOISE} void main(){ vec2 p=u-.5; float in1=step(abs(p.x),.42)*step(p.y,.2)*step(-.42,p.y); float in2=step(abs(p.x),.2)*step(p.y,.42)*step(-.42,p.y); if(max(in1,in2)<.5) discard; float n=fbm(p*5.+vec2(0.,uTime*.8)); float g=smoothstep(.75,.0,length(p)*1.3); vec3 c=C*(.08+n*g*(1.1+k*4.)); if(p.y<-.22&&fract((p.x+.5)*9.)<.45) c+=vec3(.9,.6,.15)*.6; gl_FragColor=vec4(c,1.); }` });
    const h = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), this.hole); h.position.set(0, 1.08, 0.07); this.root.add(h); for (const s of [-1, 1]) { const l = orb(s < 0 ? 0x50ff70 : 0xffa020, 0.075); l.position.set(s * 0.36, 1.62, 0.09); this.root.add(l); if (s < 0) this.led = l; } this.led ??= h;
  }
  update(dt: number): void { this.k = Math.max(0, this.k - dt); this.hole.uniforms.k.value = this.k; this.led.visible = Math.sin(U.uTime.value * 11) > -0.3; this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 6); }
}

/** Autel : vasque de pierre et flamme froide. */
export function shrineMesh(color: number): { root: THREE.Group; flame: THREE.Object3D } {
  const g = new THREE.Group(); const p = flatCache('decor', 'stone_fire_pit').clone(true); p.scale.setScalar(1.25); g.add(p); const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0), flameMat(0xffffff, color)); f.scale.setScalar(2.1); f.position.y = 0.3; f.renderOrder = 7; const o = orb(color, 0.3); o.position.y = 1.35; const fl = new THREE.Group(); fl.add(f, o); g.add(fl);
  for (let i = 0; i < 4; i++) { const c = flatCache('props', 'candle_melted').clone(true); const a = i * 1.57 + 0.78; c.position.set(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5); c.scale.setScalar(0.8); g.add(c); } return { root: g, flame: fl };
}

/** Étal du marchand : tapis, coffre, bougies, marchandises. */
export function stallMesh(): THREE.Group {
  const g = new THREE.Group(); const add = (from: 'decor' | 'props', n: string, x: number, y: number, z: number, s: number, r = 0) => { const o = flatCache(from, n).clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = r; g.add(o); return o; };
  add('props', 'table_medium', 0, 0, 0.5, 0.95); add('props', 'bottle_A_green', -0.7, 0.95, 0.5, 0.9); add('props', 'bottle_A_brown', -0.4, 0.95, 0.75, 0.9); add('props', 'coin_stack_medium', 0.1, 0.95, 0.4, 0.8); add('props', 'candle_triple', 0.75, 0.95, 0.45, 0.8); add('decor', 'brass_goblets', 0.35, 0.95, 0.8, 1.6);
  add('props', 'crates_stacked', -2, 0, -0.5, 0.75, 0.3); add('decor', 'wine_barrel_01', 1.9, 0, -0.5, 1.35); const w = clone('arms', 'sword_1handed'); w.position.set(1.9, 1.3, -0.35); w.rotation.set(0.2, 0, 2.7); g.add(w); return g;
}

/** Statue des rencontres : coupe de sang ou bassin fendu. */
export function statueMesh(water: boolean, col: number): THREE.Group {
  const g = new THREE.Group(), s = flatCache('decor', water ? 'lion_head' : 'gothic_statue').clone(true), b = new THREE.Box3().setFromObject(s), k = (water ? 1.1 : 2.5) / Math.max(0.01, b.max.y - b.min.y); s.scale.setScalar(k); s.position.set(0, water ? 0.95 - b.min.y * k : -b.min.y * k, -0.35); g.add(s);
  const stone = new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 0.9 }); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.5, 20), stone); base.position.y = 0.25; base.castShadow = base.receiveShadow = true; if (water) { const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.4), stone); back.position.set(0, 1.1, -0.75); back.castShadow = true; g.add(back); g.add(base); }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(water ? 0.85 : 0.32, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.22, roughness: 0.1 })); pool.position.set(0, water ? 0.52 : 0.55, water ? 0 : 0.75); g.add(pool); if (!water) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.22, 0.54, 16), stone); cup.position.set(0, 0.27, 0.75); cup.castShadow = true; g.add(cup); }
  for (const x of [-1.2, 1.2]) { const c = flatCache('props', 'candle_melted').clone(true); c.position.set(x, 0, 0.5); g.add(c); } return g;
}

/** Forge : foyer, enclume, établi et râtelier. */
export function forgeMesh(): { root: THREE.Group; flame: THREE.Object3D } {
  const g = new THREE.Group(), add = (from: 'decor' | 'props', n: string, x: number, y: number, z: number, s: number, r = 0) => { const o = flatCache(from, n).clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = r; g.add(o); return o; };
  add('decor', 'stone_fire_pit', -0.9, 0, -0.5, 1.2); const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0), flameMat(0xffffff, 0xff6a20)); f.scale.setScalar(1.7); f.position.set(-0.9, 0.3, -0.5); f.renderOrder = 7; g.add(f);
  const iron = new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.45, metalness: 0.8 }), box = (w: number, h: number, d: number, x: number, y: number, z: number, m = iron) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0x5a3c24, roughness: 0.95 })); stump.position.set(0.75, 0.25, 0.35); stump.castShadow = true; g.add(stump);
  box(0.5, 0.1, 0.34, 0.75, 0.55, 0.35); box(0.26, 0.2, 0.22, 0.75, 0.69, 0.35); box(0.72, 0.18, 0.34, 0.75, 0.87, 0.35); const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 12).rotateZ(-Math.PI / 2), iron); horn.position.set(1.33, 0.88, 0.35); horn.castShadow = true; g.add(horn);
  const hot = box(0.5, 0.05, 0.1, 0.72, 0.985, 0.35, new THREE.MeshStandardMaterial({ color: 0xff6a20, emissive: 0xff5a10, emissiveIntensity: 2.4 })); hot.rotation.y = 0.3; hot.castShadow = false;
  add('decor', 'wine_barrel_01', 1.75, 0, -0.9, 1.1); const a = clone('arms', 'sword_1handed'), b = clone('arms', 'axe_1handed'); a.position.set(1.65, 1.15, -0.75); a.rotation.set(0.25, 0, 2.8); b.position.set(1.9, 1.1, -0.85); b.rotation.set(-0.15, 0.4, 3.4); g.add(a, b); return { root: g, flame: f };
}

/** Portail de sortie : arche de pierre sculptée et tourbillon. */
export function archMesh(): THREE.Object3D { const src = lib.decor.get('large_castle_door')!; let f: THREE.Object3D | null = null; src.traverse(o => { if (/frame/i.test(o.name) && !f) f = o; }); const g = new THREE.Group(); g.add((f ?? src).clone(true)); return g; }

const PC = new Map<string, THREE.Object3D>();
/** Petits objets à ramasser. */
export function pickupMesh(kind: string): THREE.Object3D {
  if (kind === 'heart') return orb(0xff4050, 0.2); if (kind === 'manaorb') return orb(0x5090ff, 0.2);
  let s = PC.get(kind); if (!s) { const n = kind === 'coin' ? 'coin' : kind === 'key' ? 'key' : kind === 'hpot' ? 'bottle_A_brown' : 'bottle_A_green'; s = flatCache('props', n); PC.set(kind, s); }
  const o = s.clone(true); o.scale.setScalar(kind === 'coin' ? 0.62 : kind === 'key' ? 1.7 : 1.1); return o;
}

/** Gong de l'épreuve : portique de bois et disque de laiton. */
export function gongMesh(): { root: THREE.Group; disc: THREE.Object3D } {
  mats(); const g = new THREE.Group(), wood = prep(new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.85 })); const post = (x: number, y: number, h: number, w: number, rz = 0) => { const m = new THREE.Mesh(CYL, wood); m.scale.set(w, h, w); m.position.set(x, y, 0); m.rotation.z = rz; m.castShadow = true; g.add(m); };
  post(-1.05, 1.25, 2.5, 0.11); post(1.05, 1.25, 2.5, 0.11); post(0, 2.45, 2.7, 0.12, Math.PI / 2); for (const x of [-1.05, 1.05]) { const f = new THREE.Mesh(CYL, ironM!); f.scale.set(0.3, 0.14, 0.3); f.position.set(x, 0.07, 0); g.add(f); }
  const d = new THREE.Group(), a = new THREE.Mesh(CYL, brassM!), b = new THREE.Mesh(SPH, brassM!); a.rotation.x = Math.PI / 2; a.scale.set(0.78, 0.07, 0.78); b.scale.set(0.24, 0.24, 0.12); a.castShadow = true; d.add(a, b); a.position.y = b.position.y = -0.98; d.position.y = 2.4; for (const x of [-0.4, 0.4]) { const r = new THREE.Mesh(CYL, ropeM!); r.scale.set(0.025, 0.5, 0.025); r.position.set(x, -0.18, 0); d.add(r); } g.add(d); return { root: g, disc: d };
}
/** Sceau de pierre : ne s'allume qu'avec une explosion. */
export function sealMesh(): { root: THREE.Group; glow: THREE.MeshStandardMaterial } {
  mats(); const g = new THREE.Group(), glow = prep(new THREE.MeshStandardMaterial({ color: 0x30241a, emissive: 0xff8a30, emissiveIntensity: 0.12 })); const s = new THREE.Mesh(CYL, prep(new THREE.MeshStandardMaterial({ color: 0x5a5248, roughness: 0.9 }))); s.scale.set(0.92, 0.1, 0.92); s.position.y = 0.05; s.receiveShadow = true; g.add(s);
  for (const r of [0.72, 0.34]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 28), glow); t.rotation.x = Math.PI / 2; t.position.y = 0.11; g.add(t); } for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(CYL, glow); const a = (i * Math.PI * 2) / 3; b.scale.set(0.05, 0.38, 0.05); b.position.set(Math.sin(a) * 0.53, 0.11, Math.cos(a) * 0.53); b.rotation.set(Math.PI / 2, 0, 0); b.rotation.order = 'YXZ'; b.rotation.y = a; g.add(b); } return { root: g, glow };
}
/** Cage de fer : les barreaux s'enfoncent quand on l'ouvre. */
export function cageMesh(): { root: THREE.Group; bars: THREE.Group } {
  mats(); const g = new THREE.Group(), bars = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, b = new THREE.Mesh(CYL, ironM!); b.scale.set(0.045, 2.3, 0.045); b.position.set(Math.sin(a) * 0.95, 1.15, Math.cos(a) * 0.95); b.castShadow = true; bars.add(b); }
  for (const y of [0.08, 1.2, 2.3]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 24), ironM!); t.rotation.x = Math.PI / 2; t.position.y = y; bars.add(t); } g.add(bars); return { root: g, bars };
}
