/** Les gens de l'histoire : un nom, une couleur de voix, une apparence. */
import { cloth } from '../render/dye.ts';
import type { LookDef } from '../render/model.ts';

export interface Face { name: string; title: string; col: string; look: LookDef; idle?: string; pitch: number; }
const K = { scale: 0.82, head: 0.74 }, nocape = /_Cape/, nohat = /_Hat|_Helmet/, bare = /_Hat|_Helmet|_Cape/;
export const CAST: Record<string, Face> = {
  zero: { name: 'Toi', title: '', col: '#ffd28a', look: { char: 'Rogue_Hooded', ...K, hide: bare, dye: cloth('Rogue_Hooded', 0.6, 0.42, 0.9) }, pitch: 1 },
  cierge: { name: 'Dame Cierge', title: 'Accueil, attributions et réclamations', col: '#fff0c0', look: { char: 'Mage', scale: 0.94, head: 0.72, hide: /_Hat/, dye: cloth('Mage', 0.12, 0.6, 2.1), right: 'spellbook_open', rough: 0.45 }, pitch: 1.35 },
  osric: { name: 'Osric', title: 'Squelette stagiaire', col: '#d8ecc8', look: { char: 'Skeleton_Minion', scale: 0.8, head: 0.86, rough: 0.7, metal: 0.05 }, pitch: 1.6 },
  braise: { name: 'Braise', title: 'Maîtresse des Mèches Courtes', col: '#ff9a5a', look: { char: 'Barbarian', scale: 0.92, head: 0.74, right: 'axe_2handed' }, pitch: 0.75 },
  garance: { name: 'Garance', title: 'Aventurière, rang C', col: '#ff7a6a', look: { char: 'Knight', ...K, hide: nohat, right: 'sword_1handed', left: 'shield_badge_color' }, pitch: 1.15 },
  fulbert: { name: 'Fulbert', title: 'Mage, a peur du feu', col: '#9ae08a', look: { char: 'Mage', ...K, dye: cloth('Mage', 0.33, 0.75, 1.05), right: 'staff' }, pitch: 1.25 },
  yse: { name: 'Ysé', title: 'Voleuse, dit-elle avec fierté', col: '#c89aff', look: { char: 'Rogue_Hooded', ...K, dye: cloth('Rogue_Hooded', 0.76, 0.7, 0.95), right: 'crossbow_1handed' }, pitch: 1.4 },
  perle: { name: 'Perle', title: 'Guichet, banque, commérages', col: '#ffb0d0', look: { char: 'Mage', ...K, hide: bare, dye: cloth('Mage', 0.93, 1.25, 1.5) }, pitch: 1.5 },
  melisse: { name: 'Mélisse', title: 'Apicultrice et cirière', col: '#ffe07a', look: { char: 'Mage', ...K, hide: nocape, dye: cloth('Mage', 0.11, 1.9, 1.35) }, pitch: 1.2 },
  forge: { name: 'Tordache', title: 'Forgeron', col: '#c8b0a0', look: { char: 'Barbarian', scale: 0.88, head: 0.72, hide: bare, dye: cloth('Barbarian', 0.05, 0.4, 0.75), right: 'axe_1handed' }, pitch: 0.65 },
  gamin: { name: 'Pip', title: 'Huit ans et demi', col: '#a8e0ff', look: { char: 'Rogue_Hooded', scale: 0.56, head: 1, hide: nocape, dye: cloth('Rogue_Hooded', 0.55, 1, 1.25) }, pitch: 1.9 },
  aurelien: { name: 'Aurélien de Haute-Flamme', title: 'Rang S, Ordre du Flambeau', col: '#ffe9a0', look: { char: 'Knight', scale: 0.9, head: 0.72, tint: 0xfff0c8, right: 'sword_2handed_color', rough: 0.35, metal: 0.5 }, pitch: 0.95 },
  nox: { name: 'Nox', title: 'Personne', col: '#9aa8d8', look: { char: 'Rogue_Hooded', scale: 0.86, head: 0.74, tint: 0xb8bcd0, dye: cloth('Rogue_Hooded', 0.64, 0.35, 0.42), right: 'dagger', left: 'dagger' }, pitch: 0.85 },
  roi: { name: 'Le Roi', title: 'Avant-dernier', col: '#e0a0a0', look: { char: 'Knight', scale: 1.1, head: 0.72, tint: 0x9a5a5a, right: 'sword_2handed_color' }, pitch: 0.55 },
  premier: { name: 'Zéro', title: 'Le premier', col: '#ffffff', look: { char: 'Rogue_Hooded', scale: 0.9, head: 0.74, dye: cloth('Rogue_Hooded', 0.6, 0.15, 2.1) }, pitch: 0.8 },
  nouveau: { name: 'Quelqu’un', title: '', col: '#cfd8e8', look: { char: 'Mage', ...K, hide: bare, dye: cloth('Mage', 0.58, 0.5, 0.9) }, pitch: 1.1 },
  foule: { name: 'La foule', title: '', col: '#d8c8b0', look: { char: '', scale: 1, head: 1 }, pitch: 1 },
  pancarte: { name: 'Une pancarte', title: '', col: '#d8b888', look: { char: '', scale: 1, head: 1 }, pitch: 1 },
};
