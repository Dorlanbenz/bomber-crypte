/** Prisonnier libéré : il suit le héros, combat à ses côtés et ne peut pas mourir. */
import { HEROES, type HeroId } from '../data/items.ts';
import { Model, type LookDef } from '../render/model.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';

const GEAR: Record<HeroId, { right: string; left?: string; range: number; cd: number; anim: string; idle: string }> = {
  chevalier: { right: 'sword_1handed', left: 'shield_square_color', range: 1.7, cd: 1.15, anim: '1H_Melee_Attack_Slice_Diagonal', idle: 'Idle_Combat' },
  artificier: { right: 'crossbow_1handed', range: 7.5, cd: 1.35, anim: '1H_Ranged_Shoot', idle: 'Idle' },
  mage: { right: 'staff', range: 7, cd: 1.7, anim: 'Spellcast_Shoot', idle: 'Idle' },
};
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Ally {
  g: Game; id: HeroId; x: number; z: number; rot = 0; m: Model; bomber: boolean; tag = ''; power = 0.55; private bombT = 3; private cd = 0.6; private vx = 0; private vz = 0;
  constructor(g: Game, id: HeroId, x: number, z: number, rival = false, look?: LookDef) {
    this.bomber = rival; this.g = g; this.id = id; this.x = x; this.z = z; const h = HEROES[id], q = GEAR[id];
    this.m = new Model(look ?? { char: h.char, scale: 0.8, head: 0.74, hide: h.hide ? new RegExp(h.hide) : undefined, right: q.right, left: rival ? 'smokebomb' : q.left, tint: rival ? 0x6a4a78 : undefined }); this.m.root.position.set(x, 0, z); g.eng.scene.add(this.m.root); this.m.base(q.idle);
  }
  private target(): Foe | null {
    const g = this.g; let best: Foe | null = null, d = 9;
    for (const f of g.foes) { if (f.gone || f.st === 'sleep' || f.st === 'idle' || f.st === 'patrol' || Math.hypot(f.x - g.hero.x, f.z - g.hero.z) > 11) continue; const l = Math.hypot(f.x - this.x, f.z - this.z); if (l < d && g.grid.clear(this.x, this.z, f.x, f.z)) { d = l; best = f; } } return best;
  }
  private strike(f: Foe): void {
    const g = this.g, q = GEAR[this.id], dmg = g.dmg(1) * this.power; this.cd = q.cd; const a = Math.atan2(f.x - this.x, f.z - this.z); this.rot = a;
    if (this.bomber && this.bombT <= 0) { this.bombT = 6; this.m.act('Throw', { upper: true, speed: 1.2 }); const { x, z } = f; g.combat.lob(g.bombMesh(), this.x, this.z, x, z, 2.6, 0.55, () => g.combat.bomb(x, z, 2, g.dmg(1) * 1.6, false, 0.9)); return; }
    const wait = this.m.act(q.anim, { upper: this.id !== 'chevalier', speed: 1.3 }) * 0.32;
    g.combat.after(Math.min(0.4, wait), () => {
      if (this.id === 'chevalier') { if (!f.gone && Math.hypot(f.x - this.x, f.z - this.z) < q.range + f.r + 0.7) { f.hurt(dmg, { src: 'skill', knock: 3, ox: this.x, oz: this.z }); g.sound('swing', 0.5, 1); } }
      else { const mage = this.id === 'mage'; g.combat.shoot({ x: this.x + Math.sin(a) * 0.6, z: this.z + Math.cos(a) * 0.6, rot: f.gone ? a : Math.atan2(f.x - this.x, f.z - this.z), speed: mage ? 15 : 22, dmg, kind: mage ? 'orb' : 'arrow', color: mage ? 0x9a80ff : undefined, home: mage ? 2 : undefined, opt: { src: 'skill' } }); g.sound(mage ? 'cast' : 'bolt', 0.4, 1.1); }
    });
  }
  update(dt: number): void {
    const g = this.g, h = g.hero, q = GEAR[this.id]; this.cd -= dt; this.bombT -= dt; const far = Math.hypot(h.x - this.x, h.z - this.z); let dx = 0, dz = 0, v = 0; const f = this.target();
    if (far > 22) { const p = g.grid.free(h.x - Math.sin(h.rot) * 1.5, h.z - Math.cos(h.rot) * 1.5); this.x = p.x; this.z = p.z; g.fx.burst(p.x, 0.8, p.z, { n: 14, color: 0x9adcff, speed: 1.6, up: 2, life: 0.6, size: 0.14 }); }
    if (f && far < 11) {
      const l = Math.hypot(f.x - this.x, f.z - this.z); if (l < q.range + f.r) { if (this.cd <= 0) this.strike(f); if (q.range > 3 && l < 3) { dx = this.x - f.x; dz = this.z - f.z; v = 3; } } else { dx = f.x - this.x; dz = f.z - this.z; v = 4.8; }
    } else if (far > 2.6) {
      v = Math.min(6.4, 2 + far); dx = h.x - this.x; dz = h.z - this.z;
      if (far > 3 && !g.grid.clear(this.x, this.z, h.x, h.z, true)) { const w = g.d.w, i = g.grid.idx(this.x, this.z); let b = i, n = g.field[i] < 0 ? 1e9 : g.field[i]; for (const o of [1, -1, w, -w]) { const k = g.field[i + o]; if (k >= 0 && k < n) { n = k; b = i + o; } } dx = mid(b % w) - this.x; dz = mid(Math.floor(b / w)) - this.z; }
    }
    const L = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 12); this.vx += ((L > 0.05 ? (dx / L) * v : 0) - this.vx) * k; this.vz += ((L > 0.05 ? (dz / L) * v : 0) - this.vz) * k;
    const sx = this.x, sz = this.z; g.grid.move(this, 0.35, this.vx * dt, this.vz * dt); const s = Math.hypot(this.x - sx, this.z - sz) / Math.max(dt, 1e-4), dir = Math.atan2(this.x - sx, this.z - sz);
    const face = f ? Math.atan2(f.x - this.x, f.z - this.z) : s > 0.4 ? dir : this.rot; this.rot += wrap(face - this.rot) * (1 - Math.exp(-dt * 10));
    if (s > 0.4) this.m.loco(s, wrap(dir - this.rot), 'Running_A', 'Walking_A'); else this.m.base(q.idle, { fade: 0.18 });
    this.m.root.position.set(this.x, 0, this.z); this.m.root.rotation.y = this.rot; this.m.update(dt);
  }
  dispose(): void { this.m.dispose(); }
}
/** Un des deux héros que le joueur n'a pas choisis. */
export const captive = (me: HeroId, r: number): HeroId => (['chevalier', 'artificier', 'mage'] as HeroId[]).filter(i => i !== me)[r % 2];
export const lookOf = (id: HeroId): Model => { const h = HEROES[id]; const m = new Model({ char: h.char, scale: 0.8, head: 0.74, hide: h.hide ? new RegExp(h.hide) : undefined }); m.root.position.y = 0; return m; };
