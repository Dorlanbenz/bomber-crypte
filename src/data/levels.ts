import type { DungeonParams } from '../core/dungeon.ts';
import type { Grade } from '../render/engine.ts';
import type { OutDef } from '../render/outdoor.ts';

export type HazardKind = 'water' | 'poison' | 'lava' | 'deep' | 'void';
export interface Deco { from: 'decor' | 'props'; name: string; scale: number; w: number; r: number; light?: [number, number, number, number]; y?: number; flame?: number; }

export interface LevelDef {
  name: string; tag: string; intro: string;
  wall: string; floor: string; wallTint: number; floorTint: number; wallScale: number; floorScale: number; floorRough: number;
  params: DungeonParams;
  sun: [number, number]; sky: [number, number, number]; fog: number; fogH: number; rim: number; env: number;
  torch: [number, number]; flame: [number, number]; hero: number; sight: number; grade: Grade;
  hazard: HazardKind; hazardDmg: number;
  deco: Deco[]; banner: string;
  foes: readonly (readonly [string, number])[]; perRoom: [number, number]; power: number;
  boss: string; root: number; scale: number[]; tempo: number;
  /** Lieu à ciel ouvert : arbres au lieu des murs. */
  /** Force de la lanterne du héros (15 par défaut). */ heroK?: number; out?: OutDef;
}

const vases: Deco[] = [
  { from: 'decor', name: 'brass_vase_02', scale: 2, w: 1, r: 0.3 },
];

