/** Ce qui reste entre les descentes : âmes, sanctuaire, bestiaire, exploits, crypte du jour. */
import type { HeroId, Mods } from './items.ts';

import type { EchoMark } from '../game/echo.ts';
export interface DailyBest { date: string; hero: HeroId; level: number; time: number; kills: number; won: boolean; }
export interface Meta { v: 1; souls: number; total: number; ups: Record<string, number>; kills: Record<string, number>; done: string[]; wins: number; loop: number; count: Record<string, number>; daily: DailyBest | null; echo?: EchoMark | null; duel?: { beaten: number; time: number; hero: HeroId; diff: number } | null; }
const KEY = 'bomber-crypte.meta';
const fresh = (): Meta => ({ v: 1, souls: 0, total: 0, ups: {}, kills: {}, done: [], wins: 0, loop: 0, count: {}, daily: null });
let M: Meta | null = null;
export function meta(): Meta { if (!M) { try { M = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Meta }; } catch { M = fresh(); } } return M; }
export function saveMeta(): void { try { localStorage.setItem(KEY, JSON.stringify(meta())); } catch { /* stockage indisponible */ } }
export function addSouls(n: number): void { const m = meta(); m.souls += n; m.total += n; saveMeta(); }

export interface Upgrade { id: string; icon: string; name: string; text: string; max: number; cost: number; mods?: Mods; }
/** Sanctuaire : améliorations permanentes. Le prix monte à chaque rang. */
export const UPGRADES: Upgrade[] = [
  { id: 'vigueur', icon: '❤️', name: 'Vigueur', text: '+8 points de vie par rang.', max: 5, cost: 20, mods: { hp: 8 } },
  { id: 'fureur', icon: '⚔️', name: 'Fureur', text: '+3 % de dégâts par rang.', max: 5, cost: 25, mods: { dmg: 0.03 } },
  { id: 'poudre', icon: '💣', name: 'Poudre noire', text: 'Bombes +7 % par rang.', max: 5, cost: 20, mods: { bomb: 0.07 } },
  { id: 'esprit', icon: '🔮', name: 'Esprit clair', text: '+6 de mana, compétences +2 % par rang.', max: 5, cost: 20, mods: { mana: 6, skill: 0.02 } },
  { id: 'bourse', icon: '🪙', name: 'Bourse du mort', text: 'Départ avec 45 pièces par rang.', max: 3, cost: 20 },
  { id: 'fioles', icon: '🧪', name: 'Fioles de voyage', text: 'Une potion de vie de plus au départ.', max: 2, cost: 30 },
  { id: 'destin', icon: '✨', name: 'Main du destin', text: 'Chance +5 % par rang : meilleur butin.', max: 3, cost: 35, mods: { luck: 0.05 } },
  { id: 'arsenal', icon: '🗡️', name: 'Arsenal', text: 'Arme de départ de meilleure qualité.', max: 2, cost: 50 },
];
export const upCost = (u: Upgrade): number => u.cost * ((meta().ups[u.id] ?? 0) + 1);
export function buyUpgrade(id: string): boolean { const u = UPGRADES.find(q => q.id === id), m = meta(); if (!u || (m.ups[id] ?? 0) >= u.max || m.souls < upCost(u)) return false; m.souls -= upCost(u); m.ups[id] = (m.ups[id] ?? 0) + 1; saveMeta(); return true; }

export interface Oath { id: string; icon: string; name: string; text: string; }
/** Serments : des règles plus dures, choisies avant de descendre. Chacun rapporte +20 % d'or, +10 % d'expérience et +25 % d'âmes. */
export const OATHS: Oath[] = [
  { id: 'verre', icon: '💔', name: 'Verre', text: 'Tu subis 40 % de dégâts en plus.' },
  { id: 'legion', icon: '💀', name: 'Légion', text: 'Un tiers d’ennemis en plus.' },
  { id: 'hate', icon: '💨', name: 'Hâte', text: 'Les ennemis sont 18 % plus rapides.' },
  { id: 'soif', icon: '🧪', name: 'Soif', text: 'Les potions rendent moitié moins.' },
  { id: 'poudriere', icon: '💣', name: 'Poudrière', text: 'Un ennemi sur trois lâche une bombe en mourant.' },
  { id: 'noblesse', icon: '👑', name: 'Noblesse', text: 'Trois fois plus d’élites.' },
];

