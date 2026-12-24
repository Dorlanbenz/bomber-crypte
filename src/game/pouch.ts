import type { Game } from './game.ts';
import type { Thing } from './things.ts';

/** Les objets de poche : trois au plus, une seule touche, on se sert du plus ancien d'abord. */
export interface Tool { id: string; icon: string; name: string; text: string; col: number; }
export const TOOLS: Tool[] = [
  { id: 'troc', icon: '🌀', name: 'Pierre de troc', text: 'Tu échanges ta place avec l’ennemi le plus proche. Une bombe l’attend déjà.', col: 0x8ae0ff },
  { id: 'sable', icon: '⏳', name: 'Sable de cire', text: 'Le temps coule au ralenti pour tous tes ennemis, six secondes.', col: 0xffd890 },
  { id: 'givre', icon: '❄️', name: 'Parchemin de givre', text: 'Fige tout ce qui t’entoure.', col: 0xa8e4ff },
  { id: 'ronde', icon: '💣', name: 'Ronde de bombes', text: 'Huit bombes en cercle. Toi, tu es au milieu, à l’abri.', col: 0xff9a4a },
  { id: 'cloche', icon: '🔔', name: 'Clochette du guet', text: 'Rend un quart de ta vie et remplit tes bombes.', col: 0xffe08a },
];
export const toolOf = (id: string): Tool => TOOLS.find(t => t.id === id) ?? TOOLS[0];
export const SAC = 3;

export class Pouch {
  g: Game; private slow = 0; private wait = 0;
  constructor(g: Game) { this.g = g; }
  get list(): string[] { return this.g.run.sac ??= []; }
  /** Range un objet. Sac plein : il se change en or. */
  give(id?: string): void {
    const g = this.g, t = toolOf(id ?? g.rng.pick(TOOLS).id); if (this.list.length >= SAC) { g.pop(g.hero.x, 2.4, g.hero.z, 'poche pleine : vendu', 'info'); g.things.gold(g.hero.x, g.hero.z, 30 * (1 + g.run.level * 0.35)); return; }
    this.list.push(t.id); g.sound('loot', 0.8, 1.2); g.gain(t.icon, t.name, t.text, '#' + t.col.toString(16).padStart(6, '0'), 'Objet de poche'); g.hint('poche', 'Un objet de poche ne sert qu’une fois : touche 4, ou son bouton à l’écran.');
  }
  use(): void {
    const g = this.g, h = g.hero, id = this.list[0]; if (!id || h.dead || this.wait > 0) return; const t = toolOf(id), near = g.foes.filter(f => !f.gone && f.hp > 0 && Math.hypot(f.x - h.x, f.z - h.z) < 12).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
    if (id !== 'cloche' && !near.length) { this.wait = 0.8; g.sound('no', 0.5); g.pop(h.x, 2.2, h.z, 'aucun ennemi proche', 'miss'); return; }
    if (id === 'cloche') { h.heal(g.sheet.maxHp * 0.25); g.run.bombs = g.sheet.maxBombs; g.sound('shrine', 0.9, 1.5); }
    else if (id === 'sable') { this.slow = 6; g.sound('arcane', 0.9, 0.5); g.slow(0.5, 0.4); }
    else if (id === 'givre') { for (const f of near) if (Math.hypot(f.x - h.x, f.z - h.z) < 7) { f.hurt(g.dmg(0.8), { src: 'skill', stun: f.boss ? 0.8 : 3, ox: h.x, oz: h.z }); g.fx.shards(f.x, f.z, 0xa8e4ff, 8, f.h * 0.5); } g.sound('ice', 1); }
    else if (id === 'ronde') for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = h.x + Math.sin(a) * 3.6, z = h.z + Math.cos(a) * 3.6; if (g.grid.solid(x, z)) continue; g.combat.after(0.1 + i * 0.07, () => { g.sound('place', 0.5, 1 + i * 0.06); g.combat.after(0.9, () => g.combat.boom(x, z, 2.1, h.bombDmg() * 0.8, { foe: false, both: false, color: 0xff9a4a })); g.fx.telegraph('circle', x, z, 0, 2.1, 0, 0.9, 0xffb050); }); }
    else { const f = near.find(q => !q.boss) ?? near[0], a = { x: h.x, z: h.z }, b = { x: f.x, z: f.z }; g.fx.pillar(a.x, a.z, 0.9, 5, t.col, 0.5); g.fx.pillar(b.x, b.z, 0.9, 5, t.col, 0.5); if (f.boss) { const p = g.grid.free(b.x + (b.x - a.x) * 0.25, b.z + (b.z - a.z) * 0.25, 0.5); h.place(p.x, p.z, h.rot); } else { h.place(b.x, b.z, h.rot); f.x = a.x; f.z = a.z; f.cancel(); f.stun(1.4); } g.combat.bomb(f.x, f.z, 2, h.bombDmg() * 1.6, false, 0.9); g.sound('portal', 0.9, 1.6); g.shake(0.2); }
    this.list.shift(); this.wait = 0.6; h.m.act('Use_Item', { upper: true, speed: 1.7 }); g.fx.ring(h.x, h.z, 5, t.col, 0.6); g.fx.burst(h.x, 1.4, h.z, { n: 18, color: t.col, speed: 3, up: 3, life: 0.7, size: 0.16 }); g.pop(h.x, 2.6, h.z, t.name, 'info');
  }
  update(dt: number): void {
    this.wait -= dt; if (this.slow <= 0) return; this.slow -= dt; const end = this.slow <= 0;
    for (const f of this.g.foes) if (!f.gone) f.sand = end ? 0 : f.boss ? 0.3 : 0.6;
  }
}

