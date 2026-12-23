/** Toiles d'araignée : elles freinent, l'esquive les déchire, le feu les brûle. */
import type * as THREE from 'three';
import { webMesh } from '../render/critter.ts';
import type { Game } from './game.ts';

export const WEB_R = 1.75, WEB_LIFE = 11, WEB_SLOW = 0.48;
export class Webs {
  g: Game; list: { x: number; z: number; t: number; m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }[] = []; stuck = false;
  constructor(g: Game) { this.g = g; }
  add(x: number, z: number): void { const m = webMesh(WEB_R); m.position.x = x; m.position.z = z; m.rotation.y = Math.random() * 6; this.g.eng.scene.add(m); this.list.push({ x, z, t: 0, m }); if (this.list.length > 7) this.list[0].t = Math.max(this.list[0].t, WEB_LIFE - 0.4); }
  /** Le feu ou une explosion consume les toiles touchées. */
  burn(x: number, z: number, r: number): void { for (const w of this.list) if (w.t < WEB_LIFE - 0.5 && Math.hypot(w.x - x, w.z - z) < r + WEB_R * 0.7) { w.t = WEB_LIFE - 0.5; w.m.material.uniforms.B.value = 1; this.g.fx.burst(w.x, 0.2, w.z, { n: 16, color: 0xffb050, color2: 0xff3a10, speed: 1.6, up: 4, life: 0.6, size: 0.16, spread: 1.2 }); } }
  update(dt: number): void {
    const g = this.g, h = g.hero; let on = false;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i]; w.t += dt; const u = w.m.material.uniforms; u.A.value = Math.min(1, w.t * 5) * Math.min(1, Math.max(0, (WEB_LIFE - w.t) * 2)); w.m.scale.setScalar(WEB_R * Math.min(1, 0.3 + w.t * 4));
      if (w.t > WEB_LIFE) { w.m.removeFromParent(); w.m.material.dispose(); this.list.splice(i, 1); continue; }
      if (w.t > WEB_LIFE - 0.5 || h.dead || Math.hypot(h.x - w.x, h.z - w.z) > WEB_R * 0.9) continue;
      if (h.st === 'dodge') { w.t = WEB_LIFE - 0.4; g.sound('dodge', 0.5, 1.5, w.x, w.z); g.fx.burst(w.x, 0.3, w.z, { n: 14, color: 0xe0e8ff, speed: 2.6, up: 2, life: 0.6, size: 0.1, spread: 1 }); continue; } on = true;
    }
    if (on && !this.stuck) { g.hint('toile', 'Tu es englué dans une toile. Une esquive la déchire, le feu et les bombes la brûlent.'); g.sound('step', 0.7, 0.6, h.x, h.z); } this.stuck = on;
  }
  clear(): void { for (const w of this.list) { w.m.removeFromParent(); w.m.material.dispose(); } this.list = []; this.stuck = false; }
}
