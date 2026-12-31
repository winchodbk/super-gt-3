/** Licence tests: a short piece of road, a car you did not choose, and the clock. */
import { carById, CarDef } from './cars';
import { Driver } from './driver';
import { Race } from './race';
import { PropSprite } from './scenery';
import { Track } from './tracks';
import { BRAKING, SEG } from './tracks';
import { Controls } from './vehicle';

export interface Lesson {
  id: string;
  name: string;
  brief: string;
  track: string;
  car: string;
  /** Fractions of the lap. Past 1 it goes on into the next lap */
  from: number;
  to: number;
  /** Speed at the start in km/h: 0 = from a standstill */
  speed: number;
  /** Stop with the car inside a box of this length, in segments, that begins at `to` */
  box?: number;
}

export const LICENSES: { name: string; color: string; lessons: Lesson[] }[] = [
  {
    name: 'B',
    color: '#58bd5c',
    lessons: [
      { id: 'b1', name: 'FULL STOP', brief: 'Flat out, then stop inside the blue box', track: 'vice', car: 'golfo', from: 0.234, to: 0.325, speed: 0, box: 10 },
      { id: 'b2', name: 'BRAKE, THEN TURN', brief: 'Brake in a straight line and turn in late', track: 'suzuka', car: 'cirvic', from: 0.335, to: 0.425, speed: 150 },
      { id: 'b3', name: 'THE LONG ONE', brief: 'One steady steering angle, one steady throttle', track: 'ring', car: 'm3', from: 0.36, to: 0.46, speed: 170 },
      { id: 'b4', name: 'HAIRPIN', brief: 'Slow in, fast out. Wait for the apex', track: 'laguna', car: 'mixta', from: 0.125, to: 0.235, speed: 150 },
    ],
  },
  {
    name: 'A',
    color: '#3f8cf0',
    lessons: [
      { id: 'a1', name: 'THE S CURVES', brief: 'The exit of one is the entry of the next', track: 'suzuka', car: 'nsx', from: 0.125, to: 0.29, speed: 170 },
      { id: 'a2', name: 'THE CORKSCREW', brief: 'Blind, downhill, and left before right', track: 'laguna', car: 'cobra', from: 0.67, to: 0.835, speed: 160 },
      { id: 'a3', name: 'WET COBBLES', brief: 'Rain on granite. Gently does it', track: 'santiago', car: 'delta', from: 0.2, to: 0.45, speed: 120 },
      { id: 'a4', name: 'DOWNHILL AT NIGHT', brief: 'Three hairpins. Do not spill the tofu', track: 'touge', car: 'rotativa', from: 0.39, to: 0.56, speed: 120 },
    ],
  },
  {
    name: 'S',
    color: '#e2473f',
    lessons: [
      { id: 's1', name: 'EIGHT TIGHT TURNS', brief: 'The crooked street with far too much power', track: 'frisco', car: 'viper', from: 0.485, to: 0.65, speed: 120 },
      { id: 's2', name: 'NO ROOM AT ALL', brief: 'From the casino to the tunnel between barriers', track: 'monaco', car: 'testa', from: 0.33, to: 0.5, speed: 130 },
      { id: 's3', name: 'THE CAROUSEL', brief: 'A concrete bowl in the middle of the forest', track: 'nords', car: 'godzilo', from: 0.63, to: 0.79, speed: 170 },
      { id: 's4', name: 'ONE PERFECT LAP', brief: 'A whole lap from a standstill in a racing car', track: 'laguna', car: 'efeuno', from: 0.002, to: 1, speed: 0 },
    ],
  },
];
export const LESSONS = LICENSES.flatMap((l) => l.lessons);

/** Gold, silver and bronze, compared with what a very good driver does with the same car */
const MARGINS = { lesson: [1.03, 1.08, 1.16], lap: [1.03, 1.07, 1.15] };

const run = (race: Race, until: () => boolean) => {
  for (let i = 0; i < 60 * 900 && !until(); i++) {
    race.step(1 / 60, { steer: 0, gas: 0, brake: 0, drift: false, turbo: false });
    race.events = [];
  }
};

const known = new Map<string, number>();

/** Seconds a very good driver needs for a lesson, or for a flying lap. It really drives it, faster than you can blink */
function par(track: Track, props: Record<string, PropSprite>, car: CarDef, lesson?: Lesson): number {
  const key = `${track.def.id} ${track.def.size} ${car.id} ${lesson?.id ?? ''}`;
  const old = known.get(key);
  if (old) return old;
  const pro = () => new Driver(1, 0, () => 0.5);
  const base = { laps: Infinity, rivals: 0, pace: 1, tier: 0 };
  let time = Infinity;
  if (lesson?.box) {
    // Nobody lifts early on purpose: full throttle, then full brakes, trying one braking point after another
    const stop = lesson.to * track.length + (lesson.box / 2) * SEG;
    for (let k = 0.6; k < 1.7; k += 0.02) {
      const driver = pro();
      let braking = false;
      const robot = {
        drive: (...a: Parameters<Driver['drive']>): Controls => {
          const me = a[1];
          braking ||= stop - me.dist < (me.speed ** 2 / (2 * BRAKING)) * k;
          return { ...driver.drive(...a), gas: braking ? 0 : 1, brake: braking ? 1 : 0, turbo: false };
        },
      };
      const race = new Race(track, props, car, 0, { ...base, mode: 'license', lesson, robot });
      run(race, () => race.phase === 'finished');
      if (!race.failed) time = Math.min(time, race.time);
    }
  } else if (lesson) {
    const race = new Race(track, props, car, 0, { ...base, mode: 'license', lesson, robot: pro() });
    run(race, () => race.phase === 'finished');
    if (!race.failed) time = race.time;
  } else {
    const race = new Race(track, props, car, 0, { ...base, mode: 'trial', robot: pro() });
    run(race, () => race.lapOf(race.player) > 2);
    time = race.bestLap;
  }
  known.set(key, time);
  return time;
}

/** Times to beat for gold, silver and bronze */
export function targets(track: Track, props: Record<string, PropSprite>, car: CarDef, lesson?: Lesson): number[] {
  const time = par(track, props, lesson ? carById(lesson.car) : car, lesson);
  return MARGINS[lesson ? 'lesson' : 'lap'].map((m) => Math.ceil(time * m * 10) / 10);
}

/** 1 = gold, 2 = silver, 3 = bronze, 0 = nothing. What counts is the time on screen, in whole hundredths */
export const medalFor = (time: number, goals: number[]) => goals.findIndex((g) => Math.floor(time * 100) <= Math.round(g * 100)) + 1;
