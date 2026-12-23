import * as THREE from 'three';
import { halves } from './duo.ts';
import { type HeroId, baseOf, BLESSINGS, RARITY, RELICS, rollRarity, rollWeapon, weaponDmg, type Weapon, legendOf } from '../data/items.ts';
import { LEVELS } from '../data/levels.ts';
import { captive, lookOf } from './ally.ts';
import { bombOf } from '../data/meta.ts';
import { powerOf } from './run.ts';
import { clone } from '../render/assets.ts';
import type { LightSource } from '../render/engine.ts';
import { portalMat } from '../render/fx.ts';
import { Model } from '../render/model.ts';
import { meetOf } from './meet.ts';
import { archMesh, cageMesh, Chest, forgeMesh, gongMesh, pickupMesh, sealMesh, shrineMesh, Socket, Spikes, stallMesh, statueMesh } from '../render/special.ts';
import { flatCache } from '../render/world.ts';
import { inShape } from './combat.ts';
import type { Game } from './game.ts';
import { mid, type Disc } from './phys.ts';
import { bloodMesh, hourglassMesh, veinMesh } from './prize.ts';
import { nestLive, nestMesh, type Body } from './pet.ts';
import { prep } from '../render/assets.ts';
import { DIFFS, POT_MAX } from './run.ts';

export interface Offer { icon: string; name: string; text: string; color?: string; price: number; sold: boolean; weapon?: Weapon; buy: () => boolean; }
export interface Thing {
  kind: string; x: number; z: number; root: THREE.Object3D; room: number; data: string; hp: number; disc: Disc | null; used: boolean; t: number; label: string; gone: boolean;
  cursed?: boolean; glow?: THREE.MeshStandardMaterial; tm?: number; chest?: Chest; spikes?: Spikes; socket?: Socket; flame?: THREE.Object3D; light?: LightSource; actor?: Model; mat?: THREE.ShaderMaterial; weapon?: Weapon; offers?: Offer[]; bless?: number[]; up?: boolean; open?: number; nest?: Body[];
}
interface Pick { kind: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; m: THREE.Object3D; t: number; n: number; }
const BREAK: Record<string, { from: 'decor' | 'props'; name: string; s: number; r: number; hp: number; col: number }> = {
  barrel: { from: 'decor', name: 'wine_barrel_01', s: 1.15, r: 0.5, hp: 1, col: 0x7a5230 }, crate: { from: 'props', name: 'box_small', s: 1.25, r: 0.48, hp: 1, col: 0x7a5230 }, vase: { from: 'decor', name: 'antique_ceramic_vase_01', s: 1.9, r: 0.36, hp: 1, col: 0xb08a6a }, powder: { from: 'props', name: 'keg', s: 1, r: 0.55, hp: 1, col: 0xff7030 },
};
const CHEST_COL: Record<string, number> = { common: 0xffd890, rare: 0x6ab0ff, epic: 0xc080ff };

export class Things {
  g: Game; list: Thing[] = []; picks: Pick[] = []; near: Thing | null = null; portal: Thing | null = null; private coins = 0;
  constructor(g: Game) { this.g = g; for (const p of g.d.things) this.make(p.kind, mid(p.x), mid(p.y), p.rot, p.room, p.data ?? ''); const e = g.d.exit; this.makePortal(mid(e.x), mid(e.y)); }

