/**
 * One car and its physics, the same for you and for the rivals. It is a single-track model: a front and a rear
 * axle, each with the weight it carries at that moment, a tyre curve that peaks and then lets go, and a single
 * budget of grip to share between turning, braking and pushing.
 *
 * Power, weight balance, top speeds and gravity are those of the real cars. The tyres grip about four times more than
 * real ones, because the tracks squeeze 1:1 corners into a game where nobody wants to crawl round them.
 */
import { CarDef } from './cars';
import { BRAKING, bumpAt, GRAVITY, GRIP, HALF, OPEN, SEG, Segment, Track, WET } from './tracks';

/** Units per second that the speedometer shows as 300 km/h */
export const REF_SPEED = 12000;
export const KMH = 300 / REF_SPEED;
/** Half the width of a car, in half road widths */
export const CAR_HALF = 0.185;
export const CAR_LEN = 480;

/** Steering from -1 to 1; pedals from 0 to 1 */
export interface Controls {
  steer: number;
  gas: number;
  brake: number;
  drift: boolean;
  turbo: boolean;
  /** Nobody is holding the throttle: it is a touch screen */
  auto?: boolean;
}

export type CarEvent = 'hit' | 'crash' | 'turbo' | 'land' | 'scrape' | 'shiftUp' | 'shiftDown';

/** 9.81 m/s2 in game units */
const G = 1412;
/** What the driven tyres can push with all the weight of the car on them */
const TRACTION = 2300;
const WHEELBASE = 370;
/** Most the front wheels can turn, in radians */
const LOCK = 0.32;
/** Fastest the steering is allowed to turn the car, in radians per second: about 85 degrees */
const TURN = 1.5;
/** Slip angle where a tyre gives its best, on tarmac and on loose ground */
const PEAK = { road: 0.115, dirt: 0.21 };
/** Share of the weight that moves between axles in a full stop or a full launch */
const TRANSFER = 0.17;
/** Speed lost by sliding sideways, compared with what the inflated grip would cost */
const SCRUB = 0.3;
/** Share of the push for the front axle */
const FRONT_DRIVE = { FF: 1, FR: 0, MR: 0, RR: 0, '4WD': 0.42 } as const;
/** Resistance to rotation: a mid-engined car, with its weight in the middle, turns more eagerly */
const INERTIA = { FF: 1.12, FR: 1.08, MR: 0.88, RR: 1, '4WD': 1.1 } as const;
/** How far each layout may slide before stability control steps in, in radians */
const SLIDE = { FF: 0.1, FR: 0.21, MR: 0.17, RR: 0.19, '4WD': 0.14 } as const;
/** How much the power loosens the rear tyres */
const LOOSE = { FF: 0, FR: 1.3, MR: 1.25, RR: 1.25, '4WD': 1.75 } as const;
/** Rev range where each engine is strongest, 0..1 */
const PEAK_REVS: Record<CarDef['engine'], number> = { twin: 0.62, four: 0.8, five: 0.72, boxer: 0.7, flat6: 0.74, six: 0.74, v8: 0.52, v10: 0.56, v12: 0.82, rotary: 0.86, quad: 0.88 };
const TICKS = 4;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Magic formula, as tyre engineers call it: 1 at the peak, 0.81 when the tyre is just sliding */
const tyre = (x: number) => Math.sin(1.4 * Math.atan(2.08 * x));
/** The other way round: how much steering gives that share of the grip */
export const steerFor = (share: number) => Math.tan(Math.asin(share) / 1.4) / 2.08;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Figures of a car as it races. Rivals get theirs tuned to be a match for yours */
export interface Tune {
  /** Top speed in units per second, and seconds from 0 to 100 km/h */
  top: number;
  sprint: number;
}
export const stock = (car: CarDef): Tune => ({ top: car.stats.top / KMH, sprint: car.stats.sprint });

