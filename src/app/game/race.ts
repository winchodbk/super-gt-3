/** The race: grid, laps, positions and contact. It knows nothing about pixels or Angular. */
import { Entrant } from './career';
import { baseOf, carById, CarDef, CARS } from './cars';
import { Driver, Temper, TEMPERS } from './driver';
import type { Lesson } from './licenses';
import { rng } from './pixels';
import { PropSprite } from './scenery';
import { Film } from './replay';
import { BRAKING, SEG, Track } from './tracks';
import { CarEvent, CAR_HALF, CAR_LEN, Controls, KMH, COMPOUNDS, REF_SPEED, Road, Setup, steerFor, stock, Tune, Vehicle } from './vehicle';

export { KMH, REF_SPEED };
export type { Controls };

/** A car with somebody inside */
export class Racer extends Vehicle {
  finish = 0;
  /** Seconds without going anywhere */
  stuck = 0;

  constructor(road: Road, car: CarDef, readonly paint: number, readonly name: string, readonly player: boolean, readonly driver: Driver, dist: number, x: number, tune: Tune, setup?: Setup) {
    super(road, car, dist, x, tune, setup);
  }
}

export type RaceEvent = CarEvent | 'count' | 'go' | 'lap' | 'record' | 'finish' | 'fail' | 'split' | 'rain' | 'off' | 'back' | 'brake';

export interface RaceOptions {
  mode: 'race' | 'trial' | 'demo' | 'license';
  laps: number;
  rivals: number;
  /** How close to the limit the rivals drive: 1 = all of it */
  pace: number;
  /** Only cars up to this tier may show up as rivals */
  tier: number;
  /** Fixed line-up for cups, strongest first */
  roster?: Entrant[];
  ghost?: Ghost;
  lesson?: Lesson;
  /** How far into the race it starts to rain, 0..1 */
  rain?: number;
  /** How you set up your car, and your tyres: see COMPOUNDS */
  setup?: Setup;
  compound?: number;
  /** Drives your car instead of you, to find out how fast it can be done */
  robot?: Pick<Driver, 'drive'>;
}

/** A recorded lap: [distance, x * 100, yaw * 100] for every TAPE_STEP */
export interface Ghost {
  car: string;
  paint: number;
  time: number;
  tape: number[];
  /** Length of the track in segments. Another one now = the lap was driven on an older layout */
  size?: number;
}

const TAPE_STEP = 0.1;
/** When a recorded lap got to a point of the track */
export function passed(g: Ghost, dist: number): number {
  // The first lap begins behind the line, on the far side of the count
  let i = g.tape[0] > dist ? 3 : 0;
  while (i < g.tape.length && (g.tape[i] < dist || (i < 60 && g.tape[i] > dist * 2.5))) i += 3;
  const [a, b] = [g.tape[i - 3] ?? 0, g.tape[i] ?? dist];
  return Math.min(g.time, (i / 3 - 1 + (b > a ? Math.min(1, Math.max(0, (dist - a) / (b - a))) : 1)) * TAPE_STEP);
}

const NAMES = ['PACO', 'LOLA', 'KENJI', 'NURIA', 'MANOLO', 'BRUNA', 'XOEL', 'AKIO', 'GRETA', 'PIERRE', 'DOLLY'];
/** Everybody knows how each of them drives */
const { clean, steady, bold, nervous } = TEMPERS;
const TEMPER: Record<string, Temper> = {
  TAKU: steady, NURIA: clean, BJORN: bold, LOLA: bold, PACO: nervous, DOLLY: steady, GIGI: nervous,
  KENJI: clean, MANOLO: bold, BRUNA: steady, XOEL: nervous, AKIO: clean, GRETA: bold, PIERRE: nervous,
};
/** Seconds you may spend off the track, and the countdown that follows before you are put back on it */
const OFF_LIMIT = 2;
const OFF_COUNT = 2;
/** Corners that take away more than this share of your speed are worth a warning, this many seconds before the braking point */
const HARD = 0.28;
const WARNING = 0.45;
/** Where the hole in the air behind a car ends */
const WAKE = 4200;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Rivals arrive with their engines tuned to be a match for yours. Weight, tyres and layout stay their own */
function match(car: CarDef, yours: CarDef): Tune {
  const [a, b] = [stock(car), stock(yours)];
  return { top: a.top * 0.4 + b.top * 0.6, sprint: a.sprint * 0.4 + b.sprint * 0.6 };
}

