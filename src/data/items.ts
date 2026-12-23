import { LEGENDS, type Legend } from './legends.ts';
import type { Rng } from '../core/rng.ts';

export type HeroId = 'chevalier' | 'artificier' | 'mage';

/** Toutes les grandeurs qui définissent un héros ; objets, reliques et passifs s'y ajoutent. */
export interface Stats {
  hp: number; mana: number; hpRegen: number; mpRegen: number; dmg: number; crit: number; critDmg: number; speed: number; atk: number; cdr: number;
  armor: number; steal: number; gold: number; bomb: number; bombRange: number; bombMax: number; skill: number; burn: number; frost: number; shock: number;
  thorns: number; riposte: number; dodge: number; xp: number; killHeal: number; revive: number; luck: number; chainBomb: number;
}
export type Mods = Partial<Stats>;
export const ZERO: Stats = { hp: 0, mana: 0, hpRegen: 0, mpRegen: 0, dmg: 0, crit: 0, critDmg: 0, speed: 0, atk: 0, cdr: 0, armor: 0, steal: 0, gold: 0, bomb: 0, bombRange: 0, bombMax: 0, skill: 0, burn: 0, frost: 0, shock: 0, thorns: 0, riposte: 0, dodge: 0, xp: 0, killHeal: 0, revive: 0, luck: 0, chainBomb: 0 };
export function addMods(a: Stats, b: Mods, k = 1): void { for (const key in b) a[key as keyof Stats] += (b[key as keyof Stats] ?? 0) * k; }

const pc = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100)} %`;
const fl = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`;
const LABEL: Record<keyof Stats, [string, (n: number) => string]> = {
  hp: ['vie maximale', fl], mana: ['mana maximal', fl], hpRegen: ['vie par seconde', fl], mpRegen: ['mana par seconde', fl], dmg: ['dégâts', pc], crit: ['chance de critique', pc], critDmg: ['dégâts critiques', pc],
  speed: ['vitesse de déplacement', pc], atk: ['vitesse d’attaque', pc], cdr: ['recharge des compétences', n => pc(-n)], armor: ['dégâts subis', n => pc(-n)], steal: ['vol de vie', pc], gold: ['or trouvé', pc],
  bomb: ['dégâts des bombes', pc], bombRange: ['portée des bombes', fl], bombMax: ['bombe en réserve', fl], skill: ['puissance des compétences', pc], burn: ['chance d’enflammer', pc], frost: ['chance de geler', pc], shock: ['chance de foudroyer', pc],
  thorns: ['dégâts renvoyés', pc], riposte: ['dégâts de contre-attaque', pc], dodge: ['esquive en réserve', fl], xp: ['expérience', pc], killHeal: ['vie par ennemi vaincu', fl], revive: ['résurrection', fl], luck: ['chance au butin', pc], chainBomb: ['bombe à l’esquive parfaite', fl],
};
export function modLines(m: Mods): string[] { return Object.entries(m).filter(([, v]) => v).map(([k, v]) => { const [n, f] = LABEL[k as keyof Stats]; return `${f(v as number)} ${n}`; }); }

export type Style = 'sword' | 'heavy' | 'dagger' | 'bolt' | 'cannon' | 'staff' | 'wand' | 'tome';
export interface WeaponBase { id: string; name: string; cls: HeroId; model: string; style: Style; dmg: number; icon: string; tip: string; scale?: number; shield?: string; }

