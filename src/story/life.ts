/** La vie des lieux habités : chacun a un métier, des trajets, des gens à qui parler. Rien ici ne dépend du dessin choisi. */
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import type { Game } from '../game/game.ts';
import type { Disc } from '../game/phys.ts';
import type { Thing } from '../game/things.ts';
import { prep, clone } from '../render/assets.ts';
import { bete, RACES } from '../render/ferme.ts';
import { Model, type Actor } from '../render/model.ts';
import { TOUCH } from '../ui/touch.ts';
import { AH, BONJOUR, CRIS, FOULE, gens, HEP, METIER, NOMS, PAROTTES, SORT, type Sort } from './gens.ts';
import type { Job, Post, Town } from './sites.ts';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const FAR = TOUCH ? 27 : 46, MID = TOUCH ? 15 : 24;
/** Geste de chaque métier : [clip réaliste, ancien clip], vitesses, outil [PC, ancien]. */
interface Geste { r: string; a: string; vr?: number; va?: number; t?: [string, string]; up?: number; low?: [number, number]; }
const GESTES: Record<Job, Geste> = {
  forge: { r: 'Marteler', a: '1H_Melee_Attack_Chop', va: 0.8, t: ['hammer', 'axe_1handed'] }, bois: { r: '2H_Melee_Attack_Chop', a: '2H_Melee_Attack_Chop', vr: 0.7, va: 0.6, t: ['axe_2handed', 'axe_2handed'] },
  beche: { r: 'Bechage', a: '2H_Melee_Attack_Chop', va: 0.45, t: ['*houe', '*houe'] }, balai: { r: 'Balayer', a: '2H_Melee_Idle', va: 1.3, t: ['*balai', '*balai'] }, etal: { r: 'Idle_B', a: 'Unarmed_Idle' }, client: { r: 'Ecouter', a: 'Unarmed_Idle' }, puits: { r: 'Idle_B', a: 'Idle' }, cueille: { r: 'Cueillir', a: 'PickUp', va: 0.6 },
  banc: { r: 'Assis', a: 'Sit_Floor_Idle', low: [0.4, 0.36] }, garde: { r: 'Idle', a: 'Idle' }, peche: { r: 'Pecher', a: '2H_Ranged_Aiming', t: ['*canne', '*canne'] }, table: { r: 'Idle_B', a: 'Unarmed_Idle' }, regarde: { r: 'Idle_B', a: 'Idle' },
};
/** Petits gestes de temps en temps : [réaliste, ancien]. */
const PETITS: Partial<Record<Job, [string, string]>> = { etal: ['Main', 'Interact'], client: ['Main', 'Interact'], puits: ['Cueillir', 'Use_Item'], table: ['Boire', 'Use_Item'], regarde: ['Main', 'Interact'] };
const PARLE: [string, string][] = [['Parler_A', 'Interact'], ['Parler_B', 'Interact'], ['Main', 'Use_Item']];

export interface Bulle { x: number; y: number; z: number; s: string; t: number; max: number; who: object; }
interface Duo { a: Soul; b: Soul; l: string[]; k: number; t: number; wait: number; go: boolean; }
/** Obstacle qui bouge ou non, à contourner. */
interface Corps { x: number; z: number; r: number; }

