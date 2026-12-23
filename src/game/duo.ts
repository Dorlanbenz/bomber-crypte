import type { Foe } from './foe.ts';
import type { Game } from './game.ts';
import type { Run } from './run.ts';

/** Deux reliques précises réunies débloquent une alliance : un effet qu'aucune des deux n'a seule. */
export interface Duo { id: string; a: string; b: string; icon: string; name: string; text: string; color: number; }
export const DUOS: Duo[] = [
  { id: 'vapeur', a: 'braise', b: 'flocon', icon: '♨️', name: 'Choc thermique', text: 'Feu et gel sur le même ennemi : il explose en vapeur.', color: 0xffc8a0 },
  { id: 'supra', a: 'cable', b: 'flocon', icon: '🧊', name: 'Supraconducteur', text: 'Tes éclairs rebondissent deux fois plus et gèlent leur cible.', color: 0x90d0ff },
  { id: 'terre', a: 'sacoche', b: 'braise', icon: '🌋', name: 'Terre brûlée', text: 'Tes bombes laissent des flammes au sol pendant 3 secondes.', color: 0xff7a30 },
  { id: 'artifice', a: 'meche', b: 'poudre', icon: '🎆', name: 'Feu d’artifice', text: 'Une esquive parfaite lance trois fusées sur les ennemis proches.', color: 0xffa040 },
  { id: 'rose', a: 'miroir', b: 'ronce', icon: '🥀', name: 'Rose de fer', text: 'Une parade réussie blesse et repousse tout ce qui t’entoure.', color: 0xff90b0 },
  { id: 'vent', a: 'bottes', b: 'plume', icon: '🌪️', name: 'Pas du vent', text: 'Ton esquive tranche les ennemis traversés.', color: 0xb0f0e0 },
  { id: 'mot', a: 'livre', b: 'encrier', icon: '✒️', name: 'Le mot juste', text: 'Une compétence sur trois ne coûte rien et revient aussitôt.', color: 0xb090ff },
  { id: 'fievre', a: 'gant', b: 'oeil', icon: '🩸', name: 'Fièvre du coup', text: 'Chaque critique raccourcit tes recharges d’une demi-seconde.', color: 0xff6060 },
  { id: 'festin', a: 'dent', b: 'crane', icon: '🍷', name: 'Festin', text: 'Achever un ennemi rend 5 % de ta vie et charge un coup critique.', color: 0xe04050 },
  { id: 'fournaise', a: 'coeur', b: 'braise', icon: '🫀', name: 'Fournaise', text: 'Sous 40 % de vie, ton cœur brûle tout ce qui t’approche.', color: 0xff5a20 },
];
export const duosOf = (r: Run): Duo[] => DUOS.filter(d => r.relics.includes(d.a) && r.relics.includes(d.b));
/** Alliances dont il ne manque qu'une moitié, avec la relique manquante. */
export const halves = (r: Run): { d: Duo; miss: string }[] => DUOS.flatMap(d => { const a = r.relics.includes(d.a), b = r.relics.includes(d.b); return a === b ? [] : [{ d, miss: a ? d.b : d.a }]; });
export const duo = (g: Game, id: string): boolean => { const d = DUOS.find(q => q.id === id)!; return g.run.relics.includes(d.a) && g.run.relics.includes(d.b); };

