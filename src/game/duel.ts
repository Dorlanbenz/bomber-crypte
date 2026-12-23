import { T, type Dungeon, type Placed, type Room } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import { BLESSINGS, modLines, RARITY, RELICS, rollWeapon, type HeroId, legendOf } from '../data/items.ts';
import { FOES } from '../data/foes.ts';
import { meta, saveMeta } from '../data/meta.ts';
import { derive, gainXp, newRun, xpNeed, type Diff, type Run } from './run.ts';
import type { Game } from './game.ts';

/** Défi des gardiens : les neuf combats de boss à la suite, chacun dans le décor de son étage. */
export const DUELS: { boss: string; level: number; lvl: number; hp: number }[] = [
  { boss: 'capitaine', level: 0, lvl: 4, hp: 0.8 }, { boss: 'mechefolle', level: 0, lvl: 5, hp: 1 }, { boss: 'fossoyeur', level: 1, lvl: 7, hp: 1.3 },
  { boss: 'cendre', level: 1, lvl: 8, hp: 2.6 }, { boss: 'golemroi', level: 2, lvl: 10, hp: 1.7 }, { boss: 'brasea', level: 2, lvl: 11, hp: 2 },
  { boss: 'archiviste', level: 3, lvl: 13, hp: 1.8 }, { boss: 'octet', level: 3, lvl: 15, hp: 2.7 }, { boss: 'roi', level: 4, lvl: 17, hp: 1.9 },
];
export const duelName = (i: number): string => FOES[DUELS[i].boss].name;

function raise(r: Run, lvl: number): void { while (r.lvl < lvl) gainXp(r, xpNeed(r.lvl) - r.xp); }

export function duelRun(hero: HeroId, diff: Diff, seed: number): Run {
  const r = newRun(hero, diff, seed, {}); r.duel = 0; r.level = DUELS[0].level; r.gold = 0; r.pots = [3, 1]; r.weapons[0].rarity = 2; r.weapons[0].level = 2; raise(r, DUELS[0].lvl); const rng = new Rng(seed * 13); r.relics = rng.shuffle(RELICS.filter(q => !q.rare)).slice(0, 3).map(q => q.id); r.bless.push(rng.int(0, BLESSINGS.length - 1));
  const c = derive(r); r.hp = c.maxHp; r.mp = c.maxMp; return r;
}

/** Une antichambre, un couloir, une arène dont la forme change à chaque combat. */
export function duelDungeon(seed: number, i: number): Dungeon {
  const rng = new Rng(seed * 31 + i * 977), last = i === DUELS.length - 1, bw = last ? 17 : 15, bh = last ? 15 : 13, w = bw + 8, h = bh + 18, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1);
  const at = (x: number, y: number) => y * w + x, m = 4 + (bw >> 1);
  const rooms: Room[] = [
    { id: 0, x: 4, y: 4, w: bw, h: bh, kind: 'guardian', doors: [], depth: 9 },
    { id: 1, x: m - 3, y: bh + 7, w: 7, h: 6, kind: 'spawn', doors: [], depth: 0 },
  ];
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { tiles[at(x, y)] = T.FLOOR; roomAt[at(x, y)] = r.id; }
  for (let y = bh + 4; y < bh + 7; y++) for (let x = m - 1; x <= m; x++) tiles[at(x, y)] = T.FLOOR;
  rooms[0].doors = [at(m - 1, bh + 4), at(m, bh + 4)]; rooms[1].doors = [at(m - 1, bh + 6), at(m, bh + 6)];
  const things: Placed[] = [], b = rooms[0], cx = m, cy = 4 + (bh >> 1), used = new Set<number>(), four = (dx: number, dy: number, t: number) => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) tiles[at(cx + dx * sx, cy + dy * sy)] = t; };
  const shape = i % 4;
  if (shape === 0) four((bw >> 1) - 2, (bh >> 1) - 2, T.PILLAR);
  else if (shape === 1) { four((bw >> 1) - 2, (bh >> 1) - 2, T.PILLAR); four((bw >> 1) - 2, 1, T.BLOCK); }
  else if (shape === 2) { four((bw >> 1) - 1, (bh >> 1) - 1, T.HAZARD); four((bw >> 1) - 2, (bh >> 1) - 1, T.HAZARD); four((bw >> 1) - 1, (bh >> 1) - 2, T.HAZARD); }
  else { four((bw >> 1) - 3, (bh >> 1) - 2, T.PILLAR); four((bw >> 1) - 1, (bh >> 1) - 1, T.PILLAR); }
  const put = (kind: string, r: Room, x: number, y: number, rot: number) => { const c = at(r.x + x, r.y + y); if (tiles[c] !== T.FLOOR || used.has(c)) return; used.add(c); things.push({ kind, x: r.x + x, y: r.y + y, rot, room: r.id }); };
  for (let k = 0; k < 7; k++) { const x = rng.int(0, bw - 1); if (Math.abs(b.x + x - m) > 2) put('deco', b, x, k % 2 ? 0 : bh - 1, k % 2 ? 0 : Math.PI); else put('deco', b, k % 2 ? 0 : bw - 1, rng.int(1, bh - 2), k % 2 ? Math.PI / 2 : -Math.PI / 2); }
  for (const x of [0, bw - 1]) for (const y of [1, bh - 2]) put(rng.chance(0.5) ? 'powder' : 'vase', b, x, y, 0);
  for (const [x, y] of [[0, 0], [6, 0], [0, 5], [6, 5]]) put(rng.pick(['vase', 'crate', 'barrel']), rooms[1], x, y, 0.4); put('deco', rooms[1], 2, 5, Math.PI); put('deco', rooms[1], 5, 5, Math.PI);
  const torches: Dungeon['torches'] = []; for (const r of rooms) { for (let x = r.x + 1; x < r.x + r.w; x += 3) if (tiles[at(x, r.y - 1)] === T.WALL) torches.push({ x, y: r.y - 1, dx: 0, dy: 1 }); for (let y = r.y + 1; y < r.y + r.h; y += 4) torches.push({ x: r.x - 1, y, dx: 1, dy: 0 }); }
  return { w, h, tiles, roomAt, rooms, spawn: { x: m, y: bh + 10 }, exit: { x: cx, y: cy }, guardian: { x: cx, y: cy }, things, torches };
}