/** Rubber compounds: how much they grip when new, and how many units of hard driving they last */
export const COMPOUNDS = [
  { label: 'SOFT', color: '#ff5f52', grip: 1.04, life: 0.95e6 },
  { label: 'MEDIUM', color: '#ffd23f', grip: 1, life: 1.9e6 },
  { label: 'HARD', color: '#fff5e0', grip: 0.965, life: 4.6e6 },
];
/** What you can change before a race. Everything goes from -2 to 2 and 0 is how the car left the factory */
export interface Setup {
  /** Short gears pull harder, long ones reach a higher speed */
  gears: number;
  /** More wing holds the road at speed and drags on the straights */
  wing: number;
  /** Towards the rear, the car turns in under braking. Towards the front, it stays straight */
  brakes: number;
}
export const STOCK: Setup = { gears: 0, wing: 0, brakes: 0 };

/** Tyres alone: 1 = average */
export const tyreGrip = (car: CarDef) => 0.86 + car.stats.grip * 0.055;

/** Finds your way around a track */
export class Road {
  /** How wet the track is, 0..1, where it was not raining already */
  wet = 0;

  constructor(readonly track: Track) {}

  /** Grip of the road there and now */
  muAt(seg: Segment): number {
    return seg.tunnel || this.track.def.theme.rain ? seg.mu : seg.mu * (1 - (1 - WET) * this.wet);
  }

  segAt(dist: number): Segment {
    const s = this.track.segs;
    return s[((Math.floor(dist / SEG) % s.length) + s.length) % s.length];
  }

  /** Position in the world of any point given along and across the road */
  worldOf(dist: number, x: number): { x: number; y: number; z: number; heading: number } {
    const a = this.segAt(dist);
    const b = this.segAt(dist + SEG);
    const f = dist / SEG - Math.floor(dist / SEG);
    const heading = a.heading + wrap(b.heading - a.heading) * f;
    return {
      x: a.x + (b.x - a.x) * f - Math.sin(heading) * x * HALF,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f + Math.cos(heading) * x * HALF,
      heading,
    };
  }

  heightAt(dist: number): number {
    const a = this.segAt(dist).y;
    const f = dist / SEG - Math.floor(dist / SEG);
    return a + (this.segAt(dist + SEG).y - a) * f;
  }

  /** Where the wall is on that side, in half road widths */
  wallAt(seg: Segment, side: number): number {
    return seg.wall[side > 0 ? 1 : 0];
  }
}

/** Engine and automatic gearbox. Forces are per unit of mass, so they are accelerations */
class Engine {
  gear = 1;
  /** 0..1 */
  rpm = 0.2;
  /** Seconds left of the current shift: no power while the clutch is in */
  shifting = 0;
  /** Pressure in the turbochargers, 0..1 */
  spool = 0;
  shifted = 0;

  constructor(private readonly car: CarDef, private readonly top: number, private readonly strength: number) {}

  /** Top speed of each gear as a fraction of the car's top speed */
  private ratio(gear: number): number {
    return (gear / this.car.gears) ** 0.8 * 1.04;
  }

  fit(speed: number): void {
    this.gear = 1;
    while (this.gear < this.car.gears && speed / this.top > this.ratio(this.gear) * 0.9) this.gear++;
    this.rpm = speed / this.top / this.ratio(this.gear);
  }

  private torque(): number {
    const x = this.rpm - PEAK_REVS[this.car.engine];
    return 1.08 - x * x * 0.75;
  }

  /** What the air takes at top speed: exactly what the engine gives there, so the car goes no faster */
  get drag(): number {
    const x = 1 / 1.04 - PEAK_REVS[this.car.engine];
    return (this.strength * (1.08 - x * x * 0.75)) / 1.04 - 0.015 * G;
  }

