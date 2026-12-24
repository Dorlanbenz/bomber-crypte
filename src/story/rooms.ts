/** Meubles des deux pièces de cinéma : la salle machine de l'IUT et le bureau de Dame Cierge. */
import type { Paint } from '../render/outdoor.ts';

const DESK = 0x8a92a0, DARK = 0x1c2028, PAPER = 0xf0e6cc, WOOD = 0x6a4426;
/** Un poste : table, écran, clavier, chaise. */
function post(P: Paint, L: Paint, x: number, z: number, on: number, chair = 1): void {
  P.at(x, 0, z); P.box(-1.05, 0.72, -0.5, 1.05, 0.8, 0.5, DESK); for (const s of [-0.98, 0.9]) P.box(s, 0, -0.45, s + 0.08, 0.72, 0.45, 0x4a505c);
  P.box(-0.1, 0.8, -0.24, 0.1, 1.0, -0.16, DARK); P.box(-0.5, 0.98, -0.24, 0.5, 1.62, -0.16, DARK); P.box(-0.34, 0.8, 0.08, 0.34, 0.83, 0.28, DARK); P.box(0.62, 0, -0.35, 0.86, 0.6, 0.25, 0x2a2e38); P.box(0.45, 0.8, 0.12, 0.53, 0.83, 0.24, DARK);
  if (on) { L.at(x, 0, z); L.box(-0.46, 1.02, -0.155, 0.46, 1.58, -0.15, on === 2 ? 0x16243c : 0x0e1a2c, 1, 1); for (let i = 0; i < 7; i++) L.box(-0.42 + (i % 3) * 0.06, 1.5 - i * 0.07, -0.149, -0.2 + ((i * 7) % 5) * 0.11, 1.535 - i * 0.07, -0.145, on === 2 ? (i === 4 ? 0xff5040 : 0x8fd0ff) : 0x3a6a94, 1, 1); if (on === 2) L.box(0.24, 1.09, -0.149, 0.28, 1.14, -0.145, 0xffc060, 1, 1); L.box(0.7, 0.5, 0.252, 0.74, 0.54, 0.256, 0x60ff90, 1, 1); }
  if (chair) { P.at(x + (chair - 1) * 0.4, 0, z + 1.05, (chair - 1) * 0.9); P.box(-0.3, 0.42, -0.3, 0.3, 0.5, 0.3, 0x2c4a78); P.box(-0.3, 0.6, 0.26, 0.3, 1.05, 0.34, 0x2c4a78); P.box(-0.04, 0.08, -0.04, 0.04, 0.42, 0.04, DARK); P.box(-0.28, 0.04, -0.04, 0.28, 0.09, 0.04, DARK); P.box(-0.04, 0.04, -0.28, 0.04, 0.09, 0.28, DARK); }
}
export function salle(P: Paint, L: Paint): void {
  for (let i = 0; i < 6; i++) { const x = 7.6 + i * 2.96; if (i !== 2 && i !== 3) post(P, L, x, 11.9, i === 4 ? 1 : 0, 1 + (i % 2)); post(P, L, x, 8.4, i === 1 ? 1 : 0, 1 + ((i + 1) % 2)); post(P, L, x, 16.4, i === 5 ? 1 : 0, 1 + (i % 3 === 0 ? 1 : 0)); } post(P, L, 15, 11.9, 2, 0);
  // Tableau blanc, horloge, distributeur, sortie de secours
  P.at(15, 0, 6.12); P.box(-3, 1.2, 0, 3, 3, 0.08, 0xe8ecf0); P.box(-3.08, 1.12, -0.02, 3.08, 1.2, 0.14, 0x9aa0a8); for (let i = 0; i < 6; i++) P.box(-2.6 + (i % 2) * 0.3, 2.7 - i * 0.24, 0.08, -0.6 + ((i * 5) % 4) * 0.7, 2.74 - i * 0.24, 0.09, i === 3 ? 0xc04030 : 0x3a5080);
  P.at(20.6, 0, 6.12); P.box(-0.4, 2.6, 0, 0.4, 3.4, 0.08, 0xf0f0ea); P.box(-0.02, 3, 0.08, 0.02, 3.3, 0.1, DARK); P.box(-0.22, 2.98, 0.08, 0.02, 3.02, 0.1, DARK);
  P.at(8, 0, 6.6); P.box(-0.6, 0, -0.4, 0.6, 2.2, 0.4, 0x7a2020); L.at(8, 0, 6.6); L.box(-0.48, 0.9, 0.4, 0.25, 2.05, 0.41, 0x5a3010, 1, 1); for (let i = 0; i < 9; i++) L.box(-0.42 + (i % 3) * 0.22, 1.02 + Math.floor(i / 3) * 0.34, 0.41, -0.28 + (i % 3) * 0.22, 1.24 + Math.floor(i / 3) * 0.34, 0.42, [0xffb050, 0xff6040, 0x70c0ff][i % 3], 1, 1);
  L.at(23.6, 0, 6.12); L.box(-0.7, 2.7, 0, 0.7, 3.05, 0.1, 0x1c8a4a, 1, 1);
}
export function bureau(P: Paint, L: Paint): void {
  // Guichet
  P.at(17, 0, 11.3); P.box(-4.2, 0, -0.4, 4.2, 1.02, 0.4, WOOD); P.box(-4.35, 1.02, -0.52, 4.35, 1.14, 0.52, 0x9a6a3a); for (let i = 0; i < 7; i++) P.box(-4 + i * 1.16, 0.16, 0.4, -3.08 + i * 1.16, 0.88, 0.44, 0x7e5430);
  // Piles de dossiers, tampons, cierges
  let k = 7; const rnd = (): number => (k = (k * 73 + 41) % 997) / 997; const pile = (x: number, y: number, z: number, n: number): void => { for (let i = 0; i < n; i++) { const a = (rnd() - 0.5) * 0.12, h = 0.07 + rnd() * 0.05; P.at(x + a, y, z + a, (rnd() - 0.5) * 0.5); P.box(-0.32, 0, -0.22, 0.32, h, 0.22, [PAPER, 0xd8b070, 0xb85a48, 0x7a98a8, PAPER][Math.floor(rnd() * 5)]); y += h; } };
  pile(13.6, 1.14, 11.3, 13); pile(14.5, 1.14, 11.2, 6); pile(20.2, 1.14, 11.3, 17); pile(19.3, 1.14, 11.4, 5); for (let i = 0; i < 26; i++) { const e = i % 2; pile((e ? 25.4 : 8) + (rnd() - 0.5) * 2.6, 0, 8 + rnd() * 13, 5 + Math.floor(rnd() * 16)); }
  for (const [x, z, h] of [[15.3, 11.5, 0.4], [18.6, 11.5, 0.3], [18.3, 11.25, 0.2], [12.95, 11.6, 0.24]]) { P.at(x, 1.14, z); P.tube(0, 0, 0, h, 0.09, 0.075, 0xfff4dc, 8); L.at(x, 1.14 + h, z); L.tube(0, 0, 0, 0.2, 0.05, 0.004, 0xffd080, 6, 1, 1); }
  // Étagères à perte de vue
  for (let s = 0; s < 6; s++) { const x = 8.4 + s * 3.44; P.at(x, 0, 6.5); P.box(-1.6, 0, -0.4, -1.5, 4.2, 0.4, WOOD); P.box(1.5, 0, -0.4, 1.6, 4.2, 0.4, WOOD); for (let j = 0; j < 5; j++) { P.box(-1.5, 0.1 + j * 0.86, -0.4, 1.5, 0.17 + j * 0.86, 0.4, 0x5a3a20); let u = -1.42; while (u < 1.3) { const w = 0.08 + rnd() * 0.12, h = 0.45 + rnd() * 0.26; if (rnd() < 0.88) P.box(u, 0.17 + j * 0.86, -0.25, u + w, 0.17 + j * 0.86 + h, 0.3, [0xe8d8b0, 0xc88a50, 0xa8483a, 0x5a7a88, 0xd8c090, 0x7a8a50][Math.floor(rnd() * 6)]); u += w + 0.02; } } }
  // Le numéro qu'on appelle, et le distributeur de tickets
  P.at(17, 0, 6.95); P.box(-1.3, 4.0, 0, 1.3, 5, 0.2, 0x2a1c12); L.at(17, 0, 7.16); const dg = (x: number, on: string): void => { const S: Record<string, number[]> = { a: [0, 0.62, 0.34, 0.7], b: [0.28, 0.35, 0.36, 0.7], c: [0.28, 0, 0.36, 0.35], d: [0, 0, 0.34, 0.08], e: [-0.02, 0, 0.06, 0.35], f: [-0.02, 0.35, 0.06, 0.7], g: [0, 0.31, 0.34, 0.39] }; for (const c of on) { const q = S[c]; L.box(x + q[0], 4.15 + q[1], 0, x + q[2], 4.15 + q[3], 0.02, 0xffa040, 1, 1); } }; dg(-0.75, 'abcdef'); dg(-0.17, 'bc'); dg(0.4, 'abcdg');
  P.at(20.9, 0, 14.6); P.box(-0.16, 0, -0.16, 0.16, 1.1, 0.16, 0xa8483a); P.box(-0.24, 1.1, -0.2, 0.24, 1.5, 0.2, 0xc85a48); P.box(-0.05, 1.12, 0.2, 0.05, 1.22, 0.42, PAPER);
  for (const s of [12.4, 21.6]) { P.at(s, 0, 18.6); P.box(-1.5, 0.42, -0.3, 1.5, 0.52, 0.3, 0x9a6a3a); for (const a of [-1.3, 1.2]) P.box(a, 0, -0.25, a + 0.1, 0.42, 0.25, WOOD); P.box(-1.5, 0.75, 0.24, 1.5, 1.05, 0.32, 0x9a6a3a); }
}
