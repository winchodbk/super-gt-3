/** Career mode: four-race cups with points, like a kart grand prix. */

export interface Entrant {
  name: string;
  car: string;
  paint: number;
}

export interface Cup {
  name: string;
  color: string;
  /** Track id and laps for each race */
  races: [track: string, laps: number][];
  /** How close to the limit of their cars the rivals drive: 1 = all of it */
  pace: number;
  /** Strongest first */
  rivals: Entrant[];
}

/** Points by finishing position */
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

const NAMES = ['TAKU', 'NURIA', 'BJORN', 'LOLA', 'PACO', 'DOLLY', 'GIGI'];
const grid = (...cars: string[]): Entrant[] => NAMES.map((name, i) => ({ name, car: cars[i % cars.length], paint: i < cars.length ? 0 : 1 }));

/** Winning a trophy in cup N unlocks cup N+1, together with its tracks and the cars of that tier */
export const CUPS: Cup[] = [
  {
    name: 'ROOKIE CUP',
    color: '#58bd5c',
    races: [['ring', 2], ['airfield', 2], ['laguna', 2], ['neon', 2]],
    pace: 0.74,
    rivals: grid('m3', 'cirvic', 'golfo', 'tofu', 'mixta', 'pelotilla'),
  },
  {
    name: 'RALLY CUP',
    color: '#3f8cf0',
    races: [['sierra', 2], ['trial', 2], ['suzuka', 1], ['touge', 1]],
    pace: 0.8,
    rivals: grid('evo', 'impreza', 'cuatro', 'delta', 't16', 'mustang'),
  },
  {
    name: 'PRO CUP',
    color: '#ff8a3d',
    races: [['monaco', 2], ['santiago', 2], ['barcelona', 2], ['lemans', 1]],
    pace: 0.84,
    rivals: grid('nueveonce', 'nsx', 'testa', 'supra', 'rotativa', 'cobra'),
  },
  {
    name: 'MASTER CUP',
    color: '#e2473f',
    races: [['suzuka', 2], ['touge', 2], ['porto', 1], ['nords', 1]],
    pace: 0.88,
    rivals: grid('efeuno', 'cuarenta', 'cuarentona', 'godzilo', 'viper', 'countach'),
  },
  {
    name: 'CITY CUP',
    color: '#a45cf0',
    races: [['neon', 3], ['barcelona', 2], ['santiago', 3], ['porto', 1]],
    pace: 0.9,
    rivals: grid('ruidosa', 'clicka', 'geteuno', 'enzone', 'bugati', 'jaguar'),
  },
  {
    name: 'MOVIE CUP',
    color: '#ff5fa8',
    races: [['vice', 2], ['canyon', 2], ['hillvalley', 3], ['frisco', 2]],
    pace: 0.89,
    rivals: grid('nuevecinco', 'daitona', 'estratos', 'yalpa', 'charguer', 'setenta', 'delorian'),
  },
];

/** Cups won in a row from the first one: the highest tier open */
export function tierOf(cups: number[]): number {
  const i = cups.findIndex((p) => p < 1 || p > 3);
  return i < 0 ? CUPS.length : i;
}

/** Cups needed to unlock a track: the first cup that visits it */
export const trackTier = (id: string) => CUPS.findIndex((c) => c.races.some(([t]) => t === id.replace(/-r$/, '')));
