/** Ce qui fait vivre le pays entre deux quêtes : cheval, bêtes, pêche, feux de camp, tours, trésors, marchand de passage, géants et carnet de voyage.
 *  Tout l'état tient dans les drapeaux de l'histoire : une ancienne partie se recharge telle quelle. */
import * as THREE from 'three';
import { FOES, type FoeDef } from '../data/foes.ts';
import { TOOLS } from '../game/pouch.ts';
import type { Foe } from '../game/foe.ts';
import type { Game } from '../game/game.ts';
import type { Thing } from '../game/things.ts';
import { clone } from '../render/assets.ts';
import { bete } from '../render/ferme.ts';
import { Model, type Actor } from '../render/model.ts';
import { TOUCH } from '../ui/touch.ts';
import { Ciel, type Temps } from './ciel.ts';
import type { Play } from './director.ts';
import { AMIS, Faune } from './faune.ts';
import type { Pays as Carte } from './land.ts';
import { Monture } from './monture.ts';
import { BAG, saveStory, tieIn } from './save.ts';
import { cook } from './soupe.ts';
import type { Tale } from './tale.ts';

/** Les géants : une fiche de gardien connue, un autre corps, un autre nom. */
const geant = (de: string, id: string, name: string, title: string, o: Partial<FoeDef>): FoeDef => ({ ...FOES[de], id, name, title, boss: true, ...o });
Object.assign(FOES, {
  ogre: geant('golemroi', 'ogre', 'Grand-Faim', 'L’ogre qui a mangé le pont', { hp: 620, height: 4.2, armor: 0.1, tint: 0xc08a50, look: { char: '', scale: 1.3, head: 1 } }), griffon: geant('molosse', 'griffon', 'Bec-de-Bronze', 'Le griffon des hauts vents', { hp: 600, height: 3.6, speed: 4.2, r: 1.2, xp: 100, gold: [60, 90], poise: 200, quote: ['Le vent m’appartient. Tu marches dedans.', 'Assez joué, petite mèche.'], tint: 0xd8a850, look: { char: '', scale: 2, head: 1 } }),
  hydre: geant('souche', 'hydre', 'La Mère des Mares', 'Autant de têtes que de rancunes', { hp: 820, height: 4.6, tint: 0x4a9a7a, look: { char: '', scale: 1.5, head: 1 } }), dragonos: geant('molosse', 'dragonos', 'Vieux-Soupir', 'Un dragon mort, mal informé', { hp: 960, height: 4.8, speed: 3.4, r: 1.4, xp: 150, gold: [90, 130], poise: 280, quote: ['Je dormais. J’étais mort. C’était bien.', 'Encore… un peu… de feu.'], tint: 0xd8d0b8, look: { char: '', scale: 2.5, head: 1 } }),
});
export const GEANTS: { id: string; x: number; z: number; nuit?: boolean; sac: string }[] = [{ id: 'ogre', x: 225, z: 50, sac: 'fer' }, { id: 'griffon', x: 45, z: 226, sac: 'miel' }, { id: 'hydre', x: 236, z: 170, sac: 'gelee' }, { id: 'dragonos', x: 164, z: 208, nuit: true, sac: 'os' }];
/** Prises : nom, or, chance, condition. */
const POISSONS: { id: string; name: string; or: number; w: number; si?: (c: Ciel) => boolean; say: string }[] = [
  { id: 'gardon', name: 'Un gardon', or: 6, w: 8, say: 'Il a l’air déçu, lui aussi.' }, { id: 'carpe', name: 'Une carpe bavarde', or: 12, w: 5, say: 'Elle ouvre la bouche sans arrêt. Rien d’intéressant.' }, { id: 'botte', name: 'Une botte', or: 1, w: 2, say: 'Pointure 43. L’autre est sûrement plus loin.' },
  { id: 'brochet', name: 'Un brochet de pluie', or: 26, w: 5, si: c => c.temps === 'pluie' || c.temps === 'orage', say: 'Il ne sort que mouillé. Logique, pour un poisson.' }, { id: 'lune', name: 'Un poisson-lune', or: 38, w: 5, si: c => c.nuit, say: 'Il éclaire un peu. Il s’éteint quand on le vexe.' }, { id: 'zero', name: 'Un poisson en forme de zéro', or: 90, w: 0.7, say: 'Le Premier Comptable en aurait pleuré.' },
];
/** Paliers du carnet : victoires sur une même espèce. */
const PALIERS = [5, 20, 60], heure = (h: number): string => `${Math.floor(h)} h ${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`, dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const TEMPS: Record<Temps, string> = { clair: 'ciel dégagé', pluie: 'pluie', brume: 'brume', orage: 'orage', cendre: 'pluie de cendre' };

