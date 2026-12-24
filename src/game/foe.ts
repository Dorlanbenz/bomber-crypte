import * as THREE from 'three';
import { CELL, T } from '../core/dungeon.ts';
import { powerOf } from './run.ts';
import { beast } from '../render/beasts.ts';
import { AFFIXES, FOES, type Affix, type Atk, type FoeDef } from '../data/foes.ts';
import { LEVELS } from '../data/levels.ts';
import { orb, Trail, type Telegraph } from '../render/fx.ts';
import { corps } from '../render/who.ts';
import { Model, type Actor } from '../render/model.ts';
import { Slime, Spider } from '../render/critter.ts';
import { Ghost, Golem, Mimic } from '../render/special.ts';
import { inShape, type HitOpt } from './combat.ts';
import { gainFury } from './fury.ts';
import { duo } from './duo.ts';
import { omenOf } from '../data/omens.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';
import { DIFFS } from './run.ts';
import { Balance } from '../core/balance.ts';

type St = 'sleep' | 'idle' | 'patrol' | 'chase' | 'wind' | 'act' | 'rec' | 'stun' | 'wake' | 'dead';
const BA = new THREE.Vector3(), BT = new THREE.Vector3();
const TAU = Math.PI * 2, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const PCOL: Record<string, number> = { arrow: 0xffd9a0, fire: 0xff7a24, bomb: 0xff7a24, rock: 0x9a8f80, skull: 0x70ffa0, arcane: 0x86a4ff };
let UID = 0;

const AFFIX_TIPS: Record<string, string> = { protecteur: 'Élite protecteur : tant qu’il vit, ses voisins encaissent presque tout. Vise-le en premier.', orageux: 'Élite orageux : la foudre tombe où tu te trouves. Reste en mouvement.', ardent: 'Élite ardent : il sème des braises derrière lui.', multiple: 'Élite multiple : il se dédouble en mourant.', bombardier: 'Élite bombardier : frappe ses bombes pour les lui renvoyer.', explosif: 'Élite explosif : éloigne-toi dès qu’il tombe.', vampire: 'Élite vampire : chaque coup qu’il te porte le soigne.' };
export class Foe {
  g: Game; def: FoeDef; actor: Actor; id = UID++; x: number; z: number; y = 0; rot = Math.random() * TAU; vx = 0; vz = 0; hp: number; max: number; st: St = 'idle'; t = 0; poise: number; room: number; home: { x: number; z: number };
  affix: Affix | null = null; boss: boolean; phase = 0; gone = false; seen = 0; twin: Foe | null = null; lead = false; /** Ralenti par l'Étincelle, de 0 à 1. */ lag = 0; /** Ralenti par le sable de cire. */ sand = 0; private shown = false; stunT = 0; frozen = 0; burn = 0; burnD = 0; private burnTick = 0; private cds: number[]; private atk: Atk | null = null; private wind = 0; private tel: Telegraph | null = null; private tx = 0; private tz = 0; private sx = 0; private sz = 0; private locked = false; private glint = false; private struck = false; private rep = 0; private repT = 0;
  private side = Math.random() < 0.5 ? 1 : -1; private sideT = 0; private goal: { x: number; z: number } | null = null; token = false; private lost = 0; private jam = 0; private detour = 0; dead = 0; private blockT = 0; private dodgeCd = 0; power: number; dmgK: number; barT = 0; private step = 0; speedK = 1; wave = false; summoned = false; private pace = 0; private ux = 0; private uz = 0; private trail: Trail | null = null; private swingT = 0; private stuck = 0; active = true; bal: Balance | null = null; private lastHurt = 9; private hail = 0; private healed = false; quoteT = 0;

  constructor(g: Game, id: string, x: number, z: number, o: { room?: number; affix?: Affix | null; sleep?: boolean; alert?: boolean; summoned?: boolean } = {}) {
    this.g = g; this.def = FOES[id]; this.x = x; this.z = z; this.home = { x, z }; this.room = o.room ?? -1; this.boss = !!this.def.boss; this.affix = o.affix ?? null; this.summoned = !!o.summoned; const P = powerOf(g.run), D = DIFFS[g.run.diff], a = this.affix;
    this.power = P; this.max = this.hp = Math.round(this.def.hp * (this.boss ? (2.7 + 0.42 * g.run.level) * Math.pow(2.8, g.run.loop ?? 0) : 1.12 * Math.pow(P, 0.95)) * D.hp * (a?.hp ?? 1) * (this.boss ? (omenOf(g.run.omen)?.boss ?? 1) * (1 + 0.07 * (g.run.edge ?? 0)) : 1)); this.dmgK = 1.08 * (this.boss ? 1 + 0.045 * (g.run.edge ?? 0) : 1) * Math.pow(P, this.boss ? 0.42 : 0.72) * D.dmg * (a?.dmg ?? 1); this.poise = this.def.poise * (a ? 1.8 : 1); this.cds = this.def.atk.map(q => q.cd * Math.random() * 0.5); this.speedK = (a?.speed ?? 1) * (0.94 + Math.random() * 0.12) * (g.extra.oath('hate') ? 1.18 : 1);
    if (this.boss) this.bal = new Balance(Math.sqrt(this.def.poise / 280), g.run.diff);
    this.goo = id.startsWith('gel') ? [0x62d060, 0x50c0e0, 0xff8a28, 0xa878ff, 0xe04868][g.run.level] ?? 0x62d060 : 0;
    const L = this.def.look; this.actor = L.char ? new Model(L) : corps(id, L.scale, this.goo, () => beast(id, L.scale, this.def.tint) ?? (id === 'ghost' ? new Ghost(a?.color ?? this.def.tint ?? 0x7fd0ff) : id === 'mimic' ? new Mimic() : id === 'araignee' ? new Spider() : this.goo ? new Slime(this.goo, L.scale) : new Golem(L.scale, this.def.tint ?? 0x59d0ff, id === 'golemroi' ? 0x8a7468 : 0xb9b2a6)));
    if (a) { this.actor.root.scale.setScalar(a.id === 'colosse' ? 1.42 : 1.18); this.actor.u.uTint.value.set(a.color); this.actor.u.uTintK.value = 0.3; }
    if (this.actor.blade && this.def.atk.some(q => q.melee)) this.trail = new Trail(g.eng.scene); this.actor.onStep = i => this.foot(i); this.actor.root.position.set(x, 0, z); g.eng.scene.add(this.actor.root); this.actor.base(this.def.idle);
    if (o.sleep && L.char) { this.st = 'sleep'; this.actor.base(Math.random() < 0.6 ? 'Skeletons_Inactive_Floor_Pose' : 'Skeleton_Inactive_Standing_Pose'); } if (o.alert) this.st = 'chase';
  }
  get name(): string { return this.affix ? `${this.def.name} ${this.affix.name.toLowerCase()}` : this.def.name; }
  get r(): number { return this.def.r * (this.affix ? 1.15 : 1); }
  get h(): number { return this.def.height * (this.affix ? 1.18 : 1); }
  /** Le givre ralentit un boss sans l'arrêter. */
  get stunned(): boolean { return this.stunT > 0 || this.frozen > 0 && !this.boss; }
  private dist(): number { return Math.hypot(this.g.hero.x - this.x, this.g.hero.z - this.z); }