  /** Push at the wheels with the throttle open (or shut: engine braking) */
  step(dt: number, speed: number, gas: number): number {
    const v = Math.abs(speed) / this.top;
    this.shifting = Math.max(0, this.shifting - dt);
    this.shifted = 0;
    if (this.shifting <= 0) {
      // Shifts up near the red line and down when the lower gear can cope, with a gap between both
      if (this.gear < this.car.gears && v > this.ratio(this.gear) * 0.96) this.shift(1);
      else if (this.gear > 1 && v < this.ratio(this.gear - 1) * (gas ? 0.76 : 0.68)) this.shift(-1);
    }
    // The clutch slips a little at a standstill
    const target = clamp(Math.max(v / this.ratio(this.gear), gas ? 0.34 : 0.18), 0, 1.12);
    this.rpm += (target - this.rpm) * Math.min(1, dt * 16);
    this.spool += (gas * Math.min(1, this.rpm * 1.4) - this.spool) * Math.min(1, dt * (gas ? 2.6 : 5));
    if (this.shifting > 0) return 0;
    if (!gas) return -0.05 * G * this.rpm * Math.min(1, v * 12);
    const boost = this.car.turbo ? 0.72 + 0.28 * this.spool : 1;
    return (gas * boost * this.strength * this.torque()) / this.ratio(this.gear);
  }

  private shift(d: number): void {
    this.gear += d;
    this.shifting = d > 0 ? 0.16 : 0.1;
    this.shifted = d;
  }
}

/** How strong the engine must be to do 0-100 km/h in the time of the real car. Found by trying, once per car */
const strengths = new Map<string, number>();
function strengthOf(car: CarDef, tune: Tune): number {
  const key = `${car.id} ${tune.top.toFixed(0)} ${tune.sprint.toFixed(2)}`;
  let found = strengths.get(key);
  if (found) return found;
  let [low, high] = [30, 2500];
  for (let i = 0; i < 14; i++) {
    found = Math.sqrt(low * high);
    const e = new Engine(car, tune.top, found);
    const { drag } = e;
    let [t, v, a] = [0, 0, 0];
    while (v < 100 / KMH && t < 20) {
      const push = Math.min(e.step(1 / 120, v, 1), launchLimit(car, a));
      a = push - 0.015 * G - drag * (v / tune.top) ** 2;
      v += a / 120;
      t += 1 / 120;
    }
    if (t > tune.sprint) low = found;
    else high = found;
  }
  // No engine can do it with those tyres: more power would only spoil the rest. Settle for a bit less
  if (high === 2500) found = strengthOf(car, { ...tune, sprint: tune.sprint * 1.02 });
  strengths.set(key, found!);
  return found!;
}

/** Most push the driven tyres can take with the weight moved back by an acceleration */
function launchLimit(car: CarDef, accel: number): number {
  const front = car.mass.front - TRANSFER * clamp(accel / G, 0, 1);
  const share = FRONT_DRIVE[car.layout];
  return Math.min(share ? front / share : Infinity, share < 1 ? (1 - front) / (1 - share) : Infinity) * TRACTION * tyreGrip(car);
}

export class Vehicle {
  // Along and across the road
  /** Total distance covered, laps included */
  dist: number;
  x: number;
  speed = 0;
  /** Angle to the road, positive = nose to the right */
  yaw = 0;
  // In the world: position, direction and velocity
  px = 0;
  pz = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  /** Rate of turn, radians per second */
  spin = 0;
  /** Height above the road, for crests taken too fast */
  air = 0;

  steer = 0;
  /** Angle of the front wheels */
  wheels = 0;
  brake = false;
  turbo = 0.35;
  boosting = false;
  drifting = false;
  /** How much another car shelters this one from the air, 0..1 */
  slipstream = 0;
  offroad = false;
  shake = 0;
  /** How much each axle is sliding, 1 = at its limit, and whether the driven wheels are spinning */
  slip = { front: 0, rear: 0, power: 0 };
  /** Angle between where the car points and where it goes, -1..1 */
  drift = 0;
  events: CarEvent[] = [];
  /** Tyre compound, and how worn it is: at 1 it has given all it had. Only races wear tyres out */
  compound = 1;
  wears = false;
  wear = 0;

