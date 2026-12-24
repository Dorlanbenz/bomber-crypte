import type { Story } from '../story/save.ts';
import { type Mods, addMods, BLESSINGS, HEROES, PASSIVES, RELICS, SKILLS, starter, ZERO, type HeroId, type Stats, type Weapon } from '../data/items.ts';
import { LEVELS } from '../data/levels.ts';
import { meta, UPGRADES } from '../data/meta.ts';
import { omenOf } from '../data/omens.ts';

export type Diff = 0 | 1 | 2;
export const DIFFS = [
  { name: 'Novice', text: 'Les coups font mal, sans plus. Pour découvrir.', dmg: 0.55, hp: 0.8, tokens: 1, gold: 1 },
  { name: 'Normal', text: 'Il faut esquiver. L’équilibre prévu.', dmg: 1, hp: 1, tokens: 2, gold: 1 },
  { name: 'Cauchemar', text: 'Meutes agressives, aucune pitié, plus d’or.', dmg: 1.5, hp: 1.35, tokens: 3, gold: 1.4 },
] as const;

export interface RunStats { time: number; kills: number; parries: number; perfects: number; chests: number; secrets: number; deaths: number; dealt: number; taken: number; gold: number; bestCombo: number; bombs: number; }
/** Tout ce qui survit d'un niveau à l'autre. C'est aussi le contenu de la sauvegarde. */
export interface Run {
  /** Présent seulement dans l'histoire. */
  edge?: number; pow?: number; story?: Story;
  v: 1; hero: HeroId; diff: Diff; level: number; seed: number; xp: number; lvl: number; pts: number; skills: Record<string, number>; passives: Record<string, number>;
  weapons: [Weapon, Weapon | null]; cur: 0 | 1; omen?: string; /** Objets de poche, trois au plus. */ sac?: string[]; relics: string[]; bless: number[]; hp: number; mp: number; gold: number; pots: [number, number]; bombs: number; stats: RunStats;
  oaths?: string[]; loop?: number; fury?: number; daily?: string; bombKind?: string; bombsKnown?: string[]; souls?: number; rival?: boolean; met?: string[]; quiz?: number[]; duel?: number; wick?: number; risen?: number; zero?: boolean; arena?: { round: number; wins: number[]; duo?: boolean }; pet?: { id: string; lvl: number }; pacts?: { n: string; d: string; m: Mods }[];
}
export const POT_MAX = 5;
/** Brins de mèche à trouver (un par passage secret) pour réveiller le gardien secret. */
export const WICKS = 5;

/** Puissance des ennemis : monte à chaque étage, puis à chaque nouvelle descente. */
export const powerOf = (r: Run): number => (r.pow ?? LEVELS[r.level].power) * Math.pow(3.3, r.loop ?? 0);
export function newRun(hero: HeroId, diff: Diff, seed: number, x: { oaths?: string[]; daily?: string } = {}): Run {
  const s = SKILLS[hero]; const r: Run = { v: 1, hero, diff, level: 0, seed, xp: 0, lvl: 1, pts: 0, skills: { [s[0].id]: 1, [s[1].id]: 1, [s[2].id]: 0, [s[3].id]: 0 }, passives: {}, weapons: [starter(hero), null], cur: 0, relics: [], bless: [], hp: 1, mp: 1, gold: 0, pots: [2, 1], bombs: 9, stats: { time: 0, kills: 0, parries: 0, perfects: 0, chests: 0, secrets: 0, deaths: 0, dealt: 0, taken: 0, gold: 0, bestCombo: 0, bombs: 0 } };
  Object.assign(r, x); if (!r.daily) { const u = meta().ups; r.gold = 45 * (u.bourse ?? 0); r.pots[0] += u.fioles ?? 0; if (u.arsenal) { const w = r.weapons[0]; w.rarity = Math.min(2, u.arsenal) as typeof w.rarity; w.up = u.arsenal; } }
  const c = derive(r); r.hp = c.maxHp; r.mp = c.maxMp; r.bombs = c.maxBombs; return r;
}