export interface Feat { id: string; icon: string; name: string; text: string; souls: number; need: number; key: string; }
/** Exploits : `key` pointe dans les compteurs de `Meta.count`. */
export const FEATS: Feat[] = [
  { id: 'sang', icon: '🦴', name: 'Fossoyeur', text: 'Vaincre 100 ennemis.', souls: 20, need: 100, key: 'kills' },
  { id: 'sang2', icon: '💀', name: 'Fléau des os', text: 'Vaincre 500 ennemis.', souls: 60, need: 500, key: 'kills' },
  { id: 'parade', icon: '🛡️', name: 'Mur vivant', text: 'Réussir 30 parades.', souls: 25, need: 30, key: 'parries' },
  { id: 'vent', icon: '💨', name: 'Insaisissable', text: 'Réussir 30 esquives parfaites.', souls: 25, need: 30, key: 'perfects' },
  { id: 'duel3', icon: '🥉', name: 'Prétendant', text: 'Vaincre trois gardiens d’affilée dans le défi.', souls: 30, need: 1, key: 'duel3' },
  { id: 'arene', icon: '💣', name: 'Roi de la poudre', text: 'Gagner un match dans l’arène des bombes.', souls: 40, need: 1, key: 'arene' },
  { id: 'zero', icon: '🧵', name: 'Depuis zéro', text: 'Réunir cinq brins de mèche et vaincre ce qu’ils réveillent.', souls: 150, need: 1, key: 'zero' },
  { id: 'duel9', icon: '👑', name: 'Seul au sommet', text: 'Terminer le défi des gardiens.', souls: 120, need: 1, key: 'duel9' },
  { id: 'coffres', icon: '🗝️', name: 'Pilleur', text: 'Ouvrir 40 coffres.', souls: 25, need: 40, key: 'chests' },
  { id: 'secrets', icon: '🧱', name: 'Oreille aux murs', text: 'Trouver 10 passages secrets.', souls: 30, need: 10, key: 'secrets' },
  { id: 'echo', icon: '👻', name: 'Face à soi', text: 'Vaincre l’écho de ton dernier héros.', souls: 25, need: 1, key: 'echo' },
  { id: 'legende', icon: '🌟', name: 'Porteur de légende', text: 'Tenir une arme légendaire.', souls: 30, need: 1, key: 'legend' },
  { id: 'ratelier', icon: '⚔️', name: 'Râtelier complet', text: 'Tenir les dix armes légendaires.', souls: 120, need: 10, key: 'legend' },
  { id: 'duo', icon: '🔗', name: 'Alchimiste', text: 'Former 5 alliances de reliques.', souls: 35, need: 5, key: 'duos' },
  { id: 'fureur', icon: '🌟', name: 'Hors de soi', text: 'Déchaîner 10 fureurs.', souls: 30, need: 10, key: 'furies' },
  { id: 'voleur', icon: '🪙', name: 'Au voleur !', text: 'Rattraper 5 Chapardeurs.', souls: 30, need: 5, key: 'thief' },
  { id: 'calin', icon: '🐾', name: 'Main tendre', text: 'Caresser ton familier sur 10 étages différents.', souls: 25, need: 10, key: 'pet' },
  { id: 'causeur', icon: '💬', name: 'Oreille attentive', text: 'Faire 8 rencontres dans les salles.', souls: 30, need: 8, key: 'meets' },
  { id: 'sang', icon: '🩸', name: 'Donneur universel', text: 'Faire dix offrandes à l’autel de sang.', souls: 30, need: 10, key: 'blood' },
  { id: 'filons', icon: '⛏️', name: 'Mineur de fond', text: 'Ouvrir 12 filons à la bombe.', souls: 25, need: 12, key: 'veins' },
  { id: 'srang', icon: '🏅', name: 'Mention très bien', text: 'Obtenir trois fois la note S.', souls: 60, need: 3, key: 'srank' },
  { id: 'grace', icon: '🗡️', name: 'Bourreau', text: 'Porter 25 coups de grâce.', souls: 30, need: 25, key: 'graces' },
  { id: 'triple', icon: '💥', name: 'Grand nettoyage', text: 'Vaincre 4 ennemis avec une seule bombe.', souls: 30, need: 1, key: 'quad' },
  { id: 'maudit', icon: '☠️', name: 'Sans regret', text: 'Lever 3 malédictions de coffre.', souls: 30, need: 3, key: 'curses' },
  { id: 'gong', icon: '⏳', name: 'Premier sang', text: 'Finir une épreuve du gong en or.', souls: 30, need: 1, key: 'gold' },
  { id: 'sceaux', icon: '🔥', name: 'Maître artificier', text: 'Ouvrir 3 salles des sceaux.', souls: 30, need: 3, key: 'seals' },
  { id: 'ami', icon: '⛓️', name: 'Personne derrière', text: 'Libérer 3 prisonniers.', souls: 30, need: 3, key: 'freed' },
  { id: 'intact', icon: '✨', name: 'Intouchable', text: 'Vaincre un boss sans être touché.', souls: 50, need: 1, key: 'flawless' },
  { id: 'rival', icon: '🎭', name: 'Sans rancune', text: 'Vaincre le Bombardier Noir pour de bon.', souls: 40, need: 1, key: 'rival' },
  { id: 'roi', icon: '👑', name: 'Régicide', text: 'Vaincre le Roi de la crypte.', souls: 60, need: 1, key: 'wins' },
  { id: 'serment', icon: '⚔️', name: 'Parole tenue', text: 'Gagner avec au moins 3 serments.', souls: 100, need: 1, key: 'oathwins' },
  { id: 'boucle', icon: '🌀', name: 'Plus bas encore', text: 'Vaincre le Roi dans la deuxième boucle.', souls: 120, need: 1, key: 'loopwins' },
];
/** Augmente un compteur et renvoie les exploits qu'il débloque. */
export function count(key: string, n = 1): Feat[] {
  const m = meta(); m.count[key] = (m.count[key] ?? 0) + n; const out = FEATS.filter(f => f.key === key && !m.done.includes(f.id) && m.count[key] >= f.need);
  for (const f of out) { m.done.push(f.id); m.souls += f.souls; m.total += f.souls; } if (out.length || n > 0) saveMeta(); return out;
}

