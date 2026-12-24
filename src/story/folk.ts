/** Les gens de Lumignon au quotidien : ce qu'ils disent, demandent, vendent, et la carte des départs. */
import { SAC, TOOLS } from '../game/pouch.ts';
import { rollWeapon, weaponDmg, type Mods } from '../data/items.ts';
import { CAST } from './cast.ts';
import type { Director, Play } from './director.ts';
import { cook, soupLine } from './soupe.ts';
import { BAG, RANKS, REP, WORKS, rankOf, tieIn, type Contract, type Story } from './save.ts';
import { STEPS } from './script.ts';
import type { Tale } from './tale.ts';
import { ZONES, type ZoneId } from './zones.ts';

/** Présent au village ? Chacun arrive quand l'histoire l'a amené. */
export function places(id: string, s: Story): boolean {
  const f = s.flags; if (s.step < 3) return false;
  switch (id) {
    case 'braise': case 'osric': case 'perle': case 'garance': case 'melisse': case 'gamin': case 'forge': return true;
    case 'fulbert': return s.step >= 7; case 'yse': return !!f.yse; case 'aurelien': return s.step >= 11; case 'nox': return !!f.nox; case 'premier': return !!f.journal && s.step >= 22 && !f.premier; default: return false;
  }
}

// --- Services rendus : un par habitant, et chacun allumera une flamme à la fin ------
export interface Quest { id: string; ev: string; n: number; from: number; title: string; ask: string[]; wait: string; thanks: string[]; prize: string; mods?: Mods; bag?: string; }
export const QUESTS: Quest[] = [
  { id: 'melisse', ev: '', bag: 'gelee', n: 4, from: 4, title: 'La recette de Mélisse', ask: ['Tu reviens du Pré ? Rapporte-moi quatre gelées fraîches.', 'Fraîches. Si elle te regarde encore, c’est qu’elle est fraîche.'], wait: 'Quatre gelées. Pas trois et une excuse.', thanks: ['Parfait. Celle-ci me regarde encore.', 'Je te rends un pot. Ne demande pas ce qu’il y a dedans.'], prize: '+20 vie', mods: { hp: 20 } },
  { id: 'gamin', ev: 'bougies', bag: 'champi', n: 3, from: 9, title: 'La lampe de Pip', ask: ['C’est pas pour moi. C’est pour un copain.', 'Il a peur du noir. Il lui faudrait trois champignons lanternes. Pour le copain.'], wait: 'Le copain attend toujours. Il dort pas très bien.', thanks: ['Le copain dit merci.', 'Il dit aussi que t’es pas rang F. Il l’a dit à tout le monde. Au village d’à côté aussi.'], prize: '+6 % de vitesse', mods: { speed: 0.06 } },
  { id: 'garance', ev: 'parries', n: 8, from: 7, title: 'La leçon de Garance', ask: ['Tu te bats comme quelqu’un qui range un placard.', 'Huit parades. De vraies. Reviens après, on discutera d’égal à égal.'], wait: 'Le bouclier se lève AVANT le coup. Je dis ça.', thanks: ['Huit. J’ai compté. J’avais des yeux dans le dos de tout le monde.', 'Tu peux lever la tête, maintenant.'], prize: '+25 % de dégâts en contre-attaque', mods: { riposte: 0.25 } },
  { id: 'fulbert', ev: 'brule', n: 15, from: 9, title: 'Étude sur le feu', ask: ['J’ai une théorie. Et une peur du feu. Les deux se gênent.', 'Vaincs quinze ennemis en flammes, décris-moi tout, et je n’aurai pas à regarder.'], wait: 'Quinze. Prends des notes. Mentales, le papier brûle.', thanks: ['« Ça fait fouf, puis ça ne fait plus rien. » C’est… étonnamment précis.', 'J’ai allumé une bougie, hier soir. Tout seul. De loin, avec un bâton.'], prize: '+15 % de puissance des compétences', mods: { skill: 0.15 } },
  { id: 'perle', ev: 'chests', n: 10, from: 7, title: 'Les reçus de Perle', ask: ['J’ai perdu des reçus. Enfin, perdu. Placés. Dans des coffres. Un peu partout.', 'Ouvre dix coffres, je ferai les comptes avec ce qui reste.'], wait: 'Dix coffres. Je tiens un tableau. Il est rouge.', thanks: ['Dix ! On est presque à l’équilibre. Presque est un mot magnifique.', 'Prends ta part. Ne dis pas à Braise qu’il y avait des parts.'], prize: '+20 % d’or', mods: { gold: 0.2 } },
  { id: 'forge', ev: '', bag: 'fer', n: 4, from: 14, title: 'Du fer noir', ask: ['Hmm. Fer noir. Quatre morceaux. Forges.', 'Je fais un truc. C’est une surprise. C’est une arme.'], wait: 'Fer noir. Quatre.', thanks: ['Hmm.', 'Voilà. J’ai gravé un zéro sur la garde. C’est beau, un zéro. Pas de coin.'], prize: 'Une arme gravée à ton nom' },
  { id: 'yse', ev: 'duel-yse', n: 1, from: 13, title: 'Le meilleur des deux', ask: ['Tu gagnes des tournois, maintenant. Moi, je les vole.', 'Toi, moi, l’arène vide. Si tu gagnes, je te rends ta bourse.'], wait: 'L’arène est vide. J’ai vérifié. J’ai aussi vérifié les troncs.', thanks: ['Bon. Tu m’as eue.', 'Tiens, ta bourse. Oui, elle est plus lourde qu’avant. C’est ma façon de dire des choses.'], prize: '+10 % de critique et 150 or', mods: { crit: 0.1 } },
  { id: 'aurelien', ev: 'duel-aurelien', n: 1, from: 16, title: 'Sans public', ask: ['Au tournoi, je me battais pour les gradins.', 'J’aimerais savoir ce que je vaux quand personne ne regarde. Tu veux bien ?'], wait: 'L’arène. Sans personne. Quand tu seras prêt, moi je le suis… presque.', thanks: ['J’ai perdu, et le ciel n’est pas tombé. Enfin, si, mais pour d’autres raisons.', 'Garde ma ceinture de cérémonie. Elle serre, mais elle protège.'], prize: '+12 d’armure', mods: { armor: 12 } },
];
export const questOf = (ev: string): Quest[] => (ev ? QUESTS.filter(q => q.ev === ev) : []);

