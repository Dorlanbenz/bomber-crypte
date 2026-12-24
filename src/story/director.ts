/** Metteur en scène. Une cinématique est une fonction génératrice : chaque `yield` attend une réplique, un déplacement ou un délai. */
import type { Plate } from './vitrail.ts';
import * as THREE from 'three';
import { TOUCH } from '../ui/touch.ts';
import type { Game } from '../game/game.ts';
import { Model, type LookDef } from '../render/model.ts';
import { portrait } from '../render/portrait.ts';
import { heroLook } from '../game/hero.ts';
import { CAST } from './cast.ts';
import { civil } from './save.ts';
import { Talk, type Pick } from './talk.ts';

export type Beat = number | (() => boolean) | void;
export type Play = Generator<Beat, void, unknown>;
export interface Shot { x: number; z: number; p: number; d: number; y: number; h: number; }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Un corps à diriger. Celui du héros est branché sur le vrai héros, les autres ont le leur. */
export class Body {
  id: string; m: Model; x = 0; z = 0; y = 0; rot = 0; look = 0; goal: { x: number; z: number; v: number } | null = null; idle: string; own: boolean; private g: Game; hold = false; home = { x: 0, z: 0, rot: 0 };
  constructor(g: Game, id: string, x: number, z: number, rot: number, look?: LookDef) {
    this.g = g; this.id = id; this.own = id !== 'zero' || !!look; this.idle = CAST[id]?.idle ?? 'Idle';
    if (this.own) { this.m = new Model(look ?? CAST[id].look); g.eng.scene.add(this.m.root); this.m.base(this.idle); this.x = x; this.z = z; this.rot = this.look = rot; this.home = { x, z, rot }; this.m.root.position.set(x, 0, z); this.m.root.rotation.y = rot; }
    else { this.m = g.hero.m; this.x = g.hero.x; this.z = g.hero.z; this.rot = this.look = g.hero.rot; }
  }
  update(dt: number): void {
    let v = 0; const G = this.goal;
    if (G) { const dx = G.x - this.x, dz = G.z - this.z, l = Math.hypot(dx, dz), s = G.v * dt; if (l <= s + 0.02) { this.x = G.x; this.z = G.z; this.goal = null; } else { this.x += (dx / l) * s; this.z += (dz / l) * s; this.look = Math.atan2(dx, dz); v = G.v; } }
    this.rot += wrap(this.look - this.rot) * Math.min(1, dt * 9); if (!this.hold) { if (v > 0) this.m.loco(v, 0, 'Running_A', 'Walking_A'); else this.m.base(this.idle, { fade: 0.25 }); } // une seule base par image : l'alternance marche/attente relançait le fondu et faisait trembler
    const r = this.m.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.rot; this.m.update(dt); if (!this.own) { const h = this.g.hero; h.x = this.x; h.z = this.z; h.rot = this.rot; }
  }
  /** Pose tenue jusqu'à la prochaine consigne : assis, à terre, en train de lire… */
  pose(name: string | null): void { this.hold = !!name; if (name) this.m.base(name, { fade: 0.25 }); }
  dispose(): void { if (this.own) { this.g.eng.scene.remove(this.m.root); this.m.dispose(); } }
}