  private readonly aero: number;
  private readonly engine: Engine;
  private readonly top: number;
  private readonly drag: number;
  /** How hard the brake pedal is pressed, 0..1: it takes a moment to bite */
  private pedal = 0;
  /** Share of the weight that has moved to the front (positive, braking) or to the rear */
  private weight = 0;
  private vy = 0;
  private bump = 1;
  private scrapeIn = 0;

  constructor(private readonly road: Road, readonly car: CarDef, dist: number, x: number, tune = stock(car), private readonly setup = STOCK) {
    this.dist = dist;
    this.x = x;
    const strength = strengthOf(car, tune);
    const { gears, wing } = setup;
    this.top = tune.top * (1 + 0.04 * gears - 0.011 * wing);
    this.aero = Math.max(0, (car.aero ?? 0) + 0.06 * wing);
    this.engine = new Engine(car, this.top, strength * (1 - 0.055 * gears));
    this.drag = this.engine.drag;
    this.place();
  }

  get gear(): number {
    return this.engine.gear;
  }
  get rpm(): number {
    return this.engine.rpm;
  }
  get spool(): number {
    return this.engine.spool;
  }
  get shifting(): boolean {
    return this.engine.shifting > 0;
  }

  /** What the tyres hold right now, 1 = average */
  get grip(): number {
    const w = Math.min(1.6, this.wear);
    return tyreGrip(this.car) * (this.wears ? COMPOUNDS[this.compound].grip * (1 - 0.09 * w ** 1.7) : 1);
  }

  /** Puts the car in the world where dist, x and yaw say */
  place(speed = this.speed): void {
    const w = this.road.worldOf(this.dist, this.x);
    this.px = w.x;
    this.pz = w.z;
    this.heading = w.heading + this.yaw;
    this.vx = Math.cos(w.heading) * speed;
    this.vz = Math.sin(w.heading) * speed;
    this.speed = speed;
    this.spin = 0;
  }

  /** Already rolling: at speed and in the right gear */
  launch(speed: number): void {
    this.place(speed);
    this.engine.fit(speed);
  }

  /** Gear and revs that go with the current speed, for replays */
  rev(): void {
    this.engine.fit(Math.max(0, this.speed));
  }

  /** Revving on the grid */
  idle(dt: number, gas: number): void {
    this.engine.rpm += (0.16 + gas * 0.66 - this.engine.rpm) * Math.min(1, dt * 5);
  }

  /** Fastest the car can go through a segment and still make what comes next */
  limitAt(seg: Segment): number {
    const wings = 1 + this.aero * (1 - 0.35 * this.slipstream) * Math.min(1, (seg.pace / REF_SPEED) ** 2);
    return Math.min(seg.pace * Math.sqrt((this.grip * wings * this.road.muAt(seg)) / seg.mu), this.top);
  }

