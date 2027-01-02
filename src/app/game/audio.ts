/** All sound is synthesised with WebAudio: engines, tyres, wind, effects and the music. No audio files. */
import { CarDef } from './cars';
import { bumpLoop, crowdLoop, cycles, engineLoop, RATE, squealLoop, Voice, VOICES } from './synth';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export interface Drive {
  car: CarDef;
  /** Engine speed, 0..1 */
  rpm: number;
  /** 0..1 */
  speed: number;
  gas: number;
  shifting: boolean;
  /** Pressure in the turbos, 0..1 */
  spool: number;
  /** How much each axle slides, 1 = at the limit, and how much power is lost as wheelspin */
  front: number;
  rear: number;
  power: number;
  brake: boolean;
  boost: boolean;
  offroad: boolean;
  kerb: boolean;
  slabs: boolean;
  tunnel: boolean;
  /** Walls on both sides that send the sound back */
  town: boolean;
  /** 0..1 */
  rain: number;
  /** Grandstands nearby, 0..1 */
  crowd: number;
  /** Closest first: distance ahead or behind, side (-1..1) and closing speed (0..1) */
  rivals: { id: string; car: CarDef; rpm: number; gas: boolean; gap: number; side: number; closing: number }[];
}

export type Fx =
  | 'count' | 'go' | 'lap' | 'record' | 'finish' | 'hit' | 'crash' | 'turbo' | 'land' | 'scrape' | 'shiftUp' | 'shiftDown'
  | 'move' | 'ok' | 'win' | 'lose' | 'secret' | 'fail' | 'split' | 'rain' | 'off' | 'brake' | 'back';

/** Loops recorded at several engine speeds. The two closest ones are blended, on and off the throttle */
interface Take {
  buffer: AudioBuffer;
  cycles: number;
  rpm: number;
  load: number;
}
interface Engine {
  car: string;
  voice: Voice;
  /** No two engines of the same kind are in tune */
  tune: number;
  takes: { take: Take; source: AudioBufferSourceNode; gain: GainNode }[];
  tone: BiquadFilterNode;
  out: GainNode;
  pan: StereoPannerNode;
  /** Last distance, to notice when somebody goes past */
  gap: number;
}

/** Revs of the takes: all of them for your engine, a few for the others */
const MINE = [0, 0.14, 0.3, 0.48, 0.68, 0.88, 1.06];
const THEIRS = [0.3, 0.6, 0.95];
/** Rivals you can hear at once */
const PACK = 3;

// Original progressions, as [root, major], and riffs in semitones above A
const SONGS = [
  { chords: [[45, 0], [41, 1], [48, 1], [43, 1], [45, 0], [41, 1], [38, 0], [40, 1]], shift: 0 },
  { chords: [[40, 0], [43, 1], [45, 0], [47, 0], [40, 0], [48, 1], [45, 0], [47, 1]], shift: -5 },
  { chords: [[38, 0], [46, 1], [41, 1], [48, 1], [38, 0], [43, 0], [46, 1], [45, 1]], shift: 5 },
];
const LEAD = [
  [12, -1, 15, -1, 19, -1, 15, 17, -1, 15, -1, 12, -1, -1, 10, -1],
  [12, -1, -1, 16, -1, 19, -1, 21, -1, 19, 16, -1, 14, -1, 12, -1],
  [19, -1, 16, -1, 12, -1, 16, 19, -1, 24, -1, 19, -1, 16, -1, -1],
  [19, 19, -1, 16, -1, 14, -1, 16, -1, -1, 12, -1, 11, -1, 12, -1],
];
const SCALE = [0, 2, 3, 5, 7, 8, 10];

