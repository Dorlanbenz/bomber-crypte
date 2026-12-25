/** Portraits des personnages, photographiés une fois sur leur modèle 3D puis gardés en mémoire. */
import * as THREE from 'three';
import type { Engine } from './engine.ts';
import { Model, type LookDef } from './model.ts';
import { U } from './assets.ts';
import { REEL } from './reel.ts';
import { VISAGES } from '../data/visages.ts';

const cache = new Map<string, string>(); const W = 256;
/** Une carte de visibilité toute blanche : le portrait n'a pas de brouillard. */
const lit = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); lit.needsUpdate = true;
const key = (l: LookDef): string => `${l.char}|${l.tint ?? ''}|${l.dye ?? ''}|${l.scale}|${l.head}|${l.right ?? ''}|${l.hide ?? ''}|${l.real ?? ''}|${l.hue ?? ''}|${l.teint ?? ''}`;
/** Nom de fichier d'un visage : change dès que l'apparence change, un vieux portrait n'est donc jamais montré. */
export const visage = (l: LookDef): string => { let h = 2166136261; for (const c of key(l)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
/** Formes simples : les portraits sont livrés tout faits (`npm run visages`). Les photographier au chargement figeait un téléphone 18 s. */
const pret = (l: LookDef): string | undefined => { const n = !REEL && l.char ? visage(l) : ''; return n && VISAGES.has(n) ? `./a/v/${n}.webp` : undefined; };
export const portraitOf = (l: LookDef): string | undefined => cache.get(key(l)) ?? pret(l);
const vus = new Map<string, HTMLImageElement>();
/** Fait venir l'image d'avance pour que le visage soit là dès la première réplique. Vrai s'il n'y a rien à photographier. */
export function avance(l: LookDef): boolean { const u = pret(l); if (u && !vus.has(u)) { const i = new Image(); i.src = u; vus.set(u, i); } return !!u || !l.char || cache.has(key(l)); }
/** À appeler pendant un chargement : la première photo compile un matériau. */
export function portrait(E: Engine, look: LookDef, neuf = false): string {
  const v = neuf ? undefined : pret(look); if (v) return v;
  const k = key(look), old = cache.get(k); if (old !== undefined) return old; if (!look.char) { cache.set(k, ''); return ''; }
  const s = new THREE.Scene(), m = new Model({ ...look, scale: 1 }), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), rt = new THREE.WebGLRenderTarget(W, W, { samples: 4 }); s.environment = E.scene.environment;
  const key1 = new THREE.DirectionalLight(0xffe2b8, 3.4), rim = new THREE.DirectionalLight(0x6f9cff, 4); key1.position.set(1.5, 2.6, 3); rim.position.set(-2.5, 2, -2.4); s.add(m.root, key1, rim, new THREE.HemisphereLight(0x9fb0ff, 0x503828, 1.1));
  m.base('Idle'); m.root.rotation.y = 0.32; m.update(0.4); m.root.updateMatrixWorld(true); const h = m.inner.getObjectByName('head')!.getWorldPosition(new THREE.Vector3()), y = h.y + 0.34; cam.position.set(0, y + 0.12, 4.5); cam.lookAt(h.x * 0.6, y - 0.12, 0);
  // Les modèles réalistes ont une tête à taille humaine : on serre le cadre sur la tête et les épaules
  if (m.real) { cam.fov = 11.5; cam.updateProjectionMatrix(); cam.position.set(h.x, h.y + 0.1, 4.5); cam.lookAt(h.x, h.y + 0.05, 0); }
  const R = E.renderer, was = R.getRenderTarget(), col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(), hp = U.uHero.value.clone(), vis = U.uVis.value; U.uHero.value.set(0, 0, 0); U.uVis.value = lit; const lights = s.children.filter(o => (o as THREE.Light).isLight) as THREE.Light[], d = new Uint8Array(W * W * 4); R.setClearColor(0, 0); R.setRenderTarget(rt);
  // Deux poses : la première mesure la lumière, la seconde corrige (une armure claire et une cape noire doivent se lire pareil)
  for (let n = 0; n < 2; n++) { R.clear(); R.render(s, cam); R.readRenderTargetPixels(rt, 0, 0, W, W, d); if (n) break; let sum = 0, k = 1; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum += d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15; k++; } const e = Math.min(1.7, Math.max(0.35, Math.pow(46 / (sum / k + 1), 0.8))); for (const l of lights) l.intensity *= e; } R.setRenderTarget(was); R.setClearColor(col, al); U.uHero.value.copy(hp); U.uVis.value = vis;
  const c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d')!, I = x.createImageData(W, W), g = (v: number): number => 255 * Math.pow(Math.min(1, (v / 255) * 1.15), 1 / 2.2); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = ((W - 1 - j) * W + i) * 4, b = (j * W + i) * 4; for (let n = 0; n < 3; n++) I.data[b + n] = g(d[a + n]); I.data[b + 3] = d[a + 3]; }
  x.putImageData(I, 0, 0); m.dispose(); rt.dispose(); const u = c.toDataURL('image/webp', 0.86); cache.set(k, u); return u;
}