/** Le coffre fuyard : il bondit quand on approche, et s'essouffle au bout de quelques sauts. */
export function flee(g: Game, t: Thing, dt: number, d: number): void {
  const h = g.hero, J = t.jump ??= { k: 1, n: 0, x: t.x, z: t.z, ax: t.x, az: t.z, tired: false };
  if (J.k < 1) {
    J.k = Math.min(1, J.k + dt * 2.6); const k = J.k; t.x = J.ax + (J.x - J.ax) * k; t.z = J.az + (J.z - J.az) * k; t.root.position.set(t.x, Math.sin(k * Math.PI) * 1.2, t.z); t.root.rotation.z = Math.sin(k * 9) * 0.14;
    if (k >= 1) { t.root.position.y = 0; t.root.rotation.z = 0; t.disc = g.grid.add({ x: t.x, z: t.z, r: 0.75 }); g.sound('step', 0.8, 0.7, t.x, t.z); g.fx.burst(t.x, 0.2, t.z, { n: 8, color: 0xc8b090, speed: 2, up: 1, life: 0.4, size: 0.2, add: false }); if (t.light) { t.light.pos.x = t.x; t.light.pos.z = t.z; } if (J.n >= 5) { J.tired = true; t.label = 'Ouvrir le coffre essoufflé'; g.pop(t.x, 2, t.z, 'il n’en peut plus', 'info'); } }
    return;
  }
  if (J.tired) { t.root.scale.setScalar(1 + Math.sin(t.t * 9) * 0.03); return; }
  t.root.rotation.z = Math.sin(t.t * 5) * 0.03; if (d > 3.6 || h.dead) return;
  const from = Math.atan2(t.x - h.x, t.z - h.z); let best: { x: number; z: number } | null = null, score = -1;
  for (let i = 0; i < 12; i++) { const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, l = 4.2, x = t.x + Math.sin(a) * l, z = t.z + Math.cos(a) * l; if (g.grid.solid(x, z) || g.grid.tile(x, z) !== 1 || !g.grid.clear(t.x, t.z, x, z, true)) continue; const p = g.grid.free(x, z, 0.8), s = Math.hypot(p.x - h.x, p.z - h.z) - i * 0.2; if (s > score && Math.hypot(p.x - t.x, p.z - t.z) > 2) { score = s; best = p; } }
  if (!best || score < 3) { J.tired = true; t.label = 'Ouvrir le coffre coincé'; g.pop(t.x, 2, t.z, 'coincé !', 'info'); return; }
  J.n++; J.k = 0; J.ax = t.x; J.az = t.z; J.x = best.x; J.z = best.z; if (t.disc) { g.grid.remove(t.disc); t.disc = null; } g.sound('chest', 0.5, 1.9, t.x, t.z); if (J.n === 1) { g.pop(t.x, 2, t.z, 'il s’enfuit !', 'bad'); g.hint('fuyard', 'Un coffre fuyard ! Coince-le, essouffle-le, ou arrête-le d’une bombe.'); }
}