export class Race extends Road {
  readonly racers: Racer[] = [];
  readonly player: Racer;
  /** Everything that happened, for the replay */
  readonly film = new Film(this);
  /** Whoever the cameras of the replay are following */
  star?: Racer;
  /** Left the road in a licence test, or did not stop in the box */
  failed = false;
  phase: 'grid' | 'racing' | 'finished' = 'grid';
  /** Countdown in seconds; the race starts at 0 */
  countdown = 3.6;
  time = 0;
  lapStart = 0;
  lastLap = 0;
  bestLap = 0;
  wrongWay = 0;
  /** Times of the sectors done so far in this lap. A lap has three */
  splits: number[] = [];
  /** Seconds to the leader at the last sector line you crossed. Negative: your lead over the second. 0 = you lead, nobody else has come by yet */
  gap: number | undefined;
  /** First car over each sector line since the start, and when */
  private readonly lines: { time: number; by: Racer }[] = [];
  private lastLine = 0;
  /** When it began to rain, in seconds */
  rainStart = 0;
  /** Seconds left before you are put back on the track. Counts from OFF_COUNT with the events `off` */
  offLeft = 0;
  private offTime = 0;
  /** The last place where you were on the track */
  private left = 0;
  /** Laps finished. Going back over the line does not undo them, nor does crossing it again add one */
  private lapsDone = 0;
  private hands = 0;
  /** The corner you have to brake hard for right now: where it is slowest, and how fast you can be there */
  hardCorner?: { at: number; speed: number };
  /** Recording of the current lap and of the last finished one */
  tape: number[] = [];
  lastTape: number[] = [];
  events: RaceEvent[] = [];

  constructor(
    track: Track,
    private readonly props: Record<string, PropSprite>,
    car: CarDef,
    paint: number,
    readonly options: RaceOptions,
  ) {
    super(track);
    const rand = rng(Date.now() & 0xffff);
    const n = options.rivals;
    const others = CARS.filter((c) => c !== baseOf(car) && c.tier <= options.tier)
      .map((c) => ({ c, k: rand() }))
      .sort((a, b) => a.k - b.k)
      .map((o) => o.c);
    for (let i = 0; i <= n; i++) {
      const player = i === n;
      const entrant = options.roster?.[i];
      const c = player ? car : entrant ? carById(entrant.car) : others[i % others.length];
      const lane = i % 2 ? 0.42 : -0.42;
      const skill = player ? 0.9 : 1 - (i * 0.24) / Math.max(7, n) + (rand() - 0.5) * 0.04;
      const driver = new Driver(Math.min(1, skill * options.pace), lane + (rand() - 0.5) * 0.8, rand, player ? steady : TEMPER[entrant?.name ?? NAMES[i]]);
      const color = player ? paint : entrant ? entrant.paint : (rand() * c.paints.length) | 0;
      // The grid sits behind the finish line, which is at 0
      this.racers.push(new Racer(this, c, color, player ? 'YOU' : (entrant?.name ?? NAMES[i]), player, driver, -260 - i * 330, lane, player ? stock(c) : match(c, baseOf(car)), player ? options.setup : undefined));
      const me = this.racers[i];
      me.wears = options.mode === 'race';
      me.compound = player ? (options.compound ?? 0) : this.choice(driver.temper, rand());
    }
    this.player = this.racers[n];
    this.left = this.player.dist;
    if (options.lesson) {
      this.countdown = 2;
      this.player.dist = options.lesson.from * track.length;
      this.player.x = this.segAt(this.player.dist).line;
      this.player.place();
    }
    if (this.demo) {
      this.phase = 'racing';
      for (const r of this.racers) r.place(4500);
    }
  }

  /** Tyres a rival would start on: whatever suits the distance, with room for opinions */
  private choice(temper: Temper, luck: number): number {
    const life = this.total / COMPOUNDS[1].life + (temper === bold ? -0.2 : temper === clean ? 0.12 : 0) + (luck - 0.5) * 0.3;
    return life < 0.95 ? 0 : life < 1.9 ? 1 : 2;
  }

  get demo(): boolean {
    return this.options.mode === 'demo';
  }

  /** Where the ghost is right now, or undefined once its lap is over */
  ghostPose(): { dist: number; x: number; yaw: number } | undefined {
    const g = this.options.ghost;
    const t = (this.time - this.lapStart) / TAPE_STEP;
    const i = Math.floor(t);
    if (!g || this.phase !== 'racing' || (i + 2) * 3 > g.tape.length) return undefined;
    const v = (k: number) => g.tape[i * 3 + k] + (g.tape[i * 3 + 3 + k] - g.tape[i * 3 + k]) * (t - i);
    return { dist: v(0), x: v(1) / 100, yaw: v(2) / 100 };
  }