export interface BombType { id: string; icon: string; name: string; text: string; color: number; }
export const BOMBS: BombType[] = [
  { id: 'fer', icon: '💣', name: 'Bombe de fer', text: 'La classique : feu et fracas.', color: 0xff8a24 },
  { id: 'givre', icon: '❄️', name: 'Bombe de givre', text: 'Gèle tout ce qu’elle touche.', color: 0x7ad4ff },
  { id: 'foudre', icon: '⚡', name: 'Bombe d’orage', text: 'La foudre saute sur cinq ennemis proches.', color: 0xb0a0ff },
  { id: 'vide', icon: '🌀', name: 'Bombe du vide', text: 'Aspire les ennemis avant d’exploser.', color: 0xa050ff },
  { id: 'grappe', icon: '🎆', name: 'Bombe à grappe', text: 'Éclate en quatre petites bombes.', color: 0xffd040 },
];
export const bombOf = (id: string | undefined): BombType => BOMBS.find(b => b.id === id) ?? BOMBS[0];
export const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Crypte du jour : même graine, même héros et mêmes serments pour tout le monde, chaque jour. */
export function daily(date = today()): { seed: number; hero: HeroId; oaths: string[] } {
  let h = 2166136261; for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h >>>= 0; const a = h % 6, b = (a + 1 + (h >>> 5) % 5) % 6;
  return { seed: 1 + h % 1e6, hero: (['artificier', 'chevalier', 'mage'] as const)[(h >>> 9) % 3], oaths: [OATHS[a].id, OATHS[b].id] };
}
