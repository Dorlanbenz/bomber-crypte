/** Systèmes annexes : âmes, exploits, serments, coffre maudit, types de bombes. */
import * as THREE from 'three';
import { addSouls, BOMBS, bombOf, count, meta, saveMeta } from '../data/meta.ts';
import { omenOf } from '../data/omens.ts';
import { HEROES, type HeroId } from '../data/items.ts';
import { Ally } from './ally.ts';
import { ALT_BOSS } from '../data/foes.ts';
import { WICKS } from './run.ts';
import { placeMeets } from './meet.ts';
import { driveEcho, echoDown, wakeEcho } from './echo.ts';
import { Rng } from '../core/rng.ts';
import type { Room } from '../core/dungeon.ts';
import type { Thing } from './things.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';
import { T } from '../core/dungeon.ts';

/** Le gardien de l'étage dépend de la graine : la même partie donne toujours le même. */
export const bossOf = (r: { seed: number; level: number }, id: string): string => ALT_BOSS[id] && new Rng(r.seed * 7 + r.level * 131 + 5).next() < 0.5 ? ALT_BOSS[id] : id;
export class Extra {
  force = '';
  g: Game; curse: { left: number; max: number } | null = null; souls = 0;
  constructor(g: Game) { this.g = g; }
  oath(id: string): boolean { return !!this.g.run.oaths?.includes(id) || omenOf(this.g.run.omen)?.oath === id; }
  /** Facteur sur les dégâts reçus. */
  hurtK(): number { return (this.oath('verre') ? 1.4 : 1) * (omenOf(this.g.run.omen)?.hurt ?? 1) * (this.curse ? 2 : 1); }

  count(key: string, n = 1): void { const g = this.g; if (g.tuto) return; for (const f of count(key, n)) { g.gain(f.icon, f.name, `${f.text} +${f.souls} âmes.`, '#ffd27a', 'Exploit'); g.sound('level', 0.8, 1.2); } }
  gainSouls(n: number, x: number, z: number): void { const g = this.g; if (g.tuto) return; const k = Math.round(n * (1 + 0.25 * (g.run.oaths?.length ?? 0))); addSouls(k); this.souls += k; g.run.souls = (g.run.souls ?? 0) + k; g.pop(x, 2.7, z, `+${k} âme${k > 1 ? 's' : ''}`, 'perfect'); g.fx.burst(x, 1, z, { n: 12, color: 0x9adcff, speed: 1.6, up: 4, life: 1, size: 0.12, spread: 0.4 }); }

  killed(f: Foe): void {
    const g = this.g; if (g.tuto) return; const m = meta(); m.kills[f.def.id] = (m.kills[f.def.id] ?? 0) + 1; this.count('kills');
    if (f.def.id === 'rival') this.rivalDown(f); if (f.def.id === 'echo') { this.count('echo'); echoDown(this.g, f); }
    if (f.boss) this.gainSouls(12 + 6 * g.run.level, f.x, f.z); else if (f.affix) this.gainSouls(2, f.x, f.z);
    if (this.oath('poudriere') && !f.boss && !f.summoned && Math.random() < 0.34) g.combat.bomb(f.x, f.z, 2, 13 * f.dmgK, true, 1.7);
    if (this.curse && --this.curse.left <= 0) { this.curse = null; g.ui.banner('Malédiction levée'); g.sound('shrine', 1, 1.2); g.fx.pillar(g.hero.x, g.hero.z, 1.2, 6, 0xffd070, 1.2); this.gainSouls(5, g.hero.x, g.hero.z); this.count('curses'); }
  }
  startCurse(): void { const g = this.g; this.curse = { left: 7, max: 7 }; g.ui.banner('Tu es maudit'); g.sound('roar', 0.8, 0.6); g.shake(0.5); g.fx.pillar(g.hero.x, g.hero.z, 1.4, 6, 0xff2040, 1.3); g.hint('maudit', 'Coffre maudit : tu subis deux fois plus de dégâts jusqu’à sept victoires.'); }

  // --- Épreuve du gong --------------------------------------------------------
  trialT = -1; gold = 0; silver = 0; ally: Ally | null = null;
  gong(t: Thing): void { const g = this.g; if (g.fight || t.used) return; t.used = true; t.label = ''; t.tm = 2.5; const r = g.d.rooms[t.room], n = g.def.perRoom[1] * 3; this.gold = Math.round(16 + n * 2.1); this.silver = Math.round(this.gold * 1.6); this.trialT = 0; g.sound('gong'); g.shake(0.6); g.fx.pillar(t.x, t.z, 1.5, 5, 0xffc040, 1); g.ui.banner(`Trois vagues, ${this.gold} secondes`); g.startTrial(r); }
  trialDone(r: Room): void { const g = this.g, s = this.trialT; this.trialT = -1; const k = s <= this.gold ? 2 : s <= this.silver ? 1 : 0; g.ui.banner(`${['Épreuve finie', 'Épreuve d’argent', 'Épreuve d’or'][k]} : ${s.toFixed(1)} s`, k === 2); this.gainSouls([1, 4, 8][k], g.hero.x, g.hero.z); if (k === 2) this.count('gold'); const p = g.grid.roomy(mid(r.x + (r.w >> 1)) + 2, mid(r.y + (r.h >> 1)) + 2); g.things.make('chest', p.x, p.z, g.yaw, r.id, ['common', 'rare', 'epic'][k]); g.total.chests++; }

