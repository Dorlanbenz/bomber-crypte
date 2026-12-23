/** Pièges mobiles : scies sur rail et piliers cracheurs de feu. Ils blessent aussi les ennemis, à toi d'en profiter. */
import * as THREE from 'three';
import { T, type Room } from '../core/dungeon.ts';
import { prep } from '../render/assets.ts';
import type { LightSource } from '../render/engine.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';
import { DIFFS, powerOf } from './run.ts';

interface Saw { root: THREE.Group; wheel: THREE.Group; x0: number; z0: number; dx: number; dz: number; len: number; t: number; x: number; z: number; v: number; }
interface Fire { root: THREE.Group; head: THREE.Group; x: number; z: number; a: number; w: number; t: number; on: boolean; hot: THREE.MeshStandardMaterial; light: LightSource; tips: LightSource[]; }
export const JET = 4.3, FIRE_ON = 3.4, FIRE_OFF = 2.6;
/** Le feu coupe, prévient, puis souffle. */
export const firePhase = (t: number): 'off' | 'warn' | 'on' => { const p = t % (FIRE_ON + FIRE_OFF); return p < FIRE_OFF - 0.9 ? 'off' : p < FIRE_OFF ? 'warn' : 'on'; };
const std = (color: number, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }); prep(m); return m; };
const mesh = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

function sawMesh(): THREE.Group {
  const w = new THREE.Group(), s = new THREE.Shape(), N = 14; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 0.72) / N * Math.PI * 2; if (i) s.lineTo(Math.cos(a) * 0.66, Math.sin(a) * 0.66); else s.moveTo(0.66, 0); s.lineTo(Math.cos(b) * 0.88, Math.sin(b) * 0.88); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); g.translate(0, 0, -0.025); mesh(w, g, std(0xb4bac6, { metalness: 0.85, roughness: 0.28 })); const hub = mesh(w, new THREE.CylinderGeometry(0.2, 0.2, 0.18, 12), std(0x7a3a20, { metalness: 0.6 })); hub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) mesh(w, new THREE.BoxGeometry(0.1, 0.34, 0.08), std(0x5a606c, { metalness: 0.7 }), Math.cos(i * 1.571) * 0.42, Math.sin(i * 1.571) * 0.42).rotation.z = i * 1.571 + 1.571; return w;
}

export class Traps {
  g: Game; saws: Saw[] = []; fires: Fire[] = []; private hit = new WeakMap<Foe, number>(); private cd = 0;
  constructor(g: Game) { this.g = g; }

