/** Le pays ouvert en marche : qui rôde dans chaque région, ce qui se cueille, les marchands des bourgs et les entrées des lieux. */
import { Monde } from './monde.ts';
import * as THREE from 'three';
import { FOES } from '../data/foes.ts';
import { rollWeapon, weaponDmg } from '../data/items.ts';
import { Rng } from '../core/rng.ts';
import type { Foe } from '../game/foe.ts';
import type { Game } from '../game/game.ts';
import { cellOf, mid } from '../game/phys.ts';
import { SAC, TOOLS } from '../game/pouch.ts';
import type { Thing } from '../game/things.ts';
import { TOUCH } from '../ui/touch.ts';
import type { Play } from './director.ts';
import type { Pick } from './talk.ts';
import { opened, spare } from './folk.ts';
import { PORTES, regionAt, type Nid, type Pays as Carte, type Porte, type Region } from './land.ts';
import { BAG, saveStory } from './save.ts';
import type { Post, Town } from './sites.ts';
import type { Tale } from './tale.ts';
import { ZONES, type ZoneId } from './zones.ts';

interface Camp { n: Nid; foes: Foe[]; wait: number; left: string[] | null }
interface Brin { x: number; z: number; k: string; m: THREE.Mesh; t: number }
const VENTS = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'];
const NEAR = 40, FAR = 62, MAX = TOUCH ? 8 : 12, REPOS = 240;
/** Du héros vers un point : une direction que l'on lit sur la carte (le nord est en haut). */
export const vent = (dx: number, dz: number): string => VENTS[Math.round((Math.atan2(dx, -dz) / (Math.PI * 2) + 1) * 8) % 8];