  step(dt: number, c: Controls): void {
    const { road } = this;
    const seg = road.segAt(this.dist);
    this.shake = Math.max(0, this.shake - dt * 3);
    // Hands and feet take their time
    const pct = Math.min(1, Math.abs(this.speed) / REF_SPEED);
    // The wheel goes back to the centre much faster than it is turned
    const rate = Math.abs(c.steer) > Math.abs(this.steer) && c.steer * this.steer >= 0 ? 4.5 - 1.5 * pct : 13;
    this.steer += clamp(c.steer - this.steer, -rate * dt, rate * dt);
    this.pedal += clamp(c.brake - this.pedal, -dt * 8, dt * 5);
    this.offroad = Math.abs(this.x) > 1.12;
    const flying = this.air > 25;
    this.drifting = c.drift && Math.abs(this.steer) > 0.2 && pct > 0.2 && !this.offroad && !flying;
    this.brake = c.brake > 0.1 && this.speed > 0;

    // Nitro: fills up by itself, faster in a drift or in a slipstream
    this.turbo += dt * (0.022 + (this.drifting && Math.abs(this.drift) > 0.2 ? 0.2 : 0) + 0.1 * this.slipstream);
    const was = this.boosting;
    this.boosting = c.turbo && this.turbo > (was ? 0.03 : 0.12) && !this.offroad;
    if (this.boosting) {
      this.turbo -= dt * 0.38;
      if (!was) this.events.push('turbo');
    }
    this.turbo = clamp(this.turbo, 0, 1);

    // In a dip the road pushes back and the tyres bite harder; over a crest the car goes light
    // Only a hint of it, and never suddenly: with the same steering, the car must not turn differently on every hump
    this.bump += (bumpAt(seg.dip, this.speed ** 2) - this.bump) * Math.min(1, dt * 5);
    const mu = road.muAt(seg) * (this.offroad ? (this.car.layout === '4WD' ? 0.56 : 0.48) : 1) * this.bump;
    let push = this.engine.step(dt, this.speed, flying || c.brake > 0.1 ? 0 : c.gas);
    if (this.engine.shifted) this.events.push(this.engine.shifted > 0 ? 'shiftUp' : 'shiftDown');
    if (this.boosting && push > 0) push *= 1 + 0.75 * clamp((1.16 - this.speed / this.top) / 0.25, 0, 1);

    const before = road.heightAt(this.dist);
    for (let i = 0; i < TICKS; i++) this.tick(dt / TICKS, c, mu, push, seg, flying);
    if (this.wears) {
      // Rolling costs little. Cornering at the limit costs more, and sliding costs a fortune
      const { front, rear, power } = this.slip;
      const work = Math.max(front, rear);
      this.wear += (Math.abs(this.speed) * dt * (0.55 + 0.5 * Math.min(1, work) + clamp(work - 1.05, 0, 1.5) * 2 + power)) / COMPOUNDS[this.compound].life;
    }
    this.locate();
    this.barrier(dt);
    this.speed = this.vx * Math.cos(this.heading) + this.vz * Math.sin(this.heading);
    this.fly(dt, before, road.heightAt(this.dist));
  }

