/**
 * The garage. Every car is a recipe: side profiles [z, y] in voxels
 * (z = 0 is the rear end, y = 0 is the ground) plus decals for lights and grilles.
 * To add a car, just add an entry to CATALOG.
 */

export const M = {
  body: 1, second: 2, glass: 3, black: 4, tire: 5, rim: 6, tail: 7, head: 8,
  plate: 9, orange: 10, chrome: 11, exhaust: 12, seat: 13, white: 14, seam: 15,
} as const;

export type Profile = [z: number, y: number][];
/** c: circle [x, y, radius] · r: rectangle [x0, y0, x1, y1]. Mirrored on both sides. */
export type Decal = ['c', number, number, number, number] | ['r', number, number, number, number, number];

export interface CarShape {
  /** Half width and length */
  hw: number;
  len: number;
  /** Ground clearance */
  clear: number;
  body: Profile;
  /** Corner radius (seen from above) and top edge radius */
  round: number;
  edge: number;
  cabin?: { profile: Profile; base: number; top: number; pillarB: number };
  /** Convertible: cockpit opening between these z */
  open?: { z0: number; z1: number; screenZ: number; screenY: number };
  wheel: { r: number; w: number; rear: number; front: number; flare: number };
  /** Everything below this height uses the second colour */
  twoTone?: number;
  /** Racing stripes in the second colour, between these x */
  stripe?: [number, number];
  /** Roof in the second colour */
  darkRoof?: boolean;
  wings?: { z0: number; z1: number; y: number; h: number; hw: number; mat: number; post?: number; plate?: boolean; ends?: boolean }[];
  /** Straight line from the front wheels to the nose, for wedge-shaped cars */
  wedge?: boolean;
  /** Style of the wheels. Five spokes unless told otherwise */
  rims?: 'star' | 'six' | 'eight' | 'mesh' | 'holes' | 'turbine' | 'steel';
  /** Strakes, vents and stripes on the flanks: [z0, y0, z1, y1, material] */
  side?: [number, number, number, number, number][];
  rear: Decal[];
  front: Decal[];
}

export interface CarDef {
  id: string;
  name: string;
  tag: string;
  /** 0..5: unlocked by winning that many cups */
  tier: number;
  /** Prize for passing every test of that license instead: 0 = B, 1 = A, 2 = S */
  license?: number;
  /** SPORT and RACING versions: which one, and the id of the car they come from */
  version?: Version;
  base?: string;
  /** Figures of the real thing: km/h, seconds from 0 to 100 km/h and horsepower. Grip goes from 1 to 5 */
  stats: { top: number; sprint: number; power: number; grip: number };
  /** Where the engine sits and which wheels it drives: front-front, front-rear, mid-rear, rear-rear or all four */
  layout: 'FF' | 'FR' | 'MR' | 'RR' | '4WD';
  /** Kerb weight, and how much of it rests on the front wheels */
  mass: { kg: number; front: number };
  /** Extra grip from the wings at 300 km/h: 0.1 = 10 % */
  aero?: number;
  gears: number;
  /** Which synthesised engine it gets */
  engine: 'twin' | 'four' | 'five' | 'boxer' | 'flat6' | 'six' | 'v8' | 'v10' | 'v12' | 'rotary' | 'quad';
  turbo?: boolean;
  /** [main, second] */
  paints: [string, string][];
  rim?: string;
  shape: CarShape;
}

const PLATE: Decal = ['r', 0, 9, 5, 12, M.plate];

