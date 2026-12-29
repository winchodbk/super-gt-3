/**
 * The raw sounds, computed sample by sample: engines, tyres, kerbs and the crowd. Pure functions, no WebAudio.
 *
 * An engine is simulated, not drawn as a wave: every cylinder fires a pulse of gas, each one a little different from
 * the last, into an exhaust pipe that echoes. The order and spacing of the pulses and the length of the pipes
 * are what tells a lazy V8 from a smooth V12.
 */
import { CarDef } from './cars';
import { rng } from './pixels';

export const RATE = 32000;

export interface Voice {
  /** When each cylinder fires, as a fraction of a full cycle (two turns of the crank), and into which pipe */
  fire: [at: number, bank: 0 | 1][];
  /** Revs per minute */
  idle: number;
  red: number;
  /** Length of a pulse, as a fraction of the cycle */
  pulse: number;
  /** Length of the exhaust in metres, and how much longer the second pipe is */
  pipe: number;
  uneven: number;
  /** How open the exhaust is: 0 = polite, 1 = racing */
  open: number;
  /** How different one bang is from the next */
  rough: number;
}

const even = (n: number, banks = 1): Voice['fire'] => Array.from({ length: n }, (_, i) => [i / n, (i % banks) as 0 | 1]);
/** The crossplane V8 fires twice in a row on the same side: that is its burble */
const CROSS = [0, 1, 0, 0, 1, 0, 1, 1].map((b, i): [number, 0 | 1] => [i / 8, b as 0 | 1]);

export const VOICES: Record<CarDef['engine'], Voice> = {
  twin: { fire: even(2), idle: 900, red: 6400, pulse: 0.05, pipe: 1.1, uneven: 0, open: 0.45, rough: 0.2 },
  four: { fire: even(4), idle: 900, red: 7600, pulse: 0.032, pipe: 1.3, uneven: 0, open: 0.55, rough: 0.12 },
  five: { fire: [[0, 0], [0.2, 1], [0.4, 0], [0.6, 1], [0.8, 0]], idle: 900, red: 7600, pulse: 0.028, pipe: 1.2, uneven: 0.35, open: 0.75, rough: 0.12 },
  boxer: { fire: [[0, 0], [0.25, 1], [0.5, 1], [0.75, 0]], idle: 850, red: 7000, pulse: 0.035, pipe: 1.5, uneven: 0.6, open: 0.6, rough: 0.16 },
  flat6: { fire: even(6, 2), idle: 850, red: 7400, pulse: 0.024, pipe: 0.95, uneven: 0.12, open: 0.7, rough: 0.14 },
  six: { fire: even(6), idle: 800, red: 7600, pulse: 0.024, pipe: 1.25, uneven: 0, open: 0.6, rough: 0.09 },
  v8: { fire: CROSS, idle: 700, red: 6300, pulse: 0.026, pipe: 1.9, uneven: 0.16, open: 0.7, rough: 0.16 },
  v10: { fire: [[0, 0], [0.075, 1], [0.2, 0], [0.275, 1], [0.4, 0], [0.475, 1], [0.6, 0], [0.675, 1], [0.8, 0], [0.875, 1]], idle: 750, red: 6200, pulse: 0.022, pipe: 1.7, uneven: 0.2, open: 0.65, rough: 0.14 },
  v12: { fire: even(12, 2), idle: 900, red: 8400, pulse: 0.014, pipe: 0.85, uneven: 0.05, open: 0.85, rough: 0.07 },
  rotary: { fire: even(4), idle: 1000, red: 8800, pulse: 0.05, pipe: 0.9, uneven: 0, open: 0.9, rough: 0.2 },
  quad: { fire: even(8, 2), idle: 1300, red: 9200, pulse: 0.026, pipe: 0.7, uneven: 0.08, open: 1, rough: 0.14 },
};

/** Cycles per second at a given point of the rev range, 0..1 */
export const cycles = (v: Voice, rpm: number) => (v.idle + (v.red - v.idle) * rpm) / 120;

function level(out: Float32Array, rms: number): Float32Array {
  let mean = 0;
  for (const s of out) mean += s;
  mean /= out.length;
  let sum = 0;
  for (const s of out) sum += (s - mean) ** 2;
  const k = rms / Math.sqrt(sum / out.length || 1);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh((out[i] - mean) * k * 1.1) / 1.1;
  return out;
}

