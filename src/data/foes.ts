import { TALE_FOES } from './tale-foes.ts';
import type { LookDef } from '../render/model.ts';

export type Shape = 'arc' | 'circle' | 'line' | 'ring' | 'none';
export interface Atk {
  id: string; anim: string; wind: number; rec: number; cd: number; dmg: number;
  /** Distances où l'attaque peut être lancée. */
  min?: number; max: number;
  shape: Shape; at?: 'self' | 'target' | 'front'; r?: number; ang?: number; w?: number;
  lunge?: number; leap?: boolean; melee?: boolean; parry?: boolean; knock?: number;
  proj?: { kind: string; n: number; spread: number; speed: number; ring?: boolean; home?: number; waves?: number; gap?: number; spin?: number };
  repeat?: number; gap?: number; spread?: number;
  summon?: [string, number]; heal?: number; teleport?: boolean; bomb?: number; bn?: number; bk?: string; phase?: number; w8?: number; sound?: string; shock?: boolean;
}
export interface FoeDef {
  arena?: boolean;
  id: string; name: string; look: LookDef; hp: number; speed: number; r: number; xp: number; gold: [number, number]; poise: number; keep?: number; boss?: boolean; twin?: string; title?: string;
  atk: Atk[]; idle: string; walk: string; run: string; die: string[]; block?: number; dodge?: number; phase?: boolean; ranged?: boolean; armor?: number; height: number; rise?: string; tint?: number; quote?: string[];
}
const SK = { scale: 0.86, head: 0.8, rough: 0.7, metal: 0.05 };
const base = { idle: 'Idle_Combat', walk: 'Walking_D_Skeletons', run: 'Running_A', die: ['Death_A', 'Death_B'], height: 2 };

