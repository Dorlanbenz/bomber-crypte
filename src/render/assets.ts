import * as THREE from 'three';
import { patient } from './net.ts';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOUCH } from '../ui/touch.ts';

/** Uniformes partagés par tous les matériaux du jeu. */
export const U = {
  uTime: { value: 0 },
  uHero: { value: new THREE.Vector3() },
  uVis: { value: null as THREE.Texture | null },
  uVisSize: { value: new THREE.Vector2(1, 1) },
  uFogCol: { value: new THREE.Color(0x0a0c14) },
  uFogH: { value: 0.0 },
  uRim: { value: new THREE.Color(0x88aaff) },
  uCut: { value: 1 },
  uSight: { value: 26 },
  uOut: { value: 0 }, uFar: { value: new THREE.Color(0) },
};

/** Où est l'œil : posé par le moteur à chaque image. */
export const EYE = new THREE.Vector3();
export interface PrepOpts { cut?: boolean; char?: boolean; real?: boolean; dye?: boolean; sway?: boolean; glow?: number; wind?: number; }
export interface CharUniforms { uFlash: { value: number }; uDis: { value: number }; uTint: { value: THREE.Color }; uTintK: { value: number }; /** Teinture des habits : tour de teinte, saturation, clarté, et hâle de la peau. */ uDye?: { value: THREE.Vector4 }; /** Hauteur au-dessus de laquelle on ne teint plus (visage, cheveux). */ uDyeY?: { value: number }; }

/**
 * Greffe sur un matériau PBR standard : brouillard de guerre, brume, découpe
 * des murs qui cachent le héros, liseré de lumière et dissolution des morts.
 */
export function prep<M extends THREE.Material>(mat: M, o: PrepOpts = {}, own?: CharUniforms): M {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own ?? {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vOP; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${o.sway ? 'transformed.z += sin(uTime*1.3+position.x*1.5+position.y*1.2)*.05*clamp(3.6-position.y,0.,1.5);' : ''}${o.wind ? `{ vec3 wo=position;
        #ifdef USE_INSTANCING
          wo+=instanceMatrix[3].xyz;
        #endif
        float wv=sin(uTime*1.6+wo.x*.35+wo.z*.5)+.4*sin(uTime*3.7+wo.x*1.3+wo.z*.9); transformed.x+=wv*${o.wind.toFixed(3)}*max(position.y,0.); transformed.z+=wv*${(o.wind * 0.6).toFixed(3)}*max(position.y,0.); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix*wp_;
        #endif
        vWP = (modelMatrix*wp_).xyz; vOP = position;`);
    if (o.wind) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vOP;
        uniform vec3 uHero, uFogCol, uRim; uniform sampler2D uVis; uniform vec2 uVisSize; uniform float uTime, uCut, uFogH, uSight, uOut; uniform vec3 uFar;
        ${o.char ? 'uniform float uFlash, uDis, uTintK; uniform vec3 uTint;' : ''}
        ${o.dye ? 'uniform vec4 uDye; uniform float uDyeY;' : ''}
        float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
        float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
        float bayer(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;
          int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[i])+.5)/16.;}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${o.cut ? `{ vec3 cd=uHero+vec3(0.,1.,0.)-cameraPosition; float L=length(cd); cd/=L; vec3 pv=vWP-cameraPosition; float t=dot(pv,cd);
          float d=length(pv-cd*t);
          if(uCut>.5 && t<L-1.1 && vWP.y>.22){ float k=smoothstep(2.4,4.4,d); if(k<1. && k<bayer(gl_FragCoord.xy)) discard; } }` : ''}
        ${o.char ? (TOUCH || o.real ? 'float dn = 0.; if(uDis>0.){ dn=n3(vOP*9.); if(dn<uDis) discard; }' : 'float dn = n3(vOP*9.); if(uDis>0. && dn<uDis) discard;') : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${o.char && !o.real ? `{ float g=${TOUCH ? 'n3(vOP*11.)' : 'n3(vOP*7.)*.55+n3(vOP*23.)*.45'}; float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
          diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,.82)*(.55+.62*g); }` : ''}
        ${o.dye ? `{ vec3 c=sqrt(clamp(diffuseColor.rgb,0.,1.)); float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), S=(mx-mn)/max(mx,.001);
          float warm=step(c.b,c.g)*step(c.g,c.r), hu=(c.g-c.b)/max(mx-mn,.001);
          float skin=warm*smoothstep(.16,.3,hu)*smoothstep(.72,.58,hu)*smoothstep(.12,.2,S)*smoothstep(.62,.5,S)*smoothstep(.42,.56,mx);
          float cl=(1.-skin)*smoothstep(.1,.24,S)*smoothstep(uDyeY,uDyeY*.97,vOP.y);
          float a=uDye.x*6.2832, cs=cos(a), sn=sin(a); vec3 k=vec3(.57735), r=c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs); float l=dot(r,vec3(.3,.59,.11));
          r=mix(vec3(l),r,uDye.y)*uDye.z; c=mix(c,clamp(r,0.,1.),cl); c*=mix(vec3(1.),vec3(.74,.62,.54),skin*uDye.w); diffuseColor.rgb=c*c; }` : ''}`)
      .replace('#include <opaque_fragment>', `
        ${o.char ? `{ float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);
          outgoingLight += uRim*fr*${o.real ? '.3' : '.55'}*(.4+.6*clamp(normal.y,0.,1.));
          outgoingLight = mix(outgoingLight, uTint*(.35+fr*1.6), uTintK);
          outgoingLight += vec3(1.,.85,.7)*uFlash*(.35+fr*1.4);
          if(uDis>0.) outgoingLight += vec3(1.5,.7,.25)*smoothstep(uDis+.13,uDis,dn)*2.; }` : ''}
        { float vis = texture2D(uVis, vWP.xz/uVisSize).r; if(uOut>.5) vis=max(vis,.86);
          float hd = length(vWP.xz-uHero.xz);
          float dark = max(uOut,1.-smoothstep(uSight*.6,uSight*1.25,hd));
          float hf = clamp(1.-vWP.y/2.2,0.,1.); float w = ${TOUCH ? '.5+.22*sin(vWP.x*.9+uTime*.35+sin(vWP.z*.7))*sin(vWP.z*.8-uTime*.25+sin(vWP.x*.5))' : 'hf*uFogH<=0. && dark>=1. ? 0. : n3(vec3(vWP.xz*.32+uTime*.12,uTime*.1))*.75+n3(vec3(vWP.xz*.9-uTime*.1,uTime*.15))*.25'};
          outgoingLight = mix(outgoingLight, uFogCol*(.6+w), clamp(hf*w*uFogH + (1.-dark)*.35,0.,.9));
          outgoingLight *= vis*vis*(.18+.82*dark); if(uOut>.5) outgoingLight=mix(outgoingLight,uFar,smoothstep(30.,72.,length(vWP-cameraPosition))); }
        #include <opaque_fragment>`);
  };
  const key = JSON.stringify(o);
  mat.customProgramCacheKey = () => key;
  return mat;
}