export class Director {
  g: Game; on = false; talk: Talk; folk = new Map<string, Body>(); picked = 0; bars = 1; private gen: Play | null = null; private wait: Beat = undefined; private after: (() => void) | null = null; private fast = false; private to: Shot | null = null; private now: Shot | null = null; private rate = 2; private drift = 0; private extra: string[] = []; private from = 'play'; t = 0;
  constructor(g: Game) { this.g = g; this.talk = new Talk(g, () => this.skip()); }
  /** Lance une scène. `after` est appelé une fois le héros rendu au joueur. */
  play(p: Play, after?: () => void): void {
    const g = this.g; if (this.on) { const was = this.after; this.after = () => { was?.(); this.play(p, after); }; return; }
    this.on = true; this.fast = false; this.gen = p; this.after = after ?? null; this.wait = undefined; this.t = 0; this.from = g.state === 'cine' ? 'play' : g.state; g.state = 'scene'; g.input.clear(); g.ui.hudOn(false); this.now = { ...g.camNow() }; this.to = { ...this.now }; this.talk.open(); this.folk.set('zero', new Body(g, 'zero', 0, 0, 0)); g.hero.calm(); this.next();
  }
  private next(): void {
    for (let i = 0; i < 4000; i++) { const r = this.gen!.next(); if (r.done) { this.end(); return; } this.wait = r.value; if (!this.fast) return; if (typeof this.wait === 'function') { if (this.talk.must) { this.fast = false; return; } this.settle(); } }
    console.warn('scène trop longue'); this.end();
  }
  /** Avance rapide : tout le monde arrive à sa place, rien n'est perdu. */
  private settle(): void { for (const b of this.folk.values()) if (b.goal) { b.x = b.goal.x; b.z = b.goal.z; b.goal = null; } this.talk.flush(); }
  skip(): void { if (!this.on || this.fast) return; if (this.talk.must) return; this.fast = true; this.settle(); this.next(); }
  private end(): void {
    const g = this.g; this.on = false; this.gen = null; this.talk.close(); for (const id of this.extra) this.drop(id); this.extra = []; const z = this.folk.get('zero'); this.folk.delete('zero'); if (z) { z.m.root.visible = true; const h = g.hero; h.place(z.x, z.z, z.look); }
    g.fadeIn(); if (g.state === 'scene') { g.state = this.from as typeof g.state; if ((g.state as string) === 'play') g.ui.hudOn(true); } g.input.clear(); const a = this.after; this.after = null; a?.();
  }
  update(dt: number): void {
    this.t += dt; for (const b of this.folk.values()) if (this.on || this.near(b)) b.update(dt); if (!this.on) return; this.talk.update(dt); const w = this.wait;
    if (typeof w === 'number') { if ((this.wait = w - dt) as number > 0) return; } else if (typeof w === 'function' && !w()) return; this.next();
  }
  private near(b: Body): boolean { const h = this.g.hero, l = Math.hypot(b.x - h.x, b.z - h.z), s = l < (TOUCH ? 15 : 20); b.m.root.visible = s; return s; }
  // --- Consignes ----------------------------------------------------------------
  /** Une réplique. La caméra ne bouge pas, celui qui parle se tourne vers l'autre et gesticule un peu. */
  say(id: string, text: string, o: { act?: string; to?: string; name?: string } = {}): Beat {
    const F = CAST[id], g = this.g, b = this.folk.get(id), other = this.folk.get(o.to ?? (id === 'zero' ? this.last : 'zero')); if (this.fast) return; if (id !== 'zero') this.last = id;
    if (b && other && b !== other && !b.goal && !b.hold) b.look = Math.atan2(other.x - b.x, other.z - b.z); if (b && !b.hold && !b.goal) b.m.act(o.act ?? 'Interact', { upper: true, fade: 0.2, speed: o.act ? 1 : 0.8 });
    const look = id === 'zero' ? this.me() : F.look; this.talk.line(o.name ?? F.name, F.col, look.char ? portrait(g.eng, look) : '', text, F.pitch, id === 'zero'); return () => this.talk.next;
  }
  private last = 'zero';
  me(): LookDef { const s = this.g.run.story; return s && civil(s) ? CAST.zero.look : heroLook(this.g.run.hero); }
  /** Voix off, sans visage. */
  /** Un inconnu parle : un habitant sans portrait. */
  speak(name: string, text: string, col = '#efe2c4', pitch = 1): Beat { if (this.fast) return; this.talk.line(name, col, '', text, pitch, false); return () => this.talk.next; }
  tell(text: string): Beat { if (this.fast) return; this.talk.line('', '#efe2c4', '', text, 1, false); return () => this.talk.next; }
  choose(list: Pick[], must = false, q = ''): Beat { this.picked = 0; if (this.fast && !must) return; this.talk.choose(list, must, q, i => { this.picked = i; }); return () => this.talk.next; }
  /** Plan : `cut` coupe, sinon la caméra glisse à la vitesse `rate`. `drift` : lente rotation, pour que rien ne soit figé. */
  cam(x: number, z: number, d: number, o: { p?: number; y?: number; h?: number; cut?: boolean; rate?: number; drift?: number } = {}): void { this.to = { x, z, d, p: o.p ?? 0.28, y: o.y ?? this.to?.y ?? 0.7, h: o.h ?? 1.25 }; if (o.cut !== false || this.fast) this.now = { ...this.to }; this.rate = o.rate ?? 1.6; this.drift = o.drift ?? 0.018; }
  /** Plan sur quelqu'un, de trois quarts face. */
  on1(id: string, d = 4.6, o: { side?: number; p?: number; h?: number; cut?: boolean; rate?: number; drift?: number } = {}): void { const b = this.folk.get(id); if (!b) return; const y = (b.goal ? Math.atan2(b.goal.x - b.x, b.goal.z - b.z) : b.look) + (o.side ?? 0.5); this.cam(b.x, b.z, d, { p: 0.12, h: 1.35 * (b.m.look.scale / 0.82), ...o, y }); }
  /** Plan à deux : la caméra se place de côté, entre eux. */
  two(a: string, c: string, d = 6.2, o: { flip?: boolean; p?: number; h?: number; cut?: boolean; rate?: number } = {}): void { const A = this.folk.get(a), B = this.folk.get(c); if (!A || !B) return; const r = Math.atan2(B.x - A.x, B.z - A.z) + (o.flip ? -1.25 : 1.25); this.cam((A.x + B.x) / 2, (A.z + B.z) / 2, d, { p: 0.2, h: 1.2, ...o, y: r }); A.look = Math.atan2(B.x - A.x, B.z - A.z); B.look = Math.atan2(A.x - B.x, A.z - B.z); }
  enter(id: string, x: number, z: number, rot = 0, look?: LookDef): Body { const old = this.folk.get(id); if (old) { old.x = x; old.z = z; old.rot = old.look = rot; return old; } const b = new Body(this.g, id, x, z, rot, look); this.folk.set(id, b); if (this.on) this.extra.push(id); return b; }
  /** Garde dans le décor quelqu'un qui n'était venu que pour la scène. */
  stay(id: string): void { this.extra = this.extra.filter(e => e !== id); }
  drop(id: string): void { const b = this.folk.get(id); if (b) { b.dispose(); this.folk.delete(id); } }
  who(id: string): Body { return this.folk.get(id) ?? this.enter(id, this.g.hero.x + 2, this.g.hero.z); }
  go(id: string, x: number, z: number, v = 2.4): Beat { const b = this.who(id); b.hold = false; b.goal = { x, z, v }; return () => !b.goal; }
  face(id: string, to: string | number): void { const b = this.who(id); if (typeof to === 'number') b.look = to; else { const o = this.who(to); b.look = Math.atan2(o.x - b.x, o.z - b.z); } }
  act(id: string, anim: string, speed = 1): void { if (!this.fast) this.who(id).m.act(anim, { speed, fade: 0.12 }); }
  /** Carton sur fond noir. */
  card(title: string, sub = '', dur = 2.6, art?: Plate): Beat { if (this.fast) return; this.talk.card(title, sub, art); return dur; }
  uncard(): void { this.talk.card('', ''); }
  get skipping(): boolean { return this.fast; }
  sound(id: string, vol = 0.8, rate = 1): void { if (!this.fast) this.g.sound(id, vol, rate); }
  camera(dt: number, put: (s: Shot) => void): void {
    const N = this.now!, T = this.to!, k = 1 - Math.exp(-dt * this.rate); T.y += this.drift * dt; for (const q of ['x', 'z', 'p', 'd', 'h'] as const) N[q] += (T[q] - N[q]) * k; N.y += wrap(T.y - N.y) * k; put(N); this.clear(N);
  }
  /** Personne ne passe entre la caméra et ce qu'elle filme. */
  private clear(N: Shot): void {
    const r = Math.cos(N.p) * N.d, sx = Math.sin(N.y), sz = Math.cos(N.y);
    for (const b of this.folk.values()) { const dx = b.x - N.x, dz = b.z - N.z, a = dx * sx + dz * sz, o = Math.abs(dx * sz - dz * sx); b.m.root.visible = !(a > r - 2.6 && a < r + 1.5 && o < 2.4) && !(a > 1.5 && o < 0.5 + (r - a) * 0.12); }
  }
  get shot(): Shot { return this.now!; }
  dispose(): void { this.on = false; this.gen = null; this.talk.dispose(); for (const b of this.folk.values()) b.dispose(); this.folk.clear(); }
}
export const V3 = THREE.Vector3;