const CATALOG: CarDef[] = [
  {
    id: 'pelotilla',
    name: 'PEANUT 600',
    tag: 'Small, round and angry',
    tier: 0,
    stats: { top: 190, sprint: 9.0, power: 112, grip: 5 },
    layout: 'RR',
    mass: { kg: 600, front: 0.41 },
    gears: 4,
    engine: 'twin',
    paints: [['#8fd3d1', '#f3ead2'], ['#f2e6c4', '#c94f3d'], ['#e2574c', '#f3ead2']],
    shape: {
      hw: 21, len: 60, clear: 4, round: 8, edge: 5,
      body: [[0, 15], [3, 20], [9, 24], [48, 24], [56, 21], [60, 15]],
      cabin: { profile: [[3, 22], [13, 37], [20, 39], [38, 39], [50, 23]], base: 18, top: 15, pillarB: 27 },
      wheel: { r: 8, w: 6, rear: 13, front: 47, flare: 1 },
      rims: 'steel',
      rear: [
        ['r', 0, 16, 9, 16, M.black], ['r', 0, 18, 9, 18, M.black], ['r', 0, 20, 8, 20, M.black],
        ['r', 0, 7, 19, 8, M.chrome], PLATE, ['c', 15, 15, 2.6, M.tail], ['r', 14, 18, 16, 19, M.orange],
        ['r', 9, 4, 10, 5, M.exhaust],
      ],
      front: [['c', 14, 17, 3.6, M.head], ['r', 0, 7, 19, 8, M.chrome], ['r', 0, 15, 5, 15, M.chrome]],
    },
  },
  {
    id: 'mixta',
    name: 'MIA ROADSTER',
    tag: 'No roof, no worries',
    tier: 0,
    stats: { top: 197, sprint: 8.7, power: 131, grip: 4 },
    layout: 'FR',
    mass: { kg: 990, front: 0.51 },
    gears: 5,
    engine: 'four',
    paints: [['#e0332e', '#26232e'], ['#2f9e6b', '#c99a5b'], ['#3a78d8', '#26232e']],
    shape: {
      hw: 25, len: 72, clear: 4, round: 8, edge: 4,
      body: [[0, 18], [4, 22], [26, 23], [58, 22], [68, 18], [72, 12]],
      open: { z0: 21, z1: 42, screenZ: 44, screenY: 34 },
      wheel: { r: 9, w: 7, rear: 15, front: 57, flare: 1 },
      rims: 'star',
      rear: [
        ['r', 12, 12, 22, 18, M.black], ['r', 13, 13, 21, 17, M.tail], ['r', 18, 13, 21, 15, M.orange], ['r', 13, 13, 14, 14, M.white],
        PLATE, ['r', 0, 6, 22, 6, M.black], ['r', 13, 4, 15, 5, M.exhaust],
      ],
      front: [['r', 0, 6, 10, 9, M.black], ['r', 13, 15, 19, 17, M.head], ['r', 14, 9, 19, 10, M.orange]],
    },
  },
  {
    id: 'tofu',
    name: 'TOFU 86',
    tag: 'Delivers at night. Always sideways',
    tier: 0,
    stats: { top: 195, sprint: 8.5, power: 130, grip: 5 },
    layout: 'FR',
    mass: { kg: 940, front: 0.53 },
    gears: 5,
    engine: 'four',
    paints: [['#f4f1ea', '#2a2733'], ['#e2574c', '#2a2733'], ['#f2b632', '#2a2733']],
    shape: {
      hw: 25, len: 78, clear: 4, round: 3, edge: 2, twoTone: 13,
      body: [[0, 23], [6, 24], [50, 24], [76, 20], [78, 14]],
      cabin: { profile: [[2, 24], [18, 38], [24, 40], [42, 40], [56, 24]], base: 23, top: 17, pillarB: 34 },
      wheel: { r: 9, w: 7, rear: 17, front: 62, flare: 0 },
      wings: [{ z0: 1, z1: 5, y: 25, h: 2, hw: 21, mat: M.second }],
      rims: 'eight',
      rear: [
        ['r', 0, 15, 22, 21, M.black], ['r', 11, 16, 21, 20, M.tail], ['r', 18, 16, 21, 17, M.orange],
        ['r', 11, 16, 12, 17, M.white], ['r', 0, 16, 5, 19, M.plate], ['r', 14, 4, 16, 5, M.exhaust],
      ],
      front: [['r', 0, 15, 11, 18, M.black], ['r', 13, 14, 22, 18, M.head], ['r', 13, 8, 20, 9, M.orange]],
    },
  },
  {
    id: 'rotativa',
    name: 'ROTARY 7',
    tag: 'No pistons, no regrets',
    tier: 2,
    stats: { top: 250, sprint: 5.3, power: 255, grip: 4 },
    layout: 'FR',
    mass: { kg: 1280, front: 0.5 },
    gears: 5,
    engine: 'rotary',
    turbo: true,
    paints: [['#1fd655', '#1f1c26'], ['#ffce2b', '#1f1c26'], ['#e3324a', '#1f1c26']],
    shape: {
      hw: 27, len: 80, clear: 3, round: 8, edge: 5,
      body: [[0, 20], [5, 24], [22, 25], [54, 24], [70, 20], [78, 14], [80, 9]],
      cabin: { profile: [[6, 24], [24, 37], [32, 39], [42, 38], [60, 23]], base: 21, top: 15, pillarB: 27 },
      wheel: { r: 10, w: 9, rear: 17, front: 62, flare: 2 },
      wings: [{ z0: -1, z1: 6, y: 32, h: 2, hw: 23, mat: M.body, post: 18 }],
      rims: 'star',
      side: [[47, 14, 48, 18, M.black]],
      rear: [
        ['r', 0, 14, 23, 19, M.black], ['c', 19, 16.5, 2.6, M.tail], ['c', 13, 16.5, 2.2, M.tail],
        ['r', 21, 14, 23, 15, M.orange], ['r', 0, 9, 5, 12, M.plate], ['r', 0, 4, 20, 6, M.black],
        ['c', 14, 6, 2.6, M.exhaust],
      ],
      front: [['r', 0, 5, 12, 9, M.black], ['c', 19, 11, 2.4, M.head], ['r', 15, 6, 22, 7, M.black], ['r', 22, 10, 24, 11, M.orange]],
    },
  },
  {
    id: 'nueveonce',
    name: 'NINE ELEVENTY',
    tag: 'Engine in the back, you in front',
    tier: 2,
    stats: { top: 290, sprint: 4.3, power: 408, grip: 3 },
    layout: '4WD',
    mass: { kg: 1500, front: 0.4 },
    aero: 0.02,
    gears: 5,
    engine: 'flat6',
    turbo: true,
    paints: [['#f5b81f', '#26232e'], ['#d9d6e0', '#26232e'], ['#3aa46a', '#26232e']],
    shape: {
      hw: 26, len: 76, clear: 4, round: 8, edge: 5,
      body: [[0, 15], [4, 19], [12, 24], [54, 23], [66, 21], [73, 15], [76, 10]],
      cabin: { profile: [[5, 20], [22, 36], [30, 39], [42, 39], [57, 22]], base: 20, top: 15, pillarB: 34 },
      wheel: { r: 9, w: 8, rear: 15, front: 60, flare: 2 },
      wings: [
        { z0: -3, z1: 12, y: 24, h: 2, hw: 20, mat: M.second },
        { z0: -4, z1: -1, y: 26, h: 1, hw: 20, mat: M.second },
      ],
      rims: 'star',
      side: [[30, 7, 45, 8, M.second]],
      rear: [
        ['r', 0, 14, 23, 18, M.tail], ['r', 18, 14, 23, 15, M.orange], ['r', 0, 10, 24, 12, M.second],
        PLATE, ['r', 9, 4, 12, 5, M.exhaust],
      ],
      front: [['c', 19, 17, 4, M.head], ['r', 0, 8, 22, 9, M.second], ['r', 15, 10, 21, 11, M.orange]],
    },
  },
  {
    id: 'godzilo',
    name: 'GOJIRA R',
    tag: 'Four round lights, long gone',
    tier: 3,
    stats: { top: 265, sprint: 4.7, power: 330, grip: 4 },
    layout: '4WD',
    mass: { kg: 1540, front: 0.55 },
    aero: 0.03,
    gears: 6,
    engine: 'six',
    turbo: true,
    paints: [['#2f62d9', '#26232e'], ['#c9ccd6', '#26232e'], ['#7a3fc4', '#26232e']],
    shape: {
      hw: 27, len: 82, clear: 4, round: 3, edge: 2,
      body: [[0, 24], [4, 25], [56, 25], [79, 20], [82, 14]],
      cabin: { profile: [[12, 25], [25, 39], [30, 40], [46, 40], [60, 25]], base: 24, top: 18, pillarB: 37 },
      wheel: { r: 10, w: 8, rear: 17, front: 65, flare: 1 },
      wings: [{ z0: 0, z1: 6, y: 34, h: 2, hw: 25, mat: M.body, post: 19 }],
      rims: 'six',
      rear: [
        ['c', 21, 19, 4.6, M.black], ['c', 12, 19, 4, M.black], ['c', 21, 19, 3.6, M.tail], ['c', 12, 19, 3, M.tail], ['c', 21, 19, 1, M.white],
        PLATE, ['r', 0, 5, 20, 7, M.black], ['c', 15, 6, 2.4, M.exhaust],
      ],
      front: [['r', 0, 6, 17, 11, M.black], ['r', 14, 15, 24, 18, M.head], ['r', 0, 15, 11, 17, M.black]],
    },
  },
  {
    id: 'cuarentona',
    name: 'THE FORTY',
    tag: 'Pure Italian nerve from the 80s',
    tier: 3,
    stats: { top: 324, sprint: 4.1, power: 478, grip: 3 },
    layout: 'MR',
    mass: { kg: 1235, front: 0.42 },
    aero: 0.06,
    gears: 5,
    engine: 'v8',
    turbo: true,
    paints: [['#e3261f', '#1f1c26'], ['#f5c81f', '#1f1c26'], ['#f4f1ea', '#1f1c26']],
    shape: {
      hw: 29, len: 80, clear: 3, round: 3, edge: 2,
      body: [[0, 24], [22, 25], [50, 24], [68, 21], [77, 13], [80, 8]],
      cabin: { profile: [[14, 25], [30, 35], [36, 36], [44, 36], [62, 20]], base: 23, top: 16, pillarB: 34 },
      wheel: { r: 10, w: 9, rear: 17, front: 63, flare: 0 },
      wings: [{ z0: 0, z1: 8, y: 33, h: 2, hw: 28, mat: M.body, plate: true }],
      rims: 'star', wedge: true,
      side: [[32, 17, 48, 17, M.black], [32, 9, 36, 14, M.black]],
      rear: [
        ['r', 0, 12, 27, 21, M.black], ['c', 23, 17, 3.2, M.tail], ['c', 15, 17, 3.2, M.tail],
        ['c', 15, 17, 1, M.orange], ['r', 0, 14, 5, 17, M.plate], ['r', 0, 5, 24, 7, M.black],
        ['c', 4, 6, 1.6, M.exhaust], ['r', 0, 5, 0, 7, M.exhaust],
      ],
      front: [['r', 0, 4, 12, 7, M.black], ['r', 13, 8, 27, 12, M.black], ['r', 14, 9, 20, 11, M.head], ['r', 22, 9, 26, 11, M.orange], ['r', 4, 15, 9, 16, M.black]],
    },
  },
  {
    id: 'delta',
    name: 'DELTA FORCE',
    tag: 'A shopping trolley that won rallies',
    tier: 1,
    stats: { top: 220, sprint: 5.7, power: 215, grip: 5 },
    layout: '4WD',
    mass: { kg: 1340, front: 0.57 },
    gears: 5,
    engine: 'four',
    turbo: true,
    paints: [['#d8232a', '#1f1c26'], ['#f4f1ea', '#1f1c26'], ['#23479e', '#1f1c26']],
    rim: '#eceaf2',
    shape: {
      hw: 25, len: 72, clear: 4, round: 2, edge: 2,
      body: [[0, 24], [4, 25], [46, 25], [69, 22], [72, 15]],
      cabin: { profile: [[0, 25], [8, 37], [14, 39], [38, 39], [51, 25]], base: 23, top: 18, pillarB: 29 },
      wheel: { r: 10, w: 8, rear: 15, front: 57, flare: 2 },
      wings: [{ z0: 2, z1: 9, y: 42, h: 2, hw: 17, mat: M.body }],
      rims: 'six',
      rear: [
        ['r', 14, 15, 23, 21, M.black], ['r', 15, 16, 22, 20, M.tail], ['r', 19, 16, 22, 17, M.orange],
        ['r', 0, 15, 5, 18, M.plate], ['r', 0, 6, 24, 10, M.black], ['c', 14, 5, 1.8, M.exhaust],
      ],
      front: [
        ['r', 0, 13, 24, 20, M.black], ['c', 20, 16.5, 3, M.head], ['c', 13, 16.5, 2.6, M.head],
        ['r', 0, 5, 18, 9, M.black], ['r', 2, 16, 5, 17, M.chrome],
      ],
    },
  },
  {
    id: 't16',
    name: 'TWO-OH-FIVE T',
    tag: 'Engine where the shopping goes',
    tier: 1,
    stats: { top: 210, sprint: 6.0, power: 200, grip: 3 },
    layout: '4WD',
    mass: { kg: 1145, front: 0.43 },
    gears: 5,
    engine: 'four',
    turbo: true,
    paints: [['#c9ccd6', '#26232e'], ['#f4f1ea', '#d8232a'], ['#e3b423', '#26232e']],
    shape: {
      hw: 27, len: 66, clear: 4, round: 4, edge: 3,
      body: [[0, 23], [5, 25], [40, 25], [62, 20], [66, 13]],
      cabin: { profile: [[0, 25], [9, 37], [15, 39], [33, 39], [48, 25]], base: 21, top: 16, pillarB: 25 },
      wheel: { r: 10, w: 9, rear: 15, front: 52, flare: 1 },
      wings: [{ z0: 2, z1: 8, y: 42, h: 2, hw: 15, mat: M.second }],
      rims: 'turbine',
      side: [[28, 18, 33, 21, M.black], [30, 12, 38, 12, M.second]],
      rear: [
        ['r', 0, 14, 24, 20, M.black], ['r', 15, 15, 23, 19, M.tail], ['r', 21, 15, 23, 19, M.orange],
        ['r', 0, 15, 5, 18, M.plate], ['r', 0, 22, 14, 22, M.second], ['r', 0, 5, 20, 8, M.black], ['c', 11, 6, 1.8, M.exhaust],
      ],
      front: [['r', 0, 14, 12, 17, M.black], ['r', 14, 13, 23, 18, M.head], ['r', 0, 5, 20, 9, M.black]],
    },
  },
  {
    id: 'm3',
    name: 'EMM THREE',
    tag: 'Boxy, polite, unbeatable in bends',
    tier: 0,
    stats: { top: 235, sprint: 6.7, power: 200, grip: 4 },
    layout: 'FR',
    mass: { kg: 1200, front: 0.53 },
    aero: 0.01,
    gears: 5,
    engine: 'four',
    paints: [['#f1efe8', '#26232e'], ['#d8232a', '#26232e'], ['#2b2f3f', '#26232e']],
    shape: {
      hw: 26, len: 78, clear: 4, round: 2, edge: 2,
      body: [[0, 24], [16, 25], [54, 25], [75, 22], [78, 15]],
      cabin: { profile: [[12, 25], [21, 37], [26, 39], [45, 39], [56, 25]], base: 23, top: 18, pillarB: 35 },
      wheel: { r: 10, w: 8, rear: 17, front: 62, flare: 1.5 },
      wings: [{ z0: 0, z1: 5, y: 30, h: 2, hw: 22, mat: M.body, post: 19 }],
      rims: 'mesh',
      rear: [
        ['r', 12, 14, 24, 20, M.black], ['r', 13, 15, 23, 19, M.tail], ['r', 19, 18, 23, 19, M.orange],
        ['r', 13, 15, 15, 16, M.white], ['r', 0, 14, 6, 17, M.plate], ['r', 0, 6, 25, 9, M.black], ['r', 13, 4, 16, 5, M.exhaust],
      ],
      front: [
        ['r', 0, 13, 24, 19, M.black], ['c', 20, 16, 2.7, M.head], ['c', 13, 16, 2.5, M.head],
        ['r', 0, 14, 3, 19, M.chrome], ['r', 1, 15, 2, 18, M.black], ['r', 0, 5, 18, 8, M.black],
      ],
    },
  },
  {
    id: 'impreza',
    name: 'IMPRESSO WR',
    tag: 'Strong, blue and best served muddy',
    tier: 1,
    stats: { top: 248, sprint: 5.0, power: 280, grip: 4 },
    layout: '4WD',
    mass: { kg: 1250, front: 0.58 },
    aero: 0.01,
    gears: 5,
    engine: 'boxer',
    turbo: true,
    paints: [['#1f4fd0', '#26232e'], ['#f1efe8', '#26232e'], ['#c4c8d4', '#26232e']],
    rim: '#e8b23a',
    shape: {
      hw: 26, len: 78, clear: 4, round: 4, edge: 3,
      body: [[0, 24], [5, 25], [54, 25], [74, 20], [78, 13]],
      cabin: { profile: [[11, 25], [21, 37], [26, 39], [43, 39], [57, 25]], base: 23, top: 17, pillarB: 34 },
      wheel: { r: 10, w: 8, rear: 17, front: 61, flare: 1.5 },
      wings: [
        { z0: 0, z1: 6, y: 35, h: 2, hw: 24, mat: M.body, post: 17 },
        { z0: 55, z1: 62, y: 24, h: 4, hw: 6, mat: M.body },
      ],
      rear: [
        ['r', 13, 15, 24, 21, M.black], ['r', 14, 16, 23, 20, M.tail], ['r', 14, 16, 17, 18, M.orange],
        PLATE, ['r', 0, 5, 20, 7, M.black], ['c', 16, 6, 2.6, M.exhaust],
      ],
      front: [['r', 0, 14, 11, 17, M.black], ['r', 13, 14, 23, 18, M.head], ['r', 0, 5, 11, 10, M.black], ['c', 17, 8, 3.2, M.head]],
    },
  },
  {
    id: 'mustang',
    name: 'PONY 67',
    tag: 'Straight lines are its love language',
    tier: 1,
    stats: { top: 215, sprint: 6.5, power: 360, grip: 2 },
    layout: 'FR',
    mass: { kg: 1450, front: 0.56 },
    gears: 4,
    engine: 'v8',
    paints: [['#2456c9', '#f4f1ea'], ['#1f6b45', '#1f6b45'], ['#1f1c26', '#d9a63a']],
    shape: {
      hw: 27, len: 86, clear: 5, round: 3, edge: 3, stripe: [2, 6],
      body: [[0, 23], [3, 26], [22, 25], [60, 25], [83, 24], [86, 16]],
      cabin: { profile: [[5, 25], [28, 36], [34, 37], [46, 37], [59, 25]], base: 22, top: 17, pillarB: 34 },
      wheel: { r: 10, w: 8, rear: 19, front: 67, flare: 0.5 },
      rims: 'star',
      side: [[34, 7, 52, 8, M.second], [33, 16, 36, 21, M.black]],
      rear: [
        ['r', 0, 14, 23, 21, M.black], ['r', 11, 15, 13, 20, M.tail], ['r', 15, 15, 17, 20, M.tail],
        ['r', 19, 15, 21, 20, M.tail], ['c', 0, 17.5, 3, M.chrome], ['r', 0, 9, 25, 10, M.chrome],
        ['r', 0, 6, 5, 8, M.plate], ['r', 14, 4, 17, 5, M.exhaust],
      ],
      front: [['r', 0, 12, 16, 19, M.black], ['r', 0, 15, 3, 16, M.chrome], ['c', 21, 16, 3.4, M.head], ['r', 0, 9, 25, 10, M.chrome]],
    },
  },
  {
    id: 'nsx',
    name: 'NIMBLE X',
    tag: 'Everyday supercar. Even has a boot',
    tier: 2,
    stats: { top: 270, sprint: 5.5, power: 280, grip: 5 },
    layout: 'MR',
    mass: { kg: 1370, front: 0.42 },
    aero: 0.02,
    gears: 6,
    engine: 'six',
    paints: [['#e0282c', '#1f1c26'], ['#ffcf2e', '#1f1c26'], ['#e8e8f0', '#1f1c26']],
    shape: {
      hw: 27, len: 83, clear: 3, round: 6, edge: 4, darkRoof: true,
      body: [[0, 24], [6, 25], [28, 25], [52, 24], [72, 19], [81, 12], [83, 7]],
      cabin: { profile: [[19, 25], [32, 34], [37, 36], [48, 35], [64, 21]], base: 22, top: 15, pillarB: 36 },
      wheel: { r: 10, w: 9, rear: 18, front: 65, flare: 0.5 },
      wings: [{ z0: 0, z1: 5, y: 28, h: 2, hw: 26, mat: M.body, plate: true }],
      rims: 'star', wedge: true,
      side: [[33, 12, 36, 20, M.black]],
      rear: [
        ['r', 0, 13, 25, 20, M.black], ['r', 0, 15, 24, 18, M.tail], ['r', 19, 15, 24, 16, M.orange],
        ['r', 0, 8, 5, 11, M.plate], ['c', 10, 6, 1.8, M.exhaust], ['c', 14, 6, 1.8, M.exhaust],
      ],
      front: [['r', 0, 5, 14, 8, M.black], ['r', 15, 9, 24, 11, M.head], ['r', 21, 9, 24, 9, M.orange]],
    },
  },
  {
    id: 'supra',
    name: 'SOUP-RA',
    tag: 'More than you can afford, pal',
    tier: 2,
    stats: { top: 265, sprint: 4.9, power: 326, grip: 2 },
    layout: 'FR',
    mass: { kg: 1570, front: 0.53 },
    aero: 0.03,
    gears: 6,
    engine: 'six',
    turbo: true,
    paints: [['#ff7a1f', '#1f1c26'], ['#f4f1ea', '#1f1c26'], ['#3d3a4c', '#1f1c26']],
    shape: {
      hw: 27, len: 84, clear: 4, round: 8, edge: 5,
      body: [[0, 21], [5, 25], [22, 26], [56, 25], [73, 21], [81, 15], [84, 9]],
      cabin: { profile: [[7, 25], [27, 37], [34, 39], [45, 38], [62, 24]], base: 22, top: 15, pillarB: 34 },
      wheel: { r: 10, w: 9, rear: 18, front: 66, flare: 1 },
      wings: [{ z0: -2, z1: 5, y: 37, h: 2, hw: 24, mat: M.body, post: 22 }],
      rims: 'six',
      side: [[33, 10, 35, 14, M.black]],
      rear: [
        ['r', 9, 13, 24, 19, M.black], ['c', 21, 16, 2.6, M.tail], ['c', 16, 16, 2.4, M.tail], ['c', 11.5, 16, 1.6, M.orange],
        ['r', 0, 11, 5, 14, M.plate], ['r', 0, 5, 20, 7, M.black], ['c', 13, 6, 3, M.exhaust],
      ],
      front: [['r', 0, 5, 14, 10, M.black], ['r', 15, 12, 23, 15, M.head], ['r', 17, 6, 22, 8, M.black]],
    },
  },
  {
    id: 'countach',
    name: 'COUNT ACHOO',
    tag: 'Straight off your bedroom wall',
    tier: 3,
    stats: { top: 295, sprint: 4.9, power: 455, grip: 4 },
    layout: 'MR',
    mass: { kg: 1490, front: 0.42 },
    aero: 0.02,
    gears: 5,
    engine: 'v12',
    paints: [['#f4f1ea', '#1f1c26'], ['#e0282c', '#1f1c26'], ['#ffcf2e', '#1f1c26']],
    rim: '#d9b25a',
    shape: {
      hw: 29, len: 80, clear: 3, round: 2, edge: 2,
      body: [[0, 23], [6, 25], [26, 26], [48, 23], [77, 11], [80, 7]],
      cabin: { profile: [[16, 25], [32, 33], [37, 34], [45, 34], [66, 17]], base: 22, top: 14, pillarB: 34 },
      wheel: { r: 10, w: 10, rear: 17, front: 63, flare: 1 },
      wings: [{ z0: -3, z1: 6, y: 34, h: 2, hw: 28, mat: M.second, post: 13 }],
      rims: 'holes', wedge: true,
      side: [[33, 14, 42, 17, M.black]],
      rear: [
        ['r', 0, 12, 27, 20, M.black], ['r', 13, 14, 25, 18, M.tail], ['r', 21, 14, 25, 18, M.orange],
        ['r', 13, 14, 15, 15, M.white], ['r', 0, 14, 5, 17, M.plate], ['c', 6, 6, 1.7, M.exhaust], ['c', 10.5, 6, 1.7, M.exhaust],
      ],
      front: [['r', 0, 4, 22, 6, M.black], ['r', 15, 8, 25, 9, M.head], ['r', 21, 8, 25, 9, M.orange]],
    },
  },
  {
    id: 'viper',
    name: 'VIPERA V10',
    tag: 'Ten cylinders, zero patience',
    tier: 3,
    stats: { top: 298, sprint: 4.2, power: 450, grip: 1 },
    layout: 'FR',
    mass: { kg: 1490, front: 0.49 },
    gears: 6,
    engine: 'v10',
    paints: [['#1f3fb5', '#f4f1ea'], ['#d8232a', '#f4f1ea'], ['#26232e', '#d9d6e0']],
    shape: {
      hw: 29, len: 86, clear: 3, round: 8, edge: 6, stripe: [2, 7],
      body: [[0, 19], [5, 24], [24, 25], [60, 25], [77, 20], [84, 13], [86, 8]],
      cabin: { profile: [[9, 24], [22, 35], [28, 36], [36, 35], [50, 24]], base: 22, top: 15, pillarB: 27 },
      wheel: { r: 10, w: 10, rear: 17, front: 68, flare: 1 },
      rims: 'six',
      side: [[48, 9, 53, 17, M.black]],
      rear: [
        ['r', 13, 13, 25, 18, M.black], ['r', 14, 14, 24, 17, M.tail], ['r', 21, 14, 24, 15, M.orange],
        PLATE, ['r', 0, 4, 20, 6, M.black], ['c', 5, 5, 2, M.exhaust],
      ],
      front: [['r', 0, 5, 12, 10, M.black], ['r', 0, 7, 0, 10, M.chrome], ['r', 15, 13, 23, 16, M.head], ['c', 18, 7, 2, M.head]],
    },
  },
  {
    id: 'golfo',
    name: 'GOLFO GTI',
    tag: 'Invented the hot hatch. Will not shut up',
    tier: 0,
    stats: { top: 208, sprint: 7.9, power: 139, grip: 4 },
    layout: 'FF',
    mass: { kg: 960, front: 0.62 },
    gears: 5,
    engine: 'four',
    paints: [['#d8232a', '#1f1c26'], ['#f4f1ea', '#1f1c26'], ['#2f5d46', '#1f1c26']],
    shape: {
      hw: 25, len: 70, clear: 4, round: 3, edge: 3, twoTone: 9,
      body: [[0, 23], [4, 25], [46, 25], [67, 22], [70, 14]],
      cabin: { profile: [[0, 25], [7, 37], [13, 40], [38, 40], [51, 25]], base: 23, top: 18, pillarB: 29 },
      wheel: { r: 9, w: 7, rear: 15, front: 55, flare: 1 },
      rims: 'holes',
      rear: [
        ['r', 14, 15, 23, 21, M.black], ['r', 15, 16, 22, 20, M.tail], ['r', 15, 19, 22, 20, M.orange], ['r', 15, 16, 17, 17, M.white],
        ['r', 0, 15, 6, 18, M.plate], ['r', 0, 6, 24, 9, M.black], ['r', 12, 4, 14, 5, M.exhaust],
      ],
      front: [
        ['r', 0, 13, 23, 20, M.tail], ['r', 0, 14, 22, 19, M.black], ['c', 18, 16.5, 3.2, M.head], ['c', 10, 16.5, 2, M.head],
        ['c', 0, 16.5, 2, M.chrome], ['r', 0, 5, 20, 9, M.black],
      ],
    },
  },
  {
    id: 'cirvic',
    name: 'SIR VICK R',
    tag: 'Nothing happens until 6000 rpm',
    tier: 0,
    stats: { top: 225, sprint: 6.7, power: 185, grip: 4 },
    layout: 'FF',
    mass: { kg: 1070, front: 0.61 },
    gears: 5,
    engine: 'four',
    paints: [['#f7f5ee', '#1f1c26'], ['#ffce2b', '#1f1c26'], ['#26232e', '#d8232a']],
    rim: '#f4f1ea',
    shape: {
      hw: 25, len: 74, clear: 3, round: 7, edge: 4,
      body: [[0, 22], [4, 25], [48, 25], [68, 20], [74, 12]],
      cabin: { profile: [[0, 25], [8, 36], [15, 39], [36, 39], [54, 24]], base: 22, top: 16, pillarB: 29 },
      wheel: { r: 9.5, w: 7, rear: 16, front: 58, flare: 1 },
      wings: [{ z0: 0, z1: 7, y: 41, h: 2, hw: 17, mat: M.body }],
      rims: 'star',
      rear: [
        ['r', 16, 14, 24, 22, M.black], ['r', 17, 15, 23, 21, M.tail], ['r', 17, 17, 23, 18, M.orange],
        ['r', 0, 14, 6, 17, M.plate], ['r', 0, 20, 3, 21, M.tail], ['r', 0, 5, 20, 7, M.black], ['c', 14, 5, 2, M.exhaust],
      ],
      front: [['r', 0, 13, 9, 16, M.black], ['r', 0, 14, 2, 15, M.tail], ['r', 13, 13, 23, 17, M.head], ['r', 0, 4, 18, 9, M.black]],
    },
  },
  {
    id: 'cuatro',
    name: 'FOUR RINGS S1',
    tag: 'Five cylinders, four driven wheels',
    tier: 1,
    stats: { top: 248, sprint: 4.8, power: 306, grip: 4 },
    layout: '4WD',
    mass: { kg: 1305, front: 0.58 },
    aero: 0.02,
    gears: 5,
    engine: 'five',
    turbo: true,
    paints: [['#f4f1ea', '#d8232a'], ['#c62828', '#1f1c26'], ['#2f5d46', '#1f1c26']],
    rim: '#f4f1ea',
    shape: {
      hw: 27, len: 74, clear: 4, round: 2, edge: 2, twoTone: 10,
      body: [[0, 24], [5, 25], [48, 25], [71, 22], [74, 14]],
      cabin: { profile: [[5, 25], [16, 37], [21, 39], [38, 39], [50, 25]], base: 23, top: 17, pillarB: 29 },
      wheel: { r: 10, w: 9, rear: 16, front: 58, flare: 2.5 },
      wings: [{ z0: -2, z1: 6, y: 31, h: 2, hw: 23, mat: M.body, plate: true }],
      rims: 'eight',
      side: [[31, 16, 43, 17, M.second]],
      rear: [
        ['r', 0, 14, 25, 21, M.black], ['r', 13, 15, 24, 20, M.tail], ['r', 20, 15, 24, 17, M.orange], ['r', 13, 15, 15, 16, M.white],
        ['r', 0, 15, 6, 18, M.plate], ['r', 0, 5, 22, 8, M.black], ['c', 15, 5, 2.2, M.exhaust],
      ],
      front: [
        ['r', 0, 12, 24, 20, M.black], ['r', 13, 13, 23, 19, M.head], ['c', 1.5, 16, 1.5, M.chrome], ['c', 5, 16, 1.5, M.chrome],
        ['r', 0, 4, 20, 9, M.black], ['c', 14, 7, 2.4, M.head],
      ],
    },
  },
  {
    id: 'evo',
    name: 'EVOLOTION VI',
    tag: 'Every year a bigger wing',
    tier: 1,
    stats: { top: 240, sprint: 4.9, power: 280, grip: 5 },
    layout: '4WD',
    mass: { kg: 1360, front: 0.6 },
    aero: 0.02,
    gears: 5,
    engine: 'four',
    turbo: true,
    paints: [['#d8232a', '#f4f1ea'], ['#f4f1ea', '#26232e'], ['#2456c9', '#26232e']],
    rim: '#f4f1ea',
    shape: {
      hw: 26, len: 79, clear: 3, round: 3, edge: 2,
      body: [[0, 24], [4, 25], [55, 25], [75, 21], [79, 13]],
      cabin: { profile: [[12, 25], [21, 37], [26, 39], [43, 39], [57, 25]], base: 23, top: 17, pillarB: 34 },
      wheel: { r: 10, w: 8, rear: 17, front: 62, flare: 2 },
      wings: [
        { z0: -2, z1: 5, y: 37, h: 2, hw: 24, mat: M.body, post: 21 },
        { z0: -1, z1: 3, y: 32, h: 1, hw: 20, mat: M.body },
      ],
      rims: 'eight',
      side: [[33, 11, 47, 13, M.second]],
      rear: [
        ['r', 10, 15, 24, 21, M.black], ['r', 11, 16, 23, 20, M.tail], ['c', 14, 18, 1.8, M.orange],
        ['r', 0, 14, 6, 17, M.plate], ['r', 0, 5, 20, 7, M.black], ['c', 16, 6, 2.8, M.exhaust],
      ],
      front: [['r', 0, 4, 19, 11, M.black], ['r', 0, 13, 9, 16, M.black], ['r', 12, 14, 24, 18, M.head], ['c', 21, 8, 2.6, M.head]],
    },
  },
  {
    id: 'testa',
    name: 'RED HEAD 512',
    tag: 'Cheese-grater doors, white suit required',
    tier: 2,
    stats: { top: 290, sprint: 5.3, power: 390, grip: 3 },
    layout: 'MR',
    mass: { kg: 1510, front: 0.41 },
    aero: 0.01,
    gears: 5,
    engine: 'v12',
    paints: [['#d8231f', '#1f1c26'], ['#f7f5ee', '#1f1c26'], ['#26232e', '#1f1c26']],
    shape: {
      hw: 30, len: 82, clear: 3, round: 3, edge: 3, twoTone: 8,
      body: [[0, 23], [5, 25], [26, 25], [50, 24], [74, 16], [82, 9]],
      cabin: { profile: [[15, 25], [31, 34], [36, 36], [45, 36], [62, 21]], base: 22, top: 15, pillarB: 34 },
      wheel: { r: 10, w: 10, rear: 18, front: 64, flare: 0.5 },
      rims: 'star', wedge: true,
      side: [[33, 11, 49, 11, M.black], [33, 13, 49, 13, M.black], [33, 15, 49, 15, M.black], [33, 17, 49, 17, M.black], [33, 19, 49, 19, M.black]],
      rear: [
        ['r', 0, 12, 28, 21, M.black], ['r', 14, 14, 26, 19, M.tail], ['r', 0, 14, 28, 14, M.second], ['r', 0, 16, 28, 16, M.second],
        ['r', 0, 18, 28, 18, M.second], ['r', 0, 8, 6, 11, M.plate], ['c', 11, 5, 1.8, M.exhaust], ['c', 15, 5, 1.8, M.exhaust],
      ],
      front: [['r', 0, 5, 27, 8, M.black], ['r', 0, 6, 17, 6, M.chrome], ['r', 19, 6, 23, 7, M.head], ['r', 24, 6, 27, 7, M.orange], ['r', 15, 16, 26, 16, M.black]],
    },
  },
  {
    id: 'cobra',
    name: 'KING COBRA 427',
    tag: 'Too much engine, not enough car',
    tier: 2,
    stats: { top: 265, sprint: 4.3, power: 425, grip: 1 },
    layout: 'FR',
    mass: { kg: 1070, front: 0.48 },
    gears: 4,
    engine: 'v8',
    paints: [['#1f3f9e', '#f4f1ea'], ['#c62828', '#f4f1ea'], ['#1d4a38', '#ffce2b']],
    shape: {
      hw: 26, len: 74, clear: 4, round: 11, edge: 6, stripe: [2, 7],
      body: [[0, 17], [5, 22], [14, 25], [30, 23], [58, 24], [68, 20], [74, 12]],
      open: { z0: 22, z1: 40, screenZ: 42, screenY: 31 },
      wheel: { r: 10, w: 9, rear: 17, front: 58, flare: 3 },
      wings: [{ z0: 21, z1: 23, y: 27, h: 2, hw: 12, mat: M.chrome, post: 11 }],
      rims: 'mesh',
      side: [[41, 12, 44, 17, M.black]],
      rear: [
        ['c', 18, 15, 2.4, M.tail], ['c', 18, 10.5, 1.8, M.orange], ['r', 0, 11, 5, 14, M.plate],
        ['r', 15, 6, 17, 9, M.chrome], ['r', 0, 6, 4, 7, M.chrome],
      ],
      front: [['c', 0, 11, 7, M.black], ['r', 0, 9, 8, 13, M.black], ['c', 18, 16, 3.4, M.head], ['c', 18, 10, 1.8, M.orange], ['r', 8, 5, 10, 9, M.chrome]],
    },
  },
  {
    id: 'cuarenta',
    name: 'GEE TEE 40',
    tag: 'Forty inches tall, four wins in France',
    tier: 3,
    stats: { top: 330, sprint: 4.2, power: 485, grip: 3 },
    layout: 'MR',
    mass: { kg: 1090, front: 0.4 },
    aero: 0.02,
    gears: 5,
    engine: 'v8',
    paints: [['#8cc4e4', '#f47a20'], ['#26232e', '#d9d6e0'], ['#d8232a', '#f4f1ea']],
    rim: '#f47a20',
    shape: {
      hw: 28, len: 80, clear: 3, round: 6, edge: 5, stripe: [0, 5],
      body: [[0, 22], [6, 25], [24, 26], [46, 23], [64, 22], [75, 15], [80, 8]],
      cabin: { profile: [[14, 25], [30, 32], [36, 34], [45, 33], [58, 21]], base: 21, top: 14, pillarB: 34 },
      wheel: { r: 10, w: 10, rear: 18, front: 62, flare: 1.5 },
      wings: [{ z0: 0, z1: 3, y: 25, h: 2, hw: 23, mat: M.body }],
      rims: 'mesh',
      side: [[33, 6, 47, 8, M.second], [32, 15, 35, 20, M.black]],
      rear: [
        ['r', 0, 11, 25, 19, M.black], ['c', 20, 16, 2.4, M.tail], ['c', 14, 16, 1.8, M.orange], ['r', 7, 11, 11, 14, M.exhaust],
        ['r', 0, 6, 6, 9, M.plate],
      ],
      front: [['r', 0, 5, 12, 9, M.black], ['r', 16, 11, 24, 15, M.head], ['c', 20, 7, 1.8, M.head]],
    },
  },
  {
    id: 'efeuno',
    name: 'MAC FUN',
    tag: 'Three seats, gold in the engine bay',
    tier: 3,
    stats: { top: 386, sprint: 3.2, power: 627, grip: 3 },
    layout: 'MR',
    mass: { kg: 1140, front: 0.42 },
    aero: 0.04,
    gears: 6,
    engine: 'v12',
    paints: [['#c4c8d0', '#1f1c26'], ['#f47a20', '#1f1c26'], ['#26232e', '#1f1c26']],
    shape: {
      hw: 28, len: 81, clear: 3, round: 7, edge: 5,
      body: [[0, 21], [6, 25], [26, 26], [48, 24], [66, 19], [77, 12], [81, 7]],
      cabin: { profile: [[12, 25], [32, 35], [40, 38], [48, 36], [66, 19]], base: 21, top: 12, pillarB: 37 },
      wheel: { r: 10, w: 10, rear: 18, front: 64, flare: 1 },
      wings: [{ z0: 0, z1: 5, y: 26, h: 2, hw: 21, mat: M.body }],
      rims: 'star',
      side: [[33, 9, 38, 16, M.black]],
      rear: [
        ['r', 0, 11, 26, 19, M.black], ['c', 21, 16, 2.6, M.tail], ['c', 15, 16, 2.6, M.tail], ['c', 15, 16, 1, M.orange],
        ['r', 0, 13, 5, 16, M.plate], ['c', 3, 6, 1.8, M.exhaust], ['c', 7, 6, 1.8, M.exhaust],
      ],
      front: [['r', 0, 4, 6, 6, M.black], ['c', 14, 7, 3.4, M.black], ['r', 17, 10, 25, 13, M.head], ['r', 21, 13, 25, 16, M.head], ['r', 17, 14, 20, 14, M.black]],
    },
  },
  {
    id: 'clicka',
    name: 'C-L-CAPE GTR',
    tag: 'A race car with a glovebox',
    tier: 4,
    stats: { top: 320, sprint: 3.8, power: 612, grip: 5 },
    layout: 'MR',
    mass: { kg: 1440, front: 0.43 },
    aero: 0.14,
    gears: 6,
    engine: 'v12',
    paints: [['#c9ccd6', '#26232e'], ['#26232e', '#c9ccd6'], ['#1f3fb5', '#c9ccd6']],
    shape: {
      hw: 30, len: 88, clear: 2, round: 4, edge: 4, twoTone: 7,
      body: [[0, 22], [6, 24], [26, 24], [46, 21], [58, 22], [76, 18], [85, 12], [88, 6]],
      cabin: { profile: [[14, 24], [32, 33], [38, 35], [47, 34], [62, 20]], base: 20, top: 13, pillarB: 36 },
      wheel: { r: 10, w: 11, rear: 18, front: 68, flare: 1 },
      wings: [{ z0: -3, z1: 6, y: 34, h: 2, hw: 28, mat: M.second, post: 12 }],
      rims: 'mesh',
      side: [[33, 12, 37, 18, M.black]],
      rear: [
        ['r', 0, 11, 28, 19, M.black], ['r', 17, 13, 27, 18, M.tail], ['r', 17, 13, 27, 14, M.orange],
        ['r', 0, 12, 5, 15, M.plate], ['r', 0, 4, 22, 7, M.black], ['r', 9, 6, 13, 7, M.exhaust],
      ],
      front: [['r', 0, 9, 7, 14, M.black], ['r', 0, 11, 6, 11, M.chrome], ['c', 24, 14, 2.8, M.head], ['c', 18, 13, 2.2, M.head], ['r', 9, 4, 25, 7, M.black]],
    },
  },
  {
    id: 'geteuno',
    name: 'NINE-ONE-GONE GT1',
    tag: 'Road legal, technically',
    tier: 4,
    stats: { top: 308, sprint: 3.9, power: 544, grip: 5 },
    layout: 'MR',
    mass: { kg: 1250, front: 0.42 },
    aero: 0.14,
    gears: 6,
    engine: 'flat6',
    turbo: true,
    paints: [['#f4f1ea', '#d8232a'], ['#c9ccd6', '#26232e'], ['#1f3fb5', '#f4f1ea']],
    shape: {
      hw: 30, len: 88, clear: 2, round: 7, edge: 5, stripe: [0, 4],
      body: [[0, 20], [5, 24], [28, 25], [48, 22], [66, 22], [78, 17], [86, 11], [88, 7]],
      cabin: { profile: [[12, 24], [34, 35], [40, 37], [49, 36], [64, 21]], base: 21, top: 14, pillarB: 38 },
      wheel: { r: 10, w: 11, rear: 18, front: 67, flare: 1 },
      wings: [{ z0: -4, z1: 4, y: 32, h: 2, hw: 27, mat: M.body, post: 14 }],
      rims: 'mesh',
      side: [[34, 13, 51, 15, M.second]],
      rear: [
        ['r', 0, 14, 27, 18, M.black], ['r', 14, 14, 27, 17, M.tail], ['r', 23, 14, 27, 15, M.orange],
        ['r', 0, 8, 5, 11, M.plate], ['r', 0, 4, 22, 6, M.black], ['c', 7, 6, 2.2, M.exhaust],
      ],
      front: [['r', 0, 5, 16, 9, M.black], ['c', 23, 15, 3.6, M.head], ['c', 20, 11, 1.8, M.orange], ['r', 20, 5, 25, 8, M.black]],
    },
  },
  {
    id: 'bugati',
    name: 'BLUE BUG 110',
    tag: 'Four turbos, one scary invoice',
    tier: 4,
    stats: { top: 351, sprint: 3.3, power: 611, grip: 4 },
    layout: '4WD',
    mass: { kg: 1620, front: 0.4 },
    aero: 0.04,
    gears: 6,
    engine: 'v12',
    turbo: true,
    paints: [['#2f62d9', '#1f1c26'], ['#ffcf2e', '#1f1c26'], ['#c9ccd6', '#1f1c26']],
    rim: '#eceaf2',
    shape: {
      hw: 29, len: 82, clear: 3, round: 5, edge: 4,
      body: [[0, 22], [5, 25], [28, 25], [50, 23], [70, 17], [79, 12], [82, 7]],
      cabin: { profile: [[12, 25], [30, 35], [37, 37], [47, 36], [66, 19]], base: 21, top: 14, pillarB: 35 },
      wheel: { r: 10, w: 10, rear: 18, front: 64, flare: 0.5 },
      wings: [{ z0: 0, z1: 6, y: 28, h: 2, hw: 24, mat: M.second, post: 16 }],
      rims: 'holes',
      side: [[34, 17, 36, 19, M.black], [34, 12, 36, 14, M.black]],
      rear: [
        ['r', 0, 12, 27, 19, M.black], ['r', 16, 14, 25, 18, M.tail], ['r', 16, 14, 18, 18, M.orange],
        ['r', 0, 13, 5, 16, M.plate], ['r', 0, 4, 20, 6, M.black], ['c', 12, 6, 2.2, M.exhaust],
      ],
      front: [['r', 0, 7, 3, 11, M.chrome], ['r', 0, 8, 2, 10, M.black], ['r', 6, 5, 20, 8, M.black], ['r', 16, 10, 25, 13, M.head]],
    },
  },
  {
    id: 'enzone',
    name: 'EL COMMENDATORE',
    tag: 'The boss, with a Formula 1 nose',
    tier: 4,
    stats: { top: 350, sprint: 3.7, power: 660, grip: 4 },
    layout: 'MR',
    mass: { kg: 1370, front: 0.44 },
    aero: 0.1,
    gears: 6,
    engine: 'v12',
    paints: [['#e3261f', '#1f1c26'], ['#f5c81f', '#1f1c26'], ['#26232e', '#1f1c26']],
    shape: {
      hw: 30, len: 85, clear: 2, round: 5, edge: 4, darkRoof: true,
      body: [[0, 21], [6, 25], [27, 25], [48, 22], [62, 22], [76, 14], [85, 7]],
      cabin: { profile: [[13, 25], [32, 34], [39, 36], [48, 35], [68, 18]], base: 21, top: 12, pillarB: 37 },
      wheel: { r: 10, w: 11, rear: 18, front: 65, flare: 1.5 },
      wings: [{ z0: 0, z1: 5, y: 26, h: 1, hw: 14, mat: M.body }],
      rims: 'star',
      side: [[33, 8, 38, 15, M.black]],
      rear: [
        ['r', 0, 11, 27, 18, M.black], ['c', 23, 19, 2.8, M.tail], ['c', 16, 19, 2.8, M.tail], ['c', 16, 19, 1, M.orange],
        ['r', 0, 12, 5, 15, M.plate], ['r', 0, 3, 24, 7, M.black], ['c', 14, 9, 1.8, M.exhaust], ['c', 18, 9, 1.8, M.exhaust],
      ],
      front: [['r', 7, 4, 26, 10, M.black], ['r', 0, 4, 3, 5, M.black], ['r', 21, 12, 26, 19, M.head], ['r', 21, 12, 23, 13, M.orange], ['r', 5, 11, 6, 17, M.black]],
    },
  },
  {
    id: 'jaguar',
    name: 'TWO-TWENTY PURR',
    tag: 'Promised a V12, delivered a rocket',
    tier: 4,
    stats: { top: 341, sprint: 3.9, power: 542, grip: 3 },
    layout: 'MR',
    mass: { kg: 1470, front: 0.44 },
    aero: 0.06,
    gears: 5,
    engine: 'six',
    turbo: true,
    paints: [['#b9bfd0', '#1f1c26'], ['#1d4a38', '#1f1c26'], ['#5b2f8f', '#1f1c26']],
    shape: {
      hw: 31, len: 92, clear: 2, round: 9, edge: 6,
      body: [[0, 19], [6, 24], [28, 25], [52, 22], [66, 21], [82, 14], [92, 7]],
      cabin: { profile: [[14, 24], [34, 33], [41, 35], [50, 34], [70, 19]], base: 20, top: 13, pillarB: 38 },
      wheel: { r: 10, w: 11, rear: 19, front: 70, flare: 0.5 },
      wings: [{ z0: 0, z1: 5, y: 25, h: 2, hw: 24, mat: M.body }],
      rims: 'turbine',
      side: [[34, 12, 41, 18, M.black]],
      rear: [
        ['r', 0, 12, 27, 18, M.black], ['r', 9, 14, 26, 17, M.tail], ['r', 0, 15, 27, 15, M.second],
        ['r', 0, 8, 5, 11, M.plate], ['r', 0, 3, 22, 6, M.black], ['c', 8, 6, 2, M.exhaust],
      ],
      front: [['r', 0, 6, 9, 9, M.black], ['c', 9, 7.5, 2, M.black], ['c', 23, 12, 3.4, M.head], ['c', 19, 11, 2.4, M.head], ['r', 17, 5, 26, 6, M.black]],
    },
  },
  {
    id: 'ruidosa',
    name: 'SEVEN EIGHTY-LOUD',
    tag: 'Four rotors, furious neighbours',
    tier: 4,
    stats: { top: 345, sprint: 3.2, power: 700, grip: 5 },
    layout: 'MR',
    mass: { kg: 830, front: 0.45 },
    aero: 0.22,
    gears: 5,
    engine: 'quad',
    paints: [['#f47a20', '#1f9e4f'], ['#f4f1ea', '#2456c9'], ['#26232e', '#ffce2b']],
    rim: '#f4f1ea',
    shape: {
      hw: 31, len: 90, clear: 2, round: 4, edge: 4, twoTone: 13,
      body: [[0, 18], [8, 20], [28, 21], [46, 17], [60, 20], [74, 18], [84, 11], [90, 5]],
      cabin: { profile: [[20, 21], [36, 32], [42, 34], [49, 33], [62, 18]], base: 17, top: 11, pillarB: 40 },
      wheel: { r: 10, w: 11, rear: 18, front: 69, flare: 0.5 },
      wings: [{ z0: -5, z1: 5, y: 30, h: 2, hw: 29, mat: M.second, plate: true }],
      rims: 'mesh',
      side: [[33, 14, 39, 17, M.black]],
      rear: [
        ['r', 0, 8, 28, 15, M.black], ['r', 21, 11, 27, 14, M.tail], ['r', 0, 10, 4, 13, M.white], ['r', 0, 3, 24, 6, M.black], ['c', 12, 10, 2, M.exhaust],
      ],
      front: [['r', 0, 4, 14, 7, M.black], ['r', 19, 9, 27, 13, M.head], ['r', 0, 10, 6, 14, M.white]],
    },
  },
  {
    id: 'daitona',
    name: 'DAITONA 365',
    tag: 'White, topless and undercover',
    tier: 5,
    stats: { top: 280, sprint: 5.4, power: 352, grip: 3 },
    layout: 'FR',
    mass: { kg: 1600, front: 0.5 },
    gears: 5,
    engine: 'v12',
    paints: [['#f4f1ea', '#a5683c'], ['#1f1c26', '#c99a5b'], ['#d8232a', '#26232e']],
    shape: {
      hw: 26, len: 86, clear: 4, round: 5, edge: 4,
      body: [[0, 17], [4, 22], [24, 23], [58, 23], [76, 19], [84, 13], [86, 9]],
      open: { z0: 21, z1: 42, screenZ: 44, screenY: 34 },
      wheel: { r: 10, w: 8, rear: 17, front: 66, flare: 0.5 },
      rims: 'star',
      side: [[32, 12, 54, 12, M.black]],
      rear: [['c', 19, 15, 2.4, M.tail], ['c', 13, 15, 2.4, M.tail], ['r', 0, 8, 23, 9, M.chrome], PLATE, ['c', 9, 5, 1.7, M.exhaust], ['c', 13, 5, 1.7, M.exhaust]],
      front: [['r', 0, 5, 14, 8, M.black], ['r', 16, 5, 24, 6, M.chrome], ['r', 13, 10, 24, 13, M.chrome], ['r', 15, 10, 19, 12, M.head], ['r', 21, 10, 24, 12, M.orange]],
    },
  },
  {
    id: 'yalpa',
    name: 'HALF PASTA',
    tag: 'The other bull of the eighties',
    tier: 5,
    stats: { top: 249, sprint: 6.0, power: 255, grip: 4 },
    layout: 'MR',
    mass: { kg: 1510, front: 0.42 },
    gears: 5,
    engine: 'v8',
    paints: [['#43c7c0', '#1f1c26'], ['#ff6fa8', '#1f1c26'], ['#d8231f', '#1f1c26']],
    rim: '#d9d6e0',
    shape: {
      hw: 28, len: 80, clear: 3, round: 2, edge: 2, twoTone: 8, darkRoof: true,
      body: [[0, 23], [5, 25], [26, 25], [48, 23], [75, 13], [80, 8]],
      cabin: { profile: [[17, 25], [27, 35], [33, 36], [45, 36], [64, 19]], base: 22, top: 15, pillarB: 33 },
      wheel: { r: 10, w: 9, rear: 17, front: 63, flare: 1 },
      wedge: true, rims: 'holes',
      side: [[31, 15, 35, 20, M.black]],
      rear: [
        ['r', 0, 12, 26, 20, M.black], ['r', 12, 14, 24, 18, M.tail], ['r', 20, 14, 24, 18, M.orange], ['r', 0, 14, 5, 17, M.plate], ['c', 7, 6, 1.8, M.exhaust], ['c', 11, 6, 1.8, M.exhaust],
      ],
      front: [['r', 0, 4, 26, 7, M.black], ['r', 12, 5, 17, 6, M.head], ['r', 20, 5, 25, 6, M.orange], ['r', 14, 16, 24, 16, M.black], ['r', 14, 13, 14, 16, M.black]],
    },
  },
  {
    id: 'estratos',
    name: 'STRATOSFEAR',
    tag: 'All windscreen, no fear',
    tier: 5,
    stats: { top: 232, sprint: 6.0, power: 190, grip: 5 },
    layout: 'MR',
    mass: { kg: 980, front: 0.4 },
    gears: 5,
    engine: 'six',
    paints: [['#d8231f', '#f4f1ea'], ['#f4f1ea', '#2f8a4a'], ['#3f8cf0', '#ffce2b']],
    rim: '#e8b23a',
    shape: {
      hw: 27, len: 68, clear: 4, round: 4, edge: 3, twoTone: 8,
      body: [[0, 24], [5, 27], [20, 26], [40, 23], [62, 13], [68, 8]],
      cabin: { profile: [[14, 26], [24, 36], [28, 38], [37, 38], [53, 18]], base: 21, top: 15, pillarB: 27 },
      wheel: { r: 9.5, w: 9, rear: 15, front: 53, flare: 2.5 },
      wings: [{ z0: -2, z1: 5, y: 30, h: 2, hw: 24, mat: M.body, plate: true }, { z0: 20, z1: 24, y: 40, h: 2, hw: 13, mat: M.body }],
      wedge: true, rims: 'holes',
      rear: [
        ['r', 0, 13, 25, 21, M.black], ['c', 20, 17, 3.2, M.tail], ['c', 12, 17, 2, M.orange], ['r', 0, 14, 5, 17, M.plate], ['r', 0, 24, 14, 24, M.black], ['c', 5, 6, 2, M.exhaust],
      ],
      front: [['r', 0, 4, 18, 7, M.black], ['c', 7, 11, 2.4, M.head], ['c', 13, 11, 2.4, M.head], ['r', 20, 9, 25, 10, M.orange], ['r', 16, 15, 23, 15, M.black]],
    },
  },
  {
    id: 'nuevecinco',
    name: 'NINE-5-NINE',
    tag: 'Won the desert, then went shopping',
    tier: 5,
    stats: { top: 317, sprint: 3.7, power: 450, grip: 5 },
    layout: '4WD',
    mass: { kg: 1450, front: 0.42 },
    aero: 0.05,
    gears: 6,
    engine: 'flat6',
    turbo: true,
    paints: [['#c9ccd6', '#26232e'], ['#f4f1ea', '#2f5d8c'], ['#d8232a', '#26232e']],
    shape: {
      hw: 28, len: 78, clear: 4, round: 9, edge: 6,
      body: [[0, 15], [4, 20], [12, 25], [54, 23], [67, 20], [75, 14], [78, 9]],
      cabin: { profile: [[6, 21], [23, 36], [31, 39], [43, 39], [58, 22]], base: 20, top: 15, pillarB: 34 },
      wheel: { r: 9.5, w: 9, rear: 16, front: 61, flare: 1.5 },
      wings: [{ z0: -2, z1: 5, y: 27, h: 2, hw: 25, mat: M.body, plate: true }],
      rims: 'six',
      side: [[31, 14, 34, 19, M.black], [31, 7, 47, 8, M.second]],
      rear: [['r', 0, 14, 25, 18, M.tail], ['r', 20, 14, 25, 15, M.orange], PLATE, ['r', 0, 5, 22, 7, M.black], ['c', 13, 5, 1.8, M.exhaust]],
      front: [['c', 20, 15, 3.6, M.head], ['r', 0, 5, 12, 7, M.black], ['r', 15, 6, 23, 9, M.black], ['r', 16, 10, 21, 10, M.orange]],
    },
  },
  {
    id: 'delorian',
    name: 'DELAY-OREAN',
    tag: 'Arrives before it leaves',
    tier: 5,
    stats: { top: 230, sprint: 7.0, power: 200, grip: 3 },
    layout: 'RR',
    mass: { kg: 1290, front: 0.35 },
    gears: 5,
    engine: 'six',
    paints: [['#b3bac6', '#26232e'], ['#d9b24f', '#26232e'], ['#4a5268', '#26232e']],
    rim: '#c9ccd6',
    shape: {
      hw: 27, len: 80, clear: 4, round: 2, edge: 2, twoTone: 9,
      body: [[0, 22], [4, 24], [26, 24], [50, 23], [76, 16], [80, 10]],
      cabin: { profile: [[8, 24], [28, 35], [33, 37], [43, 37], [62, 21]], base: 22, top: 14, pillarB: 33 },
      wheel: { r: 9.5, w: 8, rear: 17, front: 63, flare: 0 },
      // Vents of the time circuits
      wings: [{ z0: 1, z1: 9, y: 27, h: 4, hw: 5, mat: M.black }, { z0: -1, z1: 8, y: 26, h: 7, hw: 18, mat: M.black, post: 15 }],
      wedge: true, rims: 'turbine',
      side: [[28, 13, 52, 13, M.black]],
      rear: [
        ['r', 0, 11, 25, 20, M.black], ['r', 9, 12, 24, 19, M.tail], ['r', 9, 15, 24, 15, M.black], ['r', 14, 12, 14, 19, M.black], ['r', 19, 12, 19, 19, M.black], ['r', 20, 16, 24, 19, M.orange], ['r', 9, 12, 13, 14, M.white],
        ['r', 0, 13, 6, 17, M.plate], ['c', 11, 5, 1.6, M.exhaust],
      ],
      front: [['r', 0, 10, 25, 15, M.black], ['r', 12, 11, 17, 14, M.head], ['r', 19, 11, 24, 14, M.head], ['r', 0, 12, 9, 12, M.chrome], ['r', 0, 5, 20, 7, M.black], ['r', 21, 5, 25, 6, M.orange]],
    },
  },
  {
    id: 'setenta',
    name: 'SOUP-RA 1987',
    tag: 'Pop-up lights, shoulder pads included',
    tier: 5,
    stats: { top: 246, sprint: 6.1, power: 235, grip: 4 },
    layout: 'FR',
    mass: { kg: 1530, front: 0.54 },
    gears: 5,
    engine: 'six',
    turbo: true,
    paints: [['#f4f1ea', '#26232e'], ['#c0303c', '#26232e'], ['#2f3f6c', '#26232e']],
    shape: {
      hw: 26, len: 84, clear: 4, round: 3, edge: 3, twoTone: 9,
      body: [[0, 22], [5, 24], [54, 24], [72, 20], [81, 15], [84, 10]],
      cabin: { profile: [[4, 24], [24, 37], [30, 39], [43, 39], [59, 23]], base: 22, top: 16, pillarB: 31 },
      wheel: { r: 10, w: 8, rear: 18, front: 66, flare: 0.5 },
      wings: [{ z0: 0, z1: 5, y: 28, h: 2, hw: 23, mat: M.body, plate: true }],
      rims: 'eight',
      rear: [['r', 0, 13, 24, 19, M.black], ['r', 7, 14, 23, 18, M.tail], ['r', 18, 14, 23, 15, M.orange], ['r', 0, 14, 5, 17, M.plate], ['c', 14, 5, 2.2, M.exhaust]],
      front: [['r', 0, 11, 9, 13, M.black], ['r', 11, 10, 23, 13, M.orange], ['r', 11, 11, 17, 13, M.head], ['r', 0, 5, 18, 7, M.black], ['r', 12, 17, 22, 17, M.black]],
    },
  },
  {
    id: 'charguer',
    name: 'CHARGE-IT 68',
    tag: 'Loses more hubcaps than it has',
    tier: 5,
    stats: { top: 220, sprint: 6.2, power: 375, grip: 2 },
    layout: 'FR',
    mass: { kg: 1750, front: 0.56 },
    gears: 4,
    engine: 'v8',
    paints: [['#1f1c26', '#d8232a'], ['#ff7a1f', '#26232e'], ['#5a2f7a', '#f4f1ea']],
    shape: {
      hw: 28, len: 91, clear: 5, round: 2, edge: 3,
      body: [[0, 22], [3, 25], [24, 26], [62, 25], [88, 24], [91, 16]],
      cabin: { profile: [[4, 25], [29, 36], [35, 38], [47, 38], [60, 25]], base: 23, top: 17, pillarB: 35 },
      wheel: { r: 10, w: 8, rear: 20, front: 70, flare: 0.5 },
      rims: 'steel',
      side: [[40, 14, 54, 14, M.second]],
      rear: [
        ['r', 0, 14, 25, 21, M.black], ['c', 20, 17.5, 2.8, M.tail], ['c', 13, 17.5, 2.8, M.tail], ['c', 20, 17.5, 1, M.black], ['c', 13, 17.5, 1, M.black], ['r', 0, 10, 26, 11, M.chrome],
        ['r', 0, 6, 5, 9, M.plate], ['r', 15, 4, 18, 5, M.exhaust],
      ],
      front: [['r', 0, 12, 26, 20, M.black], ['r', 14, 13, 14, 19, M.chrome], ['r', 0, 13, 1, 19, M.chrome], ['r', 0, 9, 26, 10, M.chrome], ['c', 20, 7, 1.7, M.orange], ['c', 20, 16, 2.6, M.head]],
    },
  },
  {
    id: 'escarabajo',
    name: 'LOVE BUG 53',
    tag: 'Has a mind of its own',
    tier: 5,
    stats: { top: 215, sprint: 6.8, power: 170, grip: 4 },
    layout: 'RR',
    mass: { kg: 800, front: 0.41 },
    gears: 5,
    engine: 'boxer',
    paints: [['#f4eedc', '#2f5db0'], ['#8fc4d8', '#f4eedc'], ['#e2574c', '#f4eedc']],
    shape: {
      hw: 23, len: 66, clear: 4, round: 10, edge: 6, stripe: [1, 3],
      body: [[0, 13], [3, 19], [9, 24], [46, 24], [56, 22], [63, 17], [66, 11]],
      cabin: { profile: [[4, 21], [14, 36], [21, 40], [36, 40], [45, 24]], base: 19, top: 15, pillarB: 28 },
      wheel: { r: 9, w: 6, rear: 14, front: 52, flare: 2.5 },
      rims: 'steel',
      side: [[31, 14, 38, 20, M.second], [33, 16, 36, 18, M.plate]],
      rear: [
        ['c', 16, 15, 2.6, M.tail], ['r', 15, 17, 17, 18, M.orange], ['r', 0, 7, 20, 8, M.chrome], PLATE, ['r', 4, 19, 12, 19, M.black], ['r', 4, 21, 12, 21, M.black], ['r', 5, 4, 7, 5, M.exhaust],
      ],
      front: [['c', 16, 16, 3.6, M.head], ['r', 0, 7, 20, 8, M.chrome], ['c', 7, 10, 1.6, M.orange]],
    },
  },
  // Prizes of the licenses
  {
    id: 'cinco',
    name: 'FIVE ALIVE T',
    tag: 'Lost its back seats, found an engine',
    tier: 0,
    license: 0,
    stats: { top: 204, sprint: 6.6, power: 160, grip: 4 },
    layout: 'MR',
    mass: { kg: 970, front: 0.4 },
    gears: 5,
    engine: 'four',
    turbo: true,
    paints: [['#2456c9', '#d8232a'], ['#d8232a', '#26232e'], ['#f4f1ea', '#2456c9']],
    shape: {
      hw: 27, len: 64, clear: 4, round: 4, edge: 3, twoTone: 9,
      body: [[0, 21], [4, 24], [40, 24], [59, 20], [64, 13]],
      cabin: { profile: [[1, 24], [10, 37], [16, 39], [34, 39], [48, 24]], base: 20, top: 16, pillarB: 25 },
      wheel: { r: 10, w: 9, rear: 14, front: 50, flare: 1.5 },
      rims: 'turbine',
      side: [[25, 12, 30, 19, M.black]],
      rear: [
        ['r', 17, 13, 23, 21, M.black], ['r', 18, 14, 22, 20, M.tail], ['r', 18, 19, 22, 20, M.orange], ['r', 0, 13, 13, 18, M.black],
        ['r', 0, 8, 5, 11, M.plate], ['r', 0, 5, 22, 6, M.black], ['c', 11, 5, 1.8, M.exhaust],
      ],
      front: [['r', 0, 14, 23, 18, M.black], ['r', 14, 14, 21, 18, M.head], ['r', 0, 5, 20, 10, M.black], ['r', 14, 8, 18, 10, M.orange]],
    },
  },
  {
    id: 'emeuno',
    name: 'EMM ONE',
    tag: 'German engine, Italian suit',
    tier: 2,
    license: 1,
    stats: { top: 262, sprint: 5.6, power: 277, grip: 5 },
    layout: 'MR',
    mass: { kg: 1300, front: 0.44 },
    aero: 0.02,
    gears: 5,
    engine: 'six',
    paints: [['#e8641f', '#1f1c26'], ['#f4f1ea', '#1f1c26'], ['#1f3fb5', '#1f1c26']],
    shape: {
      hw: 28, len: 82, clear: 3, round: 3, edge: 2, twoTone: 9,
      body: [[0, 22], [4, 24], [28, 25], [52, 23], [72, 17], [82, 10]],
      cabin: { profile: [[9, 25], [28, 35], [34, 37], [45, 37], [61, 21]], base: 22, top: 16, pillarB: 33 },
      wheel: { r: 10, w: 9, rear: 17, front: 64, flare: 0.5 },
      rims: 'holes', wedge: true,
      side: [[31, 16, 33, 21, M.black], [35, 16, 36, 21, M.black]],
      rear: [
        ['r', 0, 13, 25, 20, M.black], ['r', 9, 14, 23, 19, M.tail], ['r', 19, 14, 23, 19, M.orange], ['r', 9, 14, 11, 16, M.white],
        ['r', 0, 14, 5, 17, M.plate], ['r', 0, 5, 24, 7, M.black], ['c', 14, 5, 1.8, M.exhaust],
      ],
      front: [['r', 1, 9, 4, 12, M.chrome], ['r', 2, 10, 3, 11, M.black], ['r', 7, 8, 24, 11, M.black], ['r', 15, 9, 23, 10, M.head], ['r', 0, 4, 20, 6, M.black]],
    },
  },
  {
    id: 'viento',
    name: 'ZONK C12',
    tag: 'Named after a wind. Sounds like one too',
    tier: 4,
    license: 2,
    stats: { top: 340, sprint: 3.6, power: 555, grip: 5 },
    layout: 'MR',
    mass: { kg: 1250, front: 0.46 },
    aero: 0.12,
    gears: 6,
    engine: 'v12',
    paints: [['#c9ccd6', '#1f1c26'], ['#e8a21f', '#1f1c26'], ['#2f62d9', '#1f1c26']],
    shape: {
      hw: 30, len: 83, clear: 2, round: 6, edge: 4, twoTone: 7, darkRoof: true,
      body: [[0, 20], [5, 24], [26, 26], [50, 22], [62, 21], [75, 14], [83, 7]],
      cabin: { profile: [[17, 25], [32, 35], [40, 38], [50, 37], [69, 18]], base: 21, top: 12, pillarB: 38 },
      wheel: { r: 10, w: 11, rear: 17, front: 64, flare: 1.5 },
      wings: [{ z0: 0, z1: 6, y: 31, h: 2, hw: 26, mat: M.body, post: 10 }],
      rims: 'star',
      side: [[32, 9, 38, 17, M.black]],
      rear: [
        ['r', 0, 10, 27, 17, M.black], ['c', 23, 19, 1.8, M.tail], ['c', 19, 19, 1.8, M.tail], ['c', 23, 15, 1.8, M.orange],
        // Four pipes in a ring, dead centre
        ['c', 0, 16, 5.4, M.chrome], ['c', 0, 16, 4.6, M.black], ['c', 1.8, 14, 1.4, M.exhaust], ['c', 1.8, 18, 1.4, M.exhaust],
        ['r', 0, 6, 5, 8, M.plate], ['r', 0, 3, 24, 5, M.black],
      ],
      front: [['r', 0, 4, 24, 7, M.black], ['r', 0, 5, 24, 5, M.chrome], ['c', 22, 13, 1.8, M.head], ['c', 22, 17, 1.8, M.head], ['r', 13, 9, 17, 10, M.orange]],
    },
  },
];