export interface Sheet extends Stats { maxHp: number; maxMp: number; maxBombs: number; move: number; dodges: number; }
/** Fiche complète : héros + niveau + arme en main + reliques + passifs + bénédictions. */
export function derive(r: Run): Sheet {
  const s: Stats = { ...ZERO }, h = HEROES[r.hero]; addMods(s, h.mods); const w = r.weapons[r.cur]; if (w) addMods(s, w.mods);
  for (const id of r.relics) { const q = RELICS.find(x => x.id === id); if (q) addMods(s, q.mods); }
  for (const p of PASSIVES) { const k = r.passives[p.id] ?? 0; if (k) addMods(s, p.per, k); if (p.id === 'demolition' && k >= 3) s.bombMax += 1; }
  for (const i of r.bless) if (BLESSINGS[i]) addMods(s, BLESSINGS[i].mods);
  for (const p of r.pacts ?? []) addMods(s, p.m);
  const om = omenOf(r.omen); if (om?.mods) addMods(s, om.mods);
  if (!r.daily) { const u = meta().ups; for (const q of UPGRADES) if (q.mods && u[q.id]) addMods(s, q.mods, u[q.id]); } const o = r.oaths?.length ?? 0; s.gold += 0.2 * o; s.xp += 0.1 * o;
  s.bombMax += r.passives.sac ?? 0; s.armor = Math.min(0.6, s.armor); s.cdr = Math.min(0.5, s.cdr); s.crit += 0.06; s.dmg += 0.035 * (r.lvl - 1);
  return { ...s, maxHp: Math.round(h.hp + s.hp + 7 * (r.lvl - 1)), maxMp: Math.round(h.mana + s.mana + 4 * (r.lvl - 1)), maxBombs: 2 + s.bombMax, move: h.speed * (1 + s.speed), dodges: 1 + s.dodge };
}

export const xpNeed = (lvl: number): number => 50 + (lvl - 1) * 42;
/** Ajoute l'expérience et renvoie le nombre de niveaux gagnés. */
export function gainXp(r: Run, n: number): number {
  let up = 0; r.xp += Math.round(n); while (r.xp >= xpNeed(r.lvl)) { r.xp -= xpNeed(r.lvl); r.lvl++; r.pts++; up++; for (const s of SKILLS[r.hero]) if (s.lvl === r.lvl && !r.skills[s.id]) r.skills[s.id] = 1; } return up;
}
export function canRankSkill(r: Run, id: string): boolean { const s = SKILLS[r.hero].find(x => x.id === id); return !!s && r.pts > 0 && r.lvl >= s.lvl && (r.skills[id] ?? 0) >= 1 && r.skills[id] < 3; }
export function rankSkill(r: Run, id: string): boolean { if (!canRankSkill(r, id)) return false; r.skills[id]++; r.pts--; return true; }
export function rankPassive(r: Run, id: string): boolean { const p = PASSIVES.find(x => x.id === id), k = r.passives[id] ?? 0; if (!p || r.pts < 1 || k >= p.max) return false; r.passives[id] = k + 1; r.pts--; return true; }

const KEY = 'bomber-crypte.run', OPT = 'bomber-crypte.opt', BEST = 'bomber-crypte.best';
export function saveRun(r: Run): void { try { localStorage.setItem(r.story ? 'bomber-crypte.story' : KEY, JSON.stringify(r)); } catch { /* stockage indisponible */ } }
export function loadRun(): Run | null { try { const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null; return r && r.v === 1 && HEROES[r.hero] && r.level >= 0 && r.level < 5 ? r : null; } catch { return null; } }
export function clearRun(): void { try { localStorage.removeItem(KEY); } catch { /* rien */ } }

export interface Options { vol: number; music: number; quality: 'auto' | 'bas' | 'moyen' | 'haut'; shake: boolean; flash: boolean; numbers: boolean; seen: boolean; look?: string; }
export function loadOpt(): Options { const d: Options = { vol: 0.8, music: 0.55, quality: 'auto', shake: true, flash: true, numbers: true, seen: false }; try { return { ...d, ...JSON.parse(localStorage.getItem(OPT) ?? '{}') }; } catch { return d; } }
export function saveOpt(o: Options): void { try { localStorage.setItem(OPT, JSON.stringify(o)); } catch { /* rien */ } }
export interface Best { hero: HeroId; diff: Diff; time: number; kills: number; lvl: number; date: string; }
export function loadBest(): Best[] { try { return JSON.parse(localStorage.getItem(BEST) ?? '[]') as Best[]; } catch { return []; } }
export function addBest(b: Best): void { const l = [...loadBest(), b].sort((x, y) => x.time - y.time).slice(0, 8); try { localStorage.setItem(BEST, JSON.stringify(l)); } catch { /* rien */ } }
