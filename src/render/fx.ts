import * as THREE from 'three';
import { U } from './assets.ts';
import { impactMat } from './impact.ts';
import { NOISE } from './world.ts';
import type { Engine } from './engine.ts';

export interface Burst { n: number; color: number; color2?: number; speed?: number; up?: number; life?: number; size?: number; grav?: number; spread?: number; drag?: number; add?: boolean; dir?: { x: number; z: number }; cone?: number; grow?: number; }

const MAX = 1400;
/** Nuage de particules mis à jour côté processeur, dessiné en un seul appel. */
class Cloud {
  pos = new Float32Array(MAX * 3); col = new Float32Array(MAX * 4); siz = new Float32Array(MAX);
  vx = new Float32Array(MAX); vy = new Float32Array(MAX); vz = new Float32Array(MAX); t = new Float32Array(MAX); l = new Float32Array(MAX);
  g = new Float32Array(MAX); d = new Float32Array(MAX); s0 = new Float32Array(MAX); gr = new Float32Array(MAX); c = new Float32Array(MAX * 6);
  next = 0; high = 0; geo = new THREE.BufferGeometry(); pts: THREE.Points;
  constructor(add: boolean) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { H: { value: 900 } },
      vertexShader: 'attribute vec4 col; attribute float siz; uniform float H; varying vec4 c; varying float r; void main(){ c=col; r=position.x*7.+position.z*5.; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(300.,siz*H/-v.z); }',
      fragmentShader: add ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,0.,d); gl_FragColor=vec4(c.rgb*c.a*(k*k+smoothstep(.35,0.,d)),1.); }'
        : `varying vec4 c; varying float r; ${NOISE} void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float n=fbm(gl_PointCoord*3.+r); float k=smoothstep(1.,.25,d+(n-.5)*.9); gl_FragColor=vec4(c.rgb*(.55+n*.7),c.a*k); }` });
    this.pts = new THREE.Points(this.geo, m); this.pts.frustumCulled = false; this.pts.renderOrder = add ? 9 : 8;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, a: THREE.Color, b: THREE.Color, grav: number, drag: number, grow: number): void {
    const i = this.next; this.next = (this.next + 1) % MAX; this.high = Math.max(this.high, i + 1);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.t[i] = this.l[i] = life; this.s0[i] = size; this.g[i] = grav; this.d[i] = drag; this.gr[i] = grow;
    this.c.set([a.r, a.g, a.b, b.r, b.g, b.b], i * 6);
  }
  update(dt: number, opacity: number): void {
    for (let i = 0; i < this.high; i++) {
      if (this.t[i] <= 0) { this.siz[i] = 0; continue; }
      this.t[i] -= dt; const k = Math.max(0, this.t[i] / this.l[i]); const f = Math.max(0, 1 - this.d[i] * dt);
      this.vx[i] *= f; this.vz[i] *= f; this.vy[i] = this.vy[i] * f - this.g[i] * dt;
      this.pos[i * 3] += this.vx[i] * dt; this.pos[i * 3 + 1] += this.vy[i] * dt; this.pos[i * 3 + 2] += this.vz[i] * dt;
      if (this.pos[i * 3 + 1] < 0.04 && this.g[i] > 0) { this.pos[i * 3 + 1] = 0.04; this.vy[i] *= -0.35; this.vx[i] *= 0.6; this.vz[i] *= 0.6; }
      for (let j = 0; j < 3; j++) this.col[i * 4 + j] = this.c[i * 6 + 3 + j] + (this.c[i * 6 + j] - this.c[i * 6 + 3 + j]) * k;
      this.col[i * 4 + 3] = Math.min(1, k * 2.2) * opacity; this.siz[i] = this.s0[i] * (this.gr[i] ? 1 + (1 - k) * this.gr[i] : 0.35 + 0.65 * k);
    }
    for (const n of ['position', 'col', 'siz']) this.geo.getAttribute(n).needsUpdate = true;
    this.geo.setDrawRange(0, this.high);
  }
  clear(): void { this.t.fill(0); this.siz.fill(0); this.high = 0; this.next = 0; }
}