export type Version = 'SPORT' | 'RACING';
/** Better versions of each car, and the races you must win with it to get them */
export const VERSIONS: { id: Version; wins: number }[] = [
  { id: 'SPORT', wins: 5 },
  { id: 'RACING', wins: 20 },
];
/** What the workshop does to the figures. Grip and aero are added, the rest is multiplied */
const WORK = {
  SPORT: { top: 1.03, sprint: 0.94, power: 1.12, kg: 0.95, grip: 0.5, aero: 0.03 },
  RACING: { top: 1.08, sprint: 0.87, power: 1.3, kg: 0.86, grip: 1, aero: 0.1 },
};

/**
 * Chibi style: short car, big-headed cabin and huge wheels tucked into bulging fenders.
 * The recipes above keep near-real proportions; this is where they all become cartoons.
 */
function chibi(s: CarShape): CarShape {
  const L = 0.95;
  const r = s.wheel.r * 1.13;
  const len = Math.round(s.len * L);
  const squash = (p: Profile): Profile => p.map(([z, y]) => [z * L, y]);
  const c = s.cabin;
  // The cabin shrinks less than the rest, so it stays the star of the show
  const mid = c ? (c.profile[0][0] + c.profile[c.profile.length - 1][0]) / 2 : 0;
  const cz = (z: number) => mid * L + (z - mid) * 1.02;
  return {
    ...s,
    len,
    body: squash(s.body),
    cabin: c && { ...c, profile: c.profile.map(([z, y]) => [cz(z), y > 30 ? y + 2 : y]), pillarB: cz(c.pillarB) },
    side: s.side?.map(([a, b, c, d, m]) => [a * L, b, c * L, d, m]),
    open: s.open && { ...s.open, z0: s.open.z0 * L, z1: s.open.z1 * L, screenZ: s.open.screenZ * L },
    wheel: {
      r, w: s.wheel.w + 1, flare: s.wheel.flare + 0.5,
      rear: Math.max(s.wheel.rear * L, r + 3),
      front: Math.min(s.wheel.front * L, len - r - 4),
    },
  };
}

