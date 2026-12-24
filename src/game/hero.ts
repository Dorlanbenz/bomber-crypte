import { civil } from '../story/save.ts';
import * as THREE from 'three';
import { T } from '../core/dungeon.ts';
import { baseOf, HEROES, SKILLS, type Style, legendOf } from '../data/items.ts';
import { Model, type LookDef } from '../render/model.ts';
import { orb, Trail } from '../render/fx.ts';
import { inShape, type Elem } from './combat.ts';
import { WEB_SLOW } from './webs.ts';
import type { Foe } from './foe.ts';
import { FURY, gainFury, unleash } from './fury.ts';
import type { Game } from './game.ts';

import { CAST } from '../story/cast.ts';
export const heroLook = (id: keyof typeof HEROES): LookDef => { const h = HEROES[id]; return { char: h.char, scale: 0.82, head: 0.74, hide: h.hide ? new RegExp(h.hide) : undefined }; };
export interface Hurt { x: number; z: number; knock?: number; foe?: Foe | null; parry?: boolean; shot?: boolean; pure?: boolean; }
export type HurtResult = 'none' | 'hit' | 'parried' | 'blocked' | 'dodged';
type St = 'free' | 'atk' | 'dodge' | 'guard' | 'cast' | 'stun' | 'dead' | 'leap' | 'dash' | 'spin' | 'use' | 'charge';
interface Swing { anim: string; dur: number; wind: number; mult: number; r: number; half: number; step: number; heavy?: boolean; knock: number; }
const BA = new THREE.Vector3(), BT = new THREE.Vector3();
const S = (anim: string, dur: number, wind: number, mult: number, r: number, half: number, step: number, knock: number, heavy = false): Swing => ({ anim, dur, wind, mult, r, half, step, knock, heavy });
const MELEE: Partial<Record<Style, Swing[]>> = {
  sword: [S('1H_Melee_Attack_Slice_Diagonal', 0.42, 0.14, 1, 2.5, 1.1, 2.6, 3), S('1H_Melee_Attack_Slice_Horizontal', 0.42, 0.13, 1.05, 2.5, 1.2, 2.6, 3), S('1H_Melee_Attack_Chop', 0.6, 0.22, 1.65, 2.8, 0.9, 4, 8, true)],
  heavy: [S('2H_Melee_Attack_Slice', 0.74, 0.29, 1, 3.1, 1.35, 3, 6, true), S('2H_Melee_Attack_Spinning', 0.76, 0.3, 1.1, 3.1, 1.6, 3, 6, true), S('2H_Melee_Attack_Chop', 0.96, 0.4, 1.8, 3.3, 0.95, 4, 11, true)],
  dagger: [S('Dualwield_Melee_Attack_Slice', 0.28, 0.09, 0.85, 2.1, 0.95, 3, 1.5), S('Dualwield_Melee_Attack_Chop', 0.28, 0.09, 0.9, 2.1, 0.95, 3, 1.5), S('Dualwield_Melee_Attack_Slice', 0.4, 0.14, 1.6, 2.4, 1.1, 5, 4)],
};
/** Coup chargé : temps de charge, puis le geste qui part quand on relâche. */
const LOAD: Partial<Record<Style, { t: number; s: Swing }>> = {
  sword: { t: 0.6, s: S('1H_Melee_Attack_Chop', 0.6, 0.07, 3.1, 3.1, 1.15, 6, 12, true) }, heavy: { t: 0.85, s: S('2H_Melee_Attack_Chop', 0.8, 0.08, 3.4, 3.7, 1.2, 6, 15, true) }, dagger: { t: 0.45, s: S('Dualwield_Melee_Attack_Slice', 0.44, 0.06, 2.9, 2.7, 1.2, 8, 7, true) },
};
/** Coup d'élan, dans la foulée d'une esquive. */
const LUNGE: Partial<Record<Style, Swing>> = {
  sword: S('1H_Melee_Attack_Stab', 0.44, 0.09, 1.5, 3, 0.7, 8, 6), heavy: S('2H_Melee_Attack_Spinning', 0.72, 0.2, 1.5, 3.3, 1.8, 6, 9, true), dagger: S('1H_Melee_Attack_Stab', 0.32, 0.07, 1.45, 2.6, 0.8, 9, 3),
};
const SHOT: Partial<Record<Style, { dur: number; wind: number; anim: string }>> = {
  bolt: { dur: 0.42, wind: 0.06, anim: '1H_Ranged_Shoot' }, cannon: { dur: 0.85, wind: 0.12, anim: '2H_Ranged_Shoot' }, staff: { dur: 0.55, wind: 0.16, anim: 'Spellcast_Shoot' }, wand: { dur: 0.28, wind: 0.07, anim: 'Spellcast_Shoot' }, tome: { dur: 0.6, wind: 0.18, anim: 'Spellcast_Shoot' },
};
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const isMelee = (s: Style): boolean => s in MELEE;

export class Hero {
  g: Game; m: Model; trail: Trail[]; private run0 = false; ux = 0; uz = 0; x = 0; z = 0; y = 0; rot = 0; vx = 0; vz = 0; st: St = 'free'; t = 0; dead = false; counter = 0; perfect = 0; inv = 0; guardBar = 100; charges = 1; dodgeT = 0; bombT = 0; cds: Record<string, number> = {}; buff = { t: 0, dmg: 0, armor: 0 }; chillT = 0; shield = 0;
  kx = 0; kz = 0; private combo = 0; private comboT = 0; private sw: Swing | null = null; private dur = 0; private wind = 0; private fired = false; private dx = 0; private dz = 1; private dashHit = new Set<Foe>(); private aimT = 0; private perfDone = false; private lx = 0; private lz = 0; private sx = 0; private sz = 0; private next = 0; private n = 0; private done: (() => void) | null = null; private stepT = 0; private hazT = 0; private hold = false; private guardUp = false; private load = 0; private dodged = 0; private pow = 1; lastFoe: Foe | null = null; idleT = 0; private slot = -1;
  constructor(g: Game) { this.g = g; const plain = g.run.story && civil(g.run.story) ? CAST.zero.look : undefined; this.trail = [new Trail(g.eng.scene), new Trail(g.eng.scene)]; const h = HEROES[g.run.hero]; this.m = new Model(plain ?? { char: h.char, scale: 0.82, head: 0.74, hide: h.hide ? new RegExp(h.hide) : undefined }); this.equip(); g.eng.scene.add(this.m.root); this.m.onStep = i => this.foot(i); this.charges = g.sheet.dodges; }