/** Ce qui marche : cap amorti, vitesse adoucie, trajet lissé. */
class Mover {
  x = 0; z = 0; rot = 0; look = 0; v = 0; w = 0; r = 0.3; pace = 1.3; path: { x: number; z: number }[] = []; stuck = 0; seen = true; ghost = 0; lag = 0; private px = 0; private pz = 0;
  m: Actor; constructor(m: Actor) { this.m = m; }
  get going(): boolean { return this.path.length > 0; }
  /** Avance le long du trajet. */
  walk(g: Game, dt: number, near: Corps[]): void {
    const P = this.path[0]; let vt = 0, want = this.look;
    if (P) {
      const last = this.path.length === 1, dx = P.x - this.x, dz = P.z - this.z, l = Math.hypot(dx, dz); want = Math.atan2(dx, dz);
      if (l < (last ? 0.12 : 0.55) || (last && this.stuck > 1.2 && l < 0.9)) { this.path.shift(); this.stuck = 0; if (last) this.ghost = 0; }
      // contournement par la droite, plus fort quand on est pile en face
      let turn = 0, slow = 1; for (const o of near) { if (o === this) continue; const ex = o.x - this.x, ez = o.z - this.z, d = Math.hypot(ex, ez); if (d > 1.9 || d < 1e-3) continue; const a = wrap(Math.atan2(ex, ez) - want); if (Math.abs(a) > 1.25) continue; const k = (1.9 - d) / 1.5 * Math.cos(a); turn -= (a >= -0.12 ? 1 : -1) * k * 0.95; if (d < 0.85) slow = 0.45; }
      if (!last || l > 0.8) want += Math.max(-1.1, Math.min(1.1, turn)); const e = Math.abs(wrap(want - this.rot));
      vt = this.pace * Math.max(0.12, Math.cos(Math.min(1.5, e))) * slow; if (last) vt = Math.min(vt, 0.28 + l * 1.5);
    }
    const e = wrap(want - this.rot), wt = Math.max(-4, Math.min(4, e * 5.5)); this.w += (wt - this.w) * Math.min(1, dt * 11); this.rot = wrap(this.rot + this.w * dt); this.v += (vt - this.v) * Math.min(1, dt * (vt > this.v ? 3.5 : 7)); if (!P && this.v < 0.05) this.v = 0;
    if (this.v > 0) { const x0 = this.x, z0 = this.z, s = this.v * dt; let a = this.rot; if (P && this.path.length === 1 && Math.hypot(P.x - this.x, P.z - this.z) < 0.5) a = Math.atan2(P.x - this.x, P.z - this.z); if (this.ghost > 0) { this.x += Math.sin(a) * s; this.z += Math.cos(a) * s; this.ghost -= s; } else g.grid.move(this, this.r, Math.sin(a) * s, Math.cos(a) * s); /* repoussé après coup (par le héros) : seul compte le trajet gardé d'une image à l'autre */ const k = Math.min(Math.hypot(this.x - x0, this.z - z0), Math.hypot(x0 - this.px, z0 - this.pz)); this.px = x0; this.pz = z0; if (P) this.stuck = k < s * 0.35 ? this.stuck + dt : Math.max(0, this.stuck - dt); }
  }
  place(): void { const r = this.m.root; r.position.x = this.x; r.position.z = this.z; r.rotation.y = this.rot; }
}

class Soul extends Mover {
  declare m: Model; name: string; sort: Sort; kid: boolean; woman: boolean; town: Town; post: Post | null = null; own: Post | null = null; job: Job | null = null; t = 0; tic = 3; duo: Duo | null = null; wait = 0; hey = 0; thing: Thing; load: THREE.Object3D | null = null; drop: { x: number; z: number } | null = null; y = 0; said = -1; road: { x: number; z: number }[] | null = null;
  constructor(m: Model, sort: Sort, name: string, kid: boolean, woman: boolean, town: Town, thing: Thing) { super(m); this.sort = sort; this.name = name; this.kid = kid; this.woman = woman; this.town = town; this.thing = thing; }
}
class Animal extends Mover { race: string; home: { x: number; z: number; r: number }; t = 0; run = 0; constructor(m: Actor, race: string, home: { x: number; z: number; r: number }) { super(m); this.race = race; this.home = home; this.r = Math.min(0.55, 0.16 + RACES[race].h! * 0.24); } }

