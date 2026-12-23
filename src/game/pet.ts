/** Familiers : un petit compagnon choisi au premier étage. Il suit, aide, grandit à chaque gardien vaincu et se laisse caresser. */
import * as THREE from 'three';
import { T } from '../core/dungeon.ts';
import { prep } from '../render/assets.ts';
import type { LightSource } from '../render/engine.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { mid } from './phys.ts';
import { spot } from './prize.ts';
import type { Thing } from './things.ts';

export const PET_MAX = 5;
export interface PetDef { id: string; icon: string; name: string; what: string; col: number; text: (l: number) => string; }
export const PETS: PetDef[] = [
  { id: 'meche', icon: '💣', name: 'Mèchelle', what: 'Bombe vivante', col: 0xff9a40, text: l => `Lance une petite bombe sur un ennemi toutes les ${fuse(l).toFixed(1).replace('.', ',')} s. Elle ne te blesse jamais.` },
  { id: 'lueur', icon: '👻', name: 'Lueur', what: 'Feu follet', col: 0x7fe8ff, text: l => `Éclaire autour de toi, te soigne en combat et te sauve une fois par étage quand il te reste moins d’un quart de vie (+${Math.round(rescue(l) * 100)} %).` },
  { id: 'loquet', icon: '🧰', name: 'Loquet', what: 'Bébé mimique', col: 0xffd060, text: l => `Rapporte l’or tombé loin, déterre ${dig(l)} pièces dans chaque salle vidée et aboie près des murs fissurés.` },
];
export const petDef = (id: string): PetDef => PETS.find(p => p.id === id) ?? PETS[0];
const fuse = (l: number): number => 5.6 - l * 0.5;
const rescue = (l: number): number => 0.22 + l * 0.05;
const dig = (l: number): number => 6 + l * 5;