export const LEVELS: LevelDef[] = [
  {
    name: 'Les Caves de l’IUT', tag: 'Niveau I', intro: 'Sous la salle machine, une trappe que personne n’avait jamais ouverte.',
    wall: 'mossy_stone_wall', floor: 'monastery_stone_floor', wallTint: 0xc9c2b4, floorTint: 0xb9b0a2, wallScale: 4, floorScale: 5, floorRough: 0.85,
    params: { rooms: 9, size: 50, hazard: 0.35, chests: 5, sockets: 1, traps: 0, kinds: ['treasure', 'cell', 'bomber', 'arena'] },
    sun: [0x8fb0e8, 1.1], sky: [0x53688c, 0x1c1612, 0.62], fog: 0x1a2634, fogH: 0.35, rim: 0x7fa6e0, env: 0.14,
    torch: [0xff8a3a, 34], flame: [0xffc25a, 0xff4a10], hero: 0xffd2a0, sight: 27,
    grade: { exposure: 1.18, tint: 0xfff4e4, shadow: 0xb8cbea, sat: 1.05, vignette: 1, bloom: 0.1 },
    hazard: 'water', hazardDmg: 0, banner: 'banner_patternA_blue',
    deco: [{ from: 'decor', name: 'wine_barrel_01', scale: 1.5, w: 3, r: 0.6 }, { from: 'props', name: 'keg', scale: 0.8, w: 2, r: 0.85 }, { from: 'props', name: 'crates_stacked', scale: 0.8, w: 2, r: 0.9 },
      { from: 'decor', name: 'root_cluster_01', scale: 0.62, w: 2, r: 0 }, { from: 'props', name: 'shelf_small_candles', scale: 0.9, w: 1, r: 0.3, y: 1.4, light: [0xffa050, 9, 6, 1.9] },
      { from: 'props', name: 'candle_triple', scale: 0.8, w: 2, r: 0.2, light: [0xffa050, 9, 6, 0.9] }, { from: 'props', name: 'table_medium', scale: 0.8, w: 1, r: 0.8 }],
    foes: [['minion', 6], ['archer', 2], ['bomber', 1.4], ['gelee', 1.6]], perRoom: [3, 5], power: 1,
    boss: 'capitaine', root: 110, scale: [0, 2, 3, 5, 7, 8, 10], tempo: 66,
  },
  {
    name: 'Les Catacombes', tag: 'Niveau II', intro: 'La brume garde les morts éveillés. Le Fossoyeur, lui, ne dort jamais.',
    wall: 'castle_wall_slates', floor: 'stone_tiles_02', wallTint: 0xb4b2a6, floorTint: 0xa6a89c, wallScale: 4, floorScale: 4.5, floorRough: 0.9,
    params: { rooms: 11, size: 56, hazard: 0.6, chests: 6, sockets: 2, traps: 1, kinds: ['treasure', 'trial', 'shop', 'bomber', 'shrine', 'arena'] },
    sun: [0xb4d8c4, 1.0], sky: [0x55685f, 0x1c1a14, 0.6], fog: 0x1e2d2c, fogH: 0.42, rim: 0x9ad0c4, env: 0.12,
    torch: [0xffa860, 34], flame: [0xffe0a0, 0xff6a20], hero: 0xffe2b8, sight: 24,
    grade: { exposure: 1.2, tint: 0xfff8ea, shadow: 0xc0d4d2, sat: 0.92, vignette: 1.1, bloom: 0.12 },
    hazard: 'poison', hazardDmg: 5, banner: 'banner_patternB_green',
    deco: [{ from: 'decor', name: 'gothic_statue', scale: 1.25, w: 3, r: 0.8 }, { from: 'decor', name: 'rock_07', scale: 4, w: 2, r: 0.4 }, { from: 'props', name: 'candle_melted', scale: 0.8, w: 3, r: 0.15, light: [0xffb060, 9, 6, 0.8] },
      { from: 'decor', name: 'root_cluster_01', scale: 0.7, w: 2, r: 0 }, { from: 'props', name: 'sword_shield_broken', scale: 0.8, w: 1, r: 0.3, y: 0.7 }, { from: 'decor', name: 'marble_bust_01', scale: 2.6, w: 1.5, r: 0.4 }],
    foes: [['minion', 5], ['warrior', 2.4], ['archer', 2], ['ghost', 2], ['bomber', 1], ['araignee', 2.2]], perRoom: [4, 6], power: 1.35,
    boss: 'fossoyeur', root: 98, scale: [0, 1, 3, 5, 6, 8, 10], tempo: 58,
  },
  {
    name: 'Les Forges Englouties', tag: 'Niveau III', intro: 'On y coulait des canons. Quelque chose continue de frapper l’enclume.',
    wall: 'rock_wall_10', floor: 'volcanic_rock_tiles', wallTint: 0xb39c8c, floorTint: 0xa89a90, wallScale: 5, floorScale: 4.5, floorRough: 0.8,
    params: { rooms: 12, size: 58, hazard: 0.9, chests: 6, sockets: 2, traps: 2, kinds: ['puzzle', 'cell', 'shop', 'treasure', 'arena', 'shrine', 'bomber'] },
    sun: [0xc8b8d8, 1.05], sky: [0x86706a, 0x4a2412, 0.8], fog: 0x402012, fogH: 0.26, rim: 0xff9058, env: 0.12,
    torch: [0xff9048, 42], flame: [0xffd070, 0xff3000], hero: 0xffd0a0, sight: 26,
    grade: { exposure: 1.3, tint: 0xfff0e2, shadow: 0xccbcc6, sat: 0.95, vignette: 1.05, bloom: 0.13 },
    hazard: 'lava', hazardDmg: 14, banner: 'banner_patternA_red',
    deco: [{ from: 'decor', name: 'boulder_01', scale: 1.1, w: 3, r: 0.9 }, { from: 'decor', name: 'stone_fire_pit', scale: 1.15, w: 3, r: 0.85, light: [0xff6a22, 26, 10, 1], flame: 1.3, y: 0.2 },
      { from: 'props', name: 'crates_stacked', scale: 0.8, w: 1, r: 0.9 }, { from: 'props', name: 'sword_shield_gold', scale: 0.8, w: 1.4, r: 0, y: 1.9 }, { from: 'decor', name: 'rock_07', scale: 5, w: 2, r: 0.5 }],
    foes: [['minion', 4], ['warrior', 3], ['bomber', 3], ['assassin', 2], ['golem', 0.8], ['mage', 1.2], ['gelee', 1.8], ['araignee', 1.2]], perRoom: [4, 6], power: 1.8,
    boss: 'golemroi', root: 87, scale: [0, 1, 4, 5, 7, 8, 11], tempo: 84,
  },
  {
    name: 'La Bibliothèque Noyée', tag: 'Niveau IV', intro: 'Les livres ont bu l’eau noire. L’Archiviste corrige encore les copies.',
    wall: 'stone_brick_wall_001', floor: 'large_floor_tiles_02', wallTint: 0x9fb0cc, floorTint: 0x8fa0bc, wallScale: 4, floorScale: 5, floorRough: 0.62,
    params: { rooms: 12, size: 58, hazard: 0.85, chests: 7, sockets: 3, traps: 2, kinds: ['trial', 'puzzle', 'shop', 'treasure', 'bomber', 'shrine', 'trap'] },
    sun: [0xa8bcf0, 1.05], sky: [0x54628c, 0x1c1a20, 0.6], fog: 0x202c50, fogH: 0.3, rim: 0x9ab4ff, env: 0.22,
    torch: [0xffb468, 24], flame: [0xffe6b0, 0xff7a28], hero: 0xffe0c0, sight: 26,
    grade: { exposure: 1.2, tint: 0xf2f4ff, shadow: 0xb0bcec, sat: 0.96, vignette: 1.05, bloom: 0.13 },
    hazard: 'deep', hazardDmg: 0, banner: 'banner_patternA_blue',
    deco: [{ from: 'decor', name: 'wooden_bookshelf_worn', scale: 1.35, w: 7, r: 0.75 }, { from: 'decor', name: 'gothic_coffee_table', scale: 1.15, w: 1.5, r: 0.8 }, { from: 'decor', name: 'marble_bust_01', scale: 2.8, w: 2, r: 0.4 },
      { from: 'decor', name: 'brass_candleholders', scale: 1.4, w: 2, r: 0.5, light: [0xffb060, 14, 7, 1.3] }, { from: 'decor', name: 'book_encyclopedia_set_01', scale: 1.9, w: 1.5, r: 0.3 }],
    foes: [['mage', 3], ['assassin', 3], ['warrior', 3], ['ghost', 2.4], ['archer', 2.4], ['minion', 2], ['araignee', 1.8]], perRoom: [5, 7], power: 2.35,
    boss: 'archiviste', root: 103, scale: [0, 2, 3, 6, 7, 9, 11], tempo: 72,
  },
  {
    name: 'La Salle du Trône', tag: 'Niveau V', intro: 'Tous les fantômes sortaient d’ici. Il est temps de débrancher le roi.',
    wall: 'medieval_blocks_03', floor: 'slab_tiles', wallTint: 0xb0a490, floorTint: 0x9a8f80, wallScale: 4, floorScale: 4, floorRough: 0.66,
    params: { rooms: 10, size: 58, hazard: 0.6, chests: 6, sockets: 3, traps: 2, finalBoss: true, kinds: ['cell', 'shop', 'trial', 'treasure', 'arena', 'shrine'] },
    sun: [0xffdca8, 1.05], sky: [0x84709a, 0x2c1e12, 0.78], fog: 0x33204a, fogH: 0.45, rim: 0xffcf80, env: 0.24,
    torch: [0xffb050, 44], flame: [0xffe6a0, 0xff7a10], hero: 0xffdcb0, sight: 27,
    grade: { exposure: 1.3, tint: 0xfff0d6, shadow: 0xc0a8e0, sat: 1.04, vignette: 1.1, bloom: 0.13 },
    hazard: 'void', hazardDmg: 12, banner: 'banner_patternC_yellow',
    deco: [{ from: 'decor', name: 'gothic_statue', scale: 1.5, w: 4, r: 0.9 }, { from: 'decor', name: 'brass_candleholders', scale: 1.5, w: 3, r: 0.5, light: [0xffb060, 14, 7, 1.3] }, { from: 'decor', name: 'marble_bust_01', scale: 2.9, w: 2, r: 0.4 },
      { from: 'props', name: 'sword_shield_gold', scale: 0.9, w: 2, r: 0, y: 1.9 }, ...vases],
    foes: [['warrior', 4], ['assassin', 3], ['mage', 2.6], ['ghost', 2.4], ['golem', 1.2], ['archer', 2.4], ['bomber', 2], ['gelee', 1.6]], perRoom: [5, 8], power: 3,
    boss: 'roi', root: 82, scale: [0, 1, 3, 5, 7, 8, 10], tempo: 76,
  },
];
