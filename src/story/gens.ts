/** Les habitants anonymes : allures (pour les deux dessins), prénoms, métiers, et ce qu'ils se racontent. */
import type { LookDef } from '../render/model.ts';
import { cloth } from '../render/dye.ts';
import type { Rng } from '../core/rng.ts';
import type { Job } from './sites.ts';

const A = { scale: 0.82, head: 0.74 }, nocape = /_Cape/, bare = /_Hat|_Helmet|_Cape/;
export type Sort = 'homme' | 'femme' | 'garde' | 'artisan' | 'bucheron' | 'erudit' | 'voyageur' | 'soldat' | 'enfant' | 'fille';
type Teint = [number, number, number];
/** Teinte d'habit pour l'ancien dessin (teinte, saturation, clarté) et pour le réaliste (décalage, saturation, clarté). */
const ROBES: [number, number, number, Teint][] = [[0.08, 0.5, 0.9, [0, 1, 1]], [0.32, 0.5, 0.8, [0.22, 0.75, 0.95]], [0.58, 0.55, 0.9, [0.5, 0.7, 0.95]], [0.98, 0.6, 0.85, [-0.07, 1.25, 0.95]], [0.12, 0.35, 1.15, [0.03, 0.45, 1.2]], [0.75, 0.35, 0.8, [0.68, 0.55, 0.85]], [0.05, 0.3, 0.6, [0.02, 0.5, 0.7]], [0.45, 0.45, 0.8, [0.38, 0.6, 0.9]]];
const CORPS: Record<Sort, { old: LookDef; real: string[]; woman?: boolean; rs?: number }> = {
  homme: { old: { char: 'Rogue_Hooded', ...A, hide: nocape }, real: ['medieval-villager'] }, femme: { old: { char: 'Mage', ...A, scale: 0.79, hide: bare }, real: ['elf', 'druid', 'witch'], woman: true },
  garde: { old: { char: 'Knight', ...A, hide: nocape }, real: ['armored-knight', 'female-knight'] }, soldat: { old: { char: 'Knight', ...A, hide: bare }, real: ['leather-armor-warrior'] }, artisan: { old: { char: 'Barbarian', ...A, hide: bare }, real: ['dwarf', 'viking'] }, bucheron: { old: { char: 'Barbarian', ...A, hide: bare }, real: ['viking', 'barbarian'] },
  erudit: { old: { char: 'Mage', ...A, hide: nocape }, real: ['wizard'] }, voyageur: { old: { char: 'Rogue_Hooded', ...A }, real: ['hooded-rogue'] },
  enfant: { old: { char: 'Rogue_Hooded', scale: 0.54, head: 0.95, hide: nocape }, real: ['medieval-villager'], rs: 0.68 }, fille: { old: { char: 'Mage', scale: 0.52, head: 0.95, hide: bare }, real: ['elf'], woman: true, rs: 0.68 },
};
export interface Gens { look: LookDef; kid: boolean; woman: boolean; }
export function gens(k: Sort, r: Rng): Gens {
  const c = CORPS[k], real = r.pick(c.real), [h, s, l, teint] = r.pick(ROBES), woman = real === 'female-knight' || !!c.woman, armor = k === 'garde' || k === 'soldat', kid = !!c.rs;
  return { look: { ...c.old, scale: c.old.scale * r.range(0.96, 1.05), dye: cloth(c.old.char, h, s, l), real, woman, teint: armor ? [0, r.range(0.7, 1.1), r.range(0.85, 1.05)] : teint, rs: (c.rs ?? 1) * r.range(0.96, 1.04), ...(kid ? { rh: 1.18 } : {}) }, kid, woman };
}
/** Modèles que peuvent porter les habitants. */
export const CORPS_REELS = [...new Set(Object.values(CORPS).flatMap(c => c.real))];
/** Qui fait ce métier. */
export const SORT: Partial<Record<Job, Sort[]>> = { forge: ['artisan'], bois: ['bucheron'], garde: ['garde', 'soldat'], etal: ['femme', 'homme', 'artisan'], peche: ['homme', 'voyageur'], beche: ['homme', 'femme'] };
export const FOULE: Sort[] = ['homme', 'femme', 'homme', 'femme', 'artisan', 'enfant', 'femme', 'voyageur', 'homme', 'fille', 'bucheron', 'erudit', 'femme', 'homme', 'soldat', 'enfant'];

