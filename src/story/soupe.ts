/** La marmite de Braise : deux matières, une soupe, un effet jusqu'au retour au village. */
import { addMods, type Mods, type Stats } from '../data/items.ts';
import { derive } from '../game/run.ts';
import { BAG, tieIn, type Story } from './save.ts';
import type { Director, Play } from './director.ts';
import type { Tale } from './tale.ts';

/** Ce que chaque matière apporte au bol. */
const ING: Record<string, [string, Mods, number]> = {
  gelee: ['+25 vie', { hp: 25 }, 0x8ae06a], champi: ['+15 % de bombes', { bomb: 0.15 }, 0xffb060], miel: ['+1 vie par seconde', { hpRegen: 1 }, 0xffd870],
  os: ['-8 % de dégâts reçus', { armor: 0.08 }, 0xf0e4c8], fer: ['+10 % de dégâts', { dmg: 0.1 }, 0xa8b8d8], cendre: ['+7 % de critique', { crit: 0.07 }, 0xff6a50],
};
const ORDER = Object.keys(ING);
interface Dish { n: string; who: string; say: string; more?: [string, Mods]; }
/** Une recette par paire. `more` : le petit plus qui surprend. */
const DISH: Record<string, Dish> = {
  'gelee+gelee': { n: 'Gelée à la gelée', who: 'gamin', say: 'Elle a bougé. ELLE A BOUGÉ.' },
  'gelee+champi': { n: 'Velouté qui brille', who: 'osric', say: 'On voit la soupe à travers moi. C’est voulu ?', more: ['+1 portée de bombe', { bombRange: 1 }] },
  'gelee+miel': { n: 'Flan du matin', who: 'melisse', say: 'Ça, mon chou, ce n’est plus une soupe. C’est un dessert.' },
  'gelee+os': { n: 'Bouillon de tante Berthe', who: 'osric', say: 'Je… je reconnais ce goût. Passe-moi le sel.', more: ['revient une fois de la mort', { revive: 1 }] },
  'gelee+fer': { n: 'Aspic d’enclume', who: 'forge', say: 'Hmm. Croque bien.' },
  'gelee+cendre': { n: 'Gelée brûlée', who: 'braise', say: 'C’est une crème brûlée. Sans la crème. Tu as inventé la brûlure.', more: ['+15 % de feu', { burn: 0.15 }] },
  'champi+champi': { n: 'Poêlée lanterne', who: 'gamin', say: 'J’ai les dents qui éclairent ! Regarde ! REGARDE !' },
  'champi+miel': { n: 'Pain d’épices de sous-bois', who: 'melisse', say: 'Mes abeilles vont être jalouses.', more: ['+12 % de vitesse', { speed: 0.12 }] },
  'champi+os': { n: 'Fricassée du cimetière', who: 'osric', say: 'Je préfère ne pas savoir de qui.' },
  'champi+fer': { n: 'Ragoût de mineur', who: 'forge', say: 'Mon père faisait le même. Il est mort. Pas du ragoût.', more: ['une bombe de plus', { bombMax: 1 }] },
  'champi+cendre': { n: 'Bolet explosif', who: 'braise', say: 'Tout le monde recule. Et mâche doucement.', more: ['une bombe à chaque esquive parfaite', { chainBomb: 1 }] },
  'miel+miel': { n: 'Bol de cire', who: 'melisse', say: 'Ce n’est pas du miel, tu sais. C’est une bougie. Tu manges une bougie.' },
  'miel+os': { n: 'Os confits', who: 'osric', say: 'J’ai les genoux qui collent. C’est agréable.' },
  'miel+fer': { n: 'Clous au caramel', who: 'forge', say: 'Hmm. Encore.', more: ['+3 vie par ennemi vaincu', { killHeal: 3 }] },
  'miel+cendre': { n: 'Caramel raté', who: 'braise', say: 'Raté ? C’est le meilleur moment du caramel.' },
  'os+os': { n: 'Soupe aux cailloux', who: 'perle', say: 'Ce sont des osselets. Tu nous fais manger des osselets.' },
  'os+fer': { n: 'Potée du chevalier', who: 'forge', say: 'Ça tient au corps. Ça tient tout seul, même.', more: ['+15 % d’épines', { thorns: 0.15 }] },
  'os+cendre': { n: 'Fond de tiroir', who: 'perle', say: 'Je l’inscris au registre. Rubrique « incidents ».' },
  'fer+fer': { n: 'Bouillon de clous', who: 'forge', say: 'Hmm. Manque de fer.' },
  'fer+cendre': { n: 'Soupe de guerre', who: 'braise', say: 'On servait ça la veille des grosses missions. On n’a jamais su si ça aidait ou si on avait juste envie d’y aller.', more: ['+20 % de dégâts critiques', { critDmg: 0.2 }] },
  'cendre+cendre': { n: 'Rien, mais chaud', who: 'gamin', say: 'Il n’y a rien dans mon bol. Mais c’est chaud. J’aime bien.' },
};
export const RECIPES = Object.keys(DISH).length;
const key = (a: string, b: string): string => [a, b].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)).join('+');
const effect = (k: string): string => { const [a, b] = k.split('+'), m = DISH[k].more; return (a === b ? [`${ING[a][0]}, deux fois`] : [ING[a][0], ING[b][0]]).concat(m ? [m[0]] : []).join(', '); };
/** Effet complet d'une soupe, pour la fiche du héros. */
export function meal(k: string): { n: string; d: string; m: Mods } | null {
  if (!DISH[k]) return null; const s = {} as Stats, sum = (m: Mods): void => { for (const q in m) s[q as keyof Stats] = 0 + (s[q as keyof Stats] ?? 0); addMods(s, m); }; for (const i of k.split('+')) sum(ING[i][1]); if (DISH[k].more) sum(DISH[k].more[1]);
  return { n: DISH[k].n, d: effect(k), m: s };
}
const owned = (s: Story): string[] => ORDER.filter(i => (s.bag[i] ?? 0) > 0);

