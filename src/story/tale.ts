/** Le récit en marche : où on en est, qui est là, ce qui se déclenche, et ce que le village propose. */
import * as THREE from 'three';
import { T as TILE, type Room } from '../core/dungeon.ts';
import type { HeroId } from '../data/items.ts';
import { Ally } from '../game/ally.ts';
import type { Foe } from '../game/foe.ts';
import type { Game } from '../game/game.ts';
import { mid } from '../game/phys.ts';
import { derive, newRun, type Diff } from '../game/run.ts';
import type { Thing } from '../game/things.ts';
import { TOUCH } from '../ui/touch.ts';
import { BONUS, Bonus, isBonus } from './bonus.ts';
import { CAST } from './cast.ts';
import { Director, type Beat, type Play } from './director.ts';
import { CONTRACT, PAGES, chat, idleOf, mapOf, places, questOf } from './folk.ts';
import { BAG, RANKS, REP, WORKS, ZONE_BAG, bare, rankOf, saveStory, tieIn, type Story } from './save.ts';
import { SPARK_KEY, STEPS, adieu, retour, type Step } from './script.ts';
import { Life } from './life.ts';
import { Pays } from './pays.ts';
import { Spark } from './spark.ts';
import { PLACE, SPOTS, ZONES, type Zone, type ZoneId } from './zones.ts';

export const SPARKS = [
  ['F', 'Une étincelle', 'Elle brûle à peine.'], ['E', 'La contagion', 'Un ennemi allumé allume ses voisins.'], ['C', 'La moisson', 'Chaque ennemi vaincu en feu te renforce pour toujours.'],
  ['B', 'Rallumer', 'Un ennemi vaincu en feu se relève et se bat pour toi.'], ['A', 'La mèche lente', 'Ce qui brûle bouge au ralenti.'], ['S', 'Mille mèches', 'Tout ce que tu vois prend feu.'],
];
/** Lieux d'une seule pièce : rien n'y est semé, tout y est joué. */
const STAGE: ZoneId[] = ['lumignon', 'pays', 'salle', 'bureau', 'arene', 'siege', 'bougie', 'premier', ...BONUS];
export const isStage = (z: ZoneId): boolean => STAGE.includes(z);
const DUELS = ['duo1', 'duo2', 'duo3', 'aurelien'];
/** Composition des vagues du siège et des défenses. */
const WAVES: string[][] = [['minion', 'minion', 'minion', 'archer'], ['loup', 'loup', 'loup', 'warrior'], ['ciergeux', 'ciergeux', 'minion', 'minion', 'assassin'], ['molosse', 'molosse', 'archer', 'archer', 'mage'], ['warrior', 'warrior', 'ciergeux', 'ciergeux', 'mage', 'golem']];
interface Berry { x: number; z: number; m: THREE.Mesh; t: number; }

export class Tale {
  g: Game; story: Story; dir: Director; spark: Spark; zone: Zone; step: Step; main: boolean; allies: Ally[] = []; last: Foe | null = null; kills = 0; done = false;
  private moved = false; private to: ZoneId | null = null; private later: (() => void)[] = []; private sky = 0; private duels: string[] = []; private wave = -1; private waves = 0; private horde = new Set<Foe>(); private berries: Berry[] = []; private mat: THREE.MeshBasicMaterial | null = null; private sparkle = 0; leaving = false; life: Life | null = null; private duelId = ''; private bonus: Bonus | null = null;
  constructor(g: Game) {
    this.g = g; this.story = g.run.story!; this.zone = ZONES[this.story.zone]; this.step = STEPS[this.story.step]; this.main = this.step.zone === this.story.zone && !this.story.flags.duel; this.dir = new Director(g); this.spark = new Spark(g);
    this.sky = this.story.flags.fin ? 1 : 0; const sky = g.world.sky; if (sky) sky.u.rev.value = this.sky;
  }
  /** Le pays ouvert, quand on y est. */
  pays: Pays | null = null;
  get village(): boolean { return this.zone.id === 'lumignon'; }
  get safe(): boolean { return !!this.zone.safe; }

