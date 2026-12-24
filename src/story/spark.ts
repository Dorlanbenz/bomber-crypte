/** L'Étincelle. Rang F : elle allume un ennemi, c'est tout. Le reste, on le découvre en grandissant. */
import * as THREE from 'three';
import { Ally } from '../game/ally.ts';
import type { Foe } from '../game/foe.ts';
import type { Game } from '../game/game.ts';
import type { Story } from './save.ts';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
interface Fire { t: number; tick: number; ring: THREE.Mesh; }

export class Spark {
  g: Game; lit = new Map<Foe, Fire>(); risen: { a: Ally; t: number }[] = []; cd = 0; burned = 0; private geo = new THREE.RingGeometry(0.72, 0.86, 28).rotateX(-Math.PI / 2); private mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.3), transparent: true, opacity: 0.75, depthWrite: false, fog: false });
  constructor(g: Game) { this.g = g; }
  private get story(): Story { return this.g.run.story!; }
  get rank(): number { return this.story.spark; }
  get ready(): boolean { return !!this.story.flags.spark; }
  /** Ennemi visé : le plus proche de l'axe du regard, sans exiger une visée parfaite. */
  private target(): Foe | null { const g = this.g, h = g.hero, a = Math.atan2(g.aim.x - h.x, g.aim.z - h.z); let best: Foe | null = null, k = 1e9; for (const f of g.foes) { if (f.gone || f.hp <= 0 || this.lit.has(f)) continue; const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz); if (l > 10 || !g.grid.clear(h.x, h.z, f.x, f.z)) continue; const s = l + Math.abs(wrap(Math.atan2(dx, dz) - a)) * 3.4; if (s < k) { k = s; best = f; } } return best; }
  cast(): void { if (!this.ready) return;
    const g = this.g, h = g.hero, R = g.run; if (!this.ready || this.cd > 0) return; const cost = 10; if (R.mp < cost) { g.sound('no', 0.5); g.pop(h.x, 2.2, h.z, 'plus de mana', 'miss'); return; }
    if (this.rank >= 5) { const l = g.foes.filter(f => !f.gone && f.hp > 0 && !this.lit.has(f) && Math.hypot(f.x - h.x, f.z - h.z) < 13); if (!l.length) { g.sound('no', 0.4); return; } R.mp -= cost; this.cd = 1.4; h.m.act('Spellcast_Raise', { upper: true, speed: 1.6 }); g.sound('fire', 0.9, 0.8); g.fx.ring(h.x, h.z, 9, 0xffa040, 0.7); g.shake(0.25); l.forEach((f, i) => g.combat.after(0.05 + i * 0.045, () => this.light(f, h.x, h.z))); return; }
    const f = this.target(); if (!f && g.things.unseal(h.x, h.z)) { R.mp -= cost; this.cd = 0.55; h.m.act('Throw', { upper: true, speed: 1.9 }); return; } if (!f) { this.cd = 1.2; g.sound('no', 0.4); g.pop(h.x, 2.2, h.z, 'personne à allumer', 'miss'); return; }
    R.mp -= cost; this.cd = 0.55; h.m.act('Throw', { upper: true, speed: 1.9 }); g.sound('fire', 0.55, 1.5); this.light(f, h.x, h.z); g.hint('croix', 'Achève un ennemi qui brûle : il explose en croix, comme une bombe.');
  }
  /** Un trait de feu, puis l'ennemi s'allume. */
  private light(f: Foe, x: number, z: number): void {
    if (f.gone || f.hp <= 0 || this.lit.has(f)) return; const g = this.g, n = Math.max(3, Math.round(Math.hypot(f.x - x, f.z - z) * 1.6)); for (let i = 1; i <= n; i++) { const k = i / n; g.fx.burst(x + (f.x - x) * k, 1.1 + Math.sin(k * 3.14) * 0.7, z + (f.z - z) * k, { n: 1, color: 0xffd080, color2: 0xff5a10, speed: 0.4, up: 0.6, life: 0.25 + k * 0.3, size: 0.2 }); }
    const ring = new THREE.Mesh(this.geo, this.mat); ring.scale.setScalar(Math.max(0.8, f.r * 1.7)); g.eng.scene.add(ring); this.lit.set(f, { t: 6 + this.rank * 0.8, tick: 0.3, ring }); f.lag = this.rank >= 4 ? (f.boss ? 0.22 : 0.45) : 0; g.fx.burst(f.x, f.h * 0.5, f.z, { n: 10, color: 0xffc060, color2: 0xff4010, speed: 2.4, up: 2, life: 0.5, size: 0.2 }); if (f.st === 'sleep' || f.st === 'idle' || f.st === 'patrol') f.wake(0.2);
  }
  private out(f: Foe): void { const o = this.lit.get(f); if (!o) return; o.ring.removeFromParent(); this.lit.delete(f); f.lag = 0; }
  killed(f: Foe): void {
    if (!this.lit.has(f)) return; const g = this.g, h = g.hero, s = this.story, r = this.rank; this.out(f); this.burned++; g.tale?.deed('brule');
    const reach = Math.min(4, 1 + Math.ceil(r / 2)); g.combat.bomb(f.x, f.z, reach, h.bombDmg() * (0.55 + r * 0.11), false, 0.12);
    if (r >= 2 && !f.summoned) { s.moisson++; g.pop(f.x, 2.4, f.z, `mèche +1 (${s.moisson})`, 'info'); g.fx.burst(f.x, 1, f.z, { n: 6, color: 0xffe0a0, speed: 0.6, up: 3.4, life: 1, size: 0.18, grav: -1 }); if (s.moisson % 10 === 0) { g.tale?.reap(); g.gain('🔥', `${s.moisson} mèches`, `+${(s.moisson * 0.15).toFixed(1)} % de dégâts et +${Math.floor(s.moisson * 0.25)} vie, pour toujours.`, '#ffb54a', 'Moisson'); } }
    if (r >= 3 && !f.boss && !f.summoned && this.risen.length < (r >= 5 ? 3 : 2)) this.raise(f);
  }
  private raise(f: Foe): void {
    const g = this.g, { x, z } = f, L = f.def.look; g.combat.after(0.75, () => { if (g.state === 'dead' || g.tale?.spark !== this) return; const p = g.grid.free(x, z, 0.4), human = !!L.char, look = human ? { ...L, tint: 0xffb070 } : { char: 'Skeleton_Minion', scale: 0.82, head: 0.8, right: 'Skeleton_Blade', tint: 0xffb070 }, far = human && !!(L.right ?? '').match(/rossbow|taff|wand/), a = new Ally(g, far ? ((L.right ?? '').match(/rossbow/) ? 'artificier' : 'mage') : 'chevalier', p.x, p.z, false, look); a.power = 0.75; this.risen.push({ a, t: 14 }); a.m.act('Spawn_Ground_Skeletons', { speed: 1.8 }); g.fx.pillar(p.x, p.z, 0.9, 4, 0xffa040, 0.8); g.sound('summon', 0.5, 1.3); g.hint('rallume', 'Rallumé ! Il se bat pour toi un moment.'); });
  }
  update(dt: number): void {
    const g = this.g; this.cd -= dt;
    for (const [f, o] of this.lit) {
      if (f.gone) { this.out(f); continue; } o.t -= dt; o.tick -= dt; o.ring.position.set(f.x, 0.07, f.z); if (o.t <= 0) { this.out(f); continue; }
      if (Math.random() < dt * 16) g.fx.burst(f.x, f.h * 0.4, f.z, { n: 1, color: 0xffb050, color2: 0xff3a10, speed: 0.7, up: 2.8, life: 0.6, size: 0.24, grav: -2, spread: f.r * 0.7 });
      if (o.tick <= 0) { o.tick = 0.5; f.hurt(g.dmg(1) * (0.1 + this.rank * 0.035) * (f.boss ? 0.7 : 1), { src: 'skill', quiet: true }); if (f.gone || f.hp <= 0) continue; if (this.rank >= 1 && Math.random() < 0.4 + this.rank * 0.1) for (const n of g.foes) if (n !== f && !n.gone && n.hp > 0 && !this.lit.has(n) && n.st !== 'sleep' && Math.hypot(n.x - f.x, n.z - f.z) < 3.2) { this.light(n, f.x, f.z); break; } }
    }
    for (let i = this.risen.length - 1; i >= 0; i--) { const r = this.risen[i]; r.t -= dt; r.a.update(dt); if (Math.random() < dt * 9) g.fx.burst(r.a.x, 1, r.a.z, { n: 1, color: 0xffc060, color2: 0xff5010, speed: 0.4, up: 2, life: 0.5, size: 0.16, grav: -2, spread: 0.3 }); if (r.t <= 0) { g.fx.burst(r.a.x, 0.9, r.a.z, { n: 18, color: 0xffd090, color2: 0xff7020, speed: 1.2, up: 3, life: 0.9, size: 0.18, grav: -1 }); r.a.dispose(); this.risen.splice(i, 1); } }
  }
  dispose(): void { for (const o of this.lit.values()) o.ring.removeFromParent(); this.lit.clear(); for (const r of this.risen) r.a.dispose(); this.risen = []; this.geo.dispose(); this.mat.dispose(); }
}
