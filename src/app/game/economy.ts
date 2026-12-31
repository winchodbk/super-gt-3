/** Credits: what races pay, what cars cost and which ones are yours. */
import { CUPS, tierOf, trackTier } from './career';
import { CarDef, CARS } from './cars';
import { LICENSES } from './licenses';

/** The part of the saved game that this file and the trophies need */
export interface Progress {
  /** Best finish in each cup: 1..8, 0 = not finished yet */
  cups: number[];
  /** Best medal (1 = gold) and time in each licence test, and in time trials: the id of the track */
  medals?: Record<string, { medal: number; time: number }>;
  /** Races won with each car, whatever its version */
  wins?: Record<string, number>;
  credits: number;
  /** Cars paid for. The cheapest of each tier and the prizes of the licenses are not here */
  garage: string[];
  /** Has bought at least one car */
  shopped?: boolean;
}

/** In credits. The cheapest car of each tier is a gift when the tier opens. Prizes of the licenses are not for sale */
const PRICES: Record<string, number> = {
  pelotilla: 3000, golfo: 4500, mixta: 5000, tofu: 6000, cirvic: 8000, m3: 10000,
  t16: 11000, mustang: 14000, delta: 15000, impreza: 18000, evo: 20000, cuatro: 24000,
  rotativa: 25000, supra: 30000, nsx: 35000, testa: 42000, nueveonce: 48000, cobra: 55000,
  godzilo: 50000, viper: 60000, countach: 70000, cuarentona: 90000, cuarenta: 110000, efeuno: 150000,
  jaguar: 110000, bugati: 130000, enzone: 160000, geteuno: 180000, clicka: 200000, ruidosa: 240000,
  escarabajo: 30000, setenta: 40000, yalpa: 50000, delorian: 60000, charguer: 70000, daitona: 100000, estratos: 120000, nuevecinco: 180000,
};

export const priceOf = (car: CarDef) => PRICES[car.id] ?? 0;
export const money = (n: number) => `${n.toLocaleString('en-US')} CR`;

/** Cars of a tier that can be bought, cheapest first. The first one is free */
export const tierCars = (tier: number) => CARS.filter((c) => c.tier === tier && c.license === undefined).sort((a, b) => priceOf(a) - priceOf(b));
const GIFTS = new Set(CUPS.map((_, tier) => tierCars(tier)[0].id));

/** Every test of a license with this medal or a better one: 1 = gold, 3 = bronze */
export const licenseDone = (p: Progress, license: number, medal = 3) =>
  LICENSES[license].lessons.every((l) => {
    const m = p.medals?.[l.id]?.medal;
    return !!m && m <= medal;
  });

export function owns(p: Progress, car: CarDef): boolean {
  if (car.license !== undefined) return licenseDone(p, car.license);
  return p.garage.includes(car.id) || (GIFTS.has(car.id) && car.tier <= tierOf(p.cups));
}

/** Prize for winning one race of each cup */
const PURSES = [2000, 4000, 7000, 12000, 18000, 22000];
/** Share of it by finishing position */
const SHARES = [1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08];
/** Single races pay less than a cup, and less still when they are easy: EASY, NORMAL, HARD */
const LEVEL_PAY = [0.5, 0.65, 0.8];
const round = (n: number) => Math.round(n / 50) * 50;

export const cupRacePrize = (cup: number, place: number) => round(PURSES[cup] * (SHARES[place - 1] ?? 0));
/** On top of the races, for finishing the cup on the podium */
export const cupBonus = (cup: number, place: number) => PURSES[cup] * Math.max(0, 4 - place);

export function singleRacePrize(track: string, laps: number, rivals: number, level: number, place: number): number {
  const tier = trackTier(track);
  const usual = CUPS[tier].races.find(([id]) => id === track.replace(/-r$/, ''))![1];
  const crowd = 0.3 + 0.7 * Math.min(1, rivals / 7);
  return round(PURSES[tier] * LEVEL_PAY[level] * (laps / usual) * crowd * (SHARES[place - 1] ?? 0));
}

/** Each medal pays once: a better one pays the difference. 0 = no medal */
const steps = (medal: number, old: number) => Math.max(0, (medal && 4 - medal) - (old && 4 - old));
export const lessonPrize = (license: number, medal: number, old: number) => 1000 * (license + 1) * steps(medal, old);
export const trialPrize = (track: string, medal: number, old: number) => (PURSES[trackTier(track)] / 2) * steps(medal, old);
