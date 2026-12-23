import * as THREE from 'three';
import { TOUCH } from '../ui/touch.ts';
import type { Look } from '../data/looks.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { U } from './assets.ts';

/** Source de lumière logique : le moteur n'en allume que quelques-unes à la fois. */
export interface LightSource { pos: THREE.Vector3; color: THREE.Color; power: number; radius: number; flicker: number; seed: number; life?: number; max?: number; }

export interface Grade { exposure: number; tint: number; shadow: number; sat: number; vignette: number; bloom: number; }

export type Quality = 'bas' | 'moyen' | 'haut';
const Q = {
  bas: { lights: 4, shadow: 1024, msaa: 0, scale: 0.75, bloom: 4 },
  moyen: { lights: 6, shadow: 1024, msaa: 2, scale: 0.9, bloom: 5 },
  haut: { lights: 8, shadow: 2048, msaa: 4, scale: 1, bloom: 5 },
};

const FSQ_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.5, 90);
  sun = new THREE.DirectionalLight(0xffffff, 1);
  hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  heroLight = new THREE.PointLight(0xffd9a8, 15, 17, 1.4);
  sources: LightSource[] = [];
  quality: Quality = 'moyen';
  /** Réduction automatique de la résolution quand le PC peine. */
  auto = 1; autoOn = true; fps = 60;
  shake = 0; shakeOn = true;
  hurt = 0; slow = 0; fade = 0; letterbox = 0;

  private pool: { light: THREE.PointLight; src: LightSource | null; k: number }[] = [];
  private rt!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qScene = new THREE.Scene();
  private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private final: THREE.ShaderMaterial;
  private acc = 0; private frames = 0;
  private flashBase: LightSource[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
    this.scene.environmentIntensity = 0.12;
    pm.dispose();

    this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 50;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.heroLight);

    const mk = (fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) =>
      new THREE.ShaderMaterial({ vertexShader: FSQ_V, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
    this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      void main(){ vec3 a=texture2D(t,vUv+px*vec2(-1,-1)).rgb,b=texture2D(t,vUv+px*vec2(1,-1)).rgb,c=texture2D(t,vUv+px*vec2(-1,1)).rgb,d=texture2D(t,vUv+px*vec2(1,1)).rgb,e=texture2D(t,vUv).rgb;
      if(first>.5){ a=min(a,vec3(12.));b=min(b,vec3(12.));c=min(c,vec3(12.));d=min(d,vec3(12.));e=min(e,vec3(12.)); }
      vec3 s=(a+b+c+d)*.2+e*.2; if(first>.5){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(.55,1.5,l); } gl_FragColor=vec4(s,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 1 } });
    this.up = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 s=vec3(0.); s+=texture2D(t,vUv+px*vec2(-1,0)).rgb+texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv+px*vec2(0,-1)).rgb;
      s=s*2.+texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb; gl_FragColor=vec4(s/12.,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() } }, THREE.AdditiveBlending);
    this.final = mk(`varying vec2 vUv; uniform sampler2D t,b; uniform float time,exposure,sat,vig,bloom,hurt,slow,fade,bars,lsat,lct; uniform vec3 tint,shadow,llo,lhi;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 q=vUv-.5; float r=dot(q,q);
        vec2 ca=q*r*(.004+hurt*.03+slow*.012);
        vec3 c=vec3(texture2D(t,vUv-ca).r,texture2D(t,vUv).g,texture2D(t,vUv+ca).b);
        c+=texture2D(b,vUv).rgb*bloom; c*=exposure;
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,sat*(1.-slow*.45)); c*=mix(shadow,tint,smoothstep(0.,.55,l));
        c=aces(c); c=pow(c,vec3(1./2.2));
        c=mix(c,c*c*(3.-2.*c),.32);
        float m=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(m),c,lsat); c*=mix(llo,lhi,smoothstep(.04,.6,m)); c=clamp(c,0.,1.); c=lct>=0.?mix(c,c*c*(3.-2.*c),lct):c*(1.+lct*.35)-lct*.16;
        float v=smoothstep(.95,.2,r*vig*2.); c*=mix(.28,1.,v);
        c=mix(c,vec3(.55,.03,.02)*(.4+l),hurt*smoothstep(.06,.5,r));
        c+=(h(vUv*913.+fract(time))-.5)*.028;
        c*=1.-fade; if(abs(q.y)>.5-bars*.11) c=vec3(0.);
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, time: U.uTime, exposure: { value: 1 }, sat: { value: 1 }, vig: { value: 1 }, bloom: { value: 0.12 }, hurt: { value: 0 }, slow: { value: 0 }, fade: { value: 0 }, bars: { value: 0 }, lsat: { value: 1 }, lct: { value: 0 }, llo: { value: new THREE.Vector3(1, 1, 1) }, lhi: { value: new THREE.Vector3(1, 1, 1) }, tint: { value: new THREE.Color() }, shadow: { value: new THREE.Color() } });
    this.qScene.add(this.quad); this.quad.frustumCulled = false;
    this.setQuality('moyen');
    addEventListener('resize', () => this.resize());
  }

  setQuality(q: Quality): void {
    this.quality = q; const s = Q[q];
    while (this.pool.length > s.lights) this.scene.remove(this.pool.pop()!.light);
    while (this.pool.length < s.lights) { const light = new THREE.PointLight(0xffffff, 0, 11, 1.8); this.scene.add(light); this.pool.push({ light, src: null, k: 0 }); }
    this.sun.shadow.mapSize.set(s.shadow, s.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.auto = 1; this.resize();
  }

  setGrade(g: Grade): void {
    const u = this.final.uniforms;
    u.exposure.value = g.exposure; u.sat.value = g.sat; u.vig.value = g.vignette; u.bloom.value = g.bloom;
    u.tint.value.set(g.tint); u.shadow.value.set(g.shadow);
  }

  /** Étalonnage choisi par le joueur, appliqué après celui de l'étage. */
  setLook(l: Look): void { const u = this.final.uniforms; u.lsat.value = l.sat; u.lct.value = l.ct; u.llo.value.set(...l.lo); u.lhi.value.set(...l.hi); }

  resize(): void {
    const w = innerWidth, h = innerHeight, s = Q[this.quality];
    const pr = TOUCH ? Math.min(2, devicePixelRatio || 1) : 1; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // Plafond 1080p : au-delà, le gain visuel ne vaut pas le coût
    const k = Math.min(1, 1080 / h) * s.scale * this.auto * pr;
    const rw = Math.max(320, Math.round(w * k)), rh = Math.max(180, Math.round(h * k));
    this.rt?.dispose(); this.mips.forEach(m => m.dispose()); this.mips = [];
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: s.msaa, depthBuffer: true });
    let mw = rw >> 1, mh = rh >> 1;
    for (let i = 0; i < s.bloom; i++) { this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, mw), Math.max(2, mh), { type: THREE.HalfFloatType, depthBuffer: false })); mw >>= 1; mh >>= 1; }
  }

  addLight(pos: THREE.Vector3, color: number, power: number, radius: number, flicker = 0.15): LightSource {
    const s = { pos: pos.clone(), color: new THREE.Color(color), power, radius, flicker, seed: Math.random() * 100 };
    this.sources.push(s); return s;
  }
  removeLight(s: LightSource): void { const i = this.sources.indexOf(s); if (i >= 0) this.sources.splice(i, 1); }
  /** Éclat bref : impact, explosion, sort. */
  flash(pos: THREE.Vector3, color: number, power: number, radius: number, life: number): void {
    const s: LightSource = { pos: pos.clone(), color: new THREE.Color(color), power, radius, flicker: 0, seed: 0, life, max: life };
    this.flashBase.push(s); this.sources.push(s);
  }

  /** Attribue les lampes réelles aux sources les plus utiles, avec un fondu pour éviter les sauts. */
  updateLights(focus: THREE.Vector3, dt: number): void {
    for (let i = this.flashBase.length - 1; i >= 0; i--) { const s = this.flashBase[i]; s.life! -= dt; if (s.life! <= 0) { this.flashBase.splice(i, 1); this.removeLight(s); } }
    const score = (s: LightSource) => s.pos.distanceTo(focus) - (s.life ? 14 : 0) - s.radius * 0.3;
    const want = this.sources.filter(s => s.pos.distanceTo(focus) < 26).sort((a, b) => score(a) - score(b)).slice(0, this.pool.length);
    const set = new Set(want);
    for (const p of this.pool) if (p.src && !set.has(p.src)) { p.k -= dt * (p.src.life !== undefined ? 30 : 3.5); if (p.k <= 0) p.src = null; }
    const held = new Set(this.pool.map(p => p.src));
    for (const s of want) if (!held.has(s)) {
      let f = this.pool.find(p => !p.src);
      if (!f && s.life) f = this.pool.find(p => p.src && p.src.life === undefined);
      if (f) { f.src = s; f.k = s.life ? 1 : 0; }
    }
    const t = U.uTime.value;
    for (const p of this.pool) {
      if (!p.src) { p.light.intensity = 0; continue; }
      const s = p.src; if (set.has(s)) p.k = Math.min(1, p.k + dt * 3.5);
      const fl = 1 + s.flicker * (Math.sin(t * 9 + s.seed) * 0.5 + Math.sin(t * 23.7 + s.seed * 3) * 0.3 + Math.sin(t * 4.1 + s.seed * 7) * 0.4);
      p.light.position.copy(s.pos); p.light.color.copy(s.color); p.light.distance = s.radius;
      p.light.intensity = s.power * p.k * fl * (s.max ? Math.pow(Math.max(0, s.life! / s.max), 1.5) : 1);
    }
  }

  render(dt: number, realDt: number): void {
    const u = this.final.uniforms;
    u.hurt.value = this.hurt; u.slow.value = this.slow; u.fade.value = this.fade; u.bars.value = this.letterbox;
    const r = this.renderer; r.info.reset();
    if (this.shakeOn && this.shake > 0.001) {
      const a = this.shake * this.shake; const t = performance.now() * 0.045;
      this.camera.position.x += Math.sin(t * 1.7) * a * 0.55; this.camera.position.y += Math.sin(t * 2.3 + 1) * a * 0.45; this.camera.rotation.z += Math.sin(t * 1.9 + 2) * a * 0.02;
    }
    this.shake = Math.max(0, this.shake - realDt * 1.9);
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(); r.render(this.scene, this.camera);
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.qScene, this.qCam); };
    const ac = r.autoClear; r.autoClear = false;
    let src = this.rt;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(0.75 / src.width, 0.75 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.uniforms.t.value = m.texture; this.up.uniforms.px.value.set(1 / m.width, 1 / m.height); pass(this.up, this.mips[i - 1]); }
    u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; pass(this.final, null);
    r.autoClear = ac;

    this.acc += realDt; this.frames++;
    if (this.acc > 1.5) {
      this.fps = this.frames / this.acc; this.acc = 0; this.frames = 0;
      if (this.autoOn && !document.hidden) {
        if (this.fps < 44 && this.auto > 0.55) { this.auto = Math.max(0.55, this.auto - 0.1); this.resize(); }
        else if (this.fps > 58.5 && this.auto < 0.95) { this.auto += 0.04; this.resize(); }
      }
    }
  }
}
