import * as THREE from 'three';
import { T, type Dungeon, type Room } from '../core/dungeon.ts';
import { SKILLS } from '../data/items.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import { label } from '../ui/touch.ts';
import { mid } from './phys.ts';

const S = 7, PITCH = 9;
/** Salles en escalier : on avance toujours vers le haut de l'écran. */
const PLAN: [number, number][] = [[3, 3], [3, 2], [2, 2], [2, 1], [1, 1], [1, 0], [0, 0]];

/** Étage d'apprentissage dessiné à la main, au même format que les étages générés. */
export function tutoDungeon(): Dungeon {
  const w = 4 * PITCH + 1, h = w, tiles = new Uint8Array(w * h), roomAt = new Int16Array(w * h).fill(-1), rooms: Room[] = [], things: Dungeon['things'] = [], torches: Dungeon['torches'] = [];
  PLAN.forEach(([cx, cy], id) => {
    const x = cx * PITCH + 1, y = cy * PITCH + 1; rooms.push({ id, x, y, w: S, h: S, kind: id === 0 ? 'spawn' : id === 6 ? 'exit' : 'combat', doors: [], depth: id });
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { tiles[(y + j) * w + x + i] = T.FLOOR; roomAt[(y + j) * w + x + i] = id; }
    torches.push({ x: x + 1, y: y - 1, dx: 0, dy: 1 }, { x: x + 5, y: y - 1, dx: 0, dy: 1 }, { x: x - 1, y: y + 1, dx: 1, dy: 0 }, { x: x - 1, y: y + 5, dx: 1, dy: 0 });
  });
  for (let i = 0; i < 6; i++) { // Passages de deux cases de large, deux de long
    const a = rooms[i], b = rooms[i + 1], side = b.x !== a.x;
    for (let k = 0; k < 2; k++) for (let l = 0; l < 2; l++) { const c = side ? (a.y + 3 + k) * w + a.x - 1 - l : (a.y - 1 - l) * w + a.x + 3 + k; tiles[c] = i === 4 && l === 0 ? T.CRACKED : T.FLOOR; if (l === 0) a.doors.push(c); }
  }
  const put = (r: number, kind: string, x: number, y: number, data?: string) => things.push({ kind, x: rooms[r].x + x, y: rooms[r].y + y, rot: 0.7, room: r, data });
  for (const [x, y] of [[0, 0], [6, 6]]) { put(0, 'crate', x, y); put(3, 'barrel', x, y); put(5, 'vase', x, y); }
  put(1, 'barrel', 0, 6); put(1, 'crate', 6, 6); put(1, 'vase', 6, 5); put(4, 'crate', 6, 0); put(6, 'vase', 0, 6); put(6, 'vase', 6, 0);
  for (let y = 0; y < S; y++) for (const x of [2, 3]) put(2, 'spikes', x, y, '0');
  for (const [r, x, y] of [[3, 1, 1], [3, 5, 1], [5, 1, 1], [5, 5, 5]]) tiles[(rooms[r].y + y) * w + rooms[r].x + x] = T.PILLAR;
  const s = rooms[0], e = rooms[6];
  return { w, h, tiles, roomAt, rooms, spawn: { x: s.x + 3, y: s.y + 5 }, exit: { x: e.x + 1, y: e.y + 1 }, guardian: { x: e.x + 1, y: e.y + 1 }, things, torches };
}

interface Step { title: string; text: () => string; enter?: () => void; tick?: (dt: number) => void; count?: () => string; done: () => boolean; at?: () => { x: number; z: number } | null; ok: string; }