export const WEAPONS: WeaponBase[] = [
  { id: 'epee', name: 'Épée longue', cls: 'chevalier', model: 'sword_1handed', style: 'sword', dmg: 17, icon: '🗡️', tip: 'Rapide et équilibrée, avec bouclier.', shield: 'shield_square_color' },
  { id: 'hache', name: 'Hache de guerre', cls: 'chevalier', model: 'axe_1handed', style: 'sword', dmg: 21, icon: '🪓', tip: 'Plus lourde, repousse davantage.', shield: 'shield_spikes_color' },
  { id: 'espadon', name: 'Espadon', cls: 'chevalier', model: 'sword_2handed_color', style: 'heavy', dmg: 34, icon: '⚔️', tip: 'Large balayage, brise les gardes.' },
  { id: 'marteau', name: 'Grande hache', cls: 'chevalier', model: 'axe_2handed', style: 'heavy', dmg: 39, icon: '🔨', tip: 'Lente et dévastatrice, onde de choc au 3e coup.' },
  { id: 'arbalete', name: 'Arbalète de poing', cls: 'artificier', model: 'crossbow_1handed', style: 'bolt', dmg: 14, icon: '🏹', tip: 'Tir rapide, vise à la souris.' },
  { id: 'canon', name: 'Arbalète à mèche', cls: 'artificier', model: 'crossbow_2handed', style: 'cannon', dmg: 26, icon: '💥', tip: 'Carreaux explosifs, cadence lente.' },
  { id: 'dagues', name: 'Dagues jumelles', cls: 'artificier', model: 'dagger', style: 'dagger', dmg: 12, icon: '🔪', tip: 'Corps à corps très rapide, critiques fréquents.' },
  { id: 'sceptre', name: 'Sceptre d’émeraude', cls: 'mage', model: 'staff', style: 'staff', dmg: 19, icon: '🪄', tip: 'Orbes qui éclatent à l’impact.' },
  { id: 'baguette', name: 'Baguette vive', cls: 'mage', model: 'wand', style: 'wand', dmg: 10, icon: '✨', tip: 'Traits rapides à tête chercheuse.' },
  { id: 'grimoire', name: 'Grimoire interdit', cls: 'mage', model: 'spellbook_open', style: 'tome', dmg: 12, icon: '📖', tip: 'Trois éclats en éventail.' },
];

export const RARITY = [
  { name: 'Commune', color: '#c9c3b4', hex: 0xc9c3b4, k: 1, mods: 0 }, { name: 'Rare', color: '#6fb1ff', hex: 0x4a90ff, k: 1.18, mods: 1 },
  { name: 'Épique', color: '#c58aff', hex: 0xa050ff, k: 1.38, mods: 2 }, { name: 'Légendaire', color: '#ffb84a', hex: 0xff9a20, k: 1.65, mods: 3 },
] as const;

export interface Weapon { base: string; rarity: number; level: number; up: number; mods: Mods; name: string; }
const AFFIX: { n: string; m: Mods }[] = [
  { n: 'de braise', m: { burn: 0.25 } }, { n: 'de givre', m: { frost: 0.2 } }, { n: 'd’orage', m: { shock: 0.18 } }, { n: 'du vampire', m: { steal: 0.04 } }, { n: 'de précision', m: { crit: 0.1 } },
  { n: 'du bourreau', m: { critDmg: 0.4 } }, { n: 'de célérité', m: { atk: 0.14 } }, { n: 'du sage', m: { cdr: 0.12, mpRegen: 1 } }, { n: 'du colosse', m: { hp: 30 } }, { n: 'de l’artilleur', m: { bomb: 0.3 } },
  { n: 'du pillard', m: { gold: 0.35 } }, { n: 'du duelliste', m: { riposte: 0.5 } }, { n: 'd’archimage', m: { skill: 0.18 } },
];
/** Pouvoir d'une arme légendaire, ou rien. */
export const legendOf = (w: Weapon): Legend | null => w.rarity >= 3 ? LEGENDS[w.base] ?? null : null;
export const baseOf = (w: Weapon): WeaponBase => WEAPONS.find(b => b.id === w.base)!;
export function weaponDmg(w: Weapon): number { return baseOf(w).dmg * RARITY[w.rarity].k * (1 + 0.2 * (w.level - 1)) * (1 + 0.12 * w.up); }
export function starter(cls: HeroId): Weapon { const b = WEAPONS.find(w => w.cls === cls)!; return { base: b.id, rarity: 0, level: 1, up: 0, mods: {}, name: b.name }; }
export function rollWeapon(rng: Rng, cls: HeroId, level: number, rarity: number, owned: string[] = []): Weapon {
  const all = WEAPONS.filter(w => w.cls === cls), fresh = all.filter(w => !owned.includes(w.id)), b = rng.pick(fresh.length ? fresh : all); const mods: Mods = {}; let suffix = '';
  for (const a of rng.shuffle([...AFFIX]).slice(0, RARITY[rarity].mods)) { for (const k in a.m) { const key = k as keyof Stats; mods[key] = (mods[key] ?? 0) + (a.m[key] ?? 0); } if (!suffix) suffix = ' ' + a.n; }
  return { base: b.id, rarity, level, up: 0, mods, name: rarity >= 3 ? LEGENDS[b.id].name : b.name + suffix };
}
export function rollRarity(rng: Rng, luck: number, floor = 0): number { const r = rng.next() * (1 - luck * 0.5); return Math.max(floor, r < 0.05 ? 3 : r < 0.2 ? 2 : r < 0.55 ? 1 : 0); }