export const FOES: Record<string, FoeDef> = {
  ...TALE_FOES,
  minion: { ...base, id: 'minion', name: 'Squelette', look: { char: 'Skeleton_Minion', ...SK, right: 'Skeleton_Blade' }, hp: 42, speed: 3.9, r: 0.5, xp: 9, gold: [2, 6], poise: 14,
    atk: [{ id: 'taille', anim: '1H_Melee_Attack_Slice_Diagonal', wind: 0.55, rec: 0.55, cd: 1.2, dmg: 11, max: 2.1, shape: 'arc', r: 2.3, ang: 1.7, lunge: 1.2, melee: true, parry: true },
      { id: 'saut', anim: '1H_Melee_Attack_Jump_Chop', wind: 0.75, rec: 0.8, cd: 5, dmg: 16, min: 2.8, max: 5.2, shape: 'circle', at: 'target', r: 1.5, leap: true, melee: true, parry: true }] },
  warrior: { ...base, id: 'warrior', name: 'Garde d’os', look: { char: 'Skeleton_Warrior', ...SK, scale: 0.95, right: 'Skeleton_Axe', left: 'Skeleton_Shield_Large_A', metal: 0.3 }, hp: 95, speed: 3.3, r: 0.58, xp: 18, gold: [5, 11], poise: 40, block: 0.7,
    atk: [{ id: 'hache', anim: '1H_Melee_Attack_Chop', wind: 0.72, rec: 0.75, cd: 1.6, dmg: 18, max: 2.4, shape: 'arc', r: 2.6, ang: 1.5, lunge: 1.4, melee: true, parry: true },
      { id: 'bouclier', anim: 'Block_Attack', wind: 0.5, rec: 0.6, cd: 5, dmg: 12, min: 2, max: 5.5, shape: 'line', r: 5, w: 1.5, lunge: 4.4, melee: true, parry: true, knock: 9 }] },
  archer: { ...base, id: 'archer', name: 'Arbalétrier', look: { char: 'Skeleton_Rogue', ...SK, right: 'Skeleton_Crossbow' }, hp: 44, speed: 3.7, r: 0.48, xp: 13, gold: [3, 8], poise: 10, keep: 7.5, ranged: true,
    atk: [{ id: 'carreau', anim: '1H_Ranged_Shoot', wind: 0.8, rec: 0.6, cd: 1.9, dmg: 13, max: 13, shape: 'line', r: 12, w: 0.35, proj: { kind: 'arrow', n: 1, spread: 0, speed: 17 }, parry: true },
      { id: 'trident', anim: '1H_Ranged_Shoot', wind: 1, rec: 0.8, cd: 7, dmg: 11, max: 10, shape: 'none', proj: { kind: 'arrow', n: 3, spread: 0.28, speed: 14 }, parry: true }] },
  assassin: { ...base, id: 'assassin', name: 'Ombre d’os', look: { char: 'Skeleton_Rogue', ...SK, scale: 0.88, right: 'dagger', left: 'dagger', tint: 0x9a8cc0 }, hp: 60, speed: 5.4, r: 0.48, xp: 18, gold: [5, 10], poise: 14, dodge: 0.6, run: 'Running_B',
    atk: [{ id: 'double', anim: 'Dualwield_Melee_Attack_Slice', wind: 0.42, rec: 0.6, cd: 1.5, dmg: 13, max: 2, shape: 'arc', r: 2.1, ang: 2, lunge: 1.6, melee: true, parry: true },
      { id: 'percee', anim: 'Dualwield_Melee_Attack_Chop', wind: 0.6, rec: 0.7, cd: 4, dmg: 19, min: 3, max: 7.5, shape: 'line', r: 7, w: 1.1, lunge: 6.4, melee: true, parry: true }] },
  /** Fantôme du dernier héros tombé : allure et attaques posées par echo.ts. */
  echo: { ...base, id: 'echo', name: 'Ton écho', look: { char: 'Knight', scale: 0.8, head: 0.74 }, hp: 270, speed: 4.3, r: 0.48, xp: 55, gold: [8, 16], poise: 70, dodge: 0.3, walk: 'Walking_A', atk: [] },
  mage: { ...base, id: 'mage', name: 'Nécromant', look: { char: 'Skeleton_Mage', ...SK, right: 'Skeleton_Staff' }, hp: 56, speed: 3.1, r: 0.5, xp: 20, gold: [6, 12], poise: 12, keep: 8, ranged: true,
    atk: [{ id: 'feu', anim: 'Spellcast_Shoot', wind: 0.7, rec: 0.7, cd: 2.4, dmg: 16, max: 13, shape: 'none', proj: { kind: 'fire', n: 1, spread: 0, speed: 9, home: 0.8 }, parry: true, sound: 'cast' },
      { id: 'pilier', anim: 'Spellcast_Raise', wind: 1.05, rec: 0.6, cd: 6, dmg: 22, max: 11, shape: 'circle', at: 'target', r: 2, repeat: 3, gap: 0.3, spread: 2.6, sound: 'cast' },
      { id: 'appel', anim: 'Spellcast_Summon', wind: 1.3, rec: 0.8, cd: 15, dmg: 0, max: 14, shape: 'none', summon: ['minion', 2], sound: 'summon' }] },
  bomber: { ...base, id: 'bomber', name: 'Artificier mort', look: { char: 'Skeleton_Minion', ...SK, scale: 0.92, right: 'smokebomb', tint: 0xe0a080 }, hp: 50, speed: 3.6, r: 0.52, xp: 16, gold: [4, 10], poise: 12, keep: 5.5, ranged: true,
    atk: [{ id: 'lancer', anim: 'Throw', wind: 0.7, rec: 0.8, cd: 2.8, dmg: 20, max: 9.5, shape: 'circle', at: 'target', r: 2.2, proj: { kind: 'bomb', n: 1, spread: 0, speed: 0 }, sound: 'fuse' },
      { id: 'poser', anim: 'Interact', wind: 0.4, rec: 0.4, cd: 6, dmg: 0, max: 5, shape: 'none', bomb: 1 }] },
  ghost: { ...base, id: 'ghost', name: 'Fantôme du réseau', look: { char: '', scale: 1, head: 1 }, hp: 38, speed: 3.2, r: 0.5, xp: 12, gold: [2, 7], poise: 999, phase: true, height: 1.9,
    atk: [{ id: 'cri', anim: '', wind: 0.6, rec: 0.7, cd: 1.7, dmg: 13, max: 2, shape: 'circle', at: 'self', r: 2.2, melee: true, parry: true }] },
  golem: { ...base, id: 'golem', name: 'Golem de roche', look: { char: '', scale: 1, head: 1 }, hp: 230, speed: 2.4, r: 1, xp: 45, gold: [14, 26], poise: 160, armor: 0.2, height: 3.1,
    atk: [{ id: 'poing', anim: 'slam', wind: 0.95, rec: 0.9, cd: 2, dmg: 30, max: 3.4, shape: 'circle', at: 'front', r: 2.5, melee: true, knock: 10, shock: true },
      { id: 'roc', anim: 'throw', wind: 1, rec: 0.9, cd: 5, dmg: 24, min: 4, max: 13, shape: 'line', r: 12, w: 1.1, proj: { kind: 'rock', n: 1, spread: 0, speed: 12 } }] },
  mimic: { ...base, id: 'mimic', name: 'Mimic', look: { char: '', scale: 1, head: 1 }, hp: 150, speed: 4.4, r: 0.75, xp: 40, gold: [30, 60], poise: 60, height: 1.5,
    atk: [{ id: 'morsure', anim: 'bite', wind: 0.5, rec: 0.6, cd: 1.1, dmg: 20, max: 2.6, shape: 'arc', r: 2.6, ang: 1.4, lunge: 2.2, melee: true, parry: true }] },

  gelee: { ...base, id: 'gelee', name: 'Gelée vorace', look: { char: '', scale: 1, head: 1 }, hp: 74, speed: 3.1, r: 0.66, xp: 14, gold: [4, 9], poise: 30, height: 1.35,
    atk: [{ id: 'gifle', anim: 'gifle', wind: 0.62, rec: 0.6, cd: 1.5, dmg: 13, max: 2.2, shape: 'arc', r: 2.2, ang: 1.8, lunge: 1.3, melee: true, parry: true },
      { id: 'bond', anim: 'bond', wind: 0.85, rec: 0.75, cd: 3.4, dmg: 17, min: 2.4, max: 6, shape: 'circle', at: 'target', r: 1.7, leap: true, melee: true, parry: true }] },
  gelette: { ...base, id: 'gelette', name: 'Gelette', look: { char: '', scale: 0.56, head: 1 }, hp: 20, speed: 4.4, r: 0.4, xp: 5, gold: [1, 3], poise: 8, height: 0.8,
    atk: [{ id: 'bond', anim: 'bond', wind: 0.6, rec: 0.6, cd: 1.7, dmg: 8, max: 3.6, shape: 'circle', at: 'target', r: 1.1, leap: true, melee: true, parry: true }] },
  araignee: { ...base, id: 'araignee', name: 'Tisseuse', look: { char: '', scale: 1, head: 1 }, hp: 58, speed: 5, r: 0.62, xp: 17, gold: [4, 9], poise: 18, height: 1.05, dodge: 0.25,
    atk: [{ id: 'morsure', anim: 'morsure', wind: 0.5, rec: 0.55, cd: 1.3, dmg: 14, max: 2.1, shape: 'arc', r: 2.2, ang: 1.3, lunge: 1.6, melee: true, parry: true },
      { id: 'saut', anim: 'bond', wind: 0.65, rec: 0.7, cd: 5, dmg: 18, min: 3, max: 6.5, shape: 'circle', at: 'target', r: 1.4, leap: true, melee: true, parry: true },
      { id: 'toile', anim: 'toile', wind: 0.75, rec: 0.5, cd: 6.5, dmg: 0, min: 3, max: 9.5, shape: 'circle', at: 'target', r: 1.75 }] },

  voleur: { ...base, id: 'voleur', name: 'Chapardeur', look: { char: 'Rogue_Hooded', scale: 0.66, head: 0.95, left: 'smokebomb', rough: 0.6, metal: 0.1, tint: 0x8fd060 }, hp: 70, speed: 6.1, r: 0.42, xp: 30, gold: [10, 20], poise: 12, idle: 'Idle', walk: 'Walking_A', height: 1.5, atk: [] },
  pose1: { ...base, arena: true, id: 'pose1', name: 'Mèche-Courte', look: { char: 'Skeleton_Rogue', ...SK, left: 'smokebomb', tint: 0xff8a6a }, hp: 100, speed: 4, r: 0.42, xp: 0, gold: [0, 0], poise: 999, atk: [] },
  pose2: { ...base, arena: true, id: 'pose2', name: 'Dame Salpêtre', look: { char: 'Mage', scale: 0.84, head: 0.8, rough: 0.7, metal: 0, left: 'smokebomb', tint: 0x8fe89a }, hp: 100, speed: 4, r: 0.42, xp: 0, gold: [0, 0], poise: 999, idle: 'Idle', walk: 'Walking_A', atk: [] },
  pose3: { ...base, arena: true, id: 'pose3', name: 'Pied-de-Poudre', look: { char: 'Barbarian', scale: 0.86, head: 0.8, rough: 0.7, metal: 0, left: 'smokebomb', tint: 0x7ab8ff }, hp: 100, speed: 4, r: 0.42, xp: 0, gold: [0, 0], poise: 999, idle: 'Idle', walk: 'Walking_A', atk: [] },
  rival: { ...base, id: 'rival', name: 'Bombardier Noir', title: 'Le Rival', look: { char: 'Rogue_Hooded', scale: 0.86, head: 0.78, right: 'dagger', left: 'smokebomb', rough: 0.5, metal: 0.2, tint: 0x6a4a78 }, hp: 380, speed: 5.2, r: 0.5, xp: 70, gold: [45, 65], poise: 95, dodge: 0.6, idle: 'Idle_Combat', walk: 'Walking_A',
    atk: [{ id: 'entaille', anim: '1H_Melee_Attack_Slice_Diagonal', wind: 0.45, rec: 0.5, cd: 1.5, dmg: 13, max: 2.2, shape: 'arc', r: 2.4, ang: 1.8, lunge: 2, melee: true, parry: true },
      { id: 'piege', anim: 'Interact', wind: 0.32, rec: 0.25, cd: 3.2, dmg: 0, max: 5, shape: 'none', bomb: 3, w8: 2 },
      { id: 'lancer', anim: 'Throw', wind: 0.55, rec: 0.45, cd: 4.2, dmg: 0, min: 4, max: 12, shape: 'none', at: 'target', bomb: 2, w8: 2 },
      { id: 'fumee', anim: 'Interact', wind: 0.3, rec: 0.2, cd: 10, dmg: 0, min: 6, max: 14, shape: 'none', teleport: true }] },
  capitaine: { ...base, id: 'capitaine', name: 'Capitaine Rouille', title: 'Gardien des caves', boss: true, look: { char: 'Skeleton_Warrior', scale: 1.42, head: 0.8, right: 'axe_2handed', rough: 0.5, metal: 0.4, tint: 0xffd2b0 }, hp: 780, speed: 3.6, r: 0.9, xp: 120, gold: [90, 120], poise: 220, idle: '2H_Melee_Idle', height: 3.2,
    quote: ['Encore un étudiant en retard.', 'La cave est à moi !'],
    atk: [{ id: 'fauche', anim: '2H_Melee_Attack_Slice', wind: 0.75, rec: 0.7, cd: 1.2, dmg: 22, max: 3.4, shape: 'arc', r: 3.7, ang: 2.3, lunge: 1.5, melee: true, parry: true, w8: 3 },
      { id: 'marteau', anim: '2H_Melee_Attack_Chop', wind: 1.05, rec: 1, cd: 3.4, dmg: 32, max: 4.4, shape: 'circle', at: 'front', r: 2.8, melee: true, shock: true, knock: 10, w8: 2 },
      { id: 'charge', anim: '2H_Melee_Attack_Stab', wind: 0.9, rec: 0.9, cd: 6, dmg: 28, min: 4, max: 11, shape: 'line', r: 9.5, w: 1.9, lunge: 9, melee: true, parry: true, knock: 9, w8: 3 },
      { id: 'toupie', anim: '2H_Melee_Attack_Spinning', wind: 0.8, rec: 1.1, cd: 9, dmg: 18, max: 5, shape: 'circle', at: 'self', r: 3.7, repeat: 3, gap: 0.5, melee: true, phase: 1, w8: 2 },
      { id: 'garde', anim: 'Taunt', wind: 0.9, rec: 0.4, cd: 22, dmg: 0, max: 20, shape: 'none', summon: ['minion', 3], phase: 1, sound: 'summon', w8: 3 }] },
  fossoyeur: { ...base, id: 'fossoyeur', name: 'Le Fossoyeur', title: 'Celui qui ne dort jamais', boss: true, look: { char: 'Skeleton_Mage', scale: 1.38, head: 0.85, right: 'Skeleton_Staff', tint: 0xa8e0b0 }, hp: 1150, speed: 3.4, r: 0.8, xp: 190, gold: [120, 160], poise: 220, keep: 6, height: 3.3,
    quote: ['J’ai déjà creusé la tienne.', 'Debout, mes chers disparus !'],
    atk: [{ id: 'crane', anim: 'Spellcast_Shoot', wind: 0.65, rec: 0.5, cd: 1.6, dmg: 18, max: 15, shape: 'none', proj: { kind: 'skull', n: 3, spread: 0.35, speed: 9, home: 1.1 }, parry: true, sound: 'cast', w8: 3 },
      { id: 'faux', anim: '2H_Melee_Attack_Slice', wind: 0.65, rec: 0.7, cd: 1.6, dmg: 24, max: 3.4, shape: 'arc', r: 3.6, ang: 2.6, lunge: 1, melee: true, parry: true, w8: 5 },
      { id: 'tombes', anim: 'Spellcast_Raise', wind: 1, rec: 0.7, cd: 6, dmg: 26, max: 14, shape: 'circle', at: 'target', r: 2, repeat: 6, gap: 0.24, spread: 5, sound: 'cast', w8: 3 },
      { id: 'lever', anim: 'Spellcast_Summon', wind: 1.3, rec: 0.8, cd: 17, dmg: 0, max: 20, shape: 'none', summon: ['minion', 3], sound: 'summon', w8: 3 },
      { id: 'roue', anim: 'Spellcasting', wind: 0.9, rec: 1, cd: 11, dmg: 15, max: 16, shape: 'none', proj: { kind: 'skull', n: 10, spread: 0, speed: 6.5, ring: true, waves: 3, gap: 0.45, spin: 0.3 }, phase: 1, sound: 'cast', w8: 3 },
      { id: 'brume', anim: 'Use_Item', wind: 0.5, rec: 0.3, cd: 8, dmg: 0, max: 5, shape: 'none', teleport: true, w8: 2 }] },
  golemroi: { ...base, id: 'golemroi', name: 'Enclume, le Golem de forge', title: 'Le marteau sous la montagne', boss: true, look: { char: '', scale: 1.6, head: 1 }, hp: 2150, speed: 2.8, r: 1.6, xp: 280, gold: [160, 210], poise: 420, armor: 0.15, height: 5, tint: 0xff5a18,
    quote: ['CLANG.', 'CLANG ! CLANG !'],
    atk: [{ id: 'poing', anim: 'slam', wind: 0.95, rec: 0.8, cd: 1.6, dmg: 32, max: 5, shape: 'circle', at: 'front', r: 3.3, melee: true, knock: 11, shock: true, w8: 3 },
      { id: 'seisme', anim: 'slam', wind: 1.2, rec: 1, cd: 7, dmg: 28, max: 12, shape: 'ring', at: 'self', r: 11, shock: true, w8: 3 },
      { id: 'rocs', anim: 'throw', wind: 0.9, rec: 0.8, cd: 4.5, dmg: 24, min: 4.5, max: 16, shape: 'none', proj: { kind: 'rock', n: 3, spread: 0.42, speed: 12 }, w8: 4 },
      { id: 'eruption', anim: 'roar', wind: 1, rec: 0.9, cd: 9, dmg: 26, max: 16, shape: 'circle', at: 'target', r: 2.3, repeat: 8, gap: 0.2, spread: 6.5, phase: 1, sound: 'roar', w8: 4 },
      { id: 'charge', anim: 'roar', wind: 1.1, rec: 1.2, cd: 10, dmg: 36, min: 5, max: 15, shape: 'line', r: 13, w: 3, lunge: 12, melee: true, knock: 13, phase: 1, w8: 3 }] },
  archiviste: { ...base, id: 'archiviste', name: 'L’Archiviste', title: 'Correcteur des copies perdues', boss: true, look: { char: 'Skeleton_Mage', scale: 1.4, head: 0.85, right: 'spellbook_open', left: 'wand', tint: 0x9fc0ff }, hp: 2500, speed: 4, r: 0.8, xp: 380, gold: [200, 260], poise: 260, keep: 7.5, height: 3.3,
    quote: ['Zéro. À refaire.', 'Hors sujet !'],
    atk: [{ id: 'trait', anim: 'Spellcast_Shoot', wind: 0.5, rec: 0.35, cd: 0.9, dmg: 17, max: 16, shape: 'none', proj: { kind: 'arcane', n: 5, spread: 0.7, speed: 11 }, parry: true, sound: 'cast', w8: 3 },
      { id: 'spirale', anim: 'Spellcasting', wind: 0.8, rec: 0.9, cd: 8, dmg: 15, max: 18, shape: 'none', proj: { kind: 'arcane', n: 5, spread: 0, speed: 7, ring: true, waves: 9, gap: 0.16, spin: 0.21 }, sound: 'cast', w8: 3 },
      { id: 'saut', anim: 'Use_Item', wind: 0.3, rec: 0.1, cd: 4.5, dmg: 0, max: 6, shape: 'none', teleport: true, w8: 6 },
      { id: 'eclairs', anim: 'Spellcast_Raise', wind: 0.9, rec: 0.6, cd: 7, dmg: 26, max: 18, shape: 'circle', at: 'target', r: 1.9, repeat: 7, gap: 0.18, spread: 4.5, sound: 'cast', w8: 3 },
      { id: 'rature', anim: 'Spellcast_Long', wind: 1.15, rec: 0.8, cd: 9, dmg: 34, max: 18, shape: 'line', r: 20, w: 2.2, phase: 1, sound: 'cast', w8: 4 },
      { id: 'assistants', anim: 'Spellcast_Summon', wind: 1.2, rec: 0.6, cd: 20, dmg: 0, max: 20, shape: 'none', summon: ['assassin', 2], phase: 1, sound: 'summon', w8: 3 }] },
  // Gardiens alternatifs : chaque étage tire l'un des deux à chaque partie.
  mechefolle: { ...base, id: 'mechefolle', name: 'Mèche-Folle', title: 'Il a perdu ses sourcils, pas ses bombes', boss: true, look: { char: 'Rogue_Hooded', scale: 1.34, head: 0.82, right: 'axe_1handed', left: 'smokebomb', tint: 0xff9a62, rough: 0.6 }, hp: 700, speed: 4.6, r: 0.75, xp: 120, gold: [90, 120], poise: 200, keep: 5.5, height: 3,
    quote: ['Bouge pas, ça va faire du bruit !', 'Trois, deux, un... raté. Je recommence.'],
    atk: [{ id: 'jet', anim: 'Throw', wind: 0.6, rec: 0.5, cd: 2.6, dmg: 0, min: 2.5, max: 13, shape: 'none', at: 'target', bomb: 2, bn: 2, spread: 2.6, w8: 4 },
      { id: 'hachette', anim: '1H_Melee_Attack_Chop', wind: 0.6, rec: 0.7, cd: 1.3, dmg: 20, max: 2.9, shape: 'arc', r: 3.1, ang: 1.9, lunge: 1.5, melee: true, parry: true, w8: 5 },
      { id: 'ruee', anim: '1H_Melee_Attack_Stab', wind: 0.75, rec: 0.9, cd: 6, dmg: 24, min: 4, max: 10, shape: 'line', r: 8.5, w: 1.7, lunge: 8, melee: true, parry: true, knock: 8, w8: 2 },
      { id: 'couronne', anim: 'Spellcast_Raise', wind: 0.8, rec: 0.9, cd: 11, dmg: 0, max: 9, shape: 'none', bomb: 2, bn: 6, spread: 4.2, phase: 1, w8: 3 },
      { id: 'grele', anim: 'Throw', wind: 0.9, rec: 0.9, cd: 9, dmg: 0, min: 3, max: 14, shape: 'none', at: 'target', bomb: 2, bn: 4, spread: 4.4, phase: 2, w8: 4 },
      { id: 'fumee', anim: 'Interact', wind: 0.35, rec: 0.2, cd: 8, dmg: 0, max: 4.5, shape: 'none', teleport: true, w8: 3 }] },
  cendre: { ...base, id: 'cendre', name: 'Cendre et Givre', title: 'Deux sœurs, une seule vie', boss: true, twin: 'givre', look: { char: 'Rogue_Hooded', scale: 1.24, head: 0.8, right: 'dagger', left: 'dagger', tint: 0xff7050, rough: 0.55 }, hp: 1250, speed: 4.9, r: 0.7, xp: 190, gold: [120, 160], poise: 300, tint: 0xff6a30, height: 2.9,
    quote: ['Tu la touches, je saigne.', 'À gauche, ma sœur. Je prends la gorge.'],
    atk: [{ id: 'ciseaux', anim: 'Dualwield_Melee_Attack_Slice', wind: 0.55, rec: 0.7, cd: 1.5, dmg: 18, max: 2.8, shape: 'arc', r: 3, ang: 2, lunge: 1.8, melee: true, parry: true, w8: 4 },
      { id: 'bond', anim: 'Dualwield_Melee_Attack_Chop', wind: 0.8, rec: 0.9, cd: 5.5, dmg: 24, min: 3.5, max: 9, shape: 'circle', at: 'target', r: 2.3, leap: true, melee: true, w8: 3 },
      { id: 'sillage', anim: '1H_Melee_Attack_Stab', wind: 0.7, rec: 0.8, cd: 7, dmg: 22, min: 4, max: 10, shape: 'line', r: 9, w: 1.6, lunge: 8.5, melee: true, parry: true, w8: 3 },
      { id: 'brasier', anim: 'Spellcast_Raise', wind: 0.9, rec: 0.8, cd: 10, dmg: 20, max: 12, shape: 'circle', at: 'target', r: 1.8, repeat: 4, gap: 0.3, spread: 3.6, phase: 1, sound: 'fire', w8: 3 }] },
  givre: { ...base, id: 'givre', name: 'Givre', title: 'Sœur de Cendre', boss: true, look: { char: 'Mage', scale: 1.24, head: 0.8, right: 'wand', tint: 0x90c8ff, rough: 0.5 }, hp: 1250, speed: 3.8, r: 0.7, xp: 0, gold: [0, 0], poise: 300, keep: 7.5, tint: 0x80c8ff, height: 3,
    quote: ['Ne bouge plus.'],
    atk: [{ id: 'eclats', anim: 'Spellcast_Shoot', wind: 0.65, rec: 0.6, cd: 2.4, dmg: 15, max: 15, shape: 'none', proj: { kind: 'arcane', n: 3, spread: 0.4, speed: 9.5 }, parry: true, sound: 'ice', w8: 4 },
      { id: 'pointes', anim: 'Spellcast_Raise', wind: 0.95, rec: 0.7, cd: 7, dmg: 20, max: 14, shape: 'line', r: 13, w: 1.8, sound: 'ice', w8: 3 },
      { id: 'cercle', anim: 'Spellcasting', wind: 0.9, rec: 0.9, cd: 12, dmg: 14, max: 14, shape: 'none', proj: { kind: 'arcane', n: 9, spread: 0, speed: 6, ring: true, waves: 2, gap: 0.6, spin: 0.35 }, phase: 1, sound: 'ice', w8: 3 },
      { id: 'pas', anim: 'Use_Item', wind: 0.35, rec: 0.2, cd: 7, dmg: 0, max: 4, shape: 'none', teleport: true, w8: 5 }] },
  brasea: { ...base, id: 'brasea', name: 'Braséa', title: 'La forge s’est levée', boss: true, look: { char: 'Mage', scale: 1.46, head: 0.82, right: 'staff', tint: 0xff7a4a, rough: 0.45, metal: 0.25 }, hp: 1950, speed: 3.6, r: 0.8, xp: 280, gold: [160, 210], poise: 260, keep: 6.5, tint: 0xff5a18, height: 3.5,
    quote: ['Tu tiens combien de degrés ?', 'Tout ce qui entre ici finit en lingot.'],
    atk: [{ id: 'gerbe', anim: 'Spellcast_Shoot', wind: 0.6, rec: 0.5, cd: 1.6, dmg: 19, max: 15, shape: 'none', proj: { kind: 'fire', n: 5, spread: 0.85, speed: 9.5 }, parry: true, sound: 'fire', w8: 3 },
      { id: 'souffle', anim: '2H_Melee_Attack_Slice', wind: 0.6, rec: 0.7, cd: 2.2, dmg: 26, max: 3.6, shape: 'arc', r: 4, ang: 2.4, melee: true, knock: 10, sound: 'fire', w8: 5 },
      { id: 'coulee', anim: 'Spellcast_Long', wind: 1, rec: 0.7, cd: 7, dmg: 30, max: 17, shape: 'line', r: 18, w: 2.4, sound: 'fire', w8: 3 },
      { id: 'meteores', anim: 'Spellcast_Raise', wind: 1, rec: 0.8, cd: 8, dmg: 27, max: 16, shape: 'circle', at: 'target', r: 2.1, repeat: 7, gap: 0.22, spread: 5, sound: 'fire', w8: 3 },
      { id: 'marees', anim: '2H_Melee_Attack_Chop', wind: 1.1, rec: 1, cd: 11, dmg: 24, max: 12, shape: 'ring', r: 12, repeat: 3, gap: 0.85, phase: 1, w8: 3 },
      { id: 'apprentis', anim: 'Spellcast_Summon', wind: 1.2, rec: 0.7, cd: 24, dmg: 0, max: 20, shape: 'none', summon: ['bomber', 2], phase: 1, sound: 'summon', w8: 2 },
      { id: 'etincelle', anim: 'Use_Item', wind: 0.4, rec: 0.2, cd: 9, dmg: 0, max: 4, shape: 'none', teleport: true, w8: 3 }] },
  octet: { ...base, id: 'octet', name: 'Sire Octet', title: 'Le chevalier englouti', boss: true, look: { char: 'Knight', scale: 1.42, head: 0.8, right: 'sword_1handed', left: 'shield_spikes_color', tint: 0x6fa8c4, metal: 0.55, rough: 0.35 }, hp: 2450, speed: 4.3, r: 0.85, xp: 380, gold: [200, 260], poise: 280, tint: 0x70c8ff, idle: 'Idle_Combat', height: 3.2, block: 0.3,
    quote: ['En garde. Pour de vrai, cette fois.', 'Mille ans sous l’eau, et toujours le meilleur.'],
    atk: [{ id: 'taille', anim: '1H_Melee_Attack_Slice_Diagonal', wind: 0.5, rec: 0.45, cd: 0.7, dmg: 23, max: 3.2, shape: 'arc', r: 3.5, ang: 2, lunge: 1.8, melee: true, parry: true, w8: 4 },
      { id: 'revers', anim: '1H_Melee_Attack_Slice_Horizontal', wind: 0.38, rec: 0.6, cd: 2.4, dmg: 20, max: 3, shape: 'arc', r: 3.4, ang: 2.6, lunge: 1.2, melee: true, parry: true, w8: 3 },
      { id: 'estoc', anim: '1H_Melee_Attack_Stab', wind: 0.75, rec: 0.8, cd: 5, dmg: 31, min: 4, max: 11, shape: 'line', r: 10, w: 1.6, lunge: 9.5, melee: true, parry: true, knock: 8, w8: 3 },
      { id: 'heurt', anim: 'Block_Attack', wind: 0.6, rec: 0.7, cd: 6, dmg: 18, max: 2.8, shape: 'circle', at: 'front', r: 2.3, melee: true, knock: 13, w8: 3 },
      { id: 'saut', anim: '1H_Melee_Attack_Jump_Chop', wind: 0.95, rec: 0.9, cd: 8, dmg: 34, min: 4, max: 12, shape: 'circle', at: 'target', r: 3, leap: true, shock: true, melee: true, phase: 1, w8: 3 },
      { id: 'lames', anim: '1H_Melee_Attack_Chop', wind: 0.8, rec: 0.7, cd: 7, dmg: 20, min: 4, max: 16, shape: 'none', proj: { kind: 'arcane', n: 7, spread: 0.9, speed: 10, waves: 2, gap: 0.35 }, parry: true, phase: 1, sound: 'ice', w8: 3 },
      { id: 'maree', anim: 'Spellcast_Raise', wind: 1.1, rec: 0.9, cd: 12, dmg: 24, max: 14, shape: 'ring', r: 12, repeat: 2, gap: 0.8, phase: 2, sound: 'ice', w8: 3 }] },
  // Gardien secret : il n'attend que ceux qui ont réuni les cinq brins de mèche.
  zero: { ...base, id: 'zero', name: 'Zéro', title: 'Le premier poseur de bombes', boss: true, look: { char: 'Rogue_Hooded', scale: 1.5, head: 0.82, right: 'sword_1handed', left: 'smokebomb', tint: 0x4a4258, rough: 0.35, metal: 0.5 }, hp: 5400, speed: 5, r: 0.85, xp: 700, gold: [500, 600], poise: 340, height: 3.4, tint: 0xffb030,
    quote: ['Tu as suivi la mèche jusqu’au bout. Dommage.', 'La toute première bombe, c’était moi.', 'On recommence depuis zéro ?'],
    atk: [{ id: 'taille', anim: '1H_Melee_Attack_Slice_Diagonal', wind: 0.5, rec: 0.4, cd: 0.9, dmg: 28, max: 3.5, shape: 'arc', r: 3.8, ang: 2.2, lunge: 2.4, melee: true, parry: true, w8: 4 },
      { id: 'percee', anim: '1H_Melee_Attack_Stab', wind: 0.65, rec: 0.6, cd: 4.5, dmg: 34, min: 4, max: 12, shape: 'line', r: 10, w: 1.7, lunge: 9.5, melee: true, parry: true, knock: 8, w8: 3 },
      { id: 'semis', anim: 'Throw', wind: 0.55, rec: 0.5, cd: 4, dmg: 0, min: 2.5, max: 15, shape: 'none', at: 'target', bomb: 2, bn: 3, spread: 2.8, w8: 4 },
      { id: 'ronde', anim: 'Spellcast_Raise', wind: 0.8, rec: 0.8, cd: 11, dmg: 0, max: 10, shape: 'none', bomb: 2, bn: 8, spread: 5, phase: 1, w8: 3 },
      { id: 'givre', anim: 'Throw', wind: 0.7, rec: 0.6, cd: 9, dmg: 0, min: 3, max: 15, shape: 'none', at: 'target', bomb: 2, bn: 2, bk: 'givre', spread: 3, phase: 1, w8: 3 },
      { id: 'fumee', anim: 'Interact', wind: 0.35, rec: 0.1, cd: 7, dmg: 0, max: 20, shape: 'none', teleport: true, w8: 3 },
      { id: 'souffle', anim: 'Spellcast_Long', wind: 1.2, rec: 1, cd: 13, dmg: 32, max: 18, shape: 'ring', at: 'self', r: 13, repeat: 3, gap: 0.8, phase: 2, sound: 'roar', w8: 4 },
      { id: 'averse', anim: 'Throw', wind: 0.9, rec: 0.9, cd: 9, dmg: 0, min: 2, max: 16, shape: 'none', at: 'target', bomb: 2, bn: 5, bk: 'grappe', spread: 4.8, phase: 2, w8: 4 }] },
  roi: { ...base, id: 'roi', name: 'Le Roi Fantôme', title: 'Première connexion, dernier souffle', boss: true, look: { char: 'Knight', scale: 1.55, head: 0.82, right: 'sword_2handed_color', tint: 0x8f86c8, metal: 0.55, rough: 0.35 }, hp: 6000, speed: 4.2, r: 0.95, xp: 600, gold: [400, 500], poise: 380, idle: '2H_Melee_Idle', height: 3.5, tint: 0x9a6aff,
    quote: ['Tu veux débrancher le roi ?', 'À genoux devant le réseau !', 'Je… suis… partout !'],
    atk: [{ id: 'fauche', anim: '2H_Melee_Attack_Slice', wind: 0.6, rec: 0.45, cd: 0.8, dmg: 28, max: 3.8, shape: 'arc', r: 4.1, ang: 2.4, lunge: 2, melee: true, parry: true, w8: 4 },
      { id: 'estoc', anim: '2H_Melee_Attack_Stab', wind: 0.7, rec: 0.6, cd: 4, dmg: 34, min: 3.5, max: 12, shape: 'line', r: 10.5, w: 1.8, lunge: 10, melee: true, parry: true, knock: 9, w8: 4 },
      { id: 'sentence', anim: '2H_Melee_Attack_Chop', wind: 1, rec: 0.9, cd: 6, dmg: 40, min: 2, max: 10, shape: 'circle', at: 'target', r: 3.3, leap: true, melee: true, shock: true, knock: 10, w8: 3 },
      { id: 'lames', anim: '2H_Melee_Attack_Spin', wind: 0.7, rec: 0.8, cd: 8, dmg: 20, max: 16, shape: 'none', proj: { kind: 'arcane', n: 12, spread: 0, speed: 8, ring: true, waves: 3, gap: 0.5, spin: 0.13 }, phase: 1, sound: 'cast', w8: 3 },
      { id: 'cour', anim: 'Taunt', wind: 1, rec: 0.5, cd: 24, dmg: 0, max: 20, shape: 'none', summon: ['ghost', 4], phase: 1, sound: 'summon', w8: 3 },
      { id: 'voile', anim: 'Block', wind: 0.35, rec: 0.1, cd: 7, dmg: 0, max: 20, shape: 'none', teleport: true, phase: 1, w8: 3 },
      { id: 'jugement', anim: 'Spellcast_Long', wind: 1.3, rec: 1, cd: 12, dmg: 34, max: 18, shape: 'ring', at: 'self', r: 14, repeat: 3, gap: 0.8, phase: 2, sound: 'roar', w8: 5 },
      { id: 'pluie', anim: 'Spellcast_Raise', wind: 0.9, rec: 0.6, cd: 9, dmg: 28, max: 18, shape: 'circle', at: 'target', r: 2.1, repeat: 12, gap: 0.16, spread: 7, phase: 2, sound: 'cast', w8: 4 }] },
};

