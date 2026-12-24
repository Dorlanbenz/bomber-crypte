/** Postes de travail des habitants, et le petit mobilier peint qui va avec. Les mêmes dans les deux dessins. */
import type { Paint } from '../render/outdoor.ts';

export type Job = 'forge' | 'bois' | 'beche' | 'balai' | 'etal' | 'client' | 'puits' | 'cueille' | 'banc' | 'garde' | 'peche' | 'table' | 'regarde';
/** Un poste : où l'on se tient, vers où l'on regarde, ce qu'on y fait. `own` : quelqu'un y passe toute la journée. */
export interface Post { x: number; z: number; rot: number; k: Job; own?: boolean; sell?: string; }
/** Un lieu habité : combien de monde, ses postes, ses points de flânerie, ses bêtes. */
export interface Town { id: string; name: string; x: number; z: number; r: number; n: number; posts: Post[]; spots: [number, number][]; beasts?: [string, number, number, number][]; }

export const LAMP = (P: Paint, L: Paint, x: number, z: number): void => { P.at(x, 0, z); P.box(-0.16, 0, -0.16, 0.16, 0.25, 0.16, 0x6a645a); P.box(-0.06, 0.25, -0.06, 0.06, 2.5, 0.06, 0x3a2a1c); P.box(-0.05, 2.4, -0.05, 0.55, 2.5, 0.05, 0x3a2a1c); P.box(0.3, 1.9, -0.17, 0.64, 1.95, 0.17, 0x2a2018); P.box(0.28, 2.28, -0.19, 0.66, 2.36, 0.19, 0x2a2018); L.at(x, 0, z); L.box(0.34, 1.95, -0.13, 0.6, 2.28, 0.13, 0xffb45a, 1, 1); };
export const curb = (P: Paint, x: number, z: number, rx: number, rz: number): void => { const n = Math.round((rx + rz) * 3.4); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; P.at(x + Math.sin(a) * rx, 0, z + Math.cos(a) * rz, a); P.box(-0.42, -0.1, -0.16, 0.42, 0.045 + (i % 3) * 0.012, 0.16, [0xa89c88, 0xb4a894, 0x9c9080][i % 3], 0.75, 1); } };
export const fence = (P: Paint, x0: number, z0: number, x1: number, z1: number): void => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.3)), a = Math.atan2(x1 - x0, z1 - z0), l = Math.hypot(x1 - x0, z1 - z0) / n; for (let i = 0; i < n; i++) { P.at(x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, a); P.box(-0.07, 0, -0.07, 0.07, 0.95, 0.07, 0x6a4c30); for (const y of [0.35, 0.7]) P.box(-0.035, y, 0, 0.035, y + 0.11, l, 0x7d5a38); } };
export const stall = (P: Paint, x: number, z: number, ry: number, a: number, b: number): void => { P.at(x, 0, z, ry); for (const u of [-1.2, 1.2]) for (const v of [-0.6, 0.6]) P.box(u - 0.06, 0, v - 0.06, u + 0.06, v > 0 ? 2 : 2.5, v + 0.06, 0x5a3e26); P.box(-1.3, 0.75, -0.55, 1.3, 0.85, 0.65, 0x8a6238); P.box(-1.25, 0, 0.45, 1.25, 0.75, 0.55, 0x6e4c2c); for (let i = 0; i < 6; i++) { const u = -1.4 + i * 0.467; P.quad([[u, 1.95, 0.95], [u + 0.467, 1.95, 0.95], [u + 0.467, 2.6, -0.75], [u, 2.6, -0.75]], i % 2 ? a : b); P.quad([[u, 1.72, 0.96], [u + 0.467, 1.72, 0.96], [u + 0.467, 1.95, 0.95], [u, 1.95, 0.95]], i % 2 ? a : b, [0.8, 0.8, 0.95, 0.95]); } for (let i = 0; i < 7; i++) P.box(-1.1 + i * 0.32, 0.85, -0.1 + (i % 2) * 0.25, -0.9 + i * 0.32, 1.02 + (i % 3) * 0.06, 0.1 + (i % 2) * 0.25, [0xd85a3a, 0xe8b84a, 0x7ab04a, 0xc87a9a][i % 4]); };
/** Étal tenu : le marchand derrière, les clients devant. */
export const shop = (x: number, z: number, ry: number, sell?: string): Post[] => { const s = Math.sin(ry), c = Math.cos(ry); return [{ x: x - s * 1.05, z: z - c * 1.05, rot: ry, k: 'etal', own: true, sell }, { x: x + s * 1.75 + c * 0.5, z: z + c * 1.75 - s * 0.5, rot: ry + Math.PI, k: 'client' }, { x: x + s * 1.85 - c * 0.75, z: z + c * 1.85 + s * 0.75, rot: ry + Math.PI + 0.2, k: 'client' }]; };

