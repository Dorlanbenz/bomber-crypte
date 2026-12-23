import * as THREE from 'three';
import { plan, spiral, type Charge } from '../core/bomber.ts';
import { blastCells, T, type Dungeon, type Placed, type Room } from '../core/dungeon.ts';
import { Rng } from '../core/rng.ts';
import type { HeroId } from '../data/items.ts';
import type { Bomb, HitOpt } from './combat.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { U, lib } from '../render/assets.ts';
import { cellOf, mid } from './phys.ts';
import { newRun, type Diff, type Run } from './run.ts';

/** Arène des bombes : BomberBUT en volume. Une grille, quatre poseurs, le dernier debout prend la manche. */
export const AW = 13, AH = 11, OFF = 4, NEED = 2, FUSE = 2.3, SUDDEN = 55;
const FLOORS = [0, 2, 3, 1, 4], HEARTS = 3;
export const POSERS = [
  { id: 'pose1', name: 'Mèche-Courte', color: '#ff6a4a', bold: 0.85 },
  { id: 'pose2', name: 'Dame Salpêtre', color: '#7fe08a', bold: 0.45 },
  { id: 'pose3', name: 'Pied-de-Poudre', color: '#6ab0ff', bold: 0.65 },
];
export type PrizeKind = 'bombe' | 'flamme' | 'bottes' | 'coeur';
const PRIZES: Record<PrizeKind, { icon: string; label: string; color: string }> = {
  bombe: { icon: '💣', label: '+1 bombe', color: '#ffb45a' }, flamme: { icon: '🔥', label: 'flamme plus longue', color: '#ff6a3a' },
  bottes: { icon: '👢', label: 'pas plus vif', color: '#7fc8ff' }, coeur: { icon: '❤️', label: '+1 cœur', color: '#ff6a8a' },
};
interface Prize { kind: PrizeKind; cell: number; root: THREE.Sprite; t: number; }
export interface Fighter { name: string; color: string; hearts: number; bombs: number; range: number; boots: number; inv: number; foe: Foe | null; out: boolean; to: number; think: number; bold: number; halo: THREE.Mesh; human: boolean; }
interface Fall { cell: number; t: number; mesh: THREE.Object3D; }

export function arenaRun(hero: HeroId, diff: Diff, seed: number): Run {
  const r = newRun(hero, diff, seed, {}); r.duel = 0; r.arena = { round: 0, wins: [0, 0, 0, 0] }; r.level = FLOORS[0]; r.pots = [0, 0]; r.gold = 0; return r;
}
export const arenaNext = (r: Run): void => { const a = r.arena!; a.round++; r.level = FLOORS[a.round % FLOORS.length]; };

/** Piliers en damier, caisses au hasard, les quatre coins dégagés. */
export function arenaDungeon(seed: number, round: number): Dungeon {
  const rng = new Rng(seed * 37 + round * 1013), w = AW + OFF * 2, h = AH + OFF * 2, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1), at = (x: number, y: number) => (y + OFF) * w + x + OFF, fill = 0.6 + (round % 3) * 0.06;
  const room: Room = { id: 0, x: OFF, y: OFF, w: AW, h: AH, kind: 'spawn', doors: [], depth: 0 };
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const corner = Math.min(x, AW - 1 - x) + Math.min(y, AH - 1 - y) <= 1; roomAt[at(x, y)] = 0;
    tiles[at(x, y)] = x % 2 && y % 2 ? T.PILLAR : !corner && rng.chance(fill) ? T.BLOCK : T.FLOOR;
  }
  const torches: Dungeon['torches'] = []; for (let x = 1; x < AW; x += 3) torches.push({ x: x + OFF, y: OFF - 1, dx: 0, dy: 1 }); for (let y = 1; y < AH; y += 3) torches.push({ x: OFF - 1, y: y + OFF, dx: 1, dy: 0 });
  const things: Placed[] = []; return { low: true, w, h, tiles, roomAt, rooms: [room], spawn: { x: OFF, y: OFF + AH - 1 }, exit: { x: OFF + 6, y: OFF + 4 }, guardian: { x: OFF + 6, y: OFF + 4 }, things, torches };
}

