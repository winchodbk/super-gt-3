/** Whoever drives the rivals. They only get a steering wheel and two pedals, like you: the car does the rest. */
import type { Racer } from './race';
import { BRAKING, GRIP, HALF, SEG } from './tracks';
import { CAR_HALF, CAR_LEN, Controls, REF_SPEED, Road, steerFor } from './vehicle';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** What makes each driver different, apart from being faster or slower */
export interface Temper {
  label: string;
  /** Room they leave when side by side, 1 = normal */
  space: number;
  /** How much they move across to block whoever comes from behind, 0..1 */
  block: number;
  /** Extra confidence when there is somebody to overtake */
  attack: number;
  /** How often they misjudge a corner by themselves, and how much worse it gets with somebody on their tail */
  slips: number;
  nerves: number;
}
export const TEMPERS = {
  clean: { label: 'CLEAN', space: 1.15, block: 0, attack: 0, slips: 0.6, nerves: 0.1 },
  steady: { label: 'STEADY', space: 1, block: 0.15, attack: 0.01, slips: 0.4, nerves: 0 },
  bold: { label: 'HOTHEAD', space: 0.88, block: 0.75, attack: 0.03, slips: 1.3, nerves: 0.12 },
  nervous: { label: 'NERVOUS', space: 1.1, block: 0.1, attack: -0.01, slips: 0.9, nerves: 0.55 },
} satisfies Record<string, Temper>;

export class Driver {
  /** Somebody has been on their tail for a while, 0..1 */
  heat = 0;
  /** How far from the racing line they are driving */
  private offset: number;
  /** Extra confidence for the next corner. Sometimes, too much */
  private nerve = 0;
  private nextCorner = 0;
  private boosting = false;

  /**
   * `level` is how close to the limit of the car they drive: 1 = all of it.
   * `habit` is how far from the ideal line they like to be, -1..1.
   */
  constructor(private readonly level: number, private readonly habit: number, private readonly rand: () => number, readonly temper: Temper = TEMPERS.steady) {
    this.offset = habit;
  }

  drive(road: Road, me: Racer, field: Racer[], dt: number, hurry = 0): Controls {
    const { speed, dist } = me;
    const { temper } = this;
    const chaser = field.find((o) => o !== me && dist - o.dist > CAR_LEN && dist - o.dist < 1500);
    this.heat = clamp(this.heat + (chaser ? dt / 7 : -dt / 4), 0, 1);
    // Every few hundred metres the mood changes, and the less skilled misjudge a corner now and then. Under pressure, more often
    if (dist > this.nextCorner) {
      this.nextCorner = dist + SEG * (90 + this.rand() * 160);
      this.nerve = (this.rand() - 0.5) * 0.04 + (this.rand() < 0.32 * (1.1 - this.level) * temper.slips + temper.nerves * this.heat ? 0.09 : 0);
    }
    const level = Math.min(1, this.level + hurry);
    const reach = 520 + Math.max(0, speed) * 0.115;
    const ahead = road.segAt(dist + reach);

    // The racing line, unless somebody slower is on it
    let lane = clamp(ahead.line + this.habit * 0.16, -0.8, 0.8);
    let limit = Infinity;
    let chase = 0;
    // Nothing to brake for in the next couple of seconds
    const straight = Math.min(me.limitAt(ahead), me.limitAt(road.segAt(dist + 1200 + speed * 0.75))) > speed * 1.05 && speed > 4000;
    if (straight && chaser && temper.block && Math.abs(chaser.x - me.x) > 0.1) lane += clamp(chaser.x - lane, -0.45, 0.45) * temper.block;
    for (const o of field) {
      const gap = o.dist - dist;
      if (o === me || Math.abs(gap) > 2600) continue;
      const room = Math.abs(o.x - me.x);
      if (Math.abs(gap) < CAR_LEN * 1.25) {
        // Side by side: leave the other some room
        const side = Math.sign(me.x - o.x) || 1;
        if (side > 0) lane = Math.max(lane, Math.min(0.85, o.x + CAR_HALF * 2.7 * temper.space));
        else lane = Math.min(lane, Math.max(-0.85, o.x - CAR_HALF * 2.7 * temper.space));
      } else if (gap > 0 && o.speed < speed + 250) {
        // Pull out while closing in, on the side with more road
        const soon = gap / Math.max(1, speed - o.speed);
        chase = temper.attack;
        if (soon < 2.5 || gap < 1300) {
          const right = Math.abs(o.x - lane) < CAR_HALF * 2.6 ? (o.x < (ahead.line < 0 ? 0.25 : -0.25) ? 1 : -1) : 0;
          if (right) lane = clamp(o.x + right * CAR_HALF * 3, -0.85, 0.85);
        }
        if (room < CAR_HALF * 2.1 && gap < CAR_LEN * 1.5 + (speed - o.speed) * 0.35) limit = o.speed * 0.98;
      }
      // On the straights, tuck in behind the car in front and let it open the air
      if (straight && gap > 1300 && gap < 2600 && o.speed < speed + 700 && o.speed > speed - 900) lane += (o.x - lane) * 0.85;
    }
    const here = road.segAt(dist);
    this.offset += clamp(lane - ahead.line - this.offset, -dt * 0.9, dt * 0.9);

    // Steer like a person: turn in as much as the corner ahead asks for, plus whatever brings the car back to the line
    const soon = road.segAt(dist + Math.max(0, speed) * 0.13);
    const [cos, sin] = [Math.cos(here.heading), Math.sin(here.heading)];
    const slope = ((road.segAt(dist + SEG * 2).line - road.segAt(dist - SEG * 2).line) * HALF) / (4 * SEG);
    const miss = (me.x - clamp(here.line + this.offset, -0.88, 0.88)) * HALF;
    const drift = me.vz * cos - me.vx * sin - speed * slope;
    const hold = GRIP * me.grip * road.muAt(here);
    const need = clamp((speed * speed * soon.arc - miss * 5 - drift * 4) / hold, -0.97, 0.97);
    const steer = speed > 500 ? steerFor(need) : clamp(-me.yaw * 2 - miss / 800, -1, 1);

    // As fast as they dare. Corners take the grip that is left after their safety margin
    const dare = 0.58 + 0.36 * level + this.nerve + chase - 0.035 * me.slipstream;
    for (const s of [0, 0.08, 0.16, 0.26]) limit = Math.min(limit, me.limitAt(road.segAt(dist + 150 + speed * s)) * dare);
    if (Math.abs(me.x) > 1.05) limit = Math.min(limit, 5200);
    const over = speed - limit;
    const brake = over > limit * 0.015 ? clamp(over / (BRAKING * 0.09), 0.15, 1) : 0;
    const push = clamp(-over / 260, 0, 1) * (0.6 + 0.4 * level);

    // Nitro on the straights, once there is a good load of it
    const clear = me.limitAt(road.segAt(dist + 1200 + speed * 0.75)) * dare > speed * 1.12 && Math.abs(steer) < 0.35;
    this.boosting = clear && !brake && speed > REF_SPEED * 0.2 && me.turbo > (this.boosting ? 0.05 : 1 - 0.3 * level);
    return { steer: clamp(steer, -1, 1), gas: brake ? 0 : push, brake, drift: false, turbo: this.boosting };
  }
}