/** Suit l'apprentissage : une salle, un geste, et la grille s'ouvre quand le geste est réussi. */
export class Tuto {
  g: Game; i = -1; t = 0; wait = true; after: 'run' | 'title'; private gates: THREE.Mesh[][] = []; private mark: THREE.Group; private base = { parries: 0, kills: 0 }; private n = 0; private was = false; private foes: Foe[] = []; private used = new Set<string>(); private pots = 0; private steps: Step[]; private weak = false;
  constructor(g: Game, after: 'run' | 'title') {
    this.g = g; this.after = after; const R = () => g.run.stats, pad = () => g.input.usingPad, k = (a: string, b: string) => `<kbd>${g.input.tactile ? label(b) : pad() ? b : a}</kbd>`, h = () => g.hero, sk = SKILLS[g.run.hero];
    const at = (r: number, x: number, y: number) => ({ x: mid(g.d.rooms[r].x + x), z: mid(g.d.rooms[r].y + y) }), spawn = (id: string, r: number, x: number, y: number, sleep = false) => { const p = at(r, x, y), f = g.spawn(id, p.x, p.z, { room: r, sleep, alert: !sleep, summoned: true }); if (!sleep) { g.fx.pillar(f.x, f.z, 0.8, 4, 0xff6040, 0.7); g.sound('summon', 0.5, 1.2, f.x, f.z); } this.foes.push(f); return f; };
    const alive = () => this.foes.filter(f => !f.gone), spots = [at(0, 1, 2), at(0, 5, 2)];
    this.steps = [
      { title: 'Se déplacer', text: () => g.input.tactile ? `Pose le pouce gauche sur l’écran et glisse pour marcher. Rejoins les deux cercles de lumière.` : pad() ? `${k('', 'Stick gauche')} pour marcher, ${k('', 'Stick droit')} pour viser. Rejoins les deux cercles de lumière.` : `<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour marcher, la souris pour regarder. Rejoins les deux cercles de lumière.`, tick: () => { const p = spots[this.n]; if (p && Math.hypot(h().x - p.x, h().z - p.z) < 1.1) { this.n++; g.sound('coin', 1, 0.9); g.fx.pillar(p.x, p.z, 0.9, 4, 0xffd27a, 0.6); } }, count: () => `${this.n} / 2`, at: () => spots[this.n] ?? null, done: () => this.n >= 2, ok: 'La grille s’ouvre' },
      { title: 'Frapper', text: () => `${g.input.tactile ? 'Approche du squelette endormi (la visée est automatique)' : 'Vise le squelette endormi, approche'} et frappe : ${k('Clic gauche', 'X')}. Enchaîne trois coups, le troisième est le plus fort.`, enter: () => { spawn('minion', 1, 3, 2, true); }, at: () => alive()[0] ?? null, done: () => !alive().length, ok: 'Bien frappé' },
      { title: 'Esquiver', text: () => `${k('Espace', 'A')} pour rouler dans le sens de la marche. Rien ne te touche pendant l’esquive : traverse les piques.`, tick: () => { const d = h().st === 'dodge'; if (d && !this.was) this.n++; this.was = d; }, count: () => `Esquives ${Math.min(2, this.n)} / 2`, at: () => at(2, 0, 3), done: () => this.n >= 2 && h().x < mid(g.d.rooms[2].x + 1) + 0.6, ok: 'Au dernier moment, l’esquive ralentit le temps' },
      { title: 'Parer et contre-attaquer', text: () => this.parried() >= this.need() ? 'Il est sonné : frappe maintenant, le coup est critique !' : `Attends qu’il lève son arme, puis ${k('Clic droit', 'LB')} juste avant l’impact. Trop tôt ne marche pas.`, enter: () => { const f = spawn('minion', 3, 3, 1); f.max = f.hp = 900; this.weak = false; }, tick: () => { const f = alive()[0]; if (!f) return; if (this.parried() >= this.need()) { if (!this.weak) { this.weak = true; f.max = f.hp = 20; f.stun(3); } } else if (f.hp < 500) f.hp = f.max; }, count: () => `Parades ${Math.min(this.need(), this.parried())} / ${this.need()}`, at: () => null, done: () => !alive().length, ok: 'Une parade bien placée retourne le combat' },
      { title: 'Poser une bombe', text: () => `Ce mur est fissuré. Approche, pose une bombe avec ${k('B', 'B')}, puis recule : elle souffle en croix et te blesse aussi. Un coup la fait glisser.`, tick: () => { g.run.bombs = Math.max(1, g.run.bombs); }, at: () => { const c = g.d.rooms[4].doors[0]; return { x: mid(c % g.d.w) + 1, z: mid(Math.floor(c / g.d.w)) + 1.6 }; }, done: () => g.d.rooms[4].doors.some(c => g.d.tiles[c] !== T.CRACKED), ok: 'Certains murs fissurés cachent des trésors' },
      { title: 'Lancer tes compétences', text: () => `${g.input.tactile ? sk[0].icon : k('A', 'RB')} ${sk[0].name} et ${g.input.tactile ? sk[1].icon : k('E', 'LT')} ${sk[1].name} coûtent du mana (barre bleue). Utilise les deux contre ce groupe.`, enter: () => { this.pack(spawn); }, tick: dt => { for (const s of sk.slice(0, 2)) if ((h().cds[s.id] ?? 0) > 0) this.used.add(s.id); g.run.mp = Math.min(g.sheet.maxMp, g.run.mp + dt * 14); if (!alive().length && this.used.size < 2) this.pack(spawn); }, count: () => `${this.used.size} / 2`, at: () => null, done: () => this.used.size >= 2 && !alive().length, ok: 'Le mana revient en frappant et avec le temps' },
      { title: 'Se soigner et fouiller', text: () => this.pots <= g.run.pots[0] && this.n === 0 ? `Tu es blessé. ${k('1', 'Croix haut')} pour boire une potion de vie, ${k('2', 'Croix bas')} pour le mana.` : `Ouvre le coffre avec ${k('F', 'Y')}. Armes, reliques et or viennent surtout de là.`, enter: () => { g.run.pots[0] = Math.max(2, g.run.pots[0]); this.pots = g.run.pots[0]; g.run.hp = Math.min(g.run.hp, g.sheet.maxHp * 0.4); const p = at(6, 4, 3); g.things.make('chest', p.x, p.z, g.yaw, 6, 'rare'); }, tick: () => { if (g.run.pots[0] < this.pots) this.n = 1; }, at: () => this.n ? at(6, 4, 3) : null, done: () => this.n > 0 && !g.things.list.some(o => o.kind === 'chest' && !o.used), ok: 'Tu es prêt' },
    ];
    this.base = { parries: R().parries, kills: R().kills };
    this.mark = new THREE.Group(); const gold = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 40), gold), cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), gold); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; cone.rotation.x = Math.PI; cone.position.y = 2.5; cone.name = 'c'; this.mark.add(ring, cone); g.eng.scene.add(this.mark);
    for (let r = 0; r < 6; r++) this.gates.push(r === 4 ? [] : g.d.rooms[r].doors.map(c => { g.grid.gates.add(c); return g.gateAt(c, g.d.rooms[r], 0xffc060); }));
  }
  private pack(spawn: (id: string, r: number, x: number, y: number) => Foe): void { spawn('minion', 5, 2, 2); spawn('minion', 5, 3, 1); spawn('minion', 5, 4, 2); }
  private parried(): number { return this.g.run.stats.parries - this.base.parries; }
  private need(): number { return this.t > 100 ? 0 : this.t > 45 ? 1 : 2; }
  private open(r: number): void { for (const m of this.gates[r]) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.gates[r] = []; for (const c of this.g.d.rooms[r].doors) this.g.grid.gates.delete(c); this.g.dirtyField(); }
  update(dt: number): void {
    const g = this.g, h = g.hero; this.t += dt; if (g.state !== 'play') return;
    if (this.wait) { // En chemin vers la salle suivante
      const r = g.d.rooms[this.i + 1], p = r && { x: (r.x + r.w / 2) * 2, z: (r.y + r.h / 2) * 2 };
      if (r && h.x > r.x * 2 + 0.4 && h.x < (r.x + r.w) * 2 - 0.4 && h.z > r.y * 2 + 0.4 && h.z < (r.y + r.h) * 2 - 0.4) { this.i++; this.wait = false; this.t = this.n = 0; this.was = false; this.foes = []; this.base = { parries: g.run.stats.parries, kills: g.run.stats.kills }; this.steps[this.i].enter?.(); g.sound('ui'); }
      else { this.point(p ?? (g.things.portal ? { x: g.things.portal.x, z: g.things.portal.z } : null)); g.ui.tuto(this.i < 0 ? null : r ? { n: this.i + 1, of: 7, title: this.steps[this.i].ok, text: 'Avance vers la salle suivante.', count: '', ok: true } : { n: 7, of: 7, title: this.steps[6].ok, text: `Un niveau gagné donne un point de talent (<kbd>${g.input.tactile ? label('Croix droite') : g.input.usingPad ? 'Croix droite' : 'T'}</kbd>). Franchis le portail avec <kbd>${g.input.tactile ? label('Y') : g.input.usingPad ? 'Y' : 'F'}</kbd> : la vraie descente commence.`, count: '', ok: true }); return; }
    }
    const s = this.steps[this.i]; s.tick?.(dt); this.point(s.at?.() ?? null); g.ui.tuto({ n: this.i + 1, of: 7, title: s.title, text: s.text(), count: s.count?.() ?? '', ok: false });
    if (s.done()) { this.wait = true; g.sound('win', 0.55); if (this.i < 6) { this.open(this.i); g.run.hp = Math.min(g.sheet.maxHp, g.run.hp + g.sheet.maxHp * 0.5); } else { g.key = true; g.sound('portal'); } }
  }
  private point(p: { x: number; z: number } | null): void { this.mark.visible = !!p; if (!p) return; this.mark.position.set(p.x, 0, p.z); const c = this.mark.children[1]; c.position.y = 2.5 + Math.sin(this.g.time * 4) * 0.18; c.rotation.y = this.g.time * 1.6; }
  dispose(): void { this.mark.removeFromParent(); for (let r = 0; r < 6; r++) this.open(r); this.g.ui.tuto(null); }
}
