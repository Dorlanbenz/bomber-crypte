/** Bestioles animées par code : la gelée qui se divise et l'araignée tisseuse. */
import * as THREE from 'three';
import { prep, U } from './assets.ts';
import { orb } from './fx.ts';
import { clamp, ease, Puppet } from './special.ts';

const BLOB = (() => { const g = new THREE.SphereGeometry(1, 30, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -0.25) p.setY(i, -0.25 + (y + 0.25) * 0.35); const k = 1 + Math.max(0, 0.25 - y) * 0.16; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.translate(0, 0.51, 0); g.computeVertexNormals(); return g; })();
const BALL = new THREE.SphereGeometry(1, 18, 14), TUBE = new THREE.CylinderGeometry(1, 0.55, 1, 7).translate(0, 0.5, 0), DISC = new THREE.CylinderGeometry(1, 1, 0.3, 16);

/** Gelée : elle se tasse, bondit et garde dans son corps ce qu'elle a avalé. */
export class Slime extends Puppet {
  private g = new THREE.Group(); private inside = new THREE.Group(); private face = new THREE.Group(); private k: number;
  constructor(color: number, size = 1) {
    super(); this.k = size; const c = new THREE.Color(color), M = (o: THREE.MeshStandardMaterialParameters) => { const m = prep(new THREE.MeshStandardMaterial(o), { char: true }, this.u); this.owned.push(m); return m; };
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); p.add(o); return o; };
    const skin = M({ color: c.clone().lerp(new THREE.Color(0xffffff), 0.12), emissive: c.clone().multiplyScalar(0.3), roughness: 0.06, transparent: true, opacity: 0.42 });
    const b = add(this.g, BLOB, skin, 0, 0, 0, 0.66, 0.74, 0.66); b.castShadow = true; b.renderOrder = 6;
    const core = M({ color: c.clone().multiplyScalar(0.3), emissive: c.clone().multiplyScalar(0.12), roughness: 0.8 }); add(this.inside, BALL, core, 0, 0.36, -0.12, 0.3, 0.26, 0.3);
    if (size > 0.8) { const bone = M({ color: 0xe8dcc0, emissive: 0x9a8e74, roughness: 0.7 }), gold = M({ color: 0xd8a030, roughness: 0.3, metalness: 0.7, emissive: 0xb06c08 }); const s = add(this.inside, BALL, bone, 0.27, 0.55, 0.1, 0.13, 0.12, 0.14); add(s, BALL, core, 0.42, 0.1, 0.8, 0.28); add(s, BALL, core, -0.42, 0.1, 0.8, 0.28); for (const [x, y, z, r] of [[-0.3, 0.3, 0.2, 0.9], [-0.12, 0.72, -0.1, 0.3], [0.1, 0.22, 0.32, 1.4]]) { const d = add(this.inside, DISC, gold, x, y, z, 0.09); d.rotation.set(r, 0, r * 2); } }
    const ink = M({ color: 0x080a0c, roughness: 0.15 }), shine = M({ color: 0xffffff, emissive: 0xffffff }); for (const s of [-1, 1]) { add(this.face, BALL, ink, s * 0.2, 0.48, 0.57, 0.085, 0.125, 0.05); add(this.face, BALL, shine, s * 0.2 + 0.03, 0.53, 0.62, 0.028); } add(this.face, BALL, ink, 0, 0.33, 0.64, 0.09, 0.03, 0.03);
    for (const m of this.face.children) m.renderOrder = 7; this.g.add(this.inside, this.face); this.root.add(this.g); this.g.scale.setScalar(size);
  }
  protected pose(): void {
    const w = this.wind, h = this.hit, hop = this.t * 8.5, up = Math.max(0, Math.sin(hop)) * this.run, idle = Math.sin(this.t * 3.1) * 0.05; let y = 1 + idle + up * 0.28 - Math.max(0, -Math.sin(hop)) * 0.3 * this.run;
    if (this.name === 'die') y = 1 - ease(this.p) * 0.88; else if (this.name.startsWith('Hit')) y = 1 - Math.sin(this.p * 9) * 0.3 * (1 - this.p); else if (this.name) y += h > 0 ? 0.5 * Math.sin(Math.min(1, h * 2.2) * 3.14) - (h > 0.45 ? Math.sin((h - 0.45) * 5.7) * 0.4 : 0) : -w * 0.42;
    const x = 1 / Math.sqrt(Math.max(0.34, y)); this.g.scale.set(x * this.k, y * this.k, x * this.k); this.g.position.y = up * 0.34 * this.k; this.g.rotation.x = this.name && this.name !== 'die' ? -w * 0.22 + h * 0.4 * (1 - h) * 2 : up * 0.12;
    this.inside.position.set(Math.sin(this.t * 1.7) * 0.05, Math.sin(this.t * 2.3) * 0.05 - up * 0.08, 0); this.inside.rotation.y = Math.sin(this.t * 0.6) * 0.8; const bl = this.t % 3.7 < 0.12 ? 0.15 : 1; this.face.scale.y = bl; this.face.position.y = (1 - bl) * 0.5;
  }
}