/** Half a second or so of engine at constant revs, which loops without a seam. `load` is the throttle, 0 or 1 */
export function engineLoop(v: Voice, rpm: number, load: number): { data: Float32Array<ArrayBuffer>; cycles: number } {
  const f = cycles(v, rpm);
  const turns = Math.max(8, Math.round(f * 0.65));
  const n = Math.round((turns / f) * RATE);
  const rand = rng(v.fire.length * 977 + ((rpm * 100) | 0) + load * 7);
  // Every bang of the loop has its own strength and lateness; off the throttle some of them hardly burn
  const spread = v.rough * (1.6 - load * 0.7) * (1.3 - rpm * 0.5);
  const force = v.fire.map(() => Float32Array.from({ length: turns }, () => Math.max(0.05, 1 + (rand() * 2 - 1) * spread * 1.6 - (load ? 0 : +(rand() < 0.12) * 0.6))));
  const late = v.fire.map(() => Float32Array.from({ length: turns }, () => (rand() - 0.5) * 0.007 * (1 + v.rough * 4)));
  const TABLE = 512;
  const width = v.pulse * (load ? 1 : 1.5);
  // The valve opens suddenly and closes slowly, and the piston then sucks a little back
  const shape = Float32Array.from({ length: TABLE }, (_, i) => {
    const x = (i / TABLE) * 9;
    return Math.sqrt(x) * Math.exp((1 - x) * 0.9) * (x < 0.4 ? x / 0.4 : 1) - 0.16 * Math.sin(Math.min(1, x / 9) * Math.PI);
  });
  const reach = width * 9;
  const pipes = [v.pipe, v.pipe * (1 + v.uneven)].map((metres) => new Float32Array(Math.max(8, Math.round((metres * 2 * RATE) / (430 + load * 90)))));
  const damp = [0, 0];
  const heads = [0, 0];
  const cut = 1 - Math.exp((-2 * Math.PI * (900 + v.open * 1800 + load * (1500 + v.open * 3800) + rpm * 2200)) / RATE);
  const air = 1 - Math.exp((-2 * Math.PI * 1900) / RATE);
  // What leaves a pipe is the change in pressure, so the deepest notes stay inside
  const deep = 1 - Math.exp((-2 * Math.PI * (170 + rpm * 330)) / RATE);
  let [l1, l2, i1, i2, low] = [0, 0, 0, 0, 0];
  const out = new Float32Array(n);
  const noise = Float32Array.from({ length: n }, () => rand() * 2 - 1);
  // The first lap fills the pipes; the second starts exactly where it will end
  for (let i = 0; i < n * 2; i++) {
    const k = i % n;
    const t = (k / n) * turns;
    const turn = Math.floor(t);
    const gas = [0, 0];
    let suck = 0;
    for (let c = 0; c < v.fire.length; c++) {
      const [at, bank] = v.fire[c];
      let p = t - turn - at;
      let which = turn;
      if (p < 0) {
        p += 1;
        which = turn ? turn - 1 : turns - 1;
      }
      p += late[c][which];
      if (p < 0 || p >= reach) continue;
      const s = shape[((p / reach) * TABLE) | 0] * force[c][which];
      gas[bank] += s;
      suck += s;
    }
    let mix = 0;
    for (const b of [0, 1]) {
      // The open end of the pipe sends the wave back upside down, a bit duller each time
      const line = pipes[b];
      const back = line[heads[b]];
      damp[b] += (back - damp[b]) * 0.42;
      const y = gas[b] * (1 + noise[k] * (0.1 + load * 0.22)) - damp[b] * (0.5 + 0.16 * v.open);
      line[heads[b]] = y;
      heads[b] = (heads[b] + 1) % line.length;
      mix += y - back * 0.25;
    }
    low += (mix - low) * deep;
    l1 += (mix - low * 0.82 - l1) * cut;
    l2 += (l1 - l2) * cut;
    // Air rushing into the engine, chopped by the valves
    i1 += (noise[(k * 7) % n] * Math.max(0, suck) - i1) * air;
    i2 += (i1 - i2) * 0.08;
    if (i >= n) out[k] = Math.tanh((l2 * 0.75 + l1 * 0.25 * v.open + (i1 - i2) * load * (0.25 + rpm * 0.55)) * (0.9 + load * 0.5));
  }
  return { data: level(out, 0.24) as Float32Array<ArrayBuffer>, cycles: turns / (n / RATE) };
}

