import { bombOf } from '../data/meta.ts';
import * as THREE from 'three';
import { blastCells, T } from '../core/dungeon.ts';
import { clone } from '../render/assets.ts';
import type { LightSource } from '../render/engine.ts';
import { orb, type Telegraph } from '../render/fx.ts';
import { BombMesh, mineMesh } from '../render/special.ts';
import { flatCache } from '../render/world.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { cellOf, mid } from './phys.ts';

export type Elem = 'burn' | 'frost' | 'shock' | 'holy' | null;
export interface HitOpt { knock?: number; stun?: number; elem?: Elem; src?: 'melee' | 'shot' | 'skill' | 'bomb'; crit?: boolean; heavy?: boolean; fx?: number; ox?: number; oz?: number; quiet?: boolean; hop?: number; from?: Foe; gun?: boolean; }
export type ShapeKind = 'arc' | 'circle' | 'line' | 'ring';

export interface Shot {
  x: number; y: number; z: number; vx: number; vz: number; r: number; dmg: number; foe: boolean; owner: Foe | null; mesh: THREE.Object3D; kind: string; life: number; home: number; parry: boolean; pierce: number; boom: number; opt: HitOpt; hit: Set<Foe>; light: LightSource | null; color: number; trail: number; spin: number;
}
export interface Bomb { x: number; z: number; t: number; fuse: number; range: number; dmg: number; foe: boolean; kind: string; mesh: BombMesh; vx: number; vz: number; cells: number[]; cell: number; back?: boolean; }
interface Mine { x: number; z: number; t: number; dmg: number; mesh: THREE.Group; r: number; }
interface Zone { shape: ShapeKind; x: number; z: number; rot: number; r: number; side: number; t: number; dmg: number; tel: Telegraph; run?: () => void; opt: ZoneOpt; done?: boolean; }
export interface ZoneOpt { owner?: Foe | null; knock?: number; color?: number; parry?: boolean; hitFoes?: boolean; foeDmg?: number; }
interface Lob { x0: number; z0: number; x1: number; z1: number; h: number; t: number; dur: number; mesh: THREE.Object3D; end: () => void; }

/** Test fidèle à la forme dessinée au sol. */
export function inShape(k: ShapeKind, x: number, z: number, rot: number, r: number, side: number, px: number, pz: number, pr: number): boolean {
  const dx = px - x, dz = pz - z, l = Math.hypot(dx, dz);
  if (k === 'circle') return l < r + pr * 0.6;
  if (k === 'arc') { if (l > r + pr * 0.6) return false; if (l < pr + 0.35) return true; let a = Math.atan2(dx, dz) - rot; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < side + (pr * 0.6) / l; }
  if (k === 'line') { const f = dx * Math.sin(rot) + dz * Math.cos(rot), s = dx * Math.cos(rot) - dz * Math.sin(rot); return f > -pr * 0.5 && f < r + pr * 0.5 && Math.abs(s) < side + pr * 0.6; }
  return Math.abs(l - r) < side + pr * 0.4;
}

const ARROW = (foe: boolean): THREE.Object3D => { const g = new THREE.Group(), a = clone('arms', foe ? 'Skeleton_Arrow' : 'arrow'); const b = new THREE.Box3().setFromObject(a), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); a.position.sub(c); const h = new THREE.Group(); h.add(a); if (s.y > s.z && s.y > s.x) h.rotation.x = Math.PI / 2; else if (s.x > s.z) h.rotation.y = -Math.PI / 2; g.add(h); g.scale.setScalar(1.15); return g; };

