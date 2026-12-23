/** Rencontres à choix (un personnage, deux ou trois réponses, un risque) et forge où dépenser son or. */
import * as THREE from 'three';
import { baseOf, legendOf, RARITY, RELICS, rollWeapon, type Mods, type Weapon } from '../data/items.ts';
import { Rng } from '../core/rng.ts';
import type { Game } from './game.ts';
import type { Thing } from './things.ts';
import type { LookDef } from '../render/model.ts';

export interface Choice { t: string; d: string; cost?: number; no?: (g: Game) => string | false; go: (g: Game, t: Thing) => string; }
export interface Meet { id: string; name: string; say: string; look: LookDef | null; col: number; pick: (g: Game) => Choice[]; }

const R = (g: Game) => g.run;
const scale = (g: Game): number => 1 + g.run.level * 0.4;
const cash = (g: Game, n: number): number => Math.round(n * scale(g) / 5) * 5;
const pact = (g: Game, n: string, d: string, m: Mods): void => { (R(g).pacts ??= []).push({ n, d, m }); g.refresh(); R(g).hp = Math.min(R(g).hp, g.sheet.maxHp); R(g).mp = Math.min(R(g).mp, g.sheet.maxMp); };
const ambush = (g: Game, t: Thing, ids: string[]): void => { ids.forEach((id, i) => { const a = (i / ids.length) * 6.283 + 0.6; g.combat.after(0.25 + i * 0.2, () => { const f = g.spawn(id, t.x + Math.sin(a) * 3.4, t.z + Math.cos(a) * 3.4, { room: t.room, alert: true, summoned: true }); g.fx.pillar(f.x, f.z, 0.8, 4, 0xa070ff, 0.8); }); }); g.sound('summon'); };
const heal = (g: Game, k: number): void => g.hero.heal(g.sheet.maxHp * k);

const QUIZ: [string, string[]][] = [
  ['Que vaut 1010 en binaire ?', ['Dix', 'Huit', 'Douze']],
  ['Quelle commande enregistre ton travail dans l’historique de Git ?', ['git commit', 'git push', 'git status']],
  ['Dans une pile, quel élément sort en premier ?', ['Le dernier entré', 'Le premier entré', 'Le plus petit']],
  ['En SQL, quel mot filtre les lignes ?', ['WHERE', 'ORDER BY', 'SELECT']],
  ['Quel est le port habituel de HTTPS ?', ['443', '80', '22']],
  ['Quelle recherche exige un tableau trié ?', ['La dichotomie', 'Le parcours linéaire', 'Le hachage']],
  ['Combien d’adresses dans un réseau en /24 ?', ['256', '24', '512']],
  ['Quel algorithme trouve le plus court chemin pondéré ?', ['Dijkstra', 'Tri fusion', 'Minimax']],
];

