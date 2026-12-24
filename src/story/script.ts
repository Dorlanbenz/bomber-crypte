/** Le récit : les étapes, et chaque scène écrite comme une petite pièce. Une réplique par idée, jamais de remplissage. */
import * as THREE from 'three';
import { clone } from '../render/assets.ts';
import { HEROES, type HeroId } from '../data/items.ts';
import { heroLook } from '../game/hero.ts';
import { portrait } from '../render/portrait.ts';
import { TOUCH } from '../ui/touch.ts';
import type { Director, Play } from './director.ts';
import type { Tale } from './tale.ts';
import type { ZoneId } from './zones.ts';

export type Scene = (d: Director, T: Tale) => Play;
export interface Step {
  id: string; ch: number; zone: ZoneId; goal: string;
  /** Au village : l'habitant à qui parler, et sa scène. */
  talk?: string; scene?: Scene;
  /** Sur le terrain : arrivée, face au gardien, départ. `hunt` : ennemis à vaincre quand il n'y a pas de gardien. */
  enter?: Scene; before?: Scene; end?: Scene; hunt?: number; direct?: boolean;
}
export const SPARK_KEY = TOUCH ? 'le bouton à la bougie' : '3 ou Y';
const RAIN = [['chevalier', 'Chevalier', 'Épée, bouclier, contre-attaque.'], ['artificier', 'Artificier', 'Arbalète, esquive, plus de bombes.'], ['mage', 'Mage', 'Bâton, boucliers, élémentaires.']] as const;
const near = (d: Director, dx: number, dz: number): [number, number] => { const z = d.who('zero'); return [z.x + dx, z.z + dz]; };

/** Quelqu'un entre dans le champ à côté du héros, tourné vers lui. */
function join(d: Director, id: string, dx: number, dz: number): void { const [x, z] = near(d, dx, dz), b = d.enter(id, x, z); b.rot = b.look = Math.atan2(-dx, -dz); }

const chute: Scene = function* (d, T) {
  const z = d.who('zero'); z.look = z.rot = Math.PI; T.g.eng.fade = 1; yield d.card('23 h 47', 'Salle machine, un mardi de décembre', 3); d.uncard(); T.g.fadeIn();
  d.cam(z.x, z.z - 1, 12, { y: 0.5, p: 0.5, h: 1.1 }); d.cam(z.x, z.z - 0.8, 4.6, { y: 0.75, p: 0.3, h: 1.25, cut: false, rate: 0.5 }); yield 2.2;
  yield d.say('zero', 'Une erreur. Il en reste une seule. Elle est toute petite.');
  d.cam(z.x, z.z, 4.4, { y: Math.PI - 0.62, p: 0.2, h: 1.1 }); yield d.say('zero', 'Je la corrige avant minuit, et j’ai le droit de dormir.');
  d.cam(z.x, z.z - 1.2, 2.6, { y: 0.12, p: 0.16, h: 1.3 }); d.sound('ui', 0.5, 0.6); yield d.tell('Sur l’écran, le curseur clignote. On dirait une flamme.');
  d.cam(z.x, z.z, 3.8, { y: Math.PI - 0.7, p: 0.24, h: 1 }); d.sound('fuse', 0.8); yield d.say('zero', 'Il y a toujours eu une trappe sous cette chaise ?');
  d.cam(z.x, z.z, 7, { y: 0.8, p: 0.7, h: 0.4 }); yield d.tell('Il n’y a jamais eu de trappe sous cette chaise.');
  d.sound('gate', 1); z.pose('Jump_Idle'); T.g.fx.pillar(z.x, z.z, 1.1, 5, 0xffc060, 1.2); let t = 0; if (!d.skipping) while (t < 0.9) { t += 1 / 60; z.y = -t * t * 7; yield 0.001; }
  T.g.fadeTo1(); yield 0.7; z.pose(null); z.y = 0; T.next();
};

const bureau: Scene = function* (d, T) {
  const g = T.g, z = d.who('zero'); z.look = z.rot = Math.PI; d.enter('cierge', z.x, z.z - 5.2, 0);
  d.cam(z.x, z.z - 2, 11, { y: 0.5, p: 0.4, h: 1.2 }); d.cam(z.x, z.z - 2.4, 7.6, { y: 0.8, p: 0.22, h: 1.2, cut: false, rate: 0.4 }); yield 1.5;
  yield d.say('cierge', 'Suivant.');
  yield d.say('zero', 'Je suis mort ?');
  d.on1('cierge', 3.8); yield d.say('cierge', 'Non. Pour ça, c’est le guichet d’en face. Ici, ce sont les transferts.');
  yield d.say('cierge', 'Nom ? … Illisible. J’écris « illisible ».');
  yield d.say('cierge', 'Fonction souhaitée ?');
  const ids = RAIN.map(r => r[0] as HeroId); yield d.choose(RAIN.map(r => ({ t: r[1], d: r[2], img: portrait(g.eng, heroLook(r[0])) })), true, 'Tu coches');
  const pick = d.skipping ? 1 : d.picked;
  yield d.say('cierge', `${HEROES[ids[pick]].name}. Quelle originalité. Et la douleur, vous la prenez comment ?`);
  yield d.choose([{ t: 'Légère', d: 'Je viens pour l’histoire.' }, { t: 'Normale', d: 'Je veux que ça résiste.' }, { t: 'Entière', d: 'Je n’ai pas dormi, je ne sentirai rien.' }], true, 'Tu coches'); const diff = d.skipping ? 1 : d.picked;
  T.enlist(ids[pick], diff); d.two('cierge', 'zero', 6.4);
  yield d.say('cierge', 'Il me reste une compétence à vous attribuer. Pluie de météores : prise. Épée sacrée : prise. Invincibilité : en réparation.');
  yield d.say('cierge', 'Ah. Il reste Étincelle. Rang F.');
  yield d.say('zero', 'Et ça fait quoi ?');
  d.on1('cierge', 3.4); yield d.say('cierge', 'Ça allume une bougie.');
  yield d.say('zero', 'Une bougie. Les autres ont des météores, et moi une bougie.');
  yield d.say('cierge', 'Une à la fois. Ne vous dispersez pas.');
  yield d.say('cierge', 'Entraînez-vous, surtout. Nous tenons beaucoup à ce que vous brilliez.', { act: 'Spellcast_Raise' });
  d.sound('gong', 0.9); g.shake(0.5); d.cam(z.x, z.z, 6.5, { y: 0.8, p: 0.7, h: 0.4 }); yield d.say('zero', 'Attendez, encore une trapp');
  d.sound('gate', 1); z.pose('Jump_Idle'); let t = 0; if (!d.skipping) while (t < 0.9) { t += 1 / 60; z.y = -t * t * 7; yield 0.001; }
  g.fadeTo1(); yield 0.7; z.pose(null); z.y = 0; T.next();
};