export interface Affix { id: string; name: string; color: number; hp: number; speed: number; dmg: number; }
/** Second gardien possible de chaque étage (le dernier reste le Roi). */
export const ALT_BOSS: Record<string, string> = { capitaine: 'mechefolle', fossoyeur: 'cendre', golemroi: 'brasea', archiviste: 'octet' };
export const AFFIXES: Affix[] = [
  { id: 'rapide', name: 'Véloce', color: 0xffe060, hp: 1.6, speed: 1.35, dmg: 1.1 }, { id: 'explosif', name: 'Explosif', color: 0xff6a20, hp: 1.8, speed: 1, dmg: 1.2 },
  { id: 'vampire', name: 'Vampire', color: 0xff3050, hp: 2, speed: 1.05, dmg: 1.2 }, { id: 'gele', name: 'Gelé', color: 0x70d0ff, hp: 2.1, speed: 0.95, dmg: 1.15 }, { id: 'colosse', name: 'Colossal', color: 0xc0a080, hp: 3, speed: 0.85, dmg: 1.4 },
  { id: 'protecteur', name: 'Protecteur', color: 0xffe0a0, hp: 1.9, speed: 0.95, dmg: 1 }, { id: 'orageux', name: 'Orageux', color: 0x9a80ff, hp: 1.8, speed: 1, dmg: 1 },
  { id: 'ardent', name: 'Ardent', color: 0xff5020, hp: 1.8, speed: 1.1, dmg: 1 }, { id: 'multiple', name: 'Multiple', color: 0x70e080, hp: 1.7, speed: 1, dmg: 1 },
  { id: 'bombardier', name: 'Bombardier', color: 0xffa040, hp: 1.8, speed: 1.05, dmg: 1 },
];