interface Body { root: THREE.Group; body: THREE.Group; lid?: THREE.Group; feet: THREE.Object3D[]; eyes: THREE.Object3D[]; glow?: THREE.MeshStandardMaterial; }
const std = (color: number, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o }); prep(m); return m; };
export function petMesh(id: string): Body {
  const root = new THREE.Group(), body = new THREE.Group(), feet: THREE.Object3D[] = [], eyes: THREE.Object3D[] = []; root.add(body);
  const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const eye = (p: THREE.Object3D, x: number, y: number, z: number, r: number, white = 0xfff4dc): void => { const e = new THREE.Group(); e.position.set(x, y, z); add(e, new THREE.SphereGeometry(r, 12, 10), std(white, { emissive: white, emissiveIntensity: 0.55 })); add(e, new THREE.SphereGeometry(r * 0.55, 10, 8), std(0x120c08, { roughness: 0.2 }), 0, 0, r * 0.62); p.add(e); eyes.push(e); };
  const foot = (x: number, c: number): void => { const f = add(root, new THREE.SphereGeometry(0.085, 10, 8), std(c), x, 0.06, 0.03); f.scale.set(1, 0.7, 1.35); feet.push(f); };
  if (id === 'meche') {
    add(body, new THREE.SphereGeometry(0.27, 20, 16), std(0x2a2c38, { roughness: 0.32, metalness: 0.55 }), 0, 0.34, 0); add(body, new THREE.CylinderGeometry(0.085, 0.1, 0.09, 12), std(0xb0803c, { metalness: 0.8, roughness: 0.35 }), 0, 0.62, 0); const w = add(body, new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), std(0xd8c090), 0.03, 0.72, 0); w.rotation.z = -0.4;
    const glow = std(0xffc060, { emissive: 0xff8020, emissiveIntensity: 3.2 }); add(body, new THREE.SphereGeometry(0.045, 8, 6), glow, 0.065, 0.8, 0); eye(body, -0.1, 0.39, 0.22, 0.072); eye(body, 0.1, 0.39, 0.22, 0.072); foot(-0.12, 0xd88030); foot(0.12, 0xd88030); return { root, body, feet, eyes, glow };
  }
  if (id === 'lueur') {
    const glow = std(0xb8f4ff, { emissive: 0x4fd0ff, emissiveIntensity: 0.8, roughness: 0.4 }); add(body, new THREE.SphereGeometry(0.19, 18, 14), glow, 0, 0.95, 0); const t = add(body, new THREE.ConeGeometry(0.165, 0.42, 16), glow, 0, 1.17, -0.05); t.rotation.x = -0.3; for (const s of [-1, 1]) { const f = add(body, new THREE.ConeGeometry(0.06, 0.2, 8), glow, s * 0.17, 1.04, -0.05); f.rotation.z = -s * 0.7; } eye(body, -0.075, 0.97, 0.155, 0.05, 0xffffff); eye(body, 0.075, 0.97, 0.155, 0.05, 0xffffff); body.traverse(o => { o.castShadow = false; }); return { root, body, feet, eyes, glow };
  }
  const wood = std(0x8a5428, { roughness: 0.8 }), brass = std(0xe0a848, { metalness: 0.85, roughness: 0.3 }), tooth = std(0xfff0d0), mouth = std(0x5a1420), lid = new THREE.Group();
  add(body, new THREE.BoxGeometry(0.5, 0.24, 0.36), wood, 0, 0.24, 0); add(body, new THREE.BoxGeometry(0.43, 0.03, 0.3), mouth, 0, 0.365, 0); for (const x of [-0.23, 0.23]) add(body, new THREE.BoxGeometry(0.055, 0.26, 0.38), brass, x, 0.24, 0);
  lid.position.set(0, 0.37, -0.17); const top = add(lid, new THREE.CylinderGeometry(0.18, 0.18, 0.5, 16, 1, false, 0, Math.PI), wood, 0, 0.02, 0.17); top.rotation.z = Math.PI / 2; for (const x of [-0.23, 0.23]) { const b = add(lid, new THREE.CylinderGeometry(0.192, 0.192, 0.055, 16, 1, false, 0, Math.PI), brass, x, 0.02, 0.17); b.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 5; i++) { const x = -0.16 + i * 0.08; const a = add(lid, new THREE.ConeGeometry(0.03, 0.075, 5), tooth, x, -0.02, 0.33); a.rotation.x = Math.PI; if (i < 4) add(body, new THREE.ConeGeometry(0.026, 0.06, 5), tooth, x + 0.04, 0.38, 0.16); }
  eye(lid, -0.1, 0.17, 0.27, 0.062); eye(lid, 0.1, 0.17, 0.27, 0.062); const tongue = add(body, new THREE.BoxGeometry(0.13, 0.025, 0.24), std(0xe0506a), 0.02, 0.37, 0.17); tongue.rotation.x = 0.35; body.add(lid); foot(-0.15, 0x6a3c1c); foot(0.15, 0x6a3c1c); return { root, body, lid, feet, eyes };
}
/** Socle du premier étage : les trois familiers attendent dessus. */
export function nestMesh(): { root: THREE.Group; pets: Body[] } {
  const root = new THREE.Group(), stone = std(0x8a8078, { roughness: 0.95 }), cloth = std(0x7a2430, { roughness: 0.9 }); for (const [r, h, y, m] of [[1.12, 0.22, 0.11, stone], [0.98, 0.08, 0.26, cloth]] as const) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.06, h, 20), m); c.position.y = y; c.castShadow = c.receiveShadow = true; root.add(c); }
  const pets = PETS.map((p, i) => { const b = petMesh(p.id), a = i * 2.094 + 0.9; b.root.position.set(Math.sin(a) * 0.52, 0.3, Math.cos(a) * 0.52); b.root.rotation.y = a; root.add(b.root); return b; }); return { root, pets };
}
/** Vie du corps : respiration, rebond, clignement, mâchoire. `v` est la vitesse au sol. */
function live(b: Body, t: number, v: number, happy: number, fly: boolean, bite = 0): void {
  const run = Math.min(1, v / 2.5), hop = Math.max(run, happy > 0 ? 1 : 0), p = t * (happy > 0 ? 11 : 9), up = Math.abs(Math.sin(p)), sq = fly ? Math.sin(t * 3) * 0.05 : hop * (up - 0.45) * 0.24 + (1 - hop) * Math.sin(t * 2.6) * 0.035;
  b.body.position.y = fly ? Math.sin(t * 2.2) * 0.1 + (happy > 0 ? up * 0.25 : 0) : hop * up * (happy > 0 ? 0.34 : 0.17); b.body.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6); b.body.rotation.z = Math.sin(p) * 0.09 * hop; b.body.rotation.x = fly ? run * 0.35 : run * 0.12;
  b.feet.forEach((f, i) => { const s = Math.sin(p + (i ? Math.PI : 0)); f.position.z = 0.03 + s * 0.1 * run; f.position.y = 0.06 + Math.max(0, s) * 0.07 * run + (happy > 0 ? up * 0.3 : 0); });
  const blink = t % 3.4 > 3.28 ? 0.12 : happy > 0 ? 0.35 : 1; b.eyes.forEach(e => { e.scale.y += (blink - e.scale.y) * 0.5; }); if (b.lid) b.lid.rotation.x = -0.16 - 0.2 * hop * up - bite * 0.7 - Math.max(0, Math.sin(t * 1.3)) * 0.06; if (b.glow) b.glow.emissiveIntensity = (fly ? 0.8 : 3.2) * (0.82 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.08);
}

