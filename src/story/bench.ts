/** Prépare une partie d'histoire à une étape donnée, pour les essais. */
import { PAGES } from './folk.ts';
import { vitrail } from './vitrail.ts';
import { newRun, rankPassive, rankSkill, type Run } from '../game/run.ts';
import { Rng } from '../core/rng.ts';
import { PASSIVES, RELICS, SKILLS } from '../data/items.ts';
import type { HeroId } from '../data/items.ts';
import { startStory, bare } from './save.ts';
import { CAST } from './cast.ts';
import { portrait } from '../render/portrait.ts';
import { STEPS } from './script.ts';
import { ZONES } from './zones.ts';

(window as unknown as Record<string, unknown>).VIT = vitrail;
(window as unknown as Record<string, unknown>).PORT = { portrait, list: [...Object.entries(CAST).filter(e => e[1].look.char).map(e => [e[0], e[1].look]), ['mage', { char: 'Mage', scale: 1, head: 0.74 }], ['chevalier', { char: 'Knight', scale: 1, head: 0.74 }], ['capuche', { char: 'Rogue_Hooded', scale: 1, head: 0.74 }], ['barbare', { char: 'Barbarian', scale: 1, head: 0.74 }]] };

export function bench(q: URLSearchParams): Run {
  const n = +(q.get('hist') || 0), r = startStory(+(q.get('s') || 42)), st = STEPS[n], s = r.story!; if (n < 2) { s.step = n; s.ch = st.ch; s.zone = st.zone; r.level = ZONES[st.zone].level; return r; }
  const hero = (q.get('f') || 'chevalier') as HeroId, R = newRun(hero, +(q.get('d') || 1) as 1, r.seed, {}), S = R.story = s; bare(R); S.step = n; S.ch = st.ch; S.zone = (q.get('zone') || st.zone) as typeof st.zone; S.flags = { form: 1, spark: 1, ...(q.has('fin') ? { fin: +q.get('fin')! } : {}) }; S.seen = STEPS.slice(0, n).map(x => x.id); S.spark = n > 20 ? 5 : n > 17 ? 4 : n > 14 ? 3 : n > 10 ? 2 : n > 6 ? 1 : 0; S.rep = n * 30;
  if (q.has('riche')) { const g = new Rng(R.seed), l = g.shuffle(RELICS.slice()).slice(0, Math.round(n * 0.55)); R.relics = l.map(x => x.id); R.pts = R.lvl - 1; for (let i = 0; i < 200 && R.pts > 0; i++) if (i % 3 || !rankSkill(R, g.pick(SKILLS[hero]).id)) rankPassive(R, g.pick(PASSIVES).id); for (const w of R.weapons) if (w) w.up = Math.min(3, n >> 2); }
  if (q.has('duel')) { S.flags.duel = +q.get('duel')!; S.zone = 'arene'; S.quests[['', 'yse', 'aurelien'][S.flags.duel]] = 1; }
  if (q.has('journal')) { S.pages = PAGES.map((_, i) => i); if (q.get('journal') === '1') S.flags.journal = 1; }
  if (q.has('contrat')) { const kind = q.get('contrat') as 'chasse', z = (kind as string) === 'defense' ? 'siege' : S.zone; S.zone = z; S.contract = { zone: z, kind, n: +(q.get('n') || 3), k: 0, title: 'Essai', gold: 100, rep: 20 }; }
  R.level = ZONES[S.zone].level; R.lvl = +(q.get('lvl') || Math.max(2, ZONES[st.zone].lvl)); for (const k of SKILLS[hero]) if (k.lvl <= R.lvl) R.skills[k.id] = Math.min(3, 1 + (R.lvl >> 2)); R.pots = [3, 3]; R.gold = n * 40; for (const w of R.weapons) if (w) { w.level = R.level; w.rarity = Math.min(3, n >> 2); } return R;
}