const eveil: Scene = function* (d, T) {
  const g = T.g, z = d.who('zero'); T.g.eng.fade = 1; yield d.card('Ailleurs', 'Niveau 1. Zéro pièce. Une potion.', 3); d.uncard(); g.fadeIn();
  d.cam(z.x, z.z, 13, { y: 0.5, p: 0.6, h: 2 }); if (!d.skipping) { z.y = 9; z.pose('Jump_Idle'); let v = 0; while (z.y > 0) { v += 0.35; z.y = Math.max(0, z.y - v / 60 * 1.6); yield 0.001; } g.shake(0.7); d.sound('slam', 1); g.fx.ring(z.x, z.z, 2.6, 0xd8ffb0, 0.6); z.pose(null); } z.y = 0;
  d.cam(z.x, z.z, 6.4, { y: 0.9, p: 0.2, h: 1.1, cut: false, rate: 1.4 }); yield 0.8;
  yield d.say('zero', 'Aïe. Bon. De l’herbe, un ciel, et de la gelée qui marche.');
  join(d, 'osric', 7, 2); d.sound('alert'); const [ox, oz] = near(d, 2.1, 0.8); yield d.go('osric', ox, oz, 5.2); d.two('osric', 'zero', 5.6);
  yield d.say('osric', 'NE BOUGE PAS ! Enfin si, bouge ! Elles sont trois et j’ai perdu mon épée dans la première !');
  yield d.say('zero', 'Tu es un squelette.');
  yield d.say('osric', 'Stagiaire ! Osric, squelette stagiaire. On m’a mis là pour effrayer les voyageurs. Tu as peur ?');
  yield d.say('zero', 'J’ai un partiel demain. Ma peur est déjà prise.');
  d.on1('osric', 3.6); yield d.say('osric', 'Oh ! Ta main ! Tu as une Étincelle ! C’est pour les bougies, ça, non ?');
  yield d.say('zero', 'Il paraît.');
  yield d.say('osric', 'Essaie quand même ! Au pire, elles auront une bougie.');
  d.stay('osric'); T.set('spark', 1);
};
const eveilFin: Scene = function* (d) {
  join(d, 'osric', 2, 0.6); d.two('osric', 'zero', 5.6);
  yield d.say('osric', 'Elle a explosé. Tu as allumé une gelée et elle a EXPLOSÉ.', { act: 'Cheer' });
  yield d.say('zero', 'Il devait y avoir une bougie dedans.');
  yield d.say('osric', 'Dans une gelée ?');
  d.on1('zero', 3.6); yield d.say('zero', 'Je n’ai pas dormi depuis deux jours, Osric. On fait avec les explications qu’on a.');
  yield d.say('osric', 'Viens ! Lumignon est au bout du chemin. Il y a une guilde, de la soupe, et un cristal qui mesure ta puissance !');
};

const cristal: Scene = function* (d, T) {
  const g = T.g, z = d.who('zero'); T.g.eng.fade = 1; d.cam(34, 34, 34, { y: 0.35, p: 0.62, h: 2 }); d.cam(34, 28, 23, { y: 0.8, p: 0.4, h: 2, cut: false, rate: 0.35 }); g.fadeIn(); yield d.card('Lumignon', 'Deux cents habitants, une guilde, une bougie', 3.4); d.uncard();
  z.x = 40; z.z = 26.4; z.look = z.rot = Math.PI; const p = d.who('perle'); p.x = 41; p.z = 23.4; join(d, 'osric', -1.7, 1); d.enter('aurelien', 44.6, 27, -1.6); d.enter('garance', 46.4, 26, -1.6); const b = d.who('braise'); b.x = 35; b.z = 23.6;
  d.two('perle', 'zero', 6); yield d.say('perle', 'Nouvel aventurier ? La main sur le cristal. On ne le lèche pas, on a déjà demandé.');
  d.on1('zero', 4); d.sound('shrine'); g.fx.pillar(40.6, 24.8, 0.6, 4, 0x9ad8ff, 1.6); g.fx.ring(40.6, 24.8, 2.4, 0x9ad8ff, 0.8); yield 1; d.sound('gong', 0.7, 1.4); yield d.card('000', 'Mana mesuré', 2.4); d.uncard();
  d.on1('perle', 3.6); yield d.say('perle', 'Zéro. Trente ans que je tiens ce guichet. Le chat du boulanger fait douze.');
  d.sound('laugh', 0.8); d.cam(43, 26, 7, { y: 0.2, p: 0.2, h: 1.3 }); yield d.say('foule', 'Zéro ! Il fait zéro !');
  d.on1('aurelien', 3.8); yield d.say('aurelien', 'Zéro. Au moins, c’est facile à retenir. Que quelqu’un lui donne un balai.', { act: 'Taunt' });
  d.on1('zero', 3.4); yield d.say('zero', 'Trois chiffres, trois zéros. D’habitude, un compteur qui affiche ça, c’est qu’il a fait le tour.');
  yield d.say('zero', 'Mais personne ne me demande.');
  yield d.go('braise', 38.3, 26.6, 3); d.two('braise', 'zero', 5.8); yield d.say('braise', 'Ça suffit, vous autres. Toi, Zéro. Tu as deux bras ?');
  yield d.say('zero', 'Les deux.');
  yield d.say('braise', 'Tu es plus complet que la moitié de mon équipe. Il y a des gelées plein le pré et personne n’en veut. Tu prends ?');
  yield d.say('zero', 'C’est payé ?');
  yield d.say('braise', 'En soupe. Pars par le chemin du sud quand tu es prêt.');
  b.x = 35; b.z = 23; b.look = 0; T.set('nom', 1); T.next();
};

