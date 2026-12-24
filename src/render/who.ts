/** Qui a quel corps sur la version PC : personnages, ennemis et bêtes. Le téléphone garde les anciennes formes. */
import { FOES } from '../data/foes.ts';
import { HEROES } from '../data/items.ts';
import type { Run } from '../game/run.ts';
import { CAST } from '../story/cast.ts';
import type { CharUniforms } from './assets.ts';
import { Model, type Actor, type LookDef, type PlayOpts } from './model.ts';
import { CORPS_REELS } from '../story/gens.ts';
import { RACES } from './ferme.ts';
import { creature, type Bete } from './quat.ts';
import { BASE, reel } from './reel.ts';

type Who = Pick<LookDef, 'real' | 'hue' | 'teint' | 'rs' | 'rh' | 'rw' | 'woman'>;
export const GENS: Record<string, Who> = {
  zero: { real: 'medieval-villager', teint: [0, 1, 1] }, cierge: { real: 'queen', woman: true }, osric: { real: 'skeleton-warrior', teint: [0.28, 0.45, 0.9] }, braise: { real: 'elf', woman: true, teint: [-0.19, 1.6, 1.05] }, garance: { real: 'female-knight', woman: true }, fulbert: { real: 'wizard', teint: [0.72, 0.8, 1] },
  yse: { real: 'hooded-rogue', hue: 0xd8c8ff }, perle: { real: 'witch', woman: true, teint: [0.08, 1.25, 1.15] }, melisse: { real: 'druid', woman: true, teint: [-0.1, 1.7, 1.2] }, forge: { real: 'dwarf' }, gamin: { real: 'medieval-villager', teint: [0.35, 0.7, 1.15], rh: 1.18 }, aurelien: { real: 'armored-knight', teint: [0.5, 0.8, 1.2] },
  nox: { real: 'vampire' }, roi: { real: 'king' }, premier: { real: 'medieval-villager', teint: [0, 0.12, 1.5] }, nouveau: { real: 'medieval-villager', teint: [0.6, 0.6, 1] },
};
const MONDE: Record<string, Who> = {
  minion: { teint: [0.55, 0.7, 0.8] }, warrior: { teint: [0, 0.9, 0.8] }, archer: { teint: [0.3, 0.7, 0.75] }, assassin: { teint: [0.75, 0.8, 0.55], hue: 0xc8bce8 }, capitaine: { teint: [0, 1.2, 0.6], hue: 0xe0b8a0 }, bomber: { teint: [0.02, 1.3, 0.9], hue: 0xf0c8a8 }, mage: { real: 'plague-doctor' }, fossoyeur: { real: 'plague-doctor', hue: 0xb8c0d0 },
  voleur: { real: 'goblin' }, mechefolle: { real: 'goblin' }, pose1: { teint: [-0.03, 1.4, 1] }, pose2: { real: 'witch', woman: true, teint: [0.55, 1.1, 1.1] }, pose3: { real: 'barbarian', hue: 0xa8c8f0 }, rival: { real: 'hooded-rogue', hue: 0x9088a8 }, archiviste: { real: 'wizard', hue: 0x9aa8e0 }, cendre: { real: 'hooded-rogue', hue: 0xffa888 }, givre: { real: 'witch', woman: true, hue: 0xb0d8ff, teint: [0.6, 1, 1.15] }, brasea: { real: 'queen', woman: true, hue: 0xffa070 },
  octet: { real: 'armored-knight', hue: 0x88b8b8 }, zero: { real: 'hooded-rogue', hue: 0xe8e8f8 }, roi: { real: 'king', hue: 0xc8c0e0 }, epouvantail: { real: 'mummy', hue: 0xe8c878 }, duo1: { real: 'armored-knight', teint: [0.35, 0.9, 1] }, duo2: { real: 'witch', woman: true, teint: [-0.1, 1, 0.9] }, duo2b: { real: 'hooded-rogue' }, duo3: { real: 'female-knight', woman: true, hue: 0xffe0a0 }, aurelien: GENS.aurelien, yse: GENS.yse, nox: GENS.nox, cierge: GENS.cierge,
};
/** Pose ces corps sur les fiches du jeu, une fois au démarrage. */
export function dress(): void { for (const [k, w] of Object.entries(GENS)) if (CAST[k]) Object.assign(CAST[k].look, w); for (const [k, w] of Object.entries(MONDE)) if (FOES[k]?.look.char) Object.assign(FOES[k].look, w); }

