/** Flaques : l'eau conduit la foudre et gèle, l'huile prend feu. Tout le monde peut s'y faire prendre. */
import * as THREE from 'three';
import { T, type Room } from '../core/dungeon.ts';
import type { LightSource } from '../render/engine.ts';
import { poolMesh, type PoolMat } from '../render/pool.ts';
import type { Elem } from './combat.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';
import { DIFFS, powerOf } from './run.ts';

export type PoolState = 'calme' | 'foudre' | 'glace' | 'feu' | 'sec';
interface Pool { x: number; z: number; r: number; oil: boolean; st: PoolState; t: number; tick: number; by: boolean; m: THREE.Mesh<THREE.BufferGeometry, PoolMat>; light: LightSource | null; }
const LAST: Record<PoolState, number> = { calme: 0, foudre: 2.6, glace: 5, feu: 5, sec: 0 };
/** Ce que devient une flaque touchée par un élément, ou null si rien ne se passe. */
export const reaction = (oil: boolean, st: PoolState, e: Elem): PoolState | null => st === 'sec' || st === 'feu' ? null : oil ? (e === 'burn' ? 'feu' : null) : e === 'shock' ? (st === 'foudre' ? null : 'foudre') : e === 'frost' ? (st === 'glace' ? null : 'glace') : e === 'burn' && st === 'glace' ? 'calme' : null;

export class Pools {
  g: Game; list: Pool[] = [];
  constructor(g: Game) { this.g = g; }