const loader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

export const lib = {
  chars: new Map<string, THREE.Object3D>(),
  arms: new Map<string, THREE.Object3D>(),
  decor: new Map<string, THREE.Object3D>(),
  props: new Map<string, THREE.Object3D>(),
  clips: new Map<string, THREE.AnimationClip>(),
};

const CHARS = ['Knight', 'Mage', 'Rogue_Hooded', 'Barbarian', 'Skeleton_Minion', 'Skeleton_Warrior', 'Skeleton_Mage', 'Skeleton_Rogue'];
const ARMS = ['sword_1handed', 'sword_2handed_color', 'axe_1handed', 'axe_2handed', 'dagger', 'crossbow_1handed', 'crossbow_2handed', 'staff', 'wand', 'spellbook_open',
  'shield_square_color', 'shield_spikes_color', 'shield_round_color', 'shield_badge_color', 'smokebomb', 'arrow', 'Skeleton_Axe', 'Skeleton_Blade', 'Skeleton_Crossbow',
  'Skeleton_Shield_Large_A', 'Skeleton_Shield_Large_B', 'Skeleton_Shield_Small_A', 'Skeleton_Staff', 'Skeleton_Arrow'];
const DECOR = ['antique_ceramic_vase_01', 'book_encyclopedia_set_01', 'boulder_01', 'brass_candleholders', 'brass_goblets', 'brass_vase_02', 'gothic_coffee_table', 'gothic_statue',
  'large_castle_door', 'large_iron_gate', 'lion_head', 'marble_bust_01', 'ornate_medieval_mace', 'rock_07', 'root_cluster_01', 'stone_fire_pit', 'treasure_chest',
  'wine_barrel_01', 'wooden_bookshelf_worn', 'wooden_crate_01', 'wooden_lantern_01', 'kite_shield'];

const LOWER = /^(root|hips|upperleg|lowerleg|foot|toes)/;

function std(m: THREE.Material): THREE.MeshStandardMaterial {
  const s = m as THREE.MeshStandardMaterial;
  if (s.map) s.map.anisotropy = 4;
  return s;
}

