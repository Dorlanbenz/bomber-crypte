/** Mémoire de l'histoire : elle voyage dans la partie (`Run.story`) et se range à part des donjons libres. */
import { HEROES, type Mods } from '../data/items.ts';
import { newRun, type Run } from '../game/run.ts';
import { ZONES, type ZoneId } from './zones.ts';

export interface Contract { zone: ZoneId; kind: 'chasse' | 'gardien' | 'cueillette' | 'defense'; n: number; k: number; foe?: string; mod?: string; title: string; gold: number; rep: number; }
export interface Story {
  v: 1;
  /** Avancée du récit : numéro de l'étape dans `STEPS`, et chapitre qui en découle. */
  step: number; ch: number; zone: ZoneId; seen: string[]; flags: Record<string, number>;
  /** Renommée à la guilde, rang d'Étincelle (0 F … 5 S), mèches récoltées par la moisson. */
  rep: number; spark: number; moisson: number;
  /** Quêtes des habitants : progression, ou -1 une fois rendues. */
  quests: Record<string, number>; bag: Record<string, number>; pages: number[]; works: string[];
  trips: number; deaths: number; contract?: Contract; contracts?: Contract[]; done: number;
  /** Soupe avalée avant de partir, et recettes déjà goûtées. */
  meal?: string; recipes?: string[];
  /** Expérience gagnée pendant une scène, versée quand elle finit (ou au retour, si le jeu a été fermé avant). */
  due?: number;
}
/** Dans la salle machine et au bureau des transferts, on porte encore son sweat. */
export const civil = (s: Story): boolean => !s.flags.form || s.zone === 'bureau' || s.zone === 'salle';
export const newStory = (): Story => ({ v: 1, step: 0, ch: 0, zone: 'salle', seen: [], flags: {}, rep: 0, spark: 0, moisson: 0, quests: {}, bag: {}, pages: [], works: [], trips: 0, deaths: 0, done: 0 });

import { QUESTS } from './folk.ts';
import { meal } from './soupe.ts';
const KEY = 'bomber-crypte.story';
export const saveStory = (r: Run): void => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* stockage indisponible */ } };
export function loadStory(): Run | null { try { const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null; return r && r.v === 1 && r.story?.v === 1 && HEROES[r.hero] && ZONES[r.story.zone] && r.story.step >= 0 && r.story.seen ? r : null; } catch { return null; } }
export const clearStory = (): void => { try { localStorage.removeItem(KEY); } catch { /* rien */ } };

/** On part de rien : ni améliorations du Sanctuaire, ni or, ni potion. */
export function startStory(seed: number): Run { const r = newRun('artificier', 1, seed, {}); r.story = newStory(); bare(r); return r; }
export function bare(r: Run): void { r.gold = 0; r.pots = [1, 0]; r.weapons[0].rarity = 0; r.weapons[0].up = 0; }

export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'] as const;
export const REP = [0, 40, 110, 210, 340, 500, 720];
export const rankOf = (rep: number): number => { let k = 0; while (k < 6 && rep >= REP[k + 1]) k++; return k; };

/** Matières ramassées dehors, échangées au village. */
export const BAG: Record<string, { name: string; icon: string; col: string }> = {
  gelee: { name: 'Gelée fraîche', icon: '🫙', col: '#7ad06a' }, champi: { name: 'Champignon lanterne', icon: '🌿', col: '#ffb060' }, miel: { name: 'Cire dorée', icon: '🕯', col: '#ffd070' }, os: { name: 'Os sculpté', icon: '🦴', col: '#e8dcc0' }, fer: { name: 'Fer noir', icon: '⛏', col: '#a8b4c8' }, cendre: { name: 'Cendre tiède', icon: '♨', col: '#c89a8a' },
};
export const ZONE_BAG: Partial<Record<ZoneId, string>> = { pre: 'gelee', caves: 'os', bois: 'champi', catacombes: 'os', forges: 'fer', biblio: 'miel', landes: 'cendre', trone: 'cendre' };

/** Chantiers du village : de l'or et des matières contre un vrai bonus, visible sur la place. */
export interface Work { id: string; name: string; text: string; gold: number; need: Record<string, number>; ch: number; mods: Mods; who: string; }
export const WORKS: Work[] = [
  { id: 'soupe', name: 'La soupe de gelée', text: '+25 vie, pour toujours. Le goût aussi.', gold: 40, need: { gelee: 4 }, ch: 1, mods: { hp: 25 }, who: 'melisse' },
  { id: 'enclume', name: 'Une enclume neuve', text: '+8 % de dégâts.', gold: 90, need: { os: 5 }, ch: 1, mods: { dmg: 0.08 }, who: 'forge' },
  { id: 'sac', name: 'Un sac qui ne fuit plus', text: 'Une bombe de plus.', gold: 120, need: { champi: 4, gelee: 2 }, ch: 2, mods: { bombMax: 1 }, who: 'perle' },
  { id: 'ruches', name: 'Six ruches de plus', text: '+0,5 vie par seconde.', gold: 140, need: { champi: 6 }, ch: 2, mods: { hpRegen: 0.5 }, who: 'melisse' },
  { id: 'cloche', name: 'La cloche de la place', text: 'Chaque ennemi vaincu rend 2 points de vie.', gold: 200, need: { fer: 5 }, ch: 3, mods: { killHeal: 2 }, who: 'forge' },
  { id: 'bottes', name: 'Des bottes de messager', text: '+8 % de vitesse, une esquive de plus.', gold: 260, need: { fer: 4, champi: 4 }, ch: 3, mods: { speed: 0.08, dodge: 1 }, who: 'yse' },
  { id: 'lentille', name: 'Une loupe de la Bibliothèque', text: '+7 % de critique.', gold: 300, need: { miel: 5 }, ch: 4, mods: { crit: 0.07 }, who: 'fulbert' },
  { id: 'braises', name: 'Le four des mille braises', text: '+15 % de dégâts et de bombes.', gold: 420, need: { cendre: 6, miel: 3 }, ch: 5, mods: { dmg: 0.15, bomb: 0.15 }, who: 'braise' },
];
/** Tout ce que l'histoire ajoute à la fiche du héros, versé dans les pactes pour que `derive` n'ait rien à savoir. */
export function tieIn(r: Run): void {
  const s = r.story; if (!s) return; const m: Mods = { dmg: s.moisson * 0.0015, hp: Math.floor(s.moisson * 0.25) }; r.pacts = [{ n: 'Moisson', d: 'Les mèches que tu as rallumées.', m }, ...WORKS.filter(w => s.works.includes(w.id)).map(w => ({ n: w.name, d: w.text, m: w.mods })), ...QUESTS.filter(q => q.mods && s.quests[q.id] === -1).map(q => ({ n: q.title, d: q.prize, m: q.mods! }))]; const pages = Object.entries(s.flags).reduce((n, [k, v]) => n + (k.startsWith('b_') ? (v >= 60 ? 3 : v >= 20 ? 2 : v >= 5 ? 1 : 0) : 0), 0); if (pages) r.pacts.push({ n: 'Carnet de voyage', d: `${pages} page${pages > 1 ? 's' : ''} : +${(pages * 0.4).toFixed(1).replace('.', ',')} % de dégâts, +${pages * 2} vie.`, m: { dmg: pages * 0.004, hp: pages * 2 } }); const soup = s.meal ? meal(s.meal) : null; if (soup) r.pacts.push(soup);
}
