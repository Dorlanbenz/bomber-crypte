/** Objets réalistes de la version PC (armes, arbres, plantes, rochers) : modèles CC0 de Poly Haven réduits par `scripts/decor.mjs`. Absents sur téléphone. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { prep } from './assets.ts';
import { patient } from './net.ts';
import { REEL } from './reel.ts';

const got = new Map<string, THREE.Object3D>(), wait = new Map<string, Promise<void>>(), loader = new GLTFLoader();
export const pc = (n: string): THREE.Object3D | undefined => got.get(n);
/** Charge ces objets s'ils manquent. Un échec laisse l'ancienne forme en place. */
export async function pcLoad(names: string[], arme = false): Promise<void> {
  if (!REEL) return;
  await Promise.all(names.map(n => { if (got.has(n)) return; let p = wait.get(n); if (!p) wait.set(n, p = patient(() => loader.loadAsync(`./a/pc/${n}.glb`)).then(g => { g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) soigne(m, arme, n); }); g.scene.updateMatrixWorld(true); got.set(n, g.scene); }).catch(() => {}).finally(() => wait.delete(n))); return p; }));
}
export function pcFree(garde: Set<string>): void {
  for (const [n, g] of got) { if (garde.has(n) || Object.values(ARMES).includes(n)) continue; g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const s = m.material as THREE.MeshStandardMaterial; for (const t of [s.map, s.normalMap, s.alphaMap, s.roughnessMap, s.metalnessMap]) t?.dispose(); s.dispose(); }); got.delete(n); }
}
/** Feuillages hauts : les petites lumières (torches, sorts) ne les éclairent pas, c'est du calcul perdu. */
const SOBRE = /^(frene|sapin|sapineau|arbuste)$/;
/** Souplesse au vent : l'herbe plie, l'arbre à peine. */
const VENT: Record<string, number> = { herbe: 0.22, herbe2: 0.18, fougere: 0.12, celandine: 0.16, ortie: 0.12, pissenlit: 0.12, buisson: 0.07, arbuste: 0.04 };
/** Pose la géométrie compressée dans son vrai repère : le vent et l'instanciation partent du pied de la plante. */
function cuit(m: THREE.Mesh): void {
  m.updateWorldMatrix(true, false); const a = m.geometry, g = new THREE.BufferGeometry(); for (const k of Object.keys(a.attributes)) { const s = a.getAttribute(k), n = s.itemSize, f = new Float32Array(s.count * n); for (let i = 0; i < s.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = s.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, n)); }
  if (a.index) g.setIndex(new THREE.BufferAttribute(a.index.array.slice(), 1)); g.applyMatrix4(m.matrixWorld); m.geometry = g; m.matrixAutoUpdate = false; m.matrix.identity(); m.matrixWorld.identity(); m.matrixWorldAutoUpdate = false;
}
/** Les variantes d'une plante : pour chacune, ses maillages. */
export function sortes(n: string): THREE.Mesh[][] { const s = got.get(n); if (!s) return []; const v = new Map<string, THREE.Mesh[]>(); s.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; let r: THREE.Object3D = m; while (r.parent && r.parent !== s) r = r.parent; v.set(r.uuid, [...(v.get(r.uuid) ?? []), m]); }); return [...v.values()]; }
/** Feuillage plus clairsemé, feuilles un peu plus grandes : même silhouette, moitié moins de triangles. */
function eclaircit(g: THREE.BufferGeometry, part = 0.52, grand = 1.32): void {
  const I = g.index, P = g.getAttribute('position'); if (!I || I.count < 12000) return; const p = new Int32Array(P.count).map((_, i) => i), r = (i: number): number => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < I.count; i += 3) { const a = r(I.getX(i)); p[r(I.getX(i + 1))] = a; p[r(I.getX(i + 2))] = a; }
  const C = new Map<number, number[]>(); for (let v = 0; v < P.count; v++) { const k = r(v), c = C.get(k) ?? [0, 0, 0, 0, Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1]; c[0] += P.getX(v); c[1] += P.getY(v); c[2] += P.getZ(v); c[3]++; C.set(k, c); } if (C.size < 60) return;
  for (let v = 0; v < P.count; v++) { const c = C.get(r(v))!, x = c[0] / c[3], y = c[1] / c[3], z = c[2] / c[3]; P.setXYZ(v, x + (P.getX(v) - x) * grand, y + (P.getY(v) - y) * grand, z + (P.getZ(v) - z) * grand); }
  const n: number[] = []; for (let i = 0; i < I.count; i++) if (C.get(r(I.getX(i)))![4] < part) n.push(I.getX(i)); g.setIndex(n); P.needsUpdate = true;
}
function soigne(m: THREE.Mesh, arme: boolean, n: string): void {
  const s = m.material as THREE.MeshStandardMaterial; if (!arme) cuit(m); m.castShadow = m.receiveShadow = true;
  if (s.aoMap && SOBRE.test(n)) eclaircit(m.geometry);
  if (s.aoMap) { // la carte d'ombre transporte la découpe des feuilles
    // Éclairage simple : les feuilles se recouvrent dix fois par pixel, le calcul complet coûtait 13 ms par image au village
    const f = new THREE.MeshLambertMaterial({ name: s.name, map: s.map, alphaMap: s.aoMap, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true, color: s.color.clone().multiplyScalar(1.3) }); for (const t of [f.map, f.alphaMap]) if (t) t.anisotropy = 2; prep(f, { cut: true, wind: VENT[n] ?? 0.012 }); if (SOBRE.test(n)) { const a = f.onBeforeCompile.bind(f), k = f.customProgramCacheKey(); f.onBeforeCompile = (x, r) => { a(x, r); x.fragmentShader = x.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_POINT_LIGHTS/g, 'min(NUM_POINT_LIGHTS,2)').replace(/#if \( min\(NUM_POINT_LIGHTS,2\) > 0 \)/, '#if ( NUM_POINT_LIGHTS > 9 )')); }; f.customProgramCacheKey = () => k + '|sobre'; } m.material = f; s.normalMap?.dispose(); s.dispose(); return;
  } else { s.envMapIntensity = arme ? 1.5 : 1; prep(s, arme ? {} : { cut: true }); }
  for (const t of [s.map, s.normalMap, s.alphaMap]) if (t) t.anisotropy = 4;
}
/** Quelle vraie arme remplace chaque ancienne forme. */
export const ARMES: Record<string, string> = { sword_1handed: 'epee', sword_2handed_color: 'espadon', Skeleton_Blade: 'estoc', dagger: 'dague', axe_1handed: 'hache', Skeleton_Axe: 'hache', axe_2handed: 'cognee', staff: 'baton', Skeleton_Staff: 'baton', shield_square_color: 'ecu', shield_spikes_color: 'ecu', shield_badge_color: 'ecu', shield_round_color: 'ecu', Skeleton_Shield_Large_A: 'ecu', Skeleton_Shield_Large_B: 'ecu', Skeleton_Shield_Small_A: 'ecu', mace: 'masse', hammer: 'marteau' };