/** Le journal des douze Zéros d'avant, éparpillé dans les coffres. */
export const PAGES = [
  '« Premier jour. On m’a donné une étincelle. J’ai demandé s’il y avait une notice. La dame a ri. »',
  '« Les gelées n’aiment pas le feu. Moi non plus, mais on ne m’a pas demandé. »',
  '« Ils disent zéro en riant. Le cristal, lui, ne riait pas. Il tremblait. »',
  '« J’ai compté mes chiffres. Le cristal en montre trois. Et s’il y en avait d’autres, avant ? »',
  '« Rencontré un autre comme moi. Il ne parle plus. Il marche vers le château. »',
  '« Quand le soleil baisse, une dame en blanc vient chercher quelqu’un. Toujours quelqu’un qui a dit : pourquoi pas. »',
  '« Le ciel sent la cire. Personne ne lève la tête assez longtemps pour s’en rendre compte. »',
  '« J’ai rallumé un homme. Il m’a dit merci. Puis il m’a demandé combien de temps. Je n’ai pas su. »',
  '« Une grande flamme fait une grande ombre. Mille petites n’en font presque pas. Personne n’a voulu m’écouter. »',
  '« Si tu lis ceci, tu es le suivant. Tu n’es pas obligé d’être le dernier de la même façon que nous. »',
];