export interface Relic { id: string; name: string; icon: string; text: string; mods: Mods; rare?: boolean; }
export const RELICS: Relic[] = [
  { id: 'coeur', name: 'Cœur de pierre', icon: '❤️', text: 'Un cœur de golem qui bat encore.', mods: { hp: 35 } },
  { id: 'encrier', name: 'Encrier sans fond', icon: '🫙', text: 'L’encre ne sèche jamais.', mods: { mana: 30, mpRegen: 1.5 } },
  { id: 'meche', name: 'Mèche longue', icon: '🧨', text: 'Les explosions vont plus loin.', mods: { bombRange: 1, bomb: 0.2 } },
  { id: 'sacoche', name: 'Sacoche renforcée', icon: '🎒', text: 'De la place pour une bombe de plus.', mods: { bombMax: 1, bomb: 0.1 } },
  { id: 'plume', name: 'Plume de corbeau', icon: '🪶', text: 'Une esquive de plus avant de souffler.', mods: { dodge: 1 }, rare: true },
  { id: 'dent', name: 'Dent de vampire', icon: '🦷', text: 'Chaque coup te nourrit un peu.', mods: { steal: 0.05 } },
  { id: 'oeil', name: 'Œil de verre', icon: '👁️', text: 'Il voit les failles avant toi.', mods: { crit: 0.12 } },
  { id: 'braise', name: 'Braise éternelle', icon: '🔥', text: 'Tes coups enflamment.', mods: { burn: 0.25 } },
  { id: 'flocon', name: 'Flocon noir', icon: '❄️', text: 'Tes coups gèlent.', mods: { frost: 0.18 } },
  { id: 'cable', name: 'Câble RJ45 dénudé', icon: '🔌', text: 'Ça pique, et ça se propage.', mods: { shock: 0.2 } },
  { id: 'ronce', name: 'Bracelet de ronces', icon: '🌿', text: 'Qui s’y frotte s’y pique.', mods: { thorns: 0.6, armor: 0.05 } },
  { id: 'miroir', name: 'Miroir du duelliste', icon: '🪞', text: 'La riposte devient un art.', mods: { riposte: 0.8 } },
  { id: 'bottes', name: 'Bottes de sept lieues', icon: '👢', text: 'Un pas en vaut deux.', mods: { speed: 0.12 } },
  { id: 'phenix', name: 'Plume de phénix', icon: '🐦‍🔥', text: 'Te relève une fois par niveau.', mods: { revive: 1 }, rare: true },
  { id: 'livre', name: 'Annales corrigées', icon: '📚', text: 'Les compétences reviennent plus vite.', mods: { cdr: 0.15, skill: 0.1 } },
  { id: 'crane', name: 'Crâne ricanant', icon: '💀', text: 'Chaque ennemi vaincu rend de la vie.', mods: { killHeal: 4 } },
  { id: 'poudre', name: 'Poudre d’esquive', icon: '💨', text: 'Une esquive parfaite laisse une bombe derrière toi.', mods: { chainBomb: 1, bomb: 0.15 }, rare: true },
  { id: 'gant', name: 'Gantelet furieux', icon: '🧤', text: 'Tes coups s’enchaînent.', mods: { atk: 0.15 } },
];

