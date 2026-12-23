import type { Stats } from './items.ts';

/** Présage : modificateur choisi entre deux étages, valable pour un seul étage. */
export interface Omen { id: string; icon: string; name: string; bad: string; good: string; mods?: Partial<Stats>; oath?: string; foes?: number; hurt?: number; sight?: number; start?: 'rare' | 'cursed' | 'potions'; boss?: number; color: number; }
export const OMENS: Omen[] = [
  { id: 'nuit', icon: '🌑', name: 'Nuit épaisse', bad: 'Ta lanterne faiblit, les coins restent noirs.', good: '+80 % d’or.', mods: { gold: 0.8 }, sight: 0.34, color: 0x6070b0 },
  { id: 'horde', icon: '🐀', name: 'Horde', bad: 'Un tiers d’ennemis en plus.', good: '+45 % d’expérience.', mods: { xp: 0.45 }, oath: 'legion', color: 0xb08050 },
  { id: 'couronnes', icon: '👑', name: 'Sang bleu', bad: 'Bien plus d’élites sur ton chemin.', good: 'Un coffre rare t’attend à l’arrivée.', oath: 'noblesse', start: 'rare', color: 0xffd060 },
  { id: 'os', icon: '🦴', name: 'Os de verre', bad: 'Tu subis 40 % de dégâts en plus.', good: 'Tu en infliges 40 % de plus.', mods: { dmg: 0.4 }, hurt: 1.4, color: 0xe0e8ff },
  { id: 'poudre', icon: '🧨', name: 'Pluie de poudre', bad: 'Un mort sur trois lâche une bombe.', good: 'Tes bombes font le double, et tu en portes deux de plus.', mods: { bomb: 1, bombMax: 2 }, oath: 'poudriere', color: 0xff7a30 },
  { id: 'vif', icon: '⚡', name: 'Sang vif', bad: 'Les ennemis sont 18 % plus rapides.', good: 'Tu frappes et cours 18 % plus vite.', mods: { atk: 0.18, speed: 0.18 }, oath: 'hate', color: 0x90e0ff },
  { id: 'echo', icon: '🔔', name: 'Écho du gardien', bad: 'Le gardien a 45 % de vie en plus.', good: 'Il lâche une relique rare de plus.', boss: 1.45, color: 0xc070ff },
  { id: 'jeune', icon: '🥣', name: 'Jeûne', bad: 'Les potions rendent moitié moins.', good: 'Chaque ennemi vaincu rend 5 PV.', mods: { killHeal: 5 }, oath: 'soif', color: 0x80c070 },
  { id: 'calme', icon: '🕯️', name: 'Nuit calme', bad: '40 % d’or et d’expérience en moins.', good: 'Un quart d’ennemis en moins, trois potions à l’arrivée.', mods: { gold: -0.4, xp: -0.4 }, foes: 0.75, start: 'potions', color: 0xffd8a0 },
];
export const omenOf = (id?: string): Omen | null => OMENS.find(o => o.id === id) ?? null;
/** Trois présages, toujours les mêmes pour une graine et un étage donnés. */
export function omensFor(seed: number, level: number): Omen[] { const l = [...OMENS], out: Omen[] = []; let h = (seed * 31 + level * 7717) >>> 0; for (let i = 0; i < 3; i++) { h = (Math.imul(h ^ (h >>> 13), 1103515245) + 12345) >>> 0; out.push(l.splice((h >>> 8) % l.length, 1)[0]); } return out; }