const reineAvant: Scene = function* (d, T) {
  join(d, 'osric', -1.8, 1); const f = T.boss(); if (f) { d.cam(f.x, f.z, 9, { y: 0.4, p: 0.25, h: 1.4 }); yield 1; }
  yield d.say('zero', 'Celle-là a une couronne.');
  yield d.say('osric', 'La Reine Gelée ! Les chevaliers d’Aurélien sont venus hier. Elle a mangé leur chariot.');
  yield d.say('zero', 'Et eux ?');
  yield d.say('osric', 'Ils ont écrit un rapport.');
};
const reineFin: Scene = function* (d) {
  join(d, 'osric', 2, 0.4); d.two('osric', 'zero', 5.4); yield d.say('osric', 'La Reine Gelée ! Avec un sort à bougies ! Personne ne va nous croire !', { act: 'Cheer' });
  yield d.say('zero', 'Tu as raison.'); yield d.say('osric', 'Oui !'); yield d.say('zero', 'Non, je veux dire : personne ne va nous croire.');
};
const retour1: Scene = function* (d, T) {
  d.enter('aurelien', 40.5, 26.5, -2); d.two('braise', 'zero', 6); yield d.say('zero', 'La Reine Gelée est vaincue.');
  yield d.say('perle', 'C’est noté ! « Reine Gelée, vaincue par l’Ordre du Flambeau, la veille, très affaiblie. »');
  yield d.say('zero', 'Pardon ?');
  d.on1('aurelien', 3.8); yield d.say('aurelien', 'Nous l’avions fatiguée. Tu peux garder la soupe.');
  d.on1('braise', 3.6); yield d.say('braise', 'Moi, je sais lire une brûlure. Celle-là part de l’intérieur.');
  yield d.say('braise', 'Je te monte au rang E. Et je te donne du sérieux : Fulbert, mon mage, est descendu dans les Caves hier. Il n’est pas remonté.');
  yield d.say('zero', 'Il est tombé sur quoi ?');
  yield d.say('braise', 'Des torches. Il a peur du feu.'); T.earn(40, 45, 'Reine Gelée'); T.next();
};
const cavesEntree: Scene = function* (d) {
  join(d, 'osric', 1.8, 0.8); d.two('osric', 'zero', 5.6); yield d.say('osric', 'Les Caves ! C’est là que je suis né. Enfin, que je me suis relevé.');
  yield d.say('osric', 'Avant, on y dormait. Et puis le Roi a commencé à demander des mèches.');
  yield d.say('zero', 'Des mèches ?'); d.on1('osric', 3.4); yield d.say('osric', 'Tout le monde en a une ! Là, au milieu. C’est ce qui tient chaud. Quand on te la prend, tu travailles pour lui.');
};
const capitaineAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 8, { y: 0.5, p: 0.22, h: 1.6 }); yield 1; } yield d.say('foule', 'Au nom du Roi : présentez votre mèche. Elle sera pesée, coupée, et mise à l’abri.', { name: 'Le Capitaine' });
  yield d.say('zero', 'À l’abri de quoi ?'); yield d.say('foule', 'De ce qui arrive aux gens qui brillent.', { name: 'Le Capitaine' });
};
const capitaineFin: Scene = function* (d, T) {
  join(d, 'fulbert', 2, 0.2); d.two('fulbert', 'zero', 5.6); yield d.say('fulbert', 'C’est éteint ? Dis-moi que c’est éteint.');
  yield d.say('zero', 'Fulbert ? Braise m’envoie. Tu es un mage, et tu as peur du feu.');
  yield d.say('fulbert', 'J’ai lu ce que c’est, le feu ! Personne d’autre n’a lu !'); d.on1('fulbert', 3.4);
  yield d.say('fulbert', 'Et toi tu… ta flamme, elle a sauté de l’un à l’autre. Une Étincelle ne fait pas ça. Aucun livre ne dit ça.');
  yield d.say('zero', 'Elle grandit, je crois.'); yield T.rise(1, d);
};
const retour2: Scene = function* (d, T) {
  d.enter('garance', 38.4, 25.6, -2.2); d.two('braise', 'zero', 6); yield d.say('braise', 'Fulbert est rentré. Il s’est caché dans la réserve d’eau, il va très bien.');
  yield d.say('garance', 'Braise. L’Ordre vient de me renvoyer.'); d.on1('garance', 3.6);
  yield d.say('garance', 'J’ai écrit dans mon rapport que c’est Zéro qui a vaincu la Reine. Aurélien m’a demandé de corriger. J’ai refusé.');
  yield d.say('zero', 'Tu as perdu ta place pour ça ?'); yield d.say('garance', 'J’ai perdu ma place pour avoir écrit ce que j’ai vu. Ne te crois pas important.');
  d.on1('braise', 3.8); yield d.say('braise', 'Bon. Un mage qui a peur du feu, une chevalière honnête, un squelette stagiaire, et un zéro.');
  yield d.say('braise', 'Vous savez comment l’Ordre appelle les gens qu’on a jugés trop vite ? Des mèches courtes. Je trouve que ça ferait un beau nom de guilde.', { act: 'Cheer' });
  d.sound('win', 0.8); yield d.card('Les Mèches Courtes', 'Chapitre 2', 3.6, 'meches'); d.uncard();
  yield d.say('braise', 'Première mission : le Bois aux Lanternes s’éteint. Quelqu’un y détrousse mes livreurs, et quelque chose y mange la lumière.');
  yield d.say('garance', 'Je peux venir, si tu me le demandes correctement.'); T.earn(70, 60, 'Fulbert retrouvé'); T.set('mates', 1); T.set('mate', 1); T.next();
};
const boisEntree: Scene = function* (d, T) {
  const z = d.who('zero'); d.cam(z.x, z.z, 9, { y: 0.5, p: 0.35, h: 1.4 }); yield d.tell('Les champignons éclairent le sentier. Un sur deux est éteint.');
  join(d, 'yse', -2.2, 0.8); d.two('yse', 'zero', 5.4); yield d.say('yse', 'Joli porte-monnaie. Un peu léger.'); yield d.say('zero', 'C’est le mien.');
  yield d.say('yse', 'C’était. Tiens, je te le rends : c’est trop triste, dedans.'); d.on1('yse', 3.4);
  yield d.say('yse', 'Tes livreurs, je les ai délestés pour qu’ils courent plus vite. La Vieille Souche les suivait. Tu peux me remercier.');
  yield d.say('zero', 'Tu connais le chemin ?'); yield d.say('yse', 'Je connais tous les chemins. C’est les gens qui se perdent.'); T.set('yse', 1);
};
const soucheAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 10, { y: 0.5, p: 0.28, h: 2 }); yield 1.4; } yield d.say('foule', 'Encore un… petit… soleil…', { name: 'La Vieille Souche' });
  yield d.say('zero', 'Elle parle de moi ?'); yield d.say('foule', 'J’en ai vu… douze… passer. Ils montent. Aucun… ne redescend.', { name: 'La Vieille Souche' });
};
const soucheFin: Scene = function* (d) {
  join(d, 'yse', 2, 0.6); d.two('yse', 'zero', 5.6); yield d.say('yse', 'Douze petits soleils. Tu as compris, toi ?'); yield d.say('zero', 'Non. Et je n’aime pas du tout l’idée d’être le treizième.');
  yield d.say('yse', 'Je viens avec toi. Pas pour toi. Pour la suite.');
  const [x, z] = near(d, -9, -5); d.enter('nox', x, z, 0.9); d.on1('nox', 6, { p: 0.08 }); d.sound('ghost', 0.8, 0.6); yield d.tell('Entre deux arbres, quelqu’un vous regarde. Le temps de cligner des yeux, il n’y a plus personne.');
};
const retour3: Scene = function* (d, T) {
  d.two('fulbert', 'zero', 5.6); yield d.say('fulbert', 'Il est quatre heures de l’après-midi.'); yield d.say('zero', 'Et ?'); yield d.say('fulbert', 'Et le soleil se couche. Hier c’était quatre heures dix.');
  d.cam(34, 34, 30, { y: 0.4, p: 0.3, h: 3 }); yield d.say('fulbert', 'Je l’ai dit à l’Ordre. On m’a répondu que le soleil n’a pas de comptes à me rendre.');
  d.on1('fulbert', 3.4); yield d.say('fulbert', 'Le Roi vole de plus en plus de mèches. Son Fossoyeur les entasse dans les Catacombes. Quelqu’un devrait compter combien.');
  yield d.say('zero', 'Quelqu’un.'); yield d.say('fulbert', 'Pas moi ! Il y a des cierges partout, là-dessous !'); T.earn(90, 70, 'Le Bois éclairé'); T.next();
};
const cataEntree: Scene = function* (d) { join(d, 'osric', 1.8, 0.8); d.two('osric', 'zero', 5.6); yield d.say('osric', 'Ne marche sur personne, d’accord ? Certains sont encore susceptibles.'); };
const fossoyeurAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 8.5, { y: 0.5, p: 0.22, h: 1.7 }); yield 1.2; } yield d.say('foule', 'Quarante mille deux cent six. Quarante mille deux cent sept. … Tu me fais perdre le compte.', { name: 'Le Fossoyeur' });
  yield d.say('zero', 'À quoi elles servent, ces mèches ?'); yield d.say('foule', 'À durer. Ce que ta greffière, elle, n’a jamais su faire.', { name: 'Le Fossoyeur' });
};
const noxVient: Scene = function* (d, T) {
  const g = T.g; yield T.rise(2, d); yield d.tell('Les mèches volées passent près de toi. Chacune laisse un peu de sa chaleur.');
  const [x, z] = near(d, 0, -5); g.fx.explosion(x, z, 2.4, 0x7080ff); d.sound('boom', 1); g.shake(1); d.enter('nox', x, z, 0); d.two('nox', 'zero', 7); yield 0.6;
  yield d.say('nox', 'Arrête de devenir fort.'); yield d.say('zero', 'Bonsoir à toi aussi.');
  d.on1('nox', 3.4); yield d.say('nox', 'Plus tu brilles, plus elle te trouve beau. Tu es presque mûr.'); yield d.say('zero', 'Qui ça, « elle » ?');
  yield d.say('nox', 'Rentre au village. Ouvre une boulangerie. Vis petit.'); d.sound('fuse'); yield d.say('nox', 'Sinon, je t’éteindrai moi-même. Ce sera plus gentil.');
  g.fx.explosion(d.who('nox').x, d.who('nox').z, 2.2, 0x7080ff); d.sound('boom', 0.9, 0.8); g.shake(0.8); d.drop('nox'); d.on1('zero', 3.6); yield 0.6; yield d.say('zero', 'Il a posé une bombe exactement comme moi.');
};
const defi: Scene = function* (d, T) {
  d.two('aurelien', 'zero', 6); yield d.say('aurelien', 'Zéro ! On me demande sans arrêt qui tu es. C’est lassant.'); yield d.say('aurelien', 'Le Tournoi du Flambeau a lieu ce soir. Le vainqueur garde la flamme de la ville un an. J’ai gagné les sept derniers.');
  yield d.say('zero', 'Et tu voudrais que je porte ton sac ?'); d.on1('aurelien', 3.5); yield d.say('aurelien', 'Je voudrais que tout le monde te voie perdre, qu’on n’en parle plus, et dormir.');
  yield d.say('garance', 'Il a peur.'); yield d.say('aurelien', 'Je n’ai PAS peur.', { act: 'Taunt' }); yield d.say('zero', 'D’accord. J’y serai.'); T.earn(110, 80, 'Le Fossoyeur'); T.next();
};
const areneEntree: Scene = function* (d, T) {
  T.g.eng.fade = 1; d.cam(34, 34, 34, { y: 0, p: 0.55, h: 2 }); d.cam(34, 34, 20, { y: 0.6, p: 0.35, h: 1.6, cut: false, rate: 0.4 }); T.g.fadeIn(); yield d.card('Le Tournoi du Flambeau', 'Trois combats, puis le champion', 3.6, 'flambeau'); d.uncard();
  d.enter('perle', 34, 27, 0); d.on1('perle', 5); yield d.say('perle', 'Mesdames, messieurs, gens de la fosse ! À ma gauche, rang F, mana mesuré : zéro… ZÉRO !', { act: 'Cheer' });
  d.sound('laugh', 0.8); d.on1('zero', 4); yield d.say('foule', 'Rentre chez toi !'); yield d.say('foule', 'Moi j’ai parié sur lui.'); yield d.say('foule', 'T’as parié combien ?'); yield d.say('foule', 'Zéro.');
};
const aurelienAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) d.cam(f.x, f.z, 6, { y: 0.4, p: 0.14, h: 1.5 }); yield 0.8; yield d.say('aurelien', 'Trois combats sans une égratignure. Tu triches, et je ne vois pas comment.');
  yield d.say('zero', 'J’allume des bougies.'); yield d.say('aurelien', 'Alors regarde un incendie.');
};
const areneFin: Scene = function* (d, T) {
  const [x, z] = near(d, 0, -3.2); const a = d.enter('aurelien', x, z, 0); a.pose('Sit_Floor_Idle'); d.two('aurelien', 'zero', 6); d.sound('win'); yield d.say('foule', 'ZÉ-RO ! ZÉ-RO ! ZÉ-RO !');
  yield d.say('aurelien', 'Relevez-vous, monseigneur, vous êtes si fort, monseigneur. Sept ans que j’entends ça.'); d.on1('aurelien', 3.6, { h: 0.9 });
  yield d.say('aurelien', 'La Reine Gelée, c’était toi. Les Caves, c’était toi. J’ai signé quand même.'); yield d.say('zero', 'Oui.'); yield d.say('aurelien', 'Tu ne vas rien ajouter ?');
  yield d.say('zero', 'Je suis étudiant. J’ai déjà rendu des projets de groupe tout seul.'); a.pose(null); d.act('aurelien', 'Interact'); yield d.say('aurelien', 'Je te dois une vérité, alors. Je te la rendrai.'); T.set('aurelien', 1); T.set('mates3', 1);
};
const versForges: Scene = function* (d, T) {
  d.two('forge', 'zero', 5.8); yield d.say('forge', 'Champion, hein. Ça ne remplit pas ma forge. Elle s’éteint.'); yield d.say('zero', 'Il n’y a plus de charbon ?'); yield d.say('forge', 'J’en ai plein. C’est le feu qui ne veut plus prendre.');
  d.on1('forge', 3.6); yield d.say('forge', 'Sous la montagne, il y a un Golem, dans les Forges Englouties. Il brûle depuis avant mon grand-père. Rapporte-moi de sa flamme.'); yield d.say('fulbert', 'Le soleil s’est couché à deux heures, aujourd’hui.'); yield d.say('forge', 'Dépêche-toi, gamin.'); T.earn(180, 90, 'Le Tournoi'); T.next();
};
const forgesFin: Scene = function* (d, T) {
  const g = T.g; join(d, 'osric', 2, 0.4); d.two('osric', 'zero', 5.6); yield d.say('osric', 'Sa mèche ! Elle fume encore. Tu crois que…'); d.on1('zero', 3.6); d.sound('fuse'); g.fx.pillar(d.who('zero').x, d.who('zero').z, 1.2, 6, 0xffa040, 1.4); yield T.rise(3, d);
  yield d.say('osric', 'Tu l’as rallumé. Il était mort, et tu l’as RALLUMÉ.'); yield d.say('zero', 'Une bougie éteinte, ça reste une bougie.');
  d.cam(d.who('zero').x, d.who('zero').z, 10, { y: 0.5, p: 0.5, h: 1.5 }); d.sound('gong', 1, 0.6); g.shake(0.6); yield d.tell('Loin au-dessus, la cloche de Lumignon sonne. Il est dix heures du matin.'); yield d.say('osric', 'Zéro ? Pourquoi il fait nuit, dehors ?');
};
const siegeEntree: Scene = function* (d, T) {
  T.g.eng.fade = 1; d.cam(34, 34, 36, { y: 0.5, p: 0.5, h: 2 }); d.cam(34, 34, 22, { y: 0.9, p: 0.4, h: 1.6, cut: false, rate: 0.35 }); T.g.fadeIn(); yield d.card('La nuit sans matin', 'Chapitre 4', 3.8, 'nuit'); d.uncard();
  const z = d.who('zero'); z.x = 34; z.z = 43; z.look = z.rot = 0; join(d, 'braise', 2, 0.6); join(d, 'garance', -2, 0.6); join(d, 'fulbert', -3.4, -1); join(d, 'yse', 3.4, -1); d.cam(34, 43, 8, { y: 0.1, p: 0.2, h: 1.3 });
  yield d.say('braise', 'Le soleil ne s’est pas levé. Tout ce qui a froid marche vers la dernière lumière du pays.'); yield d.say('zero', 'C’est nous, la dernière lumière ?'); yield d.say('braise', 'C’est la bougie de la place. S’ils l’éteignent, il n’y a plus de village.');
  yield d.say('fulbert', 'Il va falloir du feu. Beaucoup de feu.'); yield d.say('garance', 'Et toi, ça va aller ?'); yield d.say('fulbert', 'NON. Allez, on y va.', { act: '2H_Ranged_Shoot' });
};
const siegeFin: Scene = function* (d) {
  const z = d.who('zero'); join(d, 'aurelien', 2.4, 1); join(d, 'braise', -2, 0.6); join(d, 'garance', -3.2, -0.6); d.cam(z.x, z.z, 9, { y: 0.4, p: 0.3, h: 1.4 }); yield d.say('aurelien', 'L’Ordre entier est derrière moi. Trop tard, visiblement.');
  yield d.say('braise', 'Vous avez combien de couvertures ?'); yield d.say('aurelien', '… Trois cents.'); yield d.say('braise', 'Alors tu n’es pas en retard.'); d.two('aurelien', 'zero', 6);
  yield d.say('aurelien', 'Je te devais une vérité. L’Ordre du Flambeau garde un livre qu’il n’a jamais eu le droit d’ouvrir. Il est dans la Bibliothèque Noyée. Il s’appelle « Registre des Zéros ».'); yield d.say('zero', 'Avec un s ?'); yield d.say('aurelien', 'Avec un s.');
};
const versBiblio: Scene = function* (d, T) {
  d.two('fulbert', 'zero', 5.6); yield d.say('fulbert', 'J’ai allumé quarante lanternes cette nuit. J’ai vomi deux fois. Je suis très fier.', { act: 'Cheer' }); yield d.say('zero', 'Moi aussi, Fulbert.');
  yield d.say('fulbert', 'La Bibliothèque est sous l’eau depuis cent ans. L’Archiviste efface tout ce qui parle du soleil. Prends ça au sérieux : il efface aussi les gens.'); T.earn(160, 110, 'Le siège'); T.next();
};
const archivisteAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 8.5, { y: 0.5, p: 0.22, h: 1.8 }); yield 1.2; } yield d.say('foule', 'Vous n’êtes pas dans l’index. Ah, si. Regardez : la ligne est déjà prête. Il ne manque que la date.', { name: 'L’Archiviste' });
};
const verite: Scene = function* (d, T) {
  const g = T.g; join(d, 'osric', 2, 0.6); d.on1('zero', 4.4, { p: 0.3 }); yield d.say('osric', 'Lis-le. Moi je ne sais pas lire. Enfin je sais, mais là, je ne veux pas.');
  yield d.card('Registre des Zéros', 'Tenu par Dame C., greffière', 2.8); yield d.card('Zéro, le premier', 'A éclairé mille ans', 2.8, 'z1'); yield d.card('Zéro, le deuxième', 'A éclairé trois cents ans', 2.4, 'z2'); yield d.card('Zéro, le onzième', 'A refusé. Introuvable. Porte du noir', 3, 'z11'); yield d.card('Zéro, le douzième', 'S’est enfui du ciel. Se fait appeler « Roi »', 3, 'z12'); yield d.card('Zéro, le treizième', 'En cours de maturation', 3.4, 'z13'); d.uncard();
  d.on1('zero', 3.2); yield d.say('zero', 'Il n’y a pas de soleil. Il n’y en a jamais eu.'); d.sound('gong', 1, 0.5); yield d.card('C’est une bougie', 'Et la mèche, c’est quelqu’un', 4.6, 'bougie'); d.uncard();
  yield d.say('osric', 'Mais… rang F ? Elle t’a donné le rang F !'); yield d.say('zero', 'Pour que personne ne me surveille. Pour que personne ne me prévienne. Et pour que je m’entraîne, en me croyant nul.');
  yield T.rise(4, d); join(d, 'nox', -2.6, -1); d.two('nox', 'zero', 6); d.sound('ghost', 0.7, 0.6); yield d.say('nox', 'Onzième.'); yield d.say('zero', 'Treizième.');
  yield d.say('nox', 'Je suis dans les Landes, sur la route du château. Si tu veux monter là-haut, il faudra me passer dessus. Je ne laisserai pas quelqu’un d’autre brûler cent ans.'); T.set('verite', 1); void g;
};
const conseil: Scene = function* (d, T) {
  const z = d.who('zero'); z.x = 34; z.z = 27; for (const [id, x, y] of [['braise', 34, 23.5], ['garance', 37.4, 25], ['fulbert', 30.6, 25], ['yse', 31, 28.6], ['aurelien', 37.6, 28.4], ['osric', 34, 30.4]] as const) { const b = d.enter(id, x, y); b.look = b.rot = Math.atan2(34 - x, 27 - y); }
  d.cam(34, 27, 11, { y: 0.5, p: 0.5, h: 1.2 }); yield d.say('zero', 'Voilà. Dame Cierge veut me mettre à la place du soleil. Et si je refuse, tout le monde gèle.'); yield 0.6;
  d.on1('yse', 3.6); yield d.say('yse', 'On pourrait mettre Aurélien.'); yield d.say('aurelien', 'Je suis dans la pièce.'); d.on1('garance', 3.6); yield d.say('garance', 'Il y a une troisième solution. Je ne la connais pas, mais je refuse les deux autres.');
  d.on1('braise', 3.6); yield d.say('braise', 'Zéro. Dans cette guilde, on n’a jamais donné quelqu’un pour sauver les autres. On ne va pas commencer par toi.'); yield d.say('osric', 'Le Roi a tenu là-haut, et il est redescendu ! Il doit savoir comment !');
  d.on1('zero', 3.6); yield d.say('zero', 'Alors on va lui demander. Les Landes, le château, le ciel. Dans cet ordre.'); T.earn(200, 130, 'Le Registre'); T.set('ch5', 1); d.sound('win', 0.7); yield d.card('Le Dernier Zéro', 'Chapitre 5', 3.8, 'zero'); d.uncard(); T.next();
};
const landesEntree: Scene = function* (d) { const z = d.who('zero'); d.cam(z.x, z.z, 12, { y: 0.5, p: 0.4, h: 1.6 }); d.cam(z.x, z.z, 7, { y: 0.8, p: 0.25, h: 1.3, cut: false, rate: 0.4 }); yield d.tell('Ici, le soleil est tombé une fois, il y a longtemps. Rien n’a repoussé.'); };
const noxAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 6, { y: 0.4, p: 0.12, h: 1.4 }); yield 1; } yield d.say('nox', 'J’avais un examen, le lendemain. Le tien, c’était quoi ?'); yield d.say('zero', 'Bases de données.'); yield d.say('nox', 'Alors tu n’as rien perdu.'); yield 0.4; yield d.say('nox', 'Dernière chance. Vis petit.'); yield d.say('zero', 'Non.');
};
const noxFin: Scene = function* (d, T) {
  const [x, z] = near(d, 0, -3); const n = d.enter('nox', x, z, 0); n.pose('Sit_Floor_Idle'); d.two('nox', 'zero', 5.6); yield d.say('nox', 'Vas-y. Éteins-moi. Ça fera un Zéro de moins sur sa liste.');
  d.on1('zero', 3.6); d.sound('fuse'); T.g.fx.pillar(x, z, 1, 5, 0xffc060, 1.4); yield d.tell('Tu poses la main sur sa mèche. Elle est presque froide. Tu souffles dessus, doucement, dans le mauvais sens.');
  n.pose(null); d.on1('nox', 3.4); yield d.say('nox', 'Pourquoi c’est chaud ?'); yield d.say('zero', 'Parce que personne n’a jamais dit que l’Étincelle servait à éteindre.'); yield d.say('nox', '…'); yield d.say('nox', 'Le château est tout droit. Je passe devant.'); T.set('nox', 1); T.set('mate', 4);
};
const troneEntree: Scene = function* (d) { join(d, 'nox', 2, 0.6); d.two('nox', 'zero', 5.8); yield d.say('nox', 'Il a volé deux cent mille mèches pour tenir le soleil à bout de bras. Il croit être le méchant. Ça l’arrange.'); };
const roiAvant: Scene = function* (d, T) {
  const f = T.boss(); if (f) { d.cam(f.x, f.z, 8, { y: 0.4, p: 0.16, h: 1.9 }); yield 1.4; } yield d.say('roi', 'Douze. Je suis le douzième. J’ai éclairé ce pays quatre-vingt-onze ans, debout, sans fermer les yeux.'); yield d.say('roi', 'Et puis j’ai sauté.');
  yield d.say('zero', 'Il faut arrêter de voler les gens.'); yield d.say('roi', 'Si j’arrête, c’est toi qui montes. Viens. Montre-moi que tu tiendrais mieux que moi.');
};
const roiFin: Scene = function* (d, T) {
  const [x, z] = near(d, 0, -3.4); const r = d.enter('roi', x, z, 0); r.pose('Sit_Floor_Idle'); d.two('roi', 'zero', 6.4); yield d.say('roi', 'Tu ne tiendrais pas mieux. Personne ne tient. C’est une place pour quelqu’un tout seul.'); d.on1('zero', 3.4);
  yield d.say('zero', 'Tout seul.'); yield d.say('zero', 'Et si on était plusieurs ?'); d.on1('roi', 4, { h: 1.1 }); yield d.say('roi', '…'); yield d.say('roi', 'Deux cent mille mèches dans cette salle. Je n’ai jamais pensé à leur demander.'); yield d.say('roi', 'Prends-les. Demande-leur, toi.'); yield T.rise(5, d);
  T.g.fx.pillar(d.who('zero').x, d.who('zero').z, 2, 14, 0xffe0a0, 2.4); d.sound('portal'); yield d.tell('Le plafond s’ouvre. Derrière, il y a un escalier de cire, et tout en haut, une lumière qui tremble.');
};
const bougieEntree: Scene = function* (d, T) {
  T.g.eng.fade = 1; d.cam(32, 32, 40, { y: 0.3, p: 0.35, h: 3 }); d.cam(32, 32, 18, { y: 0.8, p: 0.3, h: 1.6, cut: false, rate: 0.35 }); T.g.fadeIn(); yield d.card('La Bougie', 'Tout en haut du ciel', 3.6, 'ciel'); d.uncard();
  const z = d.who('zero'); d.enter('cierge', 33, 24, 0); yield d.go('zero', 33, 31, 2.6); d.two('cierge', 'zero', 7.4); yield d.say('cierge', 'Pile à l’heure. Vous n’imaginez pas comme c’est rare.'); yield d.say('zero', 'Je viens rendre mon formulaire.');
  d.on1('cierge', 3.6); yield d.say('cierge', 'Vous avez lu le registre. Bien. On gagne du temps. La place est là, elle est encore tiède.'); yield d.say('zero', 'Les autres avaient dit oui ?'); yield d.say('cierge', 'Les autres avaient compris. Une personne, ou toutes. C’est une soustraction.');
  d.on1('zero', 3.4); yield d.say('zero', 'Et vous, vous avez déjà essayé ?'); d.on1('cierge', 3.2); yield d.say('cierge', '…'); yield d.say('cierge', 'Une greffière ne brûle pas. Elle classe.'); yield d.say('zero', 'Alors classez ça.'); yield d.say('cierge', 'Très bien. Vous monterez de force. J’ai aussi un formulaire pour ça.', { act: 'Spellcast_Raise' }); d.sound('gong', 1, 0.7); T.g.shake(0.8); d.drop('cierge'); void z;
};
/** La fin : on allume une flamme par personne aidée. */
const fin: Scene = function* (d, T) {
  const g = T.g, s = T.story, z = d.who('zero'); z.x = 33; z.z = 29; const c = d.enter('cierge', 33, 25.4, 0); c.pose('Sit_Floor_Idle'); g.snd.force('fin'); d.two('cierge', 'zero', 6.4);
  yield d.say('cierge', 'Vous avez gagné. Et dans une heure, il n’y aura plus de soleil. Félicitations.'); yield d.say('zero', 'Vous avez compté toutes les bougies du ciel. Vous avez déjà compté celles d’en bas ?');
  d.on1('zero', 3.6); yield d.say('zero', 'Trois chiffres. Votre cristal n’en affiche que trois. Le vrai nombre, c’est un million.'); yield d.say('zero', 'Un million d’étincelles. Une pour chacun. Personne n’a besoin de brûler tout entier.');
  z.pose('Spellcast_Raise'); d.sound('fuse'); g.fx.pillar(33, 29, 1.6, 16, 0xffe0a0, 3); d.cam(33, 29, 16, { y: 0.2, p: 0.15, h: 4, cut: false, rate: 0.5 }); yield 1.6;
  const who: [string, string][] = [['osric', 'Osric l’accroche à sa cage thoracique. Il dit que ça lui tient chaud au stage.'], ['braise', 'Braise pose la sienne sur le comptoir de la guilde, à côté de la soupe.']]; if (s.quests.fulbert === -1) who.push(['fulbert', 'Fulbert tient la sienne à bout de bras. Puis un peu plus près.']); if (s.quests.garance === -1) who.push(['garance', 'Garance refuse qu’on la voie pleurer. On la voit très bien.']); if (s.quests.yse === -1) who.push(['yse', 'Ysé en vole une deuxième, pour quelqu’un qui n’a pas osé demander.']); if (s.quests.gamin === -1) who.push(['gamin', 'Pip ne dort pas. Il surveille la sienne au cas où.']); if (s.quests.melisse === -1) who.push(['melisse', 'Mélisse en met une par ruche. Les abeilles sont d’accord.']); if (s.quests.forge === -1) who.push(['forge', 'La forge de Tordache reprend du premier coup.']); if (s.quests.perle === -1) who.push(['perle', 'Perle range la sienne au coffre. Puis la ressort. Puis la garde sur elle.']); if (s.quests.aurelien === -1) who.push(['aurelien', 'Aurélien porte la sienne comme un étendard. Il est insupportable. Il est heureux.']);
  who.push(['nox', 'Nox regarde longtemps la sienne. Il la met dans sa poche, et il sourit.']); for (const [id, t] of who) { const a = Math.random() * 6.28; g.fx.burst(33 + Math.sin(a) * 5, 1, 27 + Math.cos(a) * 5, { n: 14, color: 0xffd070, speed: 2, up: 4, life: 1.6, size: 0.18, grav: -1, add: true }); d.sound('fuse', 0.5, 1.2); yield d.say('foule', t, { name: ({ osric: 'Osric', braise: 'Braise', fulbert: 'Fulbert', garance: 'Garance', yse: 'Ysé', gamin: 'Pip', melisse: 'Mélisse', forge: 'Tordache', perle: 'Perle', aurelien: 'Aurélien', nox: 'Nox' } as Record<string, string>)[id] }); }
  z.pose(null); T.dawn(1); d.cam(33, 29, 30, { y: 0.5, p: 0.12, h: 6, cut: false, rate: 0.4 }); yield 2.4; yield d.tell('Vu d’en haut, ça ressemble à un ciel posé par terre.'); d.two('cierge', 'zero', 5.6); yield d.say('cierge', 'Il n’y a pas de case pour ça.'); yield d.say('zero', 'Il y a la vôtre. Tenez.');
  d.on1('cierge', 3); g.fx.pillar(33, 25.4, 0.6, 4, 0xffe0a0, 1.6); yield d.say('cierge', '…'); yield d.say('cierge', 'C’est chaud. Personne ne m’avait dit que c’était chaud.'); c.pose(null); yield d.say('cierge', 'La trappe marche dans les deux sens. Vous pouvez rentrer. Ou rester. C’est la première fois que je laisse le choix.');
  yield d.choose([{ t: 'Rentrer', d: 'Il reste une erreur à corriger.' }, { t: 'Rester', d: 'Il y a de la soupe.' }], true, 'Le Dernier Zéro choisit'); const stay = d.picked === 1; T.set('fin', stay ? 2 : 1); g.fadeTo1(); yield 1.2;
  yield d.card('Bomber Crypte', 'Le Dernier Zéro', 5, 'cercle'); yield d.card(`${s.trips} voyage${s.trips > 1 ? "s" : ""}, ${s.deaths} chute${s.deaths > 1 ? 's' : ''}`, `${s.moisson} mèche${s.moisson > 1 ? "s" : ""} rallumée${s.moisson > 1 ? "s" : ""}, niveau ${g.run.lvl}`, 4); yield d.card('Merci d’avoir joué', stay ? 'Mais l’histoire continue un peu.' : 'Mais tu as laissé quelque chose sur le feu.', 4); g.snd.force(null); T.next();
};
/** Fin « Rentrer » : le retour dans la salle machine. La trappe, elle, est restée. */
export const retour: Scene = function* (d, T) {
  const g = T.g, z = d.who('zero'); z.look = z.rot = Math.PI; g.eng.fade = 1; g.snd.force('fin');
  const c = clone('props', 'candle_melted'); c.scale.setScalar(0.7); c.position.set(z.x + 0.62, 0.8, z.z - 1.05); g.eng.scene.add(c);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) })); fl.position.copy(c.position); fl.position.y += 0.62; const glow = g.eng.addLight(fl.position.clone(), 0xffb050, 5, 5, 0.3); g.eng.scene.add(fl);
  d.cam(z.x, z.z - 1, 9, { y: 0.5, p: 0.45, h: 1.1 }); d.cam(z.x, z.z - 0.8, 5, { y: 0.75, p: 0.3, h: 1.2, cut: false, rate: 0.5 }); yield d.card('7 h 50', 'Salle machine, un mercredi', 3); d.uncard(); g.fadeIn(); yield 2.4;
  d.sound('ui', 0.6); yield d.tell('Compilation terminée. Zéro erreur.'); d.cam(z.x, z.z, 4.2, { y: Math.PI - 0.62, p: 0.18, h: 1.1 }); yield d.say('zero', 'Zéro.'); yield d.say('zero', 'C’est un beau chiffre, en fait.');
  d.cam(z.x + 0.5, z.z - 1, 2.6, { y: 0.3, p: 0.2, h: 1 }); d.sound('fuse', 0.6); g.fx.burst(z.x + 0.62, 1.3, z.z - 1.05, { n: 12, color: 0xffd070, speed: 0.6, up: 1.4, life: 1.4, size: 0.1, grav: -0.6, add: true }); yield d.tell('À côté du clavier, il y a une bougie. Elle n’y était pas hier.');
  d.cam(z.x, z.z, 6.4, { y: 0.8, p: 0.7, h: 0.4 }); yield d.tell('Sous la chaise, il y a toujours une trappe. Quelqu’un a scotché un mot dessus : « Soupe ce soir. Osric. »'); z.pose(null); z.goal = null; d.cam(z.x, z.z, 3.6, { y: Math.PI - 0.5, p: 0.16, h: 1.2 }); yield d.say('zero', 'J’ai cours à neuf heures. Ça laisse le temps.');
  d.sound('gate', 1); let t = 0; if (!d.skipping) while (t < 0.9) { t += 1 / 60; z.y = -t * t * 7; yield 0.001; } g.fadeTo1(); yield 0.7; z.y = 0; g.eng.scene.remove(c, fl); g.eng.removeLight(glow); g.snd.force(null);
};
/** Le tout premier Zéro, une fois battu. */
export const adieu: Scene = function* (d, T) {
  const g = T.g, z = d.who('zero'), x = 32, y = 34; z.x = x - 1; z.z = y; z.look = z.rot = 0.5; const p = d.enter('premier', x + 1, y, -0.5); p.pose('Sit_Floor_Idle'); z.pose('Sit_Floor_Idle'); g.eng.fade = 1; g.snd.force('fin'); d.cam(x, y, 7, { y: 0.1, p: 0.24, h: 0.8, cut: true }); g.fadeIn(); yield 1.6;
  yield d.say('premier', 'Bien. Tu frappes comme quelqu’un qui a lu la consigne après.'); yield d.say('zero', 'Tu es le premier. Celui d’avant Dame Cierge.'); yield d.say('premier', 'Il faisait noir. J’ai allumé ma mèche pour qu’on arrête de se cogner. C’est tout. Personne n’a demandé la suite.');
  d.cam(x, y, 4.6, { y: -0.35, p: 0.16, h: 0.9 }); yield d.say('premier', 'Après, on a trouvé ça pratique. Et on a oublié de demander aux suivants.'); yield d.say('zero', 'C’est fini, maintenant.'); yield d.say('premier', 'Je sais. J’ai vu. Il y en a partout.'); d.cam(x, y, 13, { y: 0, p: 0.5, h: 1.5, rate: 0.3 }); d.sound('shrine'); yield d.tell('Il souffle dans ses mains, et te tend quelque chose qui brille à peine.'); g.fx.pillar(x + 1, y, 0.7, 7, 0xffffff, 2); d.sound('level'); d.drop('premier'); g.run.pts += 5;
  yield d.card('La toute première mèche', 'Cinq points de compétence. Le registre est complet.', 3.6); d.uncard(); z.pose(null); const r = g.things.relic(true); if (r) g.things.giveRelic(r); };