/** Body kit: lower and wider, with splitter, skirts and diffuser. The racing one adds a big wing and a number on the doors */
function kit(s: CarShape, racing: boolean): CarShape {
  const clear = Math.max(2, s.clear - 1);
  const hw = Math.min(31, s.hw + +racing);
  const reach = s.wheel.r + 4;
  const { cabin } = s;
  const roof = cabin ? Math.max(...cabin.profile.map(([, y]) => y)) : 0;
  // On hatchbacks the wing goes at the end of the roof, on the rest over the boot
  const hatch = !!cabin && cabin.profile[1][0] < 13;
  const tail = Math.max(...s.body.filter(([z]) => z < 12).map(([, y]) => y));
  const own = s.wings ?? [];
  const wings: CarShape['wings'] = [
    { z0: s.len - 4, z1: s.len + (racing ? 3 : 2), y: clear, h: racing ? 2 : 1, hw: hw - 2, mat: racing ? M.second : M.black },
    { z0: s.wheel.rear + reach, z1: s.wheel.front - reach, y: clear, h: 2, hw: hw + 1, mat: M.second },
    { z0: -2, z1: 2, y: clear, h: 1, hw: hw - 6, mat: M.black },
  ];
  if (racing) {
    wings.push(...own.filter((w) => w.y < 28));
    if (hatch) wings.push({ z0: -3, z1: 6, y: Math.min(43, roof + 1), h: 2, hw: 23, mat: M.second, ends: true });
    else wings.push({ z0: -4, z1: 4, y: Math.max(35, tail + 10), h: 2, hw: Math.min(30, hw), mat: M.second, post: 13, ends: true });
  } else if (own.length) wings.push(...own);
  else if (hatch) wings.push({ z0: -1, z1: 5, y: roof, h: 2, hw: cabin.top, mat: M.second });
  else wings.push({ z0: 0, z1: 4, y: tail + 3, h: 1, hw: hw - 5, mat: M.second }, { z0: 1, z1: 3, y: tail - 1, h: 4, hw: hw - 9, mat: M.second });
  const door = Math.round((s.wheel.rear + s.wheel.front) / 2) + 1;
  return {
    ...s, clear, hw, wings,
    wheel: { ...s.wheel, flare: Math.min(33 - hw, s.wheel.flare + (racing ? 1.5 : 0.8)) },
    rims: racing ? 'mesh' : 'six',
    stripe: racing ? [0, 4] : [5, 7],
    darkRoof: racing || s.darkRoof,
    side: racing ? [[door, 13, door + 1, 18, M.black], [door - 4, 11, door + 5, 20, M.plate], ...(s.side ?? [])] : s.side,
  };
}