export const MEETS: Meet[] = [
  { id: 'prof', name: 'Le professeur oublié', say: '', look: { char: 'Skeleton_Mage', scale: 0.92, head: 0.78, right: 'spellbook_open', tint: 0xa8c8ff }, col: 0x86a4ff, pick: g => {
    const r = new Rng(R(g).seed + R(g).level * 17 + 3), q = r.pick(QUIZ); MEETS[0].say = `« Juste : un point de talent. Faux : mes assistants corrigent. ${q[0]} »`;
    return r.shuffle(q[1].map((a, i): Choice => ({ t: a, d: '', go: (g, t) => { if (i === 0) { const r = R(g), k = r.level + 5 * (r.loop ?? 0); g.sound('level'); if (r.quiz?.includes(k)) { g.things.gold(g.hero.x, g.hero.z, 40); return '« Correct. Mais vous aviez déjà eu le sujet, non ? » Tu gagnes un peu d’or.'; } (r.quiz ??= []).push(k); r.pts++; return '« Correct. Vous voyez, quand vous ouvrez le cours... » Tu gagnes un point de talent ' + (g.input.tactile ? '(bouton Talents, en haut)' : '(touche T)') + '.'; } ambush(g, t, ['minion', 'minion', g.run.level > 1 ? 'mage' : 'minion']); return `« Non. C’était : ${q[1][0].toLowerCase()}. Mes assistants vont vous expliquer. »`; } }))); } },
  { id: 'joueur', name: 'Le joueur d’osselets', say: '« Pair, je gagne. Impair, tu gagnes. Les os sont à moi, évidemment. »', look: { char: 'Skeleton_Rogue', scale: 0.92, head: 0.78, tint: 0xf0d8a0 }, col: 0xffc060, pick: g => { const half = Math.floor(R(g).gold / 2), few = cash(g, 25); const bet = (n: number, k: number, p: number) => (g: Game): string => { if (Math.random() < p) { R(g).gold += n * k; g.sound('buy'); return `Impair. Il pousse ${n * k} pièces vers toi sans te regarder.`; } g.sound('no'); return 'Pair. Les pièces sont parties avant que les os aient fini de rouler.'; };
    return [{ t: `Miser ${few} pièces`, d: 'Une chance sur deux de doubler la mise.', cost: few, go: bet(few, 2, 0.5) }, { t: `Miser la moitié (${half})`, d: 'Quatre chances sur dix de tripler la mise.', cost: half, no: () => half < 10 && 'Tu n’as presque rien à miser.', go: bet(half, 3, 0.4) }]; } },
  { id: 'sang', name: 'La statue qui a soif', say: 'Une rigole court du socle jusqu’à une coupe vide. Quelqu’un a gravé : « donnant, donnant ».', look: null, col: 0xff3048, pick: () => [
    { t: 'Offrir ton sang', d: '+18 % de dégâts, mais 25 points de vie maximale en moins, jusqu’à la fin.', no: g => g.sheet.maxHp < 60 && 'Tu n’as plus assez de sang.', go: g => { pact(g, 'Coupe pleine', '+18 % de dégâts, −25 vie maximale', { dmg: 0.18, hp: -25 }); return 'La coupe se remplit. Ton arme pèse soudain moins lourd.'; } },
    { t: 'Offrir ton souffle', d: '+20 % de puissance des compétences, mais 20 points de mana en moins.', no: g => g.sheet.maxMp < 40 && 'Tu n’as plus assez de souffle.', go: g => { pact(g, 'Souffle prêté', '+20 % de puissance des compétences, −20 mana', { skill: 0.2, mana: -20 }); return 'La statue inspire. Toi, un peu moins.'; } }] },
  { id: 'blesse', name: 'L’aventurier à terre', say: '« Je ne monterai pas les marches. Tu aurais quelque chose à boire ? »', look: { char: 'Barbarian', scale: 0.82, head: 0.76, tint: 0xd8c0b0 }, col: 0x9adcff, pick: g => { const n = cash(g, 70); return [
    { t: 'Donner une potion de vie', d: 'Il te confie ce qu’il a trouvé ici.', no: g => !R(g).pots[0] && 'Tu n’as pas de potion de vie.', go: (g, t) => { R(g).pots[0]--; const id = g.things.relic(); if (id) { g.things.giveRelic(id); return `« Prends ça, je n’en ferai rien. » Tu reçois : ${RELICS.find(r => r.id === id)!.name}.`; } g.things.gold(t.x, t.z, n); return '« Prends ma bourse, au moins. »'; } },
    { t: 'Prendre sa bourse', d: `Environ ${n} pièces, et une malédiction.`, go: (g, t) => { g.things.gold(t.x, t.z, n); g.extra.startCurse(); return 'Il ne dit rien. C’est pire.'; } }]; } },
  { id: 'fontaine', name: 'La fontaine fendue', say: 'L’eau est claire d’un côté de la fissure et noire de l’autre.', look: null, col: 0x59d0ff, pick: g => { const c = cash(g, 45); return [
    { t: 'Boire l’eau claire', d: 'Rend toute ta vie et ton mana.', go: g => { heal(g, 1); R(g).mp = g.sheet.maxMp; return 'Froide, presque sucrée. Tu te sens entier.'; } },
    { t: 'Boire l’eau noire', d: 'Une chance sur deux : +30 vie maximale, ou −20.', go: g => { if (Math.random() < 0.5) { pact(g, 'Eau noire', '+30 vie maximale', { hp: 30 }); heal(g, 0.3); return 'Le goût du fer, puis une chaleur qui reste.'; } pact(g, 'Eau noire', '−20 vie maximale', { hp: -20 }); return 'Mauvais côté. Quelque chose s’éteint doucement.'; } },
    { t: `Jeter ${c} pièces`, d: '+20 % de chance au butin jusqu’à la fin.', cost: c, go: g => { pact(g, 'Vœu', '+20 % de chance au butin', { luck: 0.2 }); return 'Les pièces ne touchent jamais le fond.'; } }]; } },
  { id: 'passeur', name: 'Le passeur', say: '« Je transporte. Une chose contre une autre, jamais deux fois la même. »', look: { char: 'Rogue_Hooded', scale: 0.86, head: 0.76, tint: 0x90a090 }, col: 0x70ffa0, pick: () => [
    { t: 'Échanger une relique', d: 'Il prend ta plus ancienne relique et t’en donne une rare.', no: g => (!R(g).relics.length && 'Tu n’as aucune relique.') || (!RELICS.some(r => r.rare && !R(g).relics.includes(r.id)) && 'Il n’a plus rien de rare.'), go: g => { const id = g.things.relic(true)!, old = R(g).relics.shift()!; g.things.giveRelic(id); return `${RELICS.find(r => r.id === old)!.name} disparaît sous sa cape. À la place : ${RELICS.find(r => r.id === id)!.name}.`; } },
    { t: 'Échanger ton arme', d: 'Une autre arme, d’une rareté au-dessus, sans la voir avant.', no: g => R(g).weapons[R(g).cur]!.rarity >= 3 && 'Il n’a rien de mieux que ton arme.', go: g => { const w = R(g).weapons[R(g).cur]!, n = rollWeapon(g.rng, R(g).hero, w.level, w.rarity + 1, [w.base]); n.up = w.up; R(g).weapons[R(g).cur] = n; g.hero.equip(); g.refresh(); return `Tu repars avec : ${n.name} (${RARITY[n.rarity].name.toLowerCase()}).`; } }] },
  { id: 'stagiaire', name: 'Le squelette stagiaire', say: '« C’est mon premier jour. On m’a dit de garder la porte, mais pas laquelle. »', look: { char: 'Skeleton_Minion', scale: 0.86, head: 0.84, tint: 0xfff0d0 }, col: 0xffe0a0, pick: g => { const c = cash(g, 20); return [
    { t: 'L’aider à comprendre', d: 'Expliquer fait progresser : +12 % d’expérience jusqu’à la fin.', go: g => { pact(g, 'Tuteur', '+12 % d’expérience', { xp: 0.12 }); return '« Ah ! Donc c’était l’autre porte. » Il part en courant, dans le mauvais sens.'; } },
    { t: `Lui glisser ${c} pièces`, d: 'Il te file les bombes et les potions de la réserve.', cost: c, go: g => { R(g).pots[0] = Math.min(5, R(g).pots[0] + 1); R(g).pots[1] = Math.min(5, R(g).pots[1] + 1); R(g).bombs = g.sheet.maxBombs; return 'Une potion de chaque et des bombes plein la sacoche. « Tu dis rien au Capitaine, hein. »'; } },
    { t: 'Lui faire peur', d: 'Il lâche sa solde. Il a des collègues.', go: (g, t) => { g.things.gold(t.x, t.z, cash(g, 50)); ambush(g, t, ['minion', 'warrior']); return 'Il hurle, jette sa bourse et appelle ses collègues.'; } }]; } },
];

