/**
 * Circuits. Each one is defined by its outline seen from above plus a height profile.
 * The outline is used as is: the road really exists in the world with that exact shape.
 */
import { rng } from './pixels';
import { AIRFIELD, BARCELONA, Geo, LAGUNA, LEMANS, MONACO, NORDS, PORTO, SANTIAGO, SUZUKA } from './track-data';

/** Length of a road segment and half the width of the road, in world units (about 1 cm) */
export const SEG = 200;
export const HALF = 800;
/** Cornering grip and braking of an average car, in units/s² */
export const GRIP = 6400;
export const BRAKING = 3500;
/** Vertical pull. Stronger than the real one, or every crest would be a jump */
export const GRAVITY = 3200;
/** Extra grip in a dip, and what is missing over a crest, given the slope change and the speed squared */
export const bumpAt = (dip: number, speed2: number) => Math.max(0.92, Math.min(1.06, 1 + (0.3 * speed2 * dip) / GRAVITY));
/** Grip left in the rain, and on granite slabs: dry and wet */
export const WET = 0.84;
const SLABS = { dry: 0.97, wet: 0.92 };

export interface Ridge {
  height: number;
  top: string;
  low: string;
  seed: number;
}

export interface Theme {
  sky: string[];
  haze: string;
  ground: [string, string];
  road: [string, string];
  line: string;
  rumble: [string, string];
  /** Tree colours, dark to light */
  foliage: string[];
  rock: string[];
  dusk?: boolean;
  lamps?: boolean;
  /** Headlights on */
  night?: boolean;
  /** How far you can see */
  fog?: number;
  /** Town: paved ground beside the road instead of grass */
  paved?: boolean;
  /** Colours of the hills, when they differ from the ground beside the road */
  hills?: [string, string];
  /** Rain, puddles and shiny tarmac */
  rain?: boolean;
  /** Dashed centre line: public roads and streets */
  street?: boolean;
  /** Barrier on both sides: distance (1 = edge of the tarmac) and colours, light to dark */
  rail?: { x: number; colors: [string, string, string] };
  far?: Ridge;
  mid?: Ridge;
  clouds?: { colors: string[]; streaks?: boolean };
  stars?: boolean;
  moon?: boolean;
  sun?: boolean;
  /** A smaller sun next to the first one */
  twin?: boolean;
  /** Lightning in the distance */
  storm?: boolean;
  sea?: boolean;
  /** Skyline on the horizon: far and near blocks, and the colours of their windows */
  city?: { far: string; mid: string; lit: string[]; /** Far away: only a thin line */ low?: boolean };
  /** The mountain on every postcard, on the horizon */
  fuji?: boolean;
}

export interface TrackDef {
  id: string;
  name: string;
  tag: string;
  laps: number;
  theme: Theme;
  /** Random scenery: sprite names, repeated by weight */
  props: string[];
  /** Hand-drawn outline. The first point is the finish line and the order sets the direction */
  outline?: [number, number][];
  /** The other way to draw a lap: straights from corner to corner, each one with its radius: [x, y, radius].
   *  The first point is the finish line, on a straight, so its radius is 0 */
  course?: [number, number, number][];
  /** Heights in world units, evenly spaced along the lap */
  hills?: number[];
  /** Real layout and heights, used instead of outline and hills */
  geo?: Geo;
  /** The real layout, driven the other way */
  reverse?: boolean;
  /** It never rains here */
  desert?: boolean;
  /** Vertical exaggeration for real tracks */
  relief?: number;
  /** Extra rolling bumps: [waves per lap, height] */
  roll?: [number, number][];
  /** Tunnels, as fractions of the lap */
  tunnels?: [number, number][];
  /** Two parts of the lap cross: one goes over the other */
  bridge?: boolean;
  /** Lake in the infield: [x, y, radius] on the outline's sketch. With a coast it is an arm of the sea, and may be an oval: [x, y, rx, ry] */
  water?: [number, number, number, number?];
  /** Stretch of the lap that flies over the water, with the towers and cables of a suspension bridge or without them */
  span?: { from: number; to: number; cables?: string };
  /** Height of the rock walls on both sides of the road */
  canyon?: number;
  /** Height of the hills around the track */
  hillside?: number;
  /** Grandstands along the start straight */
  stands?: boolean;
  /** Pit buildings along the start straight, on the inside */
  pits?: boolean;
  /** Thick woods right up to the road */
  forest?: boolean;
  /** Landmarks: sprite, fraction of the lap and sideways position, as in Prop */
  sights?: [string, number, number, number?][];
  /** A town square: level and paved, with nothing built on it. Lap fraction, sideways and radius in half road widths */
  square?: { at: number; x: number; r: number };
  /** Stretch laid with granite slabs, as fractions of the lap */
  slabs?: [number, number];
  /** Stretches with scenery of their own: from, to, side (-1 left, 1 right, 0 both) and sprites. None = open space.
   *  With a row, facades stand shoulder to shoulder along the pavement, as in any old street */
  zones?: { from: number; to: number; side: number; props: string[]; row?: string[] }[];
  /** Stretch of the lap that runs along the waterfront: from, to and on which side (-1 left) */
  coast?: { from: number; to: number; side: number; /** Width of the sand */ beach?: number; /** How high the town climbs inland */ climb?: number };
  /** Length in segments */
  size: number;
  ads: string[];
  tempo: number;
}

export interface Prop {
  sprite: string;
  /** Compass heading in degrees, for landmarks that do not simply follow the road */
  turn?: number;
  /** Sideways position: 1 = edge of the tarmac */
  x: number;
  /** Where the facade of a house in a row stands. Its position follows from its depth */
  front?: number;
}

export interface Segment {
  /** Centre of the road: x grows east, z grows south, y is the height */
  x: number;
  y: number;
  z: number;
  /** Direction of travel in radians, clockwise from east */
  heading: number;
  /** Curvature, 1 / radius. Positive = right-hander */
  bend: number;
  /** Slope: 0.1 = 10% uphill */
  grade: number;
  /** How the slope changes: positive in a dip, negative over a crest */
  dip: number;
  tunnel: boolean;
  /** Grip of the surface: 1 = dry tarmac */
  mu: number;
  /** Free ground on the left and on the right before another part of the track gets closer */
  room: [number, number];
  /** Where the barrier is on each side, in half road widths */
  wall: [number, number];
  /** No barrier on that side: another stretch of road crosses here */
  gap?: [boolean, boolean];
  /** Flies over another stretch of road */
  bridge?: boolean;
  /** Racing line: sideways position (-1..1), curvature, and top speed there for an average car */
  line: number;
  arc: number;
  pace: number;
  props: Prop[];
  /** Minimap position, 0..1 */
  mx: number;
  my: number;
}

export interface Track {
  def: TrackDef;
  segs: Segment[];
  length: number;
  /** World units per unit of the outline */
  scale: number;
}

const GREEN = ['#17503f', '#20704a', '#3c9a55', '#7cc760'];
const GREY_ROCK = ['#3c3a50', '#5a5a70', '#85879a', '#b9bcc8'];
const DAY = ['#2a6fe0', '#3f8cf0', '#66b2f7', '#98d4fb', '#d3f1f7'];
const PUFFS = { colors: ['#a9d3f0', '#dff1fb', '#ffffff'] };
const RED_WHITE: [string, string] = ['#e2473f', '#f7f3e3'];
const STEEL: [string, string, string] = ['#e6e8f2', '#a3a8bd', '#5b5f78'];