/** Outils simples, faits d'un manche et d'une tête : [géométrie, couleur]. La tête est vers +y, au bout du manche. */
const MANCHE = (l: number, y: number): THREE.BufferGeometry => new THREE.CylinderGeometry(0.02, 0.024, l, 6).translate(0, y, 0);
const AQ = new THREE.Quaternion(), BQ = new THREE.Quaternion(), CQ = new THREE.Quaternion(), AE = new THREE.Euler();
const OUTILS: Record<string, () => [THREE.BufferGeometry, number][]> = {
  canne: () => [[new THREE.CylinderGeometry(0.012, 0.026, 2.3, 5).translate(0, 1, 0), 0x7a5630]],
  balai: () => [[MANCHE(1.5, 0.15), 0x7a5630], [new THREE.CylinderGeometry(0.05, 0.17, 0.42, 9).rotateX(Math.PI).translate(0, 1.05, 0), 0x8c7038], [new THREE.CylinderGeometry(0.07, 0.07, 0.07, 9).translate(0, 0.87, 0), 0x6a3a24]],
  houe: () => [[MANCHE(1.45, 0.15), 0x7a5630], [new THREE.BoxGeometry(0.2, 0.05, 0.3).rotateX(0.35).translate(0, 0.84, 0.14), 0x5c6068]],
};
export class Life {
  souls: Soul[] = []; beasts: Animal[] = []; says: Bulle[] = []; towns: Town[] = []; private g: Game; private rng: Rng; private duos: Duo[] = []; private busy = new Set<Post>(); private live = new Set<Town>(); private queue: { t: Town; f: () => void }[] = []; private discs = new Map<Town, Disc[]>(); private frame = 0; private names = new Set<string>(); private tools: Record<string, [THREE.BufferGeometry, number][]> = {}; private mats: Record<number, THREE.Material> = {}; private noise = 0; ch: number; onSell: ((s: Post, name: string) => void) | null = null;
  constructor(g: Game, ch: number) { this.g = g; this.ch = ch; this.rng = new Rng((g.run.seed ^ 0x3b1d) + g.run.story!.trips * 31); this.towns = g.d.towns ?? []; const h = g.hero; for (const t of this.towns) if (Math.hypot(t.x - h.x, t.z - h.z) < t.r + 34) { this.open(t); } while (this.queue.length) this.queue.shift()!.f(); }

  // --- Peuplement ----------------------------------------------------------------
  /** Installe un lieu : un corps par image, pour ne jamais accrocher. */
  private open(t: Town): void {
    this.live.add(t); const D: Disc[] = []; for (const p of t.posts) { const at = (f: number, r: number) => D.push(this.g.grid.add({ x: p.x + Math.sin(p.rot) * f, z: p.z + Math.cos(p.rot) * f, r })); if (p.k === 'forge' || p.k === 'bois') at(0.95, 0.42); else if (p.k === 'table') at(0.95, 0.6); else if (p.k === 'etal' && p.sell !== '-') at(1.05, 0.75); } this.discs.set(t, D);
    const own = t.posts.filter(p => p.own), n = Math.round(t.n * (TOUCH ? 0.55 : 1) * (this.ch === 4 ? 0.6 : 1)); own.forEach(p => this.queue.push({ t, f: () => this.born(t, this.rng.pick(SORT[p.k] ?? FOULE), p) })); for (let i = own.length; i < n; i++) this.queue.push({ t, f: () => this.born(t, FOULE[(i - own.length) % FOULE.length]) });
    for (const [race, x, z, r] of t.beasts ?? []) this.queue.push({ t, f: () => this.beast(race, x, z, r, t) });
  }
  private close(t: Town): void { this.live.delete(t); this.queue = this.queue.filter(q => q.t !== t); for (const d of this.discs.get(t) ?? []) this.g.grid.remove(d); this.discs.delete(t); for (const s of this.souls.filter(q => q.town === t)) this.gone(s); for (const b of this.beasts.filter(q => (q as Animal & { town?: Town }).town === t)) { b.m.dispose(); b.m.root.removeFromParent(); this.beasts.splice(this.beasts.indexOf(b), 1); } }
  private gone(s: Soul): void { if (s.post) this.busy.delete(s.post); if (s.duo) this.part(s.duo); this.names.delete(s.name); this.g.things.remove(s.thing); this.g.eng.scene.remove(s.m.root); s.m.dispose(); this.souls.splice(this.souls.indexOf(s), 1); this.says = this.says.filter(b => b.who !== s); }
  born(t: Town, sort: Sort, own: Post | null = null, at?: { x: number; z: number }): Soul {
    const r = this.rng, G = gens(sort, r), l = NOMS[G.woman ? 'f' : 'm'].filter(n => !this.names.has(n)), name = l.length ? r.pick(l) : r.pick(NOMS.m); this.names.add(name); const m = new Model(G.look); this.g.eng.scene.add(m.root);
    const th = this.g.things.add('hab', t.x, t.z, new THREE.Group(), 0, '', 0, `Parler à ${name}`), s = new Soul(m, sort, name, G.kid, G.woman, t, th); s.pace = G.kid ? r.range(2.3, 2.9) : r.range(1.1, 1.45); s.r = G.kid ? 0.24 : 0.3; s.own = own; s.hey = r.range(2, 20); this.souls.push(s);
    if (sort === 'garde' || sort === 'soldat') { m.hold('r', 'sword_1handed'); if (sort === 'garde') m.hold('l', 'shield_badge_color'); }
    const p = at ?? own ?? r.pick(t.spots.map(([x, z]) => ({ x, z }))), q = own ? p : this.g.grid.free(p.x + r.range(-1, 1), p.z + r.range(-1, 1), 0.4); s.x = q.x; s.z = q.z; s.rot = s.look = r.range(-3, 3); if (!at) this.think(s, true); s.place(); s.m.root.updateMatrixWorld(true); return s;
  }
  private beast(race: string, x: number, z: number, r: number, town: Town): void { const q = this.g.grid.free(x + this.rng.range(-r, r) * 0.5, z + this.rng.range(-r, r) * 0.5, 0.4), m = bete(race), a = Object.assign(new Animal(m, race, { x, z, r }), { town }); this.g.eng.scene.add(m.root); a.x = q.x; a.z = q.z; a.rot = a.look = this.rng.range(-3, 3); a.t = this.rng.range(0, 6); a.pace = RACES[race].v; m.base('Idle'); a.place(); this.beasts.push(a); }