  private add(kind: string, x: number, z: number, root: THREE.Object3D, room: number, data: string, r: number, label = ''): Thing { root.position.set(x, 0, z); this.g.eng.scene.add(root); const t: Thing = { kind, x, z, root, room, data, hp: 1, disc: r ? this.g.grid.add({ x, z, r }) : null, used: false, t: Math.random() * 6, label, gone: false }; this.list.push(t); return t; }
  make(kind: string, x: number, z: number, rot: number, room: number, data: string): Thing | null {
    const g = this.g; if (kind === 'chest' && g.state === 'play' && !g.tuto) ({ x, z } = g.grid.roomy(x, z));
    if (kind === 'chest' || kind === 'mimic') { const c = new Chest(CHEST_COL[data] ?? CHEST_COL.rare, data === 'epic' ? 2.1 : 1.7); c.root.rotation.y = rot; const t = this.add(kind, x, z, c.root, room, data || 'rare', 0.75, 'Ouvrir le coffre'); t.chest = c; if (data === 'rare' || data === 'epic') t.light = g.eng.addLight(new THREE.Vector3(x, 1.5, z), CHEST_COL[data], 5, 4, 0.1); return t; }
    if (kind === 'shrine') { const s = shrineMesh(0x9ad8ff), t = this.add('shrine', x, z, s.root, room, '', 1, 'Prier à l’autel'); t.flame = s.flame; t.light = g.eng.addLight(new THREE.Vector3(x, 2, z), 0x9ad8ff, 26, 9, 0.2); const r = g.rng.shuffle(BLESSINGS.map((_, i) => i).filter(i => !g.run.bless.includes(i))); t.bless = (r.length >= 3 ? r : g.rng.shuffle(BLESSINGS.map((_, i) => i))).slice(0, 3); return t; }
    if (kind === 'merchant') { const s = stallMesh(), t = this.add('merchant', x, z, s, room, '', 1.05, 'Parler au marchand'); t.actor = new Model({ char: 'Barbarian', scale: 0.82, head: 0.78 }); t.actor.root.position.set(0, 0, -0.75); s.add(t.actor.root); t.actor.base('Idle'); t.light = g.eng.addLight(new THREE.Vector3(x, 2.4, z + 0.6), 0xffb45a, 34, 9, 0.12); t.offers = this.stock(); return t; }
    if (kind === 'wick') { const o = pickupMesh('heart'); o.visible = false; const t = this.add('wick', x, z, o, room, '', 0, 'Suivre la mèche : combat secret, très difficile'); t.light = g.eng.addLight(new THREE.Vector3(x, 0.8, z), 0xffb030, 40, 9, 0.4); g.fx.pillar(x, z, 1.1, 7, 0xffb030, 1.6); return t; }
    if (kind === 'gong') { const m = gongMesh(), t = this.add('gong', x, z, m.root, room, '', 0.9, 'Frapper le gong : épreuve chronométrée'); m.root.rotation.y = g.yaw; t.flame = m.disc; t.light = g.eng.addLight(new THREE.Vector3(x, 2, z), 0xffc060, 26, 8, 0.1); return t; }
    if (kind === 'meet') {
      const m = meetOf(g), root = m.look ? new THREE.Group() : statueMesh(m.id === 'fontaine', m.col), t = this.add('meet', x, z, root, room, m.id, m.look ? 0.6 : 1, m.look ? `Parler : ${m.name.toLowerCase()}` : `Examiner ${m.name.toLowerCase()}`); if (m.look) { t.actor = new Model(m.look); root.add(t.actor.root); t.actor.base(m.id === 'blesse' ? 'Sit_Floor_Idle' : 'Idle'); const c = flatCache('props', 'candle_melted').clone(true); c.position.set(0.9, 0, 0.4); root.add(c); } else root.rotation.y = g.yaw;
      t.light = g.eng.addLight(new THREE.Vector3(x, 3, z + 0.8), m.col, 9, 8, 0.12); return t;
    }
    if (kind === 'forge') { const m = forgeMesh(), t = this.add('forge', x, z, m.root, room, '', 1.15, 'Forge : améliorer ton arme'); m.root.rotation.y = g.yaw; t.flame = m.flame; t.light = g.eng.addLight(new THREE.Vector3(x, 1.8, z), 0xff7a30, 34, 9, 0.3); return t; }
    if (kind === 'seal') { const m = sealMesh(), t = this.add('seal', x, z, m.root, room, '', 0); t.glow = m.glow; return t; }
    if (kind === 'cell') { const m = cageMesh(), t = this.add('cell', x, z, m.root, room, captive(g.run.hero, room + g.run.level), 1.15, 'Libérer le prisonnier'); t.flame = m.bars; t.actor = lookOf(t.data as HeroId); t.actor.root.rotation.y = 2.3; m.root.add(t.actor.root); t.actor.base('Idle'); t.light = g.eng.addLight(new THREE.Vector3(x, 2.6, z), 0x9adcff, 24, 7, 0.1); return t; }
    if (kind === 'sand') { const t = this.make('chest', x, z, rot, room, 'epic')!, h = hourglassMesh(); h.position.y = 2.1; t.root.add(h); t.flame = h; t.label = 'Ouvrir le coffre au sablier'; return t; }
    if (kind === 'blood') { const m = bloodMesh(); m.traverse(o => { if ((o as THREE.Mesh).isMesh) prep((o as THREE.Mesh).material as THREE.Material); }); const t = this.add('blood', x, z, m, room, '0', 1, g.prize.ask(0)); t.light = g.eng.addLight(new THREE.Vector3(x, 2, z), 0xff2038, 14, 7, 0.3); return t; }
    if (kind === 'nest') { const m = nestMesh(), t = this.add('nest', x, z, m.root, room, '', 1.15, 'Choisir un familier'); m.root.rotation.y = rot; t.nest = m.pets; t.light = g.eng.addLight(new THREE.Vector3(x, 2.2, z), 0xffe0a8, 24, 7, 0.1); return t; }
    if (kind === 'vein') { const m = veinMesh(data); m.rotation.y = g.rng.range(-0.5, 0.5) + g.yaw; m.traverse(o => { if ((o as THREE.Mesh).isMesh) prep((o as THREE.Mesh).material as THREE.Material); }); const t = this.add('vein', x, z, m, room, data, 0.8); t.light = g.eng.addLight(new THREE.Vector3(x, 1.4, z), data === 'mana' ? 0x50b8ff : data === 'fer' ? 0xff6a30 : 0xffc040, 7, 4, 0.15); return t; }
    if (kind === 'cursed') { const t = this.make('chest', x, z, rot, room, data)!; t.cursed = true; t.label = 'Ouvrir le coffre maudit'; if (t.light) g.eng.removeLight(t.light); t.light = g.eng.addLight(new THREE.Vector3(x, 1.2, z), 0xff2040, 22, 6, 0.5); return t; }
    if (kind === 'spikes') { const s = new Spikes(), t = this.add('spikes', x, z, s.root, room, data, 0); t.spikes = s; t.t = 0; return t; }
    if (kind === 'socket') { const s = new Socket(), t = this.add('socket', x, z, s.root, room, '', 0.7); s.root.rotation.y = rot; t.socket = s; t.hp = 80 * powerOf(g.run); t.t = 2; t.light = g.eng.addLight(new THREE.Vector3(x + Math.sin(rot) * 0.8, 1.4, z + Math.cos(rot) * 0.8), 0x59d0ff, 16, 6, 0.4); return t; }
    if (kind === 'gold') { for (let i = 0; i < 4; i++) this.drop('coin', x, z, 2 + g.run.level); return null; }
    const b = BREAK[kind]; if (!b) return null; const o = new THREE.Group(), m = flatCache(b.from, b.name).clone(true); m.scale.setScalar(b.s); m.rotation.y = Math.random() * 6; o.add(m); const t = this.add(kind, x, z, o, room, '', b.r); if (kind === 'powder') { const w = pickupMesh('heart'); w.scale.setScalar(0.4); w.position.y = 1.15; o.add(w); } return t;
  }
  private makePortal(x: number, z: number): void { const g = this.g, o = new THREE.Group(), a = archMesh(); a.scale.setScalar(1.15); o.add(a); const m = portalMat(g.run.level === 4 ? 0xffd070 : 0x7a90ff), p = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); p.position.set(0, 1.55, 0.05); p.scale.set(0.95, 1.45, 1); p.renderOrder = 6; o.add(p); o.rotation.y = g.yaw; const t = this.add('portal', x, z, o, -1, '', 0, 'Franchir le portail'); t.mat = m; t.open = 0; if (g.run.level === 4) o.visible = false; this.portal = t; }

  private stock(): Offer[] {
    const g = this.g, R = g.run, lv = R.level, k = 1 + lv * 0.35, o: Offer[] = []; const add = (icon: string, name: string, text: string, price: number, f: () => boolean, x: Partial<Offer> = {}) => { const q: Offer = { icon, name, text, price: Math.round(price), sold: false, buy: () => { if (q.sold || R.gold < q.price) return false; if (!f()) return false; R.gold -= q.price; q.sold = true; return true; }, ...x }; o.push(q); };
    add('🧪', 'Potion de vie', 'Rend 45 % de la vie.', 28 * k, () => R.pots[0] < POT_MAX ? (R.pots[0]++, true) : false); add('🔷', 'Potion de mana', 'Rend 60 % du mana.', 20 * k, () => R.pots[1] < POT_MAX ? (R.pots[1]++, true) : false);
    const bk = g.extra.unknown(); if (bk.length) { const id = g.rng.pick(bk), b = bombOf(id); add(b.icon, b.name, b.text, 85 * k, () => { if (g.extra.known().includes(id)) return false; g.extra.learn(id); return true; }, { color: '#' + new THREE.Color(b.color).getHexString() }); }
    const w = rollWeapon(g.rng, R.hero, lv + 1 + 5 * (R.loop ?? 0), rollRarity(g.rng, g.sheet.luck + 0.2, 1)); add(baseOf(w).icon, w.name, `${RARITY[w.rarity].name}, ${Math.round(weaponDmg(w))} dégâts.${legendOf(w) ? ' ' + legendOf(w)!.text : ''}`, (80 + w.rarity * 55) * k, () => { this.give(w); return true; }, { weapon: w, color: RARITY[w.rarity].color });
    const rel = this.relic(); if (rel) { const r = RELICS.find(q => q.id === rel)!; add(r.icon, r.name, r.text, 120 * k, () => { if (R.relics.includes(rel)) return false; this.giveRelic(rel, false); return true; }, { color: '#ffd27a' }); }
    const cur = R.weapons[R.cur]!; add('⚒️', 'Forge', `Améliore ${cur.name} : +12 % de dégâts.`, (55 + cur.up * 35) * k, () => { R.weapons[R.cur]!.up++; g.sound('block', 1, 0.8); return true; }); add('💣', 'Réserve de poudre', 'Une bombe de plus à porter, pour toujours.', 90 * k, () => { R.passives.sac = (R.passives.sac ?? 0) + 1; return true; }); return o;
  }
  relic(rare = false): string | null { const g = this.g, l = RELICS.filter(r => !g.run.relics.includes(r.id)); if (!l.length) return null; const q = rare ? l.filter(r => r.rare) : l; const m = halves(g.run).map(x => x.miss).filter(i => q.some(r => r.id === i)); if (m.length && g.rng.next() < 0.4) return g.rng.pick(m); return g.rng.pick(q.length ? q : l).id; }
  giveRelic(id: string, toast = true): void { const g = this.g, r = RELICS.find(q => q.id === id)!; g.run.relics.push(id); g.refresh(); g.duos.announce(id); if (toast) g.gain(r.icon, r.name, r.text, '#ffd27a', 'Relique'); g.sound('loot'); }
  /** Prend une arme : emplacement libre d'abord, sinon l'arme en main est posée au sol. */
  give(w: Weapon): void { const g = this.g, R = g.run; if (!R.weapons[1]) { R.weapons[1] = w; R.cur = 1; } else { const old = R.weapons[R.cur]!; R.weapons[R.cur] = w; this.dropWeapon(old, g.hero.x + Math.sin(g.hero.rot) * 1.4, g.hero.z + Math.cos(g.hero.rot) * 1.4); } g.hero.equip(); g.refresh(); const L = legendOf(w); if (L) { g.sound('win', 0.5, 1.2); g.fx.pillar(g.hero.x, g.hero.z, 0.8, 6, L.color, 1.4); } g.gain(baseOf(w).icon, w.name, L ? L.text : `${Math.round(weaponDmg(w))} dégâts. Tab ou X pour changer d’arme.`, RARITY[w.rarity].color, RARITY[w.rarity].name); g.sound('loot'); }
  dropWeapon(w: Weapon, x: number, z: number): void {
    const g = this.g, p = g.grid.free(x, z, 0.5), o = new THREE.Group(), m = clone('arms', baseOf(w).model), c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); m.position.sub(c); const h = new THREE.Group(); h.add(m); h.position.y = 1.05; h.rotation.z = 0.5; o.add(h); const col = RARITY[w.rarity].hex; const t = this.add('weapon', p.x, p.z, o, -1, '', 0, `Prendre ${w.name}`); t.weapon = w; t.light = g.eng.addLight(new THREE.Vector3(p.x, 1.4, p.z), col, 14, 4.5, 0.1); g.fx.pillar(p.x, p.z, 0.26, 2.6, col, 1.2);
  }

  drop(kind: string, x: number, z: number, n = 1): void { const a = Math.random() * 6.283, s = 1 + Math.random() * 2.6; const m = pickupMesh(kind); m.position.set(x, 0.7, z); this.g.eng.scene.add(m); this.picks.push({ kind, x, y: 0.7, z, vx: Math.sin(a) * s, vy: 4 + Math.random() * 2, vz: Math.cos(a) * s, m, t: 0, n }); }
  gold(x: number, z: number, n: number): void { const k = Math.max(1, Math.min(9, Math.round(n / 4))), g = Math.round(n * (1 + this.g.sheet.gold) * DIFFS[this.g.run.diff].gold); for (let i = 0; i < k; i++) this.drop('coin', x, z, Math.max(1, Math.round(g / k))); }
  loot(x: number, z: number, p: number): void { const r = Math.random(), L = 1 + this.g.sheet.luck; if (r < p * 0.55) this.gold(x, z, 3 + Math.random() * 6 * (1 + this.g.run.level * 0.4)); else if (r < p * 0.72 * L) this.drop('heart', x, z); else if (r < p * 0.92 * L) this.drop('manaorb', x, z); }

  open(t: Thing): void {
    const g = this.g, R = g.run; if (t.used) return;
    if (t.kind === 'mimic') { this.remove(t); const f = g.spawn('mimic', t.x, t.z, { alert: true, room: t.room }); f.rot = t.root.rotation.y; g.sound('roar', 0.8, 1.4); g.pop(t.x, 1.8, t.z, 'MIMIC !', 'bad'); g.shake(0.4); g.fx.burst(t.x, 0.8, t.z, { n: 20, color: 0xff5040, speed: 5, up: 3, life: 0.5, size: 0.14 }); g.hero.hurt(8 * f.dmgK, { x: t.x, z: t.z, knock: 8 }); return; }
    t.used = true; t.label = ''; if (t.disc) { g.grid.remove(t.disc); t.disc = null; } // vidé, il ne barre plus la route
    t.chest!.open(); R.stats.chests++; g.sound('chest'); g.extra.chest(t.data, !!t.cursed); const front = { x: t.x + Math.sin(t.root.rotation.y) * 1.2, z: t.z + Math.cos(t.root.rotation.y) * 1.2 }, col = CHEST_COL[t.data] ?? 0xffd890; g.eng.flash(new THREE.Vector3(t.x, 1.4, t.z), col, 40, 7, 1.2); g.fx.burst(t.x, 1, t.z, { n: 26, color: col, speed: 2.4, up: 4, life: 1.1, size: 0.12, spread: 0.4 }); g.hero.m.act('Interact', { upper: true, time: 0.7 });
    const q = g.rng.next(), lv = R.level + 1 + 5 * (R.loop ?? 0), base = t.data === 'epic' ? 60 : t.data === 'rare' ? 26 : 14; this.gold(front.x, front.z, base * (1 + R.level * 0.35)); const wp = (floor: number) => { const w = rollWeapon(g.rng, R.hero, lv, rollRarity(g.rng, g.sheet.luck + (floor ? 0.3 : 0), floor), R.weapons.flatMap(q => q ? [q.base] : [])); g.combat.after(0.45, () => R.weapons[1] ? this.dropWeapon(w, front.x, front.z) : this.give(w)); }, rel = (rare: boolean) => { const id = this.relic(rare); if (id) g.combat.after(0.45, () => this.giveRelic(id)); else this.gold(front.x, front.z, 60); };
    if (t.data === 'epic') { wp(2); g.combat.after(1.1, () => rel(true)); this.drop('hpot', front.x, front.z); this.drop('mpot', front.x, front.z); } else if (t.data === 'rare') { if (!R.weapons[1] || q < 0.5) wp(1); else rel(false); if (g.rng.chance(0.6)) this.drop(g.rng.chance(0.6) ? 'hpot' : 'mpot', front.x, front.z); } else { if (q < 0.2) wp(0); else if (q < 0.32) rel(false); else { this.drop('hpot', front.x, front.z); if (g.rng.chance(0.4)) this.drop('mpot', front.x, front.z); } }
  }
  use(): void {
    const t = this.near, g = this.g; if (!t) return; if (t.kind === 'chest' || t.kind === 'mimic') this.open(t); else if (t.kind === 'weapon') { const w = t.weapon!; this.remove(t); this.give(w); } else if (t.kind === 'shrine') { g.sound('shrine'); g.panel('shrine', t); } else if (t.kind === 'merchant') { t.actor?.act('Interact', { upper: true }); g.sound('ui'); g.panel('shop', t); } else if (t.kind === 'blood') g.prize.offer(t); else if (t.kind === 'gong') g.extra.gong(t); else if (t.kind === 'wick') { t.used = true; this.remove(t); g.wake(t.room); } else if (t.kind === 'cell') g.extra.free(t); else if (t.kind === 'meet') { if (g.foes.some(f => !f.gone && !f.boss && (f.room === t.room || Math.hypot(f.x - t.x, f.z - t.z) < 9))) { g.sound('no'); g.pop(t.x, 2.6, t.z, 'Vide d’abord la salle', 'info'); } else { t.actor?.act('Interact', { upper: true }); g.sound('ui'); g.panel('meet', t); } } else if (t.kind === 'forge') { g.sound('block', 0.8, 0.8); g.panel('forge', t); } else if (t.kind === 'nest') { g.sound('ui'); g.panel('nest', t); } else if (t.kind === 'pet') g.pet?.stroke(); else if (t.kind === 'portal') g.leave();
  }
  bless(t: Thing, i: number): void { const g = this.g, b = BLESSINGS[i]; t.used = true; t.label = ''; g.run.bless.push(i); g.refresh(); if (b.mods.hp) g.run.hp += b.mods.hp; g.gain(b.icon, b.name, b.text, '#9ad8ff', 'Bénédiction'); g.sound('shrine', 1, 1.2); g.fx.pillar(t.x, t.z, 1.2, 7, 0x9ad8ff, 1.4); g.fx.ring(g.hero.x, g.hero.z, 2.5, 0x9ad8ff, 0.7); g.hero.heal(g.sheet.maxHp * 0.3); if (t.light) t.light.pos.y = -50; if (t.flame) t.flame.visible = false; }

  remove(t: Thing): void { t.gone = true; t.root.removeFromParent(); t.chest?.dispose(); if (t.disc) this.g.grid.remove(t.disc); if (t.light) this.g.eng.removeLight(t.light); if (this.near === t) this.near = null; const i = this.list.indexOf(t); if (i >= 0) this.list.splice(i, 1); }
  private smash(t: Thing): void {
    const g = this.g; if (t.gone) return; const b = BREAK[t.kind]; this.remove(t); g.fx.shards(t.x, t.z, b.col, 9, 0.6, 0.24, 4.5); g.sound('break', 0.7, t.kind === 'vase' ? 1.7 : 1 + Math.random() * 0.2, t.x, t.z); g.noise(t.x, t.z, 7);
    if (t.kind === 'powder') g.combat.after(0.12, () => g.combat.boom(t.x, t.z, 3.1, 75 * powerOf(g.run), { both: true, color: 0xff8a30, shake: 0.6, opt: { elem: 'burn' } })); else this.loot(t.x, t.z, 0.75);
  }
  private hitSocket(t: Thing, d: number): void { const g = this.g; t.hp -= d; t.socket!.u.uFlash.value = 1; g.number(t.x, 1.8, t.z, Math.round(d), ''); g.sound('block', 0.6, 0.7, t.x, t.z); if (t.hp <= 0) { this.remove(t); g.fx.explosion(t.x, t.z, 2, 0x59d0ff); g.sound('zap', 0.9, 0.8, t.x, t.z); g.fx.shards(t.x, t.z, 0x4a4742, 14, 1, 0.3, 5); this.gold(t.x, t.z, 18 + g.run.level * 8); this.drop('manaorb', t.x, t.z); g.xp(14 * powerOf(g.run)); g.pop(t.x, 2.2, t.z, 'PRISE DÉTRUITE', 'counter'); } }
  /** Souffle d'une explosion sur les objets. */
  blast(x: number, z: number, r: number): void { const g = this.g; for (const t of [...this.list]) { const d = Math.hypot(t.x - x, t.z - z); if (d > r + 0.5) continue; if (BREAK[t.kind]) this.smash(t); else if (t.kind === 'vein') g.prize.mine(t); else if (t.kind === 'seal') g.extra.lightSeal(t); else if (t.kind === 'socket' && !t.gone) this.hitSocket(t, 60 * powerOf(this.g.run)); } }
  strike(x: number, z: number, rot: number, r: number, half: number): void { for (const t of [...this.list]) { if (!inShape('arc', x, z, rot, r, half, t.x, t.z, 0.5)) continue; if (BREAK[t.kind]) this.smash(t); else if (t.kind === 'vein') this.g.prize.tink(t); else if (t.kind === 'socket') this.hitSocket(t, this.g.dmg(1)); } }
  shot(x: number, z: number, r: number): boolean { for (const t of this.list) { if (t.gone || Math.hypot(t.x - x, t.z - z) > r + 0.5) continue; if (BREAK[t.kind]) { this.smash(t); return true; } if (t.kind === 'vein') { this.g.prize.tink(t); return true; } if (t.kind === 'socket') { this.hitSocket(t, this.g.dmg(1)); return true; } } return false; }

  update(dt: number): void {
    const g = this.g, h = g.hero; let best = 1e9; this.near = null;
    if (g.pet?.ready()) this.near = g.pet.thing;
    for (const t of [...this.list]) {
      const d = Math.hypot(t.x - h.x, t.z - h.z), c = g.grid.idx(t.x, t.z); t.root.visible = d < 24 && (c < 0 || g.world.seen[c] > 0 || t.kind === 'portal') && !(t.kind === 'portal' && (g.run.level === 4 || g.run.duel !== undefined) && !t.open); t.t += dt; if (d > 26) continue;
      if (t.label && d < (t.kind === 'merchant' || t.kind === 'shrine' || t.kind === 'forge' ? 2.7 : t.kind === 'portal' ? 2.2 : 2.3) && d < best && !(t.kind === 'portal' && !g.key)) { best = d; this.near = t; }
      switch (t.kind) {
        case 'chest': t.chest!.update(dt); if (t.flame) { t.flame.rotation.y += dt * 1.2; t.flame.position.y = 2.1 + Math.sin(t.t * 2) * 0.07; if (t.used) t.flame.visible = false; } break;
        case 'mimic': { const k = (t.t % 5.5) - 5; t.root.rotation.z = k > 0 ? Math.sin(k * 40) * 0.035 : 0; break; }
        case 'shrine': if (t.flame) t.flame.rotation.y = g.yaw; break;
        case 'forge': if (t.flame) { t.flame.rotation.y = 0; if (Math.random() < dt * 5) g.fx.burst(t.x, 1, t.z, { n: 1, color: 0xffa040, speed: 0.6, up: 2, life: 0.8, size: 0.07 }); } if (d < 6) g.hint('forge', 'La forge améliore ton arme contre de l’or. Il y en a une au début de chaque étage.'); break;
        case 'nest': nestLive(t.nest!, t.t); if (d < 6 && !t.used) g.hint('nest', 'Trois familiers attendent sur ce socle. Tu ne peux en garder qu’un.'); break;
        case 'meet': t.actor?.update(dt); if (t.actor && t.data !== 'blesse' && d < 9) { const a = Math.atan2(h.x - t.x, h.z - t.z), c = t.actor.root.rotation; c.y += Math.atan2(Math.sin(a - c.y), Math.cos(a - c.y)) * Math.min(1, dt * 4); } if (d < 6 && !t.used) g.hint('meet', 'Une rencontre : lis les choix, chacun a son prix. Tu peux aussi passer ton chemin.'); break;
        case 'merchant': t.actor!.update(dt); if (d < 9) { const a = Math.atan2(h.x - t.x, h.z - t.z); t.actor!.root.rotation.y += Math.atan2(Math.sin(a - t.actor!.root.rotation.y), Math.cos(a - t.actor!.root.rotation.y)) * Math.min(1, dt * 4); } if (d < 5) g.hint('shop', 'Le marchand vend potions, armes et reliques contre ton or.'); break;
        case 'weapon': t.root.children[0].rotation.y += dt * 1.6; t.root.children[0].position.y = 1.05 + Math.sin(t.t * 2.4) * 0.1; break;
        case 'spikes': { const p = (g.time + Number(t.data) * 0.65) % 2.6, out = p > 1.75, warn = p > 1.3; t.spikes!.set(out ? 0 : warn ? -0.86 : -1, dt); if (out && !t.up) { if (d < 9) g.sound('spikes', 0.35, 1, t.x, t.z); } t.up = out; if (out && p < 2.1) { if (!h.dead && Math.abs(h.x - t.x) < 0.95 && Math.abs(h.z - t.z) < 0.95 && h.y < 0.3) h.hurt(11 * Math.pow(powerOf(g.run), 0.7) * DIFFS[g.run.diff].dmg, { x: t.x, z: t.z, knock: 2 }); for (const f of g.foes) if (!f.gone && !f.def.phase && Math.abs(f.x - t.x) < 0.9 && Math.abs(f.z - t.z) < 0.9 && Math.random() < dt * 6) f.hurt(16 * powerOf(g.run), { src: 'skill', quiet: true, ox: t.x, oz: t.z, knock: 1 }); } break; }
        case 'socket': { t.socket!.update(dt); if (d < 11 && g.world.seen[c] > 0 && !h.dead) { g.hint('socket', 'Une prise maudite crache des fantômes : détruis-la !'); if (t.t > 6.5 && g.foes.filter(f => !f.gone && f.def.id === 'ghost' && Math.hypot(f.x - t.x, f.z - t.z) < 14).length < 3) { t.t = 0; t.socket!.k = 1; const a = t.root.rotation.y; g.sound('zap', 0.4, 1.4, t.x, t.z); g.combat.after(0.5, () => { if (!t.gone) { g.spawn('ghost', t.x + Math.sin(a) * 1.1, t.z + Math.cos(a) * 1.1, { alert: true, room: t.room, summoned: true }); g.sound('ghost', 0.6, 1, t.x, t.z); } }); } } break; }
        case 'wick': { if (Math.random() < dt * 40) g.fx.burst(t.x, 0.15, t.z, { n: 2, color: 0xfff0a0, color2: 0xff7010, speed: 2.6, up: 4, life: 0.5, size: 0.11 }); break; }
        case 'portal': { t.open = Math.max(0, Math.min(1, (t.open ?? 0) + dt * (g.key ? 0.8 : 0))); t.mat!.uniforms.open.value = t.open; if (g.key && !t.light) { t.light = g.eng.addLight(new THREE.Vector3(t.x, 1.8, t.z), g.run.level === 4 ? 0xffd070 : 0x7a90ff, 40, 10, 0.15); } if (g.key && d < 12) { if (Math.random() < dt * 20) g.fx.burst(t.x, 1.4, t.z, { n: 1, color: 0x90a8ff, speed: 1, up: 1.4, life: 1, size: 0.12, grav: -0.5, spread: 0.8 }); } else if (d < 4) g.hint('portail', 'Le portail est scellé. Le gardien du niveau garde la clé.'); break; }
        default: break;
      }
    }
    for (let i = this.picks.length - 1; i >= 0; i--) {
      const p = this.picks[i]; p.t += dt; const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz); const full = p.kind === 'hpot' ? g.run.pots[0] >= POT_MAX : p.kind === 'mpot' ? g.run.pots[1] >= POT_MAX : p.kind === 'heart' ? g.run.hp >= g.sheet.maxHp : p.kind === 'manaorb' ? g.run.mp >= g.sheet.maxMp : false;
      if (p.t > 0.55 && d < (p.kind === 'coin' ? 4.2 : 2.6) && !full && !h.dead) { const s = 6 + 16 * Math.max(0, 1 - d / 4.2); p.x += (dx / d) * s * dt; p.z += (dz / d) * s * dt; p.y += (0.8 - p.y) * dt * 8; if (d < 0.6) { p.m.removeFromParent(); this.picks.splice(i, 1); this.take(p); continue; } }
      else { p.vy -= 16 * dt; p.y += p.vy * dt; if (p.y < 0.3) { p.y = 0.3; p.vy *= -0.38; p.vx *= 0.55; p.vz *= 0.55; } const q = { x: p.x, z: p.z }; g.grid.move(q, 0.2, p.vx * dt, p.vz * dt); p.x = q.x; p.z = q.z; }
      p.m.position.set(p.x, p.y + (p.t > 1.2 ? Math.sin(p.t * 3) * 0.05 + 0.08 : 0), p.z); p.m.rotation.y += dt * 3; p.m.visible = d < 22;
    }
    this.coins = Math.max(0, this.coins - dt);
  }
  private take(p: Pick): void {
    const g = this.g, R = g.run; if (p.kind === 'coin') { R.gold += p.n; R.stats.gold += p.n; if (this.coins <= 0) { this.coins = 0.05; g.sound('coin', 0.4, 0.95 + Math.random() * 0.2); } } else if (p.kind === 'heart') { g.hero.heal(g.sheet.maxHp * 0.12); g.sound('potion', 0.6, 1.3); } else if (p.kind === 'manaorb') { g.hero.mana(g.sheet.maxMp * 0.2); g.sound('potion', 0.5, 1.6); } else if (p.kind === 'hpot') { R.pots[0]++; g.sound('loot', 0.6); } else if (p.kind === 'mpot') { R.pots[1]++; g.sound('loot', 0.6); } else if (p.kind === 'key') g.gotKey();
  }
  dispose(): void { for (const t of [...this.list]) { t.actor?.dispose(); this.remove(t); } for (const p of this.picks) p.m.removeFromParent(); this.picks = []; }
}