// --- Répliques de tous les jours -----------------------------------------------------
type Lines = Record<string, [number, string][]>;
/** Pour chaque habitant : [à partir de l'étape, réplique]. La plus récente l'emporte, deux au choix. */
const IDLE: Lines = {
  premier: [[3, 'Dix pages. Tu les as lues dans l’ordre ? Moi non plus.']],
  braise: [[3, 'Un aventurier, ça mange, ça paie, et ça revient. Dans l’ordre que tu veux.'], [7, 'Fulbert est rentré. Il a déjà rendu trois rapports. Sur les escaliers.'], [11, 'Le Tournoi, c’est pour les gens qui ont des capes.'], [13, 'Rang S par terre, rang F debout. J’ai encadré l’affiche.'], [16, 'On a tenu. Je ne sais pas comment, mais je sais avec qui.'], [18, 'Un soleil en cire. Et moi qui râlais sur le prix des bougies.'], [22, 'Il y a toujours du travail. C’est rassurant, non ?']],
  osric: [[3, 'Stagiaire depuis quatre-vingts ans. On m’a dit que ça débouchait.'], [5, 'J’ai un entretien avec le Capitaine. Enfin, j’avais.'], [9, 'Je ne sens pas le froid. Je ne sens rien. C’est pratique pour la soupe.'], [13, 'J’ai parié sur toi. Un os. C’était mon os.'], [16, 'Cette nuit, j’ai tenu une porte. Toute une porte.'], [18, 'Quand tu rallumes quelqu’un… ça fait quoi, d’être chaud ?'], [22, 'Braise m’a signé un vrai contrat. J’ai pleuré. De la poussière, mais j’ai pleuré.']],
  perle: [[3, 'Dépôts, retraits, regrets. Que puis-je faire pour toi ?'], [7, 'Tu rapportes plus que tu ne coûtes. C’est rare. C’est même toi le seul.'], [13, 'Cote du tournoi : cent contre un. J’ai mis ma bouilloire. J’ai quarante bouilloires.'], [18, 'Si le soleil s’éteint, je facture l’éclairage.'], [22, 'J’ai ouvert une ligne « mille petites flammes ». Elle est à zéro. C’est affectueux.']],
  garance: [[3, 'Rang F ? Ne traîne pas dans mes jambes.'], [7, 'Tu as eu de la chance, dans les Caves. J’aime bien les gens qui ont de la chance.'], [13, 'Moi, j’aurais visé le genou. Mais bon. Joli.'], [16, 'La moitié de ma famille se lève pour t’applaudir. L’autre moitié dort. On est des aventuriers.'], [22, 'On ne m’avait jamais demandé mon avis sur le soleil. Maintenant j’en ai un.']],
  melisse: [[3, 'Mes abeilles font de la cire. Il en faut toujours plus. Drôle, non ?'], [9, 'Le ciel est bas, ces temps-ci. Les abeilles rentrent tôt.'], [16, 'Elles ne sont pas sorties, cette nuit-là. Elles savaient.'], [18, 'Toute cette cire… Je me demandais où elle partait.'], [22, 'Maintenant on la garde. Une bougie par fenêtre, c’est la règle.']],
  forge: [[3, 'Hmm.'], [7, 'Hmm. Mieux.'], [13, 'Hmm ! Tu as cassé une épée de cérémonie. Bien.'], [15, 'Le feu est revenu. Il ronfle. Moi aussi.'], [22, 'Hmm. (Il a l’air très ému.)']],
  gamin: [[3, 'T’as vraiment zéro ? Genre, zéro zéro ?'], [7, 'Mon pote dit que t’as tapé un squelette. Mon pote ment tout le temps.'], [13, 'JE L’AVAIS DIT. JE L’AVAIS DIT À TOUT LE MONDE.'], [16, 'J’ai même pas eu peur. Le copain, si.'], [22, 'Quand je serai grand, je serai rang F.']],
  fulbert: [[7, 'Je ne me cachais pas, dans les Caves. J’étudiais un placard. De l’intérieur.'], [9, 'Trois chiffres. Le cristal n’affiche que trois chiffres. Ça m’empêche de dormir.'], [16, 'Une étoile qui a des coulures. J’ai vérifié deux fois.'], [18, 'J’aurais préféré avoir tort. Ça m’arrive souvent, pourtant.'], [22, 'J’écris un livre. Il commence par : « Tout le monde s’était trompé, et ce n’était pas si grave. »']],
  yse: [[9, 'Vérifie tes poches. Non, l’autre. Voilà. C’était pour t’apprendre.'], [13, 'Il paraît que tu as gagné une coupe. Elle est très bien, sur ma cheminée.'], [16, 'Je suis restée. Ne le répète pas, j’ai une réputation à voler.'], [22, 'J’ai rendu douze objets ce matin. Je ne dors plus, c’est horrible.']],
  aurelien: [[11, 'Regarde bien cette armure. C’est la dernière chose que tu verras. Au tournoi, je veux dire.'], [13, 'Ne me dis pas « bien joué ». … Bon. Dis-le une fois.'], [16, 'J’ai eu peur, cette nuit. C’est donc ça. C’est très désagréable, vous faites ça tous les jours ?'], [22, 'Je donne des cours. Rang F uniquement. Il y a une liste d’attente.']],
  nox: [[19, 'Je n’ai pas dormi dans un lit depuis onze ans. Il est trop mou. C’est agréable.'], [22, 'Je t’avais dit que tu mourrais. Je suis content d’être nul en prédictions.']],
};
export function idleOf(id: string, s: Story): string { const l = (IDLE[id] ?? []).filter(q => q[0] <= s.step); if (!l.length) return '…'; const near = l.slice(-2); return near[(s.trips + (s.seen.length % 2)) % near.length][1]; }