  // --- Décisions -------------------------------------------------------------------
  private go(s: Mover, x: number, z: number): boolean { const l = this.g.grid.route(s.x, s.z, x, z); if (!l) return false; s.path = l; s.stuck = 0; return true; }
  private take(s: Soul, p: Post, now: boolean): boolean {
    if (now) { s.x = p.x; s.z = p.z; s.rot = s.look = p.rot; s.v = 0; s.path = []; } else if (!this.go(s, p.x, p.z)) return false; this.busy.add(p); s.post = p; s.job = null; if (now) this.begin(s); return true;
  }
  private quit(s: Soul): void { if (s.post) { this.busy.delete(s.post); s.post = null; } if (s.job) { if (GESTES[s.job].t) { s.m.hold('r', s.sort === 'garde' || s.sort === 'soldat' ? 'sword_1handed' : null); } s.job = null; s.ghost = 0.7; s.m.release(); } s.y = 0; if (s.load) { s.load.removeFromParent(); s.load = null; s.drop = null; } }
  private begin(s: Soul): void { const p = s.post!, G = GESTES[p.k], i = s.m.real ? 0 : 1; s.job = p.k; s.look = p.rot; s.t = p.own ? (p.sell || p.k === 'garde' || p.k === 'etal' ? 1e9 : this.rng.range(40, 100)) : this.rng.range(9, 24); s.tic = this.rng.range(1, 5); if (G.t) { const k = G.t[i]; if (k[0] === '*') { s.m.hold('r', null); s.m.hand.r.add(this.tool(k.slice(1), i ? 0.6 : 1)); } else s.m.hold('r', k); } s.y = G.low?.[i] ?? 0; }
  /** Le balai touche le sol et va et vient, la canne pointe vers l'eau : l'angle ne dépend pas de la main. */
  private aim(s: Soul): void {
    const o = s.m.hand.r.children[0]; if (!o) return; s.m.root.updateWorldMatrix(true, true); s.m.root.getWorldQuaternion(AQ); s.m.hand.r.getWorldQuaternion(BQ).invert();
    if (s.job === 'peche') AE.set(0.95 + Math.sin(this.g.time * 0.9 + (s.pace * 40)) * 0.04, 0, 0, 'YXZ'); else { const w = Math.sin(this.g.time * 2.6 + (s.pace * 40) * 3); AE.set(2.62, w * 0.55, 0, 'YXZ'); }
    o.quaternion.copy(BQ).multiply(AQ).multiply(CQ.setFromEuler(AE));
  }
  private tool(k: string, s: number): THREE.Object3D { const o = new THREE.Group(); for (const [g, c] of (this.tools[k] ??= OUTILS[k]())) { const m = new THREE.Mesh(g, this.mats[c] ??= prep(new THREE.MeshStandardMaterial({ color: c, roughness: c === 0x5c6068 ? 0.45 : 0.85, metalness: c === 0x5c6068 ? 0.7 : 0 }), {})); m.castShadow = true; o.add(m); } if (k === 'canne') o.rotation.x = 0.35; o.scale.setScalar(s); return o; }
  /** Que faire maintenant ? `now` : il y est déjà, à l'ouverture du lieu. */
  private think(s: Soul, now = false): void {
    const r = this.rng, t = s.town, rest = !!s.own && s.post === s.own && !now; this.quit(s); if (rest) { const l = t.posts.filter(p => !p.own && !this.busy.has(p) && 'banc puits table client regarde'.includes(p.k) && Math.hypot(p.x - s.x, p.z - s.z) < 30); if (l.length && this.take(s, r.pick(l), false)) return; } if (s.own) { this.take(s, s.own, now); return; } const k = r.next();
    if (s.kid) { const [x, z] = r.pick(t.spots); s.t = r.range(0.5, 4); this.go(s, x + r.range(-2, 2), z + r.range(-2, 2)); return; }
    if (k < 0.52) { const l = t.posts.filter(p => !p.own && !this.busy.has(p) && (now || Math.hypot(p.x - s.x, p.z - s.z) < 45)); if (l.length && this.take(s, r.pick(l), now)) return; }
    if (k < 0.78) { const o = this.souls.find(q => q !== s && q.town === t && !q.duo && !q.own && !q.kid && !q.load && q.wait <= 0 && (!q.job || q.t < 4) && Math.hypot(q.x - s.x, q.z - s.z) < 22); if (o && this.meet(s, o, now)) return; }
    if (k > 0.86 && !now) { const [a, b] = [r.pick(t.spots), r.pick(t.spots)]; if (a !== b && this.go(s, a[0], a[1])) { s.drop = { x: b[0], z: b[1] }; s.t = 1; return; } }
    const [x, z] = r.pick(t.spots); s.t = r.range(1.5, 6); if (!now) this.go(s, x + r.range(-1.5, 1.5), z + r.range(-1.5, 1.5));
  }
  private meet(a: Soul, b: Soul, now: boolean): boolean {
    const r = this.rng, L = PAROTTES.filter(p => this.ch >= (p.de ?? 0) && this.ch <= (p.a ?? 9)), [sx, sz] = r.pick(a.town.spots), c = this.g.grid.free(now ? sx : (a.x + b.x) / 2, now ? sz : (a.z + b.z) / 2, 0.9), w = r.range(-3, 3), u = Math.sin(w) * 0.62, v = Math.cos(w) * 0.62, p = this.g.grid.free(c.x + u, c.z + v, 0.35), q = this.g.grid.free(c.x - u, c.z - v, 0.35);
    if (Math.hypot(p.x - q.x, p.z - q.z) < 0.7) return false; this.quit(b); const D: Duo = { a, b, l: r.pick(L).l, k: -1, t: 0, wait: 0, go: false }; if (now) { a.x = p.x; a.z = p.z; b.x = q.x; b.z = q.z; a.path = []; b.path = []; a.rot = a.look = Math.atan2(q.x - p.x, q.z - p.z); b.rot = b.look = a.rot + Math.PI; } else if (!this.go(a, p.x, p.z) || !this.go(b, q.x, q.z)) { a.path = []; b.path = []; return false; }
    a.duo = b.duo = D; this.duos.push(D); return true;
  }
  private part(d: Duo): void { const i = this.duos.indexOf(d); if (i >= 0) this.duos.splice(i, 1); for (const s of [d.a, d.b]) { s.duo = null; s.t = this.rng.range(0.4, 1.6); } }
  private chat(d: Duo, dt: number, quiet: boolean): void {
    const { a, b } = d; d.wait += dt; if (!d.go) { if (d.wait > 30) { a.path = []; b.path = []; this.part(d); return; } if (a.going || b.going) { for (const [p, q] of [[a, b], [b, a]]) if (!p.going) p.look = Math.atan2(q.x - p.x, q.z - p.z); return; } d.go = true; d.t = 0.5; }
    a.look = Math.atan2(b.x - a.x, b.z - a.z); b.look = a.look + Math.PI; if (a.wait > 0 || b.wait > 0) return; if ((d.t -= dt) > 0) return; d.k++; if (d.k >= d.l.length) { if (d.k === d.l.length) { d.t = 1.8; const s = d.k % 2 ? a : b; this.act(s, ['Rire', 'Cheer'], 0.75); return; } this.part(d); return; }
    const s = d.k % 2 ? b : a, n = d.l[d.k].length; d.t = 1.5 + n * 0.048; if (!quiet && this.heard(s, 10)) this.say(s, d.l[d.k], d.t - 0.1); this.act(s, this.rng.pick(PARLE), 1);
  }
  private act(s: Soul, n: [string, string], v: number): void { if (s.seen) s.m.act(n[s.m.real ? 0 : 1], { upper: true, fade: 0.25, speed: v }); }
  private heard(s: { x: number; z: number }, d: number): boolean { return Math.hypot(s.x - this.g.hero.x, s.z - this.g.hero.z) < d; }
  say(s: Soul, t: string, max = 1.6 + t.length * 0.05): void { this.says = this.says.filter(b => b.who !== s); this.says.push({ x: s.x, y: 0, z: s.z, s: t, t: 0, max, who: s }); }