export class Pet {
  g: Game; def: PetDef; x: number; z: number; rot = 0; b: Body; thing: Thing; private t = 0; private cd = 3; private happy = 0; private bite = 0; private saved = false; private petted = false; private nap = 0; private light: LightSource | null = null; private done = new Set<number>(); private told = new Set<number>(); private vx = 0; private vz = 0;
  constructor(g: Game, id: string, x: number, z: number) {
    this.g = g; this.def = petDef(id); this.x = x; this.z = z; this.b = petMesh(id); this.b.root.scale.setScalar(this.size()); this.b.root.position.set(x, 0, z); g.eng.scene.add(this.b.root); if (id === 'lueur') this.light = g.eng.addLight(new THREE.Vector3(x, 1.6, z), 0x7fdcff, 9, 7, 0.12);
    this.thing = { kind: 'pet', x, z, root: this.b.root, room: -1, data: id, hp: 0, disc: null, used: false, t: 0, label: `Caresser ${this.def.name}`, gone: false };
  }
  get lvl(): number { return this.g.run.pet?.lvl ?? 1; }
  private size(): number { return 0.92 + this.lvl * 0.07; }
  private foe(r: number): Foe | null { let b: Foe | null = null, d = r; for (const f of this.g.foes) { if (f.gone || f.st === 'sleep' || f.st === 'idle' || f.st === 'patrol') continue; const l = Math.hypot(f.x - this.x, f.z - this.z); if (l < d && this.g.grid.clear(this.x, this.z, f.x, f.z)) { d = l; b = f; } } return b; }
  /** Vrai quand le joueur peut le caresser : tout près, sans combat, et pas deux fois de suite. */
  ready(): boolean { const h = this.g.hero; return this.nap <= 0 && Math.hypot(h.x - this.x, h.z - this.z) < 1.7 && !this.g.fight && !this.foe(11); }
  stroke(): void {
    const g = this.g; this.nap = 9; this.happy = 1.5; g.hero.m.act('Interact', { upper: true }); g.sound('potion', 0.35, 1.9); for (let i = 0; i < 4; i++) g.combat.after(i * 0.16, () => g.pop(this.x + (Math.random() - 0.5) * 0.7, 1 + Math.random() * 0.4, this.z, '♥', 'love')); if (!this.petted) { this.petted = true; g.hero.heal(g.sheet.maxHp * 0.08); g.extra.count('pet'); }
  }
  grow(): void { const p = this.g.run.pet; if (!p || p.lvl >= PET_MAX) return; p.lvl++; this.happy = 2; const g = this.g; g.combat.after(3.4, () => { g.fx.pillar(this.x, this.z, 0.6, 4, this.def.col, 0.9); g.gain(this.def.icon, `${this.def.name}, niveau ${p.lvl}`, this.def.text(p.lvl), '#' + this.def.col.toString(16).padStart(6, '0'), 'Familier'); g.sound('level', 0.6, 1.3); }); }
  private toss(f: Foe): void {
    const g = this.g, x = f.x, z = f.z, d = g.dmg(1) * (0.95 + this.lvl * 0.25), m = petMesh('meche').root; m.scale.setScalar(0.62); this.cd = fuse(this.lvl); this.happy = 0.35; this.rot = Math.atan2(x - this.x, z - this.z); g.sound('swing', 0.35, 1.7);
    g.combat.lob(m, this.x, this.z, x, z, 2.2, 0.5, () => { g.sound('boom', 0.35, 1.6); g.fx.ring(x, z, 1.9, 0xffa040, 0.35); g.fx.burst(x, 0.5, z, { n: 22, color: 0xffd070, color2: 0xff5020, speed: 4.5, up: 3, life: 0.45, size: 0.2 }); for (const o of [...g.foes]) if (!o.gone && Math.hypot(o.x - x, o.z - z) < 1.9 + o.r) o.hurt(d, { src: 'skill', knock: 2.5, ox: x, oz: z }); });
  }
  private duty(dt: number): void {
    const g = this.g, h = g.hero, R = g.run, id = this.def.id; this.cd -= dt;
    if (id === 'meche') { if (this.cd <= 0) { const f = this.foe(7.5); if (f) this.toss(f); else this.cd = 0.3; } }
    else if (id === 'lueur') {
      const k = R.hp / g.sheet.maxHp; if (!this.saved && k < 0.25 && !h.dead) { this.saved = true; this.happy = 1.2; h.heal(g.sheet.maxHp * rescue(this.lvl)); g.fx.pillar(h.x, h.z, 1, 5, 0x7fe8ff, 0.9); g.pop(h.x, 2.7, h.z, 'LUEUR VEILLE', 'counter'); g.sound('shrine', 0.8, 1.4); }
      else if (this.cd <= 0) { this.cd = 5; if (k < 0.85 && this.foe(12)) { h.heal(g.sheet.maxHp * (0.012 + this.lvl * 0.005)); g.fx.burst(this.x, 1, this.z, { n: 8, color: 0x7fe8ff, speed: 1.4, up: 1.4, life: 0.6, size: 0.12, grav: 0 }); } }
    } else {
      for (const p of g.things.picks) if (p.kind === 'coin' && p.t > 0.7) { const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz); if (d < 9 && d > 0.35) { p.x += (dx / d) * 9 * dt; p.z += (dz / d) * 9 * dt; } else if (d <= 0.35) { p.x = h.x; p.z = h.z; this.bite = 1; } }
      if (this.cd <= 0) { this.cd = 0.5; const c = g.d.rooms.find(r => { const x = g.grid.idx(h.x, h.z), X = x % g.d.w, Y = Math.floor(x / g.d.w); return X >= r.x && X < r.x + r.w && Y >= r.y && Y < r.y + r.h; });
        if (c && !this.done.has(c.id) && ['combat', 'arena', 'bomber', 'trap', 'treasure', 'cell'].includes(c.kind) && !g.foes.some(f => !f.gone && f.room === c.id)) { this.done.add(c.id); this.bite = 1; this.happy = 0.9; g.things.gold(this.x, this.z, dig(this.lvl)); g.fx.burst(this.x, 0.2, this.z, { n: 16, color: 0x8a7058, speed: 2.4, up: 3, life: 0.5, size: 0.16, add: false }); g.sound('coin', 0.5, 0.8); }
        const cx = Math.floor(this.x / 2), cy = Math.floor(this.z / 2); for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) { const i = y * g.d.w + x; if (x < 0 || y < 0 || x >= g.d.w || g.d.tiles[i] !== T.CRACKED || this.told.has(i)) continue; this.told.add(i); this.happy = 1.2; this.bite = 1; g.pop(this.x, 1.5, this.z, 'OUAF !', 'info'); g.sound('hit', 0.3, 2.2); g.fx.pillar(mid(x), mid(y), 0.7, 3, 0xffd060, 1.4); } }
    }
  }
  update(dt: number): void {
    const g = this.g, h = g.hero, fly = this.def.id === 'lueur'; this.t += dt; this.happy -= dt; this.nap -= dt; this.bite = Math.max(0, this.bite - dt * 3); const a = h.rot + (fly ? 2.2 : 2.7), tx = h.x + Math.sin(a) * 1.25, tz = h.z + Math.cos(a) * 1.25, far = Math.hypot(h.x - this.x, h.z - this.z); let dx = tx - this.x, dz = tz - this.z, L = Math.hypot(dx, dz), v = far < 1.9 && L < 1.6 ? 0 : Math.min(8.5, 1.2 + L * 2.2);
    if (far > 15) { const p = g.grid.free(tx, tz, 0.4); this.x = p.x; this.z = p.z; g.fx.burst(p.x, 0.6, p.z, { n: 12, color: this.def.col, speed: 1.6, up: 2, life: 0.5, size: 0.13 }); }
    if (!fly && far > 2.4 && !g.grid.clear(this.x, this.z, h.x, h.z, true)) { const w = g.d.w, i = g.grid.idx(this.x, this.z); let b = i, n = g.field[i] >= 0 ? g.field[i] : 1e9; for (const o of [1, -1, w, -w]) { const k = g.field[i + o]; if (k >= 0 && k < n) { n = k; b = i + o; } } dx = mid(b % w) - this.x; dz = mid(Math.floor(b / w)) - this.z; L = Math.hypot(dx, dz); v = 6.5; }
    if (this.nap > 7.4) v = 0; const k = 1 - Math.exp(-dt * 10); this.vx += ((L > 0.05 ? (dx / L) * v : 0) - this.vx) * k; this.vz += ((L > 0.05 ? (dz / L) * v : 0) - this.vz) * k; const sx = this.x, sz = this.z; if (fly) { this.x += this.vx * dt; this.z += this.vz * dt; } else g.grid.move(this, 0.25, this.vx * dt, this.vz * dt);
    const s = Math.hypot(this.x - sx, this.z - sz) / Math.max(dt, 1e-4), face = s > 0.5 ? Math.atan2(this.x - sx, this.z - sz) : this.nap > 7.4 ? Math.atan2(h.x - this.x, h.z - this.z) : this.rot; this.rot += Math.atan2(Math.sin(face - this.rot), Math.cos(face - this.rot)) * (1 - Math.exp(-dt * 11)); this.duty(dt);
    this.b.root.position.set(this.x, 0, this.z); this.b.root.rotation.y = this.rot; this.b.root.scale.setScalar(this.b.root.scale.x + (this.size() - this.b.root.scale.x) * 0.05); this.thing.x = this.x; this.thing.z = this.z; live(this.b, this.t, s, this.happy, fly, this.bite); if (this.light) this.light.pos.set(this.x, 1.5, this.z);
    if (this.def.id === 'meche' && Math.random() < dt * 14) g.fx.burst(this.x, 0.85 * this.b.root.scale.x, this.z, { n: 1, color: 0xffd070, color2: 0xff5020, speed: 0.7, up: 1.3, life: 0.35, size: 0.07 });
    if (fly && Math.random() < dt * 9) g.fx.burst(this.x, 1, this.z, { n: 1, color: 0x9af0ff, speed: 0.3, up: 0.4, life: 0.8, size: 0.09, grav: -0.6 });
  }
  dispose(): void { this.b.root.removeFromParent(); if (this.light) this.g.eng.removeLight(this.light); this.b.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
/** Le socle n'apparaît que tant qu'aucun familier n'a été choisi. */
export function placeNest(g: Game): void { if (g.run.pet) return; const s = spot(g, false, false); if (s) g.things.make('nest', s.x, s.z, g.yaw, s.room, ''); }
export const nestLive = (b: Body[], t: number): void => b.forEach((p, i) => live(p, t + i * 1.7, 0, (t + i * 2.3) % 7 < 0.7 ? 1 : 0, i === 1));
export type { Body };
