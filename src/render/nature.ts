/** Décor réaliste de la version PC : vraies matières (sol, bois, pierre, enduit, tuiles), arbres, herbe, rochers et ciels photographiés. Le téléphone garde les formes peintes. */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { Rng } from '../core/rng.ts';
import type { LevelDef } from '../data/levels.ts';
import { prep, tex } from './assets.ts';
import type { OutDef, Paint } from './outdoor.ts';
import { pcFree, pcLoad, sortes } from './pc.ts';
import { REEL } from './reel.ts';
import { patient } from './net.ts';

const D = '../pc/tex/';
/** Matières d'un objet peint : lisse, bois, pierre, enduit, tuiles. La taille du motif est en mètres. */
const MAT: [string, number, number, number][] = [['', 4, 1, 0], ['weathered_planks', 1.7, 0.55, 1], ['castle_wall_slates', 2.6, 0.5, 1.2], ['medieval_wall_01', 3.4, 0.62, 1], ['roof_tiles_14', 2.4, 0.45, 1.3]];
interface Climat { herbe: string; chemin: string; ciel: string; env: number; soleil: number; k: number }
const CLIMATS: Record<string, Climat> = {
  jour: { herbe: 'forrest_ground_01', chemin: 'rocky_trail', ciel: 'kloofendal_48d_partly_cloudy_puresky', env: 0.5, soleil: 1.1, k: 0.55 }, soir: { herbe: 'forrest_ground_01', chemin: 'rocky_trail', ciel: 'belfast_sunset_puresky', env: 0.55, soleil: 1.15, k: 0.7 },
  nuit: { herbe: 'forrest_ground_01', chemin: 'forest_ground_04', ciel: 'satara_night_no_lamps', env: 1, soleil: 1.15, k: 0 }, cendre: { herbe: 'coast_sand_01', chemin: 'rocks_ground_02', ciel: 'overcast_soil_puresky', env: 0.4, soleil: 1.1, k: 0 } };
const climat = (o: OutDef): string => o.trees === 'cire' ? 'cendre' : (o.sky.stars ?? 0) > 0.6 ? 'nuit' : o.sky.stars ? 'soir' : 'jour';
const PLANTES = ['frene', 'buisson', 'arbuste', 'fougere', 'herbe', 'celandine', 'rochers', 'rochers2'];

const V = new THREE.Vector3(), W = new THREE.Vector3(), T = new THREE.Vector3(), H = { h: 0, s: 0, l: 0 }, K = new THREE.Color(), genre = new Map<number, number>();
/** Devine la matière d'après la couleur choisie : brun = bois, gris = pierre, le reste est lisse (tissu, cire, fruits). */
const devine = (c: number): number => { let g = genre.get(c); if (g === undefined) { K.setHex(c).getHSL(H, THREE.SRGBColorSpace); g = H.l < 0.1 ? 0 : H.s < 0.2 && H.l < 0.86 ? 2 : H.h > 0.03 && H.h < 0.125 && H.s < 0.62 && H.l < 0.47 ? 1 : 0; genre.set(c, g); } return g; };
type Put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], ms: THREE.Matrix4[], shadow: boolean, garde: boolean) => void;