export function* cook(d: Director, T: Tale, feu?: { x: number; z: number }): Play {
  const g = T.g, s = T.story, book = s.recipes ??= [];
  if (owned(s).reduce((n, i) => n + s.bag[i], 0) < 2) { yield feu ? d.tell('Il faut deux ingrédients. La campagne en est pleine.') : d.say('braise', 'Il me faut deux choses à mettre dedans. Dehors, ça se ramasse. Ne me demande pas si ça se mange.'); return; }
  const pick = function* (q: string, a?: string): Generator<any, string, any> {
    const l = owned(s).filter(i => i !== a || s.bag[i] > 1); yield d.choose([...l.map(i => { const k = a && key(a, i); return { t: `${BAG[i].name} (${s.bag[i] - (i === a ? 1 : 0)})`, d: k ? (book.includes(k) ? `${DISH[k].n} : ${effect(k)}.` : `Jamais essayé. ${ING[i][0]}, et peut-être mieux.`) : ING[i][0] }; }), { t: 'Rien, finalement' }], false, q); return d.skipping ? '' : l[d.picked] ?? '';
  };
  const a: string = yield* pick('Dans la marmite'); if (!a) return; const b: string = yield* pick(`${BAG[a].name}, et puis ?`, a); if (!b) return;
  const k = key(a, b), dish = DISH[k], fresh = !book.includes(k), B = feu ? null : d.who('braise'), x = feu ? feu.x : B!.x + Math.sin(B!.rot) * 0.9, z = feu ? feu.z : B!.z + Math.cos(B!.rot) * 0.9; s.bag[a]--; s.bag[b]--; s.meal = k; tieIn(g.run); g.refresh(); g.run.hp = derive(g.run).maxHp;
  if (!feu) d.act('braise', 'Interact'); d.sound('fuse', 0.6); for (const [i, c] of [ING[a][2], ING[b][2]].entries()) { g.fx.burst(x, 0.9, z, { n: 14, color: c, speed: 1.6, up: 3, life: 0.9, size: 0.16, grav: -2 }); g.fx.pillar(x, z, 0.5, 2 + i, c, 0.9); d.sound('potion', 0.7, 0.8 + i * 0.3); yield 0.55; }
  d.sound(fresh ? 'perfect' : 'buy', 0.7); yield d.card(dish.n, `${fresh ? 'Nouvelle recette ! ' : ''}${effect(k)}.`, 2.8); d.uncard();
  if (fresh) {
    book.push(k); if (d.folk.has(dish.who)) { if (dish.who !== 'braise') d.on1(dish.who, 3.2); yield d.say(dish.who, dish.say, { act: 'Cheer' }); }
    const n = book.length; if (n === 7 || n === 14) { g.run.pts++; g.gain('🍲', `${n} recettes`, 'Braise t’apprend un tour. Un point de compétence.', '#ff9a5a', 'relic'); }
    if (n === RECIPES) { const r = g.things.relic(true); if (r) g.things.giveRelic(r); g.gain('🍲', 'Le carnet est plein', 'Vingt et une soupes. Aucune plainte officielle.', '#ffd070', 'relic'); }
  }
  if (feu) { yield d.tell(fresh ? 'Une recette de plus dans le carnet. Ça tient jusqu’au retour au village.' : 'Ça tient au ventre jusqu’au retour au village.'); return; }
  d.two('zero', 'braise', 5.6, { h: 1.25 }); yield d.say('braise', fresh ? 'Je la note. Ça tient jusqu’à ton retour.' : 'Comme d’habitude. Ça tient jusqu’à ton retour.');
}
export const soupLine = (s: Story): string => { const m = s.meal && meal(s.meal); return m ? `Au ventre : ${m.n}. ${m.d}.` : `Deux matières, un effet jusqu’au retour. Carnet : ${s.recipes?.length ?? 0}/${RECIPES}.`; };
