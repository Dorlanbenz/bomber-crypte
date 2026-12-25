/** Modèles réalistes de la version PC : chargés à la demande, libérés en changeant de lieu. Le téléphone garde les anciennes formes. */
import * as THREE from 'three';
import { patient } from './net.ts';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TOUCH } from '../ui/touch.ts';
import { lib } from './assets.ts';

/** `?ancien` force les anciennes formes, pour comparer ou sur une machine trop faible. */
const choix = (): boolean => { try { return JSON.parse(localStorage.getItem('bc-style') ?? '"reel"') !== 'dessin'; } catch { return true; } };
/** Style choisi dans les options. Il se lit au démarrage : en changer recharge la page. */
export const setStyle = (reel: boolean): void => { try { localStorage.setItem('bc-style', JSON.stringify(reel ? 'reel' : 'dessin')); } catch { /* rien */ } };
export const REEL = !TOUCH && !new URLSearchParams(location.search).has('ancien') && choix();
export interface Fiche { hum: boolean; os: boolean; h: number; }
let list: Record<string, Fiche> = {};
const got = new Map<string, GLTF>(), wait = new Map<string, Promise<boolean>>(), loader = new GLTFLoader();
export const fiche = (n: string): Fiche | undefined => list[n];
export const reel = (n?: string): GLTF | undefined => (n && REEL ? got.get(n) : undefined);

/** Modèle réaliste par défaut de chaque ancienne forme. */
export const BASE: Record<string, string> = { Knight: 'armored-knight', Barbarian: 'barbarian', Mage: 'wizard', Rogue: 'leather-armor-warrior', Rogue_Hooded: 'hooded-rogue', Skeleton_Minion: 'skeleton-warrior', Skeleton_Warrior: 'skeleton-warrior', Skeleton_Rogue: 'skeleton-warrior', Skeleton_Mage: 'plague-doctor' };
const LOWER = /^(root|hips|upperleg|lowerleg|foot|toes)/;
function put(name: string, c: THREE.AnimationClip, dur = c.duration): void {
  const t = c.tracks.filter(k => /\.quaternion$/.test(k.name) || /^(hips|root)\.position$/.test(k.name));
  lib.clips.set(`r:${name}|l`, new THREE.AnimationClip(name, dur, t.filter(k => LOWER.test(k.name)))); lib.clips.set(`r:${name}|u`, new THREE.AnimationClip(name, dur, t.filter(k => !LOWER.test(k.name))));
}
/** Une pose figée, prise à un instant d'un geste. */
function pose(c: THREE.AnimationClip, at: number): THREE.AnimationClip {
  return new THREE.AnimationClip(c.name, 1, c.tracks.map(k => { const n = k.getValueSize(), v = [...(k as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant().evaluate(at) as Float32Array].slice(0, n), T = k.constructor as new (n: string, t: number[], v: number[]) => THREE.KeyframeTrack; return new T(k.name, [0, 1], [...v, ...v]); }));
}
/** Gestes communs et liste des modèles présents. Sans eux, le jeu tourne avec les anciennes formes. */
export async function startReel(): Promise<void> {
  if (!REEL) return;
  try {
    const r = await patient(() => fetch('./a/r/index.json')); if (!r.ok) return; const l = await r.json() as Record<string, Fiche>; const g = await patient(() => loader.loadAsync('./a/q/gestes.glb')), by = new Map(g.animations.map(a => [a.name, a])); for (const [n, c] of by) put(n, c);
    const as = (n: string, o: string) => { const c = by.get(o); if (c) put(n, c); }; as('Walking_D_Skeletons', 'Walking_A'); as('Walking_C', 'Walking_A'); as('Skeletons_Awaken_Standing', 'Spawn_Ground'); as('Spawn_Ground_Skeletons', 'Spawn_Ground'); as('Skeleton_Inactive_Standing_Pose', 'Idle_B');
    const d = by.get('Death_A'); if (d) put('Skeletons_Inactive_Floor_Pose', pose(d, d.duration - 0.01)); list = l;
  } catch { list = {}; }
}
/** Charge un modèle s'il existe ; faux s'il manque. */
export function want(n: string): Promise<boolean> {
  if (!REEL || !list[n]) return Promise.resolve(false); if (got.has(n)) return Promise.resolve(true);
  let p = wait.get(n); if (!p) { p = patient(() => loader.loadAsync(`./a/r/${n}.glb`)).then(g => { g.scene.updateMatrixWorld(true); got.set(n, g); return true; }).catch(() => false).finally(() => wait.delete(n)); wait.set(n, p); } return p;
}
/** Garde exactement ces modèles : libère les autres, charge les absents, quatre à la fois. */
export async function only(names: Iterable<string | undefined>): Promise<void> {
  if (!REEL) return; const keep = new Set([...names].filter((n): n is string => !!n && !!list[n]));
  for (const [n, g] of got) if (!keep.has(n)) { g.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const s = m.material as THREE.MeshStandardMaterial; for (const t of [s.map, s.normalMap, s.roughnessMap, s.metalnessMap, s.aoMap]) if (t) { t.dispose(); (t.image as ImageBitmap | undefined)?.close?.(); } s.dispose(); }); got.delete(n); }
  const q = [...keep].filter(n => !got.has(n)); await Promise.all(Array.from({ length: 4 }, async () => { for (let n = q.shift(); n; n = q.shift()) await want(n); }));
}
