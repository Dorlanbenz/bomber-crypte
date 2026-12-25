import { lush } from '../render/outdoor.ts';
import type { Monture } from '../story/monture.ts';
import * as THREE from 'three';
import { Sound } from '../audio/audio.ts';
import { generate, lineOfSight, T, type Dungeon, type Room } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import { FOES } from '../data/foes.ts';

/** « est vaincu », accordé. */
const beaten = (id: string): string => id === 'duo2' ? 'sont vaincues' : id === 'cendre' ? 'sont vaincus' : /^(brasea|mechefolle|reine|souche|duo3|yse|cierge)$/.test(id) ? 'est vaincue' : 'est vaincu';
import { baseOf, RELICS, SKILLS, weaponDmg, type HeroId, type Style } from '../data/items.ts';
import { LEVELS, type LevelDef } from '../data/levels.ts';
import { U } from '../render/assets.ts';
import { Engine } from '../render/engine.ts';
import { Fx, portalMat, samples } from '../render/fx.ts';
import { cast, titleCast } from '../render/who.ts';
import { only, REEL } from '../render/reel.ts';
import { Model } from '../render/model.ts';
import { avance, portrait } from '../render/portrait.ts';
import { souffle } from '../render/net.ts';
import { BombMesh } from '../render/special.ts';
import { World } from '../render/world.ts';
import { UI } from '../ui/ui.ts';
import { panne } from '../ui/panne.ts';
import { Bot } from './bot.ts';
import { leaveEcho } from './echo.ts';
import { bossOf, Extra } from './extra.ts';
import { gainFury } from './fury.ts';
import { type Grade, payGrade, Prize } from './prize.ts';
import { Pouch } from './pouch.ts';
import { omenOf, omensFor } from '../data/omens.ts';
import { duo, Duos } from './duo.ts';
import { lookOf } from '../data/looks.ts';
import { Photo } from './photo.ts';
import { daily, meta, saveMeta, today } from '../data/meta.ts';
import { Combat } from './combat.ts';
import { Anime } from './anime.ts';
import { AFFIXES, Foe } from './foe.ts';
import { Hero, heroLook, isMelee } from './hero.ts';
import { Input } from './input.ts';
import { cellOf, Grid, mid } from './phys.ts';
import { spot } from './prize.ts';
import { Traps } from './traps.ts';
import { Webs } from './webs.ts';
import { Pools } from './pools.ts';
import { Pet, placeNest } from './pet.ts';
import { addBest, clearRun, derive, DIFFS, gainXp, loadOpt, loadRun, newRun, powerOf, saveOpt, saveRun, WICKS, type Diff, type Options, type Run, type Sheet } from './run.ts';
import { Things, type Thing } from './things.ts';
import { Tuto, tutoDungeon } from './tuto.ts';
import { isStage, Tale } from '../story/tale.ts';
import { defOf, ZONES } from '../story/zones.ts';
import { CAST } from '../story/cast.ts';
import { Legendary } from './legend.ts';
import { Arena, arenaDungeon, arenaRun } from './arena.ts';
import { TOUCH } from '../ui/touch.ts';
import { DUELS, duelDungeon, duelRun, duelScore, nextDuel, type Boon } from './duel.ts';

