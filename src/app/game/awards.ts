/** The trophy cabinet. Every trophy is worked out from the saved game, so nothing else has to be stored. */
import { CUPS } from './career';
import { CARS, Version, VERSIONS } from './cars';
import { licenseDone, owns, Progress, tierCars } from './economy';
import { LICENSES } from './licenses';
import { TRACKS } from './tracks';

export interface Award {
  name: string;
  brief: string;
  /** Colour of the cup: 1 = gold, 2 = silver, 3 = bronze, 4 = platinum */
  metal: number;
  /** How far you are, and how far you have to get */
  count: (p: Progress) => number;
  goal: number;
}

const once = (done: (p: Progress) => boolean) => ({ goal: 1, count: (p: Progress) => +done(p) });
export const totalWins = (p: Progress) => Object.values(p.wins ?? {}).reduce((a, b) => a + b, 0);
const golds = (p: Progress, suffix: string) => TRACKS.filter((t) => p.medals?.[t.id + suffix]?.medal === 1).length;
const upgraded = (p: Progress, version: Version) => {
  const { wins } = VERSIONS.find((v) => v.id === version)!;
  return CARS.filter((c) => (p.wins?.[c.id] ?? 0) >= wins).length;
};
const METALS = ['GOLD', 'SILVER', 'BRONZE'];

const SHELVES: { name: string; awards: Award[] }[] = [
  {
    name: 'CUPS',
    awards: CUPS.map((c, i) => ({ name: c.name, brief: `Win the ${c.name}`, metal: 1, ...once((p) => p.cups[i] === 1) })),
  },
  {
    name: 'VICTORIES',
    awards: [
      { name: 'FIRST BLOOD', goal: 1, metal: 3 },
      { name: 'REGULAR', goal: 25, metal: 3 },
      { name: 'VETERAN', goal: 50, metal: 2 },
      { name: 'LEGEND', goal: 100, metal: 1 },
    ].map((a) => ({ ...a, brief: a.goal > 1 ? `Win ${a.goal} races` : 'Win a race', count: totalWins })),
  },
  {
    name: 'GARAGE',
    awards: [
      { name: 'NEW CAR SMELL', brief: 'Buy your first car', metal: 3, ...once((p) => !!p.shopped) },
      ...CUPS.map((_, tier) => ({
        name: `TIER ${tier + 1} COLLECTOR`, brief: `Own every car of tier ${tier + 1}`, metal: tier < 2 ? 3 : tier < 4 ? 2 : 1,
        goal: tierCars(tier).length, count: (p: Progress) => tierCars(tier).filter((c) => owns(p, c)).length,
      })),
    ],
  },
  {
    name: 'LICENSES',
    awards: LICENSES.flatMap((l, i) => [3, 2, 1].map((metal) => ({
      name: `LICENSE ${l.name}: ${METALS[metal - 1]}`, brief: `${METALS[metal - 1]}${metal > 1 ? ' or better' : ''} in every test of license ${l.name}`, metal,
      ...once((p) => licenseDone(p, i, metal)),
    }))),
  },
  {
    name: 'TIME TRIAL',
    awards: [
      { name: 'GOLDEN LAP', brief: 'Win a gold in a time trial', metal: 3, ...once((p) => golds(p, '') + golds(p, '-r') > 0) },
      { name: 'ALL THAT GLITTERS', brief: 'Gold in every track', metal: 1, goal: TRACKS.length, count: (p) => golds(p, '') },
      { name: 'GOLD BACKWARDS', brief: 'Gold in every track in reverse', metal: 1, goal: TRACKS.length, count: (p) => golds(p, '-r') },
    ],
  },
  {
    name: 'WORKSHOP',
    awards: [
      { name: 'WARMED UP', brief: 'Unlock the SPORT version of a car', metal: 3, goal: 1, count: (p) => upgraded(p, 'SPORT') },
      { name: 'RACE READY', brief: 'Unlock the RACING version of a car', metal: 2, goal: 1, count: (p) => upgraded(p, 'RACING') },
      { name: 'SPORTS CLUB', brief: 'Unlock the SPORT version of every car', metal: 2, goal: CARS.length, count: (p) => upgraded(p, 'SPORT') },
      { name: 'WORKS TEAM', brief: 'Unlock the RACING version of every car', metal: 1, goal: CARS.length, count: (p) => upgraded(p, 'RACING') },
    ],
  },
];

export const won = (a: Award, p: Progress) => a.count(p) >= a.goal;

const OTHERS = SHELVES.flatMap((g) => g.awards);
/** The last one: it takes all the others */
export const PLATINUM: Award = {
  name: 'SUPER GT 3', brief: 'Win every other trophy', metal: 4, goal: OTHERS.length, count: (p) => OTHERS.filter((a) => won(a, p)).length,
};

export const AWARD_GROUPS = [{ name: 'PLATINUM', awards: [PLATINUM] }, ...SHELVES];
export const AWARDS = [PLATINUM, ...OTHERS];
