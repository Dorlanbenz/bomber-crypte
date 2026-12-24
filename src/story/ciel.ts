/** L'heure qui tourne et le temps qu'il fait dans le pays : soleil, lune, étoiles, pluie, brume, orage et cendre. */
import * as THREE from 'three';
import { U } from '../render/assets.ts';
import type { Game } from '../game/game.ts';
import { TOUCH } from '../ui/touch.ts';

export type Temps = 'clair' | 'pluie' | 'brume' | 'orage' | 'cendre';
/** Une journée entière dure douze minutes. */
const JOUR = 720, C = (h: number): THREE.Color => new THREE.Color(h), S = (a: number, b: number, v: number): number => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Chances de chaque temps selon la région. */
const CIELS: Record<string, [Temps, number][]> = {
  gelee: [['clair', 6], ['pluie', 2], ['brume', 1]], champi: [['clair', 3], ['pluie', 3], ['brume', 3], ['orage', 1]], miel: [['clair', 7], ['pluie', 2], ['orage', 1]],
  os: [['clair', 3], ['brume', 5], ['pluie', 2], ['orage', 1]], fer: [['clair', 4], ['orage', 3], ['pluie', 3]], cendre: [['cendre', 5], ['clair', 3], ['orage', 2]],
};
const NUIT = { sun: C(0x7f9cf0), top: C(0x050a1c), mid: C(0x0e1834), low: C(0x1c2a4c), far: C(0x131c34), hemi: C(0x5870b8), sol: C(0x1c2030) }, SOIR = { sun: C(0xff8a48), low: C(0xff9a58), mid: C(0xb8688a), far: C(0x9a6058) }, GRIS = C(0x8a96a4), ROUX = C(0x8a6050), T = new THREE.Color();