/** Hides the seam of a loop by fading its end into its beginning */
function seamless(raw: Float32Array, fade: number): Float32Array<ArrayBuffer> {
  const n = raw.length - fade;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, i / fade);
    out[i] = i < fade ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i];
  }
  return out;
}

/** Rubber that grips and lets go hundreds of times per second, never quite at the same pace */
export function squealLoop(pitch: number, seed: number): Float32Array<ArrayBuffer> {
  const rand = rng(seed);
  const raw = new Float32Array(RATE * 2.2);
  const parts = [1, 1.19, 1.52].map((r) => ({ r, phase: rand(), wander: 0, size: 0.5, to: 0.5 }));
  let hiss = 0;
  for (let i = 0; i < raw.length; i++) {
    let s = 0;
    for (const p of parts) {
      if (i % 64 === 0) {
        p.wander = p.wander * 0.97 + (rand() - 0.5) * 0.022;
        if (rand() < 0.04) p.to = 0.15 + rand();
      }
      p.size += (p.to - p.size) * 0.0012;
      p.phase = (p.phase + (pitch * p.r * (1 + p.wander)) / RATE) % 1;
      s += Math.tanh(Math.sin(p.phase * 6.2832) * 2.2 + Math.sin(p.phase * 12.566) * 0.8) * p.size;
    }
    hiss += (rand() * 2 - 1 - hiss) * 0.35;
    raw[i] = s * (0.82 + hiss * 0.5) + hiss * 0.35;
  }
  return level(seamless(raw, 4000), 0.2) as Float32Array<ArrayBuffer>;
}

/** Twenty thumps per second: kerbs and granite slabs, faster or slower with your speed */
export function bumpLoop(): Float32Array<ArrayBuffer> {
  const rand = rng(5);
  const gap = RATE / 20;
  const out = new Float32Array(gap * 20);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = (i % gap) / RATE;
    low += (rand() * 2 - 1 - low) * 0.12;
    out[i] = (Math.sin(t * 2 * Math.PI * 95) * 0.9 + low * 1.8) * Math.exp(-t * 75) * (0.8 + 0.2 * Math.sin(Math.floor(i / gap) * 2.4));
  }
  return level(out, 0.22) as Float32Array<ArrayBuffer>;
}

/** Grandstands: a roar with a few dozen voices sliding up and down over it */
export function crowdLoop(): Float32Array<ArrayBuffer> {
  const rand = rng(11);
  const raw = new Float32Array(RATE * 4);
  const wave = Float32Array.from({ length: 1024 }, (_, i) => [1, 2, 4].reduce((sum, k) => sum + Math.sin((i / 1024) * 6.2832 * k) / k, 0));
  const voices = Array.from({ length: 18 }, () => ({ f: 260 + rand() * 420, phase: rand(), slide: rand() * 6.28, pace: 0.2 + rand() * 0.6, start: rand() * 6.28, on: 0, step: 0 }));
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const t = i / RATE;
    const white = rand() * 2 - 1;
    a += (white - a) * 0.2;
    b += (a - b) * 0.2;
    c += (b - c) * 0.06;
    let s = 0;
    for (const v of voices) {
      if (i % 256 === 0) {
        v.step = (v.f * (1 + 0.18 * Math.sin(t * v.pace * 6.28 + v.slide))) / RATE;
        v.on = Math.max(0, Math.sin(t * v.pace * 4 + v.start)) ** 2;
      }
      v.phase = (v.phase + v.step) % 1;
      s += wave[(v.phase * 1024) | 0] * v.on;
    }
    raw[i] = (b - c) * 2.6 * (0.85 + 0.15 * Math.sin(t * 3.1)) + s * 0.045;
  }
  return level(seamless(raw, 12000), 0.16) as Float32Array<ArrayBuffer>;
}