const SLIME = { real: 'slime' };
/** Corps des bêtes : modèle, hauteur en mètres à l'échelle 1 de la fiche, teinte. */
const BETES: Record<string, Bete> = {
  loup: { real: 'wolf', h: 1.32 }, molosse: { real: 'dire-wolf', h: 1.35 }, araignee: { real: 'giant-forest-spider', h: 0.8 }, mimic: { real: 'treasure-chest-mimic', h: 1.4 }, souche: { real: 'treant', h: 2.7 }, gelee: { ...SLIME, h: 1.1 }, gelette: { ...SLIME, h: 1.1 }, reine: { ...SLIME, h: 1.25, hue: 0xffc860 },
  ogre: { real: 'ogre', h: 3 }, griffon: { real: 'griffin', h: 2.1 }, hydre: { real: 'hydra', h: 2.9 }, dragonos: { real: 'bone-dragon', h: 2.7 },
};
const GEANTS: Record<string, { look: LookDef; as: Record<string, string> }> = {
  golem: { look: { char: 'Barbarian', real: 'stone-golem', scale: 1.3, head: 1 }, as: { slam: '2H_Melee_Attack_Chop', throw: 'Throw', roar: 'Taunt', die: 'Death_A' } },
  golemroi: { look: { char: 'Barbarian', real: 'stone-golem', scale: 1.3, head: 1, hue: 0xc09078 }, as: { slam: '2H_Melee_Attack_Chop', throw: 'Throw', roar: 'Taunt', die: 'Death_A' } },
  ciergeux: { look: { char: 'Knight', real: 'armored-knight', scale: 1, head: 1, hue: 0xffe8b8, teint: [0.45, 0.5, 1.4] }, as: { pique: '2H_Melee_Attack_Stab', cire: 'Spellcast_Raise', die: 'Death_A' } },
};
/** Corps d'homme qui répond aux gestes d'une ancienne créature. */
class Geant extends Model {
  private as: Record<string, string>;
  constructor(l: LookDef, as: Record<string, string>, u: CharUniforms) { super(l); this.as = as; void u; }
  private n(s: string): string { return this.as?.[s] ?? s; }
  base(s: string, o?: PlayOpts): void { super.base(this.n(s), o); } act(s: string, o?: PlayOpts & { upper?: boolean; time?: number }): number { return super.act(this.n(s), o); }
  windup(s: string, t: number): void { super.windup(this.n(s), t); } cock(s: string, t: number): void { super.cock(this.n(s), t); } strike(s: string, t: number): void { super.strike(this.n(s), t); }
}
/** Corps d'un ennemi qui n'est pas un personnage : réaliste si son modèle est là, sinon l'ancienne forme. */
export function corps(id: string, scale: number, goo: number, old: () => Actor): Actor {
  const G = GEANTS[id], B = BETES[id]; if (G && reel(G.look.real)) return new Geant({ ...G.look, scale: G.look.scale * scale }, G.as, undefined!);
  if (B) return creature({ ...B, h: B.h! * scale, hue: goo || B.hue }, old); return old();
}
const real = (l?: LookDef): string | undefined => l && (l.real ?? BASE[l.char]);
export const titleCast = (): string[] => ['hooded-rogue', 'armored-knight', 'wizard'];
/** Modèles à garder en mémoire dans un lieu : héros, récit, ennemis et gardien. */
export function cast(R: Run, foes: string[], boss?: string): (string | undefined)[] {
  const s: (string | undefined)[] = [BASE[HEROES[R.hero].char]]; if (R.story) { for (const k of Object.keys(CAST)) s.push(real(CAST[k].look)); if (R.story.zone === 'lumignon' || R.story.zone === 'pays') s.push(...CORPS_REELS, ...['poule', 'canard', 'chien', 'chat', 'mouton', ...(R.story.zone === 'pays' ? ['vache', 'cheval', 'cerf', 'lapin', 'ane', 'biche', 'renard', 'sanglier', 'ours'] : [])].map(k => RACES[k].real)); } else s.push('barbarian', 'hooded-rogue', 'skeleton-warrior', 'goblin');
  for (const f of [...foes, ...(boss ? [boss] : []), ...(R.story?.zone === 'pays' ? ['ogre', 'griffon', 'hydre', 'dragonos'] : [])]) { s.push(real(FOES[f]?.look), BETES[f]?.real, GEANTS[f]?.look.real); if (FOES[f]?.twin) s.push(real(FOES[FOES[f].twin!]?.look)); if (f === 'gelee') s.push('slime'); } return s;
}