export const TRACKS: TrackDef[] = [
  {
    id: 'ring',
    name: 'VERY HIGH SPEED RING',
    tag: 'Green hills, a lake and no speed limit',
    laps: 3,
    tempo: 138,
    theme: {
      sky: ['#2f74d8', '#4a90ea', '#74b2f3', '#a6d3f7', '#dcf0f5'], haze: '#c9e2e6', ground: ['#62ad4b', '#59a244'],
      road: ['#74727f', '#6e6c79'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: ['#1c5a3c', '#2b7d45', '#4fa850', '#93d162'], rock: GREY_ROCK, clouds: PUFFS,
      rail: { x: 1.6, colors: ['#ffffff', '#cfd3df', '#8b90a6'] },
      far: { height: 56, seed: 1, top: '#8aa6cc', low: '#b3cbdf' }, mid: { height: 24, seed: 5, top: '#6fb858', low: '#3f8d4c' },
    },
    props: ['tree', 'tree', 'tree', 'tree', 'pine', 'bush', 'bush'],
    stands: true,
    pits: true,
    zones: [
      { from: 0.17, to: 0.2, side: -1, props: ['stand'] },
      { from: 0.44, to: 0.5, side: 1, props: ['camper', 'camper2', 'tree'] },
      { from: 0.56, to: 0.6, side: -1, props: ['stand'] },
      { from: 0.8, to: 0.86, side: -1, props: ['camper', 'camper2', 'bush'] },
    ],
    sights: [
      ['footbridge', 0.22, 0], ['footbridge', 0.74, 0], ['balloon', 0.12, 14], ['balloon2', 0.3, -12], ['balloon', 0.36, 17], ['balloon2', 0.52, 13],
      ['balloon', 0.64, -14], ['balloon2', 0.82, 12], ['balloon', 0.93, -16],
    ],
    // Outline of Gran Turismo's High Speed Ring
    outline: [
      [595, 57], [500, 57], [400, 57], [320, 57], [255, 57], [200, 69], [147, 97], [98, 142], [69, 185], [60, 225], [68, 270],
      [89, 320], [110, 370], [132, 421], [155, 473], [174, 515], [191, 558], [210, 585], [238, 597], [267, 586],
      [289, 560], [340, 499], [400, 428], [430, 393], [460, 360], [495, 343], [531, 359], [547, 392], [548, 420],
      [563, 450], [597, 465], [631, 451], [653, 420], [688, 356], [725, 292], [768, 247], [817, 217], [866, 207],
      [912, 207], [957, 184], [977, 135], [955, 80], [895, 57], [840, 57], [770, 57], [690, 57],
    ],
    water: [330, 235, 105],
    size: 1700,
    hills: [0, 0, 1200, 2600, 900, -300, 1700, 1000, 2400, 3600, 1300, 0],
    roll: [[11, 170]],
    ads: ['CHURROS', 'TYRES', 'TURBO!'],
  },
  {
    id: 'airfield',
    name: 'MIDDLE GEAR',
    tag: 'Some say it is just an old airfield',
    laps: 3,
    tempo: 132,
    theme: {
      sky: ['#7d94b4', '#93a7c0', '#aabaca', '#c2ccd2', '#d9dcd8'], haze: '#cdd4d2', ground: ['#7fa552', '#779c4c'],
      road: ['#8a8891', '#84828b'], line: '#ffffff', rumble: ['#ffffff', '#4a90ea'],
      foliage: ['#26503a', '#3a6d42', '#5c924d', '#93b65f'], rock: GREY_ROCK, clouds: { colors: ['#9aa9b8', '#c0c9cf', '#e6e8e6'] },
      far: { height: 22, seed: 3, top: '#7f9a9a', low: '#9bb0ad' }, mid: { height: 15, seed: 6, top: '#4f7a4c', low: '#416a48' },
    },
    props: ['tyres', 'tyres', 'tyres', 'bush', 'bush', 'tree'],
    geo: AIRFIELD,
    zones: [
      { from: 0, to: 0.13, side: 0, props: ['tyres', 'bush'] },
      { from: 0.36, to: 0.46, side: 0, props: ['tyres'] },
      { from: 0.58, to: 0.68, side: 0, props: ['tyres'] },
      { from: 0.88, to: 1, side: 0, props: ['tyres', 'camper'] },
    ],
    sights: [
      ['control', 0.03, 5], ['hangar', 0.05, 6], ['hangar', 0.08, 6], ['hangar', 0.11, 6], ['windsock', 0.02, -1.8], ['plane', 0.1, -8], ['plane', 0.2, 8],
      ['windsock', 0.3, 1.8], ['plane', 0.38, 6], ['plane', 0.43, 7], ['balloon2', 0.5, 14], ['windsock', 0.55, -1.8], ['plane', 0.62, -6], ['plane', 0.67, -7],
      ['hangar', 0.78, 6], ['windsock', 0.86, 1.8], ['control', 0.9, -6], ['hangar', 0.93, 6], ['hangar', 0.96, 6],
    ],
    hillside: 500,
    relief: 0,
    size: 1800,
    ads: ['SOME SAY', 'POWER!', 'TURBO!'],
  },
  {
    id: 'trial',
    name: 'TRYHARD MOUNTAIN',
    tag: 'Blind crests, tunnels and pine trees',
    laps: 3,
    tempo: 134,
    theme: {
      sky: DAY, haze: '#c3dfe6', ground: ['#5aa04e', '#529648'], road: ['#6b6a78', '#656472'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: GREEN, rock: GREY_ROCK, clouds: PUFFS,
      far: { height: 84, seed: 2, top: '#7f9fc4', low: '#a7c4d6' }, mid: { height: 52, seed: 6, top: '#4d8f5c', low: '#2f6d50' },
    },
    props: ['pine', 'pine', 'pine', 'tree', 'rock', 'rock', 'bush'],
    outline: [
      [360, 520], [450, 522], [540, 515], [620, 490], [665, 440], [650, 385], [690, 335], [760, 310], [800, 255], [775, 195],
      [710, 175], [650, 200], [590, 235], [535, 215], [520, 160], [480, 110], [410, 95], [350, 125], [330, 185], [285, 225],
      [215, 215], [150, 235], [115, 290], [140, 345], [200, 370], [215, 420], [180, 460], [195, 505], [270, 518],
    ],
    size: 2100,
    pits: true,
    zones: [
      { from: 0.17, to: 0.21, side: -1, props: ['cabin', 'pine', 'pine'] },
      { from: 0.42, to: 0.46, side: 1, props: ['cabin', 'pine', 'rock'] },
      { from: 0.52, to: 0.55, side: -1, props: ['stand', 'pine'] },
      { from: 0.58, to: 0.63, side: 0, props: ['rock', 'rock', 'pine'] },
      { from: 0.85, to: 0.89, side: 1, props: ['cabin', 'camper2', 'pine'] },
    ],
    sights: [['footbridge', 0.12, 0], ['footbridge', 0.5, 0], ['balloon', 0.24, 13], ['balloon2', 0.4, -14], ['balloon', 0.6, 15], ['footbridge', 0.9, 0]],
    forest: true,
    hillside: 9000,
    hills: [0, 900, 3200, 5200, 4300, 6800, 8200, 6100, 7000, 4400, 2600, 3800, 1500, -400],
    roll: [[13, 260], [7, 400]],
    tunnels: [[0.29, 0.335], [0.7, 0.77]],
    ads: ['TYRES', 'HOT DOGS', 'TURBO!'],
  },
  {
    id: 'laguna',
    name: 'DRY LAGOON',
    tag: 'Mind the drop. You will know which',
    laps: 3,
    tempo: 128,
    theme: {
      sky: ['#3579dc', '#4f97ec', '#7cbdf3', '#b2dbf2', '#e6eed8'], haze: '#ead9b0', ground: ['#d2b066', '#c8a45b'],
      road: ['#77737c', '#716d76'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: ['#3d4f30', '#576b36', '#7f8f45', '#b3b45c'], rock: ['#7a5a48', '#a37a56', '#c9a06c', '#e8c890'],
      far: { height: 58, seed: 3, top: '#b99a6e', low: '#d8bd8a' }, mid: { height: 36, seed: 7, top: '#d3a955', low: '#b08a48' },
    },
    props: ['tree', 'tree', 'bush', 'bush', 'bush', 'rock', 'stand'],
    geo: LAGUNA,
    pits: true,
    zones: [
      { from: 0.2, to: 0.27, side: -1, props: ['camper', 'camper2', 'bush'] },
      { from: 0.38, to: 0.44, side: 1, props: ['camper', 'camper2', 'tree'] },
      { from: 0.72, to: 0.79, side: -1, props: ['camper', 'camper2', 'bush'] },
    ],
    sights: [['footbridge', 0.075, 0], ['footbridge', 0.9, 0], ['balloon', 0.17, 14], ['balloon2', 0.33, -13], ['balloon', 0.52, 14], ['balloon2', 0.68, -14], ['balloon', 0.84, 13]],
    hillside: 6500,
    relief: 1.9,
    size: 2000,
    ads: ['CORKS', 'SURF', 'TURBO!'],
  },
  {
    stands: true,
    id: 'suzuka',
    name: 'SAKURA EIGHT',
    tag: 'Esses, blossoms and a big wheel',
    laps: 2,
    tempo: 140,
    theme: {
      sky: ['#4a86e8', '#6aa5f2', '#97c7f7', '#c4e0f8', '#f6e4ee'], haze: '#ecdfe9', ground: ['#6db35a', '#64a953'],
      road: ['#6d6b7c', '#676576'], line: '#ffffff', rumble: RED_WHITE,
      foliage: GREEN, rock: GREY_ROCK, clouds: PUFFS,
      far: { height: 40, seed: 4, top: '#8fa9cf', low: '#b4c6de' }, mid: { height: 22, seed: 8, top: '#5fa463', low: '#3c7f55' },
    },
    props: ['tree', 'tree', 'sakura', 'sakura', 'bush', 'bush', 'stand'],
    geo: SUZUKA,
    pits: true,
    zones: [
      { from: 0.14, to: 0.19, side: 0, props: ['sakura', 'sakura', 'bush'] },
      { from: 0.3, to: 0.34, side: 1, props: ['torii', 'sakura', 'sakura'] },
      { from: 0.62, to: 0.66, side: -1, props: ['torii', 'sakura', 'sakura'] },
      { from: 0.76, to: 0.8, side: 1, props: ['camper', 'camper2', 'sakura'] },
    ],
    sights: [
      ['wheel', 0.985, -13], ['wheel', 0.06, 16], ['pagoda', 0.17, -6], ['pagoda', 0.33, 7], ['footbridge', 0.4, 0], ['pagoda', 0.52, -8],
      ['pagoda', 0.66, -6], ['footbridge', 0.86, 0], ['balloon', 0.46, 15], ['balloon2', 0.74, -15],
    ],
    bridge: true,
    relief: 2,
    size: 2900,
    ads: ['RAMEN', 'BENTO', 'TURBO!'],
  },
  {
    stands: true,
    id: 'monaco',
    name: 'MONTE CASHO',
    tag: 'No room, no mercy, nice yachts',
    laps: 3,
    tempo: 124,
    theme: {
      sky: DAY, haze: '#d9e6ea', ground: ['#b9b2ac', '#b0a9a4'], road: ['#676674', '#61606e'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: GREEN, rock: GREY_ROCK, clouds: PUFFS, sea: true, paved: true,
      rail: { x: 1.25, colors: ['#f7f3e3', '#e2473f', '#7e2a3c'] },
      far: { height: 74, seed: 5, top: '#8f9bb0', low: '#b9bfca' },
    },
    props: ['flats', 'flats', 'flats2', 'flats2', 'palm', 'stand', 'bush'],
    geo: MONACO,
    coast: { from: 0.44, to: 0.93, side: -1 },
    sights: [['casino', 0.225, -6.5]],
    hillside: 3000,
    relief: 1.5,
    tunnels: [[0.49, 0.585]],
    size: 3000,
    ads: ['CASINO', 'YACHTS', 'TURBO!'],
  },
  {
    id: 'touge',
    name: 'TOFU PASS',
    tag: 'Midnight delivery. Do not spill it',
    laps: 2,
    tempo: 154,
    theme: {
      sky: ['#0a0f2a', '#121b45', '#1e2c62', '#2f437f', '#47619c'], haze: '#25325c', ground: ['#345a40', '#2e5139'],
      road: ['#57586f', '#515268'], line: '#f3e9c0', rumble: ['#c9ccd6', '#8f93a8'],
      foliage: ['#15303c', '#204c46', '#33705a', '#58a072'], rock: ['#1f2236', '#30344c', '#484d68', '#6d7390'],
      night: true, street: true, fog: 15000, rail: { x: 1.3, colors: STEEL }, stars: true, moon: true, fuji: true,
      far: { height: 78, seed: 6, top: '#2a3b70', low: '#374b84' }, mid: { height: 56, seed: 9, top: '#1a2850', low: '#22335c' },
    },
    props: ['pine', 'pine', 'cypress', 'cypress', 'pine', 'tree', 'rock', 'torii'],
    // Up one side of the mountain, five hairpins down the other
    course: [
      [120, 560, 0], [120, 470, 70], [90, 390, 55], [135, 300, 60], [195, 235, 40], [170, 150, 25], [230, 85, 45], [325, 115, 60], [420, 65, 75], [530, 95, 75],
      [640, 80, 28], [635, 155, 28], [540, 150, 60], [445, 185, 13], [540, 222, 60], [665, 208, 13], [560, 262, 60], [455, 258, 13], [520, 315, 60], [690, 300, 13],
      [600, 362, 60], [475, 350, 13], [540, 408, 60], [705, 398, 20], [665, 465, 30], [570, 440, 60], [480, 485, 60], [410, 535, 55], [310, 505, 55], [250, 585, 50],
      [190, 625, 45], [120, 625, 32],
    ],
    size: 2700,
    forest: true,
    zones: [
      { from: 0.3, to: 0.34, side: 1, props: ['cabin', 'sakura', 'sakura'] },
      { from: 0.42, to: 0.45, side: 0, props: ['sakura', 'sakura', 'pine'] },
      { from: 0.93, to: 0.98, side: -1, props: ['cabin', 'sakura', 'pine'] },
    ],
    sights: [
      ...Array.from({ length: 36 }, (_, i) => ['lantern', 0.02 + i / 37.5, i % 2 ? 1.75 : -1.75] as [string, number, number]),
      ['vending', 0.035, -1.8], ['vending', 0.32, 1.9], ['vending', 0.61, -1.9], ['vending', 0.95, -1.9], ['pagoda', 0.25, -5], ['pagoda', 0.86, 6],
    ],
    hillside: 11000,
    hills: [0, 2200, 4800, 7800, 10800, 13400, 14800, 13800, 11800, 9800, 7800, 5600, 3600, 1800, 400],
    roll: [[9, 220]],
    ads: ['TOFU', 'NOODLES', 'EUROBEAT'],
  },
  {
    id: 'nords',
    name: 'GREEN HECK',
    tag: 'Twenty kilometres of regret',
    laps: 1,
    tempo: 136,
    theme: {
      sky: ['#6f86a8', '#8499b6', '#9db0c4', '#b7c5cf', '#d0d8d6'], haze: '#bccac6', ground: ['#4f8a45', '#487f40'],
      road: ['#66656f', '#605f69'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: ['#143c34', '#1d5640', '#2f7748', '#5a9a54'], rock: GREY_ROCK, fog: 34000,
      rail: { x: 1.55, colors: STEEL }, clouds: { colors: ['#8fa0b4', '#b3c0cb', '#d5dcdf'] },
      far: { height: 54, seed: 7, top: '#6d8a92', low: '#8ba3a6' }, mid: { height: 38, seed: 3, top: '#2f6650', low: '#28584a' },
    },
    props: ['pine', 'pine', 'pine', 'tree', 'tree', 'tree', 'bush'],
    geo: NORDS,
    pits: true,
    forest: true,
    zones: [
      { from: 0.13, to: 0.15, side: -1, props: ['camper', 'camper2', 'tree'] },
      { from: 0.27, to: 0.3, side: 0, props: ['fachwerk', 'fachwerk2', 'tree'] },
      { from: 0.42, to: 0.45, side: 1, props: ['fachwerk', 'fachwerk2', 'pine'] },
      { from: 0.56, to: 0.575, side: -1, props: ['stand', 'tree'] },
      { from: 0.66, to: 0.69, side: 1, props: ['camper', 'camper2', 'pine'] },
      { from: 0.77, to: 0.79, side: -1, props: ['stand', 'camper', 'tree'] },
      { from: 0.86, to: 0.88, side: 0, props: ['fachwerk', 'fachwerk2', 'tree'] },
    ],
    sights: [
      ['castle', 0.045, 17], ['castle', 0.955, 17], ['footbridge', 0.93, 0], ['footbridge', 0.13, 0], ['footbridge', 0.285, 0], ['castle', 0.36, -17], ['footbridge', 0.5, 0],
      ['balloon', 0.2, 14], ['footbridge', 0.68, 0], ['balloon2', 0.62, -14], ['castle', 0.73, 17], ['footbridge', 0.81, 0],
    ],
    hillside: 7500,
    relief: 1.7,
    size: 7200,
    ads: ['BRATWURST', 'BREZEL', 'TURBO!'],
  },
  {
    id: 'lemans',
    name: 'LE MANGE 24',
    tag: 'Flat out until the baguettes run out',
    laps: 1,
    tempo: 142,
    theme: {
      sky: ['#5a4a9c', '#8a5fae', '#c97fae', '#f3a78f', '#ffd9a0'], haze: '#f2c49a', ground: ['#7a9a4c', '#718f46'],
      road: ['#67616f', '#615b69'], line: '#fff0cf', rumble: ['#3f6fc4', '#ffe9c4'],
      foliage: ['#2b4038', '#415a3c', '#6f7f42', '#b7a552'], rock: GREY_ROCK, dusk: true,
      clouds: { colors: ['#b36a9a', '#e58f9a', '#ffc39a'], streaks: true }, sun: true,
      far: { height: 24, seed: 8, top: '#8a6a8f', low: '#b98394' }, mid: { height: 18, seed: 2, top: '#5b6b4c', low: '#4a5a48' },
    },
    props: ['pine', 'pine', 'tree', 'tree', 'bush', 'pine', 'tree', 'house'],
    geo: LEMANS,
    pits: true,
    zones: [
      { from: 0.03, to: 0.1, side: 1, props: ['camper', 'camper2', 'bush'] },
      { from: 0.14, to: 0.165, side: -1, props: ['stand'] },
      { from: 0.3, to: 0.34, side: 1, props: ['camper', 'camper2', 'tree'] },
      { from: 0.5, to: 0.53, side: -1, props: ['stand', 'tree'] },
      { from: 0.68, to: 0.72, side: 1, props: ['stand', 'camper'] },
      { from: 0.9, to: 0.96, side: -1, props: ['stand', 'camper2'] },
    ],
    sights: [
      ['arch', 0.062, 0], ['wheel', 0.985, 15], ['footbridge', 0.975, 0], ['wheel', 0.1, -13], ['arch', 0.21, 0], ['balloon', 0.26, 13], ['footbridge', 0.33, 0],
      ['balloon2', 0.4, -13], ['arch', 0.46, 0], ['footbridge', 0.58, 0], ['balloon', 0.64, 14], ['arch', 0.74, 0], ['balloon2', 0.82, -14], ['footbridge', 0.88, 0], ['wheel', 0.93, 15],
    ],
    hillside: 1500,
    relief: 3,
    size: 5000,
    ads: ['BAGUETTE', 'FROMAGE', 'TURBO!'],
  },
  {
    id: 'sierra',
    name: 'TOASTED SIERRA',
    tag: 'Sunset, corners and steep climbs',
    laps: 3,
    tempo: 126,
    theme: {
      sky: ['#46246b', '#82306f', '#c94a5c', '#f47f4a', '#ffc46b'], haze: '#f6a55f', ground: ['#c07a48', '#b36d42'],
      road: ['#6b5a70', '#64536a'], line: '#ffe3ae', rumble: ['#f3d9a4', '#8c2f45'],
      foliage: ['#33333f', '#4c4c42', '#7d7443', '#c9a24e'], rock: ['#43263f', '#6e3a42', '#a6583f', '#e09352'], dusk: true,
      clouds: { colors: ['#a53c62', '#d9605a', '#f58c55'], streaks: true }, sun: true,
      far: { height: 62, seed: 1, top: '#b5475f', low: '#e2705a' }, mid: { height: 34, seed: 4, top: '#6b2f56', low: '#a14a55' },
    },
    props: ['cypress', 'cypress', 'pine', 'rock', 'rock', 'bush', 'pine', 'house'],
    course: [
      [300, 560, 0], [500, 565, 65], [590, 510, 55], [645, 440, 30], [540, 415, 65], [455, 390, 22], [490, 290, 45], [620, 290, 70], [735, 215, 65], [700, 105, 38],
      [600, 130, 60], [510, 85, 50], [465, 190, 26], [365, 205, 55], [320, 110, 65], [200, 65, 65], [125, 130, 38], [190, 235, 60], [300, 270, 28], [260, 345, 20],
      [150, 375, 60], [85, 470, 55], [130, 560, 55],
    ],
    zones: [
      { from: 0.14, to: 0.2, side: -1, props: ['house', 'house', 'cypress'] },
      { from: 0.4, to: 0.44, side: 1, props: ['rock', 'rock', 'cypress'] },
      { from: 0.66, to: 0.72, side: 1, props: ['house', 'house', 'cypress'] },
    ],
    sights: [
      ['windmill', 0.07, 5], ['windmill', 0.1, 7], ['bull', 0.24, -9], ['windmill', 0.33, -5], ['windmill', 0.36, -7], ['bull', 0.5, 10], ['windmill', 0.58, 5],
      ['bull', 0.77, -9], ['windmill', 0.85, 5], ['windmill', 0.88, 7], ['balloon', 0.45, -14],
    ],
    size: 1920,
    hillside: 8000,
    hills: [0, 1500, 4600, 6200, 9400, 7400, 10600, 8200, 4200, 5800, 2200, 0],
    roll: [[9, 260]],
    ads: ['BRAKES', 'GOATS', 'TURBO!'],
  },
  {
    id: 'neon',
    name: 'NEON VALLEKAS',
    tag: 'Night, neon and zero traffic lights',
    laps: 3,
    tempo: 146,
    theme: {
      sky: ['#0d0a26', '#1a1040', '#33175e', '#5e1f78', '#a32d83'], haze: '#6b2478', ground: ['#241c42', '#1f183a'],
      road: ['#39335a', '#352f54'], line: '#6ff3ee', rumble: ['#ff3f8e', '#43e7e0'],
      foliage: GREEN, rock: GREY_ROCK, night: true, street: true, lamps: true, fog: 30000, stars: true, moon: true, paved: true,
      city: { far: '#3b1a63', mid: '#1c1140', lit: ['#ffd86b', '#ffd86b', '#43e7e0', '#ff5fa8'] },
    },
    props: ['tower', 'tower', 'tower2', 'tower2', 'neon', 'kiosk', 'vending'],
    course: [
      [420, 480, 0], [245, 480, 24], [215, 412, 24], [105, 400, 28], [110, 265, 32], [300, 255, 16], [325, 100, 32], [460, 100, 15], [475, 150, 15], [560, 150, 15],
      [575, 100, 15], [690, 105, 42], [680, 235, 16], [535, 250, 22], [555, 345, 34], [770, 360, 18], [770, 480, 26],
    ],
    size: 1860,
    hillside: 1200,
    hills: [0, 0, 1900, 700, 200, 2600, 3300, 1100, -400, 0],
    roll: [[15, 130]],
    tunnels: [[0.732, 0.774]],
    ads: ['KEBAB', '24 HOURS', 'TURBO!'],
  },
  {
    // Around the old town: Senra, Alameda, Pombal, up Hortas to the Obradoiro, San Francisco, Costa Vella,
    // Rodas, Porta do Camino, Virxe da Cerca and back to Praza de Galicia
    id: 'santiago',
    name: 'SANTIAGO COMPOSTURN',
    tag: 'All roads lead here. Bring an umbrella',
    laps: 3,
    tempo: 130,
    theme: {
      sky: ['#66788f', '#7f8fa3', '#9ba8b5', '#b7c0c7', '#d2d6d6'], haze: '#bfc8cb', ground: ['#98938a', '#8d8880'],
      hills: ['#5d9450', '#528748'], paved: true, rain: true, street: true, fog: 115000,
      road: ['#5c5c69', '#555562'], line: '#f1efe8', rumble: RED_WHITE,
      foliage: ['#1f4a35', '#2f6a40', '#4c8c4a', '#86b45c'], rock: ['#57534f', '#7d776f', '#a39b8d', '#c9c0ac'],
      rail: { x: 1.3, colors: ['#cfc7b6', '#a39b8d', '#6d675f'] }, clouds: { colors: ['#8492a2', '#a9b4be', '#cdd3d6'] },
      far: { height: 34, seed: 5, top: '#64827a', low: '#8fa39e' }, mid: { height: 22, seed: 3, top: '#4c7552', low: '#5f8764' },
    },
    props: ['granite', 'soportal', 'galeria', 'galeria', 'soportal', 'tree'],
    geo: SANTIAGO,
    relief: 1.25,
    hillside: 3500,
    stands: true,
    slabs: [0.262, 0.595],
    square: { at: 0.4, x: -5, r: 14 },
    zones: [
      { from: 0.03, to: 0.24, side: -1, props: ['tree', 'tree', 'tree', 'bush'] },
      { from: 0.05, to: 0.235, side: 1, props: [], row: ['galeria', 'granite', 'soportal'] },
      { from: 0.24, to: 0.275, side: 0, props: ['tree', 'bush'] },
      { from: 0.275, to: 0.352, side: 0, props: [], row: ['soportal', 'granite', 'soportal', 'galeria'] },
      { from: 0.352, to: 0.445, side: 0, props: [] },
      { from: 0.445, to: 0.505, side: 1, props: [], row: ['soportal', 'granite'] },
      { from: 0.445, to: 0.485, side: -1, props: [], row: ['soportal', 'granite'] },
      { from: 0.485, to: 0.53, side: -1, props: [] },
      { from: 0.53, to: 0.66, side: 0, props: [], row: ['galeria', 'soportal', 'granite'] },
      { from: 0.66, to: 0.715, side: -1, props: ['tree', 'bush'] },
      { from: 0.66, to: 0.775, side: 1, props: [], row: ['soportal', 'galeria', 'granite'] },
      { from: 0.775, to: 0.83, side: 1, props: [] },
      { from: 0.78, to: 0.9, side: -1, props: ['tree', 'tree', 'bush'] },
      { from: 0.83, to: 0.95, side: 1, props: [], row: ['galeria', 'granite', 'soportal'] },
    ],
    sights: [
      ['marias', 0.062, -1.9], ['cruceiro', 0.238, -1.8], ['cathedral', 0.4121, 12.3, 90], ['berenguela', 0.4086, 21.3], ['raxoi', 0.3672, 7.9, 90], ['hostal', 0.425, -5.5, 0],
      ['pilgrims', 0.36, -1.8], ['pilgrims', 0.372, 1.8], ['pilgrims', 0.385, -1.8], ['pilgrims', 0.395, -2.6], ['pilgrims', 0.45, 1.8],
      ['convent', 0.512, -4.6], ['convent', 0.685, -6], ['pilgrims', 0.7, -1.7], ['pilgrims', 0.72, 1.7],
      ['market', 0.8, 3.6], ['horreo', 0.965, -2.4], ['cruceiro', 0.71, -2],
      ['shell', 0.03, -1.6], ['shell', 0.12, -1.6], ['shell', 0.19, -1.6], ['shell', 0.27, 1.6], ['shell', 0.34, -1.55], ['shell', 0.6, 1.55], ['shell', 0.675, -1.6], ['shell', 0.73, -1.55], ['shell', 0.85, -1.6],
    ],
    size: 2600,
    ads: ['OCTOPUS', 'UMBRELLAS', 'TURBO!'],
  },
  {
    // Montjuic, home of the Spanish Grand Prix until 1975: past the stadium, down the hairpin of Miramar and the
    // Teatre Grec to the Magic Fountain, then back up the hill by the Poble Espanyol
    id: 'barcelona',
    name: 'MONTJUICY PARK',
    tag: 'Uphill flat out, downhill eyes shut',
    laps: 3,
    tempo: 136,
    theme: {
      sky: ['#2f7de0', '#4f9cf0', '#83c0f6', '#b9dff8', '#fbe9c8'], haze: '#eedfc6', ground: ['#86a850', '#7b9d49'],
      road: ['#6f6b78', '#686472'], line: '#f7f3e3', rumble: ['#e2473f', '#ffd23f'], street: true, fog: 75000,
      foliage: ['#1f5438', '#357a43', '#5fa04a', '#a3c65c'], rock: ['#7a5a48', '#a37f60', '#c9a67e', '#e8cfa4'],
      rail: { x: 1.3, colors: STEEL }, clouds: PUFFS,
      far: { height: 38, seed: 9, top: '#8c9fbd', low: '#bcc6d2' }, mid: { height: 20, seed: 6, top: '#7c9c62', low: '#5f8a54' },
    },
    props: ['pine', 'pine', 'cypress', 'tree', 'tree', 'palm', 'bush'],
    geo: BARCELONA,
    relief: 1.4,
    hillside: 5000,
    stands: true,
    zones: [
      { from: 0.03, to: 0.1, side: 1, props: [] },
      { from: 0.45, to: 0.56, side: 1, props: ['eixample', 'eixample', 'eixample2', 'palm'] },
      { from: 0.555, to: 0.585, side: 0, props: ['palm'] },
      { from: 0.585, to: 0.66, side: 1, props: ['eixample', 'eixample2', 'eixample2', 'palm'] },
      { from: 0.66, to: 0.7, side: -1, props: [] },
    ],
    sights: [
      ['estadi', 0.07, 7], ['calatrava', 0.955, 9], ['santjordi', 0.985, 12], ['mnac', 0.574, -15, 150], ['fontmagica', 0.571, -4.5],
      ['venecia', 0.558, 4], ['venecia', 0.57, 4], ['pobleesp', 0.68, -5], ['santjordi', 0.012, 14],
    ],
    size: 3400,
    ads: ['PAELLA', 'VERMUT', 'TURBO!'],
  },
  {
    // Boavista, Portuguese Grand Prix of 1958 and 1960: seafront, the endless avenue, Antunes Guimaraes, Lidador
    // and back to the ocean along the Circunvalacao
    id: 'porto',
    name: 'BOAVISTA SOCIAL CLUB',
    tag: 'Straw bales, tiles and Atlantic wind',
    laps: 2,
    tempo: 128,
    theme: {
      sky: ['#3f7fc4', '#6aa3da', '#9cc6e6', '#cbe2ea', '#f3ead6'], haze: '#dfe6e2', ground: ['#b8ada0', '#aea396'],
      hills: ['#7aa85a', '#6e9c50'], paved: true, sea: true, street: true, fog: 75000,
      road: ['#66646f', '#605e69'], line: '#f7f3e3', rumble: RED_WHITE,
      foliage: ['#1f5438', '#2f7a46', '#4f9c50', '#8fc460'], rock: ['#57534f', '#7d776f', '#a39b8d', '#c9c0ac'],
      rail: { x: 1.3, colors: ['#f3d98a', '#d9b04f', '#9a7434'] }, clouds: PUFFS,
      far: { height: 26, seed: 7, top: '#8fa3b8', low: '#b9c6cc' },
    },
    props: ['azulejo', 'azulejo', 'azulejo2', 'azulejo2', 'granite', 'tree'],
    geo: PORTO,
    relief: 1.2,
    hillside: 2500,
    stands: true,
    coast: { from: 0, to: 0.066, side: 1 },
    zones: [
      { from: 0.0, to: 0.24, side: -1, props: ['tree', 'tree', 'pine', 'bush'] },
      { from: 0.68, to: 0.82, side: -1, props: ['tree', 'pine', 'azulejo2'] },
      { from: 0.82, to: 0.95, side: -1, props: ['tree', 'tree', 'pine', 'bush'] },
    ],
    sights: [
      ['anemona', 0.99, 4], ['queijo', 0.058, 3.6], ['tram', 0.14, 1.9], ['tram', 0.27, -1.9], ['tram', 0.42, 1.9], ['tram', 0.51, -1.9], ['tram', 0.9, 1.9],
    ],
    size: 4600,
    ads: ['PASTEIS', 'PORT WINE', 'TURBO!'],
  },
  {
    // Two islands of a certain city of 1986: the beach front, a bridge, downtown and another bridge back
    id: 'vice',
    name: 'VICE VERSA BEACH',
    tag: 'Pastel suits, neon hotels, always 1986',
    laps: 3,
    tempo: 118,
    theme: {
      sky: ['#3b2a7a', '#7a3f9a', '#d0559a', '#ff8a7a', '#ffd08a'], haze: '#f7a894', ground: ['#c9a7a4', '#bf9c9c'],
      hills: ['#ecd09c', '#e0c28c'], paved: true, street: true, dusk: true, sea: true, sun: true, lamps: true, fog: 80000,
      road: ['#6b6078', '#655a72'], line: '#fff0d8', rumble: ['#ff6fa8', '#fff5e8'],
      foliage: ['#1f4a48', '#2f7058', '#55a066', '#b8c868'], rock: ['#5a4660', '#8a6a78', '#c09a94', '#f0ccb0'],
      rail: { x: 1.3, colors: ['#fff5e8', '#ffb3c6', '#c0759a'] }, clouds: { colors: ['#b04a8c', '#f0708c', '#ffb08a'], streaks: true },
      city: { far: '#d87892', mid: '#b8608e', lit: ['#ffd98a', '#ffd98a', '#ff9fc8', '#8af0e8'], low: true },
    },
    props: ['deco', 'deco2', 'deco3', 'palm', 'palm', 'palm'],
    course: [
      [760, 470, 0], [760, 230, 14], [700, 215, 18], [690, 95, 38], [300, 95, 16], [295, 170, 16], [215, 185, 24], [215, 270, 15], [120, 290, 38], [130, 375, 32],
      [205, 395, 20], [215, 515, 36], [330, 512, 80], [400, 490, 80], [480, 528, 80], [560, 495, 80], [640, 525, 40], [690, 575, 25], [760, 560, 16],
    ],
    water: [505, 303, 165, 265],
    coast: { from: 0, to: 0.112, side: 1, beach: 7600, climb: 0 },
    span: { from: 0.228, to: 0.352 },
    size: 2280,
    hillside: 0,
    hills: [500, 450, 480, 520, 900, 2100, 2600, 2000, 900, 620, 520, 600, 560, 600, 1200, 1700, 1700, 1300, 700, 520],
    zones: [
      { from: 0.01, to: 0.11, side: -1, props: [], row: ['deco', 'deco2', 'deco3'] },
      { from: 0.13, to: 0.17, side: 0, props: [], row: ['deco2', 'deco', 'deco3'] },
      { from: 0.17, to: 0.228, side: 0, props: ['palm', 'palm', 'bush'] },
      { from: 0.4, to: 0.5, side: 0, props: [], row: ['deco3', 'deco2', 'deco'] },
      { from: 0.5, to: 0.67, side: 0, props: ['palm', 'deco', 'deco3', 'neon', 'palm'] },
      { from: 0.68, to: 0.91, side: 0, props: ['palm'] },
      { from: 0.96, to: 0.99, side: -1, props: [], row: ['deco2', 'deco', 'deco3'] },
    ],
    sights: [
      ...[0.02, 0.055, 0.09].map((at) => ['lifeguard', at, 4.6] as [string, number, number]),
      ...[0.012, 0.028, 0.036, 0.045, 0.064, 0.072, 0.08, 0.098, 0.106].map((at, i) => ['parasol', at, i % 2 ? 3.2 : 5.8] as [string, number, number]),
    ],
    ads: ['ICE CREAM', 'FLASH FM', 'TURBO!'],
  },
  {
    // A road at the bottom of a desert canyon, somewhere with two suns
    id: 'canyon',
    name: 'TWIN SUNS CANYON',
    tag: 'These are not the lap times you want',
    laps: 2,
    tempo: 144,
    theme: {
      sky: ['#4a7ab8', '#7fa4c8', '#c2c4b8', '#f0cf98', '#ffdca0'], haze: '#f2cf98', ground: ['#d8a765', '#cc9a5a'],
      road: ['#7f7068', '#786a62'], line: '#fff0d0', rumble: ['#e2673f', '#fff0d0'],
      foliage: ['#5a5a34', '#7a7440', '#a3944c', '#cdb868'], rock: ['#7a4632', '#a8663f', '#cf8f55', '#efc07c'], sun: true, twin: true, fog: 60000,
      clouds: { colors: ['#d0b090', '#ecd0a4', '#fff0cc'], streaks: true },
      far: { height: 70, seed: 3, top: '#c98a58', low: '#e6b880' }, mid: { height: 40, seed: 9, top: '#b87448', low: '#d49a60' },
    },
    props: ['rock', 'rock', 'rock', 'bush'],
    course: [
      [500, 560, 0], [400, 560, 50], [345, 515, 32], [270, 560, 50], [160, 550, 55], [155, 440, 42], [245, 400, 16], [150, 345, 13], [230, 285, 22], [120, 215, 65],
      [150, 105, 55], [270, 110, 60], [320, 215, 30], [425, 195, 30], [470, 100, 50], [620, 75, 95], [735, 140, 75], [700, 255, 32], [610, 270, 20], [625, 335, 32],
      [705, 355, 14], [645, 412, 14], [780, 435, 32], [770, 545, 50], [620, 560, 95],
    ],
    desert: true,
    canyon: 7500,
    hillside: 2200,
    size: 2660,
    hills: [0, 0, 300, 1500, 3200, 4300, 3400, 4600, 6300, 5600, 3600, 4200, 5200, 3300, 1900, 2600, 1200, 100],
    roll: [[13, 190]],
    tunnels: [[0.6, 0.645]],
    zones: [
      { from: 0, to: 0.06, side: 0, props: ['stand', 'stand', 'camper'] },
      { from: 0.2, to: 0.27, side: 0, props: ['dome', 'dome2', 'vaporator', 'rock'] },
      { from: 0.46, to: 0.52, side: 1, props: ['dome2', 'vaporator', 'dome'] },
      { from: 0.74, to: 0.8, side: -1, props: ['dome', 'vaporator', 'rock'] },
      { from: 0.93, to: 0.99, side: 0, props: ['stand', 'stand', 'vaporator'] },
    ],
    sights: [
      ['pennants', 0.015, 0], ['pennants', 0.04, 0], ['rockarch', 0.11, 0], ['spire', 0.14, -3.6], ['spire', 0.175, 3.6], ['rockarch', 0.3, 0], ['spire', 0.33, -3.6],
      ['spire', 0.36, 3.6], ['rockarch', 0.42, 0], ['spire', 0.55, -3.6], ['rockarch', 0.69, 0], ['spire', 0.72, 3.6], ['spire', 0.83, -3.6], ['rockarch', 0.87, 0], ['pennants', 0.95, 0], ['pennants', 0.975, 0],
    ],
    ads: ['CANTINA', 'SPARE PARTS', 'TURBO!'],
  },
  {
    // Any American town on the night of the storm. The clock of the town hall has stopped
    id: 'hillvalley',
    name: 'HILL ALLEY 85',
    tag: 'Where we go we do need roads',
    laps: 3,
    tempo: 134,
    theme: {
      sky: ['#0c1024', '#161c38', '#232c50', '#36426c', '#4c5a86'], haze: '#2c3658', ground: ['#4a4a5c', '#444456'], hills: ['#2f5340', '#2a4b3a'],
      road: ['#40414f', '#3b3c4a'], line: '#ffe08a', rumble: ['#f1efe8', '#c0303c'], paved: true, night: true, street: true, lamps: true, rain: true, storm: true, fog: 45000,
      foliage: ['#122e30', '#1d4a40', '#347050', '#5f9a62'], rock: ['#2a2c40', '#44465e', '#646684', '#8a8ca8'], rail: { x: 1.4, colors: ['#e6e4ec', '#a7a4b8', '#5b586e'] },
      far: { height: 40, seed: 4, top: '#1f2a4c', low: '#2c3860' }, mid: { height: 24, seed: 8, top: '#182440', low: '#22304f' },
    },
    props: ['tree', 'tree', 'suburb', 'suburb2', 'tree', 'bush'],
    course: [
      [610, 440, 0], [330, 440, 12], [325, 325, 24], [430, 300, 15], [440, 190, 45], [510, 90, 50], [620, 95, 30], [620, 175, 14], [710, 180, 14], [730, 95, 22],
      [820, 120, 45], [800, 215, 55], [720, 245, 18], [750, 315, 32], [835, 340, 42], [825, 440, 18], [755, 440, 18], [720, 472, 22], [680, 440, 20],
    ],
    size: 2060,
    hillside: 5000,
    hills: [0, 0, 0, 50, 300, 900, 2300, 3900, 4400, 3500, 2500, 2900, 1700, 700, 100, 0],
    zones: [
      { from: 0.962, to: 1, side: 0, props: [], row: ['brick', 'brick2', 'brick3'] },
      { from: 0, to: 0.14, side: 1, props: [], row: ['brick2', 'brick', 'brick3'] },
      { from: 0, to: 0.089, side: -1, props: [], row: ['brick3', 'brick', 'brick2'] },
      { from: 0.103, to: 0.125, side: -1, props: [], row: ['brick2', 'brick3', 'brick'] },
      { from: 0.08, to: 0.2, side: -1, props: [] },
      { from: 0.17, to: 0.21, side: 1, props: [], row: ['brick', 'brick3', 'brick2'] },
      { from: 0.2, to: 0.27, side: 0, props: ['tree', 'suburb', 'bush'] },
      { from: 0.33, to: 0.55, side: 0, props: ['pine', 'pine', 'tree', 'suburb'] },
      { from: 0.6, to: 0.8, side: 0, props: ['suburb', 'tree', 'bush', 'suburb2'] },
    ],
    sights: [
      ['courthouse', 0.1602, -10.37, 90], ['cinema', 0.096, -2.4], ['diner', 0.2, -2.5], ['gas', 0.25, 3.8], ['mallsign', 0.42, -2.4], ['mallsign', 0.82, 2.4], ['gas', 0.85, -3.8], ['diner', 0.9, -4],
      ['camper', 0.44, 4], ['camper2', 0.46, 4],
    ],
    ads: ['PLUTONIUM', '88 MPH', 'TURBO!'],
  },
  {
    // The chase of Bullitt, more or less: streets like ski jumps, the bay and the red bridge
    id: 'frisco',
    name: 'SAN FRANTIC',
    tag: 'Mind the hill. And the one after that',
    laps: 2,
    tempo: 138,
    theme: {
      sky: ['#5a94d8', '#80b0e4', '#a9cbec', '#cfe0ea', '#eee9dc'], haze: '#dbe4e6', ground: ['#b5afac', '#aca6a4'],
      hills: ['#a8ac68', '#9ca060'], paved: true, street: true, sea: true, fog: 80000,
      road: ['#6a6974', '#64636e'], line: '#ffe08a', rumble: ['#c8452c', '#f7f3e3'],
      foliage: ['#1f4f3a', '#347248', '#5a9a54', '#9cc068'], rock: ['#5a504c', '#83766c', '#ad9d8a', '#d5c6a8'],
      rail: { x: 1.3, colors: ['#efeae0', '#c2bab0', '#827a78'] }, clouds: { colors: ['#c2ccd6', '#e0e6ea', '#ffffff'], streaks: true },
      far: { height: 30, seed: 6, top: '#9aa678', low: '#b8c0a4' }, city: { far: '#a9b4c6', mid: '#8f9cb4', lit: ['#c5d2e2', '#8b9ab4'], low: true },
    },
    props: ['victorian', 'victorian2', 'victorian3', 'tree', 'victorian'],
    course: [
      [720, 500, 0], [720, 330, 14], [640, 325, 14], [630, 262, 18], [560, 250, 14], [560, 82, 22], [165, 82, 32], [125, 170, 42], [165, 240, 28], [290, 245, 9.5],
      [240, 275, 9.5], [290, 305, 9.5], [240, 335, 9.5], [292, 366, 10], [265, 450, 16], [400, 450, 16], [415, 518, 16], [330, 532, 16], [325, 594, 14], [520, 594, 15],
      [535, 550, 15], [600, 550, 15], [615, 594, 15], [720, 594, 18],
    ],
    water: [330, 60, 190, 125],
    coast: { from: 0.243, to: 0.41, side: 1, climb: 2500 },
    span: { from: 0.243, to: 0.398, cables: '#c8452c' },
    size: 2480,
    hillside: 2500,
    hills: [
      600, 700, 1700, 2750, 3350, 4550, 4650, 4750, 4800, 5250, 6400, 6800, 6900, 7000, 7600, 8700, 7950, 6500, 5900, 4800,
      4500, 4400, 4400, 4400, 4400, 4400, 4400, 4400, 4400, 4400, 4400, 4450, 4500, 4550, 4850, 5500, 6150, 6500, 7000, 8000,
      8600, 8700, 8050, 7200, 6400, 5550, 4750, 3900, 3100, 2300, 2150, 2150, 2700, 3950, 4050, 4150, 4250, 5000, 5900, 5950,
      6000, 6000, 5550, 4450, 4100, 5200, 5700, 5350, 4450, 4250, 4200, 4150, 3700, 2700, 2450, 1850, 900, 800, 750, 650,
    ],
    zones: [
      { from: 0, to: 0.212, side: 0, props: [], row: ['victorian', 'victorian2', 'victorian3'] },
      { from: 0.212, to: 0.243, side: 0, props: ['tree', 'pine', 'cypress'] },
      { from: 0.398, to: 0.48, side: 0, props: ['pine', 'cypress', 'tree', 'pine'] },
      // The crooked street: hedges and flower beds between the bends
      { from: 0.48, to: 0.505, side: 0, props: [], row: ['victorian', 'victorian3', 'victorian2'] },
      { from: 0.505, to: 0.61, side: 0, props: ['bush', 'bush', 'tree', 'bush'] },
      { from: 0.61, to: 0.78, side: 0, props: [], row: ['victorian3', 'victorian', 'victorian2'] },
      { from: 0.78, to: 0.99, side: 0, props: [], row: ['brick', 'victorian2', 'brick3', 'victorian'] },
    ],
    sights: [
      ['pyramid', 0.03, -14], ['pyramid', 0.95, 18], ['dragongate', 0.81, 0], ['dragongate', 0.65, 0],
      ['tower-bridge', 0.243 + 0.155 * 0.2, 0], ['tower-bridge', 0.243 + 0.155 * 0.8, 0],
    ],
    ads: ['SOURDOUGH', 'CHOCOLATE', 'TURBO!'],
  },
];

/** Same start, everything else in the opposite order */
const back = <T>([first, ...rest]: T[]): T[] => [first, ...rest.reverse()];
const flipped = new Map<TrackDef, TrackDef>();

/** The same place driven the other way round: what was on your left is now on your right */
export function reversed(def: TrackDef): TrackDef {
  let r = flipped.get(def);
  if (!r) {
    const swap = <T extends { from: number; to: number }>(z: T): T => ({ ...z, from: 1 - z.to, to: 1 - z.from });
    r = {
      ...def,
      id: `${def.id}-r`,
      reverse: true,
      outline: def.outline && back(def.outline),
      course: def.course && back(def.course),
      hills: def.hills && back(def.hills),
      roll: def.roll?.map(([waves, size]) => [waves, -size]),
      tunnels: def.tunnels?.map(([a, b]) => [1 - b, 1 - a]),
      slabs: def.slabs && [1 - def.slabs[1], 1 - def.slabs[0]],
      square: def.square && { ...def.square, at: 1 - def.square.at, x: -def.square.x },
      span: def.span && swap(def.span),
      coast: def.coast && { ...swap(def.coast), side: -def.coast.side },
      zones: def.zones?.map((z) => ({ ...swap(z), side: -z.side })),
      sights: def.sights?.map(([sprite, at, x, turn]) => [sprite, 1 - at, -x, turn]),
    };
    flipped.set(def, r);
  }
  return r;
}

/** Point on a closed Catmull-Rom curve, one dimension at a time */
function spline(at: (k: number) => number, f: number): number {
  const [a, b, c, d] = [at(-1), at(0), at(1), at(2)];
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
}

/** Straights joined by arcs, as a dense line that starts at the first point */
export function rounded(course: [number, number, number][]): [number, number][] {
  const n = course.length;
  const out: [number, number][] = [];
  course.forEach(([x, y, r], i) => {
    const [px, py] = course[(i - 1 + n) % n];
    const [qx, qy] = course[(i + 1) % n];
    const a = Math.atan2(y - py, x - px);
    const b = Math.atan2(qy - y, qx - x);
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    if (!r || Math.abs(turn) < 0.01) return void out.push([x, y]);
    const cut = r * Math.tan(Math.abs(turn) / 2);
    const side = Math.sign(turn);
    // Centre of the arc: beside the point where it starts
    const cx = x - Math.cos(a) * cut - Math.sin(a) * side * r;
    const cy = y - Math.sin(a) * cut + Math.cos(a) * side * r;
    const steps = Math.ceil(Math.abs(turn) / 0.05);
    for (let k = 0; k <= steps; k++) {
      const t = a + (turn * k) / steps;
      out.push([cx + Math.sin(t) * side * r, cy - Math.cos(t) * side * r]);
    }
  });
  return out;
}

function decode(geo: Geo): [number, number][] {
  let x = 0;
  let y = 0;
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i < geo.path.length; i += 2) {
    x += geo.path.charCodeAt(i) - 78;
    y += geo.path.charCodeAt(i + 1) - 78;
    pts.push([x, y]);
  }
  return pts;
}

type Point = { x: number; y: number };

/** Evenly spaced points, `step` apart, along a closed line */
function resample(line: Point[], step: number): Point[] {
  const d = [0];
  for (let i = 0; i < line.length; i++) {
    const b = line[(i + 1) % line.length];
    d.push(d[i] + Math.hypot(b.x - line[i].x, b.y - line[i].y));
  }
  const total = d[line.length];
  const n = Math.round(total / step);
  const out: Point[] = [];
  for (let i = 0, k = 0; i < n; i++) {
    const want = (i / n) * total;
    while (d[k + 1] < want) k++;
    const f = (want - d[k]) / (d[k + 1] - d[k] || 1);
    const a = line[k];
    const b = line[(k + 1) % line.length];
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return out;
}

/** Curvature of a closed line at a point, measured over `w` points each way */
function bendAt(p: Point[], i: number, w: number): number {
  const n = p.length;
  const a = p[(i - w + n) % n];
  const q = p[i];
  const b = p[(i + w) % n];
  const [ux, uy, vx, vy] = [q.x - a.x, q.y - a.y, b.x - q.x, b.y - q.y];
  const turn = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  return (turn * 2) / (Math.hypot(ux, uy) + Math.hypot(vx, vy));
}
const bends = (p: Point[], w: number) => p.map((_, i) => bendAt(p, i, w));

/** Finds road points near a place, without checking the whole lap */
export class Nearby {
  private readonly cells = new Map<number, number[]>();
  constructor(private readonly pts: { x: number; z: number }[], private readonly size: number) {
    pts.forEach((p, i) => {
      const k = this.key(Math.floor(p.x / size), Math.floor(p.z / size));
      const c = this.cells.get(k);
      if (c) c.push(i);
      else this.cells.set(k, [i]);
    });
  }
  private key = (a: number, b: number) => (a + 5000) * 10007 + b + 5000;

  within(x: number, z: number, r: number): number[] {
    const [a, b] = [Math.floor(x / this.size), Math.floor(z / this.size)];
    const reach = Math.ceil(r / this.size);
    const out: number[] = [];
    for (let j = -reach; j <= reach; j++) {
      for (let k = -reach; k <= reach; k++) {
        for (const i of this.cells.get(this.key(a + j, b + k)) ?? []) {
          if (Math.hypot(this.pts[i].x - x, this.pts[i].z - z) < r) out.push(i);
        }
      }
    }
    return out;
  }

  /** Closest accepted point and its distance; reaches at least one cell size away */
  closest(x: number, z: number, accept?: (i: number) => boolean): { i: number; d: number } {
    const a = Math.floor(x / this.size);
    const b = Math.floor(z / this.size);
    let best = { i: -1, d: Infinity };
    for (let j = -1; j <= 1; j++) {
      for (let k = -1; k <= 1; k++) {
        for (const i of this.cells.get(this.key(a + j, b + k)) ?? []) {
          const d = Math.hypot(this.pts[i].x - x, this.pts[i].z - z);
          if (d < best.d && (!accept || accept(i))) best = { i, d };
        }
      }
    }
    return best;
  }
}

/** Widest strip of grass beside the road */
export const SHOULDER = 2600;
/** Width of the embankment between the flat shoulder and the terrain */
export const bank = (s: Segment, side: number) => {
  const t = Math.max(0, Math.min(1, (s.room[side] - 1300) / (SHOULDER - 1300)));
  return 260 + 1300 * t * t * (3 - 2 * t);
};
/** The same at the bottom of a canyon */
export const NARROW = 1450;
/** With no barrier in sight, this is as far from the road as you can go */
export const OPEN = 3;
/** Inner half width of the tunnels */
export const TUBE = 1.3;

export function buildTrack(def: TrackDef): Track {
  const outline = def.course ? rounded(def.course) : def.geo ? (def.reverse ? back(decode(def.geo)) : decode(def.geo)) : def.outline!;
  const at = <T>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length];

  // 1. The outline, as a smooth curve at world scale
  const SUB = def.course ? 1 : def.geo ? 6 : 24;
  const fine: Point[] = [];
  for (let i = 0; i < outline.length * SUB; i++) {
    const k = Math.floor(i / SUB);
    const f = (i % SUB) / SUB;
    fine.push({ x: spline((j) => at(outline, k + j)[0], f), y: spline((j) => at(outline, k + j)[1], f) });
  }
  let total = 0;
  fine.forEach((p, i) => (total += Math.hypot(at(fine, i + 1).x - p.x, at(fine, i + 1).y - p.y)));
  const scale = (def.size * SEG) / total;
  let line = resample(fine.map((p) => ({ x: p.x * scale, y: p.y * scale })), SEG);
  // Round off the hairpins that are too tight for a road this wide
  // Only the neighbourhood of the tight ones can change, so that is all it looks at
  let watch = new Set(line.keys());
  for (let pass = 0; pass < 400; pass++) {
    const soft = new Set<number>();
    for (const i of watch) {
      if (Math.abs(bendAt(line, i, 3)) > 1 / 1950) for (let j = -9; j <= 9; j++) soft.add((i + j + line.length) % line.length);
    }
    if (!soft.size) break;
    const old = line;
    line = old.slice();
    watch = new Set();
    for (const i of soft) {
      const [p, q, r] = [old[i], at(old, i - 1), at(old, i + 1)];
      line[i] = { x: p.x * 0.5 + (q.x + r.x) * 0.25, y: p.y * 0.5 + (q.y + r.y) * 0.25 };
      for (let j = -4; j <= 4; j++) watch.add((i + j + line.length) % line.length);
    }
  }
  line = resample(line, SEG);
  const n = line.length;
  const bend = bends(line, 5);

  // 2. Heights. Real metres are scaled by the same factor as the lap length
  const hills = def.geo ? (def.reverse ? back(def.geo.elev) : def.geo.elev).map((e) => e * ((n * SEG) / def.geo!.metres) * (def.relief ?? 1)) : def.hills!;
  const heights = line.map((_, i) => {
    const h = (i / n) * hills.length;
    const k = Math.floor(h);
    let y = spline((j) => at(hills, k + j), h - k);
    for (const [waves, size] of def.roll ?? []) y += Math.sin((i / n) * waves * Math.PI * 2) * size;
    return y;
  });

  const xs = line.map((p) => p.x);
  const zs = line.map((p) => p.y);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...zs) - z0];
  const span = Math.max(w, h);
  const segs: Segment[] = line.map((p, i) => {
    const [a, b] = [at(line, i - 1), at(line, i + 1)];
    return {
      x: p.x, y: heights[i], z: p.y, heading: Math.atan2(b.y - a.y, b.x - a.x), bend: bend[i], grade: 0, dip: 0,
      tunnel: (def.tunnels ?? []).some(([s, e]) => i / n >= s && i / n < e), mu: 1, room: [SHOULDER, SHOULDER], wall: [OPEN, OPEN], line: 0, arc: 0, pace: 0, props: [],
      mx: (p.x - x0 + (span - w) / 2) / span, my: (p.y - z0) / span,
    };
  });
  const near = new Nearby(segs, 3600);
  const apart = (i: number, j: number) => Math.min(Math.abs(i - j), n - Math.abs(i - j));
  if (def.bridge) lift(segs, near, apart);
  segs.forEach((s, i) => (s.grade = (at(segs, i + 2).y - at(segs, i - 2).y) / (4 * SEG)));
  segs.forEach((s, i) => (s.dip = (at(segs, i + 3).grade - at(segs, i - 3).grade) / (6 * SEG)));

  // 3. How wide the ground beside the road can be before it runs into something
  segs.forEach((s, i) => {
    for (const side of [0, 1] as const) {
      const [nx, nz] = [-Math.sin(s.heading) * (side ? 1 : -1), Math.cos(s.heading) * (side ? 1 : -1)];
      let room = HALF;
      while (room < SHOULDER) {
        const d = room + 200;
        if (near.closest(s.x + nx * d, s.z + nz * d, (j) => apart(i, j) > 4 && !(def.bridge && Math.abs(segs[j].y - s.y) > 900)).d < d - 20) break;
        room = d;
      }
      s.room[side] = room;
    }
  });
  // Narrowest value around, then averaged: a barrier with no steps in it
    for (const f of [(v: number[]) => Math.min(...v), (v: number[]) => v.reduce((a, b) => a + b) / v.length]) {
    const old = segs.map((s) => s.room);
    segs.forEach((s, i) => (s.room = [0, 1].map((side) => f([-4, -3, -2, -1, 0, 1, 2, 3, 4].map((j) => at(old, i + j)[side]))) as [number, number]));
  }
  segs.forEach((s, i) => {
    if (def.bridge) {
      const under = near.closest(s.x, s.z, (j) => apart(i, j) > 100);
      s.bridge = under.d < 1900 && segs[under.i].y < s.y - 600;
      // Near the flyover the embankment gets narrower, so it never lands on the road below. If it still would, the flyover starts here
      for (const side of [0, 1] as const) {
        const buries = () => {
          const reach = s.room[side] + bank(s, side);
          for (let d = HALF; d < reach + 200; d += 200) {
            const x = Math.min(d, reach) * (side ? 1 : -1);
            const hit = near.closest(s.x - Math.sin(s.heading) * x, s.z + Math.cos(s.heading) * x, (j) => apart(i, j) > 100);
            if (hit.d < HALF * 1.3 && segs[hit.i].y < s.y - 300) return true;
          }
          return false;
        };
        while (!s.bridge && buries()) {
          if (s.room[side] > HALF * 1.2 + 100) s.room[side] -= 100;
          else s.bridge = true;
        }
      }
      if (s.bridge) s.room = [HALF * 1.2, HALF * 1.2];
    }
    if (def.coast && i / n >= def.coast.from && i / n < def.coast.to) s.room[def.coast.side > 0 ? 1 : 0] = Math.min(s.room[def.coast.side > 0 ? 1 : 0], 1350);
    s.wall = s.room.map((r) => (s.tunnel ? TUBE : Math.max(1.12, Math.min(def.theme.rail?.x ?? OPEN, r / HALF - 0.04)))) as [number, number];
  });

  if (def.span || def.canyon) {
    segs.forEach((s, i) => {
      if (def.span && i / n >= def.span.from && i / n < def.span.to) {
        s.bridge = true;
        s.room = [HALF * 1.2, HALF * 1.2];
      } else if (def.canyon) s.room = [Math.min(s.room[0], NARROW), Math.min(s.room[1], NARROW)];
      if (!s.tunnel) s.wall = s.room.map((r) => Math.max(1.12, Math.min(def.theme.rail?.x ?? OPEN, r / HALF - 0.04))) as [number, number];
    });
  }
  // Where the lap crosses itself on the level, barriers open up to let the other road through
  const walls = segs.map((s) => s.wall);
  segs.forEach((s, i) => {
    for (const side of [0, 1] as const) {
      const x = walls[i][side] * HALF * (side ? 1 : -1);
      if (s.tunnel || walls[i][side] >= OPEN) continue;
      const other = near.closest(s.x - Math.sin(s.heading) * x, s.z + Math.cos(s.heading) * x, (j) => apart(i, j) > 20 && Math.abs(segs[j].y - s.y) < 600);
      if (other.d > HALF * 1.1) continue;
      for (let k = -8; k <= 8; k++) {
        const o = at(segs, i + k);
        const wide = Math.max(o.wall[side], OPEN - Math.abs(k) * 0.24);
        o.wall = side ? [o.wall[0], wide] : [wide, o.wall[1]];
        o.gap = side ? [o.gap?.[0] ?? false, true] : [true, o.gap?.[1] ?? false];
      }
    }
  });

  segs.forEach((s, i) => {
    const wet = def.theme.rain && !s.tunnel;
    const slab = def.slabs && i / n >= def.slabs[0] && i / n < def.slabs[1];
    s.mu = (wet ? WET : 1) * (slab ? (wet ? SLABS.wet : SLABS.dry) : 1);
  });
  racingLine(segs);
  dress(def, segs, near, apart);
  return { def, segs, length: n * SEG, scale };
}

/** Where the lap crosses itself, raises the second pass so that it flies over the first */
function lift(segs: Segment[], near: Nearby, apart: (i: number, j: number) => number): void {
  const n = segs.length;
  for (let i = 0; i < n; i++) {
    const hit = near.closest(segs[i].x, segs[i].z, (j) => apart(i, j) > 100);
    if (hit.d > SEG * 0.75 || hit.i > i) continue;
    const over = segs[hit.i].y + 1250 - segs[i].y;
    const SPREAD = 110;
    for (let j = -SPREAD; j <= SPREAD; j++) segs[(i + j + n) % n].y += over * (0.5 + 0.5 * Math.cos((j / SPREAD) * Math.PI));
    return;
  }
}

/** Relaxes an elastic band inside the road, then works out how fast each point can be taken */
function racingLine(segs: Segment[]): void {
  const n = segs.length;
  const o = new Float64Array(n);
  const px = new Float64Array(n);
  const pz = new Float64Array(n);
  const nx = segs.map((s) => -Math.sin(s.heading));
  const nz = segs.map((s) => Math.cos(s.heading));
  const MAX = HALF * 0.72;
  const place = (i: number) => {
    px[i] = segs[i].x + nx[i] * o[i];
    pz[i] = segs[i].z + nz[i] * o[i];
  };
  for (let i = 0; i < n; i++) place(i);
  for (const m of [40, 24, 12, 6]) {
    for (let pass = 0; pass < 40; pass++) {
      for (let i = 0; i < n; i++) {
        const a = (i - m + n) % n;
        const b = (i + m) % n;
        const pull = ((px[a] + px[b]) / 2 - px[i]) * nx[i] + ((pz[a] + pz[b]) / 2 - pz[i]) * nz[i];
        o[i] = Math.max(-MAX, Math.min(MAX, o[i] + pull * 0.35));
        place(i);
      }
    }
  }
  const curve = bends(Array.from(px, (x, i) => ({ x, y: pz[i] })), 6);
  segs.forEach((s, i) => {
    s.line = o[i] / HALF;
    s.arc = curve[i];
    // Crests take grip away and dips give it, as in Vehicle.step
    const flat = (GRIP * s.mu) / Math.max(1e-6, Math.abs(curve[i]));
    s.pace = Math.sqrt(flat * bumpAt(s.dip, flat));
  });
  // Braking zones: go round twice, backwards
  for (let i = 2 * n; i > 0; i--) {
    const s = segs[(i - 1) % n];
    s.pace = Math.min(s.pace, Math.sqrt(segs[i % n].pace ** 2 + 2 * BRAKING * s.mu * 0.72 * SEG));
  }
}

/** Wide things: they need more distance, or a corner would end up on the kerb */
const WIDE = /^(deco|suburb|brick|victorian|dome|flats|tower|granite|galeria|eixample|azulejo|house|cabin|fachwerk|camper)/;

/** Length of the facades that can stand in a row, in segments */
const FACADE: Record<string, number> = { granite: 7.7, soportal: 7.7, galeria: 7.7, deco: 9, deco2: 9, deco3: 9, brick: 8.4, brick2: 8.4, brick3: 8.4, victorian: 6, victorian2: 6, victorian3: 6 };

function dress(def: TrackDef, segs: Segment[], near: Nearby, apart: (i: number, j: number) => number): void {
  const n = segs.length;
  const at = (i: number) => segs[((i % n) + n) % n];
  const rand = rng(def.id.length * 977 + def.tempo);
  const { lamps, rail } = def.theme;
  const edge = rail ? rail.x + 0.15 : 1.35;
  const add = (i: number, sprite: string, x: number, margin = 500) => {
    const s = segs[i];
    const px = s.x - Math.sin(s.heading) * x * HALF;
    const pz = s.z + Math.cos(s.heading) * x * HALF;
    // Never on top of another stretch of road
    if (near.closest(px, pz, (j) => apart(i, j) > 6).d > Math.min(HALF + margin, Math.abs(x) * HALF - 30)) s.props.push({ sprite, x });
  };
  const zoneAt = (i: number, side: number) => def.zones?.find((z) => i / n >= z.from && i / n < z.to && (!z.side || z.side === side));
  /** Rows of houses and squares have no room for billboards */
  const street = (z?: { props: string[]; row?: string[] }) => !!z && (!!z.row || !z.props.length);
  const inside = segs.reduce((sum, s) => sum + s.bend, 0) < -1e-4 ? -1 : 1;
  for (let i = 12; i < n - 6; i++) {
    const s = segs[i];
    // Nothing inside tunnels or poking through their mouths
    if ([-8, 0, 8].some((j) => at(i + j).tunnel)) continue;
    if (s.bridge && def.span) continue;
    const ahead = at(i + 22).bend;
    if (lamps && i % 26 === 0) {
      // Always behind the barrier. With no barrier, further back around corners, where cars run wide
      const corner = [-24, -16, -8, 0, 8, 16].some((j) => Math.abs(at(i + j).bend) > 1 / 9000);
      const post = rail ? edge : corner ? 1.85 : 1.25;
      add(i, 'lampL', -post, 200);
      add(i, 'lampR', post, 200);
    }
    if ((def.stands || def.pits) && (i < 130 || i > n - 100)) {
      if (def.stands && i % 18 === 0) add(i, 'stand', -inside * (edge + 1.1));
      if (def.pits && i % 22 === 0) add(i, 'pits', inside * (edge + 1.5));
      else if (def.stands && !def.pits && i % 36 === 0) add(i, 'stand', inside * (edge + 1.1));
      continue;
    }
    // Chevrons on the outside of the tighter corners
    if (Math.abs(s.bend) > 1 / 7000 && i % 8 === 0) add(i, s.bend > 0 ? 'arrowR' : 'arrowL', s.bend > 0 ? -edge - 0.1 : edge + 0.1, 100);
    else if (Math.abs(ahead) < 1 / 9000 && i % 110 === 40 && !street(zoneAt(i, i % 220 < 110 ? -1 : 1))) add(i, 'ad' + (((i / 110) | 0) % 3), i % 220 < 110 ? -edge - 0.7 : edge + 0.7);
    if (i % 3 === 0) {
      for (const side of def.forest ? [-1, 1, -1, 1] : [-1, 1]) {
        // The waterfront stays open: just a palm tree here and there
        const quay = def.coast && i / n > def.coast.from && i / n < def.coast.to && side === def.coast.side;
        if (quay) {
          if (i % 24 === 0) add(i, 'palm', side * 1.55, 100);
          continue;
        }
        const list = zoneAt(i, side)?.props ?? def.props;
        if (!list.length || rand() >= 0.7) continue;
        const sprite = list[(rand() * list.length) | 0];
        add(i, sprite, side * (edge + (WIDE.test(sprite) ? 1.3 : 0.75) + rand() ** 2 * 9), 900);
      }
    }
  }
  for (const z of def.zones ?? []) {
    if (!z.row) continue;
    for (const side of z.side ? [z.side] : [-1, 1]) {
      let last = '';
      for (let i = z.from * n; i < z.to * n; ) {
        const choice = z.row.length > 1 ? z.row.filter((r) => r !== last) : z.row;
        last = choice[(rand() * choice.length) | 0];
        const s = at(Math.round(i + FACADE[last] / 2));
        i += FACADE[last];
        const front = edge + 0.3;
        if (!s.bridge && ![-8, 0, 8].some((j) => at(Math.round(i) + j).tunnel)) s.props.push({ sprite: last, x: side * (front + 0.7), front });
      }
    }
  }
  for (const [sprite, where, x, turn] of def.sights ?? []) {
    const s = at(Math.round(where * n));
    // Big things stay where they belong, unless there is a road in the way: then, across the street
    const free = (side: number) => near.closest(s.x - Math.sin(s.heading) * x * side * HALF, s.z + Math.cos(s.heading) * x * side * HALF).d > Math.min(3500, Math.abs(x) * HALF - 50);
    s.props.push({ sprite, turn, x: !x || turn !== undefined || free(1) || !free(-1) ? x : -x });
  }
  segs[0].props.push({ sprite: 'gantry', x: 0 });
}
