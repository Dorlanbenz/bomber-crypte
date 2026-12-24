/** Le cheval : il attend, il répond au sifflet, et on le monte. Mettre pied à terre se fait tout seul au premier coup donné ou reçu. */
import * as THREE from 'three';
import type { Game } from '../game/game.ts';
import type { Actor } from '../render/model.ts';
import { bete } from '../render/ferme.ts';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), SELLE = 1.2;
/** Tourne un os pour qu'il pointe vers une direction du monde, quel que soit le squelette. */
function vise(b: THREE.Object3D | undefined, c: THREE.Object3D | undefined, d: THREE.Vector3): void {
  if (!b || !c || !b.parent) return; b.getWorldPosition(A); c.getWorldPosition(B); B.sub(A).normalize(); Q.setFromUnitVectors(B, D.copy(d).normalize()); b.parent.getWorldQuaternion(P); b.getWorldQuaternion(b.quaternion).premultiply(Q).premultiply(P.invert()); b.updateMatrixWorld(true);
}
export class Monture {
  private g: Game; m: Actor; x: number; z: number; rot = 0; on = false; /** Le héros l'a adopté. */ ami: boolean; private v = 0; private appel = 0; private pas = 0; private os = new Map<string, THREE.Object3D>(); private V = new THREE.Vector3(); private bond = 0;
  constructor(g: Game, x: number, z: number, ami: boolean) { this.g = g; this.x = x; this.z = z; this.ami = ami; this.m = bete('cheval'); g.eng.scene.add(this.m.root); this.rot = 0.8; }
  /** Hauteur ajoutée au corps du héros quand il est en selle. */
  haut = 0;
  get vite(): number { return this.on ? 1.85 : 1; }
  /** Sifflet : monter s'il est là, l'appeler sinon, descendre si l'on est dessus. */
  siffle(): void {
    const g = this.g, h = g.hero; if (!this.ami) return; if (this.on) { this.descend(); return; } const d = Math.hypot(this.x - h.x, this.z - h.z); if (d < 2.6) { this.monte(); return; }
    g.sound('alert', 0.5, 1.7); this.appel = 14; if (d > 26) { const a = g.yaw + Math.PI + (Math.random() - 0.5) * 1.6, p = g.grid.free(h.x + Math.sin(a) * 19, h.z + Math.cos(a) * 19, 0.6); this.x = p.x; this.z = p.z; }
  }
  monte(): void { const g = this.g, h = g.hero; if (this.on || h.dead || h.st !== 'free') return; this.on = true; this.appel = 0; this.bond = 0.3; h.rot = this.rot; g.sound('step', 0.8, 0.7); g.fx.burst(h.x, 0.2, h.z, { n: 8, color: 0x8a7c68, speed: 2, life: 0.5, size: 0.4, grav: -0.2, add: false }); g.hint('selle', 'En selle ! Attaquer, esquiver ou prendre un coup te fait mettre pied à terre.'); }
  descend(): void { if (!this.on) return; const g = this.g, h = g.hero; this.on = false; this.haut = 0; this.v = 0; const p = g.grid.free(h.x + Math.cos(h.rot) * 1.1, h.z - Math.sin(h.rot) * 1.1, 0.4); this.x = p.x; this.z = p.z; this.rot = h.rot; g.sound('step', 0.7, 0.8); }
  update(dt: number): void {
    const g = this.g, h = g.hero; if (this.on) {
      this.x = h.x; this.z = h.z; this.rot = h.rot; this.v = Math.hypot(h.ux, h.uz); this.bond = Math.max(0, this.bond - dt);
      this.pas -= dt * this.v; if (this.pas < 0 && this.v > 1) { this.pas = 1.9; g.sound('step', 0.45, 0.62 + Math.random() * 0.1); if (this.v > 5) g.fx.burst(h.x - Math.sin(h.rot) * 0.8, 0.1, h.z - Math.cos(h.rot) * 0.8, { n: 3, color: 0x7a6e5e, speed: 1, life: 0.5, size: 0.42, grav: -0.25, spread: 0.2, add: false }); }
    } else {
      const dx = h.x - this.x, dz = h.z - this.z, d = Math.hypot(dx, dz); let but = 0; if (this.appel > 0) { this.appel -= dt; if (d < 2) this.appel = 0; else but = d > 6 ? 7.5 : 3; }
      this.v += (but - this.v) * Math.min(1, dt * 4); if (this.v > 0.1) { const a = Math.atan2(dx, dz); this.rot += Math.max(-4 * dt, Math.min(4 * dt, wrap(a - this.rot))); const hit = g.grid.move(this, 0.45, Math.sin(this.rot) * this.v * dt, Math.cos(this.rot) * this.v * dt); if (hit && d > 4) { const p = g.grid.free(this.x + Math.sin(a) * 2.4, this.z + Math.cos(a) * 2.4, 0.5); this.x = p.x; this.z = p.z; } }
    }
    const r = this.m.root; r.position.set(this.x, 0, this.z); r.rotation.y = this.rot; r.visible = Math.hypot(this.x - h.x, this.z - h.z) < 40; if (!r.visible) return; if (this.v > 0.25) this.m.loco?.(this.v, 0, '', ''); else this.m.base('Idle', { fade: 0.25 }); this.m.update(dt);
  }
  /** À appeler juste après l'animation du héros : ses jambes enfourchent la selle. */
  tenir(root: THREE.Object3D): void {
    if (!this.os.size || this.os.get('racine') !== root) { this.os.clear(); this.os.set('racine', root); root.traverse(o => { const n = o.name.toLowerCase().replace(/[^a-z]/g, ''); if ((o as THREE.Bone).isBone && !this.os.has(n)) this.os.set(n, o); }); }
    root.updateMatrixWorld(true); const c = Math.cos(this.rot), s = Math.sin(this.rot), to = (x: number, y: number, z: number): THREE.Vector3 => this.V.set(x * c + z * s, y, -x * s + z * c), hip = this.os.get('hips'); if (hip) { hip.getWorldPosition(A); this.haut = SELLE + Math.sin(this.g.time * Math.min(16, this.v * 1.7)) * 0.035 * Math.min(1, this.v / 4) + this.bond * 0.8 - (A.y - root.position.y); }
    for (const [k, q] of [['l', 1], ['r', -1]] as const) { vise(this.os.get('upperleg' + k), this.os.get('lowerleg' + k), to(q * 0.72, -0.55, 0.5)); vise(this.os.get('lowerleg' + k), this.os.get('foot' + k), to(q * 0.05, -1, -0.12)); }
  }
  dispose(): void { this.on = false; this.g.ride = null; this.m.root.removeFromParent(); this.m.dispose(); }
}