export class Ciel {
  private g: Game; h: number; temps: Temps = 'clair'; /** Force du temps qu'il fait, de 0 à 1. */ force = 0; private next: Temps = 'clair'; private wait = 70; private flash = 0; private tonnerre = 0;
  private base: { sun: THREE.Color; si: number; hs: THREE.Color; hg: THREE.Color; hi: number; env: number; fog: THREE.Color; far: THREE.Color; fh: number; top: THREE.Color; mid: THREE.Color; low: THREE.Color; dfar: THREE.Color; stars: number; pk: number; dim: number; hero: number } | null = null;
  private pluie: THREE.LineSegments; private cendre: THREE.Points; private pu = { t: { value: 0 }, o: { value: new THREE.Vector3() }, a: { value: 0 } };
  constructor(g: Game, h: number) {
    this.g = g; this.h = h; const n = TOUCH ? 260 : 900, p = new Float32Array(n * 6), q = new Float32Array(n * 2), r = () => Math.random(); for (let i = 0; i < n; i++) { const x = r() * 30, y = r() * 14, z = r() * 30; p.set([x, y, z, x, y, z], i * 6); q[i * 2 + 1] = 1; }
    const wrap = 'uniform float t; uniform vec3 o; vec3 tour(vec3 p, vec3 v){ p+=v*t; p.xz=mod(p.xz-o.xz,30.)-15.+o.xz; p.y=mod(p.y,14.); return p; }', geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('q', new THREE.BufferAttribute(q, 1));
    this.pluie = new THREE.LineSegments(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.pu, vertexShader: `attribute float q; varying float k; ${wrap} void main(){ vec3 w=tour(position,vec3(-2.5,-19.,0.)); w+=q*vec3(.08,.62,0.); k=q; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'uniform float a; varying float k; void main(){ gl_FragColor=vec4(.72,.8,.92,a*(.12+.26*k)); }' }));
    const m = TOUCH ? 90 : 260, s = new Float32Array(m * 3); for (let i = 0; i < m; i++) s.set([r() * 30, r() * 14, r() * 30], i * 3); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(s, 3));
    this.cendre = new THREE.Points(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.pu, vertexShader: `varying float k; ${wrap} void main(){ vec3 w=tour(position,vec3(.7,-.75,.3)); w.x+=sin(t+position.y*3.)*.4; k=fract(position.x*7.3); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; gl_PointSize=(28.+30.*k)/max(1.,-v.z); }`, fragmentShader: 'uniform float a; varying float k; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(.5,.46,.44),vec3(1.8,.6,.2),step(.8,k)),a*.7*smoothstep(.5,.2,d)); }' }));
    for (const o of [this.pluie, this.cendre]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 6; g.eng.scene.add(o); }
  }
  /** De 0 en plein jour à 1 en pleine nuit. */
  get noir(): number { return 1 - S(-0.12, 0.22, this.haut); }
  get nuit(): boolean { return this.noir > 0.6; }
  private get haut(): number { return Math.sin((this.h - 6) / 12 * Math.PI); }
  /** Dormir ou veiller au coin du feu. */
  jusqua(h: number): void { this.h = h; this.wait = Math.min(this.wait, 40); }
  /** Changer le temps ; il s'installe doucement. */
  vire(t: Temps, d = 150): void { this.next = t; this.wait = d; }
  update(dt: number, sac: string): void {
    const g = this.g, E = g.eng, d = g.world.sky?.u; if (!d) return; this.h = (this.h + dt * 24 / JOUR) % 24;
    const B = this.base ??= { sun: E.sun.color.clone(), si: E.sun.intensity, hs: E.hemi.color.clone(), hg: E.hemi.groundColor.clone(), hi: E.hemi.intensity, env: E.scene.environmentIntensity, fog: U.uFogCol.value.clone(), far: U.uFar.value.clone(), fh: U.uFogH.value, top: d.top.value.clone(), mid: d.mid.value.clone(), low: d.low.value.clone(), dfar: d.far.value.clone(), stars: d.stars.value, pk: d.pk.value, dim: d.dim.value, hero: E.heroLight.intensity };
    if ((this.wait -= dt) <= 0) { const l = CIELS[sac] ?? CIELS.gelee; let r = Math.random() * l.reduce((n, q) => n + q[1], 0); this.next = l.find(q => (r -= q[1]) <= 0)?.[0] ?? 'clair'; this.wait = 110 + Math.random() * 130; }
    if (this.next !== this.temps) { this.force -= dt / 7; if (this.force <= 0) { this.force = 0; this.temps = this.next; } } else this.force = Math.min(1, this.force + dt / 9);
    const w = this.temps, f = w === 'clair' ? 0 : this.force, n = this.noir, e = this.haut, soir = Math.exp(-((e - 0.12) ** 2) / 0.035) * (1 - n * 0.6), mouille = w === 'pluie' || w === 'orage' ? f : 0, voile = w === 'brume' ? f : w === 'orage' ? f * 0.75 : f * 0.5, gris = w === 'cendre' ? ROUX : GRIS;
    // Le soleil tourne, puis la lune prend sa place : la lumière s'éteint le temps de l'échange, l'ombre ne saute pas
    const jour = e > 0, a = jour ? (this.h - 6) / 12 : ((this.h + 6) % 24) / 12, az = -2.35 + a * 2.7, el = 0.62 + Math.sin(a * Math.PI) * 0.5; (g.sunDir ??= new THREE.Vector3()).set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(23); const seuil = S(0, 0.16, Math.abs(e));
    this.flash = Math.max(0, this.flash - dt * 4.5); if (w === 'orage' && f > 0.6 && Math.random() < dt / 9) { this.flash = 1; this.tonnerre = 0.4 + Math.random() * 1.6; } if (this.tonnerre > 0 && (this.tonnerre -= dt) <= 0) g.sound('boom', 0.35, 0.4 + Math.random() * 0.15);
    E.sun.color.copy(B.sun).lerp(SOIR.sun, soir * 0.75).lerp(NUIT.sun, jour ? 0 : 1); E.sun.intensity = B.si * (jour ? 1 : 0.34) * seuil * (1 - voile * 0.6) + this.flash * 3; E.hemi.color.copy(B.hs).lerp(SOIR.low, soir * 0.3).lerp(NUIT.hemi, n * 0.85); E.hemi.groundColor.copy(B.hg).lerp(NUIT.sol, n * 0.8);
    E.hemi.intensity = B.hi * (1 - n * 0.42) * (1 - voile * 0.12) + this.flash * 5; E.scene.environmentIntensity = B.env * (1 - n * 0.68) * (1 - voile * 0.25); E.heroLight.intensity = B.hero * (1 + n * 0.7);
    const teinte = (o: THREE.Color, b: THREE.Color, s: THREE.Color, k: number, no: THREE.Color): void => { o.copy(b).lerp(s, soir * k); T.copy(gris).multiplyScalar(0.8); o.lerp(T, voile * 0.75).lerp(no, n * 0.93); if (this.flash) o.addScalar(this.flash * 0.35); };
    teinte(d.top.value, B.top, SOIR.mid, 0.35, NUIT.top); teinte(d.mid.value, B.mid, SOIR.mid, 0.6, NUIT.mid); teinte(d.low.value, B.low, SOIR.low, 0.75, NUIT.low); teinte(d.far.value, B.dfar, SOIR.far, 0.5, NUIT.far); teinte(U.uFar.value, B.far, SOIR.far, 0.5, NUIT.far); teinte(U.uFogCol.value, B.fog, SOIR.far, 0.4, NUIT.far);
    d.stars.value = Math.max(B.stars, n * (1 - voile)); d.pk.value = B.pk * (1 - n) * (1 - voile * 0.7); d.dim.value = B.dim * (1 - voile * 0.7) * (0.35 + 0.65 * Math.max(seuil, 1 - n)); U.uFogH.value = B.fh * (1 + (w === 'brume' ? f * 2.2 : voile * 0.5));
    this.pu.t.value += dt; this.pu.o.value.set(g.hero.x, 0, g.hero.z); this.pluie.visible = mouille > 0.02; this.cendre.visible = w === 'cendre' && f > 0.02; this.pu.a.value = f * (w === 'orage' ? 1.25 : 1);
  }
  dispose(): void { this.g.sunDir = null; for (const o of [this.pluie, this.cendre]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }
}