/** The most colourful paint of a car: the one people remember it by */
function accent(car: CarDef): string {
  const vivid = ([main]: [string, string]) => {
    const rgb = [1, 3, 5].map((i) => parseInt(main.slice(i, i + 2), 16));
    return 1 - Math.min(...rgb) / Math.max(...rgb) > 0.45 && Math.max(...rgb) > 90;
  };
  return car.paints.find(vivid)?.[0] ?? '#e2473f';
}

const versions = new Map<string, CarDef>();
/** The SPORT or RACING version of a car. It has one paint of its own */
export function versionOf(car: CarDef, version: Version): CarDef {
  const id = `${car.id}:${version}`;
  let v = versions.get(id);
  if (!v) {
    const w = WORK[version];
    const { top, sprint, power, grip } = car.stats;
    v = {
      ...car, id, version, base: car.id,
      stats: { top: Math.round(top * w.top), sprint: Math.round(sprint * w.sprint * 10) / 10, power: Math.round(power * w.power), grip: grip + w.grip },
      mass: { ...car.mass, kg: Math.round((car.mass.kg * w.kg) / 5) * 5 },
      aero: (car.aero ?? 0) + w.aero,
      paints: [[version === 'RACING' ? '#f4f1ea' : '#3a4056', accent(car)]],
      rim: version === 'RACING' ? '#e3b04a' : '#8b87a8',
      shape: kit(car.shape, version === 'RACING'),
    };
    versions.set(id, v);
  }
  return v;
}

export const CARS: CarDef[] = CATALOG.map((c) => ({ ...c, shape: chibi(c.shape) })).sort((a, b) => a.tier - b.tier);
export function carById(id: string): CarDef {
  const [base, version] = id.split(':');
  const car = CARS.find((c) => c.id === base) ?? CARS[0];
  return version ? versionOf(car, version as Version) : car;
}
/** The car a version comes from, or the car itself */
export const baseOf = (car: CarDef) => (car.base ? carById(car.base) : car);