// --- Conversation ---------------------------------------------------------------------
interface Way { t: string; d?: string; run: () => Play | void; }
/** Un menu de conversation : les choix, et toujours une façon polie de partir. */
function* menu(d: Director, who: string, line: string, make: () => Way[], bye = 'À plus tard'): Play {
  let first = true; for (let k = 0; k < 30; k++) {
    const l = make(); if (first) { yield d.say(who, line); first = false; } if (!l.length || d.skipping) return; yield d.choose([...l.map(w => ({ t: w.t, d: w.d })), { t: bye }], false); if (d.skipping || d.picked >= l.length) return; const p = l[d.picked].run(); if (p) yield* p;
  }
}
const cost = (need: Record<string, number>, s: Story): string => Object.entries(need).map(([k, n]) => `${Math.min(n, s.bag[k] ?? 0)}/${n} ${BAG[k].name.toLowerCase()}`).join(', ');

export function* chat(id: string, d: Director, T: Tale, then: (f: () => void) => void): Play {
  const g = T.g, s = T.story, R = g.run; d.two('zero', id, 5.6, { cut: true, h: 1.25 });
  const q = QUESTS.find(o => o.id === id), v = q ? s.quests[q.id] : undefined; let line = idleOf(id, s);
  // Service terminé, ou nouveau service
  if (q && v !== undefined && v >= 0 && (q.bag ? (s.bag[q.bag] ?? 0) >= q.n : v > q.n)) {
    if (q.bag) s.bag[q.bag] -= q.n; for (const t of q.thanks) yield d.say(id, t); s.quests[q.id] = -1; if (id === 'yse') R.gold += 150; if (id === 'forge') then(() => { const w = rollWeapon(g.rng, R.hero, R.level + 1, 3); g.things.give(w); }); tieIn(R); g.refresh(); T.earn(30 + s.ch * 20, 25, `${q.title} : ${q.prize}`); return;
  }
  if (q && v === undefined && s.step >= q.from) { d.on1(id, 3.4); for (const t of q.ask) yield d.say(id, t); s.quests[q.id] = q.bag ? 0 : 1; yield d.choose([{ t: 'Compte sur moi', d: `${q.title}. Récompense : ${q.prize}.` }, { t: 'Je vais voir' }]); if (id === 'yse' || id === 'aurelien') line = 'On y va maintenant ?'; else return; }
  else if (q && v !== undefined && v >= 0) line = `${q.wait}${q.bag ? ` (${s.bag[q.bag] ?? 0}/${q.n})` : q.n > 1 ? ` (${v - 1}/${q.n})` : ''}`;
  const duel = (n: number): Way => ({ t: 'Allons à l’arène', d: 'Un duel, rien que nous deux.', run: function* () { s.flags.duel = n; then(() => T.go('arene')); } });
  const ways = (): Way[] => {
    const l: Way[] = [], works = WORKS.filter(w => w.who === id && w.ch <= s.ch && !s.works.includes(w.id));
    if (id === 'braise') { l.push({ t: s.contract ? 'Changer de contrat' : 'Prendre un contrat', d: s.contract ? `En cours : ${s.contract.title}.` : 'Du travail, de l’or et de la renommée.', run: () => deals(d, T) }); if (s.step >= 6) l.push({ t: 'La marmite', d: soupLine(s), run: () => cook(d, T) }); const k = rankOf(s.rep); l.push({ t: 'Mon rang ?', d: `Rang ${RANKS[k]}, ${s.rep} de renommée.`, run: function* () { yield d.say('braise', k < 6 ? `Rang ${RANKS[k]}. Encore ${REP[k + 1] - s.rep} de renommée et je sors le tampon ${RANKS[k + 1]}.` : 'Rang S. J’ai dû commander un tampon neuf.'); if (s.moisson) yield d.say('braise', `On raconte que tu as rallumé ${s.moisson} mèches. Ça se voit : tu cognes plus fort qu’avant.`); } }); }
    if (id === 'premier') l.push({ t: 'Le suivre', d: 'Un combat, le vrai dernier. On peut perdre et revenir.', run: function* () { yield d.say('premier', 'Prends tout ce que tu as. Moi, je prendrai une épée et six bombes.'); then(() => T.go('premier')); } });
    if (id === 'perle') l.push(...shop(d, T, then));
    if (id === 'forge') { const w = R.weapons[R.cur] ?? R.weapons[0], up = w.up ?? 0, price = 45 + up * 45 + R.level * 20; if (up < 6) l.push({ t: `Affûter ton arme (${price} or)`, d: `${w.name} : ${Math.round(weaponDmg(w))} → ${Math.round(weaponDmg({ ...w, up: up + 1 }))} dégâts.`, run: function* () { if (T.buy(price)) { w.up = up + 1; g.refresh(); g.sound('perfect'); yield d.say('forge', 'Hmm. Coupe bien.'); } else yield d.say('forge', 'Hmm. Pas assez d’or.'); } }); const p2 = 110 + R.level * 70; l.push({ t: `Commander une arme (${p2} or)`, d: 'Au moins rare. La forme, c’est Tordache qui décide.', run: function* () { if (!T.buy(p2)) { yield d.say('forge', 'Hmm. Non.'); return; } yield d.say('forge', 'Tiens. Encore chaud.'); then(() => g.things.give(rollWeapon(g.rng, R.hero, R.level + 1, g.rng.chance(0.3) ? 3 : 2))); } }); }
    if (id === 'melisse') l.push({ t: `Une potion de vie (${20 + s.ch * 6} or)`, d: `Tu en as ${R.pots[0]} sur 5.`, run: function* () { if (R.pots[0] >= 5) yield d.say('melisse', 'Tu n’as plus de poche.'); else if (T.buy(20 + s.ch * 6)) { R.pots[0]++; yield d.say('melisse', 'Bois lentement. Ou vite. Ça marche pareil.'); } else yield d.say('melisse', 'Reviens avec de l’or, mon chou.'); } });
    if (id === 'fulbert') { if (s.pages.length) l.push({ t: `Le journal (${s.pages.length}/${PAGES.length})`, d: 'Les pages que tu as trouvées dans les coffres.', run: function* () { for (const i of [...s.pages].sort((a, b) => a - b)) yield d.tell(PAGES[i]); if (s.pages.length === PAGES.length && !s.flags.journal) { s.flags.journal = 1; yield d.say('fulbert', 'C’est complet. Douze personnes, une seule écriture à la fin. Elles se recopiaient.'); R.pts += 2; if (s.step >= 22) { T.settle('premier'); yield d.say('fulbert', 'Ne te retourne pas trop vite. Il y a quelqu’un, près de l’herboristerie. Il n’y était pas tout à l’heure.'); } T.earn(150, 60, 'Le journal des Zéros'); } } }); }
    if (id === 'osric') l.push({ t: 'Un conseil ?', run: function* () { yield d.say('osric', hint(s)); } });
    if (id === 'yse' && s.quests.yse > 0) l.push(duel(1)); if (id === 'aurelien' && s.quests.aurelien > 0) l.push(duel(2));
    const mate = ['', 'garance', 'fulbert', 'yse', 'nox', 'osric', 'aurelien'].indexOf(id); if (mate > 0 && s.flags.mates && s.flags.mate !== mate && (id !== 'aurelien' || s.step >= 16)) l.push({ t: 'Tu viens avec moi ?', d: MATE[id], run: function* () { s.flags.mate = mate; yield d.say(id, YES[id]); } });
    for (const w of works) l.push({ t: `${w.name} (${w.gold} or)`, d: `${w.text} Il faut : ${cost(w.need, s)}.`, run: function* () { if (T.buy(w.gold, w.need)) { T.work(w.id); yield d.say(id, 'Marché conclu. Tout le village en profitera, et toi d’abord.'); } else yield d.say(id, 'Il manque encore quelque chose. Reviens quand tu l’auras.'); } });
    return l;
  };
  yield* menu(d, id, line, ways);
}
const MATE: Record<string, string> = { garance: 'Épée et bouclier, au contact.', fulbert: 'Magie à distance. Pas de feu.', yse: 'Arbalète, vise bien.', nox: 'Deux dagues, peu de mots.', osric: 'Fait de son mieux.', aurelien: 'Grande épée, grandes phrases.' };
const YES: Record<string, string> = { garance: 'Je passe devant.', fulbert: 'Je passe derrière. Loin derrière.', yse: 'Je prends quarante pour cent. Des ennemis.', nox: 'D’accord.', osric: 'Moi ? En vrai ? Je prends ma tête et j’arrive.', aurelien: 'Naturellement. Je ferai moins de bruit que d’habitude.' };
function hint(s: Story): string { const l = ['Ton Étincelle ne fait presque rien toute seule. Mais achève un ennemi qui brûle : il explose en croix, comme tes bombes.', 'Les petites lumières par terre, ramasse-les. Tout le village en a besoin et personne n’ose le dire.', 'Un ennemi qui clignote va frapper. Moi, j’ai mis soixante ans à le remarquer.', 'Dans les coffres, il y a parfois des pages. Fulbert les collectionne.', 'Parle aux gens. Un service rendu, c’est un vrai bonus, pas juste un sourire.']; return l[s.trips % l.length]; }