export class Duos {
  g: Game; private steam = new WeakMap<Foe, number>(); private cast = 0; private heat = 0; private cut = new Set<Foe>(); private fires: { x: number; z: number; t: number; d: number }[] = []; private tick = 0; sure = false;
  constructor(g: Game) { this.g = g; }
  clear(): void { this.fires = []; this.cut.clear(); this.sure = false; }
  announce(id: string): void { const g = this.g, d = duosOf(g.run).find(q => q.a === id || q.b === id); if (!d) return; g.extra.count('duos'); g.combat.after(1.1, () => { g.gain(d.icon, d.name, d.text, '#' + d.color.toString(16).padStart(6, '0'), 'Alliance de reliques'); g.sound('level', 0.8, 1.2); g.fx.pillar(g.hero.x, g.hero.z, 1.1, 5, d.color, 1.2); }); }
  /** Appelé quand un effet élémentaire touche un ennemi. */
  elem(f: Foe, e: string, dmg: number): void {
    const g = this.g; if (f.gone || !(e === 'burn' && f.frozen > 0 || e === 'frost' && f.burn > 0) || !duo(g, 'vapeur') || (this.steam.get(f) ?? -9) > g.time - 1.6) return; this.steam.set(f, g.time);
    g.combat.after(0.05, () => { g.pop(f.x, f.h + 0.3, f.z, 'VAPEUR', 'counter'); g.combat.boom(f.x, f.z, 2.4, Math.max(g.dmg(0.9), dmg * 0.8), { color: 0xffe0d0, cells: false, shake: 0.25, opt: { elem: 'holy' } }); });
  }
  crit(): void { if (!duo(this.g, 'fievre')) return; const c = this.g.hero.cds; for (const k in c) c[k] = Math.max(0, c[k] - 0.5); }
  kill(): void { const g = this.g; if (!duo(g, 'festin')) return; g.hero.heal(g.sheet.maxHp * 0.05, true); this.sure = true; }
  parry(): void { const g = this.g, h = g.hero; if (!duo(g, 'rose')) return; g.fx.ring(h.x, h.z, 4, 0xff90b0, 0.45); g.fx.burst(h.x, 0.8, h.z, { n: 26, color: 0xff90b0, color2: 0x802040, speed: 8, up: 1, life: 0.5, size: 0.14 }); for (const f of g.foes) if (!f.gone && Math.hypot(f.x - h.x, f.z - h.z) < 4) f.hurt(g.dmg(1.1), { src: 'skill', knock: 10, ox: h.x, oz: h.z }); }
  perfect(): void {
    const g = this.g, h = g.hero; if (!duo(g, 'artifice')) return; const l = g.foes.filter(f => !f.gone && Math.hypot(f.x - h.x, f.z - h.z) < 9); if (!l.length) return;
    for (let i = 0; i < 3; i++) { const f = l[i % l.length]; g.combat.after(0.12 + i * 0.13, () => { if (f.gone) return; g.fx.pillar(f.x, f.z, 0.6, 5, [0xffa040, 0x60d0ff, 0xff70c0][i], 0.4); g.combat.boom(f.x, f.z, 1.7, g.dmg(0.7), { color: [0xffa040, 0x60d0ff, 0xff70c0][i], cells: false, shake: 0.2 }); }); }
  }
  /** Vrai si cette compétence est offerte. */
  skill(): boolean { if (!duo(this.g, 'mot') || ++this.cast % 3) return false; const h = this.g.hero; this.g.pop(h.x, 2.5, h.z, 'LE MOT JUSTE', 'mana'); this.g.fx.ring(h.x, h.z, 1.8, 0xb090ff, 0.5); return true; }
  burnt(x: number, z: number, dmg: number): void { if (duo(this.g, 'terre') && this.fires.length < 40) this.fires.push({ x, z, t: 3, d: dmg * 0.09 }); }
  update(dt: number): void {
    const g = this.g, h = g.hero; if (!g.run.relics.length) return;
    if (h.st === 'dodge' && duo(g, 'vent')) for (const f of g.foes) if (!f.gone && !this.cut.has(f) && Math.hypot(f.x - h.x, f.z - h.z) < f.def.r + 1.1) { this.cut.add(f); g.fx.ring(f.x, f.z, 1.3, 0xb0f0e0, 0.3); f.hurt(g.dmg(0.85), { src: 'skill', knock: 2, ox: h.x, oz: h.z }); }
    if (h.st !== 'dodge') this.cut.clear(); this.tick -= dt; const beat = this.tick <= 0; if (beat) this.tick = 0.4;
    for (const q of this.fires) { q.t -= dt; if (Math.random() < dt * 14) g.fx.burst(q.x, 0.15, q.z, { n: 1, color: 0xffb040, color2: 0xff3a10, speed: 0.6, up: 2.4, life: 0.6, size: 0.34, grav: -2, spread: 0.7 }); }
    this.fires = this.fires.filter(q => q.t > 0);
    if (beat && this.fires.length) for (const f of g.foes) if (!f.gone) { const q = this.fires.find(q => Math.abs(q.x - f.x) < 1.2 && Math.abs(q.z - f.z) < 1.2); if (q) f.hurt(q.d, { quiet: true, src: 'bomb', elem: 'burn', knock: 0 }); }
    this.heat -= dt; if (this.heat <= 0 && g.run.hp < g.sheet.maxHp * 0.4 && duo(g, 'fournaise')) { const l = g.foes.filter(f => !f.gone && Math.hypot(f.x - h.x, f.z - h.z) < 3.4); if (l.length) { this.heat = 0.8; g.fx.ring(h.x, h.z, 3.4, 0xff5a20, 0.5); for (const f of l) f.hurt(g.dmg(0.35), { src: 'skill', elem: 'burn', knock: 4, ox: h.x, oz: h.z }); } }
  }
}
