import { LEGENDS, type Legend } from '../data/legends.ts';
import { addSouls, meta } from '../data/meta.ts';
import type { HitOpt } from './combat.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Pouvoirs des armes légendaires. Le jeu appelle ces méthodes ; elles ne font rien sans légendaire en main. */
export class Legendary {
  g: Game; private n = 0; private bone = new WeakMap<Foe, number>(); private cd = 0; private back = 0; private glow = 0;
  constructor(g: Game) { this.g = g; }
  get id(): string { const R = this.g.run, w = R?.weapons[R.cur]; return w && w.rarity >= 3 && !this.g.arena ? w.base : ''; }
  get def(): Legend | null { return LEGENDS[this.id] ?? null; }
  clear(): void { this.n = this.cd = this.back = 0; this.bone = new WeakMap(); }

  /** Multiplicateur appliqué avant le coup. */
  mul(f: Foe, o: HitOpt): number {
    const id = this.id, h = this.g.hero; if (o.src !== 'melee' || !id) return 1;
    if (id === 'hache') { const n = this.bone.get(f) ?? 0; this.bone.set(f, Math.min(10, n + 1)); if (n === 9) this.g.pop(f.x, f.h + 0.3, f.z, 'os à nu', 'miss'); return 1 + n * 0.08; }
    if (id === 'dagues' && Math.abs(turn(Math.atan2(h.x - f.x, h.z - f.z) - f.rot)) > 1.9) { this.g.pop(f.x, f.h + 0.3, f.z, 'dans le dos', 'miss'); if (this.back <= 0) { this.back = 1.2; h.charges = Math.min(this.g.sheet.dodges, h.charges + 1); } return 1.75; }
    return 1;
  }
  /** Après un coup porté. */
  hit(f: Foe, dmg: number, o: HitOpt): void {
    const g = this.g, id = this.id; if (!id || o.quiet || (o.src !== 'shot' && !o.gun)) return;
    if (id === 'arbalete') { const n = o.hop ?? 2; if (n <= 0) return; let b: Foe | null = null, m = 8; for (const e of g.foes) if (!e.gone && e !== f && e !== o.from) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < m && g.grid.clear(f.x, f.z, e.x, e.z)) { m = d; b = e; } } if (!b) return; const q = g.combat.shoot({ x: f.x, z: f.z, rot: Math.atan2(b.x - f.x, b.z - f.z), y: 1.15, speed: 24, dmg: dmg * 0.7, kind: 'arrow', color: 0x80e0ff, life: 0.6, home: 3, opt: { src: 'shot', hop: n - 1, from: f } }); q.hit.add(f); g.fx.burst(f.x, 1.2, f.z, { n: 7, color: 0x80e0ff, speed: 3, life: 0.3, size: 0.1 }); g.sound('bolt', 0.35, 1.5, f.x, f.z); }
    else if (id === 'canon' && this.cd <= 0) { this.cd = 0.4; const { x, z } = f, a0 = Math.random() * 6.28; for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1, p = g.grid.free(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, 0.3); g.fx.burst(p.x, 0.4, p.z, { n: 6, color: 0xffc060, speed: 1.6, up: 3, life: 0.4, size: 0.1 }); g.combat.after(0.35 + i * 0.13, () => g.combat.boom(p.x, p.z, 1.9, g.dmg(0.24), { color: 0xffb040, shake: 0.16, opt: { quiet: true } })); } }
  }
  /** Coup de mêlée lancé : troisième du combo ou chargé à fond. */
  swing(): void {
    const g = this.g, h = g.hero, id = this.id, s = Math.sin(h.rot), c = Math.cos(h.rot);
    if (id === 'epee') { g.combat.shoot({ x: h.x + s * 0.9, z: h.z + c * 0.9, rot: h.rot, y: 1, speed: 17, dmg: g.dmg(1.1), kind: 'crescent', color: 0xffe08a, life: 0.7, pierce: 9, r: 0.9, parry: false, opt: { src: 'skill', knock: 4 } }); g.sound('arcane', 0.6, 1.4); }
    else if (id === 'espadon') for (let i = 0; i < 3; i++) { const d = 2.6 + i * 1.9, x = h.x + s * d, z = h.z + c * d; if (!g.grid.clear(h.x, h.z, x, z)) break; g.combat.after(0.07 + i * 0.12, () => { g.combat.boom(x, z, 1.4, g.dmg(0.6), { color: 0xff9a40, shake: 0.22, sound: i ? 'fire' : 'slam', opt: { stun: 0.3 } }); }); }
  }
  /** Tir : renvoie de quoi modifier le projectile de base. */
  shot(): boolean { const id = this.id; if (id !== 'sceptre' && id !== 'baguette') return false; const k = id === 'sceptre' ? 3 : 6; return ++this.n % k === 0; }
  fan(x: number, z: number, a: number): void { const g = this.g; for (let i = -4; i <= 4; i++) g.combat.shoot({ x, z, y: 1.15, rot: a + i * 0.17, speed: 19, dmg: g.dmg(0.55), kind: 'spark', color: 0xffa0f0, size: 0.55, home: 2.5, life: 0.9, opt: { src: 'skill', quiet: true } }); g.sound('arcane', 0.6, 1.9); g.fx.ring(x, z, 1.4, 0xffa0f0, 0.3); }
  kill(f: Foe): void {
    const g = this.g, id = this.id, { x, z } = f; if (f.summoned && Math.random() < 0.5) return;
    if (id === 'marteau') g.combat.after(0.08, () => { g.sound('gong', 0.55, 1.3, x, z); g.fx.ring(x, z, 4.2, 0xb0a0ff, 0.6); g.fx.ring(x, z, 2.6, 0xe0d8ff, 0.4); g.shakeAt(x, z, 0.25); for (const e of [...g.foes]) if (!e.gone && Math.hypot(e.x - x, e.z - z) < 4.2 + e.def.r) e.hurt(g.dmg(0.5), { src: 'skill', stun: e.boss ? 0 : 1.3, knock: 3, ox: x, oz: z }); });
    else if (id === 'grimoire') g.combat.after(0.15, () => { g.sound('ghost', 0.4, 1.4, x, z); for (const s of [-1, 1]) g.combat.shoot({ x, z, y: 1.3, rot: g.hero.rot + s * 1.2, speed: 11, dmg: g.dmg(1.3), kind: 'orb', color: 0xb070ff, size: 0.75, home: 7, life: 2.6, pierce: 0, opt: { src: 'skill' } }); });
  }
  update(dt: number): void {
    this.cd -= dt; this.back -= dt; const L = this.def; if (!L) return; const g = this.g, h = g.hero; this.glow -= dt;
    const key = 'leg:' + this.id; if (!g.tuto && !meta().count[key]) { meta().count[key] = 1; addSouls(10); g.extra.count('legend'); g.combat.after(2.4, () => g.gain('🌟', 'Râtelier', `${L.name} rejoint ta collection. Tu gagnes 10 âmes.`, '#ffd27a', 'Légende')); }
    if (this.glow <= 0 && !h.dead) { this.glow = 0.16; h.ember(L.color); }
  }
}