  // --- Installation d'un lieu ------------------------------------------------------
  build(): void {
    const g = this.g, s = this.story, z = this.zone.id;
    if (this.village) { g.key = true; g.run.hp = g.sheet.maxHp; g.run.mp = g.sheet.maxMp; for (const id of Object.keys(CAST)) this.settle(id); this.trophies(); if (g.d.towns) this.life = new Life(g, s.ch); return; }
    if (z === 'salle' || z === 'bureau') return;
    if (z === 'pays') { g.key = true; this.pays = new Pays(this); this.life = new Life(g, s.ch); this.life.onSell = (p, name) => this.pays!.sell(p, name); }
    if (s.flags.mate && !s.flags.duel && z !== 'bougie' && z !== 'arene') this.join(['', 'garance', 'fulbert', 'yse', 'nox', 'osric', 'aurelien'][s.flags.mate], 1.6);
    if (z === 'siege') { for (const [id, at] of [['garance', -2], ['osric', 2.4], ['aurelien', 3.6], ['fulbert', -3.6]] as const) if (!this.allies.some(a => a.tag === id) && (id !== 'aurelien' || s.flags.aurelien)) this.join(id, at); }
    if (!isStage(z)) this.sow();
  }
  /** Un habitant à sa place, s'il est au village en ce moment. */
  settle(id: string): void {
    if (this.dir.folk.has(id)) return;
    if (!places(id, this.story)) return; const spot = SPOTS[id === 'melisse' ? 'ruche' : id]; if (!spot) return; const x = mid(spot[0]), z = mid(spot[1]) + (id === 'perle' || id === 'braise' ? 0 : 0.2), b = this.dir.enter(id, x, z, spot[2]); 
    this.g.things.add('npc', x, z, new THREE.Group(), 0, id, 0.42, `Parler à ${CAST[id].name.split(' ')[0]}`);
  }
  /** Les chantiers finis se voient sur la place : une lampe de plus par chantier. */
  private trophies(): void { const n = this.story.works.length; for (let i = 0; i < n; i++) { const a = -2.2 + i * 0.62, x = PLACE.x + Math.sin(a) * 6.4, z = PLACE.z + Math.cos(a) * 6.4; this.g.world.lantern(x, z); } }
  join(id: string, side: number): Ally { const g = this.g, h = g.hero, F = CAST[id], p = g.grid.free(h.x + side, h.z + 1.2, 0.5), kind: HeroId = F.look.char === 'Mage' || F.look.right === 'staff' ? 'mage' : F.look.right?.startsWith('crossbow') ? 'artificier' : 'chevalier', a = new Ally(g, kind, p.x, p.z, false, { ...F.look, right: F.look.right ?? (kind === 'chevalier' ? 'sword_1handed' : 'staff') }); a.tag = id; this.allies.push(a); return a; }
  /** Petites cueillettes lumineuses, propres à chaque lieu. */
  private sow(): void {
    const kind = ZONE_BAG[this.zone.id]; if (!kind) return; const g = this.g, c = this.story.contract, n = c?.kind === 'cueillette' && c.zone === this.zone.id ? c.n + 3 : 6; this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(BAG[kind].col).multiplyScalar(1.7), fog: false }); const geo = new THREE.OctahedronGeometry(0.2);
    const rooms = g.d.rooms.filter(r => r.kind !== 'guardian' && r.kind !== 'secret'); for (let i = 0; i < n; i++) { const r = rooms[(i * 3 + 1) % rooms.length]; for (let k = 0; k < 14; k++) { const x = mid(g.rng.int(r.x, r.x + r.w - 1)), z = mid(g.rng.int(r.y, r.y + r.h - 1)); if (g.grid.solid(x, z) || g.grid.tile(x, z) !== TILE.FLOOR) continue; const m = new THREE.Mesh(geo, this.mat); m.position.set(x, 0.55, z); g.eng.scene.add(m); this.berries.push({ x, z, m, t: i }); break; } }
  }

  // --- Déroulé ------------------------------------------------------------------
  /** Le lieu est prêt, l'image s'ouvre. */
  enter(): void {
    const g = this.g, s = this.story, st = this.step;
    if (s.flags.duel) { this.duelStart(); return; }
    if (this.main && st.enter && !s.seen.includes(st.id)) { this.dir.play(st.enter(this.dir, this), () => { this.after(st.id); if (!this.moved) this.start(); }); return; }
    if (this.zone.id === 'salle') { this.dir.play(retour(this.dir, this), () => this.go('lumignon', true)); return; }
    if (!this.safe) g.ui.levelCard(g.run.level); this.start();
  }
  private start(): void {
    const g = this.g, z = this.zone.id; this.goal(); if (this.story.due) g.combat.after(1.2, () => { if (this.dir.on) this.later.push(() => this.pay()); else this.pay(); });
    if (this.village) { const s = this.story; if (s.step >= 6 && !s.recipes && Object.values(s.bag).reduce((n, v) => n + v, 0) > 1) g.gain('🍲', 'Ça sent la soupe', 'Braise a sorti sa marmite. Apporte-lui ce que tu as ramassé dehors.', '#ff9a5a', 'relic'); return; }
    if (isBonus(z)) { this.bonus = new Bonus(this); return; }
    if (z === 'premier') { g.combat.after(0.6, () => g.startBoss('zero', g.d.rooms[0])); return; }
    if (this.main && z === 'arene') { this.duels = DUELS.slice(this.story.flags.manche ?? 0); if (this.duels.length) g.combat.after(0.6, () => this.nextDuel()); else { this.done = true; g.combat.after(0.6, () => this.finale()); } }
    else if (this.main && z === 'siege') this.assault(5); else if (z === 'siege') this.assault(this.story.contract?.n ?? 3);
    else if (this.main && z === 'bougie') g.combat.after(0.4, () => g.startBoss('cierge', g.d.rooms[0]));
    else if (z === 'arene') { this.duels = [g.rng.pick(DUELS)]; g.combat.after(0.8, () => this.nextDuel()); }
    if (s0(this.story, 'etincelle') && this.story.spark >= 0 && this.main && this.step.id === 'gelees') g.hint('etincelle', `Étincelle : ${SPARK_KEY}. Elle allume l’ennemi que tu vises.`);
  }
  private after(id: string): void { if (id && !this.story.seen.includes(id)) this.story.seen.push(id); for (const b of this.dir.folk.values()) if (this.village && b.own && b.home) { b.x = b.home.x; b.z = b.home.z; b.y = 0; b.goal = null; b.pose(null); b.look = b.home.rot; } for (const f of this.later.splice(0)) f(); if (this.moved) this.travel(); else saveStory(this.g.run); }
  /** Étape suivante. Appelé par les scènes : le voyage attend leur fin. */
  next(): void {
    if (this.moved) return; const s = this.story, a = STEPS[s.step]; if (!s.seen.includes(a.id)) s.seen.push(a.id); if (s.step < STEPS.length - 1) s.step++; const b = STEPS[s.step]; s.ch = b.ch; delete s.flags.manche; this.moved = true;
    this.to = a.direct || a.zone === 'salle' || a.zone === 'bureau' ? b.zone : 'lumignon'; if (a.id === 'bougie' && s.flags.fin === 1) this.to = 'salle'; if (this.village && this.to === 'lumignon') this.to = null; else s.zone = this.to ?? s.zone; saveStory(this.g.run);
  }
  private travel(): void { this.moved = false; if (this.to) { const z = this.to; this.to = null; this.go(z, true); return; } this.step = STEPS[this.story.step]; this.main = this.step.zone === this.story.zone; this.goal(); for (const id of Object.keys(CAST)) if (!this.dir.folk.has(id)) this.settle(id); this.g.ui.banner(this.step.goal, true); }
  /** Contrat rempli : payé dès qu'on quitte le lieu, par le portail, la pause ou après une chute. */
  private payContract(): void { const s = this.story, c = s.contract; if (!c || c.zone !== this.zone.id || c.k < c.n || this.main) return; delete s.contract; s.contracts = undefined; s.done++; this.earn(c.gold, c.rep, c.title); }
  go(z: ZoneId, now = false): void { const s = this.story, R = this.g.run; if (this.leaving) return; this.leaving = true; if (z !== 'arene') delete s.flags.duel; this.payContract(); if (z === 'lumignon') { delete s.flags.pays; delete s.flags.px; delete s.flags.pz; } if (z === 'lumignon' && !this.village && s.meal) { delete s.meal; tieIn(R); } s.zone = z; R.level = ZONES[z].level; s.trips++; delete R.omen; saveStory(R); this.g.voyage(now ? 0.1 : 0.9); }
  goal(): void {
    const g = this.g, s = this.story, c = s.contract, st = this.step; let t = '';
    if (this.village) t = st.zone === 'lumignon' ? st.goal : `Pars pour ${ZONES[st.zone].name}, par le portail au sud`;
    else if (this.pays) t = this.pays.goal(); else if (this.bonus) t = this.bonus.text; else if (z0(this) === 'premier') t = this.done ? 'Il s’est assis à côté de toi' : 'Affronte le premier Zéro'; else if (this.leaving || this.done && !this.main) t = 'Reprends le portail';
    else if (this.wave >= 0) t = `Vague ${Math.min(this.wave + 1, this.waves)} sur ${this.waves}`;
    else if (this.main) t = st.hunt ? `${st.goal} (${Math.min(this.kills, st.hunt)}/${st.hunt})` : st.goal;
    else if (c && c.zone === this.zone.id) t = `${c.title} (${Math.min(c.k, c.n)}/${c.n})`; else if (this.zone.id === 'arene') t = 'Gagne le duel'; else t = 'Zone libre : le portail est ouvert';
    g.ui.objective(t);
  }
  get free(): boolean { const c = this.story.contract; return !this.main && !this.village && !this.pays && !isBonus(this.zone.id) && this.zone.id !== 'premier' && this.zone.id !== 'arene' && this.zone.id !== 'siege' && !(c?.zone === this.zone.id && c.kind === 'gardien'); }

  // --- Ce que les scènes demandent ---------------------------------------------------
  set(k: string, v: number): void { const f = this.story.flags; if (k === 'spark') { f.spark = 1; return; } f[k] = v; }
  boss(): Foe | null { return this.g.boss ?? this.last; }
  enlist(hero: HeroId, diff: number): void { const R = this.g.run, n = newRun(hero, diff as Diff, R.seed, {}); Object.assign(R, n, { story: this.story }); bare(R); tieIn(R); this.story.flags.form = 1; this.g.sheet = derive(R); R.hp = this.g.sheet.maxHp; R.mp = this.g.sheet.maxMp; }
  private pay(): void { const s = this.story, n = s.due; delete s.due; if (n) this.g.xp(n); }
  earn(gold: number, rep: number, title: string): void {
    const s = this.story, g = this.g, a = rankOf(s.rep); g.run.gold += gold; s.rep += rep; s.due = (s.due ?? 0) + rep * 1.4; const b = rankOf(s.rep); if (b > a) { g.run.pots[0] = Math.min(5, g.run.pots[0] + 1); g.run.pts++; } const show = () => { g.gain('🪙', title, `+${gold} or, +${rep} renommée${b < 6 ? ` (rang suivant à ${REP[b + 1]})` : ''}`, '#ffd27a', 'Guilde'); g.sound('coin'); this.pay(); if (b > a) { g.ui.banner(`Guilde : rang ${RANKS[b]}`, true); g.sound('win', 0.8); g.gain('🏅', `Rang ${RANKS[b]}`, 'Un point de compétence et une potion offerts par la guilde.', '#ffb54a', 'Promotion'); } g.refresh(); };
    if (this.dir.on) this.later.push(show); else show();
  }
  rise(rank: number, d: Director): Beat { const s = this.story; s.spark = Math.max(s.spark, rank); s.flags.spark = 1; this.g.sound('level'); const p = SPARKS[rank]; return d.card(`Étincelle : rang ${p[0]}`, `${p[1]}. ${p[2]}`, 3.4); }
  dawn(v: number): void { this.sky = v; }

  // --- Voyages ---------------------------------------------------------------------
  /** Le héros touche le portail. Rend vrai si l'histoire s'en charge. */
  leave(): boolean {
    if (this.leaving || this.dir.on) return true; const st = this.step;
    if (this.village) { this.dir.play(mapOf(this), () => this.after('')); return true; }
    if (this.main && st.end && !st.direct) { this.finale(); return true; }
    this.home(); return true;
  }
  /** Fin d'une mission : la scène, puis la suite. */
  private finale(): void { if (this.done && this.moved) return; this.done = true; const st = this.step; this.dir.play(st.end!(this.dir, this), () => { this.next(); this.after(st.id); }); }
  home(): void {
    const g = this.g; if (this.leaving) return; g.sound('portal'); g.fx.pillar(g.hero.x, g.hero.z, 1.3, 6, 0x90a8ff, 1.2); this.go(this.pays ? 'lumignon' : this.story.flags.pays ? 'pays' : this.detour());
  }
  /** De temps en temps, le chemin du retour fait un détour : jamais deux fois le même, jamais deux fois de suite. */
  private detour(): ZoneId {
    const s = this.story, f = s.flags; if (isStage(this.zone.id) || s.step < 7) return 'lumignon'; const wait = f.repos ?? 0; if (wait > 0) { f.repos = wait - 1; return 'lumignon'; } if (f.tour !== undefined && !this.g.rng.chance(0.55)) return 'lumignon';
    f.tour = (f.tour ?? -1) + 1; f.repos = 1; return BONUS[f.tour % BONUS.length];
  }
  /** Le portail de retour, à tout moment, depuis la pause. */
  retreat(): void { if (this.step.id !== 'eveil' && !this.village) this.go('lumignon', true); }
  get canRetreat(): boolean { return !this.village && this.story.step > 3 && !this.leaving; }

  // --- Combats ---------------------------------------------------------------------
  before(f: Foe): boolean { this.last = f; const st = this.step, k = st.id + ':avant'; if (!this.main || !st.before || this.story.seen.includes(k) || (this.zone.id === 'arene' && f.def.id !== 'aurelien')) return false; this.dir.play(st.before(this.dir, this), () => { this.after(k); this.g.bossReady(f); }); return true; }
  killed(f: Foe): void {
    const s = this.story, c = s.contract; if (f.boss) this.last = f; this.spark.killed(f); if (f.summoned && !f.boss) return; this.kills++; if (this.horde.delete(f) && !this.horde.size) this.g.combat.after(1.4, () => this.nextWave());
    const kind = this.pays?.reg?.bag ?? ZONE_BAG[this.zone.id]; if (kind && Math.random() < 0.22) this.bagged(kind, f.x, f.z); this.pays?.monde.killed(f);
    if (c && !this.main && c.zone === this.zone.id && c.kind === 'chasse' && (!c.foe || c.foe === f.def.id)) { if (!this.g.foes.some(o => o !== f && !o.gone && o.hp > 0)) c.n = Math.min(c.n, c.k + 1); this.step1(c); }
    if (this.main && this.step.hunt) { this.goal(); if (this.kills >= this.step.hunt && !this.done) { this.done = true; this.g.combat.after(1.5, () => this.finale()); } }
  }
  private step1(c: { k: number; n: number; title: string }): void { c.k++; this.goal(); if (c.k === c.n) { this.done = true; this.g.key = true; this.g.sound('win', 0.7); this.g.ui.banner('Contrat rempli', true); this.goal(); } }
  deed(id: string, n = 1): void { const s = this.story; for (const q of questOf(id)) { const v = s.quests[q.id]; if (v === undefined || v < 0 || v >= q.n + 1) continue; s.quests[q.id] = Math.min(q.n + 1, v + n); if (s.quests[q.id] === q.n + 1) this.g.gain('📜', q.title, `C’est fait. ${CAST[q.id].name.split(' ')[0]} t’attend au village.`, '#ffd27a', 'Service rendu'); } }
  bagged(kind: string, x: number, z: number, n = 1): void { const s = this.story, b = BAG[kind]; s.bag[kind] = (s.bag[kind] ?? 0) + n; this.g.pop(x, 1.6, z, `+${n} ${b.name}`, 'info'); this.g.sound('loot', 0.5, 1.4); }
  /** Une page du journal des Zéros, trouvée dans un coffre. */
  /** Dans l'histoire, un coffre contient aussi une page de journal ou de quoi troquer. */
  chest(x: number, z: number): void { const g = this.g; this.deed('chests'); if (g.rng.chance(0.4) && this.page()) return; const k = ZONE_BAG[this.zone.id]; if (k) { g.combat.after(0.8, () => this.bagged(k, x, z, g.rng.int(1, 3))); } }
  page(): boolean { const s = this.story, i = PAGES.findIndex((_, k) => !s.pages.includes(k)); if (i < 0 || s.pages.length > s.ch * 2 + 1) return false; s.pages.push(i); this.g.gain('📖', `Journal d’un Zéro, page ${i + 1}`, PAGES[i], '#d8e4ff', 'Trouvaille'); return true; }
  /** Reverse la moisson dans la fiche du héros. */
  reap(): void { tieIn(this.g.run); this.g.refresh(); }
  bossDown(f: Foe): void {
    const g = this.g, z = this.zone.id, c = this.story.contract, R = g.run; this.last = f; this.story.flags.bosses = (this.story.flags.bosses ?? 0) + 1;
    if (c && !this.main && c.zone === z && c.kind === 'gardien') this.step1(c);
    if (z === 'premier') { this.done = true; this.goal(); g.combat.after(3.4, () => this.dir.play(adieu(this.dir, this), () => { this.after(''); this.story.flags.premier = 1; this.home(); })); return; }
    if (z === 'arene') { this.duels.shift(); if (this.main) this.story.flags.manche = (this.story.flags.manche ?? 0) + 1; R.hp = Math.min(g.sheet.maxHp, R.hp + g.sheet.maxHp * 0.45); if (this.duels.length) { g.combat.after(3.4, () => this.nextDuel()); return; } this.done = true; if (!this.main) { g.combat.after(3, () => { if (this.duelId) { this.deed(`duel-${this.duelId}`); this.home(); } else { const w = 40 + R.level * 30 + R.lvl * 4; this.earn(w, 18, 'Duel gagné'); g.combat.after(1.5, () => this.home()); } }); return; } }
    if (this.main && this.step.direct || this.main && isStage(z)) g.combat.after(3.2, () => this.finale());
  }
  private nextDuel(): void { const id = this.duels[0]; if (id && this.g.state === 'play') this.g.startBoss(id, this.g.d.rooms[0]); else if (id) this.g.combat.after(0.5, () => this.nextDuel()); }
  private duelStart(): void { const id = ['', 'yse', 'aurelien'][this.story.flags.duel]; this.duelId = id; this.goal(); this.duels = [id === 'yse' ? 'yse' : 'aurelien']; this.g.combat.after(0.8, () => this.nextDuel()); }
  private assault(n: number): void { this.waves = n; this.wave = -1; this.g.combat.after(1.2, () => this.nextWave()); }
  private nextWave(): void {
    const g = this.g; if (g.state === 'dead' || this.done) return; this.wave++; if (this.wave >= this.waves) { this.done = true; this.wave = -1; g.sound('win'); g.ui.banner('Le village tient', true); const c = this.story.contract; if (this.main) g.combat.after(2.4, () => this.finale()); else { if (c) c.k = c.n; g.combat.after(2.6, () => this.home()); } return; }
    this.goal(); g.ui.banner(this.wave === this.waves - 1 ? 'Dernière vague' : `Vague ${this.wave + 1}`); g.sound('gong', 0.7); const list = WAVES[Math.min(WAVES.length - 1, this.main ? this.wave : this.wave + 1)], base = g.rng.next() * 6.28; if (this.wave) g.things.drop('heart', PLACE.x, PLACE.z);
    list.forEach((id, i) => { const a = base + (i / list.length) * 2.2, p = g.grid.free(PLACE.x + Math.sin(a) * 11, PLACE.z + Math.cos(a) * 11, 0.7), f = g.spawn(id, p.x, p.z, { room: 0, alert: true }); this.horde.add(f); g.fx.pillar(p.x, p.z, 0.8, 4, 0xff6040, 0.7); });
  }
  /** Pause, onglet caché, téléphone verrouillé : la mission recommencera, mais l'or, le niveau et le butin restent, comme après une chute. */
  keep(): void { const g = this.g, R = g.run; if (!R.story || g.state !== 'play' && g.state !== 'pause' || this.dir.on || this.leaving || this.moved || g.hero.dead) return; const hp = R.hp; R.hp = Math.max(hp, g.sheet.maxHp * 0.6); saveStory(R); R.hp = hp; }
  died(): void { const s = this.story; s.deaths++; const R = this.g.run; R.hp = this.g.sheet.maxHp; R.mp = this.g.sheet.maxMp; if (!R.pots[0]) R.pots[0] = 1; saveStory(R); this.g.ui.fallen(this.canRetreat); }
  /** Départ choisi sur la carte : le voyage commence quand la scène se referme. */
  depart(z: ZoneId): void { this.later.push(() => this.go(z)); }
  retry(): void { this.leaving = false; this.go(this.zone.id, true); }

  // --- Au village -------------------------------------------------------------------
  use(t: Thing): void {
    if (this.dir.on || this.leaving) return; const id = t.data, st = this.step, d = this.dir; this.g.hero.rot = Math.atan2(t.x - this.g.hero.x, t.z - this.g.hero.z); const b = d.folk.get(id); if (!b) return; const back = b.home.rot;
    if (this.main && st.talk === id && st.scene) { d.play(st.scene(d, this), () => { b.look = back; this.after(''); }); return; }
    let then: (() => void) | null = null; d.play(chat(id, d, this, f => { then = f; }), () => { b.look = back; this.after(''); then?.(); });
  }
  run(p: Play, then?: () => void): void { this.dir.play(p, () => { this.after(''); then?.(); }); }
  /** Le bouillon de tante Berthe relève une fois, puis le bol est vide. */
  soup(): boolean { const s = this.story; if (s.meal !== 'gelee+os') return false; delete s.meal; tieIn(this.g.run); this.g.refresh(); this.g.gain('🍲', 'Bouillon de tante Berthe', 'Elle t’a remis debout. Le bol est vide.', '#ffb040', 'Renaissance'); return true; }
  buy(gold: number, need: Record<string, number> = {}): boolean { const s = this.story, R = this.g.run; if (R.gold < gold || Object.keys(need).some(k => (s.bag[k] ?? 0) < need[k])) { this.g.sound('no'); return false; } R.gold -= gold; for (const k in need) s.bag[k] -= need[k]; this.g.sound('buy'); return true; }
  work(id: string): void { const w = WORKS.find(q => q.id === id)!; this.story.works.push(id); tieIn(this.g.run); this.g.refresh(); this.later.push(() => { this.g.gain('🔨', w.name, w.text, '#ffb54a', 'Chantier fini'); this.g.sound('level'); }); }
  contracts() { const s = this.story; return s.contracts ??= CONTRACT(this); }

  // --- Chaque image -----------------------------------------------------------------
  update(dt: number, real = dt): void {
    const g = this.g, h = g.hero, scene = this.dir.on; this.dir.update(scene ? real : dt); this.spark.update(dt); for (const a of this.allies) { if (!scene) a.update(dt); else { a.m.base('Idle', { fade: 0.2 }); a.m.update(dt); a.m.root.visible = !this.dir.folk.has(a.tag); } if (!scene) a.m.root.visible = true; }
    const sky = g.world.sky; if (sky && Math.abs(sky.u.rev.value - this.sky) > 0.001) sky.u.rev.value += (this.sky - sky.u.rev.value) * Math.min(1, dt * 0.5);
    this.life?.update(scene ? real : dt, scene); if (scene) return; this.pays?.update(dt); this.bonus?.update(dt); this.sparkle += dt; if (this.free && !g.key) g.key = true;
    for (let i = this.berries.length - 1; i >= 0; i--) { const b = this.berries[i]; b.m.rotation.y = this.sparkle * 2 + b.t; b.m.position.y = 0.5 + Math.sin(this.sparkle * 2.4 + b.t) * 0.1; if (Math.hypot(b.x - h.x, b.z - h.z) > 1.15) continue; b.m.removeFromParent(); this.berries.splice(i, 1); const k = ZONE_BAG[this.zone.id]!; this.bagged(k, b.x, b.z); g.fx.burst(b.x, 0.6, b.z, { n: TOUCH ? 8 : 16, color: new THREE.Color(BAG[k].col).getHex(), speed: 2.4, up: 2.5, life: 0.6, size: 0.12 }); const c = this.story.contract; if (c && !this.main && c.zone === this.zone.id && c.kind === 'cueillette') this.step1(c); }
  }
  idle(id: string): string { return idleOf(id, this.story); }
  dispose(): void { this.life?.dispose(); this.life = null; this.pays?.dispose(); this.pays = null; this.spark.dispose(); this.bonus?.dispose(); for (const a of this.allies) a.dispose(); this.allies = []; for (const b of this.berries) b.m.removeFromParent(); this.berries[0]?.m.geometry.dispose(); this.mat?.dispose(); this.dir.dispose(); }
}
const z0 = (t: Tale): ZoneId => t.zone.id;
const s0 = (s: Story, k: string): boolean => !s.seen.includes(k);
export type { Room };