export type State = 'boot' | 'title' | 'load' | 'cine' | 'play' | 'pause' | 'panel' | 'dead' | 'end' | 'win' | 'scene';
export interface Text { x: number; y: number; z: number; s: string; cls: string; t: number; max: number; dx: number; }
interface Fight { room: Room; waves: number; left: number; boss: Foe | null; meshes: THREE.Mesh[]; trial?: boolean; }
interface Cine { t: number; dur: number; kind: 'intro' | 'boss' | 'end'; x: number; z: number; end?: () => void; }
const V = new THREE.Vector3(), ease = (k: number): number => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export class Game {
  eng: Engine; input: Input; snd = new Sound(); ui: UI; opt: Options = loadOpt(); state: State = 'boot';
  run!: Run; sheet!: Sheet; def: LevelDef = LEVELS[0]; d!: Dungeon; grid!: Grid; world!: World; fx: Fx; combat!: Combat; hero!: Hero; anime!: Anime; extra = new Extra(this); duos = new Duos(this); legend = new Legendary(this); foes: Foe[] = []; things!: Things; rng = new Rng(1); field: Int32Array = new Int32Array(0);
  time = 0; yaw = 0.7; dist = REEL ? 11.5 : 14.5; zoom = REEL ? 11.5 : 14.5; heat = 0; key = false; god = false; streak = 0; streakT = 0; safe = { x: 0, z: 0 }; aim = { x: 0, z: 0 }; bossCalm = 0; boss: Foe | null = null; fight: Fight | null = null; texts: Text[] = []; levelT = 0; photo: Photo | null = null; prize = new Prize(this); pouch = new Pouch(this); noted: Grade | null = null; mark = { taken: 0, parries: 0, perfects: 0, kills: 0, chests: 0, secrets: 0, gold: 0, time: 0 }; total = { chests: 0, foes: 0, secrets: 0 };
  tuto: Tuto | null = null; private learn: 'run' | 'title' | null = null; bot: Bot | null = null; tale: Tale | null = null; playing = false; frameMs = 0;
  private slowT = 0; private slowK = 1; private closeT = 0; private stopT = 0; private fieldT = 0; private cleared = new Set<number>(); private cine: Cine | null = null; private cam = { x: 0, z: 0, p: 0.8, d: 14.5, y: 0.7, h: 1 }; private hints = new Set<string>(); private lastAtk = 0; private fadeTo = 0; private show: Model[] = []; private pickHero = 1; private busy = false; private real = 0; private keyGiven = false;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.eng = new Engine(canvas); this.fx = new Fx(this.eng); this.eng.scene.add(samples()); this.input = new Input(canvas); this.applyOpt(); this.ui = new UI(this, root); try { this.hints = new Set(JSON.parse(localStorage.getItem('bomber-crypte-aides') ?? '[]') as string[]); } catch { /* rien */ }
    canvas.addEventListener('webglcontextlost', () => { this.tale?.keep(); panne('L’affichage 3D s’est arrêté', 'L’appareil a repris la mémoire graphique. Ta partie est gardée.'); });
    window.addEventListener('resize', () => this.eng.resize()); const wake = () => { this.snd.start(); this.snd.apply(); }; for (const n of TOUCH ? ['pointerup', 'touchend', 'click'] : ['pointerdown']) window.addEventListener(n, wake); window.addEventListener('keydown', wake); window.addEventListener('blur', () => { if (this.state === 'play' && !this.bot) this.pause(); }); document.addEventListener('visibilitychange', () => { this.snd.mute(document.hidden); if (document.hidden) this.tale?.keep(); }); window.addEventListener('pagehide', () => this.tale?.keep());
  }
  applyOpt(): void { const o = this.opt; this.snd.vol = o.vol; this.snd.volMusic = o.music; this.snd.apply(); this.eng.shakeOn = o.shake; this.eng.setLook(lookOf(o.look)); this.eng.setQuality(o.quality === 'auto' ? (TOUCH ? 'bas' : 'moyen') : o.quality); lush.k = this.eng.quality === 'bas' ? 0.45 : this.eng.quality === 'moyen' ? 0.8 : 1; this.eng.autoOn = TOUCH || o.quality === 'auto'; if (o.quality !== 'auto') this.eng.auto = 1; this.eng.resize(); }

  // --- Déroulé ---------------------------------------------------------------
  private wipe(): void { this.tale?.dispose(); this.tale = null; this.eng.note(); if (this.arena) { this.arena.clear(); this.arena = null; this.yaw = 0.7; } this.pet?.dispose(); this.pet = null; this.traps.clear(); this.webs.clear(); this.pools.clear(); this.extra.ally?.dispose(); this.extra.pal?.dispose(); this.extra = new Extra(this); this.duos.clear(); this.legend.clear(); this.tuto?.dispose(); this.tuto = null; for (const f of this.foes) f.dispose(); this.foes = []; this.unlock(); this.things?.dispose(); this.combat?.clear(); this.fx.clear(); this.anime?.dispose(); this.anime = undefined!; this.hero?.m.dispose(); this.hero?.trail.forEach(t => t.dispose()); for (const m of this.show) m.dispose(); this.show = []; this.world?.dispose(); this.texts = []; this.boss = null; this.cine = null; this.playing = false; this.key = false; this.keyGiven = false; this.bossCalm = 0; this.heat = 0; this.cleared.clear(); this.slowT = this.stopT = 0; this.eng.letterbox = 0; this.eng.slow = 0; this.eng.hurt = 0; }
  /** Écran titre : les trois héros dans une vraie salle du donjon. */
  title(): Promise<void> { return this.garde(() => this.title0(), () => void this.title()); }
  private async title0(): Promise<void> {
    this.wipe(); await only(titleCast()); const L = 0; this.def = LEVELS[L]; this.d = generate(7, this.def.params); this.snd.setTune(this.def); this.snd.setScene({ calm: 'titre' }); this.world = await World.build(this.eng, this.d, this.def, 7); const r = this.d.rooms.find(o => o.kind === 'spawn')!, cx = (r.x + r.w / 2) * 2, cz = (r.y + r.h / 2) * 2; this.cam.x = cx; this.cam.z = cz;
    const L3 = [{ char: 'Rogue_Hooded', right: 'crossbow_1handed' }, { char: 'Knight', right: 'sword_1handed', left: 'shield_square_color' }, { char: 'Mage', right: 'staff' }]; this.show = L3.map((l, i) => { const m = new Model({ scale: 0.82, head: 0.74, ...l }); m.root.position.set(cx + (i - 1) * 1.55 * Math.cos(0.7), 0, cz - (i - 1) * 1.55 * Math.sin(0.7)); m.root.rotation.y = 0.7 - (i - 1) * 0.12; m.base('Idle'); m.update(i * 0.4); this.eng.scene.add(m.root); return m; });
    for (let i = 0; i < 160; i++) this.world.reveal(cx, cz, 0.05); await this.eng.warm(); this.busy = false; this.state = 'title'; this.eng.fade = 1; this.fadeTo = 0; if (REEL) for (const h of ['chevalier', 'artificier', 'mage'] as const) portrait(this.eng, heroLook(h)); this.ui.title();
  }
  focusHero(i: number): void { this.pickHero = i; const m = this.show[i]; if (m) { m.act(['1H_Ranged_Shoot', '1H_Melee_Attack_Slice_Diagonal', 'Spellcast_Raise'][i], { time: 1 }); this.sound(['bolt', 'swing', 'cast'][i], 0.6); } }
  start(hero: HeroId, diff: Diff, oaths: string[] = []): void { this.run = newRun(hero, diff, 1 + Math.floor(Math.random() * 1e6), { oaths }); this.sheet = derive(this.run); void this.level(); }
  /** Apprentissage : partie jetable, jamais sauvegardée. `after` dit où aller ensuite. */
  teach(hero: HeroId, diff: Diff, after: 'run' | 'title', oaths: string[] = []): void { if (this.busy) return; this.realOaths = oaths; this.run = newRun(hero, 0, 77); this.realDiff = diff; this.learn = after; void this.level(); }
  private realDiff: Diff = 1; private realOaths: string[] = [];
  /** Crypte du jour : même donjon, même héros et mêmes serments pour tout le monde. */
  startDaily(): void { const q = daily(today()); this.run = newRun(q.hero, 1, q.seed, { oaths: q.oaths, daily: today() }); void this.level(); }
  /** Défi des gardiens : partie à part, elle ne touche pas à la sauvegarde. */
  startDuel(hero: HeroId, diff: Diff): void { this.run = duelRun(hero, diff, 1 + Math.floor(Math.random() * 1e6)); void this.level(); }
  /** Arène des bombes : BomberBUT en volume, partie à part elle aussi. */
  startArena(hero: HeroId, diff: Diff, duo = false): void { this.run = arenaRun(hero, diff, 1 + Math.floor(Math.random() * 1e6)); this.run.arena!.duo = duo; void this.level(); }
  arena: Arena | null = null;
  boons: Boon[] = []; spoil = ''; pet: Pet | null = null; traps = new Traps(this); webs = new Webs(this); pools = new Pools(this); record = false;
  /** Nouvelle descente après la victoire, avec tout son équipement. */
  deeper(): void { const R = this.run; R.loop = (R.loop ?? 0) + 1; R.level = 0; delete R.omen; delete R.wick; delete R.zero; R.seed = 1 + Math.floor(Math.random() * 1e6); this.sheet = derive(R); R.hp = this.sheet.maxHp; R.mp = this.sheet.maxMp; R.pots = [Math.max(2, R.pots[0]), Math.max(1, R.pots[1])]; void this.level(); }
  /** Fin ou abandon du tutoriel. */
  endTuto(): void { const a = this.tuto?.after ?? 'title', h = this.run.hero; this.opt.seen = true; saveOpt(this.opt); for (const k of ['bouger', 'esquive', 'parade', 'bombe']) this.hints.add(k); this.ui.closePanel(); this.ui.hudOn(false); if (a === 'run') this.start(h, this.realDiff, this.realOaths); else void this.title(); }
  /** Où regarde la caméra, pour qu'une scène parte de là. */
  camNow(): { x: number; z: number; p: number; d: number; y: number; h: number } { return { ...this.cam }; }
  fadeIn(): void { this.fadeTo = 0; }
  fadeTo1(): void { this.fadeTo = 1; }
  /** Change de lieu dans l'histoire, après un fondu. */
  voyage(wait = 0.7): void { if (this.busy) return; this.busy = true; this.fadeTo = 1; this.state = 'end'; setTimeout(() => { this.busy = false; void this.level(); }, this.bot ? 30 : wait * 1000); }
  /** Lance un boss choisi par le récit. */
  startBoss(id: string, room: Room): void { const old = this.extra.force; this.fight = { room, waves: 1, left: 0, boss: null, meshes: this.lock(room) }; this.extra.force = id; this.enterBoss(room); this.extra.force = old; }
  bossReady(f: Foe): void { this.state = 'play'; this.input.clear(); this.bossCalm = 0.7; this.ui.boss(f); }
  begin(r: Run): void { this.run = r; void this.level(); }
  resume(): void { const r = loadRun(); if (r) { this.run = r; void this.level(); } }
  /** Un chargement à la fois ; s'il échoue, l'écran le dit et propose de réessayer. */
  private async garde(f: () => Promise<void>, encore: () => void): Promise<void> {
    if (this.busy) return; this.busy = true; this.state = 'load'; const learn = this.learn, lent = setTimeout(() => this.ui.lent(), 9000);
    try { await f(); } catch (e) { console.error('chargement', e); this.busy = false; this.playing = false; this.state = 'load'; this.ui.rate(() => { this.learn = learn; encore(); }, () => { this.learn = null; void this.title(); }); } finally { clearTimeout(lent); }
  }
  level(): Promise<void> { return this.garde(() => this.level0(), () => void this.level()); }
  private async level0(): Promise<void> {
    const R = this.run, L = R.level, st = R.story; this.def = st ? defOf(st.zone, st.ch) : LEVELS[L]; if (st) { R.pow = this.def.power; R.edge = Math.min(6, Math.max(0, R.lvl - ZONES[st.zone].lvl - 1)); } else { delete R.pow; delete R.edge; } this.ui.loading(L); await new Promise(r => setTimeout(r, 60)); this.wipe(); await only(cast(R, this.def.foes.map(q => q[0]), this.def.boss)); const learn = this.learn; this.learn = null; this.eng.fade = 1; if (!learn && R.duel === undefined) saveRun(R); this.sheet = derive(R); R.bombs = this.sheet.maxBombs;
    const seed = st ? R.seed + st.zone.length * 977 + st.zone.charCodeAt(0) * 7919 + st.trips * 101 : R.seed + L * 7919; this.rng = new Rng(seed ^ 0x5bd1); this.d = st ? ZONES[st.zone].make(seed, st.ch) : learn ? tutoDungeon() : R.arena ? arenaDungeon(R.seed, R.arena.round) : R.duel !== undefined ? duelDungeon(R.seed, R.duel) : generate(seed, this.def.params); this.world = await World.build(this.eng, this.d, this.def, seed); this.grid = new Grid(this.d, this.world.colliders); this.combat = new Combat(this); this.snd.setTune(this.def); if (st) { const [calm, fight, boss] = ZONES[st.zone].tune; this.snd.setScene({ calm, fight, boss }); } else this.snd.setScene(R.duel !== undefined || R.arena ? { calm: 'tournoi', fight: 'tournoi', boss: 'tournoi' } : { calm: 'donjon', fight: 'combat', boss: R.level === 4 ? 'rival' : 'boss' }); this.hero = new Hero(this); this.hero.place(mid(this.d.spawn.x), mid(this.d.spawn.y), this.yaw); this.anime = new Anime(this); this.things = new Things(this, !!learn); if (st) { this.tale = new Tale(this); if (!isStage(st.zone)) { this.populate(); this.extra.populate(); this.prize = new Prize(this); this.prize.populate(); placeNest(this); this.traps.populate(); this.pools.populate(); this.thief(); this.omen(); if (R.pet) this.adopt(R.pet.id); } this.tale.build(); } else if (learn) this.tuto = new Tuto(this, learn); else if (R.arena) this.arena = new Arena(this); else if (R.duel === undefined) { this.populate(); this.extra.populate(); this.prize = new Prize(this); this.prize.populate(); placeNest(this); this.traps.populate(); this.pools.populate(); this.thief(); this.omen(); if (R.pet) this.adopt(R.pet.id); } this.field = this.grid.field(this.hero.x, this.hero.z); this.safe = { x: this.hero.x, z: this.hero.z };
    this.total = { chests: this.things.list.filter(t => t.kind === 'chest').length, foes: this.foes.length, secrets: this.d.rooms.filter(r => r.kind === 'secret').length }; const s = R.stats; this.mark = { taken: s.taken, parries: s.parries, perfects: s.perfects, kills: s.kills, chests: s.chests, secrets: s.secrets, gold: s.gold, time: s.time }; this.levelT = 0; this.cam = { x: this.hero.x, z: this.hero.z, p: 0.3, d: 5, y: this.yaw + 0.9, h: 1.2 }; for (let i = 0; i < 40; i++) this.world.reveal(this.hero.x, this.hero.z, 0.05);
    await souffle(); await this.eng.warm(); this.anime.shoot(); if (st) for (const id of Object.keys(CAST)) if (!avance(CAST[id].look)) { portrait(this.eng, CAST[id].look); await souffle(); } { const b = (R.duel !== undefined ? DUELS[R.duel]?.boss : '') || bossOf(R, this.def.boss); if (FOES[b]) portrait(this.eng, FOES[b].look); } for (let i = 0; i < 2; i++) { this.frame(0.016, 0.016); await new Promise(r => setTimeout(r, 10)); } this.playing = true; this.busy = false; if (st) { this.fadeTo = 0; this.state = 'play'; this.input.clear(); this.cam.x = this.hero.x; this.cam.z = this.hero.z; this.ui.levelCard(L); this.ui.hudOn(true); this.tale!.enter(); return; } this.state = 'cine'; this.fadeTo = 0; this.cine = { t: 0, dur: 3.6, kind: 'intro', x: this.hero.x, z: this.hero.z, end: () => { this.state = 'play'; this.input.clear(); if (!this.tuto) this.tips(); } }; this.ui.levelCard(L, !!learn); this.ui.hudOn(true);
  }
  /** Un Chapardeur rôde parfois, loin du départ. */
  private thief(): void { const L = this.run.level; if (!(L > 0 || this.run.loop) || !this.rng.chance(0.5)) return; const s = spot(this, false, true); if (s) this.spawn('voleur', s.x, s.z, { room: -1 }); }
  /** Fait entrer le familier dans l'étage, derrière le héros ou depuis le socle. */
  adopt(id: string, at?: { x: number; z: number }): void { const h = this.hero, p = at ?? this.grid.free(h.x - 1.4, h.z - 1, 0.4); this.pet?.dispose(); this.run.pet ??= { id, lvl: 1 }; this.pet = new Pet(this, id, p.x, p.z); }
  private populate(): void {
    const g = this, p = this.def.perRoom, L = this.run.level, r = this.rng; const put = (room: Room, n: number, sleepy: number) => { if (g.extra.oath('legion')) n = Math.round(n * 1.34 + 0.2); const om = omenOf(g.run.omen); if (om?.foes) n = Math.max(1, Math.floor(n * om.foes + r.next() * 0.6)); let shooters = 0; const nob = g.extra.oath('noblesse') ? 3 : 1; for (let i = 0; i < n; i++) { let id = r.weighted(g.def.foes); if (FOES[id].ranged && shooters++ >= 2) id = 'minion'; const cx = r.int(room.x + 1, room.x + room.w - 2), cy = r.int(room.y + 1, room.y + room.h - 2); if (g.d.tiles[cy * g.d.w + cx] !== T.FLOOR) continue; const elite = (L > 0 || nob > 1) && r.chance((0.07 + L * 0.03) * nob) && id !== 'ghost' ? r.pick(AFFIXES) : null; g.spawn(id, mid(cx), mid(cy), { room: room.id, affix: elite, sleep: r.chance(sleepy) && /minion|warrior/.test(id) }); } };
    for (const o of this.d.rooms) { if (o.kind === 'combat' || o.kind === 'cell') put(o, r.int(p[0], p[1]), 0.35); else if (o.kind === 'treasure') put(o, r.int(1, 2), 0.2); else if (o.kind === 'bomber') put(o, r.int(1, 2) + (L > 1 ? 1 : 0), 0); else if (o.kind === 'trap') put(o, r.int(1, 2), 0); else if (o.kind === 'exit') put(o, 1 + (L > 0 ? 1 : 0), 0); }
  }
  omens() { return omensFor(this.run.seed, this.run.level); }
  /** Effets du présage choisi, à l'arrivée dans l'étage. */
  private omen(): void {
    const om = omenOf(this.run.omen); if (!om) return; const h = this.hero; if (om.sight) this.world.sight(om.sight);
    if (om.start === 'rare') { const q = this.grid.free(h.x + 1.9, h.z - 1.6, 0.7); this.things.make('chest', q.x, q.z, this.yaw, -1, 'rare'); }
    if (om.start === 'potions') { for (let i = 0; i < 3; i++) this.run.pots[i % 2] = Math.min(5, this.run.pots[i % 2] + 1); }
    this.combat.after(1.2, () => this.gain(om.icon, om.name, `${om.good} ${om.bad}`, '#' + om.color.toString(16).padStart(6, '0'), 'Présage'));
  }
  /** Coup de grâce : un ennemi sonné et presque mort tombe d'un seul coup. */
  execute(f: Foe): void {
    const h = this.hero; this.pop(f.x, f.h + 0.5, f.z, 'COUP DE GRÂCE', 'counter'); this.stop(0.1); this.slow(0.5, 0.25); this.close(0.55); this.anime.shock(); this.anime.rush(0.9); this.shake(0.35); this.sound('crit', 1, 0.7); this.sound('perfect', 0.5, 0.8); gainFury(this, 6); h.heal(this.sheet.maxHp * 0.04, true); this.extra.count('graces');
    this.fx.ring(f.x, f.z, 2.2, 0xffe0a0, 0.45); this.fx.burst(f.x, f.h * 0.6, f.z, { n: 30, color: 0xfff0c0, color2: 0xff5020, speed: 9, up: 3, life: 0.55, size: 0.13 });
  }
  private tips(): void { const R = this.run; if (TOUCH) { if (R.level === 0 && R.stats.time < 5) { this.hint('bouger', 'Pouce gauche : bouger. À droite : attaquer, esquiver, parer. Le héros vise seul l’ennemi le plus proche.'); this.hint('esquive', 'Esquiver au dernier moment ralentit le temps et garantit un coup critique.'); this.hint('parade', 'Bouclier juste avant l’impact : parade. L’ennemi est sonné, ton prochain coup fait très mal.'); this.hint('bombe', 'La bombe ouvre les murs fissurés. Un coup d’épée la fait glisser.'); } return; } if (R.level === 0 && R.stats.time < 5) { const P = this.input.usingPad; this.hint('bouger', P ? 'Stick gauche : bouger. Stick droit : viser.' : 'ZQSD pour bouger, la souris pour viser, clic gauche pour attaquer.'); this.hint('esquive', 'Espace : esquive. Esquiver au dernier moment ralentit le temps et garantit un coup critique.'); this.hint('parade', 'Clic droit juste avant l’impact : parade. L’ennemi est sonné, ton prochain coup fait très mal.'); this.hint('bombe', 'B : poser une bombe. Elle ouvre les murs fissurés. Un coup d’épée la fait glisser.'); } }

  leave(): void { if (this.state !== 'play') return; if (this.tale) { this.tale.leave(); return; } if (this.tuto) { this.state = 'end'; this.sound('portal'); this.fx.pillar(this.hero.x, this.hero.z, 1.3, 6, 0x90a8ff, 1.2); this.fadeTo = 1; setTimeout(() => this.endTuto(), 1200); return; } const R = this.run; this.state = 'end'; this.sound('portal'); this.combat.hush(); this.fx.pillar(this.hero.x, this.hero.z, 1.3, 6, 0x90a8ff, 1.2); this.fadeTo = 1; if (R.duel !== undefined) { this.duelDone(); return; } const last = R.level === 4; payGrade(this); setTimeout(() => { if (last) this.win(); else { R.level++; delete R.omen; this.sheet = derive(R); R.hp = Math.min(this.sheet.maxHp, R.hp + this.sheet.maxHp * 0.35); R.mp = this.sheet.maxMp; saveRun(R); this.ui.hudOn(false); this.ui.summary(); } }, this.bot ? 60 : 1300); }
  private duelDone(): void { const R = this.run, n = R.duel! + 1; if (n === 3) this.extra.count('duel3'); setTimeout(() => { this.ui.hudOn(false); if (n >= DUELS.length) { this.extra.count('duel9'); this.record = duelScore(R, n); this.state = 'win'; this.sound('win'); this.ui.duelEnd(n); } else { this.boons = nextDuel(this); this.ui.boons(); } }, this.bot ? 60 : 1300); }
  private win(): void { const R = this.run; this.state = 'win'; this.extra.won(); addBest({ hero: R.hero, diff: R.diff, time: R.stats.time, kills: R.stats.kills, lvl: R.lvl, date: new Date().toISOString().slice(0, 10) }); this.dailyBest(true); clearRun(); this.sound('win'); this.ui.hudOn(false); this.ui.win(); }
  private dailyBest(won: boolean): void { const R = this.run; if (!R.daily) return; const m = meta(), o = m.daily, n = { date: R.daily, hero: R.hero, level: R.level, time: R.stats.time, kills: R.stats.kills, won }; if (!o || o.date !== n.date || (won ? !o.won || n.time < o.time : !o.won && (n.level > o.level || n.level === o.level && n.kills > o.kills))) { m.daily = n; saveMeta(); } }
  heroDied(): void { const R0 = this.run; this.dailyBest(false); this.state = 'dead'; this.run.stats.deaths++; if (R0.arena || R0.story) { /* rien à noter */ } else if (R0.duel !== undefined) this.record = duelScore(R0, R0.duel); else if (!this.tuto) this.fell(); this.slow(2, 0.25); this.combat.hush(); setTimeout(() => { if (this.state !== 'dead') return; if (this.tale) this.tale.died(); else if (this.arena) this.arena.end(); else if (R0.duel !== undefined) this.ui.duelEnd(R0.duel); else this.ui.dead(); }, this.bot ? 60 : 2300); }
  /** Recommencer l'étage : l'expérience reste, la moitié de l'or est perdue, les objets trouvés dans l'étage aussi. */
  retry(): void { const s = loadRun(); if (!s) { void this.title(); return; } this.run = s; void this.level(); }
  /** La chute est écrite tout de suite dans la sauvegarde : quitter vers le titre ne l'efface pas. */
  private fell(): void { const o = this.run, s = loadRun(); if (!s) return; s.quiz = o.quiz; s.xp = o.xp; s.lvl = o.lvl; s.pts = o.pts; s.skills = o.skills; s.passives = { ...o.passives, sac: s.passives.sac ?? 0 }; s.gold = Math.floor(o.gold / 2); leaveEcho(this, o.gold - s.gold); s.stats = o.stats; s.pots = [Math.max(2, s.pots[0]), Math.max(1, s.pots[1])]; const c = derive(s); s.hp = c.maxHp; s.mp = c.maxMp; saveRun(s); }

  pause(): void { if (this.state !== 'play') return; this.state = 'pause'; this.tale?.keep(); this.ui.pause(); }
  /** Entre dans le mode photo ou en sort, depuis la pause. */
  snap(on: boolean): void { if (on) { if (this.state !== 'pause' || this.photo) return; this.photo = new Photo(this); this.ui.photo(); } else { this.photo?.close(); this.photo = null; this.ui.pause(); this.input.clear(); } }
  unpause(): void { if (this.state === 'pause' || this.state === 'panel') { this.state = 'play'; this.input.clear(); this.ui.closePanel(); } }
  panel(kind: string, t?: Thing): void { if (this.state !== 'play') return; this.state = 'panel'; this.ui.panel(kind, t); }

  // --- Services pour les autres modules ---------------------------------------
  get style(): Style { return baseOf(this.run.weapons[this.run.cur]!).style; }
  rnd(): number { return 0.92 + Math.random() * 0.16; }
  dmg(m: number): number { const s = this.sheet, h = this.hero; return weaponDmg(this.run.weapons[this.run.cur]!) * (1 + s.dmg + (h.buff.t > 0 ? h.buff.dmg : 0)) * m * this.rnd(); }
  refresh(): void { this.sheet = derive(this.run); this.run.hp = Math.min(this.run.hp, this.sheet.maxHp); this.run.mp = Math.min(this.run.mp, this.sheet.maxMp); }
  sound(n: string, k = 1, p = 1, x?: number, z?: number): void { if (x !== undefined && this.hero) { const d = Math.hypot(x - this.hero.x, z! - this.hero.z); k *= Math.max(0, 1 - d / 22); if (k < 0.03) return; } this.snd.play(n, k, p); }
  shake(k: number): void { this.eng.shake = Math.min(1, Math.max(this.eng.shake, k)); }
  shakeAt(x: number, z: number, k: number): void { const d = Math.hypot(x - this.hero.x, z - this.hero.z); this.shake(k * Math.max(0, 1 - d / 18)); }
  /** Rapproche la caméra un instant, pour les moments forts. */
  close(t: number): void { this.closeT = Math.max(this.closeT, t); }
  slow(t: number, k: number): void { this.slowT = Math.max(this.slowT, t); this.slowK = k; }
  stop(t: number): void { this.stopT = Math.max(this.stopT, t); }
  /** Les corps se repoussent : personne ne s'empile. L'esquive et les bonds passent au travers. */
  private bodies(dt: number): void {
    const h = this.hero, L = this.foes.filter(f => !f.gone && f.st !== 'dead' && !f.def.phase && f.y < 0.4), k = Math.min(1, dt * 16);
    const part = (dx: number, dz: number, min: number): [number, number] | null => { const l = Math.hypot(dx, dz); if (l >= min) return null; if (l < 1e-3) { const a = this.time * 7; return [Math.sin(a) * min * k, Math.cos(a) * min * k]; } const o = ((min - l) / l) * k; return [dx * o, dz * o]; };
    const heavy = (f: Foe) => f.boss || f.def.poise >= 100 || f.st === 'sleep' ? 1 : 0.55;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (Math.hypot(a.x - h.x, a.z - h.z) > 26) continue;
      for (let j = i + 1; j < L.length; j++) { const b = L[j], p = part(a.x - b.x, a.z - b.z, (a.r + b.r) * 0.85); if (!p) continue; const wa = heavy(b) / (heavy(a) + heavy(b)), wb = 1 - wa; if (!(a.boss && !b.boss)) this.grid.move(a, a.r * 0.8, p[0] * wa, p[1] * wa); if (!(b.boss && !a.boss)) this.grid.move(b, b.r * 0.8, -p[0] * wb, -p[1] * wb); }
      if (h.dead || h.st === 'dodge' || h.st === 'dash' || h.st === 'leap') continue;
      const p = part(h.x - a.x, h.z - a.z, a.r * 0.85 + 0.42); if (!p) continue; const w = heavy(a); this.grid.move(h, 0.4, p[0] * w, p[1] * w); if (w < 1) this.grid.move(a, a.r * 0.8, -p[0] * (1 - w), -p[1] * (1 - w));
    }
  }
  noise(x: number, z: number, r: number): void { for (const f of this.foes) if (!f.gone) f.hear(x, z, r); }
  dirtyField(): void { this.fieldT = 0; }
  foundSecret(cell: number): void { const cx = cell % this.d.w, cy = Math.floor(cell / this.d.w); for (const r of this.d.rooms) if (r.kind === 'secret' && !this.cleared.has(r.id) && cx >= r.x - 2 && cx <= r.x + r.w + 1 && cy >= r.y - 2 && cy <= r.y + r.h + 1) { this.cleared.add(r.id); this.run.stats.secrets++; this.extra.count('secrets'); this.extra.gainSouls(3, this.hero.x, this.hero.z); this.extra.wick(); this.sound('shrine', 0.9, 1.3); this.pop(this.hero.x, 2.6, this.hero.z, 'PASSAGE SECRET', 'counter'); this.xp(25 * powerOf(this.run)); } }
  private text(x: number, y: number, z: number, s: string, cls: string, max: number): void { if (this.texts.length > 46) this.texts.shift(); this.texts.push({ x, y, z, s, cls, t: 0, max, dx: (Math.random() - 0.5) * 0.9 }); }
  pop(x: number, y: number, z: number, s: string, cls: string): void { this.text(x, y, z, s, cls, 1.15); }
  number(x: number, y: number, z: number, n: number, cls: string): void { if (!this.opt.numbers && cls !== 'heal' && cls !== 'hero') return; n = Math.round(n); if (n > 0) this.text(x + (Math.random() - 0.5) * 0.5, y, z, (cls === 'heal' ? '+' : '') + n, cls, 0.85); }
  hint(id: string, s: string): void { if (this.tuto || this.arena || this.hints.has(id)) return; this.hints.add(id); try { localStorage.setItem('bomber-crypte-aides', JSON.stringify([...this.hints])); } catch { /* rien */ } this.ui.hint(s); }
  gain(icon: string, name: string, text: string, color: string, kind: string): void { this.ui.gain(icon, name, text, color, kind); }
  bombMesh(): THREE.Object3D { return new BombMesh(0.3).root; }
  spawn(id: string, x: number, z: number, o: ConstructorParameters<typeof Foe>[4] = {}): Foe { const p = this.grid.free(x, z, 0.5), f = new Foe(this, id, p.x, p.z, o); this.foes.push(f); return f; }
  alertRoom(f: Foe): void { let n = 0; for (const o of this.foes) if (o !== f && !o.gone && (o.room === f.room && f.room >= 0 || Math.hypot(o.x - f.x, o.z - f.z) < 7) && Math.hypot(o.x - f.x, o.z - f.z) < 14) o.wake(0.15 + 0.18 * n++); if (this.time > this.lastAlert + 2.5) { this.lastAlert = this.time; this.sound('alert', 0.5, 1, f.x, f.z); } } private lastAlert = -9;
  /** Jeton d'attaque : peu d'ennemis frappent en même temps, les autres tournent autour du héros. */
  token(f: Foe, melee: boolean): boolean { if (this.hero.dead || this.state !== 'play') return false; const n = DIFFS[this.run.diff].tokens; let k = 0; for (const o of this.foes) if (!o.gone && o !== f && o.token && !!o.def.ranged === !melee) k++; if (k >= (melee ? n : Math.max(1, n - (this.run.level < 1 ? 1 : 0)))) return false; if (this.time - this.lastAtk < (this.run.diff === 2 ? 0.12 : 0.32)) return false; this.lastAtk = this.time; return true; }
  crowded(f: Foe): boolean { const h = this.hero, d = Math.hypot(f.x - h.x, f.z - h.z); let n = 0; for (const o of this.foes) if (o !== f && !o.gone && !o.def.ranged && o.st !== 'sleep' && Math.hypot(o.x - h.x, o.z - h.z) < Math.min(d, 3.6)) n++; return n > DIFFS[this.run.diff].tokens; }
  escape(cell: number): { x: number; z: number } | null { const w = this.d.w, D = this.combat.danger, seen = new Set([cell]), q = [cell]; for (let i = 0; i < q.length && i < 90; i++) { const c = q[i]; if (!D.has(c)) return { x: mid(c % w), z: mid(Math.floor(c / w)) }; for (const n of [c + 1, c - 1, c + w, c - w]) if (!seen.has(n) && this.d.tiles[n] === T.FLOOR && !this.grid.gates.has(n)) { seen.add(n); q.push(n); } } return null; }
  chain(f: Foe, n: number, dmg: number, r: number): void { const hit = new Set([f]); let a = f; this.pools.react(f.x, f.z, 0.3, 'shock'); const go = (k: number) => { if (k <= 0) return; let b: Foe | null = null, m = r; for (const o of this.foes) if (!o.gone && !hit.has(o)) { const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < m) { m = d; b = o; } } if (!b) return; hit.add(b); this.pools.react(b.x, b.z, 0.3, 'shock'); this.fx.lightning(new THREE.Vector3(a.x, 1.1, a.z), new THREE.Vector3(b.x, 1.1, b.z), 0xa0c0ff, 0.24); b.hurt(dmg, { src: 'skill', stun: b.boss ? 0 : 0.35, quiet: true }); if (duo(this, 'supra')) b.freeze(1); a = b; this.combat.after(0.07, () => go(k - 1)); }; go(n); }
  pick(a: number, r: number, half: number): Foe | null { const h = this.hero; let b: Foe | null = null, m = 1e9; for (const f of this.foes) { if (f.gone || f.st === 'dead') continue; const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz), e = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a))); if (d > r || e > half || !this.grid.clear(h.x, h.z, f.x, f.z)) continue; const s = d + e * 6; if (s < m) { m = s; b = f; } } return b; }
  xp(n: number): void { if (this.tuto) return; const R = this.run, up = gainXp(R, n * (1 + this.sheet.xp)); if (!up) return; const old = this.sheet; this.refresh(); R.hp = Math.min(this.sheet.maxHp, R.hp + this.sheet.maxHp - old.maxHp + this.sheet.maxHp * 0.3); R.mp = this.sheet.maxMp; const h = this.hero; this.sound('level'); this.fx.pillar(h.x, h.z, 1.1, 6, 0xffd070, 1.3); this.fx.ring(h.x, h.z, 3, 0xffd070, 0.8); const s = SKILLS[R.hero].find(q => q.lvl > R.lvl - up && q.lvl <= R.lvl && q.lvl > 1); this.ui.levelUp(R.lvl, s ? `Nouvelle compétence : ${s.name} (${s.key.slice(3)})` : 'Un point de talent à dépenser (T)'); }
  revive(): boolean { const R = this.run; if (!this.sheet.revive) return false; const i = R.relics.findIndex(id => RELICS.find(r => r.id === id)?.mods.revive); const n = R.level + 5 * (R.loop ?? 0); if (i < 0 || R.risen === n) return !!this.tale?.soup(); R.risen = n; this.gain('🐦‍🔥', 'Plume de phénix', 'Elle se rallumera à l’étage suivant.', '#ffb040', 'Renaissance'); return true; }

  killed(f: Foe): void {
    const R = this.run, d = f.def; if (d.id === 'voleur') { this.ui.banner('Butin récupéré'); this.sound('win', 0.6, 1.3); this.stop(0.12); this.fx.pillar(f.x, f.z, 1, 5, 0xffd060, 1.2); this.extra.count('thief'); for (let i = 0; i < 3; i++) this.combat.after(i * 0.12, () => this.things.gold(f.x, f.z, (16 + R.level * 9))); const id = this.rng.chance(0.4) ? this.things.relic(false) : null; if (id) this.combat.after(1.1, () => this.things.giveRelic(id)); else this.things.drop('hpot', f.x, f.z); } R.stats.kills++; gainFury(this, f.affix ? 6 : 2.5); this.streak = this.streakT > 0 ? this.streak + 1 : 1; this.streakT = 3.2; R.stats.bestCombo = Math.max(R.stats.bestCombo, this.streak); const k = f.affix ? 2 : 1, bonus = 1 + Math.min(0.5, (this.streak - 1) * 0.05); if (this.streak >= 3) this.ui.streak(this.streak);
    if (!f.summoned || f.boss) { this.xp(d.xp * k * bonus * (1 + this.run.level * 0.22)); this.things.gold(f.x, f.z, (d.gold[0] + Math.random() * (d.gold[1] - d.gold[0])) * k); this.things.loot(f.x, f.z, f.affix ? 1 : 0.34); if (f.affix && this.rng.chance(0.4)) this.things.drop(this.rng.chance(0.65) ? 'hpot' : 'mpot', f.x, f.z); } else this.xp(d.xp * 0.25);
    this.extra.killed(f); this.duos.kill(); this.legend.kill(f); this.tale?.killed(f); if (this.sheet.killHeal) this.hero.heal(this.sheet.killHeal, true); if (f.def.id === 'mimic' && this.run.story?.zone !== 'ventre') this.things.make('chest', f.x, f.z, 0.7, f.room, 'rare');
    const F = this.fight; if (!F) return; if (f === F.boss) { if (omenOf(this.run.omen)?.boss) { const id = this.things.relic(true); if (id) this.combat.after(2.2, () => this.things.giveRelic(id)); } this.bossDown(f); return; } if (!F.boss && f.wave && --F.left <= 0) { F.waves--; if (F.waves > 0) { this.ui.banner(F.waves === 1 ? 'Dernière vague' : 'Nouvelle vague'); this.combat.after(1, () => this.wave()); } else { this.unlock(); this.cleared.add(F.room.id); this.sound('win', 0.6); if (F.trial) { this.extra.trialDone(F.room); return; } this.ui.banner('Arène vaincue'); this.extra.gainSouls(4, f.x, f.z); this.things.make('chest', mid(F.room.x + F.room.w / 2 - 0.5), mid(F.room.y + F.room.h / 2 - 0.5), this.yaw, F.room.id, 'rare'); this.total.chests++; } }
  }
  private bossDown(f: Foe): void {
    const R = this.run; this.pet?.grow(); if (!this.extra.bossHits) { this.extra.count('flawless'); this.extra.gainSouls(6, f.x, f.z); this.combat.after(3.2, () => this.ui.banner('Sans une égratignure')); } this.combat.hush(); this.slow(2.6, 0.22); this.shake(1); this.sound('boom', 1, 0.6); this.boss = null; this.anime.finish(f); this.fx.pillar(f.x, f.z, 2.5, 10, 0xffe0a0, 2); for (const o of [...this.foes]) if (o !== f && !o.gone && o.summoned) o.hurt(1e6, { quiet: true, src: 'skill' }); this.tale?.bossDown(f); const room = this.fight!.room; this.cleared.add(room.id); this.unlock(); this.ui.boss(null); this.ui.banner(`${f.name} ${beaten(f.def.id)}`, true); const x = f.x, z = f.z; if (f.def.id === 'zero') { R.zero = true; this.extra.count('zero'); this.extra.gainSouls(40, x, z); }
    this.combat.after(1.2, () => { if (R.story && isStage(R.story.zone)) return; if (R.level === 4 && !R.story && R.duel === undefined && !R.daily && f.def.id !== 'zero') { const w = R.wick ?? 0; if (w >= WICKS) { const near = (v: number, o: number, n: number) => Math.min(Math.max(v, o * 2 + 5), (o + n) * 2 - 5), p = this.grid.free(near(x - 2.4, room.x, room.w), near(z + 1.2, room.y, room.h), 0.9); this.things.make('wick', p.x, p.z, this.yaw, room.id, ''); this.combat.after(1.6, () => this.ui.banner('La mèche s’allume toute seule')); } else this.combat.after(2.6, () => this.pop(x, 2.8, z, `Une mèche éteinte dépasse du trône (${w}/${WICKS})`, 'info')); } if (!R.story && R.level === 4 || R.duel !== undefined) { this.key = true; this.sound('portal'); this.ui.objective(R.level === 4 ? 'Le trône est vide. Franchis la lumière.' : 'Franchis la lumière pour affronter le suivant'); } else this.things.drop('key', x, z); if (R.duel === undefined) { const p = this.grid.roomy(x + 1.8, z - 1.8); this.things.make('chest', p.x, p.z, this.yaw, -1, 'epic'); this.total.chests++; this.fx.pillar(p.x, p.z, 1, 6, 0xc080ff, 1.2); } for (let i = 0; i < 3; i++) { this.things.drop('heart', x, z); this.things.drop('manaorb', x, z); } });
  }
  gotKey(): void { if (this.key) return; this.key = true; this.sound('key'); this.gain('🗝️', 'Clé du gardien', 'Le portail de sortie s’est ouvert.', '#ffd27a', 'Objet'); this.ui.objective('Rejoins le portail de sortie'); }
  bossPhase(f: Foe): void { this.anime.phase(f); this.sound('roar', 1, 0.9 - f.phase * 0.08); this.shake(0.8); this.slow(0.7, 0.4); this.fx.ring(f.x, f.z, 6, 0xff5030, 0.7); this.ui.banner(f.phase === 2 ? 'Il ne retient plus ses coups' : 'Il change de rythme'); this.combat.hush(); this.bossCalm = 1.1; const a = Math.atan2(this.hero.x - f.x, this.hero.z - f.z); this.things.drop('heart', f.x + Math.sin(a) * 2, f.z + Math.cos(a) * 2); this.things.drop('manaorb', f.x + Math.sin(a) * 2, f.z + Math.cos(a) * 2); }

  // --- Salles verrouillées -----------------------------------------------------
  private lock(r: Room): THREE.Mesh[] { const col = r.kind === 'trial' ? 0xffc040 : r.kind === 'arena' ? 0xff6040 : 0xa070ff; return r.doors.map(c => { this.grid.gates.add(c); return this.gateAt(c, r, col); }); }
  gateAt(c: number, r: Room, col: number): THREE.Mesh { const cx = c % this.d.w, cy = Math.floor(c / this.d.w), m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3), gate(col)); m.position.set(mid(cx), 1.5, mid(cy)); m.rotation.y = cx < r.x || cx >= r.x + r.w ? Math.PI / 2 : 0; m.renderOrder = 6; this.eng.scene.add(m); return m; }
  private unlock(): void { if (!this.fight) return; for (const m of this.fight.meshes) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.grid.gates.clear(); this.fight = null; this.fieldT = 0; }
  private rooms(): void {
    if (this.fight || this.state !== 'play') return; const h = this.hero, cx = h.x / 2, cy = h.z / 2, r = this.d.rooms.find(o => (o.kind === 'arena' || o.kind === 'guardian') && !this.cleared.has(o.id) && cx > o.x + 0.7 && cx < o.x + o.w - 0.7 && cy > o.y + 0.7 && cy < o.y + o.h - 0.7); if (!r) return; for (const c of r.doors) if (Math.hypot(c % this.d.w + 0.5 - cx, Math.floor(c / this.d.w) + 0.5 - cy) < 1.5) return;
    this.fight = { room: r, waves: r.kind === 'arena' ? 2 + (this.run.level > 1 ? 1 : 0) : 1, left: 0, boss: null, meshes: this.lock(r) }; this.sound('summon'); this.shake(0.4); if (r.kind === 'arena') { this.ui.banner('Arène scellée'); this.combat.after(0.7, () => this.wave()); } else this.enterBoss(r);
  }
  startTrial(r: Room): void { this.fight = { room: r, waves: 3, left: 0, boss: null, meshes: this.lock(r), trial: true }; this.combat.after(0.8, () => this.wave()); }
  private wave(): void { const F = this.fight; if (!F) return; const n = this.def.perRoom[1] - (this.run.diff === 0 ? 1 : 0); F.left = n; for (let i = 0; i < n; i++) this.combat.after(i * 0.22, () => { const r = F.room; let x = 0, z = 0; for (let k = 0; k < 12; k++) { x = mid(this.rng.int(r.x, r.x + r.w - 1)); z = mid(this.rng.int(r.y, r.y + r.h - 1)); if (!this.grid.solid(x, z) && this.grid.tile(x, z) === T.FLOOR && Math.hypot(x - this.hero.x, z - this.hero.z) > 4.5) break; } const f = this.spawn(this.rng.weighted(this.def.foes), x, z, { room: r.id, alert: true, affix: i === 0 && F.waves === 1 && this.run.level > 0 ? this.rng.pick(AFFIXES) : null }); f.wave = true; this.fx.pillar(f.x, f.z, 0.8, 4, 0xff6040, 0.7); this.sound('summon', 0.5, 1.2, f.x, f.z); }); }
  /** Combat caché : la salle du trône se referme et Zéro prend la place du Roi. */
  wake(id: number): void { const r = this.d.rooms.find(o => o.id === id); if (!r || this.fight) return; this.key = false; for (const t of this.things.list) if (t.kind === 'portal') { t.open = 0; if (t.light) this.eng.removeLight(t.light); t.light = undefined; } this.ui.objective('Éteins la première mèche'); this.fight = { room: r, waves: 1, left: 0, boss: null, meshes: this.lock(r) }; this.sound('boom', 1, 0.5); this.shake(1); const old = this.extra.force; this.extra.force = 'zero'; this.enterBoss(r); this.extra.force = old; }
  private enterBoss(r: Room): void {
    const x = (r.x + r.w / 2) * 2, z = (r.y + r.h / 2) * 2, f = this.spawn(this.extra.force || (this.run.duel !== undefined ? DUELS[this.run.duel].boss : '') || bossOf(this.run, this.def.boss), x, z, { room: r.id, alert: true }); if (this.run.duel !== undefined) { f.max *= DUELS[this.run.duel].hp; f.hp = f.max; f.dmgK *= 1 + 0.05 * this.run.duel; f.max = f.hp = Math.round(f.max); } if (f.def.twin) { const t = this.spawn(f.def.twin, x + 2.6, z + 1.2, { room: r.id, alert: true, summoned: true }); t.hp = t.max = f.max; t.twin = f; f.twin = t; f.lead = true; t.rot = Math.atan2(this.hero.x - t.x, this.hero.z - t.z); this.fx.pillar(t.x, t.z, 1.4, 7, 0x80c8ff, 1.4); } f.rot = Math.atan2(this.hero.x - f.x, this.hero.z - f.z); this.fight!.boss = f; this.boss = f; this.extra.bossHits = 0; this.bossCalm = 5; this.state = 'cine'; this.fx.pillar(f.x, f.z, 1.8, 8, 0xa070ff, 1.4); this.sound('roar', 1, 0.75); const q = f.def.quote; this.ui.bossCard(f.name, f.def.title ?? '', q ? q[Math.floor(Math.random() * q.length)] : ''); for (const o of this.foes) if (!o.gone && !o.boss && o.room !== r.id) o.cancel();
    this.cine = { t: 0, dur: 3.8, kind: 'boss', x: f.x, z: f.z, end: () => { if (this.tale?.before(f)) return; this.bossReady(f); } };
  }

  // --- Boucle ------------------------------------------------------------------
  frame(dt: number, real: number): void {
    this.real = real; const E = this.eng; E.fade += Math.max(-real * 1.6, Math.min(real * 1.6, this.fadeTo - E.fade)); this.input.poll();
    if (this.state === 'title' || this.state === 'load' && this.show.length) { this.ui.nav(real); this.titleFrame(real); return; } if (!this.world || !this.hero) return; const run = this.state === 'play' || this.state === 'cine' || this.state === 'dead' || this.state === 'end'; this.keys();
    if (run) {
      if (this.stopT > 0) { this.stopT -= real; dt *= 0.04; } if (this.slowT > 0) { this.slowT -= real; dt *= this.slowK; } E.slow += ((this.slowT > 0 ? 1 : 0) - E.slow) * Math.min(1, real * 9); E.hurt = Math.max(0, E.hurt - real * 2.4); this.time += dt; U.uTime.value += dt; if (this.state === 'play') { this.run.stats.time += real; this.levelT += real; this.bossCalm -= dt; } this.streakT -= dt;
      this.aimUpdate(); if (this.bot) this.bot.think(dt); this.anime.pre(real); this.hero.update(dt); const h = this.hero; if (this.state === 'play' && this.input.hit('use')) this.things.use(); const c = this.grid.tile(h.x, h.z); if (c === T.FLOOR && h.st === 'free' && !this.grid.gates.has(this.grid.idx(h.x, h.z))) { this.safe.x = h.x; this.safe.z = h.z; }
      this.fieldT -= dt; if (this.fieldT <= 0) { this.fieldT = 0.22; this.field = this.grid.field(h.x, h.z, this.d.open ? 60 : undefined); } for (const f of [...this.foes]) f.update(dt); this.bodies(dt); for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].removable) { this.foes[i].dispose(); this.foes.splice(i, 1); }
      this.combat.update(dt); this.things.update(dt); this.extra.update(dt); this.prize.tick(); this.pouch.update(dt); this.legend.update(dt); this.pet?.update(dt); this.traps.update(dt); this.webs.update(dt); this.pools.update(dt); this.duos.update(dt); this.tale?.update(dt, real); this.tuto?.update(dt); this.arena?.update(dt); this.rooms(); this.anime.update(dt, real); this.fx.update(dt); this.world.reveal(h.x, h.z, dt); for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += real; if (t.t > t.max) this.texts.splice(i, 1); }
      let n = 0; for (const f of this.foes) if (!f.gone && f.st !== 'sleep' && f.st !== 'idle' && f.st !== 'patrol' && Math.hypot(f.x - h.x, f.z - h.z) < 15) n++; const H = this.boss ? 1 : this.fight ? 0.9 : Math.min(0.85, n ? 0.35 + n * 0.1 : 0); this.heat += (H - this.heat) * Math.min(1, real * (H > this.heat ? 2 : 0.5)); this.snd.setHeat(this.heat, !!this.boss);
    }
    const film = this.state === 'scene';
    if (film && this.tale) { this.time += dt; U.uTime.value += dt; this.tale.update(dt, real); this.combat.update(dt); this.things.update(dt); this.anime.update(dt, real); this.fx.update(dt); this.world.reveal(this.cam.x, this.cam.z, dt); this.pet?.update(dt); this.snd.setHeat(0, false); this.heat = 0; for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t += real; if (t.t > t.max) this.texts.splice(i, 1); } }
    this.camera(real); this.ui.frame(real); E.updateLights(new THREE.Vector3(film ? this.cam.x : this.hero.x, 0, film ? this.cam.z : this.hero.z), run || film ? dt : 0); E.render(run || film ? dt : 0, real);
  }
  private keys(): void {
    const I = this.input, s = this.state; if (this.photo) { if (I.hit('pause', 700)) this.snap(false); return; } if (s === 'panel' && this.arena?.over) return; if (s === 'pause' || s === 'panel') { if (I.hit('pause', 700) || (s === 'panel' && (I.hit('skills') || I.hit('inv') || I.hit('map') || I.hit('use')))) this.unpause(); return; } if (s === 'cine' && this.cine && this.cine.t > 0.6 && (I.hit('attack') || I.hit('dodge') || I.hit('use'))) { this.cine.t = Math.max(this.cine.t, this.cine.dur - 0.5); this.ui.skip(); return; } if (s !== 'play') return;
    if (I.hit('pause', 700)) this.pause(); else if (I.hit('spark')) this.tale?.spark.cast(); else if (I.hit('tool')) this.pouch.use(); else if (I.hit('ride')) { if (this.ride) this.ride.siffle(); } else if (I.hit('skills')) this.panel('skills'); else if (I.hit('inv')) this.panel('inv'); else if (I.hit('map')) this.panel('map'); else if (I.hit('kind')) this.extra.cycle(); if (I.wheel) { this.zoom = Math.max(8, Math.min(18, this.zoom + I.wheel * 1.1)); I.wheel = 0; }
  }
  private aimUpdate(): void {
    const I = this.input, h = this.hero, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); if (I.bot) return; if (I.usingPad) { const p = I.aimPad ?? (Math.hypot(I.move.x, I.move.y) > 0.3 ? I.move : null); let a = h.rot; if (p) a = Math.atan2(p.x * cy - p.y * sy, -p.x * sy - p.y * cy); const f = this.pick(a, isMelee(this.style) ? 5 : 13, I.aimPad ? 0.3 : I.tactile ? Math.PI : 0.9); if (f) { this.aim.x = f.x; this.aim.z = f.z; } else { this.aim.x = h.x + Math.sin(a) * 7; this.aim.z = h.z + Math.cos(a) * 7; } return; }
    const c = this.eng.camera; V.set(I.mx, I.my, 0.5).unproject(c).sub(c.position); const t = (0.7 - c.position.y) / V.y; if (V.y < -0.01) { this.aim.x = c.position.x + V.x * t; this.aim.z = c.position.z + V.z * t; }
  }
  private camera(dt: number): void {
    if (this.photo) { this.photo.frame(dt); return; }
    if (this.state === 'scene' && this.tale) { const E = this.eng; this.tale.dir.camera(dt, s => { Object.assign(this.cam, s); this.place(s.x, s.z, s.p, s.d, s.y, s.h); }); const { x, z } = this.cam; E.letterbox += (1 - E.letterbox) * Math.min(1, dt * 5); U.uHero.value.set(x, 0, z); this.lit(x, z); E.sun.target.position.set(x, 0, z); E.heroLight.position.set(x + Math.sin(this.cam.y) * 2 + 0.4, 2.4, z + Math.cos(this.cam.y) * 2); return; }
    const h = this.hero, C = this.cam, E = this.eng, ck = Math.min(1, dt * 7); let tx = h.x, tz = h.z, d = this.zoom + (this.fight ? 1.2 : 0) + (this.boss ? 0.8 : 0), p = 0.5 + (this.zoom - 8) * 0.045, y = this.yaw, bars = 0, hh = 1; if (this.closeT > 0) { this.closeT -= dt; const q = Math.min(1, this.closeT * 2); d -= 4.5 * q; p -= 0.12 * q; bars = q; }
    if (this.state === 'play' && !this.input.usingPad) { const ax = this.aim.x - h.x, az = this.aim.z - h.z, l = Math.hypot(ax, az) || 1, k = Math.min(1.7, l * 0.13); tx += (ax / l) * k; tz += (az / l) * k; }
    const eye = this.arena?.eye; if (eye) { tx = eye.x + 2.6 + (h.x - eye.x) * 0.25; tz = eye.z + 0.6 + (h.z - eye.z) * 0.35; d = (TOUCH ? 34 : 30.5) + (this.zoom - 14.5); p = 1.13; }
    if (this.boss && this.state === 'play') { const b = this.boss, bx = b.x - h.x, bz = b.z - h.z, l = Math.hypot(bx, bz) || 1, k = Math.min(3, l * 0.28); tx += (bx / l) * k; tz += (bz / l) * k; } const q = this.cine;
    if (q) { q.t += dt; const k = q.t / q.dur; if (q.kind === 'intro') { bars = 1; const e = ease(Math.min(1, Math.max(0, (k - 0.35) / 0.65))); p = mix(0.26 + k * 0.05, p, e); d = mix(5.5, d, e); y = mix(this.yaw + 0.75 - k * 0.3, this.yaw, e); hh = mix(1.35, 1, e); C.x = tx; C.z = tz; C.p = p; C.d = d; C.y = y; C.h = hh; if (k > 0.86) bars = 0; } else { bars = 1; const e = k < 0.75 ? ease(Math.min(1, k * 4.5)) : 1 - ease(Math.min(1, (k - 0.75) * 4)); tx = mix(tx, q.x, e); tz = mix(tz, q.z, e); d = mix(d, 9.5 - k * 1.4, e); p = mix(p, 0.3, e); hh = mix(1, 1.7, e); y = this.yaw + e * (0.35 - k * 0.25); { const o = e * 1.7 * Math.min(1, innerWidth / innerHeight / 1.6); tx += Math.cos(y) * o; tz -= Math.sin(y) * o; } if (k > 0.9) bars = 0; } if (k >= 1) { this.cine = null; q.end?.(); } }
    else if (this.state === 'dead') { d = 7; p = 0.55; bars = 1; }
    C.x += (tx - C.x) * ck; C.z += (tz - C.z) * ck; C.p += (p - C.p) * ck; C.d += (d - C.d) * ck; C.y += (y - C.y) * ck; C.h += (hh - C.h) * ck; E.letterbox += (bars - E.letterbox) * Math.min(1, dt * 6); this.place(C.x, C.z, C.p, C.d, C.y, C.h);
    U.uHero.value.set(h.x, h.y, h.z); { const s = eye ?? h; this.lit(s.x, s.z); E.sun.target.position.set(s.x, 0, s.z); } E.heroLight.position.set(h.x + 0.6, 2.6 + h.y, h.z + 0.8);
  }
  /** D'où vient la lumière ; le pays la fait tourner avec l'heure. */
  sunDir: THREE.Vector3 | null = null;
  /** Le cheval du pays, quand il y en a un. */
  ride: Monture | null = null;
  private lit(x: number, z: number): void { const d = this.sunDir; if (d) this.eng.sun.position.set(x + d.x, d.y, z + d.z); else this.eng.sun.position.set(x - 9, 20, z + 7); }
  place(x: number, z: number, p: number, d: number, y: number, h: number): void { const c = this.eng.camera; c.position.set(x + Math.sin(y) * Math.cos(p) * d, h + Math.sin(p) * d, z + Math.cos(y) * Math.cos(p) * d); c.lookAt(x, h, z); }
  private titleFrame(dt: number): void {
    const E = this.eng, C = this.cam, m = this.show[this.pickHero], sel = this.ui.choosing && m; this.time += dt; U.uTime.value += dt; this.show.forEach(o => o.update(dt)); this.fx.update(dt); const tx = sel ? m.root.position.x : this.show[1]?.root.position.x ?? C.x, tz = sel ? m.root.position.z : this.show[1]?.root.position.z ?? C.z, k = Math.min(1, dt * 3.4), off = sel ? 1.15 : 0; C.x += (tx + Math.cos(0.7) * off - C.x) * k; C.z += (tz - Math.sin(0.7) * off - C.z) * k; C.d += ((sel ? 5.2 : 8.2) - C.d) * k; const y = 0.7 + Math.sin(this.time * 0.13) * 0.16, p = 0.13 + Math.sin(this.time * 0.1) * 0.03; this.place(C.x, C.z, p, C.d, y, sel ? 1.05 : 1.5);
    U.uHero.value.set(C.x, 0, C.z); E.sun.position.set(C.x - 9, 20, C.z + 7); E.sun.target.position.set(C.x, 0, C.z); E.heroLight.position.set(C.x + 1.6, 2.6, C.z + 1.8); this.snd.setHeat(0.12, false); E.updateLights(new THREE.Vector3(C.x, 0, C.z), dt); E.render(dt, dt);
  }
  loop(): void { let last = performance.now(); const tick = (t: number) => { requestAnimationFrame(tick); if (TOUCH && t - last < 10) return; if (this.state === 'load') { last = t; return; } /* l'écran de chargement couvre tout : dessiner derrière lui le ralentit */ const real = Math.min(0.1, Math.max(0.001, (t - last) / 1000)); last = t; const a = performance.now(); this.frame(Math.min(real, 0.05), real); this.frameMs = performance.now() - a; }; requestAnimationFrame(tick); }
  sees(x: number, z: number): boolean { return lineOfSight(this.d, cellOf(this.hero.x), cellOf(this.hero.z), cellOf(x), cellOf(z)); }
}
function gate(col: number): THREE.ShaderMaterial { const m = portalMat(col); return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, C: { value: new THREE.Color(col) } }, vertexShader: m.vertexShader.includes('varying vec2 u;') ? m.vertexShader : 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 C; uniform float uTime; void main(){ float s=pow(.5+.5*sin(u.x*26.+sin(u.y*7.-uTime*2.)*1.2),6.); float e=pow(abs(u.x-.5)*2.,5.)+pow(1.-u.y,4.); float f=.16+s*.55+e*.7; gl_FragColor=vec4(C*f*2.2*smoothstep(1.,.72,u.y),1.); }' }); }