/** Charge tout le jeu ; `onProgress` reçoit une valeur de 0 à 1. */
export async function loadAll(onProgress: (k: number) => void): Promise<void> {
  const jobs: [string, (g: GLTF) => void][] = [];
  jobs.push(['chars/anims', (g) => {
    for (const c of g.animations) {
      // On garde les rotations, et la position du bassin seulement : les proportions modifiées restent intactes
      const tracks = c.tracks.filter(t => /\.quaternion$/.test(t.name) || /^(hips|root)\.position$/.test(t.name));
      const low = tracks.filter(t => LOWER.test(t.name)), up = tracks.filter(t => !LOWER.test(t.name));
      lib.clips.set(c.name + '|l', new THREE.AnimationClip(c.name + '|l', c.duration, low));
      lib.clips.set(c.name + '|u', new THREE.AnimationClip(c.name + '|u', c.duration, up));
    }
  }]);
  for (const n of CHARS) jobs.push(['chars/' + n, g => { weld(g.scene); lib.chars.set(n, g.scene); }]);
  for (const n of ARMS) jobs.push(['arms/' + n, g => {
    g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; const s = std(m.material as THREE.Material); s.roughness = 0.42; s.metalness = 0.55; s.color.setScalar(1.05); prep(s); } });
    lib.arms.set(n, g.scene);
  }]);
  jobs.push(['props', g => {
    let shared: THREE.MeshStandardMaterial | null = null;
    for (const c of [...g.scene.children]) {
      c.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { if (!shared) { shared = prep(std(m.material as THREE.Material), { cut: true }); shared.roughness = 0.85; shared.metalness = 0.05; shared.color.setScalar(0.72); } m.material = shared; m.castShadow = m.receiveShadow = true; } });
      c.removeFromParent(); lib.props.set(c.name, c);
    }
  }]);
  for (const n of DECOR) jobs.push(['decor/' + n, g => {
    g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { prep(std(m.material as THREE.Material), { cut: true }); m.castShadow = m.receiveShadow = true; } });
    lib.decor.set(n, g.scene);
  }]);
  let done = 0;
  // Quatre chargements à la fois pour ménager la mémoire
  const queue = [...jobs];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) { j[1](await patient(() => loader.loadAsync(`./a/${j[0]}.glb`))); onProgress(++done / jobs.length); }
  }));
}

const texCache = new Map<string, THREE.Texture>();
export async function tex(id: string, srgb = false): Promise<THREE.Texture> {
  const hit = texCache.get(id); if (hit) return hit;
  const t = await patient(() => texLoader.loadAsync(`./a/tex/${id}.webp`));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(id, t); return t;
}

export function freeTex(keep: Set<string>): void {
  for (const [k, t] of texCache) if (!keep.has(k.replace(/_[dnr]$/, ''))) { t.dispose(); texCache.delete(k); }
}

/** Matériau de pierre (diffuse, relief, occlusion/rugosité/métal). */
export async function stone(id: string, tint: number, rough: number, normal: number, cut: boolean): Promise<THREE.MeshStandardMaterial> {
  const [d, n, r] = await Promise.all([tex(id + '_d', true), tex(id + '_n'), tex(id + '_r')]);
  return prep(new THREE.MeshStandardMaterial({
    map: d, normalMap: n, aoMap: r, roughnessMap: r, metalnessMap: r, metalness: 0, roughness: rough,
    color: tint, vertexColors: true, normalScale: new THREE.Vector2(normal, normal),
  }), { cut });
}

/** Copie d'un modèle de la bibliothèque (géométrie et matériaux partagés). */
export function clone(kind: 'arms' | 'decor' | 'props', name: string): THREE.Object3D {
  const o = lib[kind].get(name);
  if (!o) throw new Error(`Modèle absent : ${kind}/${name}`);
  return o.clone(true);
}

/** Regroupe N copies d'un modèle en InstancedMesh : un seul appel de dessin par matériau. */
export function instances(src: THREE.Object3D, mats: THREE.Matrix4[]): THREE.InstancedMesh[] {
  const out: THREE.InstancedMesh[] = [];
  src.updateMatrixWorld(true);
  src.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const im = new THREE.InstancedMesh(m.geometry, m.material, mats.length);
    const t = new THREE.Matrix4();
    mats.forEach((M, i) => im.setMatrixAt(i, t.multiplyMatrices(M, m.matrixWorld)));
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
    out.push(im);
  });
  return out;
}