  populate(): void {
    const g = this.g, L = g.run.level + (g.run.loop ?? 0) * 5; let n = 0;
    for (const r of g.d.rooms) {
      if (r.kind === 'trap') { if (g.rng.chance(0.65)) { for (const t of g.things.list.filter(o => o.kind === 'spikes' && o.room === r.id)) if (g.rng.chance(0.6)) g.things.remove(t); if (L > 1 && g.rng.chance(0.5)) this.fire(r); else { this.saw(r); this.saw(r); } } }
      else if (r.kind === 'combat' && L > 0 && n < 2 && g.rng.chance(0.3)) { if (L > 1 && g.rng.chance(0.45) ? this.fire(r) : this.saw(r)) n++; }
    }
  }
  /** Cherche la plus longue ligne libre de la salle et y pose un rail. */
  saw(r: Room): boolean {
    const g = this.g, d = g.d, bad = (x: number, y: number): boolean => { const X = mid(x), Z = mid(y); return d.tiles[y * d.w + x] !== T.FLOOR || g.things.list.some(t => t.kind !== 'spikes' && Math.hypot(t.x - X, t.z - Z) < 1.7) || r.doors.some(o => Math.hypot(o % d.w - x, Math.floor(o / d.w) - y) < 2) || this.saws.some(s => { const k = Math.max(0, Math.min(1, ((X - s.x0) * s.dx + (Z - s.z0) * s.dz) / (s.len * s.len))); return Math.hypot(s.x0 + s.dx * k - X, s.z0 + s.dz * k - Z) < 3; }); };
    const L: [number, number, number, number][] = []; for (const h of [true, false]) for (let j = 1; j < (h ? r.h : r.w) - 1; j++) { let from = -1; const n = h ? r.w : r.h; for (let i = 0; i <= n; i++) { const x = h ? r.x + i : r.x + j, y = h ? r.y + j : r.y + i, ko = i === n || bad(x, y); if (!ko && from < 0) from = i; if (ko && from >= 0) { if (i - from >= 4) { const e = i - 1, a: [number, number, number, number] = h ? [r.x + from, y, r.x + e, y] : [x, r.y + from, x, r.y + e]; if (g.grid.clear(mid(a[0]), mid(a[1]), mid(a[2]), mid(a[3]))) L.push(a); } from = -1; } } }
    if (!L.length) return false; const len = (a: number[]): number => Math.abs(a[2] - a[0]) + Math.abs(a[3] - a[1]), m = Math.max(...L.map(len)), a = g.rng.pick(L.filter(q => len(q) >= m - 1)); this.rail(mid(a[0]), mid(a[1]), mid(a[2]), mid(a[3])); return true;
  }
  rail(x0: number, z0: number, x1: number, z1: number): void {
    const root = new THREE.Group(), wheel = sawMesh(), dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), slot = new THREE.Group(); slot.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); slot.rotation.y = Math.atan2(-dz, dx); wheel.rotation.order = 'YXZ'; wheel.rotation.y = slot.rotation.y;
    mesh(slot, new THREE.BoxGeometry(len + 1.5, 0.03, 0.46), std(0x4a4650, { metalness: 0.7, roughness: 0.45 }), 0, 0.012); mesh(slot, new THREE.BoxGeometry(len + 1.3, 0.03, 0.2), std(0x08070a, { roughness: 1 }), 0, 0.02); for (const s of [-1, 1]) mesh(slot, new THREE.CylinderGeometry(0.34, 0.4, 0.1, 10), std(0x5a3a24, { metalness: 0.6 }), s * (len / 2 + 0.75), 0.03); root.add(slot, wheel); this.g.eng.scene.add(root);
    this.saws.push({ root, wheel, x0, z0, dx, dz, len, t: this.g.rng.range(0, 6), x: x0, z: z0, v: 0 });
  }
  fire(r: Room): boolean {
    const g = this.g, d = g.d, C: [number, number][] = []; for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) { if (d.tiles[y * d.w + x] !== T.FLOOR || g.things.list.some(t => t.kind !== 'spikes' && Math.hypot(t.x - mid(x), t.z - mid(y)) < 2.8) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(o => g.grid.solid(mid(x + o[0]), mid(y + o[1])) || !g.grid.clear(mid(x), mid(y), mid(x + o[0]), mid(y + o[1])))) continue; C.push([x, y]); }
    if (!C.length) return false; const c = g.rng.pick(C); this.pillar(mid(c[0]), mid(c[1])); return true;
  }
  pillar(x: number, z: number): void {
    const g = this.g, root = new THREE.Group(), head = new THREE.Group(), stone = std(0x6e675f, { roughness: 0.95 }), iron = std(0x3a3a44, { metalness: 0.75, roughness: 0.4 }), hot = std(0x2a1410, { emissive: 0xff5a14, emissiveIntensity: 0 }); root.position.set(x, 0, z);
    mesh(root, new THREE.CylinderGeometry(0.58, 0.68, 0.3, 8), stone, 0, 0.15); mesh(root, new THREE.CylinderGeometry(0.4, 0.46, 0.5, 8), stone, 0, 0.5); head.position.y = 0.95; mesh(head, new THREE.CylinderGeometry(0.48, 0.44, 0.46, 12), iron); mesh(head, new THREE.CylinderGeometry(0.2, 0.48, 0.3, 12), iron, 0, 0.36); mesh(head, new THREE.TorusGeometry(0.47, 0.045, 6, 20), hot, 0, 0.12).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const m = mesh(head, new THREE.CylinderGeometry(0.17, 0.12, 0.36, 10), iron, 0, -0.02, s * 0.55); m.rotation.x = s * Math.PI / 2; const f = mesh(head, new THREE.CircleGeometry(0.13, 12), hot, 0, -0.02, s * 0.74); if (s < 0) f.rotation.y = Math.PI; } root.add(head); g.eng.scene.add(root); g.grid.add({ x, z, r: 0.62 });
    const add = (p: number): LightSource => g.eng.addLight(new THREE.Vector3(x, 1.3, z), 0xff7a28, p, 7, 0.3); this.fires.push({ root, head, x, z, a: g.rng.range(0, 6.28), w: g.rng.chance(0.5) ? 0.75 : -0.75, t: g.rng.range(0, 5), on: false, hot, light: add(0), tips: [add(0)] });
  }

  private cut(x: number, z: number, near: (px: number, pz: number, r: number) => boolean, dmg: number, burn: boolean): void {
    const g = this.g, h = g.hero, P = powerOf(g.run); if (this.cd <= 0 && !h.dead && h.y < 0.6 && near(h.x, h.z, 0.4)) { this.cd = 0.7; if (h.hurt(dmg * Math.pow(P, 0.7) * DIFFS[g.run.diff].dmg, { x, z, knock: burn ? 3 : 7 }) === 'hit') g.hint('pieges', 'Ces pièges blessent tout le monde. Attire les ennemis dedans.'); }
    for (const f of [...g.foes]) if (!f.gone && !f.def.phase && (this.hit.get(f) ?? 0) < g.time && near(f.x, f.z, f.r)) { this.hit.set(f, g.time + 0.75); f.hurt(dmg * 1.7 * P, { src: 'skill', ox: x, oz: z, knock: burn ? 1.5 : 5 }); }
  }
  update(dt: number): void {
    const g = this.g, h = g.hero; this.cd -= dt;
    for (const s of this.saws) {
      s.t += dt; const w = Math.min(1.5, 5.4 / s.len), k = 0.5 - 0.5 * Math.cos(s.t * w), v = Math.sin(s.t * w) * 0.5 * w * s.len; s.x = s.x0 + s.dx * k; s.z = s.z0 + s.dz * k; s.wheel.position.set(s.x, 0.12, s.z); s.wheel.rotation.z -= dt * (5 + Math.abs(v) * 2.4) * (v < 0 ? -1 : 1); const d = Math.hypot(h.x - s.x, h.z - s.z); if (d > 16) continue; if (Math.random() < dt * (4 + Math.abs(v) * 5)) g.fx.burst(s.x, 0.12, s.z, { n: 2, color: 0xffe0a0, color2: 0xff8020, speed: 3.4, up: 2.4, life: 0.3, size: 0.06, dir: { x: -s.dx / s.len * Math.sign(v || 1), z: -s.dz / s.len * Math.sign(v || 1) }, cone: 0.5 });
      if (v * s.v < 0 && d < 9) g.sound('spikes', 0.22, 0.6, s.x, s.z); s.v = v; const ux = s.dx / s.len, uz = s.dz / s.len; this.cut(s.x, s.z, (x, z, r) => { const a = (x - s.x) * ux + (z - s.z) * uz, b = Math.abs((x - s.x) * -uz + (z - s.z) * ux); return Math.abs(a) < 0.82 + r * 0.5 && b < 0.16 + r; }, 15, false);
    }
    for (const f of this.fires) {
      f.t += dt; const p = firePhase(f.t), on = p === 'on', d = Math.hypot(h.x - f.x, h.z - f.z), sx = Math.sin(f.a), cz = Math.cos(f.a); if (on) f.a += f.w * dt; f.head.rotation.y = f.a; if (on && !f.on && d < 13) g.sound('fire', 0.55, 0.8, f.x, f.z); f.on = on; const heat = on ? 4 : p === 'warn' ? 1.6 + Math.sin(f.t * 22) * 0.9 : 0.25; f.hot.emissiveIntensity += (heat - f.hot.emissiveIntensity) * Math.min(1, dt * 12); f.light.power = on ? 17 : p === 'warn' ? 6 : 1; const o = Math.sin(f.t * 2.1) > 0 ? 1 : -1; f.tips[0].power = on ? 12 : 0; f.tips[0].pos.set(f.x + sx * 2.8 * o, 1, f.z + cz * 2.8 * o);
      if (d > 17) continue; for (const s of [-1, 1]) { const X = sx * s, Z = cz * s, x = f.x + X * 0.85, z = f.z + Z * 0.85; if (p === 'warn') { if (Math.random() < dt * 16) g.fx.burst(x, 0.9, z, { n: 1, color: 0xffb050, color2: 0x802010, speed: 1.2, up: 0.8, life: 0.4, size: 0.12, dir: { x: X, z: Z }, cone: 0.3 }); }
        else if (on) { g.fx.burst(x, 0.88, z, { n: 2, color: 0xffc860, color2: 0xff3a08, speed: 9, up: 0.25, life: 0.42, size: 0.3, grav: -0.6, dir: { x: X, z: Z }, cone: 0.16, grow: 1.6 }); if (Math.random() < dt * 9) g.fx.burst(f.x + X * 3.4, 1, f.z + Z * 3.4, { n: 1, color: 0x4a4038, speed: 1, up: 1.4, life: 0.8, size: 0.5, grav: -0.5, add: false }); } }
      if (on) for (const k of [-1, 1]) if (g.grid.clear(f.x + sx * k * 0.8, f.z + cz * k * 0.8, f.x + sx * k * 2.6, f.z + cz * k * 2.6, true)) g.pools.react(f.x + sx * k * 2.6, f.z + cz * k * 2.6, 0.2, 'burn', false);
      if (on) this.cut(f.x, f.z, (x, z, r) => { const a = (x - f.x) * sx + (z - f.z) * cz, b = Math.abs((x - f.x) * cz - (z - f.z) * sx); return Math.abs(a) > 0.5 && Math.abs(a) < JET + r * 0.5 && b < 0.3 + r && g.grid.clear(f.x + sx * Math.sign(a) * 0.8, f.z + cz * Math.sign(a) * 0.8, x, z, true); }, 13, true);
    }
  }
  clear(): void { const g = this.g; for (const t of [...this.saws, ...this.fires]) { t.root.removeFromParent(); t.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); } for (const f of this.fires) for (const l of [f.light, ...f.tips]) g.eng.removeLight(l); this.saws = []; this.fires = []; }
}