/** Prix des trois services de la forge. */
export const forgePrice = (g: Game, w: Weapon): { up: number; mix: number; rare: number } => ({ up: cash(g, 45 + w.up * 30), mix: cash(g, 55), rare: cash(g, 120 + w.rarity * 70) });
export const meetOf = (g: Game): Meet => { const l = new Rng(g.run.seed * 3 + 11).shuffle([...MEETS]); return l[(g.run.level + (g.run.loop ?? 0) * 5) % l.length]; };

/** Installe la rencontre de l'étage dans une salle de combat, et la forge près du départ. */
export function placeMeets(g: Game): void {
  const L = g.run.level, met = g.run.met ?? [], key = `${g.run.loop ?? 0}-${L}`, r = new Rng(g.run.seed + L * 97 + 5);
  if (!met.includes(key)) { const l = g.d.rooms.filter(o => o.kind === 'combat'); if (l.length) { const o = r.pick(l), p = g.grid.free((o.x + o.w / 2) * 2, (o.y + o.h / 2) * 2, 1.1); g.things.make('meet', p.x, p.z, 0, o.id, ''); } }
  if (L > 0) { const o = g.d.rooms.find(q => q.kind === 'spawn')!; const c = [[1.6, 1.6], [o.w - 1.6, 1.6], [1.6, o.h - 1.6], [o.w - 1.6, o.h - 1.6]].map(([a, b]) => g.grid.free((o.x + a) * 2, (o.y + b) * 2, 1.3)).sort((a, b) => score(b) - score(a))[0]; g.things.make('forge', c.x, c.z, 0, o.id, '');
    function score(p: { x: number; z: number }): number { const d = Math.hypot(p.x - g.hero.x, p.z - g.hero.z); let door = 99; for (const i of o.doors) door = Math.min(door, Math.hypot((i % g.d.w) * 2 + 1 - p.x, Math.floor(i / g.d.w) * 2 + 1 - p.z)); return Math.min(d, 5) + Math.min(door, 5); } }
}
export function useForge(g: Game, what: 'up' | 'mix' | 'rare'): boolean {
  const w = R(g).weapons[R(g).cur]!, p = forgePrice(g, w)[what]; if (R(g).gold < p || (what === 'rare' && w.rarity >= 3) || (what === 'mix' && w.rarity < 1)) return false; R(g).gold -= p;
  if (what === 'up') w.up++; else { const n = rollWeapon(g.rng, R(g).hero, w.level, w.rarity + (what === 'rare' ? 1 : 0)); let k = 0, x = n; while ((x.base !== w.base || (what === 'mix' && JSON.stringify(x.mods) === JSON.stringify(w.mods))) && k++ < 80) x = rollWeapon(g.rng, R(g).hero, w.level, n.rarity); w.mods = x.mods; w.rarity = n.rarity; w.name = legendOf(w)?.name ?? (x.base === w.base ? x.name : baseOf(w).name); }
  g.hero.equip(); g.refresh(); g.sound('block', 1, 0.7); g.combat.after(0.25, () => g.sound('block', 1, 0.8)); return true;
}
export const meetColor = (m: Meet): THREE.Color => new THREE.Color(m.col);