  // --- Le Rival ----------------------------------------------------------------
  pal: Ally | null = null; private rivalT = 0; private rivalIn = false; echo: Foe | null = null; private echoIn = false;
  /** Il arrive une fois par étage, du deuxième au quatrième, quand le héros a déjà pas mal combattu. */
  private rivalWatch(dt: number): void {
    const g = this.g, L = g.run.level; if (g.tuto || g.arena || g.run.duel !== undefined || g.state !== 'play' || g.fight || this.rivalIn || g.tale && !/bois|forges|biblio/.test(g.tale.zone.id)) return; const T = !!g.tale;
    if (L === 4 && g.run.rival) { this.rivalIn = true; const h = g.hero, p = g.grid.free(h.x + 2, h.z + 2); this.pal = new Ally(g, 'artificier', p.x, p.z, true); g.fx.burst(p.x, 0.8, p.z, { n: 26, color: 0x6a5a80, speed: 2.4, up: 1.5, life: 1.1, size: 0.6, add: false, grow: 1.5 }); g.sound('dash', 0.8, 0.7); g.ui.banner('Le Rival marche avec toi'); g.pop(p.x, 2.4, p.z, '« Le Roi m’a volé mes bombes. »', 'perfect'); return; }
    if (L < 1 || L > 3 || g.run.stats.kills - g.mark.kills < 7) return;
    const busy = g.foes.some(f => !f.gone && /chase|wind|act|rec/.test(f.st) && Math.hypot(f.x - g.hero.x, f.z - g.hero.z) < 14); this.rivalT = busy ? 0 : this.rivalT + dt; if (this.rivalT < 2.5) return;
    this.rivalIn = true; const h = g.hero; let x = h.x, z = h.z; for (let i = 0; i < 24; i++) { const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 3; x = h.x + Math.sin(a) * r; z = h.z + Math.cos(a) * r; if (!g.grid.solid(x, z) && g.grid.clear(h.x, h.z, x, z, true)) break; }
    const f = g.spawn('rival', x, z, { alert: true }); g.fx.pillar(f.x, f.z, 1.3, 6, 0x9a60d0, 1.1); g.fx.burst(f.x, 0.8, f.z, { n: 30, color: 0x5a4a70, speed: 3, up: 1.5, life: 1.2, size: 0.6, add: false, grow: 1.6 }); g.sound('laugh', 1, 1, f.x, f.z); g.shake(0.4);
    g.ui.banner((T ? ['', 'Une ombre te barre la route', 'L’Ombre est revenue', 'L’Ombre, dernier avertissement'] : ['', 'Le Bombardier Noir', 'Le Rival est de retour', 'Le Rival, dernier duel'])[L]); g.pop(f.x, 2.6, f.z, (T ? ['', '« Rentre chez toi. »', '« Tu brilles encore plus qu’hier. »', '« Ne lis pas cette page. »'] : ['', '« Ces bombes sont à moi. »', '« Tu m’as fait mal, la dernière fois. »', '« Cette fois, personne ne s’enfuit. »'])[L], 'miss'); g.hint('rival', (T ? 'L’Ombre' : 'Le Bombardier Noir') + ' pose ses bombes comme toi, et fuit les explosions. Coupe-lui la route.');
  }
  /** Aux deux premières rencontres il s'éclipse dans la fumée en laissant son butin. */
  rivalFlees(f: Foe): boolean {
    const g = this.g; if (g.run.level >= 3) return false; f.vanish(); g.fx.burst(f.x, 0.9, f.z, { n: 40, color: 0x5a4a70, speed: 3.4, up: 2, life: 1.3, size: 0.75, add: false, grow: 1.7 }); g.sound('dash', 1, 0.6, f.x, f.z); g.ui.banner(g.tale ? 'L’Ombre s’éclipse' : 'Le Rival s’échappe'); g.pop(f.x, 2.4, f.z, g.tale ? '« Tu ne sais même pas qui te regarde. »' : '« On se reverra plus bas. »', 'miss');
    g.xp(f.def.xp); g.things.gold(f.x, f.z, 45 + 25 * g.run.level); g.things.loot(f.x, f.z, 1); g.things.drop('hpot', f.x, f.z); this.gainSouls(5, f.x, f.z); return true;
  }
  private rivalDown(f: Foe): void { const g = this.g; g.run.rival = true; g.slow(1.2, 0.3); g.ui.banner(g.tale ? 'L’Ombre se dissipe' : 'Le Rival est vaincu'); g.pop(f.x, 2.4, f.z, g.tale ? '« Alors lis. Et déteste-moi moins. »' : '« Garde-les. Et tue le Roi. »', 'perfect'); this.gainSouls(12, f.x, f.z); this.count('rival'); const p = g.grid.roomy(f.x, f.z); g.combat.after(1.6, () => { g.things.make('chest', p.x, p.z, g.yaw, -1, 'epic'); g.total.chests++; g.sound('win', 0.7); }); }