/** Le guichet de Perle : potions, relique, boîte à surprises, rachat des matières. */
function shop(d: Director, T: Tale, then: (f: () => void) => void): Way[] {
  const g = T.g, s = T.story, R = g.run, say = (t: string) => d.say('perle', t), l: Way[] = [], a = 18 + s.ch * 6, b = 60 + s.ch * 25, c = 130 + s.ch * 45;
  l.push({ t: `Deux potions (${a * 2 - 6} or)`, d: `Une de vie, une de mana. Tu as ${R.pots[0]} et ${R.pots[1]}.`, run: function* () { if (R.pots[0] >= 5 && R.pots[1] >= 5) yield say('Ta ceinture est pleine. La mienne aussi, mais de reçus.'); else if (T.buy(a * 2 - 6)) { R.pots = [Math.min(5, R.pots[0] + 1), Math.min(5, R.pots[1] + 1)]; yield say('Et un reçu. Garde le reçu.'); } else yield say('Le guichet ne fait pas crédit. Surtout pas à zéro.'); } });
  l.push({ t: `La boîte à surprises (${b} or)`, d: 'Un coffre fermé. Peut-être une merveille. Peut-être une chaussette.', run: function* () { if (!T.buy(b)) { yield say('Les surprises se paient d’avance.'); return; } yield say('Aucun échange, aucun remboursement, aucun témoin.'); then(() => { const h = g.hero, p = g.grid.roomy(h.x, h.z + 1.8), r = g.rng.next(); g.things.make('chest', p.x, p.z, g.yaw, -1, r < 0.12 ? 'epic' : r < 0.5 ? 'rare' : ''); g.fx.pillar(p.x, p.z, 0.8, 4, 0xffd070, 0.8); }); } });
  const tool = TOOLS[(s.trips + s.done) % TOOLS.length], first = !s.flags.poche, p = first ? 0 : 26 + s.ch * 8;
  l.push({ t: `${tool.name} ${first ? '(échantillon gratuit)' : `(${p} or)`}`, d: `Objet de poche. ${tool.text}`, run: function* () { if ((R.sac?.length ?? 0) >= SAC) { yield say('Trois objets par poche. Règlement intérieur.'); return; } if (!T.buy(p)) { yield say('Ça brille, donc ça se paie.'); return; } s.flags.poche = 1; g.pouch.give(tool.id); yield say(first ? 'Le premier est offert. Le suivant paiera pour les deux.' : 'Usage unique. Relis le mot « unique ».'); } });
  if (s.ch >= 2) l.push({ t: `Une relique (${c} or)`, d: 'Tombée du camion. Quel camion ? Exactement.', run: function* () { if (!T.buy(c)) { yield say('Non. Mais je note ton intérêt.'); return; } const id = g.things.relic(false); if (!id) { R.gold += c; yield say('Tu les as toutes. C’est presque vexant.'); return; } yield say('Elle est garantie. Pas longtemps.'); then(() => g.things.giveRelic(id)); } });
  const n = Object.entries(s.bag).reduce((t, [k, v]) => t + Math.max(0, v - keep(k, s)), 0); if (n) l.push({ t: `Vendre ${n} matière${n > 1 ? 's' : ''} en trop (+${n * (5 + s.ch * 2)} or)`, d: 'Je garde de côté ce que le village te demande.', run: function* () { for (const k in s.bag) s.bag[k] = Math.min(s.bag[k], keep(k, s)); R.gold += n * (5 + s.ch * 2); g.sound('coin'); yield say('Une affaire. Pour l’un de nous deux.'); } });
  return l;
}
/** Combien garder de chaque matière pour les chantiers et les services en attente. */
/** Ce que le sac contient de trop, une fois les chantiers et les services servis. */
export const spare = (s: Story): Record<string, number> => { const o: Record<string, number> = {}; for (const k in s.bag) { const n = s.bag[k] - keep(k, s); if (n > 0) o[k] = n; } return o; };
function keep(k: string, s: Story): number { let n = 0; for (const w of WORKS) if (!s.works.includes(w.id)) n += w.need[k] ?? 0; for (const q of QUESTS) if (q.bag === k && s.quests[q.id] !== -1) n += q.n; return n; }