  private tick(dt: number, c: Controls, mu: number, push: number, seg: Segment, flying: boolean): void {
    const { car } = this;
    const [cos, sin] = [Math.cos(this.heading), Math.sin(this.heading)];
    const along = this.vx * cos + this.vz * sin;
    const across = this.vz * cos - this.vx * sin;
    const speed = Math.hypot(along, across);
    let ahead = -seg.grade * G * Math.cos(this.yaw);
    let side = 0;
    let twist = 0;
    // The air: less of it behind another car
    const wind = this.drag * (along / this.top) ** 2 * (1 - 0.36 * this.slipstream);

    if (!flying) {
      const ref = Math.max(1500, Math.abs(along));
      const peak = this.offroad ? PEAK.dirt : PEAK.road;
      const front = clamp(car.mass.front + this.weight, 0.2, 0.8);
      const [toFront, toRear] = [WHEELBASE * (1 - car.mass.front), WHEELBASE * car.mass.front];

      // The front wheels follow the car like a trolley's do, which is also how you catch a slide.
      // On top of that, the steering asks for part of what the tyres can give
      const caster = Math.atan2(across + toFront * this.spin, ref);
      const lock = this.drifting ? 0.5 : Math.min(LOCK, Math.atan((WHEELBASE * TURN) / ref) + peak * 0.35);
      const wanted = along > 300 ? clamp(caster + this.steer * peak, -lock, lock) : this.steer * LOCK;
      this.wheels += (wanted - this.wheels) * Math.min(1, dt * 30);
      const slipF = (along * Math.sin(this.wheels) - (across + toFront * this.spin) * Math.cos(this.wheels)) / ref;
      const slipR = (toRear * this.spin - across) / ref;

      // What each axle can hold: the more weight the better, but not twice as good for twice the weight
      // Wings do not work so well in dirty air
      const base = mu * this.grip * (1 + this.aero * (1 - 0.35 * this.slipstream) * (along / REF_SPEED) ** 2);
      const holdF = front * (1.16 - 0.32 * front) * base;
      const holdR = (1 - front) * (1.21 - 0.32 * (1 - front)) * base;

      // Pushing and braking use up grip. Traction control and ABS leave some of it to turn with
      const share = FRONT_DRIVE[car.layout];
      const ease = (slip: number, cut: number) => 1 - cut * Math.min(1, Math.abs(slip) / peak);
      const pushF = Math.min(push * share, holdF * TRACTION * ease(slipF, 0.42));
      const pushR = Math.min(push * (1 - share), holdR * TRACTION * ease(slipR, 0.12));
      this.slip.power = push > 0 ? Math.max(0, 1 - (pushF + pushR) / push) : 0;
      const abs = this.pedal * (0.93 - 0.3 * Math.abs(this.steer));
      const hand = c.drift && speed > 1200 ? 0.68 : 0;
      const { brakes } = this.setup;
      const usedF = Math.max(pushF / (holdF * TRACTION), along > 0 ? abs * (1 + 0.045 * brakes) : 0);
      // Power is what makes the tail step out. With tyres this good a real engine would hardly manage, so it counts for more
      const usedR = Math.max(Math.min(0.87, LOOSE[car.layout] * Math.max(0, pushR / (holdR * TRACTION)) ** 0.62), along > 0 ? abs * (0.75 - 0.09 * brakes) : 0, hand);
      const sideF = GRIP * holdF * tyre(slipF / peak) * Math.sqrt(1 - Math.min(0.96, usedF * usedF));
      const sideR = GRIP * holdR * tyre(slipR / peak) * Math.sqrt(1 - Math.min(0.96, usedR * usedR));
      this.slip.front = Math.abs(slipF) / peak;
      this.slip.rear = Math.abs(slipR) / peak;

      ahead += pushF + pushR - 0.015 * G * Math.sign(along);
      if (along > 0) ahead -= Math.min(along / dt, (this.pedal * abs * (1 - 0.012 * Math.abs(brakes)) * (holdF + holdR) + hand * 0.22 * holdR) * BRAKING);
      else if (c.gas) ahead += 0.6 * G;
      if (c.brake > 0.1 && along <= 40 && along > -2200) ahead -= 0.6 * G + push;
      // Grass and gravel drag you down
      if (this.offroad) ahead -= clamp(along * (car.layout === '4WD' ? 0.1 : 0.125), -G, G);

      side = sideF * Math.cos(this.wheels) + sideR;
      let drag = -sideF * Math.sin(this.wheels);
      if (speed > 500) {
        // Sideways forces that point backwards slow the car down; see SCRUB
        const [ua, us] = [along / speed, across / speed];
        const loss = Math.min(0, drag * ua + side * us) * (1 - Math.min(1, SCRUB + Math.abs(us) * 1.1));
        drag -= loss * ua;
        side -= loss * us;
      }
      ahead += drag;
      twist = (toFront * sideF * Math.cos(this.wheels) - toRear * sideR) / (toFront * toRear * INERTIA[car.layout]);

      // Stability control: a slide is fine, a spin is not
      const angle = Math.atan2(across, ref);
      const over = Math.abs(angle) - (c.drift ? 0.44 : SLIDE[car.layout] * (1 - 0.65 * this.pedal));
      // With the wheel straight the car stops turning at once
      twist -= this.spin * 11 * (1 - Math.min(1, Math.abs(this.steer) * 4));
      if (over > 0 && along > 0) twist += Math.sign(angle) * Math.min(0.5, over) * 90 - this.spin * Math.min(1, over * 5) * 7;
      this.drift = clamp(-angle * 2, -1, 1);
      // Springs take a moment to move the weight
      const moved = -TRANSFER * clamp(ahead > 0 ? ahead / G : ahead / BRAKING, -1, 1);
      this.weight += (moved - this.weight) * Math.min(1, dt * 9);
    }
    ahead -= wind * Math.sign(along);
    this.vx += (ahead * cos - side * sin) * dt;
    this.vz += (ahead * sin + side * cos) * dt;
    this.spin += twist * dt;
    this.heading += this.spin * dt;
    this.px += this.vx * dt;
    this.pz += this.vz * dt;
  }