export interface Passive { id: string; name: string; icon: string; text: string; per: Mods; max: number; }
export const PASSIVES: Passive[] = [
  { id: 'vigueur', name: 'Vigueur', icon: '❤️', text: 'Plus de vie, un peu de régénération.', per: { hp: 16, hpRegen: 0.35 }, max: 5 },
  { id: 'maitrise', name: 'Maîtrise', icon: '⚔️', text: 'Tous les dégâts augmentent.', per: { dmg: 0.09 }, max: 5 },
  { id: 'vivacite', name: 'Vivacité', icon: '💨', text: 'Pas et coups plus rapides.', per: { speed: 0.03, atk: 0.05 }, max: 5 },
  { id: 'arcanes', name: 'Arcanes', icon: '🔮', text: 'Mana et puissance des compétences.', per: { mana: 12, mpRegen: 0.5, skill: 0.07 }, max: 5 },
  { id: 'demolition', name: 'Démolition', icon: '💣', text: 'Bombes plus puissantes ; une de plus au rang 3.', per: { bomb: 0.2 }, max: 5 },
  { id: 'riposte', name: 'Riposte', icon: '🛡️', text: 'Contre-attaques et critiques plus violents.', per: { riposte: 0.25, critDmg: 0.12 }, max: 5 },
];

export interface Skill { id: string; name: string; icon: string; key: 'KeyQ' | 'KeyE' | 'KeyR' | 'KeyV'; mana: number; cd: number; lvl: number; text: (r: number) => string; }
export const SKILLS: Record<HeroId, Skill[]> = {
  chevalier: [
    { id: 'charge', name: 'Charge du bouclier', icon: '🛡️', key: 'KeyQ', mana: 14, cd: 5, lvl: 1, text: r => `Fonce vers le curseur, renverse et étourdit (${120 + r * 50} % des dégâts).` },
    { id: 'tourbillon', name: 'Tourbillon', icon: '🌀', key: 'KeyE', mana: 22, cd: 8, lvl: 1, text: r => `Tournoie en se déplaçant : ${4 + r} coups à ${70 + r * 20} %.` },
    { id: 'cri', name: 'Cri de guerre', icon: '📯', key: 'KeyR', mana: 20, cd: 16, lvl: 3, text: r => `Repousse, soigne ${8 + r * 5} % de la vie, +${20 + r * 10} % de dégâts et armure pendant 7 s.` },
    { id: 'jugement', name: 'Jugement', icon: '⚜️', key: 'KeyV', mana: 40, cd: 24, lvl: 5, text: r => `Bond au curseur et onde sacrée (${380 + r * 140} %).` },
  ],
  artificier: [
    { id: 'grenade', name: 'Grenade', icon: '💣', key: 'KeyQ', mana: 13, cd: 4, lvl: 1, text: r => `Lance une grenade au curseur (${150 + r * 60} %).` },
    { id: 'mine', name: 'Mines bondissantes', icon: '🧨', key: 'KeyE', mana: 18, cd: 8, lvl: 1, text: r => `Pose ${2 + r} mines autour de toi (${130 + r * 40} % chacune).` },
    { id: 'salve', name: 'Salve incendiaire', icon: '🎯', key: 'KeyR', mana: 24, cd: 11, lvl: 3, text: r => `${6 + r * 2} carreaux enflammés en éventail (${80 + r * 20} %).` },
    { id: 'tapis', name: 'Tapis de bombes', icon: '☄️', key: 'KeyV', mana: 40, cd: 24, lvl: 5, text: r => `Une traînée d’explosions jusqu’au curseur et au-delà (${200 + r * 70} % chacune).` },
  ],
  mage: [
    { id: 'feu', name: 'Boule de feu', icon: '🔥', key: 'KeyQ', mana: 16, cd: 3.2, lvl: 1, text: r => `Explose et enflamme (${190 + r * 70} %).` },
    { id: 'nova', name: 'Nova de givre', icon: '❄️', key: 'KeyE', mana: 24, cd: 9, lvl: 1, text: r => `Gèle tout autour de toi ${(1.6 + r * 0.5).toFixed(1)} s (${90 + r * 40} %).` },
    { id: 'eclair', name: 'Éclair en chaîne', icon: '⚡', key: 'KeyR', mana: 26, cd: 7, lvl: 3, text: r => `Rebondit sur ${3 + r} ennemis (${170 + r * 50} %).` },
    { id: 'meteore', name: 'Météore', icon: '☄️', key: 'KeyV', mana: 48, cd: 22, lvl: 5, text: r => `Écrase la zone visée après 0,9 s (${520 + r * 180} %).` },
  ],
};