// --- Contrats ---------------------------------------------------------------------------
const FIELD: ZoneId[] = ['pre', 'caves', 'bois', 'catacombes', 'forges', 'biblio', 'landes', 'trone'];
export const opened = (s: Story): ZoneId[] => FIELD.filter(z => STEPS.some((q, i) => q.zone === z && i < s.step && (z !== 'pre' || s.step > 4)));
const HUNTS: Partial<Record<ZoneId, [string, string, string][]>> = {
  pre: [['gelee', 'Trop de gelées', '']], caves: [['minion', 'Les stagiaires mal élevés', '']], bois: [['loup', 'Les loups de cire', ''], ['champi', 'Cueillette dangereuse', '']], catacombes: [['warrior', 'Des os à remettre en terre', '']], forges: [['molosse', 'La meute des forges', '']], biblio: [['mage', 'Silence, on lit', '']], landes: [['ciergeux', 'Éteindre les ciergeux', '']], trone: [['warrior', 'La garde sans Roi', '']],
};
/** Trois contrats au tableau, toujours de trois genres différents. */
export function CONTRACT(T: Tale): Contract[] {
  const s = T.story, r = T.g.rng, z = opened(s).slice(-4), out: Contract[] = []; if (!z.length) z.push('pre'); const pay = (o: ZoneId, k: number): [number, number] => [Math.round((30 + ZONES[o].lvl * 7) * k), Math.round((14 + ZONES[o].lvl * 1.6) * k)];
  const a = r.pick(z), h = r.pick(HUNTS[a]!), [g1, r1] = pay(a, 1); out.push({ zone: a, kind: 'chasse', foe: undefined, n: 9 + r.int(0, 3), k: 0, title: h[1], gold: g1, rep: r1 });
  const b = r.pick(z), [g2, r2] = pay(b, 0.85); out.push({ zone: b, kind: 'cueillette', n: 5, k: 0, title: `${ZONE_NAME[b] ?? 'Cueillette'}`, gold: g2, rep: r2 });
  if (s.step >= 16 && r.chance(0.5)) { const [g3, r3] = pay('siege', 1.3); out.push({ zone: 'siege', kind: 'defense', n: 3, k: 0, title: 'Une nuit de garde', gold: g3, rep: r3 }); } else { const c = r.pick(z), [g3, r3] = pay(c, 1.6); out.push({ zone: c, kind: 'gardien', n: 1, k: 0, title: `Le retour du gardien`, gold: g3, rep: r3 }); }
  return out;
}
const ZONE_NAME: Partial<Record<ZoneId, string>> = { pre: 'Gelée du matin', caves: 'Les os de tante Berthe', bois: 'Lanternes sauvages', catacombes: 'Un squelette en kit', forges: 'Fer noir, même cassé', biblio: 'De la cire sous l’eau', landes: 'Cendre fine pour les savons', trone: 'Balayer chez le Roi' };
const KIND = { chasse: 'Chasse', gardien: 'Gardien', cueillette: 'Cueillette', defense: 'Défense' };
function* deals(d: Director, T: Tale): Play {
  const l = T.contracts(); yield d.choose([...l.map(c => ({ t: `${c.title} : ${ZONES[c.zone].name}`, d: `${KIND[c.kind]}${c.kind === 'chasse' ? ` de ${c.n} ennemis` : c.kind === 'cueillette' ? ` de ${c.n} trouvailles` : c.kind === 'defense' ? `, ${c.n} vagues` : ', un seul, mais gros'}. ${c.gold} or, ${c.rep} renommée.` })), { t: 'Rien pour moi' }]);
  if (d.skipping || d.picked >= l.length) return; T.story.contract = { ...l[d.picked], k: 0 }; d.sound('buy'); yield d.say('braise', 'Signé. Le portail au sud, et reviens entier.');
}