export const NOMS = { m: 'Anselme Bertin Colas Doran Eustache Firmin Gaspard Hugon Isidore Jacquot Lubin Matelin Norbert Odilon Perrin Quentin Robin Sylvain Thibaut Ulric Vivien Yvain'.split(' '), f: 'Alix Bérengère Clémence Denise Églantine Flore Guenièvre Hermine Isaure Jehanne Lison Mahaut Nicolette Odette Pétronille Rosine Sibylle Tiphaine Ursule Violette Ysabeau Zélie'.split(' ') };
export const METIER: Record<Sort, [string, string]> = { homme: ['habitant', 'habitante'], femme: ['habitant', 'habitante'], garde: ['garde', 'garde'], soldat: ['milicien', 'milicienne'], artisan: ['artisan', 'artisane'], bucheron: ['bûcheron', 'bûcheronne'], erudit: ['érudit', 'érudite'], voyageur: ['de passage', 'de passage'], enfant: ['enfant', 'enfant'], fille: ['enfant', 'enfant'] };

/** Dialogues entre passants : A, B, A, B… `de` et `a` : chapitres où ils ont un sens. */
export const PAROTTES: { de?: number; a?: number; l: string[] }[] = [
  { l: ['Ton puits a un goût de cire.', 'C’est pas le puits, c’est ta tasse.', 'C’est une bougie, ma tasse.', 'Voilà.'] },
  { l: ['J’ai vu une gelée ce matin.', 'Grosse ?', 'Polie. Elle m’a laissé passer.'] },
  { l: ['Le pain a encore augmenté.', 'De prix ?', 'De taille. Le prix aussi.'] },
  { l: ['Ma belle-mère vient dimanche.', 'Longtemps ?', 'Elle a apporté son armoire.'] },
  { l: ['Tu sais compter jusqu’où, toi ?', 'Douze.', 'Et après ?', 'Après j’ai plus d’œufs.'] },
  { l: ['On dit qu’il y a un trésor dans la crypte.', 'On dit surtout qu’il y a une crypte.', 'Ah. Oui. Vu comme ça.'] },
  { l: ['Le chat m’a volé mon poisson.', 'Il l’a mangé ?', 'Il l’a revendu.'] },
  { l: ['J’ai rêvé que je volais.', 'Comme un oiseau ?', 'Comme Yse. On m’a couru après.'] },
  { l: ['Il fait bon, aujourd’hui.', 'Tu dis ça tous les jours.', 'Et tous les jours j’ai raison.'] },
  { l: ['Tu as fini ton toit ?', 'Presque. Il manque le dessus.', 'C’est pas un détail.'] },
  { l: ['Le forgeron m’a souri.', 'Le forgeron ? Souri ?', 'Ou alors il avait une poussière.', 'C’était une poussière.'] },
  { l: ['Je cherche un mari.', 'Perdu ?', 'Non, neuf.'] },
  { l: ['Tu crois que les poules nous comprennent ?', 'La mienne, oui. Elle fait semblant.'] },
  { l: ['Osric m’a parlé de ses os.', 'Lesquels ?', 'Tous. Un par un.'] },
  { l: ['J’ai planté des navets.', 'Et ?', 'Et c’est tout. C’est ça, les navets.'] },
  { l: ['Tu marches comme un canard.', 'J’ai appris avec le mien.', 'Il est où ?', 'Il court, lui.'] },
  { l: ['Mon cousin est parti à l’aventure.', 'Il est revenu ?', 'Sa chaussure, oui.'] },
  { l: ['Garance m’a appris à parer.', 'Et tu pares ?', 'Avec le front. Pour l’instant.'] },
  { l: ['On joue aux dés ce soir ?', 'Tu triches.', 'Oui, mais avec élégance.'] },
  { l: ['J’ai échangé ma vache contre des haricots.', 'Magiques ?', 'Non. Verts.'] },
  { a: 2, l: ['La Grande Bougie brûle bien.', 'Elle est un peu plus petite qu’hier.', 'C’est toi qui grandis.'] },
  { a: 2, l: ['Le petit nouveau de la Guilde, tu l’as vu ?', 'Celui qui range tout ?', 'Celui-là. Il a balayé une gelée.'] },
  { de: 1, l: ['On a balayé la crypte, il paraît.', 'Qui ça ?', 'Le nouveau. Avec une épée.', 'Drôle de balai.'] },
  { de: 2, l: ['Il fait plus sombre, non ?', 'C’est le soir.', 'Il est midi.', 'Alors oui.'] },
  { de: 3, l: ['Je garde mes bougies pour l’hiver.', 'C’est déjà l’hiver ?', 'Dans ma cave, oui.'] },
  { de: 3, l: ['Tu dors, toi, la nuit ?', 'D’un œil.', 'Et l’autre ?', 'Il surveille le premier.'] },
  { de: 4, l: ['Reste près des lampes.', 'Et si elles s’éteignent ?', 'On se tiendra la main. Discrètement.'] },
  { de: 4, l: ['La nuit dure, cette fois.', 'Elle finira. Elles finissent toutes.', 'Tu es sûr ?', 'Non. Mais je le dis bien.'] },
  { de: 5, l: ['Quand ça ira mieux, je repeins la porte.', 'En quoi ?', 'En jaune. Très jaune.'] },
];
/** Au héros. */
export const BONJOUR: { k?: Sort[]; j?: Job; de?: number; a?: number; t: string }[] = [
  { t: 'Salut ! Belle journée pour ne pas mourir.' }, { t: 'Oh, c’est toi. Tu es moins grand que dans l’histoire.' }, { t: 'Si tu passes au pré, dis bonjour à ma vache.' }, { t: 'Essuie tes bottes. Oui, même dehors.' }, { t: 'Tu as du slime sur l’épaule. Non, l’autre.' },
  { t: 'Mes genoux annoncent la pluie. Ils se trompent toujours.' }, { t: 'Reviens entier. En morceaux, c’est long à recoudre.' }, { t: 'La Guilde paie bien ? C’est pour mon beau-frère.' }, { t: 'J’ai entendu un coffre éternuer, une fois. N’ouvre pas ceux-là.' },
  { j: 'forge', t: 'Attends… Voilà. Droite. Presque droite.' }, { j: 'forge', t: 'Le fer noir, ça se tape froid et ça se paie chaud.' }, { j: 'bois', t: 'Une bûche, deux moitiés. Toujours deux. Je vérifie.' }, { j: 'bois', t: 'Je leur parle avant. Ça évite les échardes.' }, { j: 'beche', t: 'Marche pas dans les carottes. Elles se vexent.' }, { j: 'beche', t: 'La terre est basse, et moi je suis grand. Voilà mon drame.' },
  { j: 'balai', t: 'Je balaie, ça revient. C’est une relation.' }, { j: 'puits', t: 'Si tu entends une voix au fond, ne réponds pas. C’est mon oncle.' }, { j: 'banc', t: 'Je ne fais rien, et je le fais bien.' }, { j: 'peche', t: 'Chut. Il y en a un qui réfléchit.' }, { j: 'table', t: 'Santé ! À ceux qui descendent. Et à ceux qui remontent.' }, { j: 'cueille', t: 'Les rouges, oui. Les bleues, non. Les qui clignotent, jamais.' },
  { k: ['garde', 'soldat'], t: 'Rien à signaler. C’est ça qui m’inquiète.' }, { k: ['garde', 'soldat'], t: 'Tu as de quoi te battre ? Une potion ? Deux ? Bon.' }, { k: ['garde', 'soldat'], t: 'La nuit, on compte les ombres. Il en manque jamais, il y en a trop.' },
  { k: ['enfant', 'fille'], t: 'C’est vrai que tu as parlé à une araignée ?' }, { k: ['enfant', 'fille'], t: 'Quand je serai grand, je serai un coffre. Un qui mord.' }, { k: ['enfant', 'fille'], t: 'On joue à la Guilde. Toi tu fais le monstre.' }, { k: ['erudit'], t: 'J’étudie le zéro. Il n’y a rien à en dire, et j’ai déjà trois volumes.' }, { k: ['voyageur'], t: 'Je viens de loin. Enfin, de derrière la colline. Mais je marche lentement.' }, { k: ['bucheron'], t: 'Les arbres qui marchent, c’est non. Question de principe.' },
  { de: 3, t: 'Ferme bien ta porte, ce soir.' }, { de: 4, t: 'Prends ma lampe si tu veux. Non. Garde l’idée, plutôt.' }, { de: 5, t: 'Tout le monde parle de toi à voix basse. C’est bon signe.' },
];
/** Cris de marché et petits mots. */
export const CRIS = ['Elles sont belles, mes pommes !', 'Deux navets pour le prix de deux !', 'Bougies fraîches du jour !', 'Goûtez ! C’est presque gratuit !', 'Du drap qui ne gratte plus !', 'Dernier fromage avant le prochain !'];
export const HEP = ['Hep !', 'Bonjour !', 'Tiens, le héros.', 'Salut !', 'Bonne route !'];
export const AH = ['Pardon !', 'Oups, excuse-moi.', 'Je passe, je passe.', 'Ouh là !'];