/** Croissant de lumière, à plat, tourné vers l'avant. */
let CRES: THREE.BufferGeometry | null = null;
const crescent = (color: number): THREE.Object3D => {
  if (!CRES) { const s = new THREE.Shape(); s.absarc(0, 0, 1.25, 0.25, Math.PI - 0.25, false); s.absarc(0, -0.55, 1.33, Math.PI - 0.62, 0.62, true); CRES = new THREE.ShapeGeometry(s, 20); CRES.rotateX(Math.PI / 2); }
  const g = new THREE.Group(), lay = (c: number, k: number, o: number, y: number) => { const m = new THREE.Mesh(CRES!, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.scale.setScalar(k); m.position.y = y; g.add(m); }; lay(color, 1.15, 0.5, 0); lay(0xffffff, 0.92, 0.75, 0.03); return g;
};

export class Combat {
  g: Game; shots: Shot[] = []; bombs: Bomb[] = []; mines: Mine[] = []; zones: Zone[] = []; lobs: Lob[] = []; private later: { t: number; f: () => void }[] = [];
  /** Cases menacées par une bombe, avec le temps restant : les ennemis s'en écartent. */
  danger = new Map<number, number>();
  constructor(g: Game) { this.g = g; }

  after(t: number, f: () => void): void { this.later.push({ t, f }); }

  shoot(o: { x: number; z: number; y?: number; rot: number; speed: number; dmg: number; foe?: boolean; owner?: Foe | null; kind: string; color?: number; life?: number; home?: number; parry?: boolean; pierce?: number; boom?: number; r?: number; opt?: HitOpt; size?: number }): Shot {
    const k = o.kind, color = o.color ?? 0xffa040, s = o.size ?? 1; let mesh: THREE.Object3D;
    if (k === 'arrow') mesh = ARROW(!!o.foe); else if (k === 'rock') { mesh = flatCache('decor', 'rock_07').clone(true); mesh.scale.setScalar(3.4 * s); } else if (k === 'crescent') mesh = crescent(color); else mesh = orb(color, 0.24 * s);
    const y = o.y ?? 1.1; mesh.position.set(o.x, y, o.z); mesh.rotation.y = o.rot; this.g.eng.scene.add(mesh);
    const light = k === 'arrow' || k === 'rock' || k === 'spark' ? null : this.g.eng.addLight(mesh.position.clone(), color, 16 * s, 5.5, 0.1);
    const q: Shot = { x: o.x, y, z: o.z, vx: Math.sin(o.rot) * o.speed, vz: Math.cos(o.rot) * o.speed, r: o.r ?? 0.3, dmg: o.dmg, foe: !!o.foe, owner: o.owner ?? null, mesh, kind: k, life: o.life ?? 2.2, home: o.home ?? 0, parry: o.parry ?? true, pierce: o.pierce ?? 0, boom: o.boom ?? 0, opt: o.opt ?? {}, hit: new Set(), light, color, trail: 0, spin: Math.random() * 5 };
    this.shots.push(q); return q;
  }

  lob(mesh: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, h: number, dur: number, end: () => void): void { mesh.position.set(x0, 1.4, z0); this.g.eng.scene.add(mesh); this.lobs.push({ x0, z0, x1, z1, h, t: 0, dur, mesh, end }); }

  /** Zone annoncée au sol, qui frappe le héros à la fin du compte à rebours. */
  zone(shape: ShapeKind, x: number, z: number, rot: number, r: number, side: number, delay: number, dmg: number, opt: ZoneOpt = {}, run?: () => void): Zone {
    const tel = this.g.fx.telegraph(shape, x, z, rot, r, side, delay, opt.color ?? (opt.parry ? 0xffa21c : 0xff2a14)); const q: Zone = { shape, x, z, rot, r, side, t: delay, dmg, tel, run, opt }; this.zones.push(q); return q;
  }
  /** Onde de choc qui s'étend : on la traverse avec une esquive. */
  wave(x: number, z: number, r: number, speed: number, dmg: number, opt: ZoneOpt = {}): void {
    const dur = r / speed; const q = this.zone('ring', x, z, 0, 0.1, 0.55, dur, dmg, opt); q.tel.end(); q.tel = this.g.fx.telegraph('ring', x, z, 0, r, 0.55, dur, opt.color ?? 0xff6a20); q.run = undefined; q.r = r; (q as Zone & { wave: number }).wave = dur;
  }

  /** Pose une bombe à la case du point donné ; elle explose en croix, comme dans BomberBUT. */
  bomb(x: number, z: number, range: number, dmg: number, foe = false, fuse = 1.9, kind = 'fer'): Bomb {
    const mesh = new BombMesh(range < 2 ? 0.3 : 0.42, foe, kind === 'fer' ? 0 : bombOf(kind).color); const p = this.g.grid.solid(x, z) ? this.g.grid.free(x, z) : { x: mid(cellOf(x)), z: mid(cellOf(z)) }; mesh.root.position.set(p.x, 0, p.z); this.g.eng.scene.add(mesh.root);
    const b: Bomb = { x: p.x, z: p.z, t: 0, fuse, range, dmg, foe, mesh, vx: 0, vz: 0, cells: [], cell: -1, kind }; this.bombs.push(b); this.threat(b); this.g.sound('place', 1, 1, x, z); this.g.sound('fuse', 0.6, 1, x, z); return b;
  }
  private threat(b: Bomb): void { b.cell = this.g.grid.idx(b.x, b.z); b.cells = blastCells(this.g.d, cellOf(b.x), cellOf(b.z), b.range).map(c => c.y * this.g.d.w + c.x); }

  detonate(b: Bomb): void {
    const i = this.bombs.indexOf(b); if (i < 0) return; this.bombs.splice(i, 1); b.mesh.root.removeFromParent(); const g = this.g, cells = blastCells(g.d, cellOf(b.x), cellOf(b.z), b.range); const K = b.kind, col = b.foe ? 0xff4020 : K === 'fer' ? 0xff8a24 : bombOf(K).color, hot = K === 'fer' || K === 'grappe';
    g.fx.explosion(b.x, b.z, 2.2, col); g.sound('boom', 1, 0.95 + Math.random() * 0.1, b.x, b.z); g.shakeAt(b.x, b.z, 0.62); g.noise(b.x, b.z, 16);
    const hit = new Set<Foe>(); let heroHit = false;
    for (const c of cells) {
      const cx = mid(c.x), cz = mid(c.y); if (c.step) this.after(c.step * 0.035, () => { g.fx.ball(cx, 0.7, cz, 1.05, col, 0.45); g.fx.burst(cx, 0.6, cz, { n: 7, color: hot ? 0xffc060 : 0xffffff, color2: hot ? 0xff4a10 : col, speed: 3.5, up: 4, life: 0.5, size: 0.12, spread: 0.6 }); g.fx.scorch(cx, cz, 0.9, 0xff5010, 9); });
      for (const f of g.foes) if (!f.gone && !hit.has(f) && Math.abs(f.x - cx) < 1.05 + f.def.r * 0.6 && Math.abs(f.z - cz) < 1.05 + f.def.r * 0.6) hit.add(f);
      if (Math.abs(g.hero.x - cx) < 1.15 && Math.abs(g.hero.z - cz) < 1.15) heroHit = true;
      if (!b.foe) g.duos.burnt(cx, cz, b.dmg); this.crush(c.x, c.y); g.things.blast(cx, cz, 1.15); if (hot || b.foe) g.webs.burn(cx, cz, 0.6); g.pools.react(cx, cz, 0.8, hot || b.foe ? 'burn' : K === 'givre' ? 'frost' : K === 'foudre' ? 'shock' : undefined, !b.foe);
      for (const o of [...this.bombs]) if (Math.abs(o.x - cx) < 1 && Math.abs(o.z - cz) < 1) this.after(0.07, () => this.detonate(o));
    }
    if (g.arena) { g.arena.blast(b, cells); return; }
    const q = K === 'givre' ? 0.7 : K === 'foudre' ? 0.8 : 1;
    for (const f of hit) { if (b.foe && f.boss && !b.back) continue; if (b.back && f.boss) g.pop(f.x, f.h + 0.4, f.z, 'RETOUR À L’ENVOYEUR', 'counter'); f.hurt((b.foe ? b.dmg * (b.back && f.boss ? 4 : 1.2) : b.dmg) * q, { src: 'bomb', knock: K === 'vide' ? 4 : 9, ox: b.x, oz: b.z, heavy: true, elem: hot || b.foe ? 'burn' : undefined }); if (f.gone) continue; if (K === 'givre') f.freeze(f.boss ? 0.8 : 2.4); }
    if (K === 'foudre' && hit.size) g.chain([...hit][0], 5, b.dmg * 0.6, 7);
    if (K === 'grappe') for (const [dx, dz] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) if (!g.grid.solid(b.x + dx, b.z + dz)) this.after(0.16, () => { const m = this.bomb(b.x + dx, b.z + dz, 1, b.dmg * 0.45, false, 0.7); m.t = 0.05; });
    if (!b.foe && hit.size >= 4) g.extra.count('quad');
    if (heroHit) g.hero.hurt(b.foe ? b.dmg : Math.min(16, b.dmg * 0.2), { x: b.x, z: b.z, knock: 8 });
  }
  /** Casse les murs fissurés et les caisses touchés. */
  crush(cx: number, cy: number): void {
    const g = this.g, i = cy * g.d.w + cx, t = g.d.tiles[i]; if (t !== T.CRACKED && t !== T.BLOCK) return; g.d.tiles[i] = T.FLOOR; g.world.removeBlock(i); g.world.forceReveal(); g.dirtyField(); const x = mid(cx), z = mid(cy);
    g.fx.shards(x, z, t === T.BLOCK ? 0x7a5230 : 0x6a6258, 12, 0.9, 0.3, 5); g.fx.burst(x, 0.9, z, { n: 10, color: 0x6a6052, color2: 0x2a2622, speed: 2.4, up: 1.6, life: 1.2, size: 0.9, grav: -0.4, drag: 2, spread: 0.7, add: false, grow: 1.5 }); g.sound('break', 1, t === T.BLOCK ? 1 : 0.7, x, z);
    if (g.arena) g.arena.open(x, z); else if (t === T.BLOCK) g.things.loot(x, z, 0.35); else g.foundSecret(i);
  }

  /** Explosion ronde : grenades, sorts, barils. */
  boom(x: number, z: number, r: number, dmg: number, o: { foe?: boolean; both?: boolean; color?: number; opt?: HitOpt; shake?: number; cells?: boolean; sound?: string } = {}): void {
    const g = this.g, c = o.color ?? 0xff7a20; g.fx.explosion(x, z, r, c); g.sound(o.sound ?? 'boom', 0.9, 1.1, x, z); g.shakeAt(x, z, o.shake ?? 0.4); g.noise(x, z, 13);
    if (!o.foe || o.both) for (const f of g.foes) if (!f.gone && Math.hypot(f.x - x, f.z - z) < r + f.def.r * 0.7) f.hurt(dmg, { knock: 7, src: 'skill', ...o.opt, ox: x, oz: z });
    if (o.foe || o.both) if (Math.hypot(g.hero.x - x, g.hero.z - z) < r + 0.2) g.hero.hurt(o.foe ? dmg : Math.min(14, dmg * 0.2), { x, z, knock: 7 });
    if (o.cells !== false) { const a = cellOf(x - r * 0.8), b = cellOf(x + r * 0.8), e = cellOf(z - r * 0.8), h = cellOf(z + r * 0.8); for (let v = e; v <= h; v++) for (let u = a; u <= b; u++) this.crush(u, v); }
    g.things.blast(x, z, r); g.webs.burn(x, z, r); g.pools.react(x, z, r * 0.8, o.opt?.elem ?? 'burn', !o.foe); for (const b of [...this.bombs]) if (Math.hypot(b.x - x, b.z - z) < r) this.after(0.06, () => this.detonate(b));
  }

  mine(x: number, z: number, dmg: number, r = 2): void { const m = mineMesh(); m.position.set(x, 0, z); this.g.eng.scene.add(m); this.mines.push({ x, z, t: 0, dmg, mesh: m, r }); }

  /** Un coup de mêlée envoie valser les bombes. */
  kick(x: number, z: number, rot: number, r: number, half: number): void { for (const b of this.bombs) if (inShape('arc', x, z, rot, r + 0.4, half, b.x, b.z, 0.5)) { b.vx = Math.sin(rot) * 15; b.vz = Math.cos(rot) * 15; b.back = b.foe; b.t = Math.min(b.t, b.fuse - 0.65); this.g.sound('block', 0.7, 1.4); } }

  update(dt: number): void {
    const g = this.g, h = g.hero;
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; l.t -= dt; if (l.t <= 0) { this.later.splice(i, 1); l.f(); } }
    this.danger.clear();
    for (const b of [...this.bombs]) {
      if (b.kind === 'vide' && b.fuse - b.t < 0.9) { for (const f of g.foes) { const dx = b.x - f.x, dz = b.z - f.z, l = Math.hypot(dx, dz); if (f.gone || f.boss || l > 6 || l < 0.7) continue; g.grid.move(f, f.r * 0.8, dx / l * dt * 7, dz / l * dt * 7); } if (Math.random() < dt * 30) { const a = Math.random() * 6.3; g.fx.burst(b.x + Math.sin(a) * 2.4, 0.6, b.z + Math.cos(a) * 2.4, { n: 2, color: 0xb070ff, speed: 0.5, up: 1.4, life: 0.5, size: 0.14 }); } }
      b.t += dt; if (b.vx || b.vz) { const p = { x: b.x, z: b.z }; const hit = g.grid.move(p, 0.4, b.vx * dt, b.vz * dt); b.x = p.x; b.z = p.z; b.mesh.root.position.set(b.x, 0, b.z); b.mesh.root.rotation.x += b.vz * dt * 1.2; const foe = g.foes.some(f => !f.gone && Math.hypot(f.x - b.x, f.z - b.z) < f.def.r + 0.5); if (foe) { b.vx = b.vz = 0; b.fuse = Math.min(b.fuse, b.t + 0.12); } else if (hit) { b.vx = b.vz = 0; } if (!b.vx && !b.vz) { b.x = mid(cellOf(b.x)); b.z = mid(cellOf(b.z)); b.mesh.root.position.set(b.x, 0, b.z); b.mesh.root.rotation.x = 0; } this.threat(b); }
      b.mesh.update(dt, b.t / b.fuse); for (const c of b.cells) this.danger.set(c, Math.min(this.danger.get(c) ?? 9, b.fuse - b.t)); if (Math.random() < dt * 24) g.fx.burst(b.x + 0.13, 1.1, b.z, { n: 1, color: 0xffd070, speed: 1.6, up: 2, life: 0.35, size: 0.07 }); if (b.t >= b.fuse) this.detonate(b);
    }
    for (let i = this.mines.length - 1; i >= 0; i--) { const m = this.mines[i]; m.t += dt; if (m.t > 0.5 && (m.t > 14 || g.foes.some(f => !f.gone && f.st !== 'sleep' && Math.hypot(f.x - m.x, f.z - m.z) < 1.25 + f.def.r))) { this.mines.splice(i, 1); m.mesh.removeFromParent(); this.boom(m.x, m.z, m.r, m.dmg, { shake: 0.35 }); } }
    for (let i = this.lobs.length - 1; i >= 0; i--) { const l = this.lobs[i]; l.t += dt; const k = Math.min(1, l.t / l.dur); l.mesh.position.set(l.x0 + (l.x1 - l.x0) * k, 1.4 * (1 - k) + 0.2 + Math.sin(k * Math.PI) * l.h, l.z0 + (l.z1 - l.z0) * k); l.mesh.rotation.x += dt * 9; if (k >= 1) { l.mesh.removeFromParent(); this.lobs.splice(i, 1); l.end(); } }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const q = this.zones[i]; if (!q) continue; q.t -= dt; const w = (q as Zone & { wave?: number }).wave;
      if (w) { const R = q.r * (1 - q.t / w); if (!q.done && inShape('ring', q.x, q.z, 0, R, 0.42, h.x, h.z, 0.4) && g.grid.clear(q.x, q.z, h.x, h.z)) { const r = h.hurt(q.dmg, { x: q.x, z: q.z, knock: q.opt.knock ?? 5, foe: q.opt.owner ?? null }); if (r !== 'none') q.done = true; } if (q.t <= 0) this.zones.splice(i, 1); continue; }
      if (q.t > 0) continue; this.zones.splice(i, 1); q.run?.();
      if (q.dmg > 0 && inShape(q.shape, q.x, q.z, q.rot, q.r, q.side, h.x, h.z, 0.4)) h.hurt(q.dmg, { x: q.x, z: q.z, knock: q.opt.knock ?? 5, foe: q.opt.owner ?? null, parry: q.opt.parry });
      if (q.opt.hitFoes) for (const f of g.foes) if (!f.gone && inShape(q.shape, q.x, q.z, q.rot, q.r, q.side, f.x, f.z, f.def.r)) f.hurt(q.opt.foeDmg ?? q.dmg, { src: 'skill', ox: q.x, oz: q.z });
    }
    for (let i = this.shots.length - 1; i >= 0; i--) if (this.fly(this.shots[i], dt)) { const s = this.shots[i]; s.mesh.removeFromParent(); if (s.light) g.eng.removeLight(s.light); this.shots.splice(i, 1); }
  }

  /** Avance un projectile ; vrai quand il a fini sa course. */
  private fly(s: Shot, dt: number): boolean {
    const g = this.g, h = g.hero; s.life -= dt; const sp = Math.hypot(s.vx, s.vz);
    if (s.home) { let tx = 0, tz = 0, ok = false; if (s.foe) { tx = h.x; tz = h.z; ok = !h.dead; } else { let b = 81; for (const f of g.foes) { if (f.gone || s.hit.has(f) || f.st === 'sleep' && Math.hypot(f.x - s.x, f.z - s.z) > 5) continue; const e = (f.x - s.x) ** 2 + (f.z - s.z) ** 2, dot = ((f.x - s.x) * s.vx + (f.z - s.z) * s.vz) / (sp * Math.sqrt(e) + 1e-4); if (e < b && dot > 0.3) { b = e; tx = f.x; tz = f.z; ok = true; } } }
      if (ok) { let a = Math.atan2(tx - s.x, tz - s.z) - Math.atan2(s.vx, s.vz); a = Math.atan2(Math.sin(a), Math.cos(a)); const r = Math.atan2(s.vx, s.vz) + Math.max(-s.home * dt, Math.min(s.home * dt, a)); s.vx = Math.sin(r) * sp; s.vz = Math.cos(r) * sp; } }
    s.x += s.vx * dt; s.z += s.vz * dt; s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.y = Math.atan2(s.vx, s.vz); if (s.kind === 'rock') s.mesh.rotation.x += dt * 8; if (s.light) s.light.pos.set(s.x, s.y + 0.4, s.z);
    s.trail -= dt; if (s.trail <= 0) { s.trail = 0.028; if (s.kind === 'arrow') { if (s.opt.elem) g.fx.burst(s.x, s.y, s.z, { n: 1, color: s.color, speed: 0.5, life: 0.35, size: 0.11, grav: 0 }); } else if (s.kind === 'rock') g.fx.burst(s.x, s.y, s.z, { n: 1, color: 0x6a6052, speed: 0.6, life: 0.5, size: 0.4, grav: 0, add: false }); else g.fx.burst(s.x, s.y, s.z, { n: 1, color: s.color, speed: 0.5, life: 0.4, size: 0.17, grav: 0, spread: 0.06 }); }
    const end = (): true => { if (s.boom) this.boom(s.x, s.z, s.boom, s.dmg, { foe: s.foe, color: s.color, opt: s.opt, shake: 0.22 }); else g.fx.burst(s.x, s.y, s.z, { n: 8, color: s.kind === 'rock' ? 0x8a8070 : s.color, speed: 3.6, up: 1.5, life: 0.35, size: 0.1 }); if (s.kind === 'rock') { g.fx.shards(s.x, s.z, 0x7a7064, 7, 0.9, 0.22, 4); g.sound('break', 0.6, 0.8, s.x, s.z); } return true; };
    if (s.life <= 0) return s.boom ? end() : true;
    if (g.grid.solid(s.x, s.z)) { s.x -= s.vx * dt; s.z -= s.vz * dt; if (s.kind !== 'arrow') g.sound('hit', 0.25, 1.6, s.x, s.z); return end(); }
    if (g.things.shot(s.x, s.z, s.r)) return end();
    if (s.foe) {
      if (!h.dead && Math.hypot(h.x - s.x, h.z - s.z) < s.r + 0.38) {
        const r = h.hurt(s.dmg, { x: s.x - s.vx * 0.2, z: s.z - s.vz * 0.2, foe: null, parry: s.parry, knock: s.kind === 'rock' ? 9 : 3, shot: true });
        if (r === 'parried') { s.foe = false; const o = s.owner && !s.owner.gone ? s.owner : null, a = o ? Math.atan2(o.x - s.x, o.z - s.z) : h.rot; const v = Math.max(16, sp * 1.7); s.vx = Math.sin(a) * v; s.vz = Math.cos(a) * v; s.dmg = Math.max(s.dmg * 1.6, g.dmg(1.6)) * (1 + g.sheet.riposte); s.life = 2; s.home = 5; s.hit.clear(); s.opt = { src: 'skill', knock: 6, stun: 0.8 }; return false; }
        if (r === 'none' || r === 'dodged') return false; return end();
      }
    } else for (const f of g.foes) {
      if (f.gone || s.hit.has(f) || Math.hypot(f.x - s.x, f.z - s.z) > s.r + f.def.r) continue; if (f.sidestep(s.vx, s.vz)) { s.hit.add(f); continue; } if (s.boom) return end();
      s.hit.add(f); f.hurt(s.dmg, { src: 'shot', knock: 2.5, ...s.opt, ox: s.x - s.vx, oz: s.z - s.vz }); if (s.pierce-- <= 0) return end();
    }
    return false;
  }

  clear(): void { for (const s of this.shots) { s.mesh.removeFromParent(); if (s.light) this.g.eng.removeLight(s.light); } for (const b of this.bombs) b.mesh.root.removeFromParent(); for (const m of this.mines) m.mesh.removeFromParent(); for (const l of this.lobs) l.mesh.removeFromParent(); this.zones.forEach(z => z.tel.end()); this.shots = []; this.bombs = []; this.mines = []; this.lobs = []; this.zones = []; this.later = []; this.danger.clear(); }
  /** Efface les attaques ennemies en cours (mort d'un gardien, par exemple). */
  hush(): void { for (const s of this.shots) if (s.foe) { s.life = 0; s.boom = 0; } for (const z of this.zones) if (!z.opt.hitFoes) z.tel.end(); this.zones = this.zones.filter(z => z.opt.hitFoes); }
}