const mats = new Map<PrizeKind, THREE.SpriteMaterial>();
function sprite(k: PrizeKind): THREE.Sprite {
  let m = mats.get(k);
  if (!m) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, p = PRIZES[k]; x.fillStyle = 'rgba(18,14,12,.86)'; x.strokeStyle = p.color; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fill(); x.stroke();
    x.font = '64px "Segoe UI Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(p.icon, 64, 69); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m = new THREE.SpriteMaterial({ map: t, depthWrite: false }); mats.set(k, m);
  }
  const s = new THREE.Sprite(m); s.scale.setScalar(1.15); return s;
}

export class Arena {
  g: Game; all: Fighter[] = []; prizes: Prize[] = []; t = 0; over = false; winner = -1;
  private owner = new Map<Bomb, Fighter>(); private falls: Fall[] = []; private order: { x: number; y: number }[]; private fallT = 0; private stone: THREE.Object3D | null; private laid: THREE.Object3D[] = [];
  constructor(g: Game) {
    this.g = g; const hard = g.run.diff, corners = [[OFF + AW - 1, OFF], [OFF, OFF], [OFF + AW - 1, OFF + AH - 1]];
    const duo = !!g.run.arena!.duo; g.input.duo = duo; g.input.two.drop = false;
    this.all.push(this.make(duo ? 'Joueur 1' : 'Toi', '#ffd27a', null, 0.5)); this.all[0].hearts = hard === 0 ? HEARTS + 1 : HEARTS;
    POSERS.forEach((p, i) => { const f = g.spawn(p.id, mid(corners[i][0]), mid(corners[i][1]), { alert: true }); this.all.push(this.make(p.name, p.color, f, Math.min(1, p.bold + (hard - 1) * 0.25))); });
    if (duo) { const p = this.all[3]; p.human = true; p.name = 'Joueur 2'; p.hearts = this.all[0].hearts; }
    g.yaw = 0; g.world.seen.fill(1); U.uSight.value = 60; U.uFogH.value *= 0.4; g.eng.sun.intensity *= 2.3; g.eng.hemi.intensity *= 2.8; this.stone = [...g.world.blocks.values()][0]?.clone(true) ?? null; this.crates();
    this.order = spiral(OFF, OFF, AW, AH, 5);
  }
  /** Les blocs deviennent de vraies caisses de bois : on voit d'un coup d'œil ce qui casse. */
  private crates(): void {
    const src = lib.decor.get('wooden_crate_01'); if (!src) return; const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), mid0 = box.getCenter(new THREE.Vector3());
    for (const o of this.g.world.blocks.values()) { o.clear(); const c = src.clone(true), k = new THREE.Group(); c.position.sub(new THREE.Vector3(mid0.x, box.min.y, mid0.z)); k.add(c); k.scale.set(1.62 / size.x, 1.35 / size.y, 1.62 / size.z); k.traverse(m => { m.castShadow = m.receiveShadow = true; }); o.add(k); }
  }
  private halo(color: string): THREE.Mesh { const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; this.g.eng.scene.add(m); return m; }
  private make(name: string, color: string, foe: Foe | null, bold: number): Fighter { return { name, color, halo: this.halo(color), human: !foe, hearts: foe && this.g.run.diff < 2 ? HEARTS - 1 : HEARTS, bombs: 1, range: 2, boots: 0, inv: 0, foe, out: false, to: -1, think: 0.3 + Math.random() * 0.5, bold }; }
  private spot(f: Fighter): { x: number; z: number } { return f.foe ?? this.g.hero; }
  private cell(f: Fighter): number { const p = this.spot(f); return this.g.grid.idx(p.x, p.z); }
  private live(f: Fighter): number { let n = 0; for (const b of this.g.combat.bombs) if (this.owner.get(b) === f) n++; return n; }
  speed(f: Fighter = this.all[0]): number { return (!f.human ? 3.7 + this.g.run.diff * 0.35 : 4.9) + f.boots * 0.45; }

  /** Pose une bombe pour ce poseur, si sa réserve et la case le permettent. */
  drop(f: Fighter = this.all[0]): boolean {
    const g = this.g, p = this.spot(f), c = this.cell(f); if (this.over || f.out || this.live(f) >= f.bombs) { if (!f.foe) g.sound('no', 0.5); return false; }
    if (g.combat.bombs.some(b => g.grid.idx(b.x, b.z) === c)) return false; const b = g.combat.bomb(p.x, p.z, f.range, 1, !!f.foe, FUSE); this.owner.set(b, f);
    if (f.foe) f.foe.actor.act('PickUp', { upper: true, time: 0.4 }); else { g.run.stats.bombs++; g.hero.m.act('PickUp', { upper: true, time: 0.4 }); } for (const o of this.all) if (o.foe && o !== f) o.think = Math.min(o.think, [0.45, 0.25, 0.1][g.run.diff]); return true;
  }
  /** Souffle d'une bombe : un cœur perdu pour chaque poseur dans la croix, adversaire ou non. */
  blast(b: Bomb, cells: { x: number; y: number }[]): void {
    const by = this.owner.get(b); this.owner.delete(b);
    for (const f of this.all) { if (f.out || f.inv > 0) continue; const p = this.spot(f); if (cells.some(c => Math.abs(p.x - mid(c.x)) < 1.08 && Math.abs(p.z - mid(c.y)) < 1.08)) this.hit(f, b.x, b.z, by); }
  }
  private hit(f: Fighter, x: number, z: number, by?: Fighter): void {
    const g = this.g, p = this.spot(f), h = g.hero; if (this.over) return;
    if (!f.foe && h.st === 'dodge' && h.t < 0.3) { g.pop(h.x, 2.3, h.z, 'ESQUIVE PARFAITE', 'perfect'); g.sound('perfect'); f.inv = 0.4; g.run.stats.perfects++; return; }
    f.hearts--; f.inv = 1.7; g.pop(p.x, 2.4, p.z, by && by !== f ? '−1 cœur' : 'OUPS', f.foe ? 'crit' : 'hero'); g.fx.burst(p.x, 1.1, p.z, { n: 16, color: 0xff4a5a, color2: 0x601018, speed: 4, up: 4, life: 0.6, size: 0.14 }); g.sound('hurt', 0.9, f.foe ? 0.8 : 1, p.x, p.z);
    if (!f.foe) { g.eng.hurt = 1; g.shake(0.5); h.m.act('Hit_A', { time: 0.35 }); } else if (f.hearts > 0) f.foe.actor.act('Hit_A', { time: 0.4 }); if (f.hearts <= 0) this.fall(f, x, z);
  }
  private fall(f: Fighter, x: number, z: number): void {
    const g = this.g, p = this.spot(f); f.out = true; f.hearts = 0; g.slow(0.7, 0.35);
    if (f.foe) { const o = f.foe; o.gone = true; o.st = 'dead'; o.dead = 0; o.actor.act('Death_A', { hold: true, fade: 0.08 }); g.sound('bone', 1, 0.8, p.x, p.z); g.ui.banner(`${f.name} est à terre`); g.run.stats.kills++; }
    else if (g.run.arena!.duo) { const h = g.hero; h.dead = true; h.st = 'dead'; h.m.act('Death_A', { hold: true }); g.sound('die'); g.ui.banner('Joueur 1 est à terre'); }
    else { g.hero.inv = 0; g.run.hp = 0; g.hero.hurt(1, { x, z, knock: 7, pure: true }); }
    const up = this.all.filter(q => !q.out); if (up.length > 1 && up.some(q => q.human)) return;
    this.over = true; this.winner = up.length ? this.all.indexOf(up.sort((a, b) => b.hearts - a.hearts)[0]) : -1; const a = g.run.arena!; if (this.winner >= 0) a.wins[this.winner]++;
    if (f.foe || a.duo) { const w = this.all[this.winner]; g.state = 'end'; g.sound(w?.human ? 'win' : 'die'); g.ui.banner(!w ? 'Personne ne se relève' : a.duo ? `Manche pour ${w.name}` : 'Manche gagnée'); if (w && !w.foe) g.hero.m.act('Cheer', { time: 1.6 }); else w?.foe?.actor.act('Idle'); setTimeout(() => { if (g.arena === this) this.end(); }, g.bot ? 60 : 2000); }
  }
  /** Fin de manche, appelée aussi quand le héros tombe. */
  end(): void { const g = this.g, a = g.run.arena!; g.ui.hudOn(false); if (a.wins[0] >= NEED) { g.state = 'win'; if (!a.duo) g.extra.count('arene'); } else if (g.state !== 'dead') g.state = 'panel'; g.ui.arenaEnd(this); }
  get done(): boolean { return this.g.run.arena!.wins.some(w => w >= NEED); }

  /** Caisse brisée : parfois un bonus dessous. */
  open(x: number, z: number): void {
    const r = Math.random(); if (r > 0.44) return; const kind: PrizeKind = r < 0.14 ? 'bombe' : r < 0.28 ? 'flamme' : r < 0.39 ? 'bottes' : 'coeur', root = sprite(kind); root.position.set(x, 0.9, z); this.g.eng.scene.add(root); this.prizes.push({ kind, cell: this.g.grid.idx(x, z), root, t: 0 });
  }
  private take(f: Fighter, p: Prize): void {
    const g = this.g, i = PRIZES[p.kind], at = this.spot(f); if (p.kind === 'bombe') f.bombs = Math.min(6, f.bombs + 1); else if (p.kind === 'flamme') f.range = Math.min(7, f.range + 1); else if (p.kind === 'bottes') f.boots = Math.min(4, f.boots + 1); else f.hearts = Math.min(5, f.hearts + 1);
    if (!f.foe) { g.pop(at.x, 2.3, at.z, i.label, 'heal'); g.sound('loot'); } g.fx.ring(at.x, at.z, 1.3, new THREE.Color(i.color).getHex(), 0.5);
  }
  /** Coup d'arme : aucun cœur en moins, mais l'adversaire recule, au pire dans une flamme. */
  slap(foe: Foe, o: HitOpt): void { const h = this.g.hero, dx = foe.x - (o.ox ?? h.x), dz = foe.z - (o.oz ?? h.z), l = Math.hypot(dx, dz) || 1; if (foe.gone || o.src !== 'melee') return; foe.vx = (dx / l) * 9; foe.vz = (dz / l) * 9; foe.actor.act('Hit_A', { time: 0.3 }); this.g.sound('hit', 0.6, 1, foe.x, foe.z); }

  private charges(): Charge[] { const G = this.g.grid; return [...this.g.combat.bombs.map(b => ({ cell: G.idx(b.x, b.z), range: b.range, left: Math.max(0, b.fuse - b.t) })), ...this.falls.map(f => ({ cell: f.cell, range: 0, left: f.t })), ...this.order.slice(0, this.t > SUDDEN - 3 ? 5 : 0).map((c, i) => ({ cell: c.y * this.g.d.w + c.x, range: 0, left: 1.2 + i * 0.32 }))]; }
  private decide(f: Fighter, bold: number): ReturnType<typeof plan> { return plan(this.g.d, { cell: this.cell(f), step: 2 / this.speed(f), bombs: f.bombs - this.live(f), range: f.range, fuse: FUSE }, this.charges(), this.all.filter(o => o !== f && !o.out).map(o => this.cell(o)), this.prizes.map(p => p.cell), bold); }
  /** Direction et allure d'un adversaire : une décision par case, ou dès qu'une bombe apparaît. */
  steer(foe: Foe, dt: number): [number, number, number] {
    const f = this.all.find(o => o.foe === foe); if (!f || f.out || this.over || this.g.state !== 'play') return [0, 0, 0]; const w = this.g.d.w; if (f.human) { const I = this.g.input.two, l = Math.hypot(I.x, I.y); if (I.drop) { I.drop = false; this.drop(f); } return l < 0.1 ? [0, 0, 0] : [I.x / l, -I.y / l, this.speed(f)]; } f.think -= dt;
    let dx = 0, dz = 0; const aim = () => { dx = mid(f.to % w) - foe.x; dz = mid(Math.floor(f.to / w)) - foe.z; }; if (f.to >= 0) aim();
    if (f.think <= 0 || f.to < 0 || Math.hypot(dx, dz) < 0.12) { const m = this.decide(f, f.bold); f.think = 0.3; if (m.bomb) { this.drop(f); f.think = 0.05; } f.to = m.to; aim(); }
    const l = Math.hypot(dx, dz); return l < 0.08 ? [0, 0, 0] : [dx / l, dz / l, Math.min(this.speed(f), l * 14)];
  }
  /** Le robot de test joue le héros avec le même cerveau. */
  auto(): { x: number; z: number; bomb: boolean } {
    const f = this.all[0], w = this.g.d.w, h = this.g.hero, gap = () => ({ x: mid(f.to % w) - h.x, z: mid(Math.floor(f.to / w)) - h.z }); let v = f.to < 0 ? { x: 0, z: 0 } : gap(), bomb = false; f.think -= 1 / 60;
    if (f.think <= 0 || f.to < 0 || Math.hypot(v.x, v.z) < 0.15) { const m = this.decide(f, 0.8); f.think = m.bomb ? 0.05 : 0.3; f.to = m.to; bomb = m.bomb; v = gap(); }
    const l = Math.hypot(v.x, v.z); return { x: l < 0.12 ? 0 : v.x / l, z: l < 0.12 ? 0 : v.z / l, bomb };
  }

  update(dt: number): void {
    const g = this.g, R = g.run, me = this.all[0]; for (const f of this.all) f.inv = Math.max(0, f.inv - dt); if (!g.hero.dead) R.hp = g.sheet.maxHp * Math.min(1, me.hearts / HEARTS); R.mp = 0; R.fury = 0; R.bombs = Math.max(0, me.bombs - this.live(me));
    for (const f of this.all) { const o = f.foe ? f.foe.actor.root : g.hero.m.root; if (!f.out) o.visible = f.inv <= 0 || Math.floor(f.inv * 11) % 2 === 0; else o.visible = true; const p = this.spot(f); f.halo.position.set(p.x, 0.07, p.z); f.halo.visible = !f.out; }
    for (let i = this.prizes.length - 1; i >= 0; i--) { const p = this.prizes[i]; p.t += dt; p.root.position.y = 0.9 + Math.sin(p.t * 3) * 0.1; const f = this.all.find(q => !q.out && this.cell(q) === p.cell); if (f && p.t > 0.25) this.take(f, p); else if (g.d.tiles[p.cell] === T.FLOOR) continue; p.root.removeFromParent(); this.prizes.splice(i, 1); }
    if (g.state !== 'play') return; const was = this.t; this.t += dt; if (was < SUDDEN - 3 && this.t >= SUDDEN - 3) { g.ui.banner('Les murs se referment'); g.sound('roar', 0.6); }
    if (this.t >= SUDDEN && this.order.length) { this.fallT -= dt; if (this.fallT <= 0) { this.fallT = 0.32; this.loose(); } }
    else if (this.t >= SUDDEN && !this.falls.length) { this.fallT -= dt; if (this.fallT <= 0) { this.fallT = 1.1; this.rain(); } }
    for (let i = this.falls.length - 1; i >= 0; i--) { const f = this.falls[i]; f.t -= dt; f.mesh.position.y = Math.max(0, f.t) * 11; if (f.t <= 0) { this.falls.splice(i, 1); this.land(f); } }
  }
  private loose(): void {
    const g = this.g; let c = this.order.shift(); while (c && g.d.tiles[c.y * g.d.w + c.x] === T.PILLAR) c = this.order.shift(); if (!c) return; const cell = c.y * g.d.w + c.x, mesh = this.stone ? this.stone.clone(true) : new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), new THREE.MeshStandardMaterial({ color: 0x5a544c })); mesh.position.set(mid(c.x), 9, mid(c.y)); g.eng.scene.add(mesh); this.laid.push(mesh); this.falls.push({ cell, t: 0.8, mesh }); g.fx.ring(mid(c.x), mid(c.y), 1.1, 0xff5030, 0.8);
  }
  /** Plus un mur à faire tomber : des bombes perdues tombent sur les dernières dalles, le match se finit forcément. */
  private rain(): void { const g = this.g, L: number[] = []; g.d.tiles.forEach((t, i) => { if (t === T.FLOOR && g.d.roomAt[i] >= 0) L.push(i); }); if (!L.length) return; const c = L[Math.floor(Math.random() * L.length)]; g.combat.bomb(mid(c % g.d.w), mid(Math.floor(c / g.d.w)), 1, 1, true, 1.3); }
  /** La dalle libre la plus proche : on n'enferme personne dans un mur tombé. */
  private near(cell: number): number {
    const g = this.g, w = g.d.w, cx = cell % w, cy = Math.floor(cell / w), busy = new Set(this.falls.map(q => q.cell)); let best = -1, far = 1e9;
    g.d.tiles.forEach((t, i) => { if (t !== T.FLOOR || g.d.roomAt[i] < 0) return; const k = Math.abs(i % w - cx) + Math.abs(Math.floor(i / w) - cy) + (busy.has(i) ? 6 : 0); if (k < far) { far = k; best = i; } }); return best;
  }
  private land(f: Fall): void {
    const g = this.g, w = g.d.w, x = mid(f.cell % w), z = mid(Math.floor(f.cell / w)); g.world.removeBlock(f.cell); g.d.tiles[f.cell] = T.PILLAR; g.dirtyField(); g.sound('break', 0.7, 0.6, x, z); g.shakeAt(x, z, 0.2); g.fx.burst(x, 0.3, z, { n: 10, color: 0x7a6a58, color2: 0x2a2420, speed: 3.4, up: 1.6, life: 0.7, size: 0.5, add: false });
    for (const b of [...g.combat.bombs]) if (cellOf(b.x) === f.cell % w && cellOf(b.z) === Math.floor(f.cell / w)) g.combat.detonate(b);
    for (const q of this.all) if (!q.out && this.cell(q) === f.cell) { q.inv = 0; const free = this.near(f.cell); if (free < 0) q.hearts = 1; this.hit(q, x, z); q.to = -1; if (free >= 0 && !q.out) { const o = q.foe ?? g.hero; o.x = mid(free % w); o.z = mid(Math.floor(free / w)); o.vx = o.vz = 0; } }
  }
  /** Vue d'ensemble : la caméra suit à peine le héros pour que toute la grille reste lisible. */
  get eye(): { x: number; z: number } { return { x: mid(OFF + (AW - 1) / 2), z: mid(OFF + (AH - 1) / 2) }; }
  /** Cases que la bombe posée ici toucherait, pour le viseur. */
  cells(): { x: number; y: number }[] { const h = this.g.hero; return blastCells(this.g.d, cellOf(h.x), cellOf(h.z), this.all[0].range); }
  clear(): void { this.g.input.duo = false; for (const f of this.all) { f.halo.removeFromParent(); f.halo.geometry.dispose(); (f.halo.material as THREE.Material).dispose(); } for (const p of this.prizes) p.root.removeFromParent(); for (const m of this.laid) m.removeFromParent(); this.prizes = []; this.laid = []; this.falls = []; this.owner.clear(); }
}