export class Monde {
  private T: Tale; private g: Game; private map: Carte; ciel: Ciel; ride: Monture; faune: Faune; private gardien: Foe | null = null; private tick = 0; private jour = false; private dus = new Set<string>();
  private peche: { t: number; mord: number; x: number; z: number; f: number } | null = null; private bouchon: THREE.Mesh; private ligne: THREE.Line; private rives: { x: number; z: number; ex: number; ez: number }[] = []; private rive: Thing;
  private marchand: { m: Actor; ane: Actor; k: number; s: 1 | -1; x: number; z: number; rot: number; route: [number, number][]; t: Thing; v: number; hx: number[][] } | null = null;
  constructor(T: Tale, map: Carte) {
    this.T = T; const g = this.g = T.g, F = this.F; this.map = map; this.ciel = new Ciel(g, F.h ?? 9.5); const vide = (): THREE.Group => new THREE.Group();
    map.feux.forEach((f, i) => g.things.add('monde', f.x, f.z, vide(), 0, 'feu:' + i, 0.75, f.name)); map.tours.forEach((f, i) => g.things.add('monde', f.x, f.z, vide(), 0, 'tour:' + i, 1.45, this.F['tour_' + i] ? f.name : 'Allumer la tour de guet'));
    map.tresors.forEach((f, i) => { if (F['tres_' + i]) return; const m = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 6), new THREE.MeshLambertMaterial({ color: 0x4a3424 })); m.scale.y = 0.24; m.receiveShadow = true; const r = vide(); r.add(m); g.things.add('monde', f.x, f.z, r, 0, 'tres:' + i, 0, 'Creuser'); });
    const a = F.cheval ? g.grid.free(g.hero.x + 2.4, g.hero.z + 1.5, 0.5) : g.grid.free(150, 37, 0.6); this.ride = new Monture(g, a.x, a.z, !!F.cheval); if (F.cheval) g.ride = this.ride; else this.libre = g.things.add('monde', a.x, a.z, vide(), 0, 'cheval', 0, 'Approcher le cheval');
    this.faune = new Faune(g, (F.ami ?? 0) - 1, (n, x, z) => T.bagged(T.pays?.reg?.bag ?? 'gelee', x, z, n)); this.rive = g.things.add('monde', -99, -99, vide(), 0, 'rive', 0, 'Pêcher');
    for (let y = 2; y < map.h - 2; y++) for (let x = 2; x < map.w - 2; x++) { if (map.tiles[y * map.w + x] !== 1) continue; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (map.tiles[(y + v) * map.w + x + u] === 3 && map.tiles[(y + v * 2) * map.w + x + u * 2] === 3) { this.rives.push({ x: x * 2 + 1 + u * 0.6, z: y * 2 + 1 + v * 0.6, ex: u, ez: v }); break; } }
    this.bouchon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe04030 })); this.bouchon.visible = false; this.ligne = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.6 })); this.ligne.visible = false; this.ligne.frustumCulled = false; g.eng.scene.add(this.bouchon, this.ligne);
    const route = map.pistes.reduce((p, q) => (q.length > p.length ? q : p)), k = Math.floor(route.length * (0.2 + Math.random() * 0.6)), M = new Model({ char: 'Barbarian', real: 'viking', scale: 0.98, head: 1, hue: 0xd8c8a0 }), ane = bete('ane'); g.eng.scene.add(M.root, ane.root);
    for (const [y, c] of [[0.98, 0x8a5a34], [1.12, 0xa8683a]] as const) for (const s of [-1, 1]) { const b = clone('props', 'box_small') ?? new THREE.Group(); b.scale.setScalar(0.42); b.position.set(s * 0.4, y - 0.45, y > 1 ? 0.25 : -0.25); void c; ane.root.add(b); } this.marchand = { m: M, ane, k, s: 1, x: route[k][0], z: route[k][1], rot: 0, route, t: g.things.add('monde', route[k][0], route[k][1], vide(), 0, 'marchand', 0, 'Parler au colporteur'), v: 0, hx: [] };
    const R = g.run; if (R.pet && !g.pet) g.adopt(R.pet.id); this.releve();
  }
  private libre: Thing | null = null;
  get F(): Record<string, number> { return this.T.story.flags; }
  /** Ennemis plus rudes la nuit, et plus généreux. */
  get rude(): number { return this.ciel.nuit ? 1.22 : 1; }
  get ligneHeure(): string { return `${heure(this.ciel.h)}, ${TEMPS[this.ciel.temps]}`; }
  garde(): void { this.F.h = Math.round(this.ciel.h * 100) / 100; }

  update(dt: number): void {
    const g = this.g, h = g.hero, P = this.T.pays!, av = this.ciel.h; this.ciel.update(dt, P.reg?.bag ?? 'gelee'); if (this.ciel.h < av) this.F.jours = (this.F.jours ?? 0) + 1; this.ride.update(dt); this.faune.update(dt, P.reg?.bag ?? 'gelee', !!P.town, this.ciel.nuit); this.colporte(dt); this.pecher(dt);
    if (this.libre) { this.libre.x = this.ride.x; this.libre.z = this.ride.z; }
    if ((this.tick -= dt) > 0) return; this.tick = 0.5; if (this.ciel.nuit !== this.jour) { this.jour = this.ciel.nuit; g.ui.banner(this.jour ? 'La nuit tombe' : 'Le jour se lève', true); if (this.jour) g.hint('nuit', 'La nuit, ce qui rôde frappe plus fort et porte plus d’or. Un feu de camp permet de dormir jusqu’au matin.'); }
    if (!this.peche) { let b = 2.1, r = null as null | (typeof this.rives)[0]; for (const q of this.rives) { const d = dist(q, h); if (d < b) { b = d; r = q; } } this.rive.x = r ? r.x : -99; this.rive.z = r ? r.z : -99; this.rive.label = g.ride?.on || g.heat > 0.2 ? '' : 'Pêcher'; } this.geants();
  }

  // --- Géants -----------------------------------------------------------------------
  private geants(): void {
    const g = this.g, h = g.hero, f = this.gardien; if (f) { if (f.gone) { this.gardien = null; g.ui.boss(null); if (g.boss === f) g.boss = null; } else { const d = dist(f, h), vu = d < 20 && f.st !== 'sleep' && f.st !== 'idle' && f.st !== 'patrol'; if (vu && g.boss !== f) { g.boss = f; g.ui.boss(f); g.ui.banner(f.name, true); g.sound('roar', 0.8, 0.7); g.shake(0.4); } else if (d > 34) { g.ui.boss(null); g.boss = null; const i = g.foes.indexOf(f); if (i >= 0) g.foes.splice(i, 1); f.gone = true; f.dispose(); this.gardien = null; } } return; }
    const j = this.F.jours ?? 0; for (const b of GEANTS) { if (b.nuit && !this.ciel.nuit || (this.F['g_' + b.id] ?? -9) + 2 > j && this.F['g_' + b.id] !== undefined || dist(b, h) > 27) continue; this.gardien = g.spawn(b.id, b.x, b.z, { room: 0 }); break; }
  }
  killed(f: Foe): void {
    const g = this.g, F = this.F, id = f.def.id; if (f.summoned && !f.boss) return; const n = F['b_' + id] = (F['b_' + id] ?? 0) + 1;
    if (PALIERS.includes(n) && !f.boss) { const p = PALIERS.indexOf(n); g.gain('📖', `${f.def.name}, page ${['une', 'deux', 'trois'][p]}`, 'Ton carnet se remplit. Tu connais mieux ses failles : dégâts et vie en hausse.', '#ffd99a', 'Carnet'); g.xp(40 * (p + 1) * (1 + g.run.lvl * 0.2)); tieIn(g.run); g.refresh(); }
    if (this.ciel.nuit && !f.boss) g.things.gold(f.x, f.z, 3 + g.run.lvl);
    const b = GEANTS.find(q => q.id === id); if (!b) return; const neuf = F['g_' + id] === undefined; F['g_' + id] = F.jours ?? 0; g.ui.boss(null); g.boss = null; this.gardien = null; g.combat.hush(); g.slow(2.2, 0.25); g.shake(1); g.sound('boom', 1, 0.6); g.fx.pillar(f.x, f.z, 2.5, 10, 0xffe0a0, 2); g.ui.banner(`${f.name} ${id === 'hydre' ? 'est vaincue' : 'est vaincu'}`, true);
    g.xp(160 * (1 + g.run.lvl * 0.25)); g.things.gold(f.x, f.z, 70 + g.run.lvl * 9); this.T.bagged(b.sac, f.x, f.z, 4); const x = f.x, z = f.z; g.combat.after(2.4, () => { const p = g.grid.free(x, z, 0.8); if (neuf) { const r = g.things.relic(true); if (r) g.things.giveRelic(r); g.run.pts++; g.gain('👑', 'Un géant de moins', 'Un point de compétence. Un autre viendra prendre sa place dans deux jours.', '#ffd070', 'Exploit'); } g.things.make('chest', p.x, p.z, 0, 0, neuf ? 'epic' : 'rare'); this.garde(); saveStory(g.run); });
  }
  /** Un camp nettoyé laisse son butin. */
  camp(i: number, x: number, z: number): void {
    const g = this.g, F = this.F, neuf = !F['camp_' + i], n = F.camps = (F.camps ?? 0) + (neuf ? 1 : 0); F['camp_' + i] = 1; if (dist(g.hero, { x, z }) > 26) return; const p = g.grid.free(x, z, 0.8); g.ui.banner('Camp nettoyé', true); g.sound('win', 0.5, 1.2); g.fx.ring(p.x, p.z, 3, 0xffd27a, 0.8); if (neuf) g.things.make('chest', p.x, p.z, 0, 0, n % 4 === 0 ? 'rare' : ''); else g.things.gold(p.x, p.z, 10 + g.run.lvl * 2);
    if (neuf && n % 10 === 0) { g.run.pts++; g.gain('⚔️', `${n} camps nettoyés`, 'Les routes respirent. Un point de compétence.', '#ffb070', 'Exploit'); }
  }

  // --- Ce qu'on peut faire ------------------------------------------------------------
  use(t: Thing): void {
    const [k, n] = t.data.split(':'), i = +n, g = this.g; if (g.ride?.on) g.ride.descend(); if (k === 'feu') this.T.run(this.veillee(i)); else if (k === 'tour') this.tour(i, t); else if (k === 'tres') this.creuse(i, t); else if (k === 'rive') this.lance(); else if (k === 'cheval') this.T.run(this.dresse()); else if (k === 'marchand') this.T.run(this.troc()); else if (k === 'bete') this.nourrit();
  }
  private tour(i: number, t: Thing): void {
    const g = this.g, F = this.F, p = this.map.tours[i]; if (F['tour_' + i]) { g.ui.bigMap(); return; } F['tour_' + i] = 1; t.label = p.name; g.sound('shrine'); g.sound('fire', 0.7, 0.8); g.fx.pillar(p.x, p.z, 1.6, 12, 0xffb060, 2); g.fx.ring(p.x, p.z, 6, 0xffb060, 1.2); this.releve(); const l = this.map.tours.filter((_, q) => F['tour_' + q]).length;
    g.gain('🔥', p.name, l === this.map.tours.length ? 'Toutes les tours sont allumées. Le pays n’a plus de secret.' : 'La région apparaît sur ta carte. Tu peux y revenir d’un geste, depuis la carte.', '#ffb060', 'Tour de guet'); g.xp(60 * (1 + g.run.lvl * 0.2)); if (l === this.map.tours.length) { g.run.pts++; const r = g.things.relic(true); if (r) g.things.giveRelic(r); } this.garde(); saveStory(g.run);
  }
  /** Ce que les tours allumées montrent sur la carte. */
  private releve(): void { const S = this.g.world.seen, d = this.map; d.tours.forEach((t, i) => { if (!this.F['tour_' + i]) return; const cx = Math.floor(t.x / 2), cy = Math.floor(t.z / 2); for (let y = Math.max(0, cy - 27); y < Math.min(d.h, cy + 27); y++) for (let x = Math.max(0, cx - 27); x < Math.min(d.w, cx + 27); x++) if (Math.hypot(x - cx, y - cy) < 27) S[y * d.w + x] = Math.max(S[y * d.w + x], 1); }); }
  private creuse(i: number, t: Thing): void {
    const g = this.g; this.F['tres_' + i] = 1; const x = t.x, z = t.z; g.things.remove(t); g.hero.m.act('PickUp', { time: 0.7 }); g.sound('break', 0.6, 0.6); g.fx.burst(x, 0.3, z, { n: 26, color: 0x5a4028, speed: 3.4, up: 4, life: 0.7, size: 0.2, add: false }); const n = this.map.tresors.filter((_, q) => this.F['tres_' + q]).length;
    g.combat.after(0.6, () => { if (i % 4 === 3) { g.ui.banner('Ce n’était pas un trésor', true); for (let k = 0; k < 3; k++) g.spawn('minion', x + k - 1, z + 1, { room: 0, alert: true }); } g.things.make('chest', x, z, 0, 0, i % 2 ? 'epic' : 'rare'); g.fx.pillar(x, z, 1, 6, 0xffd27a, 1); if (n === this.map.tresors.length) { g.run.pts += 2; g.gain('🗝️', 'Plus rien à déterrer', 'Dix trous, dix coffres. Deux points de compétence.', '#ffd27a', 'Exploit'); } });
  }
  private nourrit(): void {
    const g = this.g, i = this.faune.pres, a = AMIS[i]; if (!a) return; const s = this.T.story, k = (s.bag[a.don] ?? 0) > 0 ? a.don : ''; if (!k) { g.sound('no'); g.ui.banner(`${a.name} renifle ta main vide. Il lui faudrait : ${BAG[a.don].name.toLowerCase()}`, true); return; }
    s.bag[k]--; this.faune.adopte(); this.F.ami = i + 1; g.sound('shrine', 0.7, 1.5); g.fx.burst(g.hero.x, 1.4, g.hero.z, { n: 16, color: 0xff9ab0, speed: 1.6, up: 2, life: 1, size: 0.16, grav: -1 }); g.gain('🐾', `${a.name} te suit`, a.aide, a.col, 'Compagnon'); this.garde(); saveStory(g.run);
  }
  private *dresse(): Play {
    const T = this.T, g = this.g, d = T.dir, s = T.story, l = Object.keys(BAG).filter(k => ['miel', 'champi', 'gelee'].includes(k) && (s.bag[k] ?? 0) > 0); yield d.tell('Un cheval sans cavalier. La selle est usée, la confiance aussi.');
    const L = [...l.map(k => ({ t: `Lui tendre : ${BAG[k].name}`, d: 'Un peu de patience, et quelque chose de bon.' })), { t: 'Le laisser tranquille', d: '' }]; yield d.choose(L, false, 'Il te regarde.'); if (d.skipping) return; const k = l[d.picked]; if (!k) { if (!l.length) yield d.tell('Il faudrait avoir quelque chose à lui offrir. Du miel, un champignon, même de la gelée.'); return; }
    s.bag[k]--; d.sound('heal'); this.adopteCheval(); yield d.card('Il est à toi', TOUCH ? 'Touche le fer à cheval pour l’appeler, puis pour monter.' : 'Touche J (ou G + clic manette) : l’appeler, monter, descendre.', 3.4); d.uncard();
  }
  adopteCheval(): void { this.F.cheval = 1; this.ride.ami = true; this.g.ride = this.ride; if (this.libre) { this.g.things.remove(this.libre); this.libre = null; } this.garde(); saveStory(this.g.run); }
  private *veillee(i: number): Play {
    const T = this.T, g = this.g, d = T.dir, f = this.map.feux[i], nuit = this.ciel.noir > 0.4; d.cam((f.x + g.hero.x) / 2, (f.z + g.hero.z) / 2, 6, { p: 0.24, h: 0.9 }); g.hero.m.base('Sit_Floor_Idle', { fade: 0.4 });
    yield d.choose([{ t: nuit ? 'Dormir jusqu’au matin' : 'Attendre la nuit', d: 'Vie et mana au complet. La partie est sauvée.' }, { t: 'Cuisiner', d: 'Deux ingrédients, une marmite, un peu de courage.' }, { t: 'Repartir', d: this.ligneHeure }], false, f.name); if (d.skipping || d.picked === 2) return;
    if (d.picked === 1) { yield* cook(d, T, f); return; } g.eng.fade = 1; d.sound('fuse', 0.4); yield 1.1; if (nuit) this.F.jours = (this.F.jours ?? 0) + 1; this.ciel.jusqua(nuit ? 6.8 : 19.6); const R = g.run; R.hp = g.sheet.maxHp; R.mp = g.sheet.maxMp; this.garde(); saveStory(R); g.eng.fade = 0; d.sound('heal'); yield d.tell(nuit ? 'Le feu n’est plus que braise. Rien ne t’a mangé.' : 'Les ombres s’allongent. Quelque chose s’est réveillé, plus loin.');
  }

  // --- Pêche ------------------------------------------------------------------------
  private lance(): void {
    const g = this.g, h = g.hero, p = this.peche; if (p) { if (p.t <= 0 && p.mord > 0) this.ferre(); else { this.range(); g.pop(h.x, 2.3, h.z, 'Trop tôt', 'info'); } return; } const r = this.rives.reduce((a, b) => (dist(b, h) < dist(a, h) ? b : a)); h.rot = Math.atan2(r.ex, r.ez);
    this.peche = { t: 2 + Math.random() * 5, mord: 0.95, x: r.x + r.ex * 3.1, z: r.z + r.ez * 3.1, f: 0 }; g.sound('swing', 0.5, 1.4); this.bouchon.visible = this.ligne.visible = true; this.rive.label = 'Ferrer'; g.hint('peche', 'Attends que le bouchon plonge, puis tire aussitôt.');
  }
  private ferre(): void {
    const g = this.g, h = g.hero, F = this.F, l = POISSONS.filter(q => !q.si || q.si(this.ciel)); let r = Math.random() * l.reduce((n, q) => n + q.w, 0); const q = l.find(o => (r -= o.w) <= 0) ?? l[0], neuf = !F['p_' + q.id]; F['p_' + q.id] = (F['p_' + q.id] ?? 0) + 1; const p = this.peche!; g.sound('splat', 0.7, 1.3); g.fx.burst(p.x, 0.2, p.z, { n: 22, color: 0xa8d0e8, speed: 2.6, up: 4, life: 0.6, size: 0.13 }); this.range(); g.things.gold(h.x, h.z, q.or); g.run.hp = Math.min(g.sheet.maxHp, g.run.hp + g.sheet.maxHp * 0.06);
    if (neuf) { g.gain('🎣', q.name, q.say, '#9ad0ff', 'Pêche'); g.xp(20 + q.or); if (POISSONS.every(o => F['p_' + o.id])) { g.run.pts++; g.combat.after(3, () => g.gain('🎣', 'Toute la rivière', 'Six prises différentes, botte comprise. Un point de compétence.', '#9ad0ff', 'Exploit')); } } else g.pop(h.x, 2.3, h.z, q.name, 'info');
  }
  private range(): void { this.peche = null; this.bouchon.visible = this.ligne.visible = false; this.rive.label = 'Pêcher'; this.g.hero.m.release(); }
  private pecher(dt: number): void {
    const p = this.peche; if (!p) return; const g = this.g, h = g.hero; if (Math.hypot(h.ux, h.uz) > 0.8 || Math.hypot(p.x - h.x, p.z - h.z) > 5.5 || h.st !== 'free' || g.heat > 0.2) { this.range(); return; } h.m.base(TOUCH ? '2H_Ranged_Aiming' : 'Pecher', { fade: 0.2 }); p.t -= dt; const mord = p.t <= 0; if (mord) { if (!p.f) { p.f = 1; g.sound('alert', 0.6, 1.6); g.pop(p.x, 1.1, p.z, 'ÇA MORD', 'perfect'); g.fx.ring(p.x, p.z, 0.9, 0xc0e0ff, 0.5); } if ((p.mord -= dt) <= 0) { p.t = 2 + Math.random() * 5; p.mord = 0.95; p.f = 0; } }
    const y = mord ? -0.1 : 0.05 + Math.sin(g.time * 2.6) * 0.03; this.bouchon.position.set(p.x, y, p.z); const a = this.ligne.geometry.attributes.position as THREE.BufferAttribute; a.setXYZ(0, h.x + Math.sin(h.rot) * 1.5, 2.1, h.z + Math.cos(h.rot) * 1.5); a.setXYZ(1, p.x, y, p.z); a.needsUpdate = true;
  }

  // --- Le colporteur ------------------------------------------------------------------
  private colporte(dt: number): void {
    const c = this.marchand; if (!c) return; const g = this.g, d = dist(c, g.hero), n = c.route[Math.max(0, Math.min(c.route.length - 1, c.k + c.s))]; if (c.k + c.s < 1 || c.k + c.s > c.route.length - 2) c.s = -c.s as 1 | -1; const but = d < 4.5 || this.T.dir.on ? 0 : 1.25; c.v += (but - c.v) * Math.min(1, dt * 3);
    const dx = n[0] - c.x, dz = n[1] - c.z, l = Math.hypot(dx, dz); if (l < 0.35) c.k += c.s; else { c.x += dx / l * c.v * dt; c.z += dz / l * c.v * dt; const a = but ? Math.atan2(dx, dz) : Math.atan2(g.hero.x - c.x, g.hero.z - c.z), w = Math.atan2(Math.sin(a - c.rot), Math.cos(a - c.rot)); c.rot += Math.max(-3 * dt, Math.min(3 * dt, w)); } c.t.x = c.x; c.t.z = c.z;
    const H = c.hx, L = H[H.length - 1]; if (!L || Math.hypot(L[0] - c.x, L[1] - c.z) > 0.15) { H.push([c.x, c.z]); if (H.length > 15) H.shift(); } const vu = d < 38; c.m.root.visible = c.ane.root.visible = vu; if (!vu) return; const q = H[0], e = H[Math.min(3, H.length - 1)]; c.m.root.position.set(c.x, 0, c.z); c.m.root.rotation.y = c.rot; c.ane.root.position.set(q[0], 0, q[1]); if (H.length > 4) c.ane.root.rotation.y = Math.atan2(e[0] - q[0], e[1] - q[1]);
    if (c.v > 0.2) { c.m.loco?.(c.v, 0, 'Running_A', 'Walking_A'); c.ane.loco?.(c.v, 0, '', ''); } else { c.m.base('Idle', { fade: 0.3 }); c.ane.base('Idle', { fade: 0.3 }); } c.m.update(dt); c.ane.update(dt);
  }
  private *troc(): Play {
    const T = this.T, g = this.g, d = T.dir, c = this.marchand!, F = this.F, R = g.run, nom = 'Ambroise, colporteur', col = '#e0b070', j = F.jours ?? 0, say = (s: string) => d.speak(nom, s, col, 0.8); d.cam((c.x + g.hero.x) / 2, (c.z + g.hero.z) / 2, 5.6, { p: 0.22, h: 1.3 }); yield say(this.ciel.nuit ? 'Une chandelle dehors, la nuit ? Achète vite, mon âne a peur.' : ['Tout ce que j’ai est rare. Surtout l’honnêteté.', 'J’ai marché trois jours. L’âne dit quatre.', 'Je ne vends pas l’âne. On me le demande sans arrêt.'][j % 3]);
    for (let n = 0; n < 8; n++) {
      const l: { t: string; d: string; run: () => string }[] = [], caches = this.map.tresors.map((t, i) => [t, i] as const).filter(([, i]) => !F['tres_' + i] && !F['vu_' + i]); if (caches.length) l.push({ t: 'Une carte tachée, 45 or', d: 'Elle montre un endroit où la terre a été retournée.', run: () => { if (!T.buy(45)) return ''; const [q, i] = caches.reduce((a, b) => (dist(b[0], g.hero) < dist(a[0], g.hero) ? b : a)); F['vu_' + i] = 1; return `Là, ${T.pays!.cap(q.x, q.z)}. La tache, c’est de la soupe. Je crois.`; } });
      if (!F.cheval) l.push({ t: 'Une selle et son cheval, 180 or', d: 'Il attend sur la route du nord.', run: () => { if (!T.buy(180)) return ''; this.adopteCheval(); return 'Siffle, il viendra. Il est moins têtu que moi.'; } }); if (F.troc !== j + 1) l.push({ t: 'Une relique emballée, 160 or', d: 'Il ne sait pas laquelle. Une seule par jour.', run: () => { const r = g.things.relic(true); if (!r || !T.buy(160)) return ''; F.troc = j + 1; g.things.giveRelic(r); return 'Ah. Celle-là, je l’aurais gardée.'; } });
      const o = TOOLS[(j + n) % TOOLS.length]; l.push({ t: `${o.name}, 30 or`, d: o.text, run: () => (T.buy(30) ? (g.pouch.give(o.id), 'Sers-t’en loin de moi.') : '') }); l.push({ t: 'Un panier garni, 25 or', d: 'Un peu de tout ce qui se cuisine.', run: () => { if (!T.buy(25)) return ''; for (const k of Object.keys(BAG)) T.story.bag[k] = (T.story.bag[k] ?? 0) + 1; return 'Le miel est du jour. Je ne dis pas lequel.'; } });
      yield d.choose([...l, { t: 'Bonne route', d: `Ta bourse : ${Math.floor(R.gold)} or` }], false, 'Que veux-tu ?'); if (d.skipping || d.picked >= l.length) break; const s = l[d.picked].run(); yield say(s || 'Il manque de l’or, ou de la place. Souvent les deux.');
    }
    this.garde(); saveStory(R);
  }

  // --- Carte et carnet ----------------------------------------------------------------
  /** Points montrés sur la carte : x, z, couleur, taille. */
  points(): [number, number, string, number][] { const F = this.F, l: [number, number, string, number][] = []; this.map.tours.forEach((t, i) => l.push([t.x, t.z, F['tour_' + i] ? '#ffb060' : '#7a6a58', 1.2])); this.map.feux.forEach(t => l.push([t.x, t.z, '#ff7a3a', 0.8])); this.map.tresors.forEach((t, i) => { if (!F['tres_' + i] && F['vu_' + i]) l.push([t.x, t.z, '#ff4a4a', 1]); }); if (this.ride.ami) l.push([this.ride.x, this.ride.z, '#e8d0a0', 0.7]); if (this.marchand) l.push([this.marchand.x, this.marchand.z, '#b58cff', 0.9]); return l; }
  /** Où l'on peut revenir d'un geste. */
  voyages(): { x: number; z: number; name: string }[] { const F = this.F; return [...this.map.tours.filter((_, i) => F['tour_' + i]), ...this.map.towns!.filter(t => F['ville_' + t.id])]; }
  voyage(p: { x: number; z: number }): string {
    const g = this.g; if (g.heat > 0.2 || g.boss) return 'Pas en plein combat.'; g.eng.fade = 1; const o = g.grid.free(p.x, p.z + 3.5, 0.6), h = g.hero; this.range(); if (this.ride.on) this.ride.descend(); h.place(o.x, o.z, Math.PI); this.ciel.h = (this.ciel.h + 0.8) % 24; if (this.ride.ami) { const c = g.grid.free(o.x + 2.4, o.z, 0.6); this.ride.x = c.x; this.ride.z = c.z; } g.combat.after(0.5, () => { g.eng.fade = 0; }); this.garde(); saveStory(g.run); return '';
  }
  carnet(): { n: string; d: string; k: number }[] {
    const F = this.F, bon = (n: number, m: number) => `${n} sur ${m}`, l = Object.keys(FOES).filter(k => F['b_' + k]).map(k => { const n = F['b_' + k], p = PALIERS.filter(q => n >= q).length; return { n: FOES[k].name, d: FOES[k].boss ? `Vaincu ${n} fois` : p === 3 ? `${n} vaincus. Page complète.` : `${n} vaincus, prochaine page à ${PALIERS[p]}`, k: p }; }).sort((a, b) => b.k - a.k);
    const T = this.map; return [{ n: 'Tours de guet', d: bon(T.tours.filter((_, i) => F['tour_' + i]).length, T.tours.length), k: 0 }, { n: 'Camps nettoyés', d: bon(F.camps ?? 0, T.nids.length), k: 0 }, { n: 'Terre retournée', d: bon(T.tresors.filter((_, i) => F['tres_' + i]).length, T.tresors.length), k: 0 }, { n: 'Pêche', d: POISSONS.map(p => (F['p_' + p.id] ? p.name : '?')).join(', '), k: 0 }, { n: 'Géants', d: GEANTS.map(b => (F['g_' + b.id] !== undefined ? FOES[b.id].name : '?')).join(', '), k: 0 }, ...(F.ami ? [{ n: AMIS[F.ami - 1].name, d: AMIS[F.ami - 1].aide, k: 0 }] : []), ...l];
  }
  dispose(): void { this.garde(); if (this.g.boss === this.gardien) this.g.boss = null; this.ciel.dispose(); this.ride.dispose(); this.faune.dispose(); this.bouchon.removeFromParent(); this.ligne.removeFromParent(); if (this.marchand) { for (const m of [this.marchand.m, this.marchand.ane]) { m.root.removeFromParent(); m.dispose(); } this.marchand = null; } }
}