/** Azimut du soleil et clarté moyenne du haut d'un ciel photographié. */
const vus = new Map<THREE.DataTexture, { az: number; moy: number }>();
function soleil(t: THREE.DataTexture): { az: number; moy: number } {
  let r = vus.get(t); if (r) return r; const { width: w, height: h } = t.image as { width: number; height: number }, d = t.image.data as unknown as Uint16Array, half = d instanceof Uint16Array, v = (i: number): number => half ? THREE.DataUtils.fromHalfFloat(d[i]) : d[i]; let best = -1, bx = 0, sum = 0, n = 0;
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const i = (y * w + x) * 4, l = v(i) * 0.3 + v(i + 1) * 0.59 + v(i + 2) * 0.11; if (l > best) { best = l; bx = x; } if (t.flipY ? y < h * 0.45 : y > h * 0.55) { sum += Math.min(l, 2); n++; } }
  const a = ((bx + 0.5) / w - 0.5) * 2 * Math.PI; r = { az: Math.atan2(Math.cos(a), Math.sin(a)), moy: sum / Math.max(1, n) }; vus.set(t, r); return r;
}
const hdr = new Map<string, THREE.DataTexture>();
export const NAT = {
  on: false, p: 0, tour: 0, gain: 1, nr: null as number[][] | null, mats: [] as THREE.Material[], ciel: null as THREE.DataTexture | null, c: null as Climat | null, t: {} as Record<string, THREE.Texture>,
  textures(def: LevelDef): string[] { return REEL ? [...MAT.slice(1).map(m => D + m[0]), ...(def.out ? [CLIMATS[climat(def.out)].herbe, CLIMATS[climat(def.out)].chemin].map(n => D + n) : [])] : []; },
  /** À attendre avant d'habiller une carte. */
  async load(def: LevelDef, own: (o: { dispose(): void }) => void): Promise<void> {
    this.on = false; this.c = null; this.ciel = null; if (!REEL) return; if (!def.out) pcFree(new Set());
    const c = def.out ? CLIMATS[climat(def.out)] : null, ids = this.textures(def), jobs: Promise<unknown>[] = ids.flatMap(n => ['_d', '_n', '_r'].map(async s => { this.t[n.slice(D.length) + s] = await tex(n + s, s === '_d'); }));
    if (c) { jobs.push(pcLoad(def.tag === 'Dehors' ? [...PLANTES, 'falaise', 'falaise2'] : PLANTES)); if (!hdr.has(c.ciel)) jobs.push(patient(() => new HDRLoader().loadAsync(`./a/pc/ciel/${c.ciel}.hdr`)).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; hdr.set(c.ciel, t); })); }
    try { await Promise.all(jobs); } catch { return; }
    this.on = true; this.c = c; this.ciel = c ? hdr.get(c.ciel) ?? null : null; { const s = this.ciel && soleil(this.ciel); if (s && def.out) { const a = def.out.sky.dir?.[0] ?? 3.6; this.tour = a - s.az; this.gain = 1 / s.moy; } } this.mats = MAT.map(([n, , k, r], i) => i ? this.matiere(n, k, r) : prep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { cut: !!def.out })); this.mats.forEach(own);
  },
  /** Texture photographiée teintée par la couleur du décor : le motif vient de la photo, la nuance du jeu. */
  matiere(n: string, k: number, relief: number): THREE.Material {
    const t = this.t, m = prep(new THREE.MeshStandardMaterial({ map: t[n + '_d'], normalMap: t[n + '_n'], roughnessMap: t[n + '_r'], aoMap: t[n + '_r'], vertexColors: true, roughness: 1, side: THREE.DoubleSide, normalScale: new THREE.Vector2(relief, relief) }), { cut: true });
    return greffe(m, 'mat' + k, s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{ vec3 tx=texture2D(map,vMapUv).rgb, mo=textureLod(map,vMapUv,12.).rgb; diffuseColor.rgb*=tx/max(mo,.02); }`).replace('#include <color_fragment>', `{ vec3 vc=vColor.rgb; float l=dot(vc,vec3(.3,.59,.11)); vc=mix(vec3(l),vc,.8); diffuseColor.rgb=mix(diffuseColor.rgb*vc, texture2D(map,vMapUv).rgb*(.45+l), ${k.toFixed(2)}); }`); });
  },
  sol(): THREE.Material {
    const t = this.t, c = this.c!, a = c.herbe, b = c.chemin; for (const n of [a, b]) for (const s of ['_d', '_n']) t[n + s].anisotropy = 8;
    const m = prep(new THREE.MeshStandardMaterial({ map: t[a + '_d'], normalMap: t[a + '_n'], vertexColors: true, roughness: 0.95, normalScale: new THREE.Vector2(1.2, 1.2) }));
    return greffe(m, 'sol', s => {
      Object.assign(s.uniforms, { map2: { value: t[b + '_d'] }, nor2: { value: t[b + '_n'] } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aP; varying float vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aP;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D map2, nor2; varying float vP; float mP=0.;')
        .replace('#include <map_fragment>', `vec2 u1=vWP.xz*.36, u2=mat2(.8,.6,-.6,.8)*vWP.xz*.117, u3=vWP.xz*.3; vec3 g1=texture2D(map,u1).rgb, g2=texture2D(map,u2).rgb, gm=textureLod(map,u1,12.).rgb, q1=texture2D(map2,u3).rgb, qm=textureLod(map2,u3,12.).rgb;
          float hq=dot(q1,vec3(.33))/max(dot(qm,vec3(.33)),.02), hg=dot(g1,vec3(.33))/max(dot(gm,vec3(.33)),.02); mP=smoothstep(.36,.62,vP+(hq-hg)*.16+(n3(vWP*1.7)-.5)*.3);
          vec3 herb=g1/max(gm,.02)*(.55+.45*g2/max(gm,.02)); vec3 vc=vColor.rgb; float vl=dot(vc,vec3(.3,.59,.11)); vc=mix(vec3(vl),vc,.82);
          diffuseColor.rgb=mix(mix(herb*vc*.5,g1*(.3+1.6*vl),.4), q1*(.5+.8*vl), mP);`)
        .replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz', 'mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(nor2,vNormalMapUv*.8333).xyz,mP)'));
    });
  },
  /** Un quadrilatère peint : motif à l'échelle réelle, fil du bois dans la longueur. */
  quad(P: Paint, v: THREE.Vector3[], n: THREE.Vector3, col: number, k: number[]): void {
    const g = P.k ?? devine(col), b = P.p.length / 3, r = 1 / MAT[g][1]; let o = 0;
    if (g === 1) { V.subVectors(v[1], v[0]); W.subVectors(v[3], v[0]); T.copy(V.lengthSq() > W.lengthSq() ? V : W).normalize(); W.crossVectors(T, n); V.copy(W); W.copy(T); o = Math.abs(Math.sin(v[0].x * 12.9 + v[0].y * 7.3 + v[0].z * 78.2) * 43.7) % 1; }
    else if (Math.abs(n.y) > 0.95) { V.set(1, 0, 0); W.set(0, 0, -1); } else { V.set(n.z, 0, -n.x).normalize(); W.crossVectors(n, V); }
    K.setHex(col); { const l = K.r * 0.3 + K.g * 0.59 + K.b * 0.11, z = g === 4 ? 0.55 : g ? 0.75 : 0.72, e = g ? 1 : 0.82; K.setRGB((l + (K.r - l) * z) * e, (l + (K.g - l) * z) * e, (l + (K.b - l) * z) * e); } v.forEach((q, j) => { P.p.push(q.x, q.y, q.z); const f = this.nr?.[j]; if (f) P.n.push(f[0], f[1], f[2]); else P.n.push(n.x, n.y, n.z); P.c.push(K.r * k[j], K.g * k[j], K.b * k[j]); P.t.push(q.dot(V) * r + o, q.dot(W) * r + o * 3.7); }); P.i.push(b, b + 1, b + 2, b, b + 2, b + 3); P.s.push(g);
  },
  range(P: Paint, g: THREE.BufferGeometry): void { const ix: number[] = []; for (let k = 0; k < MAT.length; k++) { const a = ix.length; for (let i = 0; i < P.s.length; i++) if (P.s[i] === k) for (let j = 0; j < 6; j++) ix.push(P.i[i * 6 + j]); if (ix.length > a) g.addGroup(a, ix.length - a, k); } g.setIndex(ix); },
  /** Une nappe d'herbe d'un mètre : des brins effilés qui se courbent, sombres au pied, clairs à la pointe. */
  nappe(r: Rng, low: number, high: number, brins = 95): THREE.BufferGeometry {
    const p: number[] = [], n: number[] = [], c: number[] = [], ix: number[] = [], a = mat(low, 0.5), b = mat(high, 0.62), sec = mat(0xb8a860, 0.6);
    for (let i = 0; i < brins; i++) { const x = r.range(-0.6, 0.6), z = r.range(-0.6, 0.6), t = r.range(0, 6.28), h = r.range(0.1, 0.3) * (r.chance(0.12) ? 1.5 : 1), l = r.range(0.008, 0.016), pl = r.range(0.15, 0.75) * h, dx = Math.sin(t), dz = Math.cos(t), q = r.range(0, 1); K.copy(a).lerp(b, 0.3 + q * 0.6); if (r.chance(0.1)) K.lerp(sec, 0.5); const o = p.length / 3;
      for (let s = 0; s < 4; s++) { const f = s / 3, w = l * (1 - f * f) , y = h * f * (1 - 0.18 * f), d = pl * f * f, e = 0.22 + 0.95 * f; for (const u of s < 3 ? [-1, 1] : [0]) { p.push(x + dx * d - dz * w * u, y, z + dz * d + dx * w * u); const N = V.set(dx * 0.35 - dz * u * 0.4, 1, dz * 0.35 + dx * u * 0.4).normalize(); n.push(N.x, N.y, N.z); c.push(K.r * e, K.g * e, K.b * e); } }
      ix.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4, o + 4, o + 5, o + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
  },
  brins(): THREE.Material { return greffe(prep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.6 }), { wind: 0.22 }), 'brins', s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.72,.85,.7),vec3(1.22,1.1,.85),n3(vWP*vec3(.35,0.,.35))*.7+n3(vWP*vec3(1.6,0.,1.6))*.3);'); }); },
  /** Sème une plante ou un rocher : une variante au hasard par place. */
  seme(n: string, ms: THREE.Matrix4[], r: Rng, put: Put, ombre: boolean, choix?: (i: number, v: THREE.Mesh[]) => boolean): void {
    const vs = sortes(n).filter((v, i) => !choix || choix(i, v)); if (!vs.length || !ms.length) return; const lots = vs.map(() => [] as THREE.Matrix4[]); for (const m of ms) lots[r.int(0, vs.length - 1)].push(m);
    vs.forEach((v, i) => v.forEach(m => put(m.geometry, m.material as THREE.Material, lots[i], ombre, true)));
  },
};
/** Couleur du jeu ramenée à une teinte naturelle : plus sombre, moins vive. */
const mat = (c: number, k: number): THREE.Color => { const C = new THREE.Color(c), l = C.r * 0.3 + C.g * 0.59 + C.b * 0.11; return C.setRGB((l + (C.r - l) * 0.78) * k, (l + (C.g - l) * 0.78) * k, (l + (C.b - l) * 0.78) * k); };
/** Ajoute une retouche par-dessus la greffe commune de `prep`. */
function greffe<M extends THREE.Material>(m: M, cle: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void): M {
  const a = m.onBeforeCompile.bind(m), k = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { f(s); a(s, r); }; m.customProgramCacheKey = () => k + '|' + cle; return m;
}