/** Ne garde dans chaque lot que les copies proches de l'écran : un étage entier compte plus de 200 000 triangles. */
export class Culler {
  private lots: { im: THREE.InstancedMesh; all: Float32Array; n: number; s: Float32Array; far: number; blocs: { a: number; b: number; x: number; y: number; z: number; r: number }[] }[] = [];
  private pos = new THREE.Vector3(1e9, 0, 0); private rot = new THREE.Quaternion(); private asp = 0;
  private fr = new THREE.Frustum(); private pv = new THREE.Matrix4();
  add(im: THREE.InstancedMesh): void {
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
    const n = im.count, s = new Float32Array(n * 4), b = new THREE.Sphere(), m = new THREE.Matrix4();
    // Rangées par carrés de 24 m : la caméra écarte d'un coup tout un carré hors champ.
    const src = (im.instanceMatrix.array as Float32Array).slice(), rows: { i: number; k: number; v: [number, number, number, number] }[] = []; let x0 = 1e9, x1 = -1e9;
    for (let i = 0; i < n; i++) { im.getMatrixAt(i, m); b.copy(im.geometry.boundingSphere!).applyMatrix4(m); const { x, y, z } = b.center; rows.push({ i, k: Math.floor(x / 24) * 4096 + Math.floor(z / 24), v: [x, y, z, b.radius] }); if (x < x0) x0 = x; if (x > x1) x1 = x; }
    rows.sort((p, q) => p.k - q.k); const all = new Float32Array(n * 16), blocs: Culler['lots'][number]['blocs'] = [];
    rows.forEach((o, i) => { all.set(src.subarray(o.i * 16, o.i * 16 + 16), i * 16); s.set(o.v, i * 4); });
    for (let a = 0; a < n;) { let e = a, X = 0, Y = 0, Z = 0, r = 0; while (e < n && rows[e].k === rows[a].k) { X += rows[e].v[0]; Y += rows[e].v[1]; Z += rows[e].v[2]; e++; } X /= e - a; Y /= e - a; Z /= e - a; for (let i = a; i < e; i++) { const v = rows[i].v; r = Math.max(r, Math.hypot(v[0] - X, v[1] - Y, v[2] - Z) + v[3]); } blocs.push({ a, b: e, x: X, y: Y, z: Z, r }); a = e; }
    // Très grand lieu : au-delà de la brume, plus rien n'est dessiné, et l'herbe s'arrête avant les arbres.
    const wide = x1 - x0 > 180, far = !wide ? 1e9 : rows.reduce((t, o) => t + o.v[3], 0) / n < 1.1 ? 46 : 84;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.lots.push({ im, all, n, s, far, blocs });
  }
  /** Marge de 3 m : elle couvre les ombres portées et le chemin de la caméra entre deux tris. */
  run(cam: THREE.PerspectiveCamera): void {
    if (this.pos.distanceToSquared(cam.position) < 0.5 && Math.abs(this.rot.dot(cam.quaternion)) > 0.9997 && this.asp === cam.aspect) return;
    this.pos.copy(cam.position); this.rot.copy(cam.quaternion); this.asp = cam.aspect;
    const P = this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes;
    const C = cam.position; for (const { im, all, s, far, blocs } of this.lots) {
      const to = im.instanceMatrix.array as Float32Array; let k = 0;
      for (const B of blocs) { if (Math.hypot(B.x - C.x, B.z - C.z) - B.r > far) continue; let on = true; for (let j = 0; j < 6 && on; j++) { const p = P[j]; on = p.normal.x * B.x + p.normal.y * B.y + p.normal.z * B.z + p.constant >= -B.r - 3; } if (on) for (let i = B.a; i < B.b; i++) {
        const o = i * 4, x = s[o], y = s[o + 1], z = s[o + 2], r = -s[o + 3] - 3; let ok = true;
        for (let j = 0; j < 6 && ok; j++) { const p = P[j]; ok = p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant >= r; }
        if (ok) { to.set(all.subarray(i * 16, i * 16 + 16), k * 16); k++; }
      } }
      im.count = k; im.visible = k > 0;
      if (k) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, k * 16); im.instanceMatrix.needsUpdate = true; }
    }
  }
}

/** Un personnage arrive en 6 à 8 morceaux partageant le même squelette : on les soude, soit autant de dessins en moins, ombres comprises. */
function weld(root: THREE.Object3D): void {
  const by = new Map<string, THREE.SkinnedMesh[]>();
  root.updateMatrixWorld(true);
  root.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !/eye|glow/i.test(m.name)) { const k = [(m.material as THREE.Material).uuid, m.skeleton.bones[0].uuid, m.parent!.uuid, Object.keys(m.geometry.attributes).sort()].join(); by.set(k, [...by.get(k) ?? [], m]); } });
  for (const l of by.values()) {
    if (l.length < 2 || l.some(m => !m.bindMatrix.equals(l[0].bindMatrix) || !m.matrix.equals(l[0].matrix))) continue;
    const g = mergeGeometries(l.map(m => m.geometry)); if (!g) continue;
    l[0].geometry = g; for (const m of l.slice(1)) m.removeFromParent();
  }
}

/** Sphère large autour d'un corps animé : hors de l'écran, il n'est plus dessiné. */
export function borne(ms: THREE.SkinnedMesh[]): void {
  const b = new THREE.Box3(); for (const m of ms) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!); }
  const s = b.getBoundingSphere(new THREE.Sphere()); s.radius *= 1.7; for (const m of ms) { m.boundingSphere = s; m.frustumCulled = true; }
}