export interface HeroDef { id: HeroId; name: string; title: string; char: string; hide?: string; hp: number; mana: number; speed: number; mods: Mods; blurb: string; color: string; bars: [number, number, number]; }
export const HEROES: Record<HeroId, HeroDef> = {
  artificier: { id: 'artificier', name: 'Artificier', title: 'Le bomberman', char: 'Rogue_Hooded', hp: 100, mana: 70, speed: 5.9, mods: { bomb: 0.35, bombMax: 1, crit: 0.05 }, blurb: 'Tire à distance, pose plus de bombes et transforme chaque couloir en piège.', color: '#ff9a3c', bars: [3, 4, 5] },
  chevalier: { id: 'chevalier', name: 'Chevalier', title: 'Le rempart', char: 'Knight', hp: 140, mana: 60, speed: 5.4, mods: { armor: 0.12 }, blurb: 'Bloque, pare et renvoie. Le meilleur choix pour une première partie.', color: '#8fb7ff', bars: [5, 4, 2] },
  mage: { id: 'mage', name: 'Mage', title: 'Le porteur du sceptre', char: 'Mage', hp: 85, mana: 120, speed: 5.6, mods: { mpRegen: 2.5, skill: 0.1 }, blurb: 'Fragile mais ravageur : feu, givre et foudre au bout du sceptre.', color: '#c08aff', bars: [2, 5, 4] },
};

export const BLESSINGS: { name: string; icon: string; text: string; mods: Mods }[] = [
  { name: 'Sang ancien', icon: '🩸', text: 'La crypte te prête sa vigueur.', mods: { hp: 25 } }, { name: 'Lame du serment', icon: '⚔️', text: 'Tu frappes plus fort, toujours.', mods: { dmg: 0.12 } },
  { name: 'Source claire', icon: '💧', text: 'Le mana revient plus vite.', mods: { mana: 20, mpRegen: 1.2 } }, { name: 'Vent du couloir', icon: '🌬️', text: 'Plus vif sur tes appuis.', mods: { speed: 0.07, atk: 0.06 } },
  { name: 'Artificier béni', icon: '💣', text: 'Tes bombes portent la bonne parole.', mods: { bomb: 0.25, bombRange: 1 } }, { name: 'Peau de bronze', icon: '🛡️', text: 'Les coups glissent.', mods: { armor: 0.08 } },
  { name: 'Œil du corbeau', icon: '🎯', text: 'Tu vises juste.', mods: { crit: 0.08, critDmg: 0.15 } }, { name: 'Pacte du marchand', icon: '🪙', text: 'L’or te suit.', mods: { gold: 0.4, luck: 0.2 } },
  { name: 'Verbe secret', icon: '🔮', text: 'Tes compétences grondent.', mods: { skill: 0.15, cdr: 0.06 } },
];