  /** Le héros engage la conversation : on s'arrête, on se tourne, on répond. */
  talk(th: Thing): void {
    const s = this.souls.find(q => q.thing === th), h = this.g.hero; if (!s) return; h.rot = Math.atan2(s.x - h.x, s.z - h.z); if (s.post?.own && s.post.sell && s.job && this.onSell) { this.onSell(s.post, s.name); return; }
    const l = BONJOUR.map((b, i) => ({ b, i })).filter(({ b, i }) => i !== s.said && this.ch >= (b.de ?? 0) && this.ch <= (b.a ?? 9) && (!b.j || b.j === s.job) && (!b.k || b.k.includes(s.sort)) && !(s.kid && !b.k)), w = l.filter(({ b }) => b.j || b.k), { b, i } = this.rng.pick(w.length && this.rng.chance(0.7) ? w : l.length ? l : [{ b: BONJOUR[0], i: 0 }]);
    s.said = i; s.wait = 2.2 + b.t.length * 0.045; s.look = Math.atan2(h.x - s.x, h.z - s.z); this.say(s, b.t, s.wait); if (s.job !== 'banc') this.act(s, this.rng.pick(PARLE), 1); this.g.sound('ui', 0.5, s.kid ? 1.5 : s.woman ? 1.2 : 0.9);
  }