  get total(): number {
    return this.options.laps * this.track.length;
  }

  /** Where a licence test ends */
  get goal(): number {
    return this.options.lesson ? this.options.lesson.to * this.track.length : this.total;
  }

  /** How sheltered a car is: more the closer it follows, and only right behind */
  private wake(r: Racer): number {
    let best = 0;
    if (r.speed < 3500) return 0;
    for (const o of this.racers) {
      const gap = o.dist - r.dist;
      if (o === r || gap < CAR_LEN || gap > WAKE) continue;
      const aside = Math.abs(o.x - r.x) / (0.3 + (gap / WAKE) * 0.15);
      best = Math.max(best, (1 - ((gap - CAR_LEN) / WAKE) ** 1.5) * clamp(1.6 - aside * 1.6, 0, 1) * Math.min(1, o.speed / 6000));
    }
    return best;
  }

  onSlabs(dist: number): boolean {
    const f = (((dist / this.track.length) % 1) + 1) % 1;
    const s = this.track.def.slabs;
    return !!s && f >= s[0] && f < s[1];
  }

  /** How close the grandstands and their cheering are, 0..1 */
  crowdAt(dist: number): number {
    const { length, def } = this.track;
    const away = Math.abs(((((dist + length / 2) % length) + length) % length) - length / 2);
    return (def.stands || def.pits ? 1 : 0.6) * Math.max(0, 1 - away / 24000);
  }

  lapOf(r: Racer): number {
    return clamp(Math.floor(r.dist / this.track.length) + 1, 1, this.options.laps);
  }

  standings(): Racer[] {
    return [...this.racers].sort((a, b) => {
      if (a.finish && b.finish) return a.finish - b.finish;
      if (a.finish || b.finish) return a.finish ? -1 : 1;
      return b.dist - a.dist;
    });
  }

  step(dt: number, c: Controls): void {
    const p = this.player;
    if (this.phase === 'grid') {
      p.idle(dt, c.gas);
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      if (now < before) this.events.push(now > 0 ? 'count' : 'go');
      if (this.countdown > 0) return;
      this.phase = 'racing';
      if (this.options.lesson?.speed) p.launch(this.options.lesson.speed / KMH);
    }
    this.time += dt;
    const { rain } = this.options;
    if (rain !== undefined && this.phase === 'racing' && Math.max(...this.racers.map((r) => r.dist)) >= rain * this.total) {
      if (!this.wet) {
        this.events.push('rain');
        this.rainStart = this.time;
      }
      // The road takes a while to get soaked
      this.wet = Math.min(1, this.wet + dt / 25);
    }
    for (const r of this.racers) {
      const from = Math.floor(r.dist / SEG);
      r.slipstream += (this.wake(r) - r.slipstream) * Math.min(1, dt * 5);
      const { robot, lesson } = this.options;
      const mine = r.player && this.phase === 'racing' && !this.demo && !robot;
      if (r.player && robot && this.phase === 'racing') {
        r.step(dt, this.rules(robot.drive(this, r, this.racers, dt)));
        this.obstacles(r, from);
        continue;
      }
      // The test is over: park it
      if (lesson && this.phase === 'finished') {
        r.step(dt, { steer: 0, gas: 0, brake: r.speed > 100 ? 1 : 0, drift: false, turbo: false });
        continue;
      }
      r.step(dt, mine ? this.rules(this.help(c, dt)) : r.driver.drive(this, r, this.racers, dt, r.player || this.demo ? 0 : clamp((p.dist - r.dist) / 90000, -0.06, 0.06)));
      this.obstacles(r, from);
      if (!mine) this.rescue(r, dt);
    }
    this.contact();
    if (!this.demo && !this.options.robot) this.lookAhead();
    if (this.options.mode === 'race' && !this.star && !this.options.robot) this.film.shoot();
    this.events.push(...p.events);
    if (this.options.lesson && this.phase === 'racing') return this.examine(this.options.lesson, dt);
    for (const r of this.racers) r.events = [];
    if (this.options.mode === 'race') this.timeGaps();
    if (this.phase === 'racing' && !this.demo) {
      if (!this.options.robot) this.marshal(dt);
      this.record();
      if (this.splits.length < 2 && p.dist > (this.lapsDone + (this.splits.length + 1) / 3) * this.track.length) {
        this.splits.push(this.time - this.lapStart);
        this.events.push('split');
      }
      this.wrongWay = Math.abs(p.yaw) > 1.9 && p.speed > 800 && this.offTime < OFF_LIMIT ? this.wrongWay + dt : 0;
      if (Math.floor(p.dist / this.track.length) > this.lapsDone) this.lapDone();
    }
    for (const r of this.racers) {
      if (this.demo || r.finish || r.dist < this.total) continue;
      r.finish = this.time;
      if (r.player && this.phase === 'racing') {
        this.phase = 'finished';
        this.events.push('finish');
      }
    }
  }

