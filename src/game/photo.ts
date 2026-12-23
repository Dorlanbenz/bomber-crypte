/** Mode photo : le temps s'arrête, la caméra tourne autour du héros, l'image se met en couleurs et s'enregistre. */
import { lookOf } from '../data/looks.ts';
import type { Game } from './game.ts';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class Photo {
  g: Game; x: number; z: number; h = 0.9; y: number; p = 0.34; d = 7.5; fov = 36; bars = true; look: string; private off: () => void; private cur: { x: number; z: number; h: number; y: number; p: number; d: number };
  constructor(g: Game) {
    this.g = g; this.x = g.hero.x; this.z = g.hero.z; this.y = g.yaw; this.look = lookOf(g.opt.look).id; this.cur = { x: this.x, z: this.z, h: 1, y: g.yaw, p: 0.8, d: 14 }; g.eng.shake = 0;
    const move = (e: PointerEvent): void => { if (!(e.buttons & 3) || (e.target as HTMLElement).closest?.('button,input')) return; if (e.buttons & 2) { this.slide(-e.movementX * 0.004 * this.d * 0.6, -e.movementY * 0.004 * this.d * 0.6); return; } this.y -= e.movementX * 0.006; this.p = clamp(this.p + e.movementY * 0.004, 0.04, 1.45); };
    const wheel = (e: WheelEvent): void => { this.d = clamp(this.d * (e.deltaY > 0 ? 1.1 : 0.91), 2.4, 20); }; const menu = (e: Event): void => e.preventDefault();
    addEventListener('pointermove', move); addEventListener('wheel', wheel, { passive: true }); addEventListener('contextmenu', menu);
    this.off = () => { removeEventListener('pointermove', move); removeEventListener('wheel', wheel); removeEventListener('contextmenu', menu); };
  }
  /** Décale le point visé dans le plan de l'écran, sans quitter les environs du héros. */
  private slide(r: number, u: number): void { const c = Math.cos(this.y), s = Math.sin(this.y), h = this.g.hero; this.x = clamp(this.x + r * c, h.x - 7, h.x + 7); this.z = clamp(this.z - r * s, h.z - 7, h.z + 7); this.h = clamp(this.h - u, 0.2, 3.5); }
  frame(dt: number): void {
    const g = this.g, I = g.input, k = Math.min(1, dt * 10), C = this.cur, m = I.move, v = dt * 4; if (m.x || m.y) { const c = Math.cos(this.y), s = Math.sin(this.y), h = g.hero; this.x = clamp(this.x + (m.x * c + m.y * s) * v, h.x - 7, h.x + 7); this.z = clamp(this.z + (-m.x * s + m.y * c) * v, h.z - 7, h.z + 7); }
    if (I.aimPad) { this.y -= I.aimPad.x * dt * 2; this.p = clamp(this.p + I.aimPad.y * dt * 1.4, 0.04, 1.45); } I.wheel = 0;
    C.x += (this.x - C.x) * k; C.z += (this.z - C.z) * k; C.h += (this.h - C.h) * k; C.y += (this.y - C.y) * k; C.p += (this.p - C.p) * k; C.d += (this.d - C.d) * k;
    const c = g.eng.camera; if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); } g.place(C.x, C.z, C.p, C.d, C.y, C.h); g.eng.letterbox += ((this.bars ? 1 : 0) - g.eng.letterbox) * k;
  }
  setLook(id: string): void { this.look = id; this.g.eng.setLook(lookOf(id)); }
  /** Rend une image au format choisi et la propose en téléchargement. */
  save(): string {
    const g = this.g, E = g.eng; E.render(0, 0); const u = E.renderer.domElement.toDataURL('image/png'), a = document.createElement('a'), d = new Date(), z = (n: number): string => String(n).padStart(2, '0');
    a.href = u; a.download = `BomberCrypte ${z(d.getHours())}h${z(d.getMinutes())}m${z(d.getSeconds())}.png`; if (!navigator.webdriver) a.click(); g.sound('perfect', 0.6, 1.6); return u;
  }
  close(): void { this.off(); const c = this.g.eng.camera; c.fov = 36; c.updateProjectionMatrix(); this.g.eng.setLook(lookOf(this.g.opt.look)); }
}