/** Araignée : huit pattes en deux paires alternées, elle se cabre avant de mordre et relève l'abdomen avant de tisser. */
export class Spider extends Puppet {
  private g = new THREE.Group(); private belly = new THREE.Group(); private legs: { hip: THREE.Group; up: THREE.Group; low: THREE.Group; a: number; s: number; i: number }[] = [];
  constructor(color = 0x5c4a6a, mark = 0xc8f040) {
    super(); const M = (o: THREE.MeshStandardMaterialParameters) => { const m = prep(new THREE.MeshStandardMaterial(o), { char: true }, this.u); this.owned.push(m); return m; }; const hide = M({ color, roughness: 0.55 }), dark = M({ color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.5 }), glow = M({ color: mark, emissive: mark, emissiveIntensity: 1.1 }), fang = M({ color: 0xe8dcc0, roughness: 0.4 });
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };
    add(this.g, BALL, hide, 0, 0, 0.1, 0.3, 0.22, 0.36); add(this.g, BALL, dark, 0, 0.03, 0.42, 0.2, 0.17, 0.18); this.belly.position.set(0, 0.05, -0.2); add(this.belly, BALL, hide, 0, 0.12, -0.42, 0.44, 0.38, 0.52); this.g.add(this.belly);
    for (const [x, z, r] of [[0, -0.2, 0.08], [0, -0.45, 0.11], [0, -0.7, 0.07], [0.17, -0.36, 0.05], [-0.17, -0.36, 0.05], [0.19, -0.58, 0.05], [-0.19, -0.58, 0.05]]) add(this.belly, BALL, glow, x, 0.12 + 0.38 * Math.sqrt(Math.max(0, 1 - (x / 0.44) ** 2 - ((z + 0.42) / 0.52) ** 2)) - 0.01, z, r, 0.03, r);
    for (const s of [-1, 1]) { const f = add(this.g, TUBE, fang, s * 0.08, -0.02, 0.56, 0.035, 0.2, 0.035); f.rotation.x = 2.8; for (const [x, y, z, r] of [[0.07, 0.12, 0.56, 0.045], [0.14, 0.13, 0.48, 0.035]]) { const e = orb(0xff3828, r); e.position.set(s * x, y, z); this.g.add(e); } }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const hip = new THREE.Group(), up = new THREE.Group(), low = new THREE.Group(), a = 0.95 - i * 0.62; hip.position.set(s * 0.2, 0, 0.28 - i * 0.12); const u = add(up, TUBE, hide, 0, 0, 0, 0.055, 0.62, 0.055); u.rotation.z = -Math.PI / 2; low.position.x = 0.62; const l = add(low, TUBE, dark, 0, 0, 0, 0.045, 0.98, 0.045); l.rotation.z = -Math.PI / 2; up.add(low); hip.add(up); this.g.add(hip); this.legs.push({ hip, up, low, a, s, i }); }
    this.root.add(this.g);
  }
  protected pose(): void {
    const w = this.wind, h = this.hit, n = this.name, dead = n === 'die' ? ease(this.p) : 0, back = h > 0 ? 1 - ease(clamp(h * 4)) : w, web = n === 'toile' ? back : 0, bite = n === 'morsure' ? back : 0, low = n === 'bond' ? back : 0, ph = this.t * 17;
    this.g.position.y = 0.47 + Math.sin(this.t * 2.4) * 0.02 + Math.abs(Math.sin(ph)) * 0.04 * this.run - low * 0.2 + bite * 0.1 + dead * -0.12; this.g.rotation.set(-bite * 0.55 + web * 0.3 + (h > 0 && n === 'morsure' ? 0.4 * Math.sin(Math.min(1, h * 3) * 3.14) : 0), 0, dead * 2.9); this.belly.rotation.x = web * 1.2 + low * 0.25 + Math.sin(this.t * 2) * 0.04;
    for (const q of this.legs) { const o = ph + ((q.i + (q.s > 0 ? 1 : 0)) % 2) * Math.PI, a = q.a + Math.sin(o) * 0.34 * this.run + Math.sin(this.t * 1.3 + q.i * 2 + q.s) * 0.03, lift = Math.max(0, Math.cos(o)) * 0.4 * this.run + (q.i === 0 ? bite * 0.9 : 0); q.hip.rotation.y = q.s > 0 ? -a : Math.PI + a; q.up.rotation.z = 0.78 + lift + low * 0.25 + dead * 0.5; q.low.rotation.z = -1.95 - lift * 0.5 - dead * 0.85 - low * 0.2; }
  }
}

const WEB = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** Toile au sol : rayons et fils tendus, qui se dissolvent à la fin. */
export function webMesh(r: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { A: { value: 0 }, B: { value: 0 }, S: { value: Math.random() * 6 }, uVis: U.uVis, uVisSize: U.uVisSize }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=position.xz; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; uniform float A,B,S; uniform sampler2D uVis; uniform vec2 uVisSize; void main(){ float r=length(u); if(r>1.) discard; float a=atan(u.y,u.x)+S, n=11., k=a/6.2832*n, f=abs(fract(k)-.5)*2.; float edge=.86+.12*sin(floor(k)*7.3+S); float ray=smoothstep(.055/max(r,.08),.0,(1.-f)*.55*r*6.28/n/.35);
      float q=r*(1.+.16*(1.-f*f)); float s=abs(fract(q*6.5+sin(floor(k)*3.1)*.12)-.5)*2.; float ring=smoothstep(.16,.04,1.-s); float t=max(ray,ring*.8)*smoothstep(edge,edge-.05,r); float haze=.13*smoothstep(edge,.0,r); vec3 c=mix(vec3(.82,.86,.95),vec3(1.6,.6,.15),B); float o=(t*.75+haze)*A*texture2D(uVis,w.xz/uVisSize).r; if(o<.01) discard; gl_FragColor=vec4(c,o); }` });
  const o = new THREE.Mesh(WEB, m); o.scale.setScalar(r); o.position.y = 0.05; o.renderOrder = 3; return o;
}
