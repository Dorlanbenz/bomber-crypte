/** Teinture : change la couleur des habits d'un modèle, sans toucher à la peau, au cuir ni aux cheveux. */
import * as THREE from 'three';

/** Teinte de départ (de, à), puis teinte, saturation et clarté d'arrivée. Tout est entre 0 et 1. */
export type Dye = [number, number, number, number, number][];
/** Couleurs d'habit d'origine de chaque modèle. */
const CLOTH: Record<string, [number, number]> = { Mage: [0.58, 0.8], Rogue_Hooded: [0.3, 0.52], Barbarian: [0.5, 0.68], Knight: [0.52, 0.72], Skeleton_Minion: [0.02, 0.1] };
export const cloth = (char: string, h: number, s: number, l: number): Dye => [[...(CLOTH[char] ?? [0, 0]), h, s, l]];
const done = new Map<string, THREE.Texture>();

export function dyed(map: THREE.Texture, dye: Dye): THREE.Texture {
  const k = map.uuid + JSON.stringify(dye), old = done.get(k); if (old) return old;
  const im = map.image as ImageBitmap, W = Math.min(512, im.width), H = Math.round(W * im.height / im.width), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H);
  const I = x.getImageData(0, 0, W, H), D = I.data, col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < D.length; i += 4) {
    col.setRGB(D[i] / 255, D[i + 1] / 255, D[i + 2] / 255).getHSL(hsl, THREE.LinearSRGBColorSpace); if (hsl.s < 0.06) continue;
    for (const [a, b, h, s, l] of dye) if (hsl.h >= a && hsl.h <= b) { col.setHSL(h, Math.min(1, hsl.s * s), Math.min(0.96, hsl.l * l), THREE.LinearSRGBColorSpace); D[i] = col.r * 255; D[i + 1] = col.g * 255; D[i + 2] = col.b * 255; break; }
  }
  x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = map.anisotropy; t.channel = map.channel; done.set(k, t); return t;
}
