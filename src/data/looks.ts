/** Looks d'étalonnage : teinte des ombres, teinte des hautes lumières, saturation, contraste. */
export interface Look { id: string; name: string; text: string; lo: [number, number, number]; hi: [number, number, number]; sat: number; ct: number; }
export const LOOKS: Look[] = [
  { id: 'crypte', name: 'Crypte', text: 'L’image d’origine du jeu.', lo: [1, 1, 1], hi: [1, 1, 1], sat: 1, ct: 0 },
  { id: 'sarcelle', name: 'Sarcelle et orange', text: 'Ombres froides, peaux et flammes chaudes.', lo: [0.6, 0.94, 1.34], hi: [1.12, 1, 0.84], sat: 1.12, ct: 0.25 },
  { id: 'argent', name: 'Sans blanchiment', text: 'Couleurs lavées, noirs très denses.', lo: [0.94, 0.99, 1.03], hi: [1.12, 1.1, 1.06], sat: 0.38, ct: 0.75 },
  { id: 'noir', name: 'Noir et blanc', text: 'Un film de monstres de 1931.', lo: [1, 1, 1], hi: [1.12, 1.1, 1.06], sat: 0, ct: 0.55 },
  { id: 'nuit', name: 'Nuit américaine', text: 'Tout vire au bleu, comme sous la lune.', lo: [0.62, 0.86, 1.28], hi: [0.84, 0.98, 1.18], sat: 0.7, ct: 0.15 },
  { id: 'pellicule', name: 'Vieille pellicule', text: 'Noirs levés, tons jaunis par le temps.', lo: [1.2, 1.02, 0.84], hi: [1.07, 1, 0.8], sat: 0.72, ct: -0.3 },
  { id: 'braise', name: 'Braise', text: 'Rouge et or, façon fin du monde.', lo: [1.3, 0.66, 0.66], hi: [1.16, 1, 0.78], sat: 1.1, ct: 0.35 },
];
export const lookOf = (id?: string): Look => LOOKS.find(l => l.id === id) ?? LOOKS[0];
