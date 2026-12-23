/** Filons à la bombe, coffre au sablier et note d'étage. */
import * as THREE from 'three';
import { T } from '../core/dungeon.ts';
import { addSouls } from '../data/meta.ts';
import type { Game } from './game.ts';
import type { Thing } from './things.ts';
import { mid } from './phys.ts';

/** Au-delà de ces durées (secondes), le coffre au sablier perd un rang. */
export const SAND = [150, 300];
export const sandRank = (t: number): 'epic' | 'rare' | 'common' => t < SAND[0] ? 'epic' : t < SAND[1] ? 'rare' : 'common';
export const sandLeft = (t: number): number => t < SAND[0] ? SAND[0] - t : Math.max(0, SAND[1] - t);
const VEIN: Record<string, number> = { or: 0xffc040, mana: 0x50b8ff, fer: 0xff6a30 };

/** Une case libre d'une salle ordinaire, collée à un mur ou non, loin des autres objets. */
export function spot(g: Game, wall: boolean, deep: boolean): { x: number; z: number; room: number } | null {
  const d = g.d, S = d.rooms.find(r => r.kind === 'spawn')!, far = (r: { x: number; y: number }) => Math.hypot(r.x - S.x, r.y - S.y); let L = d.rooms.filter(r => r.kind === 'combat' || (!deep && r.kind === 'trap')); if (deep) L = L.sort((a, b) => far(b) - far(a)).slice(0, Math.max(1, Math.ceil(L.length / 2))); if (!L.length) return null;
  const solid = (x: number, y: number) => d.tiles[y * d.w + x] !== T.FLOOR;
  for (let i = 0; i < 80; i++) { const r = g.rng.pick(L), x = g.rng.int(r.x, r.x + r.w - 1), y = g.rng.int(r.y, r.y + r.h - 1), X = mid(x), Z = mid(y); if (solid(x, y)) continue; if (wall !== (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) continue; if (r.doors.some(o => Math.hypot((o % d.w) - x, Math.floor(o / d.w) - y) < 2.5)) continue; if (g.things.list.some(t => Math.hypot(t.x - X, t.z - Z) < 2) || !g.grid.clear(X - 0.7, Z, X + 0.7, Z)) continue; return { x: X, z: Z, room: r.id }; }
  return null;
}

export class Prize {
  g: Game; sand: Thing | null = null; private rank = '';
  constructor(g: Game) { this.g = g; }

  populate(): void {
    const g = this.g; for (let i = 0; i < 3; i++) { const s = spot(g, true, false); if (s) g.things.make('vein', s.x, s.z, 0, s.room, g.rng.weighted([['or', 6], ['mana', 2], ['fer', 1.6]] as const)); }
    if ((g.run.level > 0 || g.run.loop) && g.rng.chance(0.65)) { const b = spot(g, false, false); if (b) g.things.make('blood', b.x, b.z, 0, b.room, '0'); }
    const s = g.run.level > 0 || g.run.loop ? spot(g, false, true) : null; if (s) { this.sand = g.things.make('sand', s.x, s.z, g.yaw, s.room, 'epic'); this.rank = 'epic'; }
  }
  /** Une offrande de sang : jamais mortelle, de plus en plus payante. */
  offer(t: Thing): void {
    const g = this.g, R = g.run, h = g.hero, n = Number(t.data), cost = this.cost(n); if (t.used || g.time < (t.tm ?? 0)) return; if (R.hp <= cost + 1) { g.sound('no'); g.hint('sang', 'Il ne te reste pas assez de sang. L’autel ne veut pas d’un cadavre.'); return; }
    t.tm = g.time + 0.9; R.hp -= cost; g.number(h.x, 1.9, h.z, cost, 'hero'); g.sound('spikes', 0.9, 0.8); g.sound('shrine', 0.7, 0.6); g.shake(0.25); h.m.act('Interact', { upper: true, time: 0.6 }); g.fx.burst(h.x, 1, h.z, { n: 22, color: 0xd01028, speed: 4, up: 3, life: 0.7, size: 0.12 }); g.fx.pillar(t.x, t.z, 1, 5 + n, 0xff2040, 0.9); if (t.light) t.light.power = 14 + n * 7;
    const x = t.x + Math.sin(g.yaw) * 1.5, z = t.z + Math.cos(g.yaw) * 1.5, k = 1 + R.level * 0.4; g.extra.count('blood');
    if (n === 0) g.things.gold(x, z, 40 * k); else if (n === 1) { g.things.drop('mpot', x, z); g.things.gold(x, z, 30 * k); g.extra.gainSouls(3, t.x, t.z); } else if (n === 2) { const id = g.things.relic(false); if (id) g.combat.after(0.4, () => g.things.giveRelic(id)); else g.things.gold(x, z, 90 * k); }
    else { const id = g.things.relic(true); if (id) g.combat.after(0.4, () => g.things.giveRelic(id)); else g.things.gold(x, z, 160 * k); (R.pacts ??= []).push({ n: 'Sang offert', d: '+8 % de dégâts, pour toute la partie.', m: { dmg: 0.08 } }); g.refresh(); g.ui.banner('L’autel est repu'); t.used = true; t.label = ''; if (t.light) t.light.pos.y = -50; return; }
    t.data = String(n + 1); t.label = this.ask(n + 1);
  }
  cost(n: number): number { return Math.round(this.g.sheet.maxHp * (0.15 + n * 0.05)); }
  ask(n: number): string { return `Offrir ton sang : ${this.cost(n)} PV contre ${['de l’or', 'une potion et des âmes', 'une relique', 'une relique rare et un pacte'][n]}`; }

  /** Le coffre au sablier perd de sa valeur avec le temps. */
  tick(): void {
    const g = this.g, t = this.sand; if (!t) return; if (t.used || t.gone) { this.sand = null; return; } const r = sandRank(g.levelT); if (r === this.rank) return; this.rank = t.data = r; g.sound('no', 0.7, 0.6); g.ui.banner(r === 'rare' ? 'Le sablier s’épuise' : 'Le sablier est vide'); if (t.light) t.light.color.set(r === 'rare' ? 0x6ab0ff : 0x806040);
  }
  /** Texte du compte à rebours affiché sous l'objectif. */
  label(): string { const t = this.sand; if (!t || this.rank === 'common') return ''; const s = Math.ceil(sandLeft(this.g.levelT)); return `⏳ Coffre au sablier <b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`; }

  /** Une bombe ouvre le filon, une lame ricoche. */
  mine(t: Thing): void {
    const g = this.g, R = g.run, c = VEIN[t.data], k = 1 + R.level * 0.45; g.things.remove(t); g.sound('break', 1, 0.6, t.x, t.z); g.sound('loot', 0.6, 1.3); g.fx.shards(t.x, t.z, 0x5a544c, 12, 0.8, 0.3, 5); g.fx.shards(t.x, t.z, c, 10, 0.9, 0.16, 6); g.fx.burst(t.x, 0.8, t.z, { n: 24, color: c, speed: 5, up: 4, life: 0.9, size: 0.11 }); g.extra.count('veins');
    if (t.data === 'or') g.things.gold(t.x, t.z, 34 * k); else if (t.data === 'mana') { g.things.gold(t.x, t.z, 12 * k); g.things.drop('mpot', t.x, t.z); g.hero.mana(g.sheet.maxMp); g.pop(t.x, 2, t.z, 'MANA', 'perfect'); }
    else { const w = R.weapons[R.cur]!; w.up++; g.hero.equip(); g.refresh(); g.gain('⛏️', 'Fer des profondeurs', `${w.name} gagne un niveau de forge (+${w.up}).`, '#ff9a5a', 'Filon'); }
  }
  tink(t: Thing): void { const g = this.g; if (g.time < (t.tm ?? 0)) return; t.tm = g.time + 0.4; g.sound('block', 0.5, 1.5, t.x, t.z); g.fx.burst(t.x, 0.9, t.z, { n: 7, color: 0xffe0a0, speed: 4, up: 2, life: 0.25, size: 0.07 }); g.hint('filon', 'Ce filon résiste aux lames. Une bombe l’ouvrira.'); }
}

export interface Grade { letter: string; score: number; souls: number; parts: [string, number, number][]; }
/** Note de l'étage : survie, exploration, style et rapidité. */
export function grade(g: Game): Grade {
  const s = g.run.stats, m = g.mark, t = g.total, c = (v: number) => Math.max(0, Math.min(1, v));
  const hurt = (s.taken - m.taken) / g.sheet.maxHp, seen = (t.chests + t.secrets) ? (s.chests - m.chests + s.secrets - m.secrets) / (t.chests + t.secrets) : 1, style = (s.parries - m.parries + s.perfects - m.perfects) / 8, slow = (s.time - m.time) / 60 - 4;
  const parts: [string, number, number][] = [['Survie', Math.round(35 * c(1.15 - hurt / 2)), 35], ['Exploration', Math.round(25 * c(seen * 1.15)), 25], ['Style', Math.round(25 * c(style)), 25], ['Rapidité', Math.round(15 * c(1 - slow / 6)), 15]];
  const score = parts.reduce((a, p) => a + p[1], 0), i = [85, 70, 52, 35, -1].findIndex(v => score >= v); return { letter: 'SABCD'[i], score, souls: [15, 8, 4, 2, 0][i], parts };
}
/** Verse les âmes de la note, une seule fois par étage. */
export function payGrade(g: Game): Grade { const q = grade(g); if (q.souls) { addSouls(q.souls); g.extra.souls += q.souls; g.run.souls = (g.run.souls ?? 0) + q.souls; } if (q.letter === 'S') g.extra.count('srank'); g.noted = q; return q; }

export function veinMesh(kind: string): THREE.Group {
  const o = new THREE.Group(), col = VEIN[kind] ?? VEIN.or, rock = new THREE.MeshStandardMaterial({ color: 0x57504a, roughness: 0.95, flatShading: true }), gem = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.25, metalness: kind === 'mana' ? 0.1 : 0.7, flatShading: true });
  for (const [x, y, z, s, r] of [[0, 0.32, 0, 0.68, 0.4], [0.5, 0.2, 0.18, 0.42, 1.7], [-0.46, 0.22, 0.22, 0.46, 2.9], [0.05, 0.62, -0.18, 0.46, 0.9]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rock); m.position.set(x, y, z); m.rotation.set(r, r * 2, r); m.scale.y = 0.85; m.castShadow = m.receiveShadow = true; o.add(m); }
  for (const [x, y, z, h, a, b] of [[0.18, 0.92, 0.2, 0.5, 0.35, -0.25], [-0.25, 0.78, 0.32, 0.42, 0.55, 0.45], [0.52, 0.5, 0.34, 0.36, 0.7, -0.75], [-0.55, 0.5, 0.42, 0.34, 0.75, 0.7], [0.02, 1.05, -0.12, 0.44, -0.1, 0.08], [0.1, 0.42, 0.68, 0.32, 1.15, 0]]) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), gem); m.scale.set(1, h * 6.5, 1); m.position.set(x, y, z); m.rotation.set(a, 0, b); m.castShadow = true; o.add(m); }
  return o;
}
/** Autel hérissé de pointes, avec sa vasque rouge. */
export function bloodMesh(): THREE.Group {
  const o = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0x3c3438, roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: 0x8a8088, roughness: 0.35, metalness: 0.75 }), red = new THREE.MeshStandardMaterial({ color: 0x7a0812, emissive: 0xd01020, emissiveIntensity: 0.7, roughness: 0.15 });
  const cyl = (a: number, b: number, h: number, y: number, m: THREE.Material, n = 8) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m); c.position.y = y; c.castShadow = c.receiveShadow = true; o.add(c); };
  cyl(0.95, 1.05, 0.18, 0.09, stone); cyl(0.42, 0.58, 0.62, 0.48, stone); cyl(0.74, 0.46, 0.26, 0.9, stone, 16); cyl(0.62, 0.62, 0.02, 1.035, red, 24);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.39, c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.62, 6), iron); c.position.set(Math.sin(a) * 0.8, 1.16, Math.cos(a) * 0.8); c.rotation.set(Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42); c.castShadow = true; o.add(c); } return o;
}
export function hourglassMesh(): THREE.Group {
  const o = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: 0xd0a040, roughness: 0.35, metalness: 0.8 }), sand = new THREE.MeshStandardMaterial({ color: 0xffd890, emissive: 0xffb040, emissiveIntensity: 0.8 }), glass = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });
  for (const y of [-0.34, 0.34]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), brass); m.position.y = y; o.add(m); const c = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.32, 14), glass); c.position.y = y * 0.5; if (y > 0) c.rotation.x = Math.PI; o.add(c); const s = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 12), sand); s.position.y = y * 0.6 - (y > 0 ? 0.02 : 0.03); if (y > 0) s.rotation.x = Math.PI; o.add(s); }
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 6), brass), a = i * 2.094; m.position.set(Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2); o.add(m); } return o;
}