export class Pays {
  monde: Monde;
  private T: Tale; private g: Game; private map: Carte; private camps: Camp[]; private brins: Brin[] = []; private mats: Record<string, THREE.Material> = {}; private geo = new THREE.OctahedronGeometry(0.2);
  private rng: Rng; private tick = 0; private spin = 0; private shown = ''; reg: Region | null = null; town: Town | null = null; stock = new Map<string, ReturnType<typeof rollWeapon>>();
  constructor(T: Tale) {
    this.T = T; const g = this.g = T.g, f = T.story.flags; this.map = g.d as Carte; this.rng = new Rng((g.run.seed ^ 0x71c3) + T.story.trips * 57);
    if (f.px !== undefined && g.grid.tile(f.px, f.pz) === 1) { const p = g.grid.free(f.px, f.pz, 0.5); g.hero.place(p.x, p.z, g.yaw); }
    this.camps = this.map.nids.map(n => ({ n, foes: [], wait: 0, left: null }));
    for (const c of this.map.cueille) { const m = new THREE.Mesh(this.geo, this.mats[c.k] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(BAG[c.k].col).multiplyScalar(1.7), fog: false })); m.position.set(c.x, 0.5, c.z); m.visible = false; g.eng.scene.add(m); this.brins.push({ x: c.x, z: c.z, k: c.k, m, t: this.rng.range(0, 6) }); }
    for (const p of PORTES) g.things.add('lieu', mid(p.x), mid(p.y), new THREE.Group(), 0, p.id, 0, `Entrer : ${ZONES[p.id].name}`);
    this.region(true); this.monde = new Monde(T, this.map);
  }
  /** Une direction dite avec des mots. */
  cap(x: number, z: number): string { const h = this.g.hero, d = Math.hypot(x - h.x, z - h.z); return `${vent(x - h.x, z - h.z)}, ${d < 60 ? 'tout près' : d < 130 ? 'à quelques minutes' : 'loin'}`; }
  /** Une porte s'ouvre quand l'histoire y est passée, quand elle y mène, ou quand un contrat y attend. */
  open(z: ZoneId): boolean { const s = this.T.story; return this.T.step.zone === z || s.contract?.zone === z || (z === 'arene' ? s.step > 12 : opened(s).includes(z)); }
  /** Se souvenir de l'endroit, pour y revenir en ressortant d'un lieu ou après une chute. */
  mark(x = this.g.hero.x, z = this.g.hero.z): void { const f = this.T.story.flags; f.pays = 1; f.px = Math.round(x * 10) / 10; f.pz = Math.round(z * 10) / 10; }
  enter(t: Thing): void {
    const g = this.g, z = t.data as ZoneId, p = PORTES.find(q => q.id === z) as Porte; if (!this.open(z)) { g.sound('no'); g.ui.banner('Fermé pour l’instant'); g.hint('ferme', 'Ce lieu s’ouvrira quand l’histoire y mènera. D’ici là, le pays est à toi.'); return; }
    this.mark(mid(p.x), mid(p.y)); g.sound('portal'); g.fx.pillar(t.x, t.z, 1.2, 5, 0x90a8ff, 1.1); this.T.go(z);
  }
  goal(): string {
    const T = this.T, s = T.story, h = this.g.hero, to = (z: ZoneId): string => { const p = PORTES.find(q => q.id === z); return p ? vent(mid(p.x) - h.x, mid(p.y) - h.z) : ''; }, c = s.contract, z = T.step.zone;
    if (to(z)) return `Rejoins ${ZONES[z].name}, ${to(z)}`; if (c && to(c.zone)) return `${c.title} : ${ZONES[c.zone].name}, ${to(c.zone)}`; if (z === 'lumignon') return 'On t’attend à Lumignon, par la porte du nord'; return 'Le pays est à toi. Lumignon est derrière la porte du nord';
  }
  /** Changer de région change la force des ennemis, le butin et l'annonce. */
  private region(quiet = false): void {
    const g = this.g, R = g.run, h = g.hero, r = regionAt(cellOf(h.x), cellOf(h.z)); if (r === this.reg) return; this.reg = r; this.force(r); R.level = Math.min(4, Math.floor(r.lvl / 3.5));
    if (!quiet && !this.town) g.ui.banner(r.lvl > R.lvl + 2 ? `${r.name}<small> : dangereux, niveau ${r.lvl}</small>` : r.name);
  }
  private force(r: Region): void { const R = this.g.run; R.pow = r.power * (this.monde?.rude ?? 1); R.edge = Math.min(6, Math.max(0, R.lvl - r.lvl - 1)); }
  private inTown(x: number, z: number, m = 0): Town | null { return this.map.towns!.find(t => Math.hypot(t.x - x, t.z - z) < t.r + m) ?? null; }

  update(dt: number): void {
    const g = this.g, h = g.hero; this.spin += dt;
    for (let i = this.brins.length - 1; i >= 0; i--) { const b = this.brins[i], d = Math.hypot(b.x - h.x, b.z - h.z); if (!(b.m.visible = d < 34)) continue; b.m.rotation.y = this.spin * 2 + b.t; b.m.position.y = 0.5 + Math.sin(this.spin * 2.4 + b.t) * 0.1; if (d > 1.15) continue; b.m.removeFromParent(); this.brins.splice(i, 1); this.T.bagged(b.k, b.x, b.z, this.rng.int(1, 2)); g.fx.burst(b.x, 0.6, b.z, { n: TOUCH ? 8 : 16, color: new THREE.Color(BAG[b.k].col).getHex(), speed: 2.4, up: 2.5, life: 0.6, size: 0.12 }); }
    this.monde.update(dt); if ((this.tick -= dt) > 0) return; this.tick = 0.4; this.region();
    const t = this.inTown(h.x, h.z); if (t !== this.town) { this.town = t; if (t) { g.ui.banner(t.name, true); this.T.story.flags['ville_' + t.id] = 1; this.monde.garde(); this.mark(); saveStory(g.run); } }
    const txt = this.goal(); if (txt !== this.shown) { this.shown = txt; this.T.goal(); }
    this.herd();
  }
  /** Les camps vivent autour du héros : ils se remplissent à son approche, s'oublient quand il s'éloigne, et se repeuplent après un moment. */
  private herd(): void {
    const g = this.g, h = g.hero; let n = 0; for (const c of this.camps) { c.foes = c.foes.filter(f => !f.gone); n += c.foes.length; }
    for (const c of this.camps) {
      const d = Math.hypot(c.n.x - h.x, c.n.z - h.z); if (c.wait > 0) { c.wait -= 0.4; continue; }
      if (c.left && !c.foes.length) { if (c.left.length) this.monde.camp(this.camps.indexOf(c), c.n.x, c.n.z); c.left = null; c.wait = REPOS; continue; }
      if (c.left && d > FAR && c.foes.every(f => Math.hypot(f.x - h.x, f.z - h.z) > 34)) { for (const f of c.foes) this.drop(f); n -= c.foes.length; c.foes = []; c.left = null; continue; }
      if (!c.left && d < NEAR && d > 15 && n < MAX) { this.fill(c, Math.min(c.n.n, MAX - n)); n += c.foes.length; }
    }
    for (const f of [...g.foes]) if (!f.gone && !f.summoned && this.inTown(f.x, f.z, 2)) { f.calm(); if (f.quiet > 0 && Math.hypot(f.x - h.x, f.z - h.z) > 24) this.drop(f); }
  }
  private fill(c: Camp, n: number): void {
    const g = this.g, r = c.n.reg, keep = this.reg!; this.force(r); c.left = []; let far = 0;
    for (let i = 0; i < n; i++) { let id = this.rng.pick(r.foes); if (FOES[id].ranged && ++far > 2) id = r.foes.find(q => !FOES[q].ranged)!; const a = (i / n) * Math.PI * 2 + this.rng.range(0, 1), d = n > 1 ? this.rng.range(1.4, 3.4) : 0; const f = g.spawn(id, c.n.x + Math.sin(a) * d, c.n.z + Math.cos(a) * d, {}); c.foes.push(f); c.left.push(id); }
    this.force(keep);
  }
  private drop(f: Foe): void { const i = this.g.foes.indexOf(f); if (i >= 0) this.g.foes.splice(i, 1); f.gone = true; f.dispose(); }

  // --- Marchands des bourgs --------------------------------------------------------
  /** Chaque étal vend selon son métier. Les prix montent un peu avec l'histoire, jamais au-delà de ce qu'une sortie rapporte. */
  *trade(p: Post, name: string): Play {
    const T = this.T, g = this.g, s = T.story, R = g.run, d = T.dir, k = p.sell!, up = s.ch * 5; const [hello, col, pitch] = MOTS[k] ?? MOTS.mat; const h = g.hero; d.cam((p.x + h.x) / 2, (p.z + h.z) / 2, 5.4, { p: 0.22, y: p.rot + 0.5, h: 1.25, cut: true });
    const say = (t: string) => d.speak(name, t, col, pitch); yield say(this.rng.pick(hello));
    for (let turn = 0; turn < 12; turn++) {
      const l: (Pick & { run: () => string })[] = [], no = 'Reviens quand ta bourse sera plus lourde.';
      if (k === 'soin') for (const [i, nom] of [[0, 'vie'], [1, 'mana']] as const) { const c = 18 + up; l.push({ t: `Potion de ${nom} (${c} or)`, d: `Tu en as ${R.pots[i]} sur 5.`, run: () => { if (R.pots[i] >= 5) return 'Ta ceinture est pleine.'; if (!T.buy(c)) return no; R.pots[i]++; return 'À boire d’un trait.'; } }); }
      if (k === 'pain' || k === 'poisson') { const c = 6 + s.ch * 2; l.push({ t: `${k === 'pain' ? 'Un pain chaud' : 'Une assiette de poisson'} (${c} or)`, d: k === 'pain' ? 'Rend toute ta vie.' : 'Rend toute ta mana et la moitié de ta vie.', run: () => { const M = g.sheet; if (R.hp >= M.maxHp && R.mp >= M.maxMp) return 'Tu n’as même pas faim.'; if (!T.buy(c)) return no; if (k === 'pain') R.hp = M.maxHp; else { R.mp = M.maxMp; R.hp = Math.min(M.maxHp, R.hp + M.maxHp / 2); } return 'Mange tant que c’est chaud.'; } }); }
      if (k === 'auberge') { const c = 14 + up; l.push({ t: `Une chambre pour la nuit (${c} or)`, d: 'Vie et mana pleines. Tu reviendras ici si tu tombes.', run: () => { if (!T.buy(c)) return no; this.rest(); return 'Bien dormi ? Le pain est sur la table.'; } }); }
      if (k === 'outils') for (let i = 0; i < 3; i++) { const o = TOOLS[(s.trips + i * 2 + Math.round(p.x)) % TOOLS.length], c = 24 + up; if (l.some(q => q.t.startsWith(o.name))) continue; l.push({ t: `${o.name} (${c} or)`, d: o.text, run: () => { if ((R.sac?.length ?? 0) >= SAC) return 'Ta besace est pleine.'; if (!T.buy(c)) return no; g.pouch.give(o.id); return 'À manier avec soin.'; } }); }
      if (k === 'armes') { const key = Math.round(p.x) + ',' + Math.round(p.z); if (!this.stock.has(key)) this.stock.set(key, rollWeapon(this.rng, R.hero, Math.max(1, Math.round(1 + this.reg!.lvl / 3.5)), this.rng.chance(0.3) ? 3 : 2)); const a = this.stock.get(key); if (a) { const c = Math.round(70 + weaponDmg(a) * 5 + up * 3), now = weaponDmg(R.weapons[R.cur] ?? R.weapons[0]!); l.push({ t: `${a.name} (${c} or)`, d: `${Math.round(weaponDmg(a))} dégâts. La tienne en fait ${Math.round(now)}.`, run: () => { if (!T.buy(c)) return no; this.stock.set(key, null as never); g.things.give(a); return 'Prends-en soin, elle te le rendra.'; } }); } }
      if (k === 'armes' || k === 'mat') {
        const loc = this.reg!.bag, S = spare(s), price = (q: string) => 6 + s.ch * 2 + (q === loc ? 0 : 4), sum = Object.keys(S).reduce((n, q) => n + S[q] * price(q), 0), nb = Object.values(S).reduce((n, v) => n + v, 0);
        if (nb) l.push({ t: `Vendre ${nb} matière${nb > 1 ? 's' : ''} en trop (+${sum} or)`, d: 'Ce qui vient de loin se paie mieux. Le nécessaire des chantiers reste dans ton sac.', run: () => { for (const q in S) s.bag[q] -= S[q]; R.gold += sum; g.sound('coin'); return 'Marché conclu.'; } });
        if (k === 'mat') { const c = 16 + s.ch * 4; l.push({ t: `${BAG[loc].name} × 2 (${c} or)`, d: `La matière du coin. Tu en as ${s.bag[loc] ?? 0}.`, run: () => { if (!T.buy(c)) return no; s.bag[loc] = (s.bag[loc] ?? 0) + 2; return 'Du pays, garanti.'; } }); }
      }
      yield d.choose([...l.map(o => ({ t: o.t, d: o.d })), { t: 'Au revoir' }], false, `${R.gold} or`); if (d.skipping || d.picked >= l.length) break; const r = l[d.picked].run(); g.refresh(); yield say(r);
    }
    saveStory(R);
  }
  /** Une nuit à l'auberge. */
  private rest(): void { const g = this.g, R = g.run; R.hp = g.sheet.maxHp; R.mp = g.sheet.maxMp; if (this.monde.ciel.noir > 0.4) { this.monde.ciel.jusqua(7); this.T.story.flags.jours = (this.T.story.flags.jours ?? 0) + 1; } this.monde.garde(); this.mark(); saveStory(R); g.sound('heal'); for (const c of this.camps) c.wait = 0; }
  sell(p: Post, name: string): void { this.T.run(this.trade(p, name)); }
  dispose(): void { this.monde.dispose(); for (const b of this.brins) b.m.removeFromParent(); this.geo.dispose(); for (const m of Object.values(this.mats)) m.dispose(); this.camps = []; }
}
const MOTS: Record<string, [string[], string, number]> = {
  soin: [['Une toux, une plaie, un regret ? J’ai de quoi pour deux sur trois.', 'Rouge pour la vie, bleu pour le reste.'], '#c8f0b0', 1.15],
  mat: [['J’achète ce que les autres enjambent.', 'Montre ton sac, je te dirai ce qu’il vaut.'], '#ffe0a0', 0.95],
  armes: [['Tout est affûté. Regarde avec les yeux.', 'Une bonne lame évite une longue conversation.'], '#ffc09a', 0.82],
  outils: [['Petits objets, grands effets.', 'Ça tient dans la poche, et ça sort des ennuis.'], '#a8e0ff', 1.05],
  pain: [['Il sort du four, profites-en.', 'Croûte dehors, soleil dedans.'], '#ffe8c0', 1.1],
  poisson: [['Pêché ce matin, promis.', 'Du lac à l’assiette, sans détour.'], '#b0e4f0', 0.9],
  auberge: [['Un lit, une soupe, et pas de questions.', 'La route est longue. La nuit, encore plus.'], '#ffd0a8', 0.98],
};
