/** Niveaux bonus : trois surprises d'une minute, sur le chemin du retour. On n'y perd rien, on n'y revient jamais deux fois de suite. */
import * as THREE from 'three';
import { T, CELL } from '../core/dungeon.ts';
import { TOUCH } from '../ui/touch.ts';
import type { ZoneId } from './zones.ts';
import type { Tale } from './tale.ts';

export const BONUS = ['ventre', 'follets', 'pluie'] as const;
export const isBonus = (z: ZoneId): boolean => (BONUS as readonly string[]).includes(z);
const TIME: Record<string, number> = { ventre: 45, follets: 40, pluie: 40 };
const OPEN: Record<string, [string, string]> = { ventre: ['Avalé !', 'Un coffre t’a mangé. Casse tout, prends tout.'], follets: ['La nuit des follets', 'Attrape-les en courant. Les dorés valent cinq.'], pluie: ['Il pleut des bombes', 'Reste debout. Chaque vague évitée paie.'] };
interface Fly { x: number; z: number; a: number; m: THREE.Mesh; gold: boolean; t: number; }

export class Bonus {
  private T: Tale; private left: number; private kind: string; private n = 0; private hits = 0; private tick = 0; private wave = 0; private flies: Fly[] = []; private over = false; private hp = 0; private gold0 = 0; private shown = '';
  constructor(tale: Tale) {
    this.T = tale; this.kind = tale.zone.id; this.left = TIME[this.kind]; const g = tale.g; this.hp = g.run.hp; this.gold0 = g.run.gold; g.run.bombs = g.sheet.bombMax; g.hint('bonus-' + this.kind, OPEN[this.kind][1]); g.sound('gong');
    if (this.kind === 'follets') { const geo = new THREE.IcosahedronGeometry(0.17, 1), blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 2.2, 3), fog: false }), or = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.1, 0.5), fog: false }); for (let i = 0; i < 26; i++) { const p = this.spot(), gold = i % 7 === 3, m = new THREE.Mesh(geo, gold ? or : blue); if (gold) m.scale.setScalar(1.5); g.eng.scene.add(m); this.flies.push({ ...p, a: Math.random() * 6.28, m, gold, t: i }); } }
  }
  /** Une case libre au hasard. */
  private spot(): { x: number; z: number } { const g = this.T.g, r = g.d.rooms[0]; for (let k = 0; k < 40; k++) { const x = (g.rng.int(r.x, r.x + r.w - 1) + 0.5) * CELL, z = (g.rng.int(r.y, r.y + r.h - 1) + 0.5) * CELL; if (g.grid.tile(x, z) === T.FLOOR && !g.grid.solid(x, z)) return { x, z }; } return { x: g.hero.x, z: g.hero.z }; }
  get text(): string { const s = Math.max(0, Math.ceil(this.left)); return this.over ? 'Terminé' : `${s} s · ${this.kind === 'ventre' ? `${Math.max(0, this.T.g.run.gold - this.gold0)} or` : this.kind === 'follets' ? `${this.n} follet${this.n > 1 ? 's' : ''}` : `${this.wave} vague${this.wave > 1 ? 's' : ''}, touché ${this.hits} fois`}`; }

  update(dt: number): void {
    if (this.over) return; const g = this.T.g, h = g.hero; this.left -= dt; this.tick += dt; if (this.text !== this.shown) { this.shown = this.text; g.ui.objective(this.shown); if (this.left < 5.5 && this.left > 0.2) g.sound('ui', 0.7, 1.3); }
    // Ici on ne meurt pas : un coup coûte des points, jamais la partie.
    if (g.run.hp < this.hp - 0.5) { this.hits++; } if (g.run.hp < g.sheet.maxHp * 0.35) g.run.hp = g.sheet.maxHp * 0.35; this.hp = g.run.hp;
    if (this.kind === 'ventre') this.belly(); else if (this.kind === 'follets') this.chase(dt, h.x, h.z); else this.rain();
    if (this.left <= 0) this.finish();
  }
  private belly(): void {
    const g = this.T.g; if (this.tick < (TOUCH ? 0.5 : 0.34)) return; this.tick = 0; this.wave++; g.run.bombs = Math.max(g.run.bombs, 2); if (g.things.picks.length < (TOUCH ? 40 : 70)) { const p = this.spot(); g.things.drop('coin', p.x, p.z, 1 + Math.ceil(g.run.level * 0.5)); g.fx.burst(p.x, 0.8, p.z, { n: 3, color: 0xffd070, speed: 1.6, up: 2, life: 0.5, size: 0.1 }); }
    if (this.wave % 26 === 12 && g.foes.filter(f => !f.gone).length < 3) { const p = this.spot(); g.spawn('mimic', p.x, p.z, { room: 0, alert: true }); g.pop(p.x, 1.9, p.z, 'Une dent !', 'bad'); }
  }
  private chase(dt: number, hx: number, hz: number): void {
    const g = this.T.g; for (const f of this.flies) {
      if (!f.m.visible) continue; f.t += dt; const dx = f.x - hx, dz = f.z - hz, d = Math.hypot(dx, dz), run = d < 4.2; const want = run ? Math.atan2(dx, dz) + Math.sin(f.t * 5) * 0.9 : f.a + Math.sin(f.t * 1.7) * dt * 2; f.a = want; const v = run ? (f.gold ? 5.2 : 4.1) : 1.3, q = { x: f.x, z: f.z }; if (g.grid.move(q, 0.3, Math.sin(want) * v * dt, Math.cos(want) * v * dt)) f.a += 2.2; f.x = q.x; f.z = q.z; f.m.position.set(f.x, 1 + Math.sin(f.t * 3) * 0.25, f.z);
      if (d < 1.15) { f.m.visible = false; const k = f.gold ? 5 : 1; this.n += k; g.sound('coin', 1, 1 + Math.min(1, this.n * 0.03)); g.pop(f.x, 1.7, f.z, `+${k}`, 'good'); g.fx.burst(f.x, 1, f.z, { n: TOUCH ? 8 : 18, color: f.gold ? 0xffc040 : 0x80d0ff, speed: 3, up: 2.4, life: 0.6, size: 0.12 }); g.combat.after(3, () => { if (this.over) return; const p = this.spot(); f.x = p.x; f.z = p.z; f.m.visible = true; }); }
    }
  }
  private rain(): void {
    const g = this.T.g, h = g.hero, k = 1 - this.left / TIME.pluie; if (this.tick < 2.3 - k * 1.1) return; this.tick = 0; this.wave++; const n = Math.min(TOUCH ? 7 : 9, 2 + Math.floor(k * 8)), dmg = g.sheet.maxHp * 0.08;
    for (let i = 0; i < n; i++) { const near = i < 2, p = near ? g.grid.free(h.x + (Math.random() - 0.5) * 5, h.z + (Math.random() - 0.5) * 5, 0.5) : this.spot(), b = g.combat.bomb(p.x, p.z, 2 + (i % 3 === 0 ? 1 : 0), dmg, true, 1.5 + Math.random() * 0.5); g.fx.pillar(b.x, b.z, 0.35, 5, 0xff7040, 0.35); }
    if (this.wave % 2 === 0) { const p = this.spot(); for (let i = 0; i < 3; i++) g.things.drop('coin', p.x, p.z, 2 + g.run.level); }
  }
  private finish(): void {
    this.over = true; const g = this.T.g, L = g.run.level; for (const f of this.flies) f.m.visible = false; for (const f of g.foes) if (!f.gone) f.vanish(); g.sound('win');
    const score = this.kind === 'ventre' ? Math.min(3, Math.floor((g.run.gold - this.gold0) / (110 + L * 60))) : this.kind === 'follets' ? Math.min(3, Math.floor(this.n / 9)) : Math.max(0, 3 - Math.floor(this.hits / 2)); g.ui.banner(['Raté de peu', 'Pas mal', 'Très bien', 'Parfait'][score], true);
    g.run.hp = Math.max(g.run.hp, g.sheet.maxHp * 0.6); this.T.story.zone = 'lumignon'; this.T.earn((8 + L * 6) * (1 + score) , 4 + score * 4, OPEN[this.kind][0]); if (score >= 2) g.combat.after(0.8, () => { const t = g.things.make('chest', g.hero.x, g.hero.z - 2, 0, 0, score === 3 ? 'epic' : 'rare'); if (t) { g.sound('win', 0.7); g.fx.pillar(t.x, t.z, 1, 6, 0xffd070, 1); } });
    g.ui.objective(score >= 2 ? 'Un coffre, un vrai cette fois' : 'Terminé'); g.combat.after(score >= 2 ? 8 : 2.6, () => this.T.go('lumignon'));
  }
  dispose(): void { for (const f of this.flies) f.m.removeFromParent(); const f = this.flies[0]; if (f) { f.m.geometry.dispose(); for (const q of this.flies.slice(0, 4)) (q.m.material as THREE.Material).dispose(); } }
}