  // --- Sceaux ------------------------------------------------------------------
  sealsT = 0; sealsN = 0;
  /** Blessures reçues depuis l'entrée du gardien. */
  bossHits = 0; private warned = false;
  lightSeal(t: Thing): void {
    const g = this.g; if (t.gone || t.used) return; const first = !t.tm; t.tm = 18; if (!first) return; g.sound('shrine', 0.7, 1.4); g.fx.pillar(t.x, t.z, 0.8, 3.5, 0xff9a40, 0.9); const all = g.things.list.filter(o => o.kind === 'seal' && o.room === t.room); if (!all.every(o => (o.tm ?? 0) > 0)) return;
    for (const o of all) { o.used = true; o.tm = 1e9; } g.sound('win', 0.7); g.shake(0.5); g.ui.banner('Les sceaux cèdent'); this.gainSouls(4, g.hero.x, g.hero.z); this.count('seals'); const r = g.d.rooms[t.room], p = g.grid.free(mid(r.x + (r.w >> 1)), mid(r.y + (r.h >> 1))); g.fx.pillar(p.x, p.z, 1.4, 6, 0xffc060, 1.4); g.things.make('chest', p.x, p.z, g.yaw, r.id, 'epic'); g.total.chests++;
  }

  // --- Prisonnier --------------------------------------------------------------
  free(t: Thing): void {
    const g = this.g; if (t.used) return; if (g.foes.some(f => !f.gone && f.room === t.room && Math.hypot(f.x - t.x, f.z - t.z) < 16)) { g.sound('no', 0.5); g.pop(t.x, 2.9, t.z, 'Les geôliers d’abord !', 'counter'); return; }
    t.used = true; t.label = ''; t.tm = 1.2; g.sound('gate'); g.shake(0.25); if (t.disc) { g.grid.remove(t.disc); t.disc = null; } const id = t.data as HeroId; g.combat.after(0.9, () => { if (t.actor) { t.actor.dispose(); t.actor = undefined; } this.ally?.dispose(); this.ally = new Ally(g, id, t.x, t.z); this.ally.rot = 2.3 + t.root.rotation.y; this.ally.m.act('Cheer', { upper: true }); g.ui.banner(`${{ chevalier: 'Le chevalier', artificier: 'L’artificier', mage: 'Le mage' }[id]} se bat à tes côtés`); g.pop(t.x, 2.8, t.z, 'Je te dois la vie.', 'counter'); this.gainSouls(2, t.x, t.z); this.count('freed'); });
  }