export interface Boon { icon: string; name: string; tag: string; text: string; color: string; take: () => void; }
/** Passe au combat suivant : niveau, soins, puis trois récompenses au choix. */
export function nextDuel(g: Game): Boon[] {
  const R = g.run, i = R.duel = (R.duel ?? 0) + 1, D = DUELS[i]; R.level = D.level; raise(R, D.lvl); for (const w of R.weapons) if (w) w.level = Math.max(w.level, D.level + 2);
  const rng = new Rng(R.seed * 13 + i * 401), pool = rng.shuffle(RELICS.filter(r => !R.relics.includes(r.id))), spoil = pool.shift(); g.spoil = spoil ? `${spoil.icon} ${spoil.name}` : ''; if (spoil) R.relics.push(spoil.id);
  g.sheet = derive(R); R.hp = Math.min(g.sheet.maxHp, Math.max(R.hp, 0) + g.sheet.maxHp * 0.45); R.mp = g.sheet.maxMp;
  const out: Boon[] = [];
  const relic = pool[0]; if (relic) out.push({ icon: relic.icon, name: relic.name, tag: relic.rare ? 'Relique rare' : 'Relique', text: relic.text, color: '#ffd27a', take: () => { R.relics.push(relic.id); g.duos.announce(relic.id); } });
  const w = rollWeapon(rng, R.hero, D.level + 3, Math.min(3, 1 + Math.floor(i / 3) + (rng.chance(0.3) ? 1 : 0)), R.weapons.flatMap(q => q ? [q.base] : [])), slot = R.weapons[1] ? R.cur : 1;
  out.push({ icon: '⚔️', name: w.name, tag: `Arme, ${RARITY[w.rarity].name.toLowerCase()}`, text: `${legendOf(w) ? legendOf(w)!.text + ' ' : ''}${modLines(w.mods).join(', ') || 'Aucun effet'}.${R.weapons[1] ? ` Remplace : ${R.weapons[R.cur]!.name}.` : ' Va dans le second emplacement.'}`, color: RARITY[w.rarity].color, take: () => { R.weapons[slot] = w; R.cur = slot; } });
  const bi = rng.int(0, BLESSINGS.length - 1), b = BLESSINGS[bi]; out.push({ icon: b.icon, name: b.name, tag: 'Bénédiction', text: `${b.text} ${modLines(b.mods).join(', ')}.`, color: '#9fd0ff', take: () => { R.bless.push(bi); } });
  out.push({ icon: '📜', name: 'Leçon du vaincu', tag: 'Talents', text: 'Trois points de talent à dépenser tout de suite.', color: '#c7a6ff', take: () => { R.pts += 3; } });
  out.push({ icon: '🧪', name: 'Besace de l’apothicaire', tag: 'Soins', text: 'Vie rendue en entier, deux fioles de vie et une de mana.', color: '#8fe0a0', take: () => { R.hp = 1e6; R.pots = [Math.min(5, R.pots[0] + 2), Math.min(5, R.pots[1] + 1)]; } });
  // La besace revient toujours quand le héros est mal en point
  const low = R.hp < g.sheet.maxHp * 0.6, pick = rng.shuffle(out.slice(0, 4)).slice(0, low ? 2 : 3); if (low) pick.push(out[out.length - 1]);
  return pick.map(p => ({ ...p, take: () => { p.take(); g.sheet = derive(R); R.hp = Math.min(R.hp, g.sheet.maxHp); R.mp = g.sheet.maxMp; } }));
}

/** Garde le meilleur essai : d'abord le nombre de gardiens, puis le temps. Renvoie vrai si c'est un record. */
export function duelScore(r: Run, beaten: number): boolean {
  const m = meta(), o = m.duel, n = { beaten, time: r.stats.time, hero: r.hero, diff: r.diff }; if (beaten < 1 || o && (o.beaten > beaten || o.beaten === beaten && o.time <= n.time)) return false; m.duel = n; saveMeta(); return true;
}
export const duelBest = (): string => { const o = meta().duel; return o ? o.beaten >= DUELS.length ? 'terminé' : `${o.beaten} / ${DUELS.length}` : ''; };