/** Mobilier devant (ou sous) chaque poste. L'avant du poste est +z. */
export function dressPosts(P: Paint, L: Paint, l: Post[]): void {
  for (const o of l) {
    P.at(o.x, 0, o.z, o.rot); L.at(o.x, 0, o.z, o.rot);
    if (o.k === 'forge') {
      P.tube(0, 0.95, 0, 0.5, 0.3, 0.26, 0x6a4a2c, 10, 0.6, 1); P.box(-0.16, 0.5, 0.83, 0.16, 0.62, 1.07, 0x3a3c42); P.box(-0.1, 0.62, 0.87, 0.1, 0.72, 1.03, 0x34363c); P.box(-0.36, 0.72, 0.8, 0.3, 0.86, 1.1, 0x4a4c54); P.box(0.3, 0.76, 0.88, 0.5, 0.84, 1.02, 0x4a4c54);
      P.tube(-1.25, 0.7, 0, 0.75, 0.5, 0.56, 0x7a6e62, 10, 0.6, 1); P.tube(-1.25, 0.7, 0.75, 0.74, 0.44, 0.02, 0x2a1c18, 10, 1, 1); L.tube(-1.25, 0.7, 0.74, 1, 0.34, 0.03, 0xff7a28, 8, 1, 1);
    } else if (o.k === 'bois') {
      P.tube(0, 0.95, 0, 0.42, 0.34, 0.32, 0x7a5630, 10, 0.6, 1); P.tube(0, 0.95, 0.42, 0.421, 0.32, 0.01, 0xd8b078, 10, 1, 1); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const y = 0.14 + r * 0.25, z = -0.45 + i * 0.29 + r * 0.145; P.box(1.05, y - 0.12, z - 0.12, 2.05, y + 0.12, z + 0.12, [0x7a5630, 0x8a6238, 0x6c4a2a][(r + i) % 3]); } P.box(-0.75, 0, 0.7, -0.35, 0.14, 0.86, 0xa8804c); P.box(-0.8, 0, 1.1, -0.5, 0.12, 1.24, 0x9a7242);
    } else if (o.k === 'beche') {
      P.box(-1.5, -0.1, 0.45, 1.5, 0.05, 2.9, 0x5a3e28, 0.8, 1); for (let r = 0; r < 4; r++) { const z = 0.75 + r * 0.6; P.box(-1.4, 0.03, z - 0.13, 1.4, 0.13, z + 0.13, 0x6c4a30); if (r) for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.48; for (const a of [0, 1.05, 2.1]) { const u = Math.cos(a) * 0.17, v = Math.sin(a) * 0.17; P.quad([[x - u, 0.13, z - v], [x + u, 0.13, z + v], [x + u * 1.4, 0.42, z + v * 1.4], [x - u * 1.4, 0.42, z - v * 1.4]], [0x5a9a44, 0x7ab050, 0x4a8840][(i + r) % 3], [0.6, 0.6, 1.1, 1.1]); } if (r === 2) P.tube(x, z, 0.13, 0.27, 0.1, 0.05, 0xe08030, 6, 0.9, 1.1); } }
    } else if (o.k === 'banc') {
      P.box(-0.95, 0.36, -0.3, 0.95, 0.45, 0.16, 0x8a6238); for (const x of [-0.75, 0.75]) P.box(x - 0.07, 0, -0.24, x + 0.07, 0.36, 0.1, 0x5a3e26);
    } else if (o.k === 'table') {
      P.tube(0, 0.95, 0, 0.82, 0.1, 0.1, 0x5a3e26, 7); P.tube(0, 0.95, 0.8, 0.88, 0.62, 0.62, 0x8a6238, 14, 0.8, 1); P.tube(0, 0.95, 0.88, 0.881, 0.62, 0.01, 0xa87a48, 14, 1, 1); for (const [x, z] of [[-0.25, 0.8], [0.22, 1.12]]) P.tube(x, z, 0.88, 1.04, 0.07, 0.075, 0xc8a878, 8);
    } else if (o.k === 'cueille') {
      for (const [x, z, k] of [[-0.35, 0.85, 1], [0.3, 0.95, 0.8]]) { P.tube(x, z, 0, 0.3 * k, 0.34 * k, 0.44 * k, 0x3f7a38, 8, 0.6, 1); P.tube(x, z, 0.3 * k, 0.62 * k, 0.44 * k, 0.1, 0x5a9a48, 8, 1, 1.1); for (let i = 0; i < 6; i++) { const a = i * 1.05; P.tube(x + Math.sin(a) * 0.4 * k, z + Math.cos(a) * 0.4 * k, 0.28 * k, 0.36 * k, 0.045, 0.03, 0xd83a4a, 5, 1, 1.2); } }
    }
  }
}
