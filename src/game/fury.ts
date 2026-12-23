/** Fureur : la jauge se remplit en jouant bien (coups, parades, esquives parfaites) et se dépense d'un coup, touche W. */
import * as THREE from 'three';
import type { Game } from './game.ts';
import type { HeroId } from '../data/items.ts';
import { clone } from '../render/assets.ts';
import { orb } from '../render/fx.ts';

export const FURY: Record<HeroId, { n: string; d: string; col: number }> = {
  chevalier: { n: 'Dernier rempart', d: 'Neuf épées de lumière tombent sur les ennemis proches. Te rend un quart de ta vie.', col: 0xffd890 },
  artificier: { n: 'Bouquet final', d: 'Quatorze fusées, puis une seule grosse détonation. Recharge tes bombes.', col: 0xff8a40 },
  mage: { n: 'Heure figée', d: 'Le temps s’arrête pour les ennemis, la foudre les prend un par un. Rend ton mana.', col: 0xb090ff },
};
let until = 0;
export function gainFury(g: Game, n: number): void {
  if (g.time < until && until - g.time < 4) return;
  const R = g.run, a = R.fury ?? 0; if (a >= 100 || g.hero.dead) return; R.fury = Math.min(100, a + n);
  if (R.fury >= 100) { g.sound('level', 0.7, 1.3); g.pop(g.hero.x, 2.6, g.hero.z, 'FUREUR PRÊTE', 'perfect'); g.fx.ring(g.hero.x, g.hero.z, 2.6, FURY[R.hero].col, 0.6); g.hint('fury', 'Ta fureur est pleine : ' + (g.input.tactile ? 'touche la flamme' : 'appuie sur W') + ' pour la déchaîner. Elle se remplit avec les coups, les parades et les esquives parfaites.'); }
}
const near = (g: Game, r: number) => g.foes.filter(f => !f.gone && f.hp > 0 && Math.hypot(f.x - g.hero.x, f.z - g.hero.z) < r).sort((a, b) => Math.hypot(a.x - g.hero.x, a.z - g.hero.z) - Math.hypot(b.x - g.hero.x, b.z - g.hero.z));
/** Effet déclenché quand le geste est terminé. */
export function unleash(g: Game): void {
  const h = g.hero, C = g.combat, F = g.fx, id = g.run.hero, f0 = FURY[id], D = (k: number) => g.dmg(k) * (1 + g.sheet.skill);
  until = g.time + 3; g.shake(0.6); F.ring(h.x, h.z, 7, f0.col, 0.8); F.pillar(h.x, h.z, 1.4, 9, f0.col, 1.2);
  const spot = (i: number, n: number, r: number) => { const t = near(g, r); if (t.length) { const f = t[i % t.length]; return { x: f.x + (Math.random() - 0.5) * 0.6, z: f.z + (Math.random() - 0.5) * 0.6 }; } const a = (i / n) * 6.283, d = 2.4 + (i % 3) * 1.4; return { x: h.x + Math.sin(a) * d, z: h.z + Math.cos(a) * d }; };
  if (id === 'chevalier') {
    h.heal(g.sheet.maxHp * 0.25);
    for (let i = 0; i < 9; i++) C.after(0.1 + i * 0.13, () => { const p = spot(i, 9, 9.5), s = clone('arms', 'sword_2handed_color'); s.scale.setScalar(2.1); s.rotation.x = Math.PI; s.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }); }); let hit = false;
      F.custom(s, 0.85, k => { const q = Math.min(1, k / 0.22); s.position.set(p.x, 2.2 + 9 * (1 - q), p.z); s.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m) m.opacity = k < 0.5 ? 0.95 : 1.9 * (1 - k); }); if (q >= 1 && !hit) { hit = true; F.pillar(p.x, p.z, 0.7, 5, 0xffe0a0, 0.5); C.boom(p.x, p.z, 2.1, D(2.1), { color: 0xffa840, opt: { src: 'skill', knock: 3, stun: 0.6 }, shake: 0.3, sound: 'slam' }); } }); });
  } else if (id === 'artificier') {
    g.run.bombs = g.sheet.maxBombs; const cols = [0xff6040, 0xffc040, 0x60d0ff, 0xc070ff, 0x70ff90];
    for (let i = 0; i < 14; i++) C.after(i * 0.09, () => { const p = spot(i, 14, 10), c = cols[i % 5]; g.sound('bolt', 0.5, 1.4); C.lob(orb(c, 0.24), h.x, h.z, p.x, p.z, 6, 0.55, () => { F.burst(p.x, 1.1, p.z, { n: 26, color: c, color2: 0xffffff, speed: 6, up: 3, life: 0.8, size: 0.13 }); C.boom(p.x, p.z, 1.9, D(1.15), { color: c, opt: { src: 'bomb', elem: 'burn' }, shake: 0.2 }); }); });
    C.after(2.05, () => { const p = spot(0, 1, 10); F.pillar(p.x, p.z, 2, 8, 0xffb060, 0.9); C.boom(p.x, p.z, 4.6, D(4.6), { color: 0xffa040, opt: { src: 'bomb', knock: 10, stun: 0.8 }, shake: 1 }); });
  } else {
    g.run.mp = g.sheet.maxMp; g.sound('ice'); const l = near(g, 13); for (const f of l) { f.freeze(4.2); F.ring(f.x, f.z, 1.4, 0xb090ff, 1); }
    for (let i = 0; i < 12; i++) C.after(0.35 + i * 0.16, () => { const t = near(g, 13); if (!t.length) { const p = spot(i, 12, 0); F.lightning(new THREE.Vector3(p.x, 9, p.z), new THREE.Vector3(p.x, 0, p.z), 0xc0a0ff, 0.3, 0.3); return; } const f = t[i % t.length]; F.lightning(new THREE.Vector3(f.x + 0.6, 9, f.z), new THREE.Vector3(f.x, 0.6, f.z), 0xc0a0ff, 0.34, 0.32); g.sound('zap', 0.6, 0.9 + Math.random() * 0.3); g.shake(0.15); f.hurt(D(1.5), { src: 'skill', knock: 0 }); });
  }
}