  /** Three lines per lap, like the sectors: how far behind the leader you went over the last one */
  private timeGaps(): void {
    const p = this.player;
    for (const r of this.racers) {
      const line = Math.floor((r.dist / this.track.length) * 3);
      if (line < 1) continue;
      const first = (this.lines[line] ??= { time: this.time, by: r });
      if (r === p && line > this.lastLine) {
        this.lastLine = line;
        this.gap = first.by === p ? 0 : Math.max(0.01, this.time - first.time);
      } else if (r !== p && first.by === p && line === this.lastLine && this.gap === 0) this.gap = Math.min(-0.01, first.time - this.time);
    }
  }

  /** Warns about the corners that need the brakes, all of them. The racing line says it too, but other cars may be parked on it */
  private lookAhead(): void {
    const p = this.player;
    const { speed } = p;
    const now = this.hardCorner;
    if (this.phase !== 'racing' || p.offroad || Math.abs(p.yaw) > 1.2) this.hardCorner = undefined;
    else if (now) {
      if (p.dist > now.at || speed < now.speed * 1.1) this.hardCorner = undefined;
    } else if (speed > 2500) {
      const from = Math.floor(p.dist / SEG) + 1;
      const near = from + Math.ceil((speed * WARNING) / SEG);
      let i = from;
      while (i <= near && speed <= p.limitAt(this.segAt(i * SEG)) * 1.03) i++;
      if (i > near) return;
      // The slowest point within braking distance
      const corner = { at: 0, speed: Infinity };
      for (const end = i + speed ** 2 / (BRAKING * SEG); i < end; i++) {
        const limit = p.limitAt(this.segAt(i * SEG));
        if (limit < corner.speed) Object.assign(corner, { at: i * SEG, speed: limit });
      }
      if (corner.speed < speed * (1 - HARD)) {
        this.hardCorner = corner;
        this.events.push('brake');
      }
    }
  }

  /** No turbo in licence tests: this is about driving */
  private rules(c: Controls): Controls {
    return this.options.lesson ? { ...c, turbo: false } : c;
  }

  /** Licence tests: any mistake ends them on the spot */
  private examine(lesson: Lesson, dt: number): void {
    const p = this.player;
    const { goal } = this;
    const bad = Math.abs(p.x) > 1.15 || p.events.includes('crash') || this.time > 180;
    const far = p.dist - goal;
    p.events = [];
    if (lesson.box) {
      const stopped = p.speed < 60 && this.time > 2;
      this.failed = bad || far > lesson.box * SEG || (stopped && far < 0);
      if (!this.failed && !stopped) return;
    } else {
      this.failed = bad;
      if (!bad && far < 0) return;
      // The line is somewhere between two frames
      if (!bad) this.time -= Math.min(dt, far / Math.max(1, p.speed));
    }
    p.finish = this.time;
    this.phase = 'finished';
    this.events.push(this.failed ? 'fail' : 'finish');
  }

  /**
   * Keys are all or nothing, so the hands are simulated: they turn the wheel little by little, and ask for a share of
   * the grip that grows gently at first. With no key the car goes straight on, barely tidied up.
   */
  private help(c: Controls, dt: number): Controls {
    const p = this.player;
    const pct = clamp(p.speed / REF_SPEED, 0, 1);
    const more = Math.abs(c.steer) > Math.abs(this.hands) && c.steer * this.hands >= 0;
    // A thumb on a screen feels nothing and starts late: quicker hands make up for it
    const rate = more ? (c.auto ? 4.6 : 2.9) * (1 - 0.35 * pct) : 9;
    this.hands += clamp(c.steer - this.hands, -rate * dt, rate * dt);
    if (c.auto && Math.abs(this.hands) > 0.35) {
      // Nor can it lift: too fast for the corner, the throttle gives way so that the front tyres can turn
      const over = p.speed / p.limitAt(this.segAt(p.dist + p.speed * 0.1)) - 1;
      c = { ...c, gas: clamp(1 - over * 9, 0, 1) };
    }
    if (this.hands) return { ...c, steer: steerFor(this.hands * (0.38 + 0.57 * Math.abs(this.hands))) };
    const tidy = Math.abs(p.yaw) < 0.08 && !p.drifting && p.speed > 800;
    return { ...c, steer: tidy ? clamp(-p.yaw * 0.3, -0.015, 0.015) : 0 };
  }

