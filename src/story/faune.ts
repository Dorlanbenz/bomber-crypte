/** Les bêtes sauvages du pays : elles broutent, détalent quand on court, et viennent voir qui reste immobile. Une bête nourrie peut suivre le héros. */
import * as THREE from 'three';
import type { Foe } from '../game/foe.ts';
import type { Game } from '../game/game.ts';
import type { Thing } from '../game/things.ts';
import { bete } from '../render/ferme.ts';
import type { Actor } from '../render/model.ts';
import { TOUCH } from '../ui/touch.ts';

export const AMIS: { id: string; name: string; col: string; don: string; aide: string }[] = [
  { id: 'renard', name: 'Un renard', col: '#ff9a50', don: 'miel', aide: 'Il flaire ce qui se ramasse et te le rapporte.' }, { id: 'sanglier', name: 'Un sanglier', col: '#b08a68', don: 'champi', aide: 'Il charge ce qui t’approche et le renverse.' },
  { id: 'biche', name: 'Une biche', col: '#e0b888', don: 'champi', aide: 'Auprès d’elle, tes blessures se referment.' }, { id: 'ours', name: 'Un ours', col: '#8a6248', don: 'miel', aide: 'Un ours. Il n’y a rien à ajouter.' }, { id: 'cerf', name: 'Un cerf', col: '#d8a868', don: 'gelee', aide: 'Il rend le souffle : ton mana remonte plus vite.' }, { id: 'lapin', name: 'Un lapin', col: '#e8dcc8', don: 'champi', aide: 'Il porte chance. L’or te trouve plus facilement.' },
];
const OU: Record<string, string[]> = { gelee: ['lapin', 'biche', 'lapin', 'renard'], champi: ['sanglier', 'biche', 'cerf', 'ours'], miel: ['cerf', 'biche', 'renard'], os: ['renard', 'lapin'], fer: ['ours', 'sanglier', 'cerf'], cendre: ['sanglier', 'renard'] };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
class Bete {
  m: Actor; x: number; z: number; rot = Math.random() * 6.28; v = 0; id: string; peur = 0; but = 0; t = 0; tx = 0; tz = 0;
  constructor(g: Game, id: string, x: number, z: number) { this.id = id; this.x = this.tx = x; this.z = this.tz = z; this.m = bete(id); g.eng.scene.add(this.m.root); }
  va(g: Game, dt: number, a: number, v: number): boolean { this.v += (v - this.v) * Math.min(1, dt * 5); let hit = false; if (this.v > 0.05) { const w = wrap(a - this.rot); this.rot += Math.max(-7 * dt, Math.min(7 * dt, w)); const k = Math.max(0.25, Math.cos(w)); hit = g.grid.move(this, 0.35, Math.sin(this.rot) * this.v * k * dt, Math.cos(this.rot) * this.v * k * dt); } return hit; }
  pose(dt: number): void { const r = this.m.root; r.position.set(this.x, 0, this.z); r.rotation.y = this.rot; if (this.v > 0.2) this.m.loco?.(this.v, 0, '', ''); else this.m.base('Idle', { fade: 0.3 }); this.m.update(dt); }
  dispose(): void { this.m.root.removeFromParent(); this.m.dispose(); }
}
export class Faune {
  private g: Game; l: Bete[] = []; ami: Bete | null = null; ai = -1; private tick = 0; private calme = 0; private aide = 4; private thing: Thing; private proche: Bete | null = null; private flair: (n: number, x: number, z: number) => void;
  constructor(g: Game, ami: number, flair: (n: number, x: number, z: number) => void) { this.g = g; this.flair = flair; this.thing = g.things.add('monde', -99, -99, new THREE.Group(), 0, 'bete', 0, ''); if (ami >= 0) this.suit(ami); }
  suit(i: number, at?: { x: number; z: number }): void { this.ami?.dispose(); const h = this.g.hero, p = at ?? this.g.grid.free(h.x + 1.6, h.z + 1.2, 0.4); this.ai = i; this.ami = new Bete(this.g, AMIS[i].id, p.x, p.z); }
  /** La bête à portée de main, s'il y en a une. */
  get pres(): number { return this.proche ? AMIS.findIndex(a => a.id === this.proche!.id) : -1; }
  /** Elle a accepté : elle quitte la troupe et suit le héros. */
  adopte(): number { const b = this.proche, i = this.pres; if (!b || i < 0) return -1; this.l.splice(this.l.indexOf(b), 1); this.proche = null; this.suit(i, b); this.ami!.rot = b.rot; b.dispose(); return i; }
  update(dt: number, sac: string, ville: boolean, nuit: boolean): void {
    const g = this.g, h = g.hero, court = Math.hypot(h.ux, h.uz), bruit = g.ride?.on ? 13 : court > 1 ? 8.5 : 0; this.calme = court > 0.5 || g.heat > 0.2 ? 0 : this.calme + dt;
    if ((this.tick -= dt) <= 0) {
      this.tick = 1.3; for (let i = this.l.length - 1; i >= 0; i--) if (Math.hypot(this.l[i].x - h.x, this.l[i].z - h.z) > 46) { this.l[i].dispose(); this.l.splice(i, 1); }
      if (!ville && this.l.length < (TOUCH ? 3 : 6) && Math.random() < 0.55) { const a = Math.random() * 6.28, x = h.x + Math.sin(a) * 30, z = h.z + Math.cos(a) * 30, e = OU[sac] ?? OU.gelee, id = e[Math.floor(Math.random() * e.length)], n = id === 'ours' || id === 'sanglier' || TOUCH ? 1 : 1 + Math.floor(Math.random() * 3); if (g.grid.tile(x, z) === 1 && !(nuit && id === 'biche')) for (let i = 0; i < n; i++) { const p = g.grid.free(x + (Math.random() - 0.5) * 5, z + (Math.random() - 0.5) * 5, 0.5); this.l.push(new Bete(g, id, p.x, p.z)); } }
    }
    this.proche = null; let pd = 2.4;
    for (const b of this.l) {
      const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz), vite = b.id === 'lapin' ? 6 : b.id === 'ours' ? 5.2 : 7; b.t -= dt; b.peur -= dt; if (d < bruit * (b.id === 'ours' ? 0.55 : 1) || g.heat > 0.2 && d < 12) { b.peur = 1.6 + Math.random(); }
      if (b.peur > 0) { let a = Math.atan2(dx, dz) + Math.sin(b.t * 2 + b.x) * 0.4; if (b.but) a += b.but; if (b.va(g, dt, a, vite)) b.but = (b.but || (Math.random() < 0.5 ? 1 : -1)) * 1.02; else b.but *= 0.98; }
      else if (this.calme > 2.2 && d < 13 && d > 1.9) b.va(g, dt, Math.atan2(-dx, -dz), d > 6 ? 1.4 : 0.8);
      else if (d <= 1.9 && this.calme > 1) b.va(g, dt, Math.atan2(-dx, -dz), 0);
      else { if (b.t <= 0) { b.t = 3 + Math.random() * 6; const a = Math.random() * 6.28, r = Math.random() < 0.45 ? 0 : 2 + Math.random() * 4; b.tx = b.x + Math.sin(a) * r; b.tz = b.z + Math.cos(a) * r; } const ex = b.tx - b.x, ez = b.tz - b.z; if (b.va(g, dt, Math.atan2(ex, ez), Math.hypot(ex, ez) > 0.5 ? 0.9 : 0)) b.tx = b.x, b.tz = b.z; }
      b.m.root.visible = d < 40; if (b.m.root.visible) b.pose(dt); if (d < pd && b.peur <= 0 && this.calme > 0.4) { pd = d; this.proche = b; }
    }
    const T = this.thing, p = this.proche; T.label = p && p.id !== this.ami?.id ? 'Offrir à manger' : ''; T.x = p ? p.x : -99; T.z = p ? p.z : -99; if (this.ami) this.aider(this.ami, dt);
  }
  private aider(b: Bete, dt: number): void {
    const g = this.g, h = g.hero, k = AMIS[this.ai].id, d = Math.hypot(h.x - b.x, h.z - b.z), fort = k === 'ours' ? 2.6 : k === 'sanglier' ? 1.7 : 0; this.aide -= dt; if (d > 24) { const p = g.grid.free(h.x - Math.sin(h.rot) * 3, h.z - Math.cos(h.rot) * 3, 0.4); b.x = p.x; b.z = p.z; }
    let c: Foe | null = null, best = 11; if (fort) for (const f of g.foes) if (!f.gone && f.st !== 'sleep' && f.st !== 'idle' && f.st !== 'patrol') { const q = Math.hypot(f.x - b.x, f.z - b.z); if (q < best) { best = q; c = f; } }
    if (c) { if (best < 1.3 + c.r) { b.va(g, dt, Math.atan2(c.x - b.x, c.z - b.z), 0); if (this.aide <= 0) { this.aide = k === 'ours' ? 2 : 2.6; c.hurt(g.dmg(fort), { src: 'skill', knock: 7, stun: c.boss ? 0 : 0.7, ox: b.x, oz: b.z }); g.sound('heavy', 0.6, 0.75, c.x, c.z); g.fx.burst(c.x, 0.9, c.z, { n: 10, color: 0xffd0a0, speed: 4, life: 0.35, size: 0.12 }); } } else b.va(g, dt, Math.atan2(c.x - b.x, c.z - b.z), 7.2); }
    else { const s = Math.sin(h.rot + 2.5), q = Math.cos(h.rot + 2.5), ex = h.x + s * 1.7 - b.x, ez = h.z + q * 1.7 - b.z, e = Math.hypot(ex, ez); b.va(g, dt, Math.atan2(ex, ez), e > 1.1 ? Math.min(12, e * 2.1) : 0);
      if (k === 'biche') h.heal(g.sheet.maxHp * 0.006 * dt, true); else if (k === 'cerf') h.mana(1.6 * dt); else if (this.aide <= 0 && (k === 'renard' || k === 'lapin') && Math.hypot(h.ux, h.uz) > 2) { this.aide = 32 + Math.random() * 22; if (k === 'renard') this.flair(1, b.x, b.z); else g.things.gold(b.x, b.z, 6 + g.run.lvl); g.sound('loot', 0.4, 1.6); } }
    b.pose(dt);
  }
  dispose(): void { for (const b of this.l) b.dispose(); this.l = []; this.ami?.dispose(); this.ami = null; }
}