// --- La carte ----------------------------------------------------------------------------
export function* mapOf(T: Tale): Play {
  const d = T.dir, s = T.story, st = T.step, z = d.who('zero'), l: { t: string; d: string; z: ZoneId; free?: boolean }[] = []; d.cam(z.x, z.z, 9, { p: 0.5, cut: false, h: 1.2 });
  if (st.zone !== 'lumignon') l.push({ t: `★ ${ZONES[st.zone].name}`, d: `Mission : ${st.goal}. Niveau conseillé : ${ZONES[st.zone].lvl}.`, z: st.zone });
  if (s.contract) l.push({ t: `Contrat : ${s.contract.title}`, d: `${ZONES[s.contract.zone].name}. ${s.contract.gold} or, ${s.contract.rep} renommée.`, z: s.contract.zone });
  const free = opened(s).filter(o => o !== st.zone && o !== s.contract?.zone).reverse(); if (s.step > 12) free.unshift('arene');
  yield d.choose([...l.map(o => ({ t: o.t, d: o.d })), ...(free.length ? [{ t: 'Partir à l’aventure', d: 'Un lieu déjà ouvert : or, coffres, matières, gardien.' }, { t: 'Sortir à pied, sur la route', d: 'Le pays autour : bourgs, marchands, cueillette, et l’entrée de chaque lieu.' }] : []), { t: 'Rester au village' }]); if (d.skipping) return; const go = (o: ZoneId): void => { d.sound('portal'); T.depart(o); };
  if (d.picked < l.length) { go(l[d.picked].z); return; } if (free.length && d.picked === l.length + 1) { go('pays'); return; } if (!free.length || d.picked > l.length) return;
  const n = free.length > 6 ? 5 : 6, more = free.length > n; for (let i = 0; ; i = i + n >= free.length ? 0 : i + n) { const part = free.slice(i, i + n);
    yield d.choose([...part.map(o => ({ t: ZONES[o].name, d: o === 'arene' ? 'Un duel contre un champion tiré au sort.' : `${ZONES[o].sub}. Niveau conseillé : ${ZONES[o].lvl}.` })), ...(more ? [{ t: 'Voir d’autres lieux' }] : []), { t: 'Finalement, non' }]);
    if (d.skipping) return; if (d.picked < part.length) { go(part[d.picked]); return; } if (!more || d.picked > part.length) return; }
}
export const nameOf = (id: string): string => CAST[id]?.name ?? id;