  wake(delay = 0): void {
    if (this.gone || this.quiet > 0 || (this.st !== 'sleep' && this.st !== 'idle' && this.st !== 'patrol')) return; const wasSleep = this.st === 'sleep'; this.st = 'wake'; this.lost = 0; const d = wasSleep ? 0.9 : 0.25; this.t = d + delay;
    if (wasSleep) this.g.combat.after(delay, () => { if (!this.gone) { this.actor.act('Skeletons_Awaken_Standing', { time: 0.9 }); this.actor.base(this.def.idle); this.g.sound('bone', 0.5, 0.8, this.x, this.z); } }); else this.g.combat.after(delay, () => { if (!this.gone) { this.g.pop(this.x, this.h + 0.3, this.z, '!', 'alert'); this.g.sound('alert', 0.35, 1, this.x, this.z); } });
  }
  /** Couleur de la gelée, 0 pour les autres. */
  goo = 0;
  private purse = 0; private dig = -1;
  /** Le Chapardeur fuit de case en case, sème des pièces, puis creuse un passage et disparaît. */
  private flee(dt: number, d: number): [number, number, number] {
    const g = this.g, w = g.d.w; if (this.purse === 0) { this.purse = 22; g.ui.banner('Un Chapardeur !'); g.hint('voleur', 'Il a les poches pleines. Rattrape-le avant qu’il ne creuse un passage : chaque coup lui fait lâcher de l’or.'); g.sound('ghost', 0.7, 1.9, this.x, this.z); }
    if (this.dig >= 0) { this.dig -= dt; if (Math.random() < dt * 30) g.fx.burst(this.x, 0.2, this.z, { n: 2, color: 0x9ae860, color2: 0x205010, speed: 2.4, up: 3.4, life: 0.5, size: 0.14 }); if (this.dig <= 0) { g.fx.pillar(this.x, this.z, 0.9, 4, 0x80e050, 0.9); g.sound('portal', 0.5, 1.8, this.x, this.z); g.ui.banner('Le Chapardeur s’est enfui'); this.vanish(); } return [0, 0, 0]; }
    this.purse -= dt; if (this.purse <= 0.01 || this.purse < 12 && d > 13) { this.purse = 0.01; this.dig = 2.6; g.fx.ring(this.x, this.z, 1.5, 0x80e050, 2.4); this.actor.act('Interact', { time: 2.4 }); g.sound('summon', 0.5, 1.7, this.x, this.z); return [0, 0, 0]; }
    if (Math.random() < dt * 0.8) g.things.drop('coin', this.x, this.z, 1 + g.run.level); const c = g.grid.idx(this.x, this.z), at = this.goal ? Math.hypot(this.goal.x - this.x, this.goal.z - this.z) : 0; if (!this.goal || at < 0.35 || (this.sideT -= dt) <= 0) { this.sideT = 0.7; let b = -1, v = -1e9; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const i = c + oy * w + ox, X = mid(i % w), Z = mid(Math.floor(i / w)); if (g.field[i] < 0 || g.d.tiles[i] !== T.FLOOR && g.field[i] < 0 || !g.grid.clear(this.x, this.z, X, Z)) continue; let open = 0; for (const o of [1, -1, w, -w]) if (g.field[i + o] >= 0) open++; const s = Math.hypot(X - g.hero.x, Z - g.hero.z) * 1.2 + g.field[i] * 0.5 + open * 0.9 + Math.random() * 1.1 + (ox * Math.sin(this.rot) + oy * Math.cos(this.rot)) * 0.8; if (s > v) { v = s; b = i; } } if (b >= 0) this.goal = { x: mid(b % w), z: mid(Math.floor(b / w)) }; }
    if (!this.goal) return [0, 0, 0]; const x = this.goal.x - this.x, z = this.goal.z - this.z, l = Math.hypot(x, z) || 1; return [x / l, z / l, d > 9 ? 0.55 : d > 6 ? 0.8 : 1];
  }
  /** Entend un bruit : il se réveille s'il est assez près. */
  hear(x: number, z: number, r: number): void { const d = Math.hypot(x - this.x, z - this.z); if (d < r * (this.st === 'sleep' ? 0.55 : 1)) this.wake(d * 0.03 + Math.random() * 0.2); }

  /** L'agile peut esquiver un projectile qui arrive de face. */
  sidestep(vx: number, vz: number): boolean { if (!this.def.dodge || this.stunned || this.st !== 'chase' || this.dodgeCd > 0 || Math.random() > this.def.dodge) return false; this.dash(Math.atan2(vx, vz) + (Math.PI / 2) * this.side); return true; }
  private dash(a: number): void { this.dodgeCd = 1.6; this.vx = Math.sin(a) * 13; this.vz = Math.cos(a) * 13; this.actor.act(Math.random() < 0.5 ? 'Dodge_Left' : 'Dodge_Right', { time: 0.4 }); this.g.sound('dodge', 0.4, 1.3, this.x, this.z); }

  /** Après toute perte de vie, coup ou brûlure : vie partagée des jumelles, fuite du Rival, mort. Vrai si l'ennemi n'est plus là. */
  private bled(): boolean {
    if (this.twin) { const t = this.twin; t.hp = this.hp; if (this.hp <= 0) { this.twin = t.twin = null; if (t.lead) { t.die(); if (this.gone) return true; } } }
    if (this.def.id === 'rival' && this.hp < this.max * 0.3 && this.g.extra.rivalFlees(this)) return true;
    if (this.hp <= 0) { this.die(); return true; } return false;
  }

  /** Histoire : un gardien encaisse mieux ce qui tombe d'un coup. Les contre-attaques passent toujours en entier. */
  heat = 0;
  hurt(dmg: number, o: HitOpt = {}): number {
    if (this.gone || (this.st === 'wake' && this.boss)) return 0; if (this.g.arena) { this.g.arena.slap(this, o); return 0; } const g = this.g, h = g.hero; const front = o.ox !== undefined && Math.abs(wrap(Math.atan2(o.ox - this.x, (o.oz ?? 0) - this.z) - this.rot)) < 1.1; this.lastHurt = 0;
    dmg *= g.legend.mul(this, o); if (this.st === 'sleep') dmg *= 1.8; else if (this.def.dodge && o.src === 'melee' && !this.stunned && this.st === 'chase' && this.dodgeCd <= 0 && Math.random() < this.def.dodge * 0.7) { this.dash(Math.atan2(this.x - h.x, this.z - h.z)); g.pop(this.x, this.h, this.z, 'esquive', 'miss'); return 0; }
    if (this.def.block && front && !o.heavy && o.src !== 'bomb' && o.src !== 'skill' && !this.stunned && (this.st === 'chase' || this.st === 'rec' && this.blockT > 0) && Math.random() < this.def.block) {
      this.blockT = 0.6; this.actor.act('Block_Hit', { time: 0.4 }); g.sound('block', 0.7, 0.9 + Math.random() * 0.2, this.x, this.z); g.fx.burst(this.x + Math.sin(this.rot) * 0.6, 1.3, this.z + Math.cos(this.rot) * 0.6, { n: 9, color: 0xffd890, speed: 5, life: 0.3, size: 0.08 }); dmg *= 0.15; this.poise -= 9; this.bal?.hit(0, 0.03); g.pop(this.x, this.h, this.z, 'paré', 'miss');
    }
    let crit = !!o.crit; const counter = this.stunT > 0 && h.counter > 0 && o.src !== 'bomb'; if (counter) { dmg *= 2.2 * (1 + g.sheet.riposte); crit = true; h.counter = 0; g.stop(0.09); g.sound('crit', 1, 0.8); g.fx.ring(this.x, this.z, 2.4, 0xffe0a0, 0.4); } else if (!crit && Math.random() < g.sheet.crit + (o.src === 'melee' && g.style === 'dagger' ? 0.16 : 0)) crit = true;
    if (!crit && g.duos.sure && o.src !== 'bomb') { crit = true; g.duos.sure = false; } if (crit && !counter) dmg *= 1.6 + g.sheet.critDmg; if (this.def.armor && !this.stunned) dmg *= 1 - this.def.armor; if (this.frozen > 0) dmg *= 1.25; if (this.affix?.id !== 'protecteur' && g.foes.some(f => !f.gone && f.affix?.id === 'protecteur' && f !== this && Math.hypot(f.x - this.x, f.z - this.z) < 7)) { dmg *= 0.35; g.fx.ring(this.x, this.z, 0.9, 0xffe0a0, 0.25); } dmg = Math.max(1, Math.round(dmg)); if (this.def.id === 'voleur') { g.things.drop('coin', this.x, this.z, 2 + g.run.level); if (this.st === 'idle' || this.st === 'patrol') this.st = 'chase'; if (this.dig >= 0) { this.dig = -1; this.purse = 3; } }
    if (!this.boss && this.def.id !== 'rival' && o.src === 'melee' && this.stunT > 0 && this.hp > dmg && this.hp - dmg < this.max * 0.35) { dmg = Math.ceil(this.hp); crit = true; g.execute(this); }
    if (this.boss && g.tale && !counter) { dmg = Math.max(1, Math.round(dmg / (1 + Math.max(0, this.heat / this.max - 0.05) * 14))); this.heat += dmg; }
    this.hp -= dmg; this.barT = 4; if (crit) g.duos.crit(); gainFury(g, o.src === 'skill' ? 0.5 : counter ? 3 : 1.1); g.run.stats.dealt += Math.min(dmg, this.max); this.actor.u.uFlash.value = crit ? 1.3 : 0.85; g.number(this.x, this.h * 0.8, this.z, dmg, counter ? 'counter' : crit ? 'crit' : o.src === 'bomb' ? 'bomb' : ''); const dx = o.ox !== undefined ? this.x - o.ox : this.x - h.x, dz = o.oz !== undefined ? this.z - o.oz : this.z - h.z, l = Math.hypot(dx, dz) || 1;
    if (!o.quiet) { g.sound(crit ? 'crit' : 'hit', crit ? 0.8 : 0.6, 0.9 + Math.random() * 0.25, this.x, this.z); const bone = !!this.def.look.char && this.def.id !== 'roi'; g.fx.burst(this.x, this.h * 0.5, this.z, { n: crit ? 14 : 8, color: this.goo ? this.goo : this.def.id === 'araignee' ? 0xa8e040 : this.def.id === 'ghost' ? 0x90d8ff : bone ? 0xf0e2c0 : 0xc8b8a0, color2: 0xffa050, speed: 5.5, up: 2, life: 0.4, size: 0.1, dir: { x: dx / l, z: dz / l }, cone: 0.9 }); if (bone && crit) g.sound('bone', 0.5, 1, this.x, this.z); }
    const kb = ((o.knock ?? 3) * (this.boss ? 0.08 : this.def.id === 'golem' ? 0.12 : 1)) / (this.affix?.id === 'colosse' ? 3 : 1); this.vx += (dx / l) * kb * 1.6; this.vz += (dz / l) * kb * 1.6; if (!o.quiet) { g.anime.hit(this, crit, !!o.heavy, o.src === 'melee'); this.flinch(dx / l, dz / l, o.heavy || crit ? 9.5 : 6); }
    g.legend.hit(this, dmg, o); const S = g.sheet; if (S.steal && o.src !== 'bomb') h.heal(dmg * S.steal, true); let e = o.elem; if (!e && o.src !== 'bomb') { if (Math.random() < S.burn) e = 'burn'; else if (Math.random() < S.frost) e = 'frost'; else if (Math.random() < S.shock) e = 'shock'; }
    if (e) { g.duos.elem(this, e, dmg); g.pools.react(this.x, this.z, 0.2, e); } if (e === 'burn') { this.burn = 3; this.burnD = Math.max(this.burnD, dmg * 0.16); } if (e === 'frost') this.freeze(1.1); if (e === 'shock' && !o.quiet) g.chain(this, duo(g, 'supra') ? 4 : 2, dmg * 0.45, 5);
    if (this.bled()) return dmg; if (this.st === 'idle' || this.st === 'patrol' || this.st === 'sleep') { this.st = 'chase'; this.actor.base(this.def.idle); g.alertRoom(this); }
    if (this.bal) this.sway(dmg * (o.heavy ? 1.3 : 1) / this.max, (o.stun ?? 0) * 0.12); else if (o.stun) this.stun(o.stun); else { this.poise -= dmg * (o.heavy ? 1.6 : 1) * (o.src === 'melee' ? 1.1 : 0.9) / Math.pow(this.power, 0.9); if (this.poise <= 0 && this.def.poise < 900) { this.poise = this.def.poise * (this.affix ? 1.8 : 1); if (this.st !== 'stun') { this.cancel(); this.st = 'stun'; this.t = 0.42; this.actor.act(Math.random() < 0.5 ? 'Hit_A' : 'Hit_B', { time: 0.42 }); } } }
    if (this.boss) { const p = this.hp < this.max * 0.33 ? 2 : this.hp < this.max * 0.66 ? 1 : 0; if (p > this.phase) { this.phase = p; if (this.twin) this.twin.phase = p; g.bossPhase(this); } } return dmg;
  }
  freeze(t: number): void { if (this.gone) return; this.frozen = Math.max(this.frozen, this.boss ? t * 0.6 : t); this.sway(0, t * 0.08); this.g.fx.shards(this.x, this.z, 0xa0e0ff, 5, 0.8, 0.16, 2.5); }
  /** Le corps encaisse dans le sens du coup. */
  private flinch(dx: number, dz: number, p: number): void { const c = Math.cos(this.rot), n = Math.sin(this.rot), m = p / (this.boss ? 2.6 : 1); this.actor.kick?.((dx * c - dz * n) * m, (dx * n + dz * c) * m, 1); }
  /** Ébranle un boss : sa jauge baisse, et il ne s'ouvre que lorsqu'elle est vide. */
  private sway(hp: number, jolt = 0): void {
    const b = this.bal, g = this.g; if (!b || this.gone || this.stunT > 0) return; const t = b.hit(hp, jolt); if (!t) return;
    this.halt(t); g.pop(this.x, this.h + 0.4, this.z, 'DÉSÉQUILIBRÉ', 'counter'); g.sound('perfect', 0.8, 0.7); g.fx.ring(this.x, this.z, 2.6, 0xffe0a0, 0.4); g.hint('equilibre', 'Boss déséquilibré : frappe fort, l’ouverture est courte. Il se relève avec une onde, puis tient bon quelques secondes.');
  }
  /** Fin de l'ouverture : une onde annoncée au sol chasse le héros, et le combat reprend. */
  private rise(): void {
    const g = this.g, { x, z } = this; this.st = 'rec'; this.t = 0.95; this.actor.act('Taunt', { time: 0.95 }); g.sound('roar', 0.7, 1.15, x, z); g.fx.pillar(x, z, 1, 4, 0xffa040, 0.7);
    g.combat.zone('circle', x, z, 0, 4.2, 0, 0.75, 13 * this.dmgK, { owner: this, knock: 12 }, () => { if (this.gone) return; g.fx.ring(x, z, 4.4, 0xffb060, 0.45); g.fx.burst(x, 0.3, z, { n: 34, color: 0xffb060, color2: 0x8a5a30, speed: 9, up: 1.5, life: 0.5, size: 0.2 }); g.sound('slam', 0.9, 0.8, x, z); g.shakeAt(x, z, 0.4); });
  }
  private nerve = 0;
  /** Une compétence n'arrête pas un boss, elle l'ébranle. Seule une parade parfaite (`parry`) le stoppe net. */
  stun(t: number, parry = false): void {
    if (this.gone) return; if (this.boss && !parry) { this.sway(0, t * 0.12); return; } if (this.def.id === 'rival') { if (this.nerve > this.g.time) return; this.nerve = this.g.time + 4.5; t = Math.min(t, 1.1); }
    this.halt(t);
  }
  private halt(t: number): void { this.cancel(); this.stunT = Math.max(this.stunT, t); this.st = 'stun'; this.t = this.stunT; this.actor.act('Hit_B', { time: 0.5 }); }
  /** Annule l'attaque en cours et son annonce au sol. */
  /** Disparaît sans mourir. */
  vanish(): void { this.cancel(); this.gone = true; this.st = 'dead'; this.dead = 9; this.actor.u.uDis.value = 1; }
  /** Annule l'attaque en cours. L'état change aussi : rester en « wind » sans attaque plantait chaque image suivante. */
  cancel(): void { this.tel?.end(); this.tel = null; this.atk = null; if (this.st === 'wind' || this.st === 'act' || this.st === 'rec') this.st = 'chase'; this.token = false; this.y = 0; this.actor.release(); }

  die(): void {
    if (this.gone) return; this.gone = true; this.cancel(); this.st = 'dead'; this.dead = 0; this.hp = 0; const g = this.g, d = this.def.die; if (this.def.look.char) this.actor.act(d[Math.floor(Math.random() * d.length)] ?? 'Death_A', { hold: true, fade: 0.08 }); else this.actor.act('die', { time: 0.9 });
    g.sound(this.goo || ['araignee', 'reine', 'champi', 'ciergeux'].includes(this.def.id) ? 'splat' : this.def.id === 'ghost' || this.def.id === 'follet' ? 'ghost' : 'bone', 0.9, this.boss ? 0.6 : 0.95 + Math.random() * 0.2, this.x, this.z); if (this.affix?.id === 'explosif') { const { x, z } = this; g.combat.zone('circle', x, z, 0, 2.6, 0, 0.75, 22 * this.dmgK, { knock: 8 }, () => g.combat.boom(x, z, 2.6, 60 * this.power, { shake: 0.35 })); }
    if (this.affix?.id === 'multiple') { const { x, z, room } = this; g.combat.after(0.45, () => { g.sound('summon', 0.7, 1.2, x, z); for (const s of [-1, 1]) { const f = g.spawn('minion', x + s * 0.9, z, { room, alert: true, summoned: true }); g.fx.burst(f.x, 0.8, f.z, { n: 12, color: 0x70e080, speed: 2, up: 3, life: 0.6, size: 0.14 }); } }); }
    if (this.goo) { g.fx.burst(this.x, 0.5, this.z, { n: 22, color: this.goo, speed: 4.5, up: 4, life: 0.7, size: 0.2, add: false }); g.fx.scorch(this.x, this.z, this.r * 2, this.goo, 5); if (this.def.id === 'gelee') for (const s of [-1, 1]) { const f = g.spawn('gelette', this.x + s * 0.7, this.z + s * 0.3, { room: this.room, alert: true, summoned: true }); f.vx = s * 7; f.vz = s * 3; } }
    g.killed(this);
  }

  private pick(d: number, los: boolean): Atk | null {
    const o: [Atk, number][] = []; this.def.atk.forEach((a, i) => { if (this.cds[i] > 0 || d > a.max + this.r * 0.4 || d < (a.min ?? 0) || (a.phase ?? 0) > this.phase) return; if (!los && !a.summon && !a.teleport) return; if (a.summon && this.g.foes.filter(f => !f.gone && f.summoned).length >= (this.boss ? 5 : 3)) return; if (a.teleport && !this.boss && d > a.max) return; o.push([a, a.w8 ?? 2]); });
    if (!o.length) return null; let s = o.reduce((q, [, w]) => q + w, 0) * Math.random(); for (const [a, w] of o) { s -= w; if (s <= 0) return a; } return o[0][0];
  }
  private begin(a: Atk): void {
    const g = this.g, h = g.hero; this.atk = a; this.cds[this.def.atk.indexOf(a)] = a.cd * (this.boss ? 1 - this.phase * 0.13 : 1) * (0.85 + Math.random() * 0.4); this.st = 'wind'; this.wind = this.t = a.wind * (this.boss ? 1 - this.phase * 0.09 : 1) / (this.affix?.id === 'rapide' ? 1.2 : 1); this.locked = this.glint = this.struck = false; this.token = true;
    this.actor.windup(a.anim || 'cri', this.t); this.sx = this.x; this.sz = this.z; const d = Math.min(this.dist(), a.max + 1), an = Math.atan2(h.x - this.x, h.z - this.z); this.rot = an; this.tx = this.x + Math.sin(an) * d; this.tz = this.z + Math.cos(an) * d; if (a.sound) g.sound(a.sound, 0.55, 0.9 + Math.random() * 0.2, this.x, this.z); this.makeTel();
  }
  private center(a: Atk): [number, number] { if (a.at === 'target') return [this.tx, this.tz]; if (a.at === 'front') { const f = (a.r ?? 2) * 0.72 + this.r * 0.3; return [this.x + Math.sin(this.rot) * f, this.z + Math.cos(this.rot) * f]; } return [this.x, this.z]; }
  private makeTel(): void {
    const a = this.atk!, g = this.g; if (a.shape === 'none') return; const [x, z] = this.center(a), c = a.parry ? 0xffa21c : 0xff2a14, R = a.r ?? 2; const thin = a.proj?.kind === 'arrow';
    if (a.shape === 'ring') this.tel = g.fx.telegraph('circle', x, z, 0, 2.2, 0, this.t, c); else this.tel = g.fx.telegraph(a.shape, x, z, this.rot, R, a.shape === 'arc' ? (a.ang ?? 1.6) / 2 : a.shape === 'line' ? (a.w ?? 1) / 2 : 0, this.t, thin ? 0xffc070 : c);
  }

  private strike(): void {
    const a = this.atk!, g = this.g, D = a.dmg * this.dmgK, [x, z] = this.center(a), col = this.def.tint ?? (this.def.id === 'mage' || this.def.id === 'fossoyeur' ? 0x70ffa0 : this.def.id === 'archiviste' ? 0x86a4ff : 0xff7a30); this.tel = null; this.actor.strike(a.anim || 'cri', a.rec); this.struck = false; this.rep = 0; this.repT = 0; const opt = { owner: this, knock: a.knock ?? 4, parry: a.parry };
    if (a.shock) { g.fx.ring(x, z, (a.r ?? 2) * 1.2, 0xffb060, 0.5); g.fx.scorch(x, z, (a.r ?? 2) * 0.9, 0x503020, 8); g.fx.burst(x, 0.3, z, { n: 12, color: 0x7a6a58, color2: 0x2a2420, speed: 4, up: 2, life: 0.9, size: 0.7, drag: 2, spread: 1, add: false, grow: 1.4 }); g.sound('slam', 1, this.boss ? 0.8 : 1, x, z); g.shakeAt(x, z, this.boss ? 0.6 : 0.4); }
    if (a.melee) this.swingT = this.boss ? 0.34 : 0.24; if (a.melee) g.sound(this.boss || this.def.id === 'warrior' ? 'heavy' : 'swing', 0.6, 0.85 + Math.random() * 0.2, this.x, this.z);
    if (a.shape === 'arc') g.fx.slash(this.x, 1.05, this.z, this.rot, a.r ?? 2, a.ang ?? 1.6, this.boss ? 0xffc080 : 0xd8d0c0, 0.26, 1, 0, 0.42, this.trail ? 0.4 : 0.9);
    if (a.proj) this.fire(a, D); if (a.summon) this.call(a); if (a.teleport) this.blink(); if (a.bomb) { const R = Math.max(2, a.bomb), n = a.bn ?? 1, sp = a.spread ?? 0, D2 = 24 * this.dmgK, K = this.def.id === 'rival' ? ['fer', 'fer', 'givre', 'grappe'][g.run.level] ?? 'fer' : a.bk ?? 'fer', cx = a.at === 'target' ? this.tx : this.x, cz = a.at === 'target' ? this.tz : this.z, a0 = Math.random() * TAU; if (a.at !== 'target' && n === 1) g.combat.bomb(this.x, this.z, R, D2, true, 1.6, K); else for (let i = 0; i < n; i++) { const ring = a.at === 'target' ? (i ? sp : 0) : sp, an = a0 + (i / Math.max(1, a.at === 'target' ? n - 1 : n)) * TAU, bx = cx + Math.sin(an) * ring, bz = cz + Math.cos(an) * ring; if (ring && !g.grid.clear(cx, cz, bx, bz, true)) continue; g.combat.after(i * 0.12, () => { if (!this.gone) g.combat.lob(g.bombMesh(), this.x, this.z, bx, bz, 2.6, 0.55, () => g.combat.bomb(bx, bz, R, D2, true, 1.15, K)); }); } } if (a.heal) { this.hp = Math.min(this.max, this.hp + a.heal); }
    if (a.shape === 'ring') { const n = a.repeat ?? 1, sx = this.x, sz = this.z; for (let i = 0; i < n; i++) g.combat.after(i * (a.gap ?? 0.8), () => { if (!this.gone) { g.combat.wave(sx, sz, a.r ?? 10, 9.5, D, { owner: this, knock: 5, color: this.def.tint ?? 0xff6a20 }); g.sound('slam', 0.8, 0.9, sx, sz); g.shakeAt(sx, sz, 0.35); } }); this.struck = true; }
    else if (a.shape === 'none' || a.proj) this.struck = true;
    else if (a.id === 'toile') { const { tx, tz } = this, m = orb(0xe0e8ff, 0.22); g.sound('swing', 0.5, 1.5, this.x, this.z); g.combat.lob(m, this.x, this.z, tx, tz, 1.6, 0.3, () => { g.webs.add(tx, tz); g.sound('splat', 0.45, 1.5, tx, tz); }); this.struck = true; }
    else if (a.at === 'target' && !a.leap) {
      const hit = (px: number, pz: number) => { g.fx.pillar(px, pz, (a.r ?? 2) * 0.8, 3.6, col, 0.6); g.fx.burst(px, 0.4, pz, { n: 14, color: 0xffffff, color2: col, speed: 4, up: 7, life: 0.6, size: 0.14, spread: 0.8 }); g.fx.scorch(px, pz, a.r ?? 2, col, 6); g.sound(this.def.id === 'archiviste' || this.def.id === 'roi' ? 'zap' : 'fire', 0.6, 1, px, pz); g.shakeAt(px, pz, 0.22); }; hit(this.tx, this.tz); if (inShape('circle', this.tx, this.tz, 0, a.r ?? 2, 0, g.hero.x, g.hero.z, 0.4)) g.hero.hurt(D, { x: this.tx, z: this.tz, knock: 4, foe: this });
      for (let i = 1; i < (a.repeat ?? 1); i++) g.combat.after(i * (a.gap ?? 0.25) - 0.15, () => { if (this.gone) return; const s = a.spread ?? 3, q = i % 3 === 0 ? 0 : 1, an = Math.random() * TAU, rr = q * (0.35 + Math.random() * 0.65) * s, px = g.hero.x + g.hero.vx * 0.35 + Math.sin(an) * rr, pz = g.hero.z + g.hero.vz * 0.35 + Math.cos(an) * rr; if (!g.grid.solid(px, pz)) g.combat.zone('circle', px, pz, 0, a.r ?? 2, 0, 0.72, D, { owner: this }, () => hit(px, pz)); }); this.struck = true;
    } else if (a.shape === 'line' && !a.lunge) { const e = { x: this.x + Math.sin(this.rot) * (a.r ?? 10), z: this.z + Math.cos(this.rot) * (a.r ?? 10) }; for (let i = 0; i < 4; i++) g.fx.lightning(new THREE.Vector3(this.x, 1.3, this.z), new THREE.Vector3(e.x, 0.8, e.z), col, 0.5, 0.35); g.sound('zap', 1, 0.7, this.x, this.z); g.shakeAt(this.x, this.z, 0.4); if (inShape('line', this.x, this.z, this.rot, a.r ?? 10, (a.w ?? 1) / 2, g.hero.x, g.hero.z, 0.4)) g.hero.hurt(D, { x: this.x, z: this.z, knock: 6, foe: this }); this.struck = true; }
    else if (a.shape === 'line') { /* la charge touche pendant l'élan */ }
    else if (a.repeat) { this.rep = a.repeat; }
    else { if (inShape(a.shape, x, z, this.rot, a.r ?? 2, (a.ang ?? 1.6) / 2, g.hero.x, g.hero.z, 0.4)) this.land(g.hero.hurt(D, { x: this.x, z: this.z, knock: opt.knock, foe: this, parry: a.parry })); this.struck = true; if (a.shock) g.things.blast(x, z, (a.r ?? 2) * 0.8); }
    if (this.gone || this.stunT > 0) return; // une parade vient de l'étourdir : ne pas écraser son état
    this.st = 'act'; this.t = this.rep ? this.rep * (a.gap ?? 0.5) : a.lunge ? (a.lunge > 3 ? 0.34 : 0.16) : 0.05; this.sx = this.x; this.sz = this.z;
  }
  /** Pouvoirs des élites qui agissent tout seuls, une fois le combat engagé. */
  private powT = 2.2;
  private power2(dt: number, d: number): void {
    const g = this.g, h = g.hero, id = this.affix!.id; if (h.dead || d > 13 || this.stunned || !/chase|wind|act|rec/.test(this.st)) return;
    if (!this.shown) { this.shown = true; const s = AFFIX_TIPS[id]; if (s) g.hint('elite-' + id, s); }
    if (id === 'protecteur') { this.powT -= dt; if (this.powT <= 0) { this.powT = 0.7; g.fx.ring(this.x, this.z, 7, 0xffe0a0, 0.7); for (const f of g.foes) if (!f.gone && f !== this && Math.hypot(f.x - this.x, f.z - this.z) < 7) for (let i = 1; i < 6; i++) { const k = i / 6; g.fx.burst(this.x + (f.x - this.x) * k, 1.2, this.z + (f.z - this.z) * k, { n: 1, color: 0xffe0a0, speed: 0.2, up: 0.4, life: 0.5, size: 0.11 }); } } return; }
    if (id !== 'orageux' && id !== 'ardent' && id !== 'bombardier') return;
    this.powT -= dt; if (this.powT > 0) return;
    if (id === 'orageux') { this.powT = 3; const x = h.x + h.vx * 0.25, z = h.z + h.vz * 0.25; g.combat.zone('circle', x, z, 0, 1.6, 0, 0.95, 13 * this.dmgK, { knock: 3, color: 0x9a80ff }, () => { g.fx.pillar(x, z, 0.5, 8, 0xb0a0ff, 0.35); g.fx.burst(x, 0.4, z, { n: 14, color: 0xc0b0ff, speed: 5, up: 4, life: 0.4, size: 0.1 }); g.sound('zap', 0.8, 1, x, z); }); }
    else if (id === 'ardent') { this.powT = 0.55; const { x, z } = this; if (this.pace > 1) g.combat.zone('circle', x, z, 0, 0.95, 0, 0.8, 8 * this.dmgK, { knock: 1, color: 0xff5020 }, () => { g.fx.burst(x, 0.3, z, { n: 9, color: 0xffb050, color2: 0xff3a10, speed: 1.2, up: 5, life: 0.6, size: 0.2 }); g.fx.scorch(x, z, 0.8, 0xff5010, 4); }); }
    else { this.powT = 4.6; g.combat.bomb(this.x, this.z, 2, 20 * this.dmgK, true, 1.8); }
  }
  private land(r: string): void { if (r === 'hit' && this.affix?.id === 'vampire') { this.hp = Math.min(this.max, this.hp + this.max * 0.12); this.g.fx.burst(this.x, 1.3, this.z, { n: 10, color: 0xff3050, speed: 2, up: 3, life: 0.6, size: 0.13 }); } if (r === 'hit' && this.affix?.id === 'gele') this.g.hero.chill(1.6); }
  private fire(a: Atk, D: number): void {
    const g = this.g, p = a.proj!; if (p.kind === 'bomb') { const { tx, tz } = this; const m = g.bombMesh(); g.combat.zone('circle', tx, tz, 0, a.r ?? 2.2, 0, 0.75, 0, { owner: this }); g.combat.lob(m, this.x, this.z, tx, tz, 3.2, 0.75, () => g.combat.boom(tx, tz, a.r ?? 2.2, D, { foe: true, both: true, color: 0xff6a24 })); return; }
    const vol = (w: number) => { if (this.gone) return; const base = p.ring ? w * (p.spin ?? 0) : this.rot; for (let i = 0; i < p.n; i++) { const an = p.ring ? base + (i / p.n) * TAU : base + (p.n > 1 ? (i / (p.n - 1) - 0.5) * 2 * p.spread : 0); g.combat.shoot({ x: this.x + Math.sin(an) * (this.r + 0.25), z: this.z + Math.cos(an) * (this.r + 0.25), y: p.kind === 'rock' ? 1.3 : 1.15, rot: an, speed: p.speed, dmg: D, foe: true, owner: this, kind: p.kind, color: this.def.id === 'roi' ? 0xa070ff : PCOL[p.kind], home: p.home, parry: p.kind !== 'rock', life: 3.4, r: p.kind === 'rock' ? 0.6 : 0.3, size: p.kind === 'rock' ? (this.boss ? 1.5 : 1.1) : 1 }); } g.sound(p.kind === 'arrow' ? 'bolt' : p.kind === 'rock' ? 'swing' : 'arcane', 0.45, 0.9 + Math.random() * 0.2, this.x, this.z); };
    vol(0); for (let w = 1; w < (p.waves ?? 1); w++) g.combat.after(w * (p.gap ?? 0.4), () => vol(w));
  }
  private call(a: Atk): void { const [id, n] = a.summon!, g = this.g; g.sound('summon', 0.8, 1, this.x, this.z); for (let i = 0; i < n; i++) { const an = (i / n) * TAU + this.rot, p = g.grid.free(this.x + Math.sin(an) * 3, this.z + Math.cos(an) * 3); g.fx.ring(p.x, p.z, 1.3, 0x70ffa0, 0.6); g.fx.pillar(p.x, p.z, 0.5, 2.6, id === 'ghost' ? 0x9a7aff : 0x70ffa0, 0.8); g.combat.after(0.35, () => { if (this.gone) return; const f = g.spawn(id, p.x, p.z, { alert: true, summoned: true, room: this.room }); if (f.def.look.char) { f.st = 'wake'; f.t = 1; f.actor.act('Spawn_Ground_Skeletons', { time: 1 }); } }); } }
  private blink(): void {
    const g = this.g, h = g.hero; const puff = () => g.fx.burst(this.x, 1.2, this.z, { n: 22, color: this.def.tint ?? 0x9ab0ff, speed: 4, up: 2, life: 0.6, size: 0.18, spread: 0.6 }); puff(); let best = { x: this.x, z: this.z }, bs = -1; const near = this.def.id === 'roi';
    for (let i = 0; i < 14; i++) { const an = Math.random() * TAU, r = near ? 3 : 7 + Math.random() * 4, x = h.x + Math.sin(an) * r, z = h.z + Math.cos(an) * r; if (g.grid.solid(x, z) || g.grid.tile(x, z) !== T.FLOOR || g.d.roomAt[g.grid.idx(x, z)] !== this.room) continue; const s = Math.hypot(x - this.x, z - this.z) + Math.random() * 4; if (s > bs) { bs = s; best = { x, z }; } } this.x = best.x; this.z = best.z; puff(); g.sound('ghost', 0.7, 1.2, this.x, this.z); this.rot = Math.atan2(h.x - this.x, h.z - this.z);
  }

  update(real: number): void {
    const dt = real * (1 - Math.max(this.lag, this.sand));
    const g = this.g, h = g.hero, A = this.actor, R = A.root; const d = this.dist(); this.lastHurt += dt;
    if (this.gone) { this.dead += dt; A.sway?.(0, 0); A.update(dt); this.swingT = 0; this.blade(dt); if (this.dead > (this.boss ? 1.4 : 0.9)) A.u.uDis.value = Math.min(1, A.u.uDis.value + dt * (this.boss ? 0.55 : 0.9)); this.shift(dt); return; }
    // Loin du héros : ni animation ni décision, pour garder un jeu fluide.
    const cell = g.grid.idx(this.x, this.z), lit = this.def.phase || cell < 0 || g.world.seen[cell] > 0; R.visible = d < 24 && !!lit; if (d > 30 && !this.boss) { A.root.visible = false; return; }
    this.barT = Math.max(0, this.barT - dt); if (this.heat > 0) this.heat = Math.max(0, this.heat - this.max * 0.04 * dt); this.dodgeCd -= dt; this.blockT -= dt; if (this.affix) this.power2(dt, d); for (let i = 0; i < this.cds.length; i++) this.cds[i] -= dt * (this.frozen > 0 ? (this.boss ? 0.7 : 0) : 1); if (this.bal?.tick(dt)) { this.stunT = 0; this.rise(); }
    if (this.burn > 0) { this.burn -= dt; this.burnTick -= dt; if (Math.random() < dt * 22) g.fx.burst(this.x, this.h * 0.45, this.z, { n: 1, color: 0xffa040, color2: 0xff3a10, speed: 0.8, up: 2.6, life: 0.55, size: 0.22, grav: -2, spread: this.r * 0.7 }); if (this.burnTick <= 0) { this.burnTick = 0.5; const b = Math.max(1, Math.round(this.burnD)); this.hp -= b; g.number(this.x, this.h * 0.7, this.z, b, 'burn'); this.barT = 3; if (this.bled()) return; } } else this.burnD = 0;
    if (this.frozen > 0) { this.frozen -= dt; A.u.uTint.value.set(0x80d0ff); A.u.uTintK.value = 0.75; if (this.frozen <= 0) { A.u.uTintK.value = this.affix ? 0.3 : 0; if (this.affix) A.u.uTint.value.set(this.affix.color); g.fx.shards(this.x, this.z, 0xa0e0ff, 7, 1, 0.18, 3); } if (!this.boss) { this.shift(dt); this.place(); return; } }
    if (this.stunT > 0) { this.stunT -= dt; const k = U(g.time * 4 + this.id); if (Math.random() < dt * 14) g.fx.burst(this.x + k[0] * 0.5, this.h + 0.1, this.z + k[1] * 0.5, { n: 1, color: 0xffe27a, speed: 0.2, life: 0.4, size: 0.16, grav: 0 }); }
    this.quoteT -= dt; this.t -= dt; const an = Math.atan2(h.x - this.x, h.z - this.z); const turn = (rate: number, to = an) => { this.rot += Math.max(-rate * dt, Math.min(rate * dt, wrap(to - this.rot))); }; let mx = 0, mz = 0, sp = 0;
    const los = !h.dead && d < 26 && (!!this.def.phase || g.grid.clear(this.x, this.z, h.x, h.z));
    switch (this.st) {
      case 'sleep': if (d < 3.4 && los) { this.wake(); g.alertRoom(this); } break;
      case 'idle': case 'patrol': {
        if (this.quiet > 0) this.quiet -= dt;
        const near = d < 2.6, front = Math.abs(wrap(an - this.rot)) < 1.25; if (los && this.quiet <= 0 && !h.dead && (near || (front && d < 10.5) || (d < 5.5))) { this.wake(); g.alertRoom(this); break; }
        if (this.st === 'idle') { if (this.t <= 0) { if (Math.random() < 0.6 && !this.boss) { const q = g.grid.free(this.home.x + (Math.random() - 0.5) * 7, this.home.z + (Math.random() - 0.5) * 7); if (g.grid.clear(this.x, this.z, q.x, q.z, true)) { this.goal = q; this.st = 'patrol'; this.t = 5; } else this.t = 1; } else { this.t = 1 + Math.random() * 3; } } }
        else if (this.goal) { const gx = this.goal.x - this.x, gz = this.goal.z - this.z, l = Math.hypot(gx, gz); if (l < 0.4 || this.t <= 0) { this.st = 'idle'; this.t = 1.5 + Math.random() * 3; } else { mx = gx / l; mz = gz / l; sp = this.def.speed * (this.quiet > 0 ? 0.95 : 0.38); turn(5, Math.atan2(gx, gz)); } } break;
      }
      case 'wake': turn(7); if (this.t <= 0) this.st = 'chase'; break;
      case 'chase': {
        if (g.state === 'cine') { // entrée en scène : il reste dans le cadre, te regarde et te défie
          turn(5); const was = this.hail; this.hail += dt; if (this.boss && was < 0.7 && this.hail >= 0.7) { A.act('Taunt', { time: 1.5 }); g.fx.ring(this.x, this.z, 4.5, this.def.tint ?? 0xffb060, 0.6); g.sound('heavy', 0.8, 0.7, this.x, this.z); g.shake(0.35); } break;
        }
        if (g.arena) { const v = g.arena.steer(this, dt); mx = v[0]; mz = v[1]; sp = v[2]; if (sp) turn(14, Math.atan2(mx, mz)); break; } if (h.dead) { this.st = 'idle'; this.t = 1; break; } if (this.def.id === 'voleur') { const v = this.flee(dt, d); mx = v[0]; mz = v[1]; sp = this.def.speed * v[2]; if (v[2]) turn(12, Math.atan2(mx, mz)); break; } this.lost = los ? 0 : this.lost + dt; if (this.lost > 9 && !this.boss && d > 14) { this.st = 'idle'; this.home = { x: this.x, z: this.z }; break; }
        const dg = !this.boss && this.def.poise < 100 ? g.combat.danger.get(cell) : undefined; if (dg !== undefined) { const e = g.escape(cell); if (e) { const l = Math.hypot(e.x - this.x, e.z - this.z) || 1; mx = (e.x - this.x) / l; mz = (e.z - this.z) / l; sp = this.def.speed * 1.45; turn(12, Math.atan2(mx, mz)); break; } }
        const a = this.pick(d, los); const melee = !this.def.ranged && !this.boss; if (a && (this.boss || g.token(this, !!a.melee))) { if (this.boss && g.bossCalm > 0) { /* temps mort après l'entrée en scène */ } else { this.begin(a); break; } }
        turn(this.boss ? 5 : 8); const best = Math.min(...this.def.atk.map(q => (q.melee && (q.phase ?? 0) <= this.phase ? q.max : 99))); let want = this.def.keep ?? Math.max(this.r + 0.55, (best > 90 ? 6 : best) * 0.78); this.sideT -= dt; if (this.sideT <= 0) { this.sideT = 1 + Math.random() * 1.8; this.side = Math.random() < 0.5 ? 1 : -1; } const waiting = melee && !this.def.phase && this.def.id !== 'golem' && g.crowded(this); if (waiting) want = Math.max(want, 3.6 + (this.id % 3) * 0.6);
        this.detour -= dt; if (los && this.detour <= 0) { const sn = Math.sin(an), cs = Math.cos(an); if (d > want + 0.5) { mx = sn; mz = cs; sp = this.def.speed; if (this.def.phase) { const w = Math.sin(g.time * 2.4 + this.id) * 0.5; mx += cs * w; mz -= sn * w; } } else if (d < want - 1.1 && (this.def.keep || waiting)) { mx = -sn; mz = -cs; sp = this.def.speed * 0.8; } else if (this.def.keep || waiting || this.boss) { mx = cs * this.side; mz = -sn * this.side; sp = this.def.speed * (this.boss ? 0.35 : 0.45); }
          if (sp && !this.def.phase && g.grid.tile(this.x + mx * 1.1, this.z + mz * 1.1) !== T.FLOOR) { const w = d > want + 0.5 ? this.path() : null; if (w) { mx = w[0]; mz = w[1]; } else { this.side *= -1; this.sideT = 1.2; sp = 0; } } }
        else { const w = this.def.phase ? [Math.sin(an), Math.cos(an)] : this.path(); if (w) { mx = w[0]; mz = w[1]; sp = this.def.speed; if (d > 4) turn(9, Math.atan2(mx, mz)); } } break;
      }
      case 'wind': {
        const a = this.atk!; const lock = this.wind * (a.proj || this.boss ? 0.28 : 0.38); if (!this.locked) { turn(a.proj ? 8 : this.boss ? 3.4 : 4.5); if (this.t <= lock) this.locked = true; } if (this.tel && a.at !== 'target') { const [x, z] = this.center(a); this.tel.mesh.position.x = x; this.tel.mesh.position.z = z; this.tel.mesh.rotation.y = this.rot; }
        if (a.parry && !this.glint && this.t < 0.24) { this.glint = true; const px = this.x + Math.sin(this.rot) * 0.5, pz = this.z + Math.cos(this.rot) * 0.5; g.fx.burst(px, this.h * 0.75, pz, { n: 5, color: 0xfff2c0, speed: 1.6, life: 0.22, size: 0.3, grav: 0 }); if (d < 9) g.sound('warn', 0.35, 1.2, this.x, this.z); }
        if (a.leap) { const L = Math.min(0.42, this.wind * 0.5), k = 1 - this.t / L; if (k > 0) { const e = Math.min(1, k), q = g.grid.solid(this.tx, this.tz) ? 0.9 : 1; const px = this.sx + (this.tx - this.sx) * e * q, pz = this.sz + (this.tz - this.sz) * e * q; g.grid.move(this, this.r, px - this.x, pz - this.z); this.y = Math.sin(e * Math.PI) * 1.9; } }
        if (this.t <= 0) { this.y = 0; this.strike(); } break;
      }
      case 'act': {
        const a = this.atk; if (!a) { this.st = 'chase'; break; } const D = a.dmg * this.dmgK;
        if (this.rep > 0) { mx = Math.sin(an); mz = Math.cos(an); sp = 5; this.repT -= dt; if (this.repT <= 0) { this.repT = a.gap ?? 0.5; g.fx.slash(this.x, 1, this.z, this.rot, a.r ?? 3, 6.2, 0xffc080, 0.4, 1, 0, 0.7); g.sound('heavy', 0.7, 1, this.x, this.z); if (d < (a.r ?? 3) + 0.3) g.hero.hurt(D, { x: this.x, z: this.z, knock: 7, foe: this }); this.rep--; if (this.rep > 0) { this.tel = g.fx.telegraph('circle', this.x, this.z, 0, a.r ?? 3, 0, this.repT); } } if (this.tel) this.tel.mesh.position.set(this.x, 0.05, this.z); }
        else if (a.lunge) { const T0 = a.lunge > 3 ? 0.34 : 0.16; if (d > this.r + 0.5) g.grid.move(this, this.r, Math.sin(this.rot) * (a.lunge / T0) * dt, Math.cos(this.rot) * (a.lunge / T0) * dt); if (!this.struck && a.shape === 'line') { const f = (h.x - this.sx) * Math.sin(this.rot) + (h.z - this.sz) * Math.cos(this.rot), prog = Math.hypot(this.x - this.sx, this.z - this.sz) + this.r + 0.9; if (f < prog && inShape('line', this.sx, this.sz, this.rot, a.r ?? 5, (a.w ?? 1.5) / 2, h.x, h.z, 0.4)) { this.struck = true; const r = h.hurt(D, { x: this.x, z: this.z, knock: a.knock ?? 6, foe: this, parry: a.parry }); this.land(r); } } if (Math.random() < 0.5) g.fx.burst(this.x, 0.2, this.z, { n: 1, color: 0x6a5e50, speed: 1, life: 0.6, size: 0.6, grav: -0.3, add: false }); }
        if (this.st === 'act' && this.t <= 0) { this.st = 'rec'; this.t = a.rec; this.rep = 0; } break;
      }
      case 'rec': if (this.t <= 0) { this.st = 'chase'; this.token = false; this.atk = null; } else if (this.t < 0.25) turn(5); break;
      case 'stun': if (this.t <= 0 && this.stunT <= 0) { this.st = 'chase'; this.token = false; } break;
      default: break;
    }
    if (this.st === 'dead') return; // renvoi de coup mortel pendant l'attaque
    { // vitesse progressive : un corps lourd met plus de temps à partir et à s'arrêter
      const l = Math.hypot(mx, mz) || 1, k = sp > 0 ? sp * this.speedK * (this.frozen > 0 ? 0.65 : 1) : 0, w = this.stunned || this.st === 'wind' && !k ? 0.05 : this.boss || this.def.id === 'golem' ? 0.16 : 0.09, e = 1 - Math.exp(-dt / w); this.ux += ((mx / l) * k - this.ux) * e; this.uz += ((mz / l) * k - this.uz) * e; this.pace = Math.hypot(this.ux, this.uz);
      if (this.pace > 0.06) {
        const x0 = this.x, z0 = this.z; g.grid.move(this, this.def.phase ? 0.3 : this.r * 0.8, this.ux * dt, this.uz * dt, this.def.phase);
        // Il pousse contre un meuble sans avancer : il passe par le chemin calculé pendant une seconde.
        if (sp > 0.5 && Math.hypot(this.x - x0, this.z - z0) < this.pace * dt * 0.35) { this.jam += dt; if (this.jam > 0.3) { this.jam = 0; this.detour = 1; } } else this.jam = Math.max(0, this.jam - dt);
      } else this.pace = this.ux = this.uz = 0;
    }
    if (!this.busyAnim()) {
      if (this.pace < 0.35) A.base(this.def.idle, { fade: 0.2 });
      else if (A.loco) A.loco(this.pace, wrap(Math.atan2(this.ux, this.uz) - this.rot), this.def.run, this.def.walk, 0.18);
      else { const run = this.pace > this.def.speed * 0.6, back = Math.cos(Math.atan2(this.ux, this.uz) - this.rot) < -0.3; A.base(back ? 'Walking_Backwards' : run ? this.def.run : this.def.walk, { fade: 0.18, speed: Math.max(0.6, this.pace / (run ? 4.6 : 1.9)) / (this.def.look.scale || 1) }); }
    }
    { const c = Math.cos(this.rot), n = Math.sin(this.rot); A.sway?.(this.ux * c - this.uz * n, this.ux * n + this.uz * c); }
    if (this.pace > 2.5 && this.def.id.startsWith('golem')) { this.step -= dt; if (this.step <= 0) { this.step = 0.49; g.sound('step', 0.8, 0.5, this.x, this.z); g.shakeAt(this.x, this.z, 0.12); } }
    this.shift(dt); this.place(); A.update(dt); this.blade(dt);
  }
  /** Pose du pied : les plus lourds soulèvent la poussière. */
  private foot(i: number): void {
    const g = this.g; if (this.pace < 1.2 || !this.actor.root.visible) return; const big = this.boss || this.r > 0.7; if (!big && this.dist() > 9) return; const o = i ? -0.18 : 0.18, x = this.x + Math.cos(this.rot) * o, z = this.z - Math.sin(this.rot) * o;
    g.sound('step', big ? 0.5 : 0.07, big ? 0.6 : 0.8 + Math.random() * 0.3, this.x, this.z); if (big || this.pace > 3) g.fx.burst(x, 0.08, z, { n: big ? 4 : 1, color: 0x7a6e5e, speed: big ? 1.1 : 0.4, life: 0.45, size: big ? 0.5 : 0.24, grav: -0.25, spread: 0.1, add: false }); if (this.boss && this.dist() < 9) g.shakeAt(this.x, this.z, 0.05);
  }
  private blade(dt: number): void {
    const t = this.trail; if (!t) return; this.swingT -= dt; if (this.swingT > 0 && this.actor.root.visible && this.actor.blade!('r', BA, BT)) { t.color(this.boss ? 0xffa860 : 0xb8b0a0, this.boss ? 1.2 : 0.8); t.push(BA, BT, dt); } else t.cut(); t.update(dt);
  }
  private busyAnim(): boolean { return this.st === 'sleep'; }
  private shift(dt: number): void { const v = Math.hypot(this.vx, this.vz); if (v < 0.05) { this.vx = this.vz = 0; return; } this.g.grid.move(this, this.r * 0.8, this.vx * dt, this.vz * dt, this.def.phase); const k = Math.exp(-dt * 7); this.vx *= k; this.vz *= k; }
  private place(): void { const R = this.actor.root; R.position.set(this.x, this.y, this.z); R.rotation.y = this.rot; }
  /** Direction du prochain pas le long du champ de distances vers le héros. */
  private path(): [number, number] | null {
    const g = this.g, F = g.field, w = g.d.w, c = g.grid.idx(this.x, this.z); if (c < 0) return null; const x = c % w, y = (c / w) | 0; let b = F[c] < 0 ? 1e9 : F[c], bx = -1, by = -1;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const i = (y + v) * w + x + u, q = F[i]; if (q === undefined || q < 0 || g.grid.gates.has(i)) continue; if (u && v && (F[y * w + x + u] < 0 || F[(y + v) * w + x] < 0)) continue; const s = q + (g.combat.danger.has(i) && this.def.poise < 100 ? 30 : 0) + (u && v ? 0.4 : 0); if (s < b) { b = s; bx = x + u; by = y + v; } }
    if (bx < 0) return null; const dx = mid(bx) - this.x, dz = mid(by) - this.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l];
  }
  /** Trop près des maisons : il lâche l'affaire et rentre chez lui. */
  quiet = 0; calm(): void { if (this.st !== 'chase' && this.st !== 'idle' && this.st !== 'patrol') return; this.quiet = 6; this.goal = { ...this.home }; this.st = 'patrol'; this.t = 14; }
  get removable(): boolean { return this.gone && this.actor.u.uDis.value >= 1; }
  dispose(): void { this.trail?.dispose(); this.tel?.end(); this.actor.dispose(); }
}
const U = (a: number): [number, number] => [Math.sin(a), Math.cos(a)];
export { AFFIXES, CELL };