  get style(): Style { return baseOf(this.g.run.weapons[this.g.run.cur]!).style; }
  equip(): void { const st = this.g.run.story; if (st && civil(st)) { this.m.hold('r', null); this.m.hold('l', null); return; } const w = this.g.run.weapons[this.g.run.cur]!, b = baseOf(w), s = b.scale ?? 1, L = legendOf(w)?.color; this.m.hold('r', b.style === 'tome' ? null : b.model, s, L); if (b.shield) this.m.hold('l', b.shield, s); else this.m.hold('l', b.style === 'dagger' || b.style === 'tome' ? b.model : null, s, L); }
  /** Petites braises qui tombent d'une arme légendaire. */
  ember(color: number): void { const s = this.style === 'tome' ? 'l' : 'r', k = Math.random(); if (this.m.blade(s, BA, BT)) BA.lerp(BT, k); else BA.set(this.x + Math.sin(this.rot) * 0.5, 1.1, this.z + Math.cos(this.rot) * 0.5); this.g.fx.burst(BA.x, BA.y, BA.z, { n: 1, color, speed: 0.4, up: 0.5, life: 0.6, size: 0.09, grav: -0.4, spread: 0.08 }); }
  /** Rend le corps au récit : plus aucune attaque, garde ou esquive en cours. */
  calm(): void { this.place(this.x, this.z, this.rot); this.m.root.visible = true; }
  place(x: number, z: number, rot: number): void { this.x = x; this.z = z; this.rot = rot; this.y = 0; this.kx = this.kz = this.vx = this.vz = 0; this.st = this.dead ? 'dead' : 'free'; this.m.root.position.set(x, 0, z); this.m.root.rotation.y = rot; }

  heal(n: number, quiet = false): void { const r = this.g.run, b = r.hp; r.hp = Math.min(this.g.sheet.maxHp, r.hp + n); if (!quiet && r.hp - b >= 1) { this.g.number(this.x, 2.1, this.z, Math.round(r.hp - b), 'heal'); this.g.fx.burst(this.x, 0.6, this.z, { n: 14, color: 0x80ff9a, speed: 1.4, up: 2.6, life: 0.8, size: 0.13, grav: -1, spread: 0.5 }); } }
  mana(n: number): void { this.g.run.mp = Math.min(this.g.sheet.maxMp, this.g.run.mp + n); }
  chill(t: number): void { this.chillT = Math.max(this.chillT, t); }

  hurt(dmg: number, o: Hurt): HurtResult {
    const g = this.g; if (this.dead || g.state !== 'play' || this.st === 'leap' || this.st === 'dash' && !o.pure) return 'none';
    if (this.st === 'dodge' && this.t < 0.3 && !o.pure) { if (!this.perfDone && this.t < 0.24) { this.perfDone = true; this.perfect = 2.5; g.anime.open(o.foe && !o.foe.gone ? o.foe : null); g.run.stats.perfects++; g.extra.count('perfects'); g.slow(0.9, 0.35); g.sound('perfect'); gainFury(g, 8); g.pop(this.x, 2.3, this.z, 'ESQUIVE PARFAITE', 'perfect'); g.fx.ring(this.x, this.z, 2, 0x9adcff, 0.5); this.mana(6); g.duos.perfect(); if (g.sheet.chainBomb) g.combat.bomb(this.sx, this.sz, 1 + g.sheet.bombRange, this.bombDmg() * 0.6, false, 0.7); } return 'dodged'; }
    if (this.inv > 0 && !o.pure) return 'none'; const front = Math.abs(wrap(Math.atan2(o.x - this.x, o.z - this.z) - this.rot)) < 1.75;
    if (this.st === 'guard' && this.guardUp && front && !o.pure) {
      if (this.t < 0.22 && o.parry) { this.parried(o); return 'parried'; }
      if (g.run.hero === 'chevalier') { const k = o.parry ? 0.15 : 0.4; this.guardBar -= o.parry ? 26 : 45; g.sound('block', 1, 0.9 + Math.random() * 0.2); this.m.act('Block_Hit', { time: 0.3, upper: true }); g.fx.burst(this.x + Math.sin(this.rot) * 0.6, 1.1, this.z + Math.cos(this.rot) * 0.6, { n: 12, color: 0xffe0a0, speed: 5, life: 0.3, size: 0.09 }); g.shake(0.2); this.lose(dmg * k); this.shove(o, 4); if (this.guardBar <= 0) { this.guardBar = 40; this.go('stun', 0.9); this.m.act('Hit_B', { time: 0.9 }); g.pop(this.x, 2.3, this.z, 'GARDE BRISÉE', 'bad'); g.sound('break', 0.8); } return 'blocked'; }
    }
    if (g.sheet.thorns && o.foe && !o.foe.gone && !o.shot) o.foe.hurt(dmg * g.sheet.thorns, { quiet: true, src: 'skill' });
    this.lose(dmg); this.shove(o, o.knock ?? 4); this.inv = 0.5; g.sound('hurt', 0.9, 0.95 + Math.random() * 0.1); g.shake(Math.min(0.6, 0.2 + dmg / 60)); g.eng.hurt = 1; g.stop(0.05); g.streak = 0; g.fx.burst(this.x, 1.1, this.z, { n: 12, color: 0xff5040, speed: 4, up: 2, life: 0.4, size: 0.1 });
    if (this.dead) return 'hit'; if ((dmg > g.sheet.maxHp * 0.09 || o.knock! > 6) && this.st !== 'spin' && this.st !== 'cast' && !(this.st === 'atk' && this.sw?.heavy && dmg < g.sheet.maxHp * 0.2)) { this.go('stun', 0.26); this.m.act('Hit_A', { time: 0.32 }); } return 'hit';
  }
  private lose(d: number): void {
    const g = this.g, r = g.run; if (g.god) return; let k = d * g.extra.hurtK() * (1 - Math.min(0.7, g.sheet.armor + (this.buff.t > 0 ? this.buff.armor : 0))); if (k < 1) k = 1; k = Math.round(k); r.stats.taken += k; r.hp -= k; g.extra.bossHits++; g.number(this.x, 1.9, this.z, k, 'hero');
    if (g.tuto && r.hp < g.sheet.maxHp * 0.15) { r.hp = Math.round(g.sheet.maxHp * 0.7); this.inv = 1.5; g.fx.pillar(this.x, this.z, 1.2, 5, 0x8be58b, 0.9); g.pop(this.x, 2.4, this.z, 'ON REPREND', 'heal'); } if (r.hp <= 0) { if (g.revive()) { r.hp = Math.round(g.sheet.maxHp * 0.5); this.inv = 2.5; g.slow(1.2, 0.3); g.fx.pillar(this.x, this.z, 1.4, 5, 0xffb040, 1.2); g.combat.boom(this.x, this.z, 4, this.g.dmg(2), { color: 0xffb040, cells: false }); g.pop(this.x, 2.4, this.z, 'RENAISSANCE', 'counter'); return; } r.hp = 0; this.dead = true; this.st = 'dead'; this.m.act('Death_A', { hold: true }); g.sound('die'); g.heroDied(); }
  }
  private shove(o: { x: number; z: number }, k: number): void { const dx = this.x - o.x, dz = this.z - o.z, l = Math.hypot(dx, dz) || 1; this.kx += (dx / l) * k * 1.5; this.kz += (dz / l) * k * 1.5; const c = Math.cos(this.rot), n = Math.sin(this.rot), p = Math.min(11, 3 + k) / l; this.m.kick((dx * c - dz * n) * p, (dx * n + dz * c) * p, 1); }
  private parried(o: Hurt): void { const g = this.g; g.run.stats.parries++; g.tale?.deed('parries'); g.anime.open(o.foe && !o.shot && !o.foe.gone ? o.foe : null); g.extra.count('parries'); gainFury(g, 9); g.duos.parry(); this.inv = 0.4; this.counter = 1.9; this.mana(8); this.t = 0; this.guardBar = Math.min(100, this.guardBar + 30); g.sound('parry'); g.stop(0.08); g.slow(0.35, 0.4); g.shake(0.3); const x = this.x + Math.sin(this.rot) * 0.7, z = this.z + Math.cos(this.rot) * 0.7; g.fx.burst(x, 1.2, z, { n: 26, color: 0xfff0c0, color2: 0xffa030, speed: 8, up: 2, life: 0.4, size: 0.1 }); g.eng.flash(new THREE.Vector3(x, 1.6, z), 0xffe0a0, 50, 7, 0.25); g.pop(this.x, 2.3, this.z, 'PARADE', 'counter'); this.m.act('Block_Attack', { time: 0.35, upper: true }); g.anime.shock(); if (o.foe && !o.shot) { o.foe.stun(1.7, true); this.lastFoe = o.foe; g.anime.parry(o.foe); } }

