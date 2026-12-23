// L'écho : là où un héros tombe, son fantôme garde l'or et l'arme perdus. Le vaincre rend tout.
import { meta, saveMeta } from '../data/meta.ts';
import { FOES, type Atk } from '../data/foes.ts';
import { baseOf, HEROES, type HeroId, type Weapon } from '../data/items.ts';
import type { Foe } from './foe.ts';
import type { Game } from './game.ts';

export interface EchoMark { hero: HeroId; level: number; seed: number; x: number; z: number; gold: number; weapon: Weapon; }

const FADE: Atk = { id: 'fumee', anim: 'Interact', wind: 0.35, rec: 0.25, cd: 9, dmg: 0, max: 4, shape: 'none', teleport: true };
/** Il se bat comme le héros qu'il était. */
const STYLE: Record<HeroId, { atk: Atk[]; keep?: number; ranged?: boolean; block?: number; speed: number; hp: number }> = {
  chevalier: { speed: 4.3, hp: 270, block: 0.4, atk: [
    { id: 'taille', anim: '1H_Melee_Attack_Slice_Diagonal', wind: 0.5, rec: 0.5, cd: 1.3, dmg: 13, max: 2.2, shape: 'arc', r: 2.4, ang: 1.8, lunge: 1.6, melee: true, parry: true },
    { id: 'percee', anim: '1H_Melee_Attack_Stab', wind: 0.7, rec: 0.8, cd: 4.5, dmg: 18, min: 2.8, max: 7, shape: 'line', r: 6.5, w: 1.1, lunge: 5.8, melee: true, parry: true }] },
  artificier: { speed: 4.4, hp: 210, keep: 6, ranged: true, atk: [
    { id: 'carreau', anim: '1H_Ranged_Shoot', wind: 0.7, rec: 0.6, cd: 1.9, dmg: 12, max: 12, shape: 'line', r: 11, w: 0.35, proj: { kind: 'arrow', n: 1, spread: 0, speed: 16 }, parry: true },
    { id: 'lancer', anim: 'Throw', wind: 0.6, rec: 0.6, cd: 4.5, dmg: 0, min: 3, max: 11, shape: 'none', at: 'target', bomb: 2, w8: 2 }, FADE] },
  mage: { speed: 4, hp: 200, keep: 6.5, ranged: true, atk: [
    { id: 'feu', anim: 'Spellcast_Shoot', wind: 0.65, rec: 0.7, cd: 2.2, dmg: 13, max: 12, shape: 'none', proj: { kind: 'fire', n: 1, spread: 0, speed: 9, home: 0.7 }, parry: true, sound: 'cast' },
    { id: 'pilier', anim: 'Spellcast_Raise', wind: 1, rec: 0.7, cd: 6, dmg: 19, max: 11, shape: 'circle', at: 'target', r: 1.9, repeat: 2, gap: 0.35, spread: 2.4, sound: 'cast' }, FADE] },
};
const same = (a: Weapon, b: Weapon | null) => !!b && a.base === b.base && a.rarity === b.rarity && a.level === b.level && a.up === b.up && a.name === b.name;
const away = (g: Game) => g.tuto || !!g.arena || g.run.duel !== undefined || !!g.run.daily;

/** Le héros vient de tomber : `lost` pièces restent sur place, avec celles d'un écho jamais vaincu. */
export function leaveEcho(g: Game, lost: number): void {
  if (away(g)) return; const R = g.run, m = meta(), h = g.hero;
  m.echo = { hero: R.hero, level: R.level, seed: R.seed, x: h.x, z: h.z, gold: lost + (m.echo?.gold ?? 0), weapon: { ...R.weapons[R.cur] ?? R.weapons[0] } }; saveMeta();
}

/** Au début de l'étage : l'écho est-il ici ? Même donjon : à l'endroit exact de la chute, sinon dans une salle de combat. */
export function wakeEcho(g: Game): Foe | null {
  const e = meta().echo; if (away(g) || !e || e.level !== g.run.level || !STYLE[e.hero]) return null;
  const at = (x: number, z: number) => g.d.rooms.find(r => x > r.x * 2 && x < (r.x + r.w) * 2 && z > r.y * 2 && z < (r.y + r.h) * 2), mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: (r.x + r.w / 2) * 2, z: (r.y + r.h / 2) * 2 });
  const r0 = at(e.x, e.z), fights = g.d.rooms.filter(r => r.kind === 'combat'); let p = { x: e.x, z: e.z };
  if (e.seed !== g.run.seed || !r0 || r0.kind !== 'combat') { if (!fights.length) return null; const near = e.seed === g.run.seed ? fights.sort((a, b) => Math.hypot(mid(a).x - e.x, mid(a).z - e.z) - Math.hypot(mid(b).x - e.x, mid(b).z - e.z))[0] : fights[g.rng.int(0, fights.length - 1)]; p = mid(near); }
  const H = HEROES[e.hero], b = baseOf(e.weapon), S = STYLE[e.hero];
  Object.assign(FOES.echo, { ...S, keep: S.keep, ranged: S.ranged, block: S.block, look: { char: H.char, scale: 0.8, head: 0.74, hide: H.hide ? new RegExp(H.hide) : undefined, right: b?.model, left: b?.shield, tint: 0xa8dcff, rough: 0.4 } });
  const f = g.spawn('echo', p.x, p.z); f.actor.u.uTint.value.set(0x58b4ff); f.actor.u.uTintK.value = 0.5;
  g.combat.after(4, () => { if (!f.gone) { g.ui.banner('Ton écho rôde ici'); g.hint('echo', `Ton dernier héros est tombé à cet étage. Son écho garde son arme et ${e.gold} pièces : bats-le pour les reprendre.`); } }); return f;
}

let puff = 0;
export function driveEcho(g: Game, f: Foe, dt: number): void {
  if (f.gone) return; if (f.frozen <= 0) { f.actor.u.uTint.value.set(0x58b4ff); f.actor.u.uTintK.value = 0.5; }
  if ((puff -= dt) <= 0) { puff = 0.09; g.fx.burst(f.x, 0.5 + Math.random(), f.z, { n: 1, color: 0x9ad8ff, color2: 0x3a70ff, speed: 0.5, up: 1.1, life: 0.9, size: 0.2, grav: -1, spread: 0.4 }); }
}

export function echoDown(g: Game, f: Foe): void {
  const m = meta(), e = m.echo; m.echo = null; saveMeta(); g.slow(0.9, 0.35); g.ui.banner('Ton écho s’éteint'); g.pop(f.x, 2.4, f.z, '« Cette fois, va jusqu’au bout. »', 'perfect'); g.fx.pillar(f.x, f.z, 1.3, 6, 0x80c8ff, 1.2); g.extra.gainSouls(8, f.x, f.z); g.things.drop('heart', f.x, f.z); if (!e) return;
  const k = Math.min(12, Math.ceil(e.gold / 5)); for (let i = 0; i < k; i++) g.things.drop('coin', f.x, f.z, Math.floor(e.gold / k) + (i < e.gold % k ? 1 : 0));
  if (e.hero === g.run.hero && !g.run.weapons.some(w => same(e.weapon, w))) g.things.dropWeapon(e.weapon, f.x, f.z);
}