export class Sound {
  private ctx?: AudioContext;
  private master!: GainNode;
  private effects!: GainNode;
  private tunes!: GainNode;
  private echo!: GainNode;
  private noise!: AudioBuffer;
  private mine?: Engine;
  private readonly others = new Map<string, Engine>();
  private readonly takes = new Map<string, Take[]>();
  private queue: (() => void)[] = [];
  private loops!: Record<'moan' | 'squeal' | 'scrub' | 'road' | 'wind' | 'dirt' | 'rain' | 'spray' | 'bumps' | 'crowd', { gain: GainNode; filter: BiquadFilterNode; source: AudioBufferSourceNode }>;
  private spool!: { osc: OscillatorNode; gain: GainNode };
  private whine!: { osc: OscillatorNode; gain: GainNode };
  private gasWas = false;
  private next = 0;
  private stepIdx = 0;
  private tempo = 130;
  private song = SONGS[0];
  private musicOn = false;
  private muted = false;

  /** Browsers only allow sound after a user gesture */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    const gain = (v: number, to: AudioNode) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    // Everything goes through a compressor, so crashes do not clip over engine and music
    const glue = c.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 5;
    glue.attack.value = 0.004;
    glue.release.value = 0.18;
    glue.connect(c.destination);
    this.master = gain(this.muted ? 0 : 0.8, glue);
    this.effects = gain(1, this.master);
    this.tunes = gain(0.75, this.master);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Tunnel: a burst of decaying noise used as reverb
    const room = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate);
    for (const ch of [0, 1]) {
      const r = room.getChannelData(ch);
      for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 5);
    }
    const reverb = c.createConvolver();
    reverb.buffer = room;
    reverb.connect(this.master);
    this.echo = gain(0, reverb);
    this.effects.connect(this.echo);

    const loop = (type: BiquadFilterType, f: number, q: number, sound = this.noise) => {
      const source = c.createBufferSource();
      source.buffer = sound;
      source.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = f;
      filter.Q.value = q;
      const g = gain(0, this.effects);
      source.connect(filter).connect(g);
      source.start(0, Math.random());
      return { gain: g, filter, source };
    };
    this.loops = {
      moan: loop('lowpass', 2600, 0.5, this.record(squealLoop(560, 3))), squeal: loop('lowpass', 4200, 0.5, this.record(squealLoop(840, 8))),
      scrub: loop('bandpass', 700, 0.9), road: loop('lowpass', 160, 0.7), wind: loop('bandpass', 500, 0.6), dirt: loop('lowpass', 260, 1),
      rain: loop('highpass', 3200, 0.5), spray: loop('bandpass', 2400, 0.5), bumps: loop('lowpass', 900, 0.5, this.record(bumpLoop())), crowd: loop('lowpass', 1800, 0.3, this.record(crowdLoop())),
    };
    const voice = (type: OscillatorType) => {
      const osc = c.createOscillator();
      osc.type = type;
      const g = gain(0, this.effects);
      osc.connect(g);
      osc.start();
      return { osc, gain: g };
    };
    this.spool = voice('sine');
    this.whine = voice('triangle');
  }

  private record(data: Float32Array<ArrayBuffer>): AudioBuffer {
    const b = this.ctx!.createBuffer(1, data.length, RATE);
    b.copyToChannel(data, 0);
    return b;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  /** `song` picks the chord progression: each track has its own */
  music(on: boolean, tempo = this.tempo, song = 0): void {
    this.tempo = tempo;
    this.song = SONGS[song % SONGS.length];
    if (on && !this.musicOn) {
      this.stepIdx = 0;
      this.next = 0;
    }
    this.musicOn = on;
  }

  // ---- Engines ----

  /** Records the engines of a race: yours at once, the others little by little during the countdown */
  prepare(cars: CarDef[]): void {
    if (!this.ctx) return;
    const you = cars[cars.length - 1];
    this.recordings(you, true);
    this.queue = [...new Set(cars.map((c) => c.engine))].filter((e) => !this.takes.has(e + false)).flatMap((e) => {
      const list: Take[] = [];
      return THEIRS.map((rpm, i) => () => {
        list.push(this.take(VOICES[e], rpm, 1));
        if (i === THEIRS.length - 1) this.takes.set(e + false, list);
      });
    });
    const work = () => {
      this.queue.shift()?.();
      if (this.queue.length) setTimeout(work, 60);
    };
    setTimeout(work, 200);
  }

  private take(v: Voice, rpm: number, load: number): Take {
    const { data, cycles } = engineLoop(v, rpm, load);
    return { buffer: this.record(data), cycles, rpm, load };
  }

  private recordings(car: CarDef, mine: boolean): Take[] | undefined {
    const key = car.engine + mine;
    if (mine && !this.takes.has(key)) this.takes.set(key, [0, 1].flatMap((load) => MINE.map((rpm) => this.take(VOICES[car.engine], rpm, load))));
    return this.takes.get(key);
  }

  private engine(car: CarDef, mine: boolean): Engine | undefined {
    const c = this.ctx!;
    const takes = this.recordings(car, mine);
    if (!takes) return undefined;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.6;
    const out = c.createGain();
    out.gain.value = 0;
    const pan = c.createStereoPanner();
    tone.connect(out).connect(pan).connect(this.effects);
    let mark = 0;
    for (const ch of car.base ?? car.id) mark = (mark * 31 + ch.charCodeAt(0)) % 997;
    return {
      car: car.id, voice: VOICES[car.engine], tune: 0.94 + (mark / 997) * 0.12, tone, out, pan, gap: 0,
      takes: takes.map((take) => {
        const source = c.createBufferSource();
        source.buffer = take.buffer;
        source.loop = true;
        const gain = c.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(tone);
        source.start(0, Math.random() * 0.5);
        return { take, source, gain };
      }),
    };
  }

  private retire(e?: Engine): void {
    if (!e) return;
    e.out.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.03);
    setTimeout(() => {
      e.pan.disconnect();
      for (const t of e.takes) t.source.stop();
    }, 250);
  }

  private rev(e: Engine, rpm: number, load: number, volume: number, bright: number, pitch = 1): void {
    const t = this.ctx!.currentTime;
    const f = cycles(e.voice, rpm) * e.tune * pitch;
    const loads = new Set(e.takes.map((k) => k.take.load)).size;
    const steps = e.takes.length / loads;
    e.takes.forEach(({ take, source, gain }, i) => {
      const k = i % steps;
      const at = (n: number) => e.takes[n].take.rpm;
      // Fades in from the take below and out towards the one above
      let near = rpm < take.rpm ? (k ? (rpm - at(k - 1)) / (take.rpm - at(k - 1)) : 1) : k < steps - 1 ? (at(k + 1) - rpm) / (at(k + 1) - take.rpm) : 1;
      near = Math.sqrt(Math.max(0, Math.min(1, near)));
      const side = loads > 1 ? (take.load ? Math.sqrt(load) : Math.sqrt(1 - load) * 0.5) : 0.6 + load * 0.4;
      source.playbackRate.setTargetAtTime(f / take.cycles, t, 0.015);
      gain.gain.setTargetAtTime(near * side, t, 0.035);
    });
    e.tone.frequency.setTargetAtTime(bright, t, 0.06);
    e.out.gain.setTargetAtTime(volume, t, 0.05);
  }

  /** Called on every frame of a race */
  drive(s: Drive): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    if (this.mine?.car !== s.car.id) {
      this.retire(this.mine);
      this.mine = this.engine(s.car, true);
    }
    const { voice } = this.mine!;
    const load = s.shifting ? 0 : s.gas;
    this.rev(this.mine!, s.rpm, load, 0.52 + s.rpm * 0.2, 3500 + s.rpm * 5000 + load * 5000);

    // Turbo: spools up under load, and flutters or sighs when you lift
    this.spool.osc.frequency.setTargetAtTime(1900 + s.spool * 6400, t, 0.04);
    this.spool.gain.gain.setTargetAtTime(s.car.turbo || s.boost ? s.spool ** 2 * (s.boost ? 0.034 : 0.02) * (0.3 + load * 0.7) : 0, t, 0.05);
    if (this.gasWas && !load && s.car.turbo && s.spool > 0.45) {
      if (s.shifting) this.hiss(t, 0.16, 0.07 * s.spool, 3000, 1600);
      else for (let i = 0; i < 6; i++) this.hiss(t + i * (0.045 + i * 0.004), 0.05, 0.13 * s.spool * 0.82 ** i, 1500 - i * 90);
    }
    // Unburnt fuel popping in the exhaust: a crackle, not a single bang
    if (!load && !s.shifting && s.rpm > 0.55 && Math.random() < 0.02 + voice.open * 0.07) for (let i = Math.random() * 3; i > 0; i--) this.pop(t + Math.random() * 0.09, 0.6 + voice.open * 0.5);
    this.gasWas = load > 0.3;
    // Gears sing in the cars that did without soundproofing
    this.whine.osc.frequency.setTargetAtTime(180 + s.speed * 2900, t, 0.03);
    this.whine.gain.gain.setTargetAtTime(Math.min(1, s.speed * 3) * (s.car.tier === 4 ? 0.016 : s.car.mass.kg < 1200 ? 0.008 : 0.003), t, 0.06);

    const { moan, squeal, scrub, road, wind, dirt, rain, spray, bumps, crowd } = this.loops;
    const set = (l: { gain: GainNode }, v: number, soft = 0.05) => l.gain.gain.setTargetAtTime(v, t, soft);
    const rolling = Math.min(1, s.speed * 6);
    // Tyres sing before they let go: that is the warning. Wet or loose ground only hisses
    const dry = s.offroad ? 0 : s.rain > 0.4 && !s.tunnel ? 0.12 : 1;
    const front = Math.max(0, Math.min(1, (s.front - 0.72) * 2.2)) * rolling;
    const rear = Math.max(0, Math.min(1, Math.max((s.rear - 0.8) * 1.5, s.power * 1.3 - 0.1))) * Math.max(rolling, s.power);
    set(moan, front * 0.26 * dry);
    set(squeal, rear * 0.36 * dry);
    moan.source.playbackRate.setTargetAtTime(0.86 + s.speed * 0.3 + front * 0.1, t, 0.05);
    squeal.source.playbackRate.setTargetAtTime(0.84 + s.speed * 0.26 + rear * 0.16, t, 0.05);
    set(scrub, (Math.max(front, rear) * 0.2 + (s.brake ? 0.09 : 0)) * rolling);
    set(road, s.offroad ? 0 : Math.min(1, s.speed * 1.6) * 0.55, 0.1);
    road.filter.frequency.setTargetAtTime(90 + s.speed * 260, t, 0.1);
    set(wind, s.speed ** 2 * (s.tunnel ? 0.1 : 0.2) * (0.9 + 0.1 * Math.sin(t * 1.7) * Math.sin(t * 0.61)), 0.1);
    wind.filter.frequency.setTargetAtTime(350 + s.speed * 1000, t, 0.1);
    set(dirt, s.offroad ? Math.min(1, s.speed * 3) * (0.5 + Math.random() * 0.5) : 0, 0.03);
    set(rain, s.tunnel ? 0 : s.rain * (0.035 + s.speed * 0.02), 0.2);
    set(spray, s.tunnel ? 0 : s.rain * s.speed * 0.13, 0.1);
    // Kerbs have a stripe every 2.8 m; slabs, a joint every 1.3
    set(bumps, s.kerb ? 0.75 * rolling : s.slabs ? 0.16 * rolling : 0, 0.02);
    bumps.source.playbackRate.setTargetAtTime(Math.max(0.25, Math.min(2.6, s.speed * (s.kerb ? 1.9 : 2.6))), t, 0.03);
    set(crowd, s.crowd ** 1.5 * 0.34, 0.2);
    this.echo.gain.setTargetAtTime(s.tunnel ? 0.42 : s.town ? 0.09 : 0, t, 0.08);

    // The cars around you: louder and brighter the closer they are, with a touch of Doppler
    const pack = s.rivals.slice(0, PACK);
    for (const [id, e] of this.others) {
      if (pack.some((r) => r.id === id && r.car.id === e.car)) continue;
      this.retire(e);
      this.others.delete(id);
    }
    for (const r of pack) {
      let e = this.others.get(r.id);
      if (!e) {
        // Still being recorded: it will turn up in a moment
        if (!(e = this.engine(r.car, false))) continue;
        e.gap = r.gap;
        this.others.set(r.id, e);
      }
      const near = Math.exp(-Math.abs(r.gap) / 1300);
      const side = Math.max(-0.9, Math.min(0.9, r.side * 1.4));
      e.pan.pan.setTargetAtTime(side, t, 0.08);
      // From behind you hear the intake; from ahead, the exhaust
      this.rev(e, r.rpm, r.gas ? 1 : 0, near * (r.gap > 0 ? 0.4 : 0.28), 700 + near * (r.gap > 0 ? 7000 : 3600), 1 + Math.max(-0.12, Math.min(0.12, r.closing * 0.5)));
      if (e.gap * r.gap < 0 && Math.abs(r.closing) > 0.05) this.whoosh(t, side, Math.min(1, Math.abs(r.closing) * 4));
      e.gap = r.gap;
    }
  }

  /** The gust of air of a car going past */
  private whoosh(t: number, side: number, force: number): void {
    const p = this.ctx!.createStereoPanner();
    p.pan.value = side;
    p.connect(this.effects);
    this.hiss(t, 0.4, 0.1 + 0.3 * force, 900, 260, p);
    setTimeout(() => p.disconnect(), 700);
  }

  silence(): void {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    for (const g of [this.mine?.out, ...[...this.others.values()].map((e) => e.out), this.spool.gain, this.whine.gain, this.echo, ...Object.values(this.loops).map((l) => l.gain)]) g?.gain.setTargetAtTime(0, t, 0.05);
  }

  // ---- Music ----

  /** Schedules the notes that fall within the next few hundredths of a second */
  tick(): void {
    const c = this.ctx;
    if (!c || !this.musicOn || c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    const len = 60 / this.tempo / 4;
    const out = this.tunes;
    while (this.next < c.currentTime + 0.15) {
      const s = this.stepIdx % 16;
      const { chords, shift } = this.song;
      const bar = Math.floor(this.stepIdx / 16) % chords.length;
      const part = Math.floor(this.stepIdx / 128) % 4;
      const [root, major] = chords[bar];
      const third = major ? 4 : 3;
      const t = this.next;
      // Bass: filtered saw that bounces on the octave
      if (s % 2 === 0) this.pluck('sawtooth', hz(root - 12 + (s % 8 === 6 ? 12 : 0)), t, len * 1.6, 0.34, 700, 160, out);
      // Pad: one soft chord per bar
      if (s === 0) for (const n of [0, third, 7]) this.pluck('sawtooth', hz(root + 12 + n) * (1 + (n - 3) * 0.0008), t, len * 15, 0.05, 900, 1300, out, 0.08);
      if (part > 0) this.pluck('square', hz(root + 24 + [0, third, 7, 12][s % 4]), t, len * 0.9, 0.035, 2600, 900, out);
      if (part % 2 === 1 || bar % 4 === 3) {
        const n = LEAD[bar % 4][s];
        if (n >= 0) {
          // Move the note to the closest one of the scale once transposed
          const f = hz(57 + shift + n - (SCALE.includes(n % 12) ? 0 : 1));
          this.pluck('sawtooth', f, t, len * 1.9, 0.09, 3800, 1200, out);
          this.pluck('square', f * 1.004, t, len * 1.9, 0.04, 3000, 1200, out);
          this.pluck('square', f, t + len * 3, len * 1.2, 0.02, 1800, 900, out);
        }
      }
      if (s % 4 === 0) {
        this.tone('sine', 150, t, 0.16, 0.6, 42, out);
        this.hiss(t, 0.012, 0.12, 3000, 0, out);
      }
      if (s % 8 === 4) {
        this.hiss(t, 0.16, 0.24, 1500, 0, out);
        this.tone('triangle', 210, t, 0.09, 0.2, 130, out);
      }
      if (part > 0 || s % 4 === 2) this.hiss(t, s % 4 === 2 ? 0.08 : 0.025, s % 4 === 2 ? 0.09 : 0.045, 8000, 0, out);
      this.next += len;
      this.stepIdx++;
    }
  }

  // ---- Effects ----

  fx(name: Fx): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const seq = (notes: number[], gap: number, dur = gap * 1.6) =>
      notes.forEach((n, i) => {
        this.pluck('square', hz(n), t + i * gap, dur, 0.12, 5000, 1200, this.master);
        this.pluck('triangle', hz(n - 12), t + i * gap, dur, 0.12, 5000, 2000, this.master);
      });
    switch (name) {
      case 'brake': return seq([88, 88], 0.09, 0.07);
      case 'off':
      case 'count': return this.beep(440, t, 0.22);
      case 'back':
      case 'go': return this.beep(880, t, 0.7);
      case 'lap': return seq([76, 81], 0.09);
      case 'rain': return this.hiss(t, 1.6, 0.2, 500);
      case 'split': return seq([79], 0.06);
      case 'record': return seq([76, 81, 85, 88], 0.08);
      case 'finish': return seq([69, 73, 76, 81, 76, 81], 0.12, 0.3);
      case 'win': return seq([69, 73, 76, 81, 85, 88], 0.09, 0.35);
      case 'secret': return seq([64, 68, 71, 76, 80, 83, 88, 92], 0.07, 0.4);
      case 'fail':
      case 'lose': return seq([64, 60, 57, 52], 0.16, 0.35);
      case 'move': return this.pluck('square', 620, t, 0.05, 0.1, 3000, 1500, this.master);
      case 'ok': return seq([72, 79], 0.06);
      case 'shiftUp':
        // Clutch, lever and a small bang from the exhaust
        this.hiss(t, 0.035, 0.16, 1800);
        this.tone('triangle', 170, t, 0.05, 0.22, 80);
        this.pop(t + 0.05);
        return;
      case 'shiftDown':
        this.hiss(t, 0.03, 0.12, 1500);
        return this.tone('triangle', 130, t, 0.05, 0.18, 70);
      case 'turbo':
        this.hiss(t, 0.7, 0.24, 900, 5200);
        return this.tone('sine', 70, t, 0.35, 0.5, 45);
      case 'land':
        this.tone('sine', 85, t, 0.2, 0.65, 34);
        return this.hiss(t, 0.1, 0.2, 400);
      case 'scrape':
        this.hiss(t, 0.24, 0.16, 2600);
        // Sheet metal: a handful of partials that do not agree with each other
        for (const f of [740, 1130, 1870]) this.tone('square', f * (0.95 + Math.random() * 0.1), t, 0.12, 0.022);
        return;
      default: {
        const big = name === 'crash';
        this.tone('sine', big ? 110 : 150, t, big ? 0.35 : 0.16, big ? 0.9 : 0.4, 34);
        this.hiss(t, big ? 0.45 : 0.12, big ? 0.7 : 0.3, 700);
        for (const f of big ? [310, 523, 811, 1370, 2210] : [420, 910]) this.tone('triangle', f * (0.94 + Math.random() * 0.12), t, big ? 0.3 : 0.1, 0.07);
      }
    }
  }

  private beep(f: number, t: number, dur: number): void {
    this.pluck('square', f, t, dur, 0.16, 4000, 2500, this.master, 0.004);
    this.tone('sine', f, t, dur, 0.2, undefined, this.master);
  }

  private pop(t: number, force = 1): void {
    const v = (0.08 + Math.random() * 0.14) * force;
    this.hiss(t, 0.05 + Math.random() * 0.04, v * 1.6, 600);
    this.tone('triangle', 130 + Math.random() * 70, t, 0.06, v, 60);
  }

  private tone(type: OscillatorType, f: number, t: number, dur: number, vol: number, to?: number, out: AudioNode = this.effects): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur);
  }

  /** A note through a low-pass filter that closes (or opens) as it fades */
  private pluck(type: OscillatorType, f: number, t: number, dur: number, vol: number, from: number, to: number, out: AudioNode, attack = 0.006): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    const l = c.createBiquadFilter();
    o.type = type;
    o.frequency.value = f;
    l.type = 'lowpass';
    l.Q.value = 2;
    l.frequency.setValueAtTime(from, t);
    l.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(l).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur);
  }

  private hiss(t: number, dur: number, vol: number, freq: number, to = 0, out: AudioNode = this.effects): void {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = freq < 1000 ? 'lowpass' : 'highpass';
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 1.2);
    s.stop(t + dur);
  }
}