  /** The car follows the road until the road falls away faster than gravity can pull */
  private fly(dt: number, before: number, after: number): void {
    const climb = (after - before) / dt;
    this.vy -= GRAVITY * dt;
    this.air += (this.vy - climb) * dt;
    if (this.air > 0) return;
    if (this.vy - climb < -500) {
      this.events.push('land');
      this.shake = Math.max(this.shake, 0.4);
    }
    this.air = 0;
    this.vy = climb;
  }

  /** Shoves the car sideways across the road and scales its velocity */
  nudge(x: number, keep: number): void {
    const { heading } = this.road.segAt(this.dist);
    this.px -= Math.sin(heading) * x * HALF;
    this.pz += Math.cos(heading) * x * HALF;
    this.vx *= keep;
    this.vz *= keep;
    this.x += x;
    this.speed *= keep;
  }

  /** Works out dist, x and yaw from the position in the world, looking only at the road close by */
  locate(): void {
    const { segs, length } = this.road.track;
    const n = segs.length;
    const base = Math.floor(this.dist / SEG);
    let best = base;
    let min = Infinity;
    for (let i = base - 6; i <= base + 8; i++) {
      const s = segs[((i % n) + n) % n];
      const d = (s.x - this.px) ** 2 + (s.z - this.pz) ** 2;
      if (d < min) {
        min = d;
        best = i;
      }
    }
    const s = segs[((best % n) + n) % n];
    const [dx, dz] = [this.px - s.x, this.pz - s.z];
    const [cos, sin] = [Math.cos(s.heading), Math.sin(s.heading)];
    const lateral = dz * cos - dx * sin;
    // On the inside of a bend the same metres cover more of the lap
    const step = clamp((dx * cos + dz * sin) / clamp(1 - lateral * s.bend, 0.4, 2), -SEG, SEG);
    this.dist = Math.max(best * SEG + step, -length / 2);
    this.x = lateral / HALF;
    this.yaw = wrap(this.heading - this.road.worldOf(this.dist, 0).heading);
  }

  private barrier(dt: number): void {
    const seg = this.road.segAt(this.dist);
    const side = Math.sign(this.x);
    const wall = this.road.wallAt(seg, side);
    const max = wall - CAR_HALF;
    this.scrapeIn -= dt;
    if (Math.abs(this.x) <= max) return;
    this.nudge(side * max - this.x, 1);
    // Lose the speed that goes into the wall, and let the wall straighten the car
    const [nx, nz] = [-Math.sin(seg.heading) * side, Math.cos(seg.heading) * side];
    const into = this.vx * nx + this.vz * nz;
    if (into <= 0) return;
    this.vx -= nx * into * 1.25;
    this.vz -= nz * into * 1.25;
    const rub = 1 - Math.min(0.5, 0.35 * dt + into / 24000);
    this.vx *= rub;
    this.vz *= rub;
    if (Math.abs(this.yaw) < 1.5 && Math.sign(this.yaw) === side) {
      this.heading -= this.yaw * Math.min(1, dt * 7);
      this.spin *= 1 - Math.min(1, dt * 12);
    }
    if (into > 3500) {
      this.shake = 1;
      this.events.push('crash');
    } else if (this.scrapeIn <= 0 && this.speed > 1500 && wall < OPEN) {
      this.scrapeIn = 0.25;
      this.shake = Math.max(this.shake, 0.5);
      this.events.push('scrape');
    }
  }
}
