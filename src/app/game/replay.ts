/** Replays: the race is filmed while it happens, and played back through trackside cameras like on television. */
import type { Race, Racer } from './race';
import { HALF, SEG, Track } from './tracks';

const FRAME = 0.1;
/** Per car and frame: distance, x and yaw in hundredths, height off the road, and what the lights and tyres were doing */
const FIELDS = 5;
/** Half an hour is plenty */
const MOST = 18000;

export class Film {
  private readonly data: number[] = [];
  /** The results are on screen: nothing else worth filming */
  over = false;

  constructor(private readonly race: Race) {}

  private get frames(): number {
    return this.data.length / FIELDS / this.race.racers.length;
  }
  get length(): number {
    return Math.max(0, this.frames - 1) * FRAME;
  }

  /** Call it on every step of the race */
  shoot(): void {
    if (this.over || this.race.time < this.frames * FRAME || this.frames >= MOST) return;
    for (const r of this.race.racers) {
      this.data.push(Math.round(r.dist), Math.round(r.x * 100), Math.round(r.yaw * 100), Math.round(r.air), +r.brake + +r.boosting * 2 + +(r.drifting || r.slip.rear > 1.15) * 4);
    }
  }

  /** Puts every car where it was at that moment */
  show(time: number): void {
    const { racers } = this.race;
    const at = Math.min(Math.max(0, time / FRAME), this.frames - 1.001);
    const i = Math.floor(at);
    const f = at - i;
    racers.forEach((r, k) => {
      const v = (field: number, frame = i) => this.data[(frame * racers.length + k) * FIELDS + field];
      const mid = (field: number) => v(field) + (v(field, i + 1) - v(field)) * f;
      const before = r.yaw;
      r.dist = mid(0);
      r.x = mid(1) / 100;
      // The short way round, for whoever spun
      const turn = ((v(2, i + 1) - v(2) + 942) % 628) - 314;
      r.yaw = (v(2) + turn * f) / 100;
      r.air = mid(3);
      const flags = v(4);
      r.place((v(0, i + 1) - v(0)) / FRAME);
      r.brake = !!(flags & 1);
      r.boosting = !!(flags & 2);
      r.drifting = !!(flags & 4);
      r.slip = { front: 0, rear: flags & 4 ? 1.4 : 0, power: 0 };
      r.shake = 0;
      const seg = this.race.segAt(r.dist);
      r.wheels = Math.max(-0.3, Math.min(0.3, seg.bend * 700 - r.yaw * 0.8));
      r.spin = seg.bend * r.speed + (r.yaw - before) * 0.5;
      r.rev();
    });
  }
}

export interface Shot {
  p: [number, number, number];
  /** Zoom: 1 = as seen from the driving camera */
  zoom: number;
}

/** Stretch of road that each camera covers, in segments: 4 to 7 seconds */
const SLOT = 170;
const PLAN = ['side', 'heli', 'side', 'front', 'side', 'low'] as const;

export class Director {
  /** Where the camera of each stretch stands. -1 = no good spot there */
  private readonly spots = new Map<number, { seg: number; side: number }>();

  constructor(private readonly track: Track) {}

  /** Can the road be seen all the way from one segment to another without leaving it? */
  private clear(a: number, b: number): boolean {
    const { segs } = this.track;
    const at = (i: number) => segs[((i % segs.length) + segs.length) % segs.length];
    const [p, q] = [at(a), at(b)];
    const long = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const step = Math.sign(b - a) * 6;
    for (let i = a; Math.abs(i - a) < Math.abs(b - a); i += step) {
      const s = at(i);
      if (Math.abs((s.x - p.x) * (q.z - p.z) - (s.z - p.z) * (q.x - p.x)) / long > HALF * 1.1 || s.tunnel || Math.abs(s.y - p.y - ((q.y - p.y) * (i - a)) / (b - a)) > 420) return false;
    }
    return true;
  }

  private spot(slot: number): { seg: number; side: number } {
    let s = this.spots.get(slot);
    if (s) return s;
    s = { seg: -1, side: 1 };
    // From the middle outwards, the first place that sees the whole stretch, or most of it
    for (let reach = 0.5; reach > 0.3 && s.seg < 0; reach -= 0.08) {
      for (let d = 0; d < SLOT * 0.36; d += 8) {
        for (const c of [slot * SLOT + SLOT / 2 + d, slot * SLOT + SLOT / 2 - d]) {
          if (s.seg >= 0 || !this.clear(c, Math.max(slot * SLOT, c - Math.round(SLOT * reach))) || !this.clear(c, Math.min((slot + 1) * SLOT, c + Math.round(SLOT * reach)))) continue;
          const bend = this.track.segs[c % this.track.segs.length].bend;
          s = { seg: c, side: Math.abs(bend) > 1e-5 ? -Math.sign(bend) : slot % 2 ? 1 : -1 };
        }
      }
    }
    this.spots.set(slot, s);
    return s;
  }

  shot(race: Race, star: Racer): Shot {
    const n = this.track.segs.length;
    const here = (((star.dist / SEG) % n) + n) % n;
    const slot = Math.floor(here / SLOT);
    const lap = Math.floor(star.dist / this.track.length);
    let kind: (typeof PLAN)[number] = PLAN[(((slot + lap) % PLAN.length) + PLAN.length) % PLAN.length];
    const covered = [-14, 0, 14].some((d) => race.segAt(star.dist + d * SEG).tunnel);
    const on = (dist: number, x: number, up: number): [number, number, number] => {
      const w = race.worldOf(dist, x);
      return [w.x, w.y + up, w.z];
    };
    if (kind === 'side') {
      const { seg, side } = this.spot(slot);
      const place = race.segAt(seg * SEG);
      // The moment it goes out of sight, cut to the helicopter
      if (seg < 0 || covered || place.tunnel || !this.clear(seg, Math.floor(here))) kind = 'heli';
      else {
        const p = on(seg * SEG, side * Math.min(1.08, place.wall[side > 0 ? 1 : 0] - 0.05), 260 + (slot % 3) * 190);
        const away = Math.hypot(p[0] - star.px, p[2] - star.pz);
        return { p, zoom: Math.min(5, Math.max(0.9, away / 1900)) };
      }
    }
    if (kind === 'heli' && covered) kind = 'low';
    if (kind === 'heli') return { p: on(star.dist - 2300, 0, 1250), zoom: 1.5 };
    if (kind === 'front') return { p: on(star.dist + 1150, star.x * 0.4 + 0.25, 300), zoom: 1.15 };
    // Just behind a rear wheel
    const [cos, sin] = [Math.cos(star.heading), Math.sin(star.heading)];
    const ground = race.heightAt(star.dist - 620);
    return { p: [star.px - cos * 620 - sin * 190, Math.max(ground, star.air + race.heightAt(star.dist)) + 130, star.pz - sin * 620 + cos * 190], zoom: 0.9 };
  }
}