const apres: Scene = function* (d, T) {
  if (T.story.flags.fin === 2) {
    const z = d.who('zero'), n = d.enter('nouveau', 40, 27.6, Math.PI), p = d.who('perle'); z.x = 38.6; z.z = 24; p.x = 41; p.z = 23.4; T.g.eng.fade = 1; d.two('perle', 'nouveau', 7); T.g.fadeIn(); yield d.card('Un an plus tard', 'Guichet de la guilde, un mardi', 3); d.uncard(); yield d.go('nouveau', 40, 26.2, 2);
    yield d.say('perle', 'La main sur le cristal. On ne le lèche pas, on a déjà demandé.'); d.sound('shrine'); T.g.fx.pillar(40.6, 24.8, 0.6, 4, 0x9ad8ff, 1.6); yield 0.9; d.sound('gong', 0.7, 1.4); yield d.card('000', 'Mana mesuré', 2.4); d.uncard();
    d.on1('nouveau', 3.6); yield d.say('nouveau', 'C’est nul, hein ?'); d.two('zero', 'nouveau', 5); yield d.say('zero', 'Ne t’en fais pas. Moi aussi.'); d.on1('nouveau', 3.2); yield d.say('nouveau', '…'); d.on1('zero', 3.4); yield d.say('zero', 'Assieds-toi. Il y a de la soupe, et je vais te montrer un truc avec une bougie.'); n.pose(null); d.drop('nouveau');
  }
  d.cam(34, 34, 30, { y: 0.4, p: 0.4, h: 2 }); yield d.tell('Le soleil s’est levé tout seul. Il est plus petit qu’avant, et il y en a partout.'); d.on1('osric', 4); yield d.say('osric', 'Fulbert dit qu’il reste une ligne dans le registre. Tout en haut. Le premier. Son nom serait dans les pages du journal.'); };