  populate(): void {
    const g = this.g, L = g.run.level, oil = [0.5, 0, 0.8, 0, 0.5][L] ?? 0.5; let n = 0;
    for (const r of g.d.rooms) { if (!['combat', 'arena', 'trap'].includes(r.kind) || n > 6 || !g.rng.chance(0.42)) continue; const o = g.rng.chance(oil); if (this.place(r, o)) n++; if (g.rng.chance(0.4) && this.place(r, o)) n++; }
  }
  private place(r: Room, oil: boolean): boolean {
    const g = this.g, d = g.d, R = g.rng.range(1.7, 2.5), C: [number, number][] = [];
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) { const X = mid(x), Z = mid(y); let ok = !g.things.list.some(t => Math.hypot(t.x - X, t.z - Z) < R * 0.75) && !this.list.some(p => Math.hypot(p.x - X, p.z - Z) < p.r + R + 0.3); for (let k = 0; ok && k < 9; k++) { const a = k * 0.785, q = k === 8 ? 0 : R, u = Math.floor((X + Math.cos(a) * q) / 2), v = Math.floor((Z + Math.sin(a) * q) / 2); if (d.tiles[v * d.w + u] !== T.FLOOR) ok = false; } if (ok) C.push([X, Z]); }
    if (!C.length) return false; const c = g.rng.pick(C); this.add(c[0], c[1], R, oil); return true;
  }
  add(x: number, z: number, r: number, oil: boolean): Pool { const m = poolMesh(r, oil); m.position.x = x; m.position.z = z; this.g.eng.scene.add(m); const p: Pool = { x, z, r, oil, st: 'calme', t: 0, tick: 0, by: true, m, light: null }; this.list.push(p); return p; }

  /** Un élément touche le sol en x, z. `by` : vrai si le héros en est la cause. */
  react(x: number, z: number, r: number, e: Elem | undefined, by = true): void {
    if (!e) return; const g = this.g;
    for (const p of this.list) {
      if (Math.hypot(p.x - x, p.z - z) > p.r * 0.92 + r) continue; const s = reaction(p.oil, p.st, e); if (!s) continue; p.st = s; p.t = 0; p.tick = 0.12; p.by = by;
      if (s === 'foudre') { g.sound('zap', 0.9, 0.8, p.x, p.z); g.fx.ring(p.x, p.z, p.r, 0x80c0ff, 0.4); }
      if (s === 'glace') { g.sound('ice', 0.8, 1.1, p.x, p.z); g.fx.shards(p.x, p.z, 0xa0e0ff, 9, p.r * 0.6, 0.18, 2.5); }
      if (s === 'calme') this.steam(p, 14);
      if (s === 'feu') { g.sound('fire', 1, 0.75, p.x, p.z); g.fx.ring(p.x, p.z, p.r, 0xff8a30, 0.5); g.webs.burn(p.x, p.z, p.r); p.light = g.eng.addLight(new THREE.Vector3(p.x, 1.2, p.z), 0xff7a28, 0, 8, 0.4); }
      if (s !== 'calme' && by) g.pop(p.x, 1.2, p.z, s === 'foudre' ? 'ÉLECTRISÉE' : s === 'glace' ? 'GELÉE' : 'EMBRASÉE', 'counter');
    }
  }
  private steam(p: Pool, n: number): void { this.g.fx.burst(p.x, 0.3, p.z, { n, color: 0xb8c8d0, color2: 0x50606a, speed: 1, up: 2, life: 1.3, size: 0.7, grav: -0.5, drag: 1.5, spread: p.r * 0.7, add: false, grow: 1.5 }); }
  private inside(p: Pool, o: { x: number; z: number; y?: number }): boolean { return (o.y ?? 0) < 0.5 && Math.hypot(o.x - p.x, o.z - p.z) < p.r * 0.9; }

  update(dt: number): void {
    const g = this.g, h = g.hero, to = (v: number, a: number, k: number): number => v + (a - v) * Math.min(1, dt * k);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i], u = p.m.material.uniforms; p.t += dt; u.Z.value = p.st === 'foudre' ? Math.min(1, (LAST.foudre - p.t) * 3) : 0; u.I.value = to(u.I.value, p.st === 'glace' ? 1 : 0, 5); if (u.I.value < 0.01) u.I.value = 0; u.F.value = to(u.F.value, p.st === 'feu' ? Math.min(1, (LAST.feu - p.t) * 1.2) : 0, 5); if (u.F.value < 0.01) u.F.value = 0; if (p.st === 'feu' || p.st === 'sec') u.D.value = to(u.D.value, 1, 0.7);
      if (p.light) { p.light.power = u.F.value * 30 * (0.85 + Math.sin(g.time * 13 + i) * 0.15); if (p.st === 'sec' && p.light.power < 0.4) { g.eng.removeLight(p.light); p.light = null; } }
      if (p.st === 'calme') { if (Math.hypot(h.x - p.x, h.z - p.z) < p.r + 2) g.hint(p.oil ? 'huile' : 'eau', p.oil ? 'Cette flaque est de l’huile : une bombe ou une flamme l’embrase. Attires-y les ennemis.' : 'L’eau conduit la foudre et gèle. Attires-y les ennemis avant de frapper.'); continue; }
      if (p.st === 'sec') continue;
      if (p.t > LAST[p.st]) { p.st = p.st === 'feu' ? 'sec' : 'calme'; continue; }
      if (p.st === 'feu') { if (Math.random() < dt * 26) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * p.r * 0.85; g.fx.burst(p.x + Math.cos(a) * q, 0.15, p.z + Math.sin(a) * q, { n: 2, color: 0xffb040, color2: 0xff2a08, speed: 0.5, up: 3.2, life: 0.75, size: 0.34, grav: -2, spread: 0.2 }); } for (const o of this.list) if (o.oil && o.st === 'calme' && p.t > 0.35 && Math.hypot(o.x - p.x, o.z - p.z) < o.r + p.r + 1) this.react(o.x, o.z, 0, 'burn', p.by); }
      p.tick -= dt; if (p.tick > 0) continue; p.tick = p.st === 'glace' ? 0.25 : 0.5; const P = powerOf(g.run);
      for (const f of [...g.foes]) {
        if (f.gone || !this.inside(p, f)) continue;
        if (p.st === 'glace') { if (!this.iced.has(f)) { this.iced.add(f); f.freeze(1.6); } }
        else if (p.st === 'foudre') { f.hurt((p.by ? 8 : 5) * P, { src: 'skill', quiet: true, knock: 0 }); if (!f.gone && !this.shocked.has(f)) { this.shocked.add(f); f.stun(0.7); } g.fx.burst(f.x, f.h * 0.6, f.z, { n: 5, color: 0xa0d0ff, speed: 3, life: 0.25, size: 0.1, grav: 0 }); }
        else f.hurt((p.by ? 7 : 5) * P, { src: 'skill', quiet: true, elem: 'burn', knock: 0 });
      }
      if (p.st !== 'glace' && p.t > 0.6 && !h.dead && h.st !== 'dodge' && this.inside(p, h)) h.hurt(5 * Math.pow(P, 0.7) * DIFFS[g.run.diff].dmg, { x: p.x, z: p.z, knock: 1 });
    }
  }
  private iced = new WeakSet<Foe>(); private shocked = new WeakSet<Foe>();
  clear(): void { for (const p of this.list) { p.m.removeFromParent(); p.m.material.dispose(); if (p.light) this.g.eng.removeLight(p.light); } this.list = []; this.iced = new WeakSet(); this.shocked = new WeakSet(); }
}