  // --- Chaque image ------------------------------------------------------------------
  update(dt: number, scene: boolean): void {
    const g = this.g, h = g.hero; this.frame++; const q = this.queue.shift(); if (q) q.f();
    if (this.towns.length > 1 && this.frame % 30 === 0) for (const t of this.towns) { const d = Math.hypot(t.x - h.x, t.z - h.z) - t.r, on = this.live.has(t); if (!on && d < (TOUCH ? 24 : 38)) this.open(t); else if (on && d > 62) this.close(t); }
    for (let i = this.says.length - 1; i >= 0; i--) { const b = this.says[i], s = b.who as Soul; b.t += dt; b.x = s.x; b.z = s.z; b.y = (s.kid ? 1.35 : 2.05) + s.y * 0.4; if (b.t > b.max || scene) this.says.splice(i, 1); }
    for (const d of [...this.duos]) this.chat(d, dt, scene); const solid: Corps[] = [...this.souls, { x: h.x, z: h.z, r: 0.4 }]; for (const b of g.tale?.dir.folk.values() ?? []) if (b.own) solid.push({ x: b.x, z: b.z, r: 0.4 }); for (const b of this.beasts) if (b.r > 0.35) solid.push(b);
    const C = g.eng.camera.position, tx = h.x - C.x, tz = h.z - C.z, tl = tx * tx + tz * tz || 1; this.noise -= dt;
    for (const s of this.souls) {
      const dh = Math.hypot(s.x - h.x, s.z - h.z); s.seen = dh < FAR; s.hey -= dt; s.thing.x = s.x; s.thing.z = s.z; if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0 && s.job && s.post) s.look = s.post.rot; }
      if (s.wait <= 0 && !s.duo) this.live1(s, dt, dh, scene);
      const hold = s.wait > 0 ? s.path : null; if (hold) s.path = []; s.walk(g, dt, dh < 40 ? solid.filter(o => o !== s && Math.abs(o.x - s.x) < 2 && Math.abs(o.z - s.z) < 2) : []); if (hold) s.path = hold;
      if (!scene && dh < 0.72 && dh > 1e-3 && !s.job) { const k = 0.72 - dh; g.grid.move(s, s.r, ((s.x - h.x) / dh) * k, ((s.z - h.z) / dh) * k); if (s.hey < 6 && this.noise <= 0) { this.noise = 6; s.hey = 14; this.say(s, this.rng.pick(AH), 1.4); } }
      if (s.stuck > 2.4) { s.stuck = 0; const e = s.path[s.path.length - 1]; if (!e || !this.go(s, e.x, e.z)) { s.path = []; if (s.post) this.quit(s); } else s.ghost = 0.8; }
      let vis = s.seen; if (vis && scene) { const px = s.x - C.x, pz = s.z - C.z, k = (px * tx + pz * tz) / tl; if (Math.hypot(px, pz) < 2.6 || (k > 0 && k < 1 && Math.hypot(px - tx * k, pz - tz * k) < 0.95)) vis = false; } s.m.root.visible = vis; if (!vis) { s.place(); continue; }
      this.body(s, dt, dh); 
    }
    for (const a of this.beasts) this.graze(a, dt, h, solid);
  }
  /** Le travail en cours, puis la suite. */
  private live1(s: Soul, dt: number, dh: number, scene: boolean): void {
    const r = this.rng; if (s.going) { if (s.kid && dh < 3 && s.hey < 0 && !scene) { s.hey = 30; this.say(s, r.pick(HEP), 1.6); } else if (dh < 3.4 && s.hey < 0 && !scene && !s.load) { s.hey = r.range(35, 70); this.act(s, ['Salut', 'Interact'], 1); if (r.chance(0.6)) this.say(s, r.pick(HEP), 1.7); } return; }
    if (s.post && !s.job) { const p = s.post; if (Math.hypot(p.x - s.x, p.z - s.z) > 1.4) { this.quit(s); s.t = 1; return; } s.x += (p.x - s.x) * Math.min(1, dt * 6); s.z += (p.z - s.z) * Math.min(1, dt * 6); s.look = p.rot; if (Math.abs(wrap(p.rot - s.rot)) < 0.12) this.begin(s); return; }
    if (s.drop && !s.load && s.t <= 0) { const o = clone('props', r.pick(['keg', 'box_small', 'barrel_small'])); o.scale.setScalar(0.5); const w = new THREE.Group(); w.add(o); o.position.set(0, s.m.real ? 0.92 : 0.72, 0.42); s.m.root.add(w); s.load = w; const d = s.drop; s.t = 0.6; if (!this.go(s, d.x, d.z)) { this.quit(s); s.t = 2; } return; }
    s.t -= dt; if (s.load && s.t <= 0) { this.quit(s); s.t = 1.5; return; }
    if (s.job) { const P = PETITS[s.job]; if (P && (s.tic -= dt) <= 0) { s.tic = r.range(4, 9); this.act(s, P, 1); if (s.job === 'etal' && !scene && dh < 9 && dh > 2.6 && this.noise <= 0) { this.noise = 7; this.say(s, r.pick(CRIS)); } } if (s.t > 0) return; }
    if (s.t <= 0) this.think(s);
  }
  private body(s: Soul, dt: number, dh: number): void {
    const i = s.m.real ? 0 : 1; if (s.v > 0.12) { if (s.m.real || s.kid) s.m.loco(s.v, 0, 'Running_A', 'Walking_A', 0.25); else s.m.base('Walking_A', { fade: 0.25, speed: Math.min(2.1, s.v / 0.66) }); if (s.load) { if (!s.m.busy) s.m.cock(i ? 'Interact' : 'Porter', 0.3); } }
    else if (s.job) { const G = GESTES[s.job], still = s.wait > 0 && s.job !== 'banc'; s.m.base(still ? 'Idle' : i ? G.a : G.r, { fade: 0.3, speed: still ? 1 : (i ? G.va : G.vr) ?? 1 }); } else s.m.base(s.duo?.go && s.m.real ? 'Ecouter' : 'Idle', { fade: 0.3 });
    if (!s.load && s.m.busy && s.v > 0.12 && s.drop) s.m.release(); const R = s.m.root; R.position.y += (s.y - R.position.y) * Math.min(1, dt * 7); s.place(); s.lag += dt; if (dh > MID && (this.frame + this.souls.indexOf(s)) % 2) return; s.m.update(s.lag); s.lag = 0; if (s.job === 'balai' || s.job === 'peche') this.aim(s);
  }
  private graze(a: Animal, dt: number, h: { x: number; z: number }, solid: Corps[]): void {
    const r = this.rng, dh = Math.hypot(a.x - h.x, a.z - h.z), small = RACES[a.race].h! < 0.8; a.seen = dh < FAR; a.m.root.visible = a.seen; if (!a.seen) return; a.t -= dt; a.run -= dt;
    if (small && a.race !== 'chien' && dh < 1.5 && a.run <= 0) { a.run = 1.6; const k = Math.atan2(a.x - h.x, a.z - h.z) + r.range(-0.6, 0.6), p = this.g.grid.free(a.x + Math.sin(k) * 3.2, a.z + Math.cos(k) * 3.2, 0.35); a.path = [p]; a.stuck = 0; if (a.race === 'poule') this.g.sound('step', 0.5, 2, a.x, a.z); }
    else if (a.race === 'chien' && dh < 7 && dh > 2.2 && a.t < 0) { a.path = [this.g.grid.free(h.x + r.range(-1.2, 1.2), h.z + r.range(-1.2, 1.2), 0.4)]; a.t = r.range(2, 7); }
    else if (!a.going && a.t <= 0) { const k = r.range(0, 6.28), q = Math.sqrt(r.next()) * a.home.r, p = this.g.grid.free(a.home.x + Math.sin(k) * q, a.home.z + Math.cos(k) * q, 0.4); a.path = this.g.grid.route(a.x, a.z, p.x, p.z) ?? []; a.t = r.range(3, 11); }
    if (a.stuck > 1) { a.path = []; a.stuck = 0; } a.pace = RACES[a.race].v * (a.run > 0 ? 2.6 : 1) * (a.race === 'chien' && dh > 4 ? 1.4 : 1); a.walk(this.g, dt, solid.filter(o => o !== a && Math.abs(o.x - a.x) < 2 && Math.abs(o.z - a.z) < 2)); if (dh < a.r + 0.38 && dh > 1e-3 && !small) this.g.grid.move(a, a.r, ((a.x - h.x) / dh) * (a.r + 0.38 - dh), ((a.z - h.z) / dh) * (a.r + 0.38 - dh));
    if (a.v > 0.08) (a.m as Actor & { loco(v: number, r: number, a: string, b: string): void }).loco?.(a.v, 0, 'Running_A', 'Walking_A'); else a.m.base('Idle', { fade: 0.25 }); a.place(); a.lag += dt; if (dh > MID && this.frame % 2) return; a.m.update(a.lag); a.lag = 0;
  }
  dispose(): void { this.queue = []; for (const s of [...this.souls]) this.gone(s); for (const a of this.beasts) { a.m.dispose(); a.m.root.removeFromParent(); } this.beasts = []; this.says = []; for (const m of Object.values(this.mats)) m.dispose(); for (const l of Object.values(this.tools)) for (const [q] of l) q.dispose(); }
}