  update(dt: number): void {
    const g = this.g; if (!g.tuto && !g.tale && !g.arena && !this.warned && g.run.level < 4 && !g.fight && !g.key) { const r = g.d.rooms.find(o => o.kind === 'guardian')!, w = g.d.w; if (r.doors.some(c => Math.hypot(mid(c % w) - g.hero.x, mid(Math.floor(c / w)) - g.hero.z) < 7)) { this.warned = true; const left = g.d.rooms.filter(o => !/guardian|secret|spawn|exit/.test(o.kind) && !g.world.seen[(o.y + (o.h >> 1)) * w + o.x + (o.w >> 1)]).length; if (left > 2) { g.sound('roar', 0.35, 0.6, mid(r.x + (r.w >> 1)), mid(r.y + (r.h >> 1))); g.ui.banner('Le gardien est derrière cette porte'); g.ui.objective(`Tu peux encore reculer : ${left} salles t’attendent, avec de quoi t’équiper.`); } } }
    this.rivalWatch(dt); this.pal?.update(dt); if (!this.echoIn && this.g.state === 'play') { this.echoIn = true; this.echo = wakeEcho(this.g); } if (this.echo) driveEcho(this.g, this.echo, dt);
    if (this.trialT >= 0) this.trialT += dt; this.ally?.update(dt); this.sealsT = 0; this.sealsN = 0;
    for (const t of g.things.list) {
      if (t.kind === 'seal') { if (t.tm && !t.used) { t.tm = Math.max(0, t.tm - dt); if (t.tm > 0) { this.sealsN++; this.sealsT = this.sealsT ? Math.min(this.sealsT, t.tm) : t.tm; } else g.sound('no', 0.4, 0.8, t.x, t.z); } if (t.glow) t.glow.emissiveIntensity += ((t.tm ? (t.tm < 4 ? 1.4 + Math.sin(t.tm * 12) : 2.4) : 0.12) - t.glow.emissiveIntensity) * Math.min(1, dt * 8); if (!t.used && Math.hypot(t.x - g.hero.x, t.z - g.hero.z) < 5) g.hint('sceau', 'Trois sceaux de pierre : une explosion les allume pour 18 secondes. Allume les trois ensemble.'); }
      else if (t.kind === 'gong' && t.flame) { if (t.tm) t.tm = Math.max(0, t.tm - dt); t.flame.rotation.x = Math.sin(t.t * 9) * 0.3 * ((t.tm ?? 0) / 2.5); }
      else if (t.kind === 'cell') { t.actor?.update(dt); if (t.tm && t.flame) { t.tm = Math.max(0, t.tm - dt); t.flame.position.y = -2.6 * (1 - t.tm / 1.2); if (!t.tm) t.flame.visible = false; } }
    }
  }

  // --- Bombes ------------------------------------------------------------------
  get kind(): string { return this.g.run.bombKind ?? 'fer'; }
  known(): string[] { return this.g.run.bombsKnown ?? ['fer']; }
  cycle(): void { const k = this.known(), g = this.g; if (k.length < 2) { g.sound('no', 0.4); return; } const n = k[(k.indexOf(this.kind) + 1) % k.length]; g.run.bombKind = n; g.sound('ui', 1, 1.2); g.pop(g.hero.x, 2.3, g.hero.z, bombOf(n).name, 'counter'); }
  unknown(): string[] { const k = this.known(); return BOMBS.map(b => b.id).filter(i => !k.includes(i)); }
  learn(id: string): void { const g = this.g, b = bombOf(id); g.run.bombsKnown = [...this.known(), id]; g.run.bombKind = id; g.gain(b.icon, b.name, `${b.text} G pour changer de bombe.`, '#' + new THREE.Color(b.color).getHexString(), 'Bombe'); g.sound('shrine', 0.8, 1.1); }
  /** Un coffre peut cacher une recette de bombe. */
  chest(data: string, cursed: boolean): void { const g = this.g; this.count('chests'); const u = this.unknown(); if (u.length && g.rng.chance(cursed ? 1 : data === 'epic' ? 0.5 : data === 'rare' ? 0.35 : 0)) { const id = g.rng.pick(u); g.combat.after(1.6, () => this.learn(id)); } if (cursed) this.startCurse(); }

  /** Place ce que le générateur de donjon ne connaît pas. */
  populate(): void {
    placeMeets(this.g);
    const g = this.g, d = g.d; if (g.run.level < 1 || !g.rng.chance(0.75)) return; const L = d.rooms.filter(r => r.kind === 'combat'); if (!L.length) return; const r = g.rng.pick(L);
    for (let i = 0; i < 30; i++) { const x = g.rng.int(r.x + 1, r.x + r.w - 2), y = g.rng.int(r.y + 1, r.y + r.h - 2); if (d.tiles[y * d.w + x] !== T.FLOOR || !g.grid.clear(mid(x) - 1, mid(y), mid(x) + 1, mid(y)) || g.things.list.some(t => Math.hypot(t.x - mid(x), t.z - mid(y)) < 2)) continue; g.things.make('cursed', mid(x), mid(y), g.yaw, r.id, 'epic'); return; }
  }
  /** Un passage secret donne un brin de mèche ; cinq brins ouvrent un combat caché après le Roi. */
  wick(): void { const g = this.g, R = g.run; if (R.duel !== undefined || (R.wick ?? 0) >= WICKS) return; const n = R.wick = (R.wick ?? 0) + 1; g.gain('🧵', `Brin de mèche ${n}/${WICKS}`, n >= WICKS ? 'La mèche est entière. Quelque chose attend sous le trône.' : 'Il sent encore la poudre. Il en manque.', '#ffb030', 'Relique oubliée'); }
  won(): void { const g = this.g, R = g.run, m = meta(); m.wins++; m.loop = Math.max(m.loop, (R.loop ?? 0) + 1); saveMeta(); this.count('wins'); if (R.oaths?.length) this.count('oathwins'); if (R.loop) this.count('loopwins'); }
}
