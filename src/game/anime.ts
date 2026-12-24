/** Mise en scène des combats façon animé : lignes de vitesse, images d'impact, projections, poursuite éclair, rémanences. */
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Impacts } from '../render/impact.ts';
import { portrait, portraitOf } from '../render/portrait.ts';
import { heroLook } from './hero.ts';
import { REEL } from '../render/reel.ts';
import { civil } from '../story/save.ts';
import { CAST } from '../story/cast.ts';
import { TOUCH } from '../ui/touch.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';

interface Ghost { root: THREE.Group; bones: THREE.Object3D[]; mat: THREE.MeshBasicMaterial; k: number; }
interface Fly { f: Foe; vy: number; vx: number; vz: number; hit: Set<Foe>; dmg: number; t: number; }
const WORDS = ['KRAK', 'VLAN', 'BAM', 'TCHAK'];

export class Anime {
  g: Game; fx: Impacts; private ghosts: Ghost[] = []; private src: THREE.Object3D[] = []; private flies: Fly[] = []; private lines = 0; private ink = 0; private inkCd = 0; private wordCd = 0; private trailT = 0; private auraT = 0; chase = 0; prey: Foe | null = null;
  constructor(g: Game) {
    this.g = g; this.fx = new Impacts(g.eng.scene); const list = (o: THREE.Object3D) => { const L: THREE.Object3D[] = []; o.traverse(b => { if ((b as THREE.Bone).isBone) L.push(b); }); return L; }; this.src = list(g.hero.m.inner);
    for (let i = 0; i < (TOUCH ? 2 : 4); i++) {
      const root = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x60b8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), c = skClone(g.hero.m.inner); const drop: THREE.Object3D[] = [];
      c.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { if (!m.isSkinnedMesh) drop.push(m); m.material = mat; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; } }); drop.forEach(o => o.removeFromParent()); root.add(c); root.visible = false; g.eng.scene.add(root); this.ghosts.push({ root, bones: list(c), mat, k: 0 });
    }
  }
  /** Lignes de vitesse autour de l'écran. */
  rush(k: number): void { this.lines = Math.max(this.lines, k); }
  /** Image d'impact en deux tons, deux ou trois images, jamais deux de suite. */
  shock(): void { if (this.inkCd > 0 || !this.g.opt.flash) return; this.ink = 0.075; this.inkCd = 1.2; }
  word(x: number, y: number, z: number): void { if (this.wordCd > 0) return; this.wordCd = 2.2; this.g.pop(x, y, z, WORDS[Math.floor(Math.random() * WORDS.length)], 'bang'); }
  /** Copie figée du héros, teintée, qui s'efface. */
  ghost(color: number): void {
    const G = this.ghosts.reduce((a, b) => (b.k < a.k ? b : a)), r = this.g.hero.m.root; G.root.position.copy(r.position); G.root.rotation.copy(r.rotation); G.root.scale.copy(r.scale);
    for (let i = 0; i < G.bones.length; i++) { const s = this.src[i]; if (!s) break; G.bones[i].position.copy(s.position); G.bones[i].quaternion.copy(s.quaternion); G.bones[i].scale.copy(s.scale); } G.mat.color.setHex(color); G.k = 1; G.root.visible = true;
  }
  /** Coup reçu par un ennemi : étoile, trait de coupe, onomatopée. */
  hit(f: Foe, crit: boolean, heavy: boolean, melee: boolean): void {
    const y = f.y + f.h * 0.55, c = crit ? 0xffb040 : 0xbfd8ff; if (!crit && !heavy) { if (melee) this.fx.star(f.x, y, f.z, 0.75, c, 0.14); return; } this.fx.star(f.x, y, f.z, crit && heavy ? 2.6 : 1.8, c, 0.22); if (melee) this.fx.cut(f.x, y, f.z, 2.6 + f.r, c); if (crit && heavy) { this.rush(0.7); this.word(f.x, f.h + 0.6, f.z); }
  }
  /** Fait décoller un ennemi ordinaire : un mur ou un voisin sur sa route, et tout le monde a mal. */
  launch(f: Foe, dx: number, dz: number, v: number, dmg: number): void { if (f.gone || f.boss || f.def.phase || f.def.id === 'golem' || f.def.id === 'rival' || this.flies.some(q => q.f === f)) return; const l = Math.hypot(dx, dz) || 1; f.stun(0.9); this.flies.push({ f, vy: 5.2, vx: (dx / l) * v, vz: (dz / l) * v, hit: new Set([f]), dmg, t: 0 }); }
  private fly(q: Fly, dt: number): boolean {
    const g = this.g, f = q.f; if (f.gone) { f.y = 0; return false; } q.t += dt; q.vy -= 19 * dt; f.y = Math.max(0, f.y + q.vy * dt); const x0 = f.x, z0 = f.z, wx = q.vx * dt, wz = q.vz * dt; g.grid.move(f, f.r * 0.8, wx, wz); const want = Math.hypot(wx, wz), did = Math.hypot(f.x - x0, f.z - z0);
    if (want > 1e-3 && did < want * 0.45 && q.t > 0.03) { f.y = 0; this.fx.star(f.x, 1, f.z, 2.4, 0xffe0a0, 0.25); g.fx.ring(f.x, f.z, 1.8, 0xffd8a0, 0.35); g.fx.burst(f.x, 1, f.z, { n: 16, color: 0x9a8c78, speed: 5, up: 2, life: 0.6, size: 0.24, add: false }); g.sound('slam', 0.8, 1.2, f.x, f.z); g.shakeAt(f.x, f.z, 0.4); g.stop(0.05); g.pop(f.x, f.h + 0.5, f.z, 'CONTRE LE MUR', 'counter'); f.hurt(q.dmg * 0.7, { src: 'skill', heavy: true }); if (!f.gone) f.stun(1.2); return false; }
    for (const o of g.foes) if (!o.gone && !q.hit.has(o) && Math.hypot(o.x - f.x, o.z - f.z) < o.r + f.r + 0.25) { q.hit.add(o); o.hurt(q.dmg * 0.55, { src: 'skill', ox: f.x, oz: f.z, knock: 7, stun: o.boss ? 0 : 0.6 }); this.fx.star(o.x, 1, o.z, 1.6, 0xffe0a0); if (q.hit.size === 3) g.pop(f.x, f.h + 0.7, f.z, 'QUILLES', 'counter'); }
    if (f.y <= 0 && q.vy < 0) { g.fx.burst(f.x, 0.1, f.z, { n: 8, color: 0x8a7c68, speed: 3, life: 0.5, size: 0.4, add: false }); return false; } return true;
  }
  /** Fenêtre ouverte par une esquive parfaite ou une parade : la prochaine attaque traverse l'écran. */
  open(f: Foe | null, t = 1.3): void { this.chase = t; this.prey = f; this.rush(0.55); }
  /** Poursuite éclair. Renvoie vrai si le héros a surgi derrière sa cible. */
  pounce(aim: number, max: number): boolean {
    const g = this.g, h = g.hero; if (this.chase <= 0) return false; const p = this.prey && !this.prey.gone && Math.hypot(this.prey.x - h.x, this.prey.z - h.z) < max && g.grid.clear(h.x, h.z, this.prey.x, this.prey.z) ? this.prey : g.pick(aim, max, 1.4); this.chase = 0; this.prey = null; if (!p) return false;
    const a = Math.atan2(p.x - h.x, p.z - h.z), R = p.r + 1.05; let q: { x: number; z: number } | null = null; for (const s of [1, -1]) { const x = p.x + Math.sin(a) * R * s, z = p.z + Math.cos(a) * R * s; if (!g.grid.solid(x, z) && g.grid.tile(x, z) === 1 && g.grid.clear(p.x, p.z, x, z)) { q = { x, z }; break; } } if (!q) return false;
    this.ghost(0x60b8ff); const x0 = h.x, z0 = h.z; h.x = q.x; h.z = q.z; h.rot = Math.atan2(p.x - h.x, p.z - h.z); h.inv = Math.max(h.inv, 0.35); this.rush(1); this.fx.cut((x0 + h.x) / 2, 1, (z0 + h.z) / 2, 5, 0x9adcff); g.fx.ring(x0, z0, 1.4, 0x9adcff, 0.3); g.fx.lightning(new THREE.Vector3(x0, 1, z0), new THREE.Vector3(h.x, 1, h.z), 0x9adcff, 0.14, 0.18); g.sound('dodge', 1, 1.7); g.close(0.35); return true;
  }
  /** Coup final sur un gardien : des coupes en rafale pendant le ralenti. */
  finish(f: Foe): void { this.inkCd = 0; this.shock(); this.rush(1); const x = f.x, z = f.z, y = f.h * 0.5; let n = 0; const go = () => { if (n++ > 6 || this.g.state === 'title') return; this.fx.cut(x, y + (Math.random() - 0.5) * 1.6, z, 6, 0xffe0a0, Math.random() * 3.14, 0.35); this.g.sound('swing', 0.6, 1.2 + n * 0.08); setTimeout(go, 85); }; go(); }
  // --- Vignettes et choc des lames --------------------------------------------
  fury(name: string, color: number): void { this.shock(); this.rush(1); this.g.ui.cutin(portraitOf(this.me()) ?? '', name, color); }
  phase(f: Foe): void { this.shock(); this.rush(1); this.g.ui.cutin(portraitOf(f.def.look) ?? '', f.name, 0xb0281c, true); }
  /** Portraits utiles à ce niveau, pris pendant l'écran de chargement. */
  shoot(): void { portrait(this.g.eng, this.me()); if (REEL) portrait(this.g.eng, heroLook(this.g.run.hero)); }
  /** L'apparence du moment : l'étudiant du début d'histoire, ou la classe choisie. */
  private me() { const s = this.g.run.story; return s && civil(s) ? CAST.zero.look : heroLook(this.g.run.hero); }
  portrait(f: Foe): void { if (!portraitOf(f.def.look)) portrait(this.g.eng, f.def.look); }
  private duel: { f: Foe; t: number; k: number; bot: number } | null = null; private duelCd = 6;
  /** Parade contre un gardien : les deux lames restent collées, il faut marteler pour l'emporter. */
  parry(f: Foe): void {
    if (!f.boss || this.duelCd > 0 || this.duel || f.hp < f.max * 0.08) return; this.duelCd = 25; this.duel = { f, t: 1.9, k: 0.3, bot: 0 }; this.g.input.hit('attack', 9999); this.g.hint('choc', 'Les lames se bloquent : martèle l’attaque pour le repousser.');
  }
  /** Avant le héros : pendant un choc, l'attaque ne sert qu'à pousser. */
  pre(real: number): void {
    const D = this.duel, g = this.g, h = g.hero; this.duelCd -= real; if (!D) return; if (D.f.gone || h.dead || g.state !== 'play') { this.duel = null; g.ui.clash(null); return; }
    D.t -= real; D.k -= real * 0.34; h.inv = Math.max(h.inv, 0.3); g.slow(0.12, 0.06); g.close(0.4); D.f.poise = Math.max(D.f.poise, 1); let hit = g.input.hit('attack', 400); if (g.bot) { D.bot -= real; if (D.bot <= 0) { D.bot = 0.13; hit = true; } }
    const x = (h.x + D.f.x) / 2, z = (h.z + D.f.z) / 2; if (hit) { D.k += 0.13; this.fx.star(x, 1.35, z, 1.2 + D.k, 0xffd890, 0.16); g.fx.burst(x, 1.35, z, { n: 7, color: 0xffe0a0, color2: 0xff7020, speed: 7, up: 2, life: 0.35, size: 0.08 }); g.sound('block', 0.8, 1 + D.k * 0.6); g.shake(0.22 + D.k * 0.2); this.rush(0.4 + D.k * 0.5); }
    g.ui.clash(D.k); if (D.k < 1 && D.t > 0) return; this.duel = null; g.ui.clash(null); g.slow(0.01, 1); const a = Math.atan2(D.f.x - h.x, D.f.z - h.z);
    if (D.k >= 1) { this.inkCd = 0; this.shock(); this.rush(1); g.stop(0.1); g.shake(0.8); this.fx.star(D.f.x, D.f.h * 0.5, D.f.z, 4, 0xffc060, 0.3); this.fx.cut(D.f.x, D.f.h * 0.5, D.f.z, 7, 0xffe0a0); g.fx.ring(x, z, 5, 0xffd080, 0.5); g.sound('slam', 1, 0.8); g.sound('crit', 1, 0.8); g.pop(D.f.x, D.f.h + 0.6, D.f.z, 'LAME BRISÉE', 'counter'); D.f.vx += Math.sin(a) * 9; D.f.vz += Math.cos(a) * 9; D.f.hurt(g.dmg(5), { src: 'skill', heavy: true }); if (!D.f.gone) D.f.stun(2.3, true); }
    else { h.kx -= Math.sin(a) * 12; h.kz -= Math.cos(a) * 12; g.pop(h.x, 2.3, h.z, 'REPOUSSÉ', 'miss'); g.sound('block', 1, 0.7); }
  }
  update(dt: number, real: number): void {
    const g = this.g, h = g.hero, u = g.eng.anime; this.chase -= dt; this.inkCd -= real; this.wordCd -= real; this.ink -= real; this.lines = Math.max(0, this.lines - real * 2.6); const dash = h.st === 'dash' || h.st === 'dodge' && h.perfect > 0; u.lines.value = Math.max(this.lines, dash ? 0.45 : 0); u.ink.value = this.ink > 0 ? 1 : 0;
    if ((h.st === 'dodge' || h.st === 'dash') && !h.dead) { this.trailT -= dt; if (this.trailT <= 0) { this.trailT = TOUCH ? 0.1 : 0.06; this.ghost(h.perfect > 0 ? 0xffd070 : 0x4a90e0); } } else this.trailT = 0;
    for (const G of this.ghosts) if (G.k > 0) { G.k -= dt * 3.4; G.mat.opacity = Math.max(0, G.k) * 0.5; if (G.k <= 0) G.root.visible = false; }
    if ((g.run.fury ?? 0) >= 100 && !h.dead && g.state === 'play') { this.auraT -= dt; if (this.auraT <= 0) { this.auraT = 0.05; g.fx.burst(h.x, 0.15, h.z, { n: 1, color: 0xffd070, color2: 0xff6020, speed: 0.5, up: 3.4, life: 0.55, size: 0.24, grav: -3, spread: 0.45 }); } }
    if (dt > 0) this.flies = this.flies.filter(q => this.fly(q, dt)); this.fx.update(real);
  }
  dispose(): void { this.g.eng.anime.lines.value = this.g.eng.anime.ink.value = 0; this.g.ui.clash(null); this.fx.dispose(); for (const G of this.ghosts) { G.root.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()); G.root.removeFromParent(); G.mat.dispose(); } }
}