  /** Trees, posts and signs beside the road */
  private obstacles(r: Racer, from: number): void {
    for (let i = from + 1; i <= Math.floor(r.dist / SEG); i++) {
      for (const o of this.segAt(i * SEG).props) {
        const s = this.props[o.sprite];
        if (!s.hit || Math.abs(o.x - r.x) >= s.hit + CAR_HALF) continue;
        r.nudge(Math.sign(r.x - o.x || -o.x) * 0.12, 0.2);
        r.shake = 1;
        r.events.push('crash');
        break;
      }
    }
  }

  /** Too long off the track: a countdown, and back to the middle of the road where you left it. No shortcuts, and nobody gets stuck */
  private marshal(dt: number): void {
    const p = this.player;
    if (Math.abs(p.x) <= 1.12) {
      this.offTime = 0;
      this.left = p.dist;
      return;
    }
    this.offTime += dt;
    const left = Math.ceil(OFF_LIMIT + OFF_COUNT - this.offTime);
    if (left > OFF_COUNT) this.offLeft = left;
    else if (left > 0) {
      if (left < this.offLeft) this.events.push('off');
      this.offLeft = left;
    } else {
      this.offTime = this.offLeft = this.hands = 0;
      p.dist = this.left;
      p.x = p.yaw = p.air = 0;
      p.launch(1500);
      this.events.push('back');
    }
  }

  /** Rivals that got stuck are put back on the road */
  private rescue(r: Racer, dt: number): void {
    r.stuck = r.speed < 500 || Math.abs(r.yaw) > 1.9 ? r.stuck + dt : 0;
    if (r.stuck < 2.5) return;
    r.stuck = 0;
    r.x = this.segAt(r.dist).line;
    r.yaw = 0;
    r.place(1500);
  }

  /** Cars that touch push each other apart and trade speed according to their weight */
  private contact(): void {
    const list = this.racers;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        const gap = b.dist - a.dist;
        const side = b.x - a.x;
        const deep = CAR_LEN - Math.abs(gap);
        const wide = CAR_HALF * 2 - Math.abs(side);
        if (deep <= 0 || wide <= 0 || Math.abs(a.air - b.air) > 160) continue;
        const { heading } = this.segAt((a.dist + b.dist) / 2);
        const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
        const heavy = a.car.mass.kg / (a.car.mass.kg + b.car.mass.kg);
        // Nose to tail or door to door, whichever is the shallower
        const tail = deep / CAR_LEN < wide / (CAR_HALF * 2) * 1.6;
        const s = Math.sign(tail ? gap : side) || 1;
        const [nx, nz] = tail ? [cos * s, sin * s] : [-sin * s, cos * s];
        const push = tail ? deep : wide * 800;
        a.px -= nx * push * (1 - heavy);
        a.pz -= nz * push * (1 - heavy);
        b.px += nx * push * heavy;
        b.pz += nz * push * heavy;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing > 0) {
          const hit = closing * 1.25;
          a.vx -= nx * hit * (1 - heavy);
          a.vz -= nz * hit * (1 - heavy);
          b.vx += nx * hit * heavy;
          b.vz += nz * hit * heavy;
          // A push off centre also turns the car
          const turn = clamp(hit / 2600, 0, 1) * 0.9;
          if (tail) b.spin += clamp(side / CAR_HALF, -1, 1) * -s * turn;
          else {
            a.spin -= clamp(gap / CAR_LEN, -1, 1) * s * turn;
            b.spin -= clamp(gap / CAR_LEN, -1, 1) * s * turn;
          }
          if ((a.player || b.player) && closing > 160) {
            this.events.push('hit');
            this.player.shake = Math.max(this.player.shake, clamp(closing / 2500, 0.25, 0.9));
          }
        }
        a.locate();
        b.locate();
      }
    }
  }

  private lapDone(): void {
    this.lapsDone++;
    this.lastLap = this.time - this.lapStart;
    this.splits = [];
    this.lapStart = this.time;
    this.lastTape = this.tape;
    this.tape = [];
    if (!this.bestLap || this.lastLap < this.bestLap) this.bestLap = this.lastLap;
    if (this.player.dist < this.total) this.events.push('lap');
  }

  private record(): void {
    const p = this.player;
    const due = Math.floor((this.time - this.lapStart) / TAPE_STEP);
    while (this.tape.length / 3 <= due) this.tape.push(Math.round(p.dist % this.track.length), Math.round(p.x * 100), Math.round(p.yaw * 100));
  }
}
