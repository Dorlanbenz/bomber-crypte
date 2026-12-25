import * as THREE from 'three';
import { TOUCH } from '../ui/touch.ts';
import type { Look } from '../data/looks.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EYE, U } from './assets.ts';

/** Source de lumière logique : le moteur n'en allume que quelques-unes à la fois. */
export interface LightSource { pos: THREE.Vector3; color: THREE.Color; power: number; radius: number; flicker: number; seed: number; life?: number; max?: number; }

export interface Grade { exposure: number; tint: number; shadow: number; sat: number; vignette: number; bloom: number; }

export type Quality = 'bas' | 'moyen' | 'haut';
interface Level { lights: number; shadow: number; msaa: number; scale: number; bloom: number; lines: number; every: number; }
const PC: Record<Quality, Level> = {
  bas: { lights: 4, shadow: 1024, msaa: 0, scale: 0.75, bloom: 4, lines: 1080, every: 1 },
  moyen: { lights: 6, shadow: 1024, msaa: 2, scale: 0.9, bloom: 5, lines: 1080, every: 1 },
  haut: { lights: 8, shadow: 2048, msaa: 4, scale: 1, bloom: 5, lines: 1080, every: 1 },
};
/** Téléphone : le coût suit le nombre de pixels, fixé ici en lignes et non selon la densité de l'écran. `every` : ombres refaites une image sur n. */
const TEL: Record<Quality, Level> = {
  bas: { lights: 1, shadow: 512, msaa: 0, scale: 1, bloom: 3, lines: 400, every: 3 },
  moyen: { lights: 2, shadow: 1024, msaa: 0, scale: 1, bloom: 3, lines: 500, every: 2 },
  haut: { lights: 4, shadow: 1024, msaa: 2, scale: 1, bloom: 4, lines: 680, every: 1 },
};
const Q = TOUCH ? TEL : PC;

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
  private attente = 6; private essai = false;
  auto = 1; autoOn = true; fps = 60;
  shake = 0; shakeOn = true;
  hurt = 0; slow = 0; fade = 0; letterbox = 0;

  private pool: { light: THREE.PointLight; src: LightSource | null; k: number }[] = [];
  private rt!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qScene = new THREE.Scene();
  private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  anime = { lines: { value: 0 }, ink: { value: 0 } };
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private final: THREE.ShaderMaterial;
  private acc = 0; private frames = 0; private n = 0; private slowed = false; private top = 1; private calm = 0;
  /** Appelés juste avant le dessin, caméra en place : tri de ce qui est à l'écran. */
  readonly before = new Set<(cam: THREE.PerspectiveCamera) => void>();
  private flashBase: LightSource[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // le contrôle oblige à attendre la puce graphique
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    if (!TOUCH) { // Reflets d'ambiance : trop chers par pixel sur téléphone pour ce qu'ils apportent
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.salle = this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
      this.scene.environmentIntensity = 0.12;
      pm.dispose();
    } else this.renderer.shadowMap.autoUpdate = false;
    // Un ennemi caché garde ses os au repos : inutile de recalculer ses matrices
    this.scene.updateMatrixWorld = force => { for (const c of this.scene.children) if (c.visible) c.updateMatrixWorld(force); };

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
    this.final = mk(`varying vec2 vUv; uniform sampler2D t,b; uniform float time,exposure,sat,vig,bloom,hurt,slow,fade,bars,lsat,lct,lines,ink; uniform vec3 tint,shadow,llo,lhi;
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
        if(lines>.01){ vec2 e=q*vec2(1.5,1.); float d=length(e),an=atan(e.y,e.x)*26.,st=floor(time*24.); float n=h(vec2(floor(an),st)),k=abs(fract(an)-.5)*2.; float s=step(.62,n)*smoothstep(1.,.2,k/(.25+d))*smoothstep(.42+n*.22,.95,d+lines*.16); c=mix(c,vec3(1.,.97,.9),clamp(s*lines,0.,1.)*.75); }
        if(ink>.5){ float g=smoothstep(.2,.3,l*exposure+.12*(h(vUv*40.)-.5)); c=mix(vec3(.03,.02,.05),vec3(1.,.95,.86),1.-g); c=mix(c,vec3(.92,.16,.06),step(.62,l*exposure)); }
        c*=1.-fade; if(abs(q.y)>.5-bars*.11) c=vec3(0.);
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, time: U.uTime, exposure: { value: 1 }, sat: { value: 1 }, vig: { value: 1 }, bloom: { value: 0.12 }, hurt: { value: 0 }, slow: { value: 0 }, fade: { value: 0 }, bars: { value: 0 }, lsat: { value: 1 }, lct: { value: 0 }, lines: this.anime.lines, ink: this.anime.ink, llo: { value: new THREE.Vector3(1, 1, 1) }, lhi: { value: new THREE.Vector3(1, 1, 1) }, tint: { value: new THREE.Color() }, shadow: { value: new THREE.Color() } });
    this.qScene.add(this.quad); this.quad.frustumCulled = false;
    this.setQuality('moyen');
    addEventListener('resize', () => this.resize());
  }

  setQuality(q: Quality): void {
    this.quality = q; const s = Q[q];
    while (this.pool.length > s.lights) this.scene.remove(this.pool.pop()!.light);
    while (this.pool.length < s.lights) { const light = new THREE.PointLight(0xffffff, 0, 11, 1.8); this.scene.add(light); this.pool.push({ light, src: null, k: 0 }); }
    this.sun.shadow.mapSize.set(s.shadow, s.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.auto = this.top = 1; this.attente = 6; this.essai = false; this.resize();
  }

  private salle: THREE.Texture | null = null; private airs = new Map<THREE.Texture, THREE.Texture>();
  /** Lumière d'ambiance tirée d'un ciel photographié (PC), ou la pièce neutre d'origine. */
  setAir(t: THREE.Texture | null, tourne = 0): void {
    if (!this.salle) return; if (!t) { this.scene.environment = this.salle; this.scene.environmentRotation.set(0, 0, 0); return; }
    let e = this.airs.get(t); if (!e) { const pm = new THREE.PMREMGenerator(this.renderer); e = pm.fromEquirectangular(t).texture; pm.dispose(); this.airs.set(t, e); } this.scene.environment = e; this.scene.environmentRotation.set(0, tourne, 0);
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
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // Plafond en lignes : au-delà, le gain visuel ne vaut pas le coût
    const k = Math.min(TOUCH ? devicePixelRatio || 1 : 1, s.lines / Math.min(w, h)) * s.scale * this.auto;
    const rw = Math.max(320, Math.round(w * k)), rh = Math.max(180, Math.round(h * k));
    // Sur téléphone, la toile a la taille de l'image calculée : le navigateur l'agrandit sans frais
    this.renderer.setSize(TOUCH ? rw : w, TOUCH ? rh : h, false);
    this.rt?.dispose(); this.mips.forEach(m => m.dispose()); this.mips = [];
    // 32 bits par pixel au lieu de 64 sur téléphone : moitié moins de mémoire à déplacer
    const fmt = TOUCH && this.renderer.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { ...fmt, samples: s.msaa, depthBuffer: true });
    let mw = rw >> (TOUCH ? 2 : 1), mh = rh >> (TOUCH ? 2 : 1);
    for (let i = 0; i < s.bloom; i++) { this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, mw), Math.max(2, mh), { ...fmt, depthBuffer: false })); mw >>= 1; mh >>= 1; }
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

  private shapes = new Set<THREE.BufferGeometry>();
  /** Retient les formes de l'étage : `warm` libère celles que le suivant n'utilise plus (une forme partagée est simplement renvoyée au besoin). */
  note(): void { this.scene.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) this.shapes.add(g); }); }
  /** Prépare tous les programmes de la puce graphique avant de jouer : sinon chaque nouveauté fige l'image. */
  async warm(): Promise<void> {
    const old = new Set(this.shapes); this.shapes.clear(); this.note(); for (const g of old) if (!this.shapes.has(g)) g.dispose();
    this.renderer.setRenderTarget(this.rt); const p = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null);
    await Promise.race([p, new Promise(r => setTimeout(r, 8000))]); this.pin();
    // Un premier dessin de tout l'étage, caché par l'écran de chargement : textures et formes sont envoyées maintenant et non en plein combat
    const back: [THREE.Object3D, boolean, boolean][] = [];
    this.scene.traverse(o => { if (!(o as THREE.Light).isLight && (!o.visible || o.frustumCulled)) { back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } });
    // Un seul exemplaire de chaque herbe, arbre ou caillou répété : tout est envoyé sans dessiner des millions de triangles
    const lots: [THREE.InstancedMesh, number][] = []; this.scene.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count > 1) { lots.push([m, m.count]); m.count = 1; } });
    this.renderer.shadowMap.needsUpdate = true; this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.camera); this.renderer.setRenderTarget(null); for (const [m, n] of lots) m.count = n;
    for (const [o, v, f] of back) { o.visible = v; o.frustumCulled = f; }
  }
  private pinned = new WeakSet<object>(); private known = 0; private kept = new Set<string>();
  /** Three oublie un programme dès que son dernier effet disparaît, puis le recompile au suivant : on garde un modèle vivant de chacun. */
  private pin(): void {
    const l = this.renderer.info.programs ?? []; if (l.length === this.known) return;
    for (const p of l) if (!this.pinned.has(p) && (p as unknown as { type: string }).type !== 'ShaderMaterial') { this.pinned.add(p); p.usedTimes++; }
    this.scene.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial; if (!m?.isShaderMaterial || (o as THREE.InstancedMesh).isInstancedMesh) return;
      const k = [m.vertexShader, m.fragmentShader, m.side, m.transparent].join('|'); if (this.kept.has(k)) return; this.kept.add(k);
      const { vertexShader, fragmentShader, side, transparent, blending } = m; // sans les textures ni les réglages : seul le programme compte
      this.renderer.setRenderTarget(this.rt); this.renderer.compile(new THREE.Mesh((o as THREE.Mesh).geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, side, transparent, blending })), this.camera, this.scene);
    });
    this.known = l.length;
  }

  /** Ajuste la résolution à la cadence mesurée. Avant le dessin : changer la taille efface la toile. */
  private adapt(realDt: number): void {
    if (realDt >= 0.1 && !this.slowed) { this.slowed = true; return; } // à-coup isolé
    this.slowed = realDt >= 0.1; this.acc += realDt; this.frames++;
    if (this.acc < (TOUCH ? 1 : 1.5)) return;
    this.fps = this.frames / this.acc; this.acc = 0; this.frames = 0;
    if (!this.autoOn || document.hidden) return;
    const a = this.auto;
    if (TOUCH) {
      if (this.fps < 52) { this.calm = 0; if (this.essai) { this.essai = false; this.attente = Math.min(60, this.attente * 2); } if (a > 0.6) this.top = Math.min(this.top, a - 0.04); this.auto = Math.max(0.6, a * (this.fps < 32 ? 0.75 : 0.88)); }
      else if (this.fps > 57.5) {
        // Plafond retenu après un ralentissement, retenté après 6 s de jeu fluide, puis 12, 24... si l'essai échoue : chaque changement de taille coûte un à-coup
        if (a < this.top) this.auto = Math.min(this.top, a + 0.06); else if (a < 1 && ++this.calm >= this.attente) { this.calm = 0; this.essai = true; this.top = Math.min(1, a + 0.08); }
      }
    } else if (this.fps < 52) { this.calm = 0; if (a > 0.62) { this.top = Math.min(this.top, a - 0.03); this.auto = Math.max(0.62, a - (this.fps < 38 ? 0.16 : 0.08)); } }
    else if (this.fps > 58) { if (a < this.top) this.auto = Math.min(this.top, a + 0.04); else if (a < 1 && ++this.calm >= 6) { this.calm = 0; this.top = Math.min(1, a + 0.06); } }
    if (this.auto !== a) this.resize();
  }

  render(dt: number, realDt: number): void {
    this.adapt(realDt);
    const u = this.final.uniforms;
    u.hurt.value = this.hurt; u.slow.value = this.slow; u.fade.value = this.fade; u.bars.value = this.letterbox;
    const r = this.renderer; r.info.reset();
    if (this.shakeOn && this.shake > 0.001) {
      const a = this.shake * this.shake; const t = performance.now() * 0.045;
      this.camera.position.x += Math.sin(t * 1.7) * a * 0.55; this.camera.position.y += Math.sin(t * 2.3 + 1) * a * 0.45; this.camera.rotation.z += Math.sin(t * 1.9 + 2) * a * 0.02;
    }
    this.shake = Math.max(0, this.shake - realDt * 1.9);
    this.camera.updateMatrixWorld(); EYE.copy(this.camera.position); for (const f of this.before) f(this.camera);
    const ev = Q[this.quality].every; if (TOUCH) r.shadowMap.needsUpdate = this.n++ % (this.auto <= 0.6 ? ev + 1 : ev) === 0;
    this.pin(); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(); r.render(this.scene, this.camera);
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.qScene, this.qCam); };
    const ac = r.autoClear; r.autoClear = false;
    let src = this.rt;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(0.75 / src.width, 0.75 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.uniforms.t.value = m.texture; this.up.uniforms.px.value.set(1 / m.width, 1 / m.height); pass(this.up, this.mips[i - 1]); }
    u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; pass(this.final, null);
    r.autoClear = ac;
  }
}