export const STEPS: Step[] = [
  { id: 'chute', ch: 0, zone: 'salle', goal: '', enter: chute },
  { id: 'bureau', ch: 0, zone: 'bureau', goal: '', enter: bureau },
  { id: 'eveil', ch: 0, zone: 'pre', goal: 'Vaincre trois gelées', enter: eveil, end: eveilFin, hunt: 3, direct: true },
  { id: 'cristal', ch: 1, zone: 'lumignon', goal: 'Se présenter à la guilde', enter: cristal },
  { id: 'gelees', ch: 1, zone: 'pre', goal: 'Vaincre la Reine Gelée', before: reineAvant, end: reineFin },
  { id: 'retour1', ch: 1, zone: 'lumignon', goal: 'Faire ton rapport à Braise', talk: 'braise', scene: retour1 },
  { id: 'caves', ch: 1, zone: 'caves', goal: 'Retrouver Fulbert et battre le Capitaine', enter: cavesEntree, before: capitaineAvant, end: capitaineFin },
  { id: 'retour2', ch: 1, zone: 'lumignon', goal: 'Rentrer voir Braise', talk: 'braise', scene: retour2 },
  { id: 'bois', ch: 2, zone: 'bois', goal: 'Vaincre la Vieille Souche', enter: boisEntree, before: soucheAvant, end: soucheFin },
  { id: 'retour3', ch: 2, zone: 'lumignon', goal: 'Fulbert a remarqué quelque chose', talk: 'fulbert', scene: retour3 },
  { id: 'cata', ch: 2, zone: 'catacombes', goal: 'Battre le Fossoyeur', enter: cataEntree, before: fossoyeurAvant, end: noxVient },
  { id: 'defi', ch: 3, zone: 'lumignon', goal: 'Aurélien te cherche', talk: 'aurelien', scene: defi },
  { id: 'tournoi', ch: 3, zone: 'arene', goal: 'Gagner le Tournoi', enter: areneEntree, before: aurelienAvant, end: areneFin },
  { id: 'forge', ch: 3, zone: 'lumignon', goal: 'Tordache a un problème', talk: 'forge', scene: versForges },
  { id: 'forges', ch: 3, zone: 'forges', goal: 'Prendre la flamme du Golem', end: forgesFin, direct: true },
  { id: 'siege', ch: 4, zone: 'siege', goal: 'Tenir jusqu’au bout', enter: siegeEntree, end: siegeFin },
  { id: 'aube', ch: 4, zone: 'lumignon', goal: 'Parler à Fulbert', talk: 'fulbert', scene: versBiblio },
  { id: 'biblio', ch: 4, zone: 'biblio', goal: 'Trouver le Registre des Zéros', before: archivisteAvant, end: verite },
  { id: 'conseil', ch: 4, zone: 'lumignon', goal: 'Tout dire à Braise', talk: 'braise', scene: conseil },
  { id: 'landes', ch: 5, zone: 'landes', goal: 'Passer Nox', enter: landesEntree, before: noxAvant, end: noxFin },
  { id: 'trone', ch: 5, zone: 'trone', goal: 'Parler au Roi. Sans doute avec une arme', enter: troneEntree, before: roiAvant, end: roiFin, direct: true },
  { id: 'bougie', ch: 5, zone: 'bougie', goal: 'Refuser', enter: bougieEntree, end: fin, direct: true },
  { id: 'apres', ch: 5, zone: 'lumignon', goal: 'Contrats libres. Et dix pages d’un journal à réunir pour Fulbert', enter: apres },
];