interface Timed { o: THREE.Object3D; t: number; max: number; tick?: (k: number, dt: number) => void; own?: { dispose(): void }[]; }
export interface Telegraph { mesh: THREE.Mesh; end(): void; }

const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const STRIP = new THREE.PlaneGeometry(1, 1, 28, 1);
const BALL = new THREE.IcosahedronGeometry(1, 4);

const teleMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, a: { value: 1 }, S: { value: new THREE.Vector4() }, kind: { value: 0 }, C: { value: new THREE.Color() }, uTime: U.uTime },
  vertexShader: 'varying vec2 p; uniform vec4 S; void main(){ p=vec2(position.x,-position.z)*S.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*S.x,0.,position.z*S.y,1.); }',
  // kind 0 : cercle ou arc ; 1 : ligne vers l'avant ; 2 : onde qui s'étend
  fragmentShader: `varying vec2 p; uniform vec4 S; uniform float k,a,kind,uTime; uniform vec3 C;
    void main(){ float e=0.,f=0.; 
      if(kind<.5){ float r=length(p),R=S.z; float an=abs(atan(p.x,-p.y)); if(r>R||an>S.w) discard; float ed=min(R-r, S.w<3.1?(S.w-an)*r:9.); e=smoothstep(.13,.03,ed); f=step(r,R*k)*.2+.08; f+=smoothstep(.18,.0,abs(r-R*k))*.5; }
      else if(kind<1.5){ float L=S.z; float d=-p.y; if(d<0.||d>L||abs(p.x)>S.w) discard; float ed=min(min(d,L-d),S.w-abs(p.x)); e=smoothstep(.12,.03,ed); f=step(d,L*k)*.2+.08+smoothstep(.2,.0,abs(d-L*k))*.5; f+=.12*step(.5,fract((d+abs(p.x)*.8)*.9-uTime*1.8)); }
      else { float r=length(p),R=S.z; float w=S.w; float q=R*k; if(r>R) discard; f=smoothstep(w,0.,abs(r-q))*.9+.05*step(.7,fract(r*.5-uTime)); e=smoothstep(.12,.03,R-r)*.6; }
      gl_FragColor=vec4(C*(1.+e*1.4+f*.6),clamp(e*.85+f,0.,.95)*a); }` });

const slashMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, A: { value: 1 }, R: { value: 2 }, W: { value: 0.6 }, dir: { value: 1 }, C: { value: new THREE.Color() } },
  vertexShader: 'uniform float A,R,W; varying vec2 u; void main(){ u=uv; float an=(uv.x-.5)*A; float r=mix(R*(1.-W),R,uv.y); vec3 q=vec3(sin(an)*r,position.z,cos(an)*r); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
  fragmentShader: `varying vec2 u; uniform float k,dir; uniform vec3 C; ${NOISE} void main(){ float x=dir>0.?u.x:1.-u.x; float head=k*1.5; float d=head-x; if(d<0.) discard; float tr=smoothstep(.75,0.,d)*smoothstep(1.,.55,k); float ed=pow(max(u.y,0.),2.6); float n=.6+.6*vn(vec2(x*6.,u.y*14.)); 
    float s=smoothstep(0.,.1,x)*smoothstep(1.,.9,x); gl_FragColor=vec4((C*ed*n*2.+vec3(1.2)*smoothstep(.78,1.,u.y)*smoothstep(.35,0.,d))*tr*s,1.); }` });

const ringMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, C: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 p; uniform float k; uniform vec3 C; ${NOISE} void main(){ float r=length(p); float q=1.-pow(max(1.-k,0.),2.6); float n=vn(normalize(p+.001)*5.+k*3.); float w=.22*(1.-k)+.03; float f=(1.-smoothstep(0.,w,abs(r-q*.95)*(1.+n*.8)))*step(r,1.); gl_FragColor=vec4(C*f*(1.-k)*1.9+C*.18*(1.-k)*step(r,q),1.); }` });

const ballMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, sd: { value: 0 }, C: { value: new THREE.Color() } },
  vertexShader: `uniform float k,sd; varying vec3 n; varying vec3 v; varying float q; ${NOISE} void main(){ n=normal; float d=fbm(normal.xy*2.2+sd+k)*.6+fbm(normal.zy*2.6-sd)*.6; q=d; vec3 p=position*(.72+d*.65); vec4 w=modelViewMatrix*vec4(p,1.); v=normalize(-w.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*w; }`,
  fragmentShader: `varying vec3 n,v; varying float q; uniform float k,sd; uniform vec3 C; ${NOISE} void main(){ float h=fbm(n.xy*3.+q*4.+sd); float e=smoothstep(k*1.25-.3,k*1.25+.12,h*.75+q*.42); float f=max(dot(n,v),0.); vec3 hot=mix(C,vec3(1.,.9,.6)*2.6,smoothstep(.45,1.,h+f*.5-k*1.1)); vec3 c=mix(vec3(.035,.03,.03),hot*(1.9-k*1.4),smoothstep(.95,.35,k+(1.-h)*.35)); float a=e*smoothstep(0.,.5,f+.12); if(a<.02) discard; gl_FragColor=vec4(c,a); }` });

const scorchMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, sd: { value: 0 }, C: { value: new THREE.Color() }, D: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 p; uniform float k,sd,D; uniform vec3 C; ${NOISE} void main(){ float n=fbm(p*3.+sd); float r=length(p)+(n-.5)*.75; float a=smoothstep(.95,.3,r); float g=smoothstep(.08,0.,abs(vn(p*6.+sd)-.5))*smoothstep(.22,0.,k)*a; gl_FragColor=vec4(mix(C*D,C*3.,g),a*(D>0.?.85:.72)*smoothstep(1.,.75,k)); }` });

const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, C: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 C; void main(){ float d=abs(u.y-.5)*2.; gl_FragColor=vec4((C*pow(1.-d,2.)*1.6+vec3(1.6)*smoothstep(.28,0.,d))*(1.-k),1.); }' });

const pillarMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, C: { value: new THREE.Color() }, uTime: U.uTime },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform float k,uTime; uniform vec3 C; ${NOISE} void main(){ float n=fbm(vec2(u.x*9.,u.y*2.2-uTime*2.6)); float a=smoothstep(.25+u.y*.55+k*.35,.95,n+.35)*(1.-k)*smoothstep(0.,.06,u.y)*pow(clamp(1.-u.y,0.,1.),1.3); gl_FragColor=vec4(C*a*1.15,1.); }` });
const TUBE = new THREE.CylinderGeometry(1, 0.82, 1, 24, 1, true).translate(0, 0.5, 0);

const trailMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { C: { value: new THREE.Color() }, G: { value: 1 } },
  vertexShader: 'attribute vec2 e; varying vec2 v; void main(){ v = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 C; uniform float G; varying vec2 v; void main(){ float a = v.y * v.y, w = smoothstep(0., .75, v.x) * (.35 + .65 * v.x * v.x), rim = smoothstep(.8, .97, v.x); vec3 c = C * (w * a * .85 + rim * a * 1.6); gl_FragColor = vec4(c * G, 1.); }' });
const TA = new THREE.Vector3(), TB = new THREE.Vector3(), TN = 72;
/** Ruban lumineux qui suit la vraie course d'une lame. */
export class Trail {
  mesh: THREE.Mesh; private pos = new Float32Array(TN * 6); private ed = new Float32Array(TN * 4); private g = new THREE.BufferGeometry(); private S: { b: THREE.Vector3; t: THREE.Vector3; age: number }[] = []; private R: { b: THREE.Vector3; t: THREE.Vector3 }[] = []; life = 0.15; m = trailMat();
  constructor(scene: THREE.Object3D) { this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('e', new THREE.BufferAttribute(this.ed, 2)); const I: number[] = []; for (let i = 0; i < TN - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.g.setIndex(I); this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh); }
  color(c: number, gain = 1): void { this.m.uniforms.C.value.set(c); this.m.uniforms.G.value = gain; }
  /** Nouvelle position de la lame, reliée aux précédentes par une courbe autour du pivot o. */
  push(b: THREE.Vector3, t: THREE.Vector3, dt: number): void {
    const L = this.R, p = L[L.length - 1]; L.push({ b: b.clone(), t: t.clone() }); if (L.length > 3) L.shift(); if (!p) { this.S.push({ b: b.clone(), t: t.clone(), age: 0 }); return; }
    const o = L.length > 2 ? L[0] : null, n = Math.max(1, Math.min(10, Math.ceil(p.t.distanceTo(t) / 0.16))); for (let i = 1; i <= n; i++) { const k = i / n, one = (A: THREE.Vector3, B: THREE.Vector3, O: THREE.Vector3 | null) => { const r = new THREE.Vector3().lerpVectors(A, B, k); if (O) { const w = k * (1 - k) * 0.5; r.addScaledVector(TA.copy(A).sub(O), w).addScaledVector(TB.copy(B).sub(A), -w); } return r; }; this.S.push({ b: one(p.b, b, o && o.b), t: one(p.t, t, o && o.t), age: dt * (1 - k) }); }
    if (this.S.length > TN) this.S.splice(0, this.S.length - TN);
  }
  /** Fin du geste : le ruban finit de s'effacer. */
  cut(): void { this.R.length = 0; }
  update(dt: number): void {
    for (const s of this.S) s.age += dt; while (this.S.length && this.S[0].age > this.life) this.S.shift(); const n = this.S.length; this.mesh.visible = n > 1; if (n < 2) return;
    for (let i = 0; i < n; i++) { const s = this.S[i], a = 1 - s.age / this.life, j = i * 6, e = i * 4; this.pos[j] = s.b.x; this.pos[j + 1] = s.b.y; this.pos[j + 2] = s.b.z; this.pos[j + 3] = s.t.x; this.pos[j + 4] = s.t.y; this.pos[j + 5] = s.t.z; this.ed[e] = 0; this.ed[e + 1] = a; this.ed[e + 2] = 1; this.ed[e + 3] = a; }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.e.needsUpdate = true; this.g.setDrawRange(0, (n - 1) * 6);
  }
  dispose(): void { this.mesh.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}

export class Fx {
  group = new THREE.Group();
  private add = new Cloud(true); private mix = new Cloud(false);
  private timed: Timed[] = [];
  private eng: Engine; private c1 = new THREE.Color(); private c2 = new THREE.Color();
  density = 1;

  constructor(eng: Engine) { this.eng = eng; this.group.add(this.add.pts, this.mix.pts); eng.scene.add(this.group); }

  burst(x: number, y: number, z: number, o: Burst): void {
    const cl = o.add === false ? this.mix : this.add; this.c1.set(o.color); this.c2.set(o.color2 ?? o.color);
    const n = Math.ceil(o.n * this.density), sp = o.speed ?? 4, base = o.dir ? Math.atan2(o.dir.x, o.dir.z) : 0;
    for (let i = 0; i < n; i++) {
      const a = o.dir ? base + (Math.random() - 0.5) * (o.cone ?? 1) : Math.random() * 6.283, v = sp * (0.35 + Math.random() * 0.75), r = (o.spread ?? 0.1) * Math.random();
      cl.emit(x + Math.sin(a) * r, y + (Math.random() - 0.5) * r, z + Math.cos(a) * r, Math.sin(a) * v, (o.up ?? 2) * (0.3 + Math.random()), Math.cos(a) * v, (o.life ?? 0.5) * (0.6 + Math.random() * 0.7), (o.size ?? 0.14) * (0.6 + Math.random() * 0.8), this.c1, this.c2, o.grav ?? 9, o.drag ?? 1.5, o.grow ?? 0);
    }
  }

  private put(o: THREE.Object3D, life: number, tick?: Timed['tick'], own?: Timed['own']): Timed { this.group.add(o); const t = { o, t: 0, max: life, tick, own }; this.timed.push(t); return t; }

  /** Zone dangereuse annoncée au sol ; elle se remplit jusqu'au moment du coup. */
  telegraph(kind: 'arc' | 'circle' | 'line' | 'ring', x: number, z: number, rot: number, r: number, side: number, dur: number, color = 0xff3018): Telegraph {
    const m = teleMat(); const R = kind === 'line' ? r : r + 0.1;
    m.uniforms.S.value.set(kind === 'line' ? side + 0.1 : R, R, r, kind === 'circle' ? 3.2 : side); m.uniforms.kind.value = kind === 'line' ? 1 : kind === 'ring' ? 2 : 0; m.uniforms.C.value.set(color);
    const mesh = new THREE.Mesh(FLAT, m); mesh.position.set(x, 0.05, z); mesh.rotation.y = rot; mesh.renderOrder = 3; mesh.frustumCulled = false;
    let closing = 0;
    const t = this.put(mesh, dur + 0.16, (_, dt) => { m.uniforms.k.value = Math.min(1, t.t / dur); if (t.t > dur || closing) { closing += dt; m.uniforms.a.value = Math.max(0, 1 - closing / 0.16); if (closing > 0.16) t.t = 99; } }, [m]);
    return { mesh, end: () => { closing = closing || 0.001; } };
  }

  slash(x: number, y: number, z: number, rot: number, r: number, ang: number, color: number, dur = 0.24, dir = 1, tilt = 0, width = 0.55, gain = 1): void {
    const m = slashMat(); m.uniforms.A.value = ang; m.uniforms.R.value = r; m.uniforms.W.value = width; m.uniforms.dir.value = dir; m.uniforms.C.value.set(color).multiplyScalar(gain);
    const o = new THREE.Mesh(STRIP, m); o.position.set(x, y, z); o.rotation.set(0, rot, tilt, 'YXZ'); o.renderOrder = 7; o.frustumCulled = false;
    this.put(o, dur, k => { m.uniforms.k.value = k; }, [m]);
  }

  ring(x: number, z: number, r: number, color: number, dur = 0.45, y = 0.09): void {
    const m = ringMat(); m.uniforms.C.value.set(color); const o = new THREE.Mesh(FLAT, m); o.position.set(x, y, z); o.scale.setScalar(r); o.renderOrder = 4;
    this.put(o, dur, k => { m.uniforms.k.value = k; }, [m]);
  }

  scorch(x: number, z: number, r: number, color = 0xff5010, life = 14, lit = 0): void {
    const m = scorchMat(); m.uniforms.sd.value = Math.random() * 50; m.uniforms.C.value.set(color); m.uniforms.D.value = lit; const o = new THREE.Mesh(FLAT, m); o.position.set(x, 0.02 + Math.random() * 0.015, z); o.scale.setScalar(r); o.renderOrder = 1;
    this.put(o, life, k => { m.uniforms.k.value = k; }, [m]);
  }

  ball(x: number, y: number, z: number, r: number, color: number, dur = 0.55): void {
    const m = ballMat(); m.uniforms.sd.value = Math.random() * 40; m.uniforms.C.value.set(color); const o = new THREE.Mesh(BALL, m); o.position.set(x, y, z); o.renderOrder = 8;
    this.put(o, dur, k => { m.uniforms.k.value = k; o.scale.setScalar(r * (0.35 + 0.75 * (1 - Math.pow(1 - k, 4)))); o.position.y = y + k * r * 0.35; }, [m]);
  }

  explosion(x: number, z: number, r: number, color = 0xff6a18, y = 0.7): void {
    this.ball(x, y, z, r * 0.62, color, 0.6); this.ring(x, z, r * 1.25, color, 0.42); this.scorch(x, z, r * 0.8, color);
    this.burst(x, y, z, { n: 26, color: 0xffd890, color2: color, speed: 9, up: 7, life: 0.65, size: 0.13, spread: 0.4 });
    this.burst(x, y, z, { n: 9, color: 0x3a3230, color2: 0x15120f, speed: 2.6, up: 2.2, life: 1.3, size: 1.1, grav: -0.8, drag: 2.2, spread: r * 0.4, add: false, grow: 1.4 });
    this.eng.flash(new THREE.Vector3(x, 1.6, z), color, 130, r * 4 + 4, 0.34);
  }

  lightning(a: THREE.Vector3, b: THREE.Vector3, color: number, width = 0.22, dur = 0.24): void {
    const n = Math.max(4, Math.ceil(a.distanceTo(b) * 1.6)); const P: number[] = [], UV: number[] = [], I: number[] = [];
    const cam = this.eng.camera.position, d = b.clone().sub(a).normalize(), v = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const k = i / n; v.lerpVectors(a, b, k); const j = Math.sin(k * Math.PI) * 0.55; v.x += (Math.random() - 0.5) * j; v.y += (Math.random() - 0.5) * j; v.z += (Math.random() - 0.5) * j;
      s.copy(cam).sub(v).cross(d).normalize().multiplyScalar(width); P.push(v.x - s.x, v.y - s.y, v.z - s.z, v.x + s.x, v.y + s.y, v.z + s.z); UV.push(k, 0, k, 1);
      if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    const m = beamMat(); m.uniforms.C.value.set(color); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; this.put(o, dur, k => { m.uniforms.k.value = k; }, [g, m]);
  }

  pillar(x: number, z: number, r: number, h: number, color: number, dur = 0.7): void {
    const m = pillarMat(); m.uniforms.C.value.set(color); const o = new THREE.Mesh(TUBE, m); o.position.set(x, 0, z); o.scale.set(r, h, r); o.renderOrder = 7; o.frustumCulled = false;
    this.put(o, dur, k => { m.uniforms.k.value = k; o.scale.set(r * (0.75 + 0.3 * k), h * (0.5 + 0.6 * Math.sqrt(k)), r * (0.75 + 0.3 * k)); }, [m]);
  }

  /** Débris de pierre ou de bois qui tombent et roulent. */
  shards(x: number, z: number, color: number, n = 8, y = 0.6, size = 0.2, speed = 4.5): void {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 }); const g = SHARD; const grp = new THREE.Group(); const v: number[][] = [];
    for (let i = 0; i < n; i++) { const o = new THREE.Mesh(g, m); o.castShadow = true; o.position.set(x + (Math.random() - 0.5) * 0.7, y * (0.4 + Math.random()), z + (Math.random() - 0.5) * 0.7); o.scale.set(size * (0.4 + Math.random()), size * (0.3 + Math.random() * 0.7), size * (0.5 + Math.random() * 1.2)); const a = Math.random() * 6.28; v.push([Math.sin(a) * speed * Math.random(), 2 + Math.random() * 4.5, Math.cos(a) * speed * Math.random(), Math.random() * 9]); grp.add(o); }
    this.put(grp, 2.6, (k, dt) => grp.children.forEach((o, i) => { const q = v[i]; q[1] -= 16 * dt; o.position.x += q[0] * dt; o.position.y += q[1] * dt; o.position.z += q[2] * dt; o.rotation.x += q[3] * dt; o.rotation.z += q[3] * 0.7 * dt; if (o.position.y < 0.06) { o.position.y = 0.06; q[1] *= -0.3; q[0] *= 0.5; q[2] *= 0.5; q[3] *= 0.4; } if (k > 0.75) o.scale.multiplyScalar(Math.max(0, 1 - dt * 6)); }), [m]);
  }

  /** Objet animé à durée libre (météore, portail...). */
  custom(o: THREE.Object3D, dur: number, tick: (k: number, dt: number) => void): void { this.put(o, dur, tick); }

  update(dt: number): void {
    this.add.update(dt, 1); this.mix.update(dt, 0.42);
    for (let i = this.timed.length - 1; i >= 0; i--) { const t = this.timed[i]; t.t += dt; const k = t.t / t.max; if (k >= 1) { t.o.removeFromParent(); t.own?.forEach(o => o.dispose()); this.timed.splice(i, 1); } else t.tick?.(k, dt); }
    const H = this.eng.renderer.getDrawingBufferSize(V2).y * 1.25; for (const c of [this.add, this.mix]) (c.pts.material as THREE.ShaderMaterial).uniforms.H.value = H;
  }
  clear(): void { for (const t of this.timed) { t.o.removeFromParent(); t.own?.forEach(o => o.dispose()); } this.timed = []; this.add.clear(); this.mix.clear(); }
}
const V2 = new THREE.Vector2();
const SHARD = new THREE.DodecahedronGeometry(0.6, 0);

const orbMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, C: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 n,v; void main(){ n=normalize(normalMatrix*normal); vec4 w=modelViewMatrix*vec4(position,1.); v=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
  fragmentShader: `varying vec3 n,v; uniform float uTime; uniform vec3 C; ${NOISE} void main(){ float f=max(dot(n,v),0.); float q=fbm(n.xy*3.+uTime*3.); gl_FragColor=vec4(C*pow(f,1.4)*(.8+q)*1.7+vec3(1.8)*smoothstep(.72,1.,f+q*.15),1.); }` });
const ORB = new THREE.SphereGeometry(1, 16, 12); const orbCache = new Map<number, THREE.ShaderMaterial>();
/** Orbe lumineux partagé par les projectiles magiques. */
export function orb(color: number, r: number): THREE.Mesh { let m = orbCache.get(color); if (!m) { m = orbMat(); m.uniforms.C.value.set(color); orbCache.set(color, m); } const o = new THREE.Mesh(ORB, m); o.scale.setScalar(r); o.renderOrder = 8; return o; }

export function portalMat(color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, C: { value: new THREE.Color(color) }, open: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float uTime,open; uniform vec3 C; ${NOISE} void main(){ float r=length(p),a=atan(p.y,p.x); float s=fbm(vec2(a*1.6+r*3.-uTime*.8,r*4.-uTime*1.4)); float s2=fbm(vec2(a*1.6-6.283*1.6+r*3.-uTime*.8,r*4.-uTime*1.4)); s=mix(s,s2,smoothstep(2.4,3.1416,a)); float R=open; float e=smoothstep(R,R-.12,r+(s-.5)*.25); vec3 c=mix(C*.12,C*1.05,smoothstep(.35,.8,s))+vec3(.75)*smoothstep(.16,.0,abs(r-R*.9))*s*C; gl_FragColor=vec4(c,e); }` });
}

/** Un exemplaire caché de chaque effet : préparés au chargement, ils ne figent plus l'image à leur première apparition. */
export function samples(): THREE.Group {
  const g = new THREE.Group(); g.visible = false; const basic = (side: THREE.Side) => new THREE.MeshBasicMaterial({ transparent: true, side });
  for (const m of [teleMat(), slashMat(), ringMat(), ballMat(), scorchMat(), beamMat(), pillarMat(), trailMat(), orbMat(), impactMat(), portalMat(0xffffff), basic(THREE.FrontSide), basic(THREE.DoubleSide), new THREE.MeshStandardMaterial({ color: 0xffffff })]) g.add(new THREE.Mesh(FLAT, m));
  return g;
}