  private go(s: St, d: number): void { this.st = s; this.t = 0; this.dur = d; this.fired = false; this.done = null; this.y = 0; this.guardUp = false; this.load = 0; }
  bombDmg(): number { const g = this.g; return (58 + g.run.lvl * 5) * (1 + 0.35 * (g.run.level + 5 * (g.run.loop ?? 0))) * (1 + g.sheet.bomb); }
  private speed(): number { const g = this.g; if (g.arena) return g.arena.speed(); let v = g.sheet.move * (g.ride?.vite ?? 1); if (this.chillT > 0) v *= 0.62; if (this.g.webs.stuck) v *= WEB_SLOW; if (g.grid.tile(this.x, this.z) === T.HAZARD && (g.def.hazard === 'water' || g.def.hazard === 'deep')) v *= 0.68; return v; }

  update(dt: number): void {
    const g = this.g, I = g.input, R = g.run, sh = g.sheet; this.t += dt; this.inv -= dt; this.counter -= dt; this.perfect -= dt; this.buff.t -= dt; this.chillT -= dt; this.aimT -= dt; this.comboT -= dt; this.dodged -= dt; for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    if (this.dead) { this.m.sway(0, 0); this.m.update(dt); this.blades(dt); return; }
    this.heal(sh.hpRegen * dt, true); this.mana(sh.mpRegen * dt); if (this.st !== 'guard') this.guardBar = Math.min(100, this.guardBar + dt * 22);
    if (this.charges < sh.dodges) { this.dodgeT += dt; if (this.dodgeT >= 0.85) { this.dodgeT = 0; this.charges++; } } if (R.bombs < sh.maxBombs) { this.bombT += dt * (1 + sh.cdr); if (this.bombT >= 8) { this.bombT = 0; R.bombs++; g.sound('ui', 0.5, 0.7); } }
    const m = I.move, sy = Math.sin(g.yaw), cy = Math.cos(g.yaw); let wx = m.x * cy - m.y * sy, wz = -m.x * sy - m.y * cy; const wl = Math.hypot(wx, wz), moving = wl > 0.15; if (wl > 1) { wx /= wl; wz /= wl; } if (g.state !== 'play') { wx = wz = 0; }
    const A = g.aim, ax = A.x - this.x, az = A.z - this.z, aim = Math.hypot(ax, az) > 0.3 ? Math.atan2(ax, az) : this.rot; let mv = 0, face = this.rot, rate = 14;
    if (g.state === 'play') this.act(aim, wx, wz, moving); if (g.ride?.on && (this.st !== 'free' || this.dead)) g.ride.descend();
    switch (this.st) {
      case 'free': mv = 1; if (this.aimT > 0) face = aim; else if (moving) face = Math.atan2(wx, wz); break;
      case 'atk': { const s = this.sw, k = 1 + sh.atk; if (s) { mv = 0.32; if (this.t < this.wind) face = this.aimAt(aim); else if (this.t < this.wind + 0.12) g.grid.move(this, 0.4, Math.sin(this.rot) * s.step * dt * 2, Math.cos(this.rot) * s.step * dt * 2); rate = 26; } else { mv = 0.62; face = aim; rate = 26; } if (!this.fired && this.t >= this.wind) { this.fired = true; if (s) this.slash(s); else this.fire(aim); } if (this.t >= this.dur) { this.st = 'free'; this.comboT = 0.45; this.load = 0; void k; } break; }
      case 'dodge': { const v = 13.5 * (1 - Math.min(1, this.t / 0.42) * 0.62); g.grid.move(this, 0.4, this.dx * v * dt, this.dz * v * dt); if (Math.random() < 0.6) g.fx.burst(this.x, 0.25, this.z, { n: 1, color: 0x8a7c68, speed: 0.6, life: 0.5, size: 0.45, grav: -0.3, add: false }); face = Math.atan2(this.dx, this.dz); rate = 30; if (this.t >= 0.36) { this.st = 'free'; this.dodged = 0.2; } break; }
      case 'guard': { face = aim; rate = 22; mv = R.hero === 'chevalier' ? 0.42 : 0.2; this.guardBar -= 0; if (R.hero === 'chevalier') { if (!I.held('guard') && this.t > 0.22) { this.st = 'free'; this.m.release(); } } else { if (this.t > 0.34) this.guardUp = false; if (this.t > 0.55) { this.st = 'free'; this.m.release(); } } break; }
      case 'charge': {
        const L = LOAD[this.style], was = this.load; face = aim; rate = 16; mv = 0.42; this.aimT = 0.4; if (!L) { this.st = 'free'; this.m.release(); break; } this.load = Math.min(1, this.t * (1 + sh.atk) / L.t); const c = 0xffb050;
        if (Math.random() < dt * 34) { const a = Math.random() * 6.28, d = 0.9 + Math.random() * 0.5; g.fx.burst(this.x + Math.sin(a) * d, 0.3 + Math.random() * 1.3, this.z + Math.cos(a) * d, { n: 1, color: this.load < 1 ? 0xffe0a0 : c, speed: 2.4, life: 0.32, size: 0.12, grav: 0, dir: { x: -Math.sin(a), z: -Math.cos(a) }, cone: 0.1 }); }
        if (was < 1 && this.load >= 1) { this.m.keep(); g.sound('perfect', 0.5, 1.5); g.fx.ring(this.x, this.z, 1.5, c, 0.35); g.fx.burst(this.x, 1.3, this.z, { n: 14, color: c, speed: 3.4, life: 0.35, size: 0.11 }); }
        if (!I.held('attack') || this.t > L.t / (1 + sh.atk) + 0.9) { if (this.load < 0.3) { this.st = 'free'; this.load = 0; this.m.release(); } else { const s = L.s, k = this.load, q = this.load; this.go('atk', s.dur / (1 + sh.atk)); this.load = q; this.combo = 2; this.sw = k >= 1 ? s : { ...s, mult: 1 + (s.mult - 1) * k * 0.6, r: s.r - 0.4, knock: s.knock * k }; this.wind = s.wind; g.sound('swing', 0.9, 0.6); } } break;
      }
      case 'cast': face = aim; rate = 20; mv = 0.25; if (!this.fired && this.t >= this.wind) { this.fired = true; this.done?.(); } if (this.t >= this.dur) this.st = 'free'; break;
      case 'leap': { const k = Math.min(1, this.t / this.dur); const px = this.sx + (this.lx - this.sx) * k, pz = this.sz + (this.lz - this.sz) * k; g.grid.move(this, 0.4, px - this.x, pz - this.z); this.y = Math.sin(k * Math.PI) * 2.6; if (k >= 1) { this.y = 0; const f = this.done; this.st = 'free'; this.inv = 0.4; f?.(); } break; }
      case 'dash': { const v = 21; const hit = g.grid.move(this, 0.4, this.dx * v * dt, this.dz * v * dt); g.fx.burst(this.x, 0.8, this.z, { n: 2, color: 0x9ac0ff, speed: 0.8, life: 0.35, size: 0.3, grav: 0, spread: 0.5 }); for (const f of g.foes) if (!f.gone && !this.dashHit.has(f) && Math.hypot(f.x - this.x, f.z - this.z) < f.r + 1.05) { this.dashHit.add(f); f.hurt(this.lx, { src: 'skill', heavy: true, stun: f.boss ? 0 : 1.2, knock: 9, ox: this.x - this.dx, oz: this.z - this.dz }); g.shake(0.35); g.sound('slam', 0.8, 1.2); } if (hit) g.combat.crush(Math.floor((this.x + this.dx) / 2), Math.floor((this.z + this.dz) / 2)); g.things.blast(this.x, this.z, 0.9); if (this.t >= this.dur) { this.st = 'free'; this.inv = 0.2; this.m.release(); } break; }
      case 'spin': { mv = 0.85; this.next -= dt; this.inv = Math.max(this.inv, 0); if (this.next <= 0 && this.n > 0) { this.next = 0.2; this.n--; g.fx.slash(this.x, 1, this.z, this.rot + this.n, 2.9, 6.2, 0xcfe0ff, 0.26, 1, 0, 0.6); g.sound('swing', 0.7, 0.8 + Math.random() * 0.3); for (const f of g.foes) if (!f.gone && Math.hypot(f.x - this.x, f.z - this.z) < 2.9 + f.r * 0.6) f.hurt(this.lx * g.rnd(), { src: 'melee', knock: 3 }); g.things.blast(this.x, this.z, 2.2); } this.m.inner.rotation.y += dt * 17; if (this.n <= 0 && this.next <= 0) { this.st = 'free'; this.m.inner.rotation.y = 0; this.m.release(); } break; }
      case 'use': if (this.t >= this.dur) this.st = 'free'; break;
      case 'stun': if (this.t >= this.dur) this.st = 'free'; break;
      default: break;
    }
    if (this.st !== 'spin') this.m.inner.rotation.y = 0;
    const da = wrap(face - this.rot); this.rot += Math.max(-rate * dt, Math.min(rate * dt, da)); const v = this.speed() * mv; const px = this.x, pz = this.z; { const go = moving && mv ? v : 0, k = 1 - Math.exp(-dt / (go ? 0.045 : 0.06)); const was = Math.hypot(this.ux, this.uz); if (this.st === 'dodge' || this.st === 'dash') { this.ux = this.dx * v; this.uz = this.dz * v; } else { this.ux += (wx * go - this.ux) * k; this.uz += (wz * go - this.uz) * k; if (was > 0.05) g.grid.move(this, 0.38, this.ux * dt, this.uz * dt); if (!moving && this.run0 && was > 3.5) g.fx.burst(this.x + this.ux * 0.05, 0.12, this.z + this.uz * 0.05, { n: 4, color: 0x8a7c68, speed: 1.4, life: 0.45, size: 0.4, grav: -0.2, spread: 0.3, add: false, dir: { x: this.ux / was, z: this.uz / was }, cone: 0.5 }); this.run0 = moving; } } if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) { g.grid.move(this, 0.38, this.kx * dt, this.kz * dt); const e = Math.exp(-dt * 8); this.kx *= e; this.kz *= e; } g.grid.push(this, 0.38); const id = 1 / Math.max(dt, 1e-3); this.vx += ((this.x - px) * id - this.vx) * Math.min(1, dt * 10); this.vz += ((this.z - pz) * id - this.vz) * Math.min(1, dt * 10);
    this.ground(dt, moving && mv > 0.3); this.pose(Math.hypot(this.ux, this.uz), this.ux, this.uz); { const c = Math.cos(this.rot), s = Math.sin(this.rot), q = this.st === 'dodge' ? 0 : 1; this.m.sway((this.vx * c - this.vz * s) * q, (this.vx * s + this.vz * c) * q); }
    const R2 = this.m.root; R2.position.set(this.x, this.y + (g.ride?.on ? g.ride.haut : 0), this.z); R2.rotation.y = this.rot; const U = this.m.u; if (this.buff.t > 0) { U.uTint.value.set(0xffc060); U.uTintK.value = 0.22 + Math.sin(g.time * 6) * 0.08; } else if (this.st === 'charge') { U.uTint.value.set(0xffa040); U.uTintK.value = this.load < 1 ? this.load * 0.16 : 0.3 + Math.sin(g.time * 22) * 0.12; } else if (this.chillT > 0) { U.uTint.value.set(0x80d0ff); U.uTintK.value = 0.4; } else U.uTintK.value = 0; R2.visible = !(this.inv > 0.05 && this.inv < 0.5 && Math.floor(g.time * 22) % 2 === 0 && this.st !== 'dodge' && this.st !== 'dash'); this.m.update(dt); if (g.ride?.on) g.ride.tenir(R2); this.blades(dt);
  }

  private pose(v: number, wx: number, wz: number): void {
    if (this.g.ride?.on) { this.m.base('Idle', { fade: 0.15 }); return; }
    const st = this.style; if (this.st === 'guard') { if (v > 0.35) this.m.loco(v, wrap(Math.atan2(wx, wz) - this.rot), 'Running_A', 'Walking_A'); else this.m.base('Idle_Combat', { fade: 0.12 }); return; } if (this.st === 'dodge' || this.st === 'dash') return; if (v < 0.4) { this.m.base(st === 'heavy' ? '2H_Melee_Idle' : this.g.heat > 0.2 ? 'Idle_Combat' : 'Idle', { fade: 0.18 }); return; }
    this.m.loco(v, wrap(Math.atan2(wx, wz) - this.rot), 'Running_A', 'Walking_A');
  }
  /** Le pied touche le sol : bruit et poussière, calés sur l'animation. */
  private foot(i: number): void {
    const g = this.g, v = Math.hypot(this.ux, this.uz); if (v < 0.8 || this.y > 0.1) return; g.sound('step', 0.16 + v * 0.025, 0.9 + Math.random() * 0.25); if (v < 3) return; const s = i ? -0.16 : 0.16, c = Math.cos(this.rot), n = Math.sin(this.rot);
    g.fx.burst(this.x + c * s - n * 0.15, 0.08, this.z - n * s - c * 0.15, { n: 2, color: 0x7a6e5e, speed: 0.5, life: 0.42, size: 0.28, grav: -0.25, spread: 0.08, add: false });
  }
  /** La lame laisse un ruban pendant le coup. */
  private blades(dt: number): void {
    const on = this.st === 'atk' && !!this.sw && this.t > this.wind * 0.7 && this.t < this.wind + (this.sw.heavy ? 0.24 : 0.17) || this.st === 'spin'; const c = this.load >= 1 ? 0xffa040 : this.counter > 0 ? 0xffd070 : this.perfect > 0 ? 0x80d0ff : this.style === 'dagger' ? 0xffc890 : 0xd4e0ff;
    this.trail.forEach((t, i) => { if (on && this.m.blade(i ? 'l' : 'r', BA, BT) && !(i && this.style !== 'dagger')) { t.color(c, this.sw?.heavy ? 1.25 : 1); t.push(BA, BT, dt); } else t.cut(); t.update(dt); });
  }
  private ground(dt: number, walk: boolean): void {
    const g = this.g; const on = g.grid.tile(this.x, this.z) === T.HAZARD; if (!on || this.st === 'dodge' || this.st === 'leap') { this.hazT = Math.min(this.hazT, 0.12); return; }
    if (g.def.hazardDmg) { this.hazT -= dt; if (this.hazT <= 0) { this.hazT = 0.55; this.hurt(g.def.hazardDmg, { x: this.x, z: this.z, knock: 0, pure: true }); if (g.def.hazard === 'void') { const s = g.safe; g.fx.burst(this.x, 0.5, this.z, { n: 24, color: 0x9a7aff, speed: 4, up: 4, life: 0.7, size: 0.16 }); this.x = s.x; this.z = s.z; this.inv = 0.8; g.sound('ghost'); g.hint('vide', 'Le vide te rejette sur la terre ferme.'); } } } if (g.def.hazard === 'water' || g.def.hazard === 'deep' || g.def.hazard === 'poison') if (walk && Math.random() < dt * 14) g.fx.burst(this.x, 0.1, this.z, { n: 2, color: g.def.hazard === 'poison' ? 0x90d060 : 0x9ac0d0, speed: 1.6, up: 1.8, life: 0.4, size: 0.09 });
  }

  /** Lit les commandes et lance les actions. */
  private act(aim: number, wx: number, wz: number, moving: boolean): void {
    const g = this.g, I = g.input, R = g.run; const can = this.st === 'free' || this.st === 'guard' || this.st === 'charge', late = this.st === 'atk' && this.fired && this.t > this.wind + 0.05;
    if ((can || late || (this.st === 'atk' && !this.fired && this.t < this.wind * 0.6) || this.st === 'cast' && this.fired) && I.hit('dodge')) { if (this.charges > 0) { this.charges--; this.go('dodge', 0.36); this.sx = this.x; this.sz = this.z; this.perfDone = false; const a = moving ? Math.atan2(wx, wz) : this.rot; this.dx = Math.sin(a); this.dz = Math.cos(a); this.m.release(); this.m.act('Dodge_Forward', { time: 0.38, fade: 0.04 }); this.m.pop(-2.2); g.fx.burst(this.x, 0.12, this.z, { n: 9, color: 0x8a7c68, speed: 2.6, life: 0.55, size: 0.5, grav: -0.2, spread: 0.3, add: false }); g.sound('dodge', 0.7); return; } g.sound('no', 0.3); }
    if (can || late) { const ks = ['q', 'e', 'r', 'v'] as const; for (let i = 0; i < 4; i++) if (I.hit(ks[i], 220) && this.cast(i, aim)) return; }
    if ((can || late) && I.hit('fury')) { if ((R.fury ?? 0) < 100) { g.sound('no', 0.4); g.pop(this.x, 2.3, this.z, `Fureur ${Math.floor(R.fury ?? 0)} %`, 'miss'); } else { this.fury(); return; } }
    if ((can || late) && I.hit('bomb')) this.dropBomb();
    if (can) { if (I.hit('hp')) this.drink(0); if (I.hit('mp')) this.drink(1); if (I.hit('swap')) this.swap(); }
    if ((this.st === 'free' || this.st === 'charge' || late) && (I.hit('guard') || (R.hero === 'chevalier' && I.held('guard') && this.st === 'free'))) { this.go('guard', 0); this.guardUp = true; this.aimT = 0.6; this.m.act(R.hero === 'chevalier' && this.style === 'sword' ? 'Blocking' : 'Block', { hold: true, upper: true, fade: 0.05 }); g.sound('swing', 0.25, 1.6); return; }
    if ((this.st === 'free' || (late && this.t > this.dur * 0.72)) && (I.hit('attack', 240) || I.held('attack') && !LOAD[this.style])) this.attack();
    else if ((this.st === 'free' || (late && this.t > this.dur * 0.72)) && I.held('attack') && !g.arena) { this.go('charge', 0); this.m.cock(LOAD[this.style]!.s.anim, LOAD[this.style]!.t / (1 + g.sheet.atk)); g.sound('swing', 0.3, 0.5); }
  }
  /** Fureur : invulnérable pendant le geste, le monde ralentit, puis tout tombe. */
  private fury(): void {
    const g = this.g, f = FURY[g.run.hero]; g.run.fury = 0; this.inv = Math.max(this.inv, 2.2); this.m.release(); this.go('cast', 0.7); this.wind = 0.42; this.m.act(g.run.hero === 'mage' ? 'Spellcast_Raise' : g.run.hero === 'artificier' ? 'Throw' : 'Cheer', { time: 0.95, fade: 0.06 }); g.slow(0.75, 0.32); g.close(1.5); g.anime.fury(f.n, f.col); g.sound('roar', 0.8, 1.5); g.sound('cast', 0.9, 0.7); g.fx.pillar(this.x, this.z, 0.9, 6, f.col, 0.9); g.extra.count('furies'); this.done = () => unleash(g);
  }
  private attack(): void {
    const g = this.g, st = this.style, k = 1 + g.sheet.atk, M = MELEE[st]; this.aimT = 1.1; if (g.run.stats.kills > 2) g.hint('charge', M ? 'Garde l’attaque enfoncée, puis relâche : le coup chargé fait trois fois plus mal.' : 'Attaque juste après une esquive : le tir part plus fort.'); if (M && g.run.stats.kills > 9) g.hint('elan', 'Attaque juste après une esquive : tu portes un coup d’élan.');
    if (g.anime.pounce(this.rot, 9)) { this.dodged = 0; if (M) { this.combo = 2; const s = M[2]; this.go('atk', s.dur * 0.75 / k); this.sw = s; this.wind = s.wind * 0.45 / k; this.m.windup(s.anim, this.wind); return; } this.pow = 1.8; }
    if (this.dodged > 0) { this.dodged = 0; g.fx.burst(this.x, 0.9, this.z, { n: 10, color: 0x9adcff, speed: 3.2, life: 0.3, size: 0.12 }); g.sound('dodge', 0.5, 1.5); const s = LUNGE[st]; if (s) { this.combo = 0; this.go('atk', s.dur / k); this.sw = s; this.wind = s.wind / k; this.m.windup(s.anim, this.wind); return; } this.pow = 1.6; }
    if (M) { this.combo = this.comboT > 0 || this.st === 'atk' ? (this.combo + 1) % 3 : 0; const s = M[this.combo]; this.go('atk', s.dur / k); this.sw = s; this.wind = s.wind / k; this.m.windup(s.anim, this.wind); return; }
    const s = SHOT[st]!; this.go('atk', s.dur / k); this.sw = null; this.wind = s.wind / k; this.m.act(s.anim, { upper: true, time: Math.min(0.7, s.dur / k + 0.12), from: s.anim === 'Spellcast_Shoot' ? 0.15 : 0, fade: 0.05 });
  }
  /** Légère assistance : on vise l'ennemi le plus proche de la direction demandée. */
  private aimAt(a: number): number { let b = 0.6, r = a; for (const f of this.g.foes) { if (f.gone) continue; const d = Math.hypot(f.x - this.x, f.z - this.z); if (d > 3.8 + f.r) continue; const q = Math.atan2(f.x - this.x, f.z - this.z), e = Math.abs(wrap(q - a)); if (e < b) { b = e; r = q; } } return r; }
  private crit(): boolean { if (this.perfect > 0) { this.perfect = 0; return true; } return false; }
  private slash(s: Swing): void {
    const g = this.g, k = 1 + g.sheet.atk; this.m.strike(s.anim, this.dur - this.wind); const full = this.load >= 1, col = full ? 0xffa850 : this.counter > 0 ? 0xffe08a : this.perfect > 0 ? 0x9adcff : g.run.hero === 'artificier' ? 0xffc890 : 0xdce6ff; g.fx.slash(this.x, this.combo === 2 ? 1.15 : 1, this.z, this.rot, s.r, s.half * 2, col, 0.22 / k + 0.04, -1, this.combo === 2 ? 0.5 : this.combo ? 0.12 : -0.18, s.heavy ? 0.6 : 0.36, this.combo === 2 ? 0.1 : 0.28); g.sound(s.heavy ? 'heavy' : 'swing', 0.7, 0.92 + Math.random() * 0.2); let n = 0; const c = this.crit();
    for (const f of [...g.foes]) if (!f.gone && inShape('arc', this.x, this.z, this.rot, s.r, s.half, f.x, f.z, f.r)) { if (!f.def.phase && !g.grid.clear(this.x, this.z, f.x, f.z)) continue; f.hurt(g.dmg(s.mult), { src: 'melee', knock: s.knock, heavy: s.heavy, crit: c }); this.lastFoe = f; n++; if ((full || this.combo === 2) && !f.gone) g.anime.launch(f, f.x - this.x + Math.sin(this.rot), f.z - this.z + Math.cos(this.rot), full ? 13 : 9, g.dmg(s.mult)); }
    if (full) { const x = this.x + Math.sin(this.rot) * 1.6, z = this.z + Math.cos(this.rot) * 1.6; g.fx.ring(x, z, s.r * 0.8, 0xffa850, 0.4); g.fx.scorch(x, z, 1.3, 0x7a4010, 5); g.fx.burst(x, 0.2, z, { n: 16, color: 0xffb060, color2: 0xff5010, speed: 5, up: 3, life: 0.45, size: 0.12 }); g.sound('slam', 0.7, 1.1); g.shake(0.3); if (n) g.stop(0.09); }
    if (full || this.combo === 2) g.legend.swing(); if (n) { g.stop(s.heavy ? 0.07 : 0.035); g.shake(s.heavy ? 0.24 : 0.1); this.mana(2 + n); } g.combat.kick(this.x, this.z, this.rot, s.r, s.half); g.things.strike(this.x, this.z, this.rot, s.r, s.half);
    if (this.style === 'heavy' && this.combo === 2) { const x = this.x + Math.sin(this.rot) * 2, z = this.z + Math.cos(this.rot) * 2; g.fx.ring(x, z, 2.8, 0xffc080, 0.45); g.fx.scorch(x, z, 1.6, 0x604020, 7); g.sound('slam', 0.8); g.shake(0.35); if (baseOf(g.run.weapons[g.run.cur]!).id === 'marteau') g.combat.boom(x, z, 3, g.dmg(0.9), { color: 0xffb060, shake: 0.4, sound: 'slam' }); }
  }
  private fire(aim: number): void {
    const g = this.g, st = this.style, a = aim, P = this.pow, c = this.crit(), x = this.x + Math.sin(a) * 0.7, z = this.z + Math.cos(a) * 0.7, o = { x, z, rot: a, y: 1.15 }; this.rot = a; this.pow = 1; this.mana(1);
    const big = g.legend.shot(); if (big && st === 'wand') g.legend.fan(x, z, a);
    if (st === 'bolt') { g.combat.shoot({ ...o, speed: 25, dmg: g.dmg(P), kind: 'arrow', opt: { crit: c, src: 'shot' }, pierce: c ? 3 : 0 }); g.sound('bolt', 0.7, 1 + Math.random() * 0.15); }
    else if (st === 'cannon') { g.combat.shoot({ ...o, speed: 19, dmg: g.dmg(P), kind: 'arrow', color: 0xff8a30, boom: 1.9, opt: { crit: c, gun: true, elem: 'burn' } }); g.sound('bolt', 0.9, 0.65); g.shake(0.18); this.kx -= Math.sin(a) * 4; this.kz -= Math.cos(a) * 4; }
    else if (st === 'staff') { g.combat.shoot({ ...o, speed: big ? 13 : 16, dmg: g.dmg(big ? P * 1.6 : P), kind: 'orb', color: big ? 0x90e8ff : 0x5cf0a8, boom: big ? 2.6 : 1.35, size: big ? 2 : 1.15, home: 0.8, opt: { crit: c, src: 'shot', knock: 3, elem: big ? 'frost' : undefined } }); g.sound(big ? 'ice' : 'arcane', 0.6, big ? 0.9 : 1.1); }
    else if (st === 'wand') { g.combat.shoot({ ...o, rot: a + (Math.random() - 0.5) * 0.14, speed: 21, dmg: g.dmg(P), kind: 'spark', color: 0xffc8f4, size: 0.62, home: 4.5, opt: { crit: c } }); g.sound('arcane', 0.35, 1.6 + Math.random() * 0.2); }
    else { for (let i = -1; i <= 1; i++) g.combat.shoot({ ...o, rot: a + i * 0.24, speed: 17, dmg: g.dmg(P), kind: 'orb', color: 0xb070ff, size: 0.8, life: 0.75, pierce: 1, opt: { crit: c } }); g.sound('arcane', 0.6, 0.8); }
    g.fx.burst(x, 1.2, z, { n: 6, color: st === 'bolt' || st === 'cannon' ? 0xffc070 : 0xe0c0ff, speed: 3, life: 0.2, size: 0.12, dir: { x: Math.sin(a), z: Math.cos(a) }, cone: 0.6 }); this.m.kick?.(0, -1, st === 'cannon' ? 9 : 4.5);
  }
  swap(): void { const r = this.g.run; if (!r.weapons[1]) { this.g.hint('swap', 'Une seule arme pour l’instant : ouvre les coffres.'); return; } r.cur = r.cur ? 0 : 1; this.equip(); this.combo = 0; this.g.sound('loot', 0.4, 1.3); this.g.refresh(); }
  drink(i: 0 | 1): void { const g = this.g, r = g.run; if (r.pots[i] < 1) { g.sound('no', 0.5); return; } if (i ? r.mp >= g.sheet.maxMp - 1 : r.hp >= g.sheet.maxHp - 1) return; r.pots[i]--; g.sound('potion'); this.m.act('Use_Item', { upper: true, time: 0.6 }); if (i) { this.mana(g.sheet.maxMp * (g.extra.oath('soif') ? 0.3 : 0.6)); g.fx.burst(this.x, 0.7, this.z, { n: 16, color: 0x70a8ff, speed: 1.4, up: 2.6, life: 0.8, size: 0.13, grav: -1, spread: 0.5 }); } else this.heal(g.sheet.maxHp * (g.extra.oath('soif') ? 0.22 : 0.45)); }
  dropBomb(): void { const g = this.g, r = g.run; if (g.arena) { g.arena.drop(); return; } if (r.bombs < 1) { g.sound('no', 0.5); g.pop(this.x, 2.1, this.z, 'plus de bombe', 'miss'); return; } const x = this.x + Math.sin(this.rot) * 0.9, z = this.z + Math.cos(this.rot) * 0.9; r.bombs--; r.stats.bombs++; g.combat.bomb(g.grid.solid(x, z) ? this.x : x, g.grid.solid(x, z) ? this.z : z, 2 + g.sheet.bombRange, this.bombDmg(), false, 1.9, g.extra.kind); this.m.act('PickUp', { upper: true, time: 0.4 }); }

  /** Compétences : le mana paie la puissance, le temps de recharge impose le rythme. */
  private cast(i: number, aim: number): boolean {
    const g = this.g, R = g.run, s = SKILLS[R.hero][i], r = R.skills[s.id] ?? 0; if (!r) { g.sound('no', 0.5); g.pop(this.x, 2.2, this.z, `${s.name} : niveau ${s.lvl}`, 'miss'); return false; } if ((this.cds[s.id] ?? 0) > 0) { g.sound('no', 0.3); return false; } if (R.mp < s.mana) { g.sound('no', 0.6); g.pop(this.x, 2.2, this.z, 'mana insuffisant', 'mana'); return false; }
    const free = g.duos.skill(); if (!free) R.mp -= s.mana; this.cds[s.id] = free ? 0.4 : s.cd * (1 - Math.min(0.5, g.sheet.cdr)); this.slot = i; const c = this.crit(), D = (k: number) => g.dmg(k) * (1 + g.sheet.skill) * (c ? 1.6 : 1), C = g.combat, F = g.fx; const ax = Math.sin(aim), az = Math.cos(aim), far = (max: number) => { const d = Math.min(max, Math.hypot(g.aim.x - this.x, g.aim.z - this.z)); return { x: this.x + ax * d, z: this.z + az * d }; }; this.aimT = 0.9; this.m.release(); this.rot = aim;
    const cast = (anim: string, wind: number, dur: number, f: () => void) => { this.go('cast', dur); this.wind = wind; this.done = f; this.m.act(anim, { time: dur + 0.12, fade: 0.06 }); };
    switch (s.id) {
      case 'charge': this.go('dash', 0.34); this.dx = ax; this.dz = az; this.dashHit.clear(); this.lx = D(1.2 + 0.5 * r); this.m.act('Running_B', { hold: true }); this.m.act('Block', { upper: true, hold: true }); g.sound('heavy', 0.9, 0.8); break;
      case 'tourbillon': this.go('spin', 0); this.n = 4 + r; this.next = 0; this.lx = D(0.7 + 0.2 * r); this.m.act('2H_Melee_Attack_Spinning', { from: 0.3, speed: 0.01, hold: true }); break;
      case 'cri': cast('Cheer', 0.16, 0.45, () => { g.sound('roar', 0.8, 1.3); this.buff = { t: 7, dmg: 0.2 + 0.1 * r, armor: 0.2 }; this.heal(g.sheet.maxHp * (0.08 + 0.05 * r)); F.ring(this.x, this.z, 5, 0xffd080, 0.6); F.pillar(this.x, this.z, 1, 4, 0xffc060, 0.7); g.shake(0.3); for (const f of g.foes) if (!f.gone && Math.hypot(f.x - this.x, f.z - this.z) < 5) f.hurt(D(0.3), { src: 'skill', knock: 11, stun: f.boss ? 0 : 0.7 }); }); break;
      case 'jugement': { const q = far(8), p = g.grid.free(q.x, q.z, 0.5); this.go('leap', 0.52); this.sx = this.x; this.sz = this.z; this.lx = p.x; this.lz = p.z; g.sound('dodge', 0.8, 0.7); this.m.act('1H_Melee_Attack_Jump_Chop', { time: 0.75 }); this.done = () => { F.pillar(this.x, this.z, 2.2, 7, 0xffe0a0, 0.8); F.ring(this.x, this.z, 5.4, 0xffe0a0, 0.55); C.boom(this.x, this.z, 4.6, D(3.8 + 1.4 * r), { color: 0xffd080, opt: { knock: 12, stun: 0.9 }, shake: 0.8, sound: 'slam' }); g.stop(0.09); }; break; }
      case 'grenade': { const p = far(9.5); cast('Throw', 0.14, 0.34, () => { g.sound('swing', 0.6, 1.2); C.lob(g.bombMesh(), this.x, this.z, p.x, p.z, 2.6, 0.42 + Math.hypot(p.x - this.x, p.z - this.z) * 0.02, () => C.boom(p.x, p.z, 2.5, D(1.5 + 0.6 * r), { opt: { elem: 'burn' } })); }); break; }
      case 'mine': cast('PickUp', 0.12, 0.34, () => { const n = 2 + r; g.sound('place'); for (let k = 0; k < n; k++) { const a = aim + (k / (n - 1) - 0.5) * 2.1, x = this.x + Math.sin(a) * 2.3, z = this.z + Math.cos(a) * 2.3; if (!g.grid.solid(x, z)) C.mine(x, z, D(1.3 + 0.4 * r), 2.1); } }); break;
      case 'salve': { const n = 6 + 2 * r; cast('2H_Ranged_Shoot', 0.05, 0.2 + n * 0.045, () => { for (let k = 0; k < n; k++) C.after(k * 0.045, () => { if (this.dead) return; const a = this.rot + (Math.random() - 0.5) * 0.5; C.shoot({ x: this.x + Math.sin(a) * 0.7, z: this.z + Math.cos(a) * 0.7, rot: a, speed: 24, dmg: D(0.8 + 0.2 * r), kind: 'arrow', color: 0xff8a30, home: 2.4, opt: { elem: 'burn', src: 'skill' } }); g.sound('bolt', 0.5, 1 + Math.random() * 0.3); }); }); break; }
      case 'tapis': cast('Throw', 0.18, 0.5, () => { const n = 7 + r; for (let k = 1; k <= n; k++) { const x = this.x + ax * (1.1 + k * 1.55), z = this.z + az * (1.1 + k * 1.55); if (g.grid.solid(x, z)) { C.after(k * 0.09, () => C.boom(x - ax, z - az, 1.8, D(2 + 0.7 * r), { shake: 0.3 })); break; } C.after(k * 0.09, () => C.boom(x, z, 1.8, D(2 + 0.7 * r), { shake: 0.3, opt: { elem: 'burn' } })); } }); break;
      case 'feu': cast('Spellcast_Shoot', 0.14, 0.36, () => { g.sound('fire', 0.8); C.shoot({ x: this.x + ax * 0.8, z: this.z + az * 0.8, rot: aim, speed: 17, dmg: D(1.9 + 0.7 * r), kind: 'orb', color: 0xff7a20, size: 1.9, boom: 2.4, r: 0.45, opt: { elem: 'burn' as Elem, knock: 7 } }); }); break;
      case 'nova': cast('Spellcast_Raise', 0.14, 0.4, () => { const Rn = 4.8; g.sound('ice'); g.pools.react(this.x, this.z, Rn * 0.8, 'frost'); F.ring(this.x, this.z, Rn, 0x90dcff, 0.5); F.scorch(this.x, this.z, Rn * 0.9, 0x3a90c0, 5); g.shake(0.25); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; F.shards(this.x + Math.sin(a) * 3, this.z + Math.cos(a) * 3, 0xa8e4ff, 2, 0.4, 0.24, 3); } for (const f of [...g.foes]) if (!f.gone && Math.hypot(f.x - this.x, f.z - this.z) < Rn + f.r) { f.hurt(D(0.9 + 0.4 * r), { src: 'skill', knock: 2 }); f.freeze(1.6 + 0.5 * r); } }); break;
      case 'eclair': cast('Spellcast_Shoot', 0.12, 0.36, () => { g.sound('zap'); const t0 = g.pick(aim, 12, 1.1); if (!t0) { const e = far(9); F.lightning(new THREE.Vector3(this.x, 1.4, this.z), new THREE.Vector3(e.x, 0.6, e.z), 0xa0c0ff); g.pools.react(e.x, e.z, 0.3, 'shock'); return; } F.lightning(new THREE.Vector3(this.x, 1.4, this.z), new THREE.Vector3(t0.x, 1.1, t0.z), 0xa0c0ff, 0.32, 0.3); const d = D(1.7 + 0.5 * r); g.pools.react(t0.x, t0.z, 0.3, 'shock'); t0.hurt(d, { src: 'skill', stun: t0.boss ? 0 : 0.5 }); g.chain(t0, 2 + r, d * 0.85, 7); g.shake(0.25); }); break;
      case 'meteore': { const p = far(12); cast('Spellcast_Raise', 0.2, 0.5, () => { const tel = F.telegraph('circle', p.x, p.z, 0, 3.8, 0, 0.9, 0xff9a30); const o = orb(0xff7a20, 0.9); g.sound('cast', 0.9, 0.7); F.custom(o, 0.9, k => { o.position.set(p.x + 7 * (1 - k), 0.5 + 16 * (1 - k), p.z - 5 * (1 - k)); F.burst(o.position.x, o.position.y, o.position.z, { n: 2, color: 0xffb040, color2: 0xff3a10, speed: 1, life: 0.5, size: 0.5, grav: 0, spread: 0.4 }); }); C.after(0.9, () => { tel.end(); C.boom(p.x, p.z, 3.8, D(5.2 + 1.8 * r), { shake: 1, opt: { elem: 'burn', knock: 13, heavy: true } }); F.ring(p.x, p.z, 6, 0xff9a40, 0.6); F.scorch(p.x, p.z, 3.6, 0xff5a10, 16, 1); g.stop(0.08); }); }); break; }
      default: return false;
    }
    if (g.heat === 0 && c) g.heat = 0.01; return true;
  }
}
