import { computed, Injectable, signal } from '@angular/core';
import { Sound } from './game/audio';
import { Award, AWARD_GROUPS, AWARDS, PLATINUM, won } from './game/awards';
import { CUPS, POINTS, tierOf, trackTier } from './game/career';
import { CarDef, carById, CARS, versionOf, VERSIONS } from './game/cars';
import { cupBonus, cupRacePrize, lessonPrize, licenseDone, money, owns, priceOf, Progress, singleRacePrize, tierCars, trialPrize } from './game/economy';
import { LESSONS, LICENSES, medalFor, targets } from './game/licenses';
import { hex } from './game/pixels';
import { Input } from './game/input';
import { Ghost, KMH, passed, Race, Racer, REF_SPEED } from './game/race';
import { COMPOUNDS, Setup, STOCK } from './game/vehicle';
import { QUALITY, Renderer } from './game/renderer';
import { makeProps, PropSprite } from './game/scenery';
import { buildTrack, reversed, Track, TRACKS } from './game/tracks';
import { renderCar } from './game/voxel';

export type Screen = 'title' | 'cups' | 'licenses' | 'verdict' | 'garage' | 'tracks' | 'setup' | 'race' | 'replay' | 'results' | 'trophy' | 'unlock' | 'awards';
export type Mode = 'career' | 'race' | 'trial' | 'license';

export interface ResultRow {
  name: string;
  car: string;
  time: string;
  /** Points won in this race and total so far (cups only) */
  points: number;
  total: number;
  player: boolean;
}

interface Save extends Progress {
  laps: Record<string, Ghost>;
  /** Setup of each car */
  setups?: Record<string, Setup>;
  compound?: number;
  /** Secret code entered: everything is open */
  all?: boolean;
  /** Racing line hidden */
  noGuide?: boolean;
  /** 0 = low, 1 = medium, 2 = high */
  quality?: number;
}

/** Something new to show off, and the screen that comes after it */
interface Prize {
  title: string;
  note: string;
  cars: CarDef[];
  next: Screen;
}

export const MODES: { id: Mode; label: string }[] = [
  { id: 'career', label: 'GRAND PRIX' },
  { id: 'race', label: 'SINGLE RACE' },
  { id: 'trial', label: 'TIME TRIAL' },
  { id: 'license', label: 'LICENSES' },
];
export const LEVELS = [
  { label: 'EASY', pace: 0.7 },
  { label: 'NORMAL', pace: 0.82 },
  { label: 'HARD', pace: 0.94 },
];
const LAPS = [1, 2, 3, 5, 10];
const RIVALS = [1, 3, 5, 7, 11];

const PACES = ['X1', 'X0.5', 'X0.25', 'X2'];
const TYRE_NOTES = ['Fast now, finished in a few laps', 'A bit of everything', 'Slower, and still there at the end'];

const STEP = 1 / 60;
const STORE = 'super-gt-3-v6';
/** Previous versions, newest first: their cups still count, their lap times were set with other physics */
const OLD_STORES = ['super-gt-3-v5', 'super-gt-3-v4', 'super-gt-3-v3', 'super-gt-3-v2'];
const SECRET = ['Up', 'Down', 'Up', 'Down', 'Left', 'Right', 'Left', 'Right'].map((k) => 'Arrow' + k).concat('Space', 'Shift');
const mod = (v: number, n: number) => ((v % n) + n) % n;

export function formatTime(t: number): string {
  const c = Math.floor(t * 100);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(c / 6000)}'${two(Math.floor(c / 100) % 60)}"${two(c % 100)}`;
}

/**
 * Bridge between the game (plain TypeScript, in ./game) and Angular.
 * The loop runs on its own and only publishes signals: Angular repaints what changed and nothing else.
 */
@Injectable({ providedIn: 'root' })
export class GameService {
  readonly screen = signal<Screen>('title');
  readonly mode = signal<Mode>('career');
  readonly paused = signal(false);
  readonly muted = signal(false);
  /** Highlighted row in the menus that have rows */
  readonly row = signal(0);

  readonly carIndex = signal(0);
  /** Position in the row of paints. The SPORT and RACING versions come after the last one */
  readonly paint = signal(0);
  readonly trackIndex = signal(0);
  readonly laps = signal(3);
  readonly rivals = signal(7);
  readonly level = signal(1);
  readonly car = computed(() => CARS[this.carIndex()]);
  /** 0 = SPORT, 1 = RACING, negative = the car as it left the factory */
  readonly version = computed(() => this.paint() - this.car().paints.length);
  /** The car you will really drive, version included, and its paint */
  readonly ride = computed(() => {
    const v = VERSIONS[this.version()];
    return v ? { car: versionOf(this.car(), v.id), paint: 0 } : { car: this.car(), paint: this.paint() };
  });
  /** 0 = dry, 1 = it may rain, 2 = it will */
  readonly weather = signal(0);
  readonly reverse = signal(false);
  readonly track = computed(() => {
    const def = TRACKS[this.trackIndex()];
    return this.reverse() && (this.mode() === 'race' || this.mode() === 'trial') ? reversed(def) : def;
  });
  /** When it starts to rain in the next race, as a fraction of it */
  /** Replay: who is on screen and how fast it runs */
  readonly star = signal('YOU');
  readonly reel = signal('X1');
  private reelTime = 0;
  private rainNow = 0;
  readonly rainAt = signal<number | undefined>(undefined);

  // Progress
  readonly save = signal<Save>({ laps: {}, cups: CUPS.map(() => 0), credits: 0, garage: [] });
  readonly trophies = computed(() => this.save().cups);
  /** Cups won in a row from the first one. Also the highest car and track tier available */
  readonly tier = computed(() => (this.save().all ? CUPS.length : tierOf(this.save().cups)));
  readonly carLocked = computed(() => {
    const { license, tier } = this.car();
    return license === undefined ? tier > this.tier() : !this.save().all && !this.licensePassed(license);
  });
  /** Its tier is open, but it is still at the dealer's */
  readonly forSale = computed(() => !this.save().all && !this.carLocked() && !owns(this.save(), this.car()));
  readonly price = computed(() => priceOf(this.car()));
  readonly affordable = computed(() => this.save().credits >= this.price());
  readonly cash = computed(() => money(this.save().credits));
  /** Credits won in the last race, cup or test */
  readonly earned = signal(0);
  readonly awardIndex = signal(0);
  /** Short notice over any screen: a new trophy, or a medal that pays */
  readonly toast = signal<{ title: string; text: string; metal: number } | undefined>(undefined);
  private toasts: { title: string; text: string; metal: number }[] = [];
  /** Races won with this car */
  readonly wins = computed(() => this.save().wins?.[this.car().id] ?? 0);
  readonly versionLocked = computed(() => !this.save().all && this.wins() < (VERSIONS[this.version()]?.wins ?? 0));
  readonly trackLocked = computed(() => trackTier(this.track().id) > this.tier());
  readonly record = computed(() => {
    const g = this.save().laps[this.track().id];
    return g ? formatTime(g.time) : '--';
  });

  // Cup in progress
  readonly cupIndex = signal(0);
  readonly cup = computed(() => CUPS[this.cupIndex()]);
  readonly cupLocked = computed(() => this.cupIndex() > this.tier());
  readonly round = signal(0);
  readonly prize = signal<Prize | undefined>(undefined);
  /** Which of the new cars is on stage */
  readonly unlocked = signal('');
  private points: Record<string, number> = {};

  // Garage work
  readonly setup = computed<Setup>(() => this.save().setups?.[this.car().id] ?? STOCK);
  readonly compound = computed(() => this.save().compound ?? 0);
  readonly trackMedal = computed(() => this.save().medals?.[this.track().id]?.medal ?? 0);
  /** Sectors of this lap: seconds won or lost against your best */
  readonly sectors = signal<{ time: string; gap: number }[]>([]);
  /** Life left in your tyres, 0..20. -1 = they do not wear out */
  readonly rubber = signal(-1);

  // Licence tests
  readonly lessonIndex = signal(0);
  readonly lesson = computed(() => LESSONS[this.lessonIndex()]);
  readonly medals = computed(() => LESSONS.map((l) => this.save().medals?.[l.id]?.medal ?? 0));
  readonly lessonBest = computed(() => this.save().medals?.[this.lesson().id]?.time ?? 0);
  /** Times for gold, silver and bronze */
  readonly goals = signal<number[]>([]);
  readonly verdict = signal({ medal: 0, time: 0, best: false });

  // HUD
  /** Who is right in front of you, and how far */
  readonly ahead = signal<{ name: string; temper: string; gap: string } | undefined>(undefined);
  readonly tow = signal(false);
  /** Seconds to the leader at the last sector line. Negative = you lead by that much */
  readonly leader = signal<number | undefined>(undefined);
  readonly speed = signal(0);
  readonly position = signal(1);
  readonly field = signal(8);
  readonly lap = signal(1);
  readonly lapCount = signal(3);
  readonly clock = signal('');
  readonly turbo = signal(0);
  readonly gear = signal('N');
  /** Rev counter, 0..20 */
  readonly rpm = signal(0);
  /** Shown on the title screen */
  readonly notice = signal('');
  readonly message = signal('');
  /** A corner that needs all the brakes is coming */
  readonly brakeNow = signal(false);
  readonly results = signal<ResultRow[]>([]);
  readonly finalPosition = signal(1);
  readonly newRecord = signal(false);
  /** CSS pixels per game pixel */
  readonly unit = signal(4);

  readonly input = new Input();
  private readonly sound = new Sound();
  private renderer!: Renderer;
  private race!: Race;
  private world!: { track: Track; props: Record<string, PropSprite> };
  private canvases: HTMLCanvasElement[] = [];
  private last = 0;
  private acc = 0;
  private spin = 0.6;
  private messageLeft = 0;
  private resultsIn = 0;
  private code = 0;

  start(world: HTMLCanvasElement, overlay: HTMLCanvasElement): () => void {
    this.renderer = new Renderer(world, overlay);
    this.canvases = [world, overlay];
    this.load();
    this.renderer.setQuality(this.quality());
    const stop = new AbortController();
    const on = (type: string, fn: (e: never) => void) => addEventListener(type, fn as (e: Event) => void, { signal: stop.signal });
    this.resize();
    this.openDemo();
    on('resize', () => this.resize());
    on('keydown', (e: KeyboardEvent) => this.onKey(e));
    on('keyup', (e: KeyboardEvent) => this.input.key(e, false));
    on('pointerdown', () => this.sound.unlock());
    on('blur', () => {
      this.input.reset();
      if (this.screen() === 'race' && !this.paused()) this.togglePause();
    });
    let raf = 0;
    const loop = (now: number) => {
      this.frame(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stop.abort();
      cancelAnimationFrame(raf);
      this.sound.music(false);
      this.sound.silence();
    };
  }

  // ---- Navigation ----

  go(screen: Screen): void {
    this.sound.unlock();
    this.sound.fx('ok');
    this.paused.set(false);
    this.sound.silence();
    this.sound.music(screen !== 'title', 112);
    this.row.set(screen === 'title' ? MODES.findIndex((m) => m.id === this.mode()) : 0);
    this.screen.set(screen);
    if (screen === 'title' || screen === 'tracks' || screen === 'cups' || screen === 'licenses' || screen === 'setup') this.openDemo();
  }

  chooseMode(mode: Mode): void {
    this.mode.set(mode);
    this.go(mode === 'career' ? 'cups' : mode === 'license' ? 'licenses' : 'garage');
  }

  nextCar(d: number): void {
    this.sound.fx('move');
    this.carIndex.update((i) => mod(i + d, CARS.length));
    this.paint.set(0);
  }

  nextPaint(d = 1): void {
    this.sound.fx('move');
    this.paint.update((i) => mod(i + d, this.car().paints.length + VERSIONS.length));
  }

  nextTrack(d: number): void {
    this.sound.fx('move');
    this.trackIndex.update((i) => mod(i + d, TRACKS.length));
    this.laps.set(this.track().laps);
    this.openDemo();
  }

  nextCup(d: number): void {
    this.sound.fx('move');
    this.cupIndex.update((i) => mod(i + d, CUPS.length));
    this.openDemo();
  }

  nextLesson(d: number): void {
    this.sound.fx('move');
    this.lessonIndex.update((i) => mod(i + d, LESSONS.length));
    this.openDemo();
  }

  /** Every licence needs at least a bronze in all the tests of the one before */
  licenseLocked(license: number): boolean {
    const size = LICENSES[0].lessons.length;
    return !this.save().all && this.medals().slice(0, license * size).some((m) => !m);
  }

  licensePassed(license: number): boolean {
    return licenseDone(this.save(), license);
  }

  readonly lessonLocked = computed(() => this.licenseLocked(Math.floor(this.lessonIndex() / LICENSES[0].lessons.length)));

  confirmLesson(): void {
    if (this.lessonLocked()) this.sound.fx('hit');
    else this.startRace();
  }

  /** On to the next test, if it is open */
  nextTest(): void {
    if (this.lessonIndex() < LESSONS.length - 1) this.lessonIndex.update((i) => i + 1);
    this.go('licenses');
  }

  /** Changes one of the options of a single race */
  readonly trackRows = computed(() => [
    ...(this.mode() === 'race'
      ? [
          { id: 'laps' as const, label: 'LAPS', value: String(this.laps()) },
          { id: 'rivals' as const, label: 'RIVALS', value: String(this.rivals()) },
          { id: 'level' as const, label: 'LEVEL', value: LEVELS[this.level()].label },
          { id: 'weather' as const, label: 'WEATHER', value: this.track().theme.rain ? 'RAIN' : this.track().desert ? 'DRY' : ['DRY', 'MIXED', 'SHOWERS'][this.weather()] },
        ]
      : []),
    { id: 'reverse' as const, label: 'WAY', value: this.reverse() ? 'REVERSE' : 'NORMAL' },
  ]);

  tune(option: 'laps' | 'rivals' | 'level' | 'weather' | 'reverse', d: number): void {
    this.sound.fx('move');
    const cycle = (list: number[], v: number) => list[mod(list.indexOf(v) + d, list.length)];
    if (option === 'laps') this.laps.update((v) => cycle(LAPS, v));
    else if (option === 'weather') this.weather.update((v) => mod(v + d, 3));
    else if (option === 'reverse') {
      this.reverse.update((v) => !v);
      this.openDemo();
    } else if (option === 'rivals') this.rivals.update((v) => cycle(RIVALS, v));
    else this.level.update((v) => mod(v + d, LEVELS.length));
  }

  /** Changes one of the settings of the car, before a race */
  adjust(row: number, d: number): void {
    this.sound.fx('move');
    const id = this.setupRows()[row]?.id;
    if (!id) return;
    if (id === 'tyres') this.store({ ...this.save(), compound: mod(this.compound() + d, COMPOUNDS.length) });
    else {
      const v = Math.max(-2, Math.min(2, this.setup()[id] + d));
      this.store({ ...this.save(), setups: { ...this.save().setups, [this.car().id]: { ...this.setup(), [id]: v } } });
    }
  }

  readonly setupRows = computed(() => {
    const { gears, wing, brakes } = this.setup();
    const scale = (v: number, low: string, high: string) => (v ? `${v < 0 ? low : high} ${Math.abs(v)}` : 'STOCK');
    return [
      ...(this.mode() === 'trial' ? [] : [{ id: 'tyres' as const, label: 'TYRES', value: COMPOUNDS[this.compound()].label, note: TYRE_NOTES[this.compound()] }]),
      { id: 'gears' as const, label: 'GEARS', value: scale(gears, 'SHORT', 'LONG'), note: gears < 0 ? 'Pulls harder, tops out sooner' : gears > 0 ? 'Slower to pull, faster on the straights' : 'Short to accelerate, long for top speed' },
      { id: 'wing' as const, label: 'WING', value: scale(wing, 'LESS', 'MORE'), note: wing < 0 ? 'Quicker on the straights, nervous in fast corners' : wing > 0 ? 'Holds the road in fast corners, drags on the straights' : 'Trades top speed for grip at speed' },
      { id: 'brakes' as const, label: 'BRAKES', value: scale(brakes, 'REAR', 'FRONT'), note: brakes < 0 ? 'The tail helps you turn in. It may help too much' : brakes > 0 ? 'Stable under braking, lazy to turn in' : 'Rear to turn in, front to stay straight' },
    ];
  });

  confirmCup(): void {
    if (this.cupLocked()) this.sound.fx('hit');
    else this.go('garage');
  }

  /** Takes the car on show home, if there is money for it */
  private buy(): void {
    if (!this.affordable()) return this.sound.fx('hit');
    const save = this.save();
    this.store({ ...save, credits: save.credits - this.price(), garage: [...save.garage, this.car().id], shopped: true });
    this.sound.fx('record');
  }

  pickAward(i: number): void {
    this.sound.fx('move');
    this.awardIndex.set(i);
  }

  /** One row up or down in the trophy cabinet, as close as possible to the same column */
  private awardRow(d: number): void {
    const rows = AWARD_GROUPS.map((g) => g.awards);
    const now = AWARDS[this.awardIndex()];
    const from = rows.findIndex((r) => r.includes(now));
    const to = rows[mod(from + d, rows.length)];
    this.pickAward(AWARDS.indexOf(to[Math.min(rows[from].indexOf(now), to.length - 1)]));
  }

  confirmCar(): void {
    if (this.forSale()) this.buy();
    else if (this.carLocked() || this.versionLocked()) this.sound.fx('hit');
    else if (this.mode() !== 'career') this.go('tracks');
    else {
      this.round.set(0);
      this.points = {};
      this.prepare();
    }
  }

  confirmTrack(): void {
    if (this.trackLocked()) this.sound.fx('hit');
    else this.prepare();
  }

  /** The pit lane: last chance to touch the car. START is the row in front of you */
  private prepare(): void {
    if (this.mode() === 'career') this.showTrack(this.cup().races[this.round()][0]);
    // One in three cup races gets wet. Clouds can be seen coming from the pit lane
    const chance = this.mode() === 'career' ? 0.33 : this.mode() === 'race' ? [0, 0.6, 1][this.weather()] : 0;
    const { theme, desert } = this.track();
    this.rainAt.set(!theme.rain && !desert && Math.random() < chance ? 0.2 + Math.random() * 0.4 : undefined);
    this.go('setup');
    this.row.set(this.setupRows().length);
  }

  back(): void {
    const s = this.screen();
    if (s === 'garage') this.go(this.mode() === 'career' ? 'cups' : 'title');
    else if (s === 'tracks') this.go('garage');
    else if (s === 'setup') this.go(this.mode() === 'career' ? 'cups' : 'tracks');
    else this.go('title');
    if (s === 'awards') this.row.set(MODES.length);
  }

  /** Shows the race again through the cameras of the track. Left and right choose who to follow */
  replay(): void {
    this.reelTime = 0;
    this.reel.set('X1');
    this.race.star = this.race.player;
    this.star.set('YOU');
    this.rainNow = this.race.wet;
    this.go('replay');
    this.sound.music(false);
  }

  watch(d: number): void {
    const list = this.race.standings();
    this.race.star = list[mod(list.indexOf(this.race.star!) + d, list.length)];
    this.star.set(this.race.star.name);
  }

  pace(d: number): void {
    this.reel.update((r) => PACES[mod(PACES.indexOf(r) + d, PACES.length)]);
  }

  endReplay(): void {
    const { race } = this;
    race.film.show(Infinity);
    race.star = undefined;
    race.wet = this.rainNow;
    this.go('results');
    this.row.set(2);
  }

  private play(dt: number): void {
    const { race } = this;
    const rate = +this.reel().slice(1);
    this.reelTime += dt * rate;
    if (this.reelTime >= race.film.length) return this.endReplay();
    race.film.show(this.reelTime);
    // The rain is played back too
    race.wet = this.rainNow * Math.min(1, Math.max(0, (this.reelTime - race.rainStart) / 25));
    this.renderer.race(race, dt * rate, false);
    this.renderer.minimap(race.track, this.renderer.w - 10, 20, 58, race.racers);
    this.engineSound(race.star!, race.star!.brake ? 0 : 1);
  }

  /** What comes after the results table */
  next(): void {
    if (this.mode() !== 'career') this.startRace();
    else if (this.round() < this.cup().races.length - 1) {
      this.round.update((r) => r + 1);
      this.prepare();
    } else this.finishCup();
  }

  leaveTrophy(): void {
    if (this.prize()) this.award();
    else this.go('cups');
  }

  private award(): void {
    this.message.set('');
    this.spin = 0.6;
    this.go('unlock');
    this.sound.fx('win');
  }

  leaveUnlock(): void {
    const next = this.prize()?.next ?? 'title';
    this.go(next);
    this.prize.set(undefined);
    if (next !== 'cups') this.row.set(next === 'results' ? 2 : 1);
  }

  togglePause(): void {
    if (this.screen() !== 'race') return;
    this.paused.update((p) => !p);
    this.row.set(0);
    this.input.reset();
    this.sound.silence();
  }

  readonly pauseMenu = computed(() => [
    { id: 'resume' as const, label: 'RESUME' },
    ...(this.mode() === 'career' ? [] : [{ id: 'restart' as const, label: 'RESTART' }]),
    { id: 'line' as const, label: `RACING LINE: ${this.guide() ? 'ON' : 'OFF'}` },
    { id: 'graphics' as const, label: `GRAPHICS: ${this.graphics()}` },
    { id: 'sound' as const, label: `SOUND: ${this.muted() ? 'OFF' : 'ON'}` },
    { id: 'quit' as const, label: this.mode() === 'career' ? 'QUIT CUP' : 'QUIT' },
  ]);

  choosePause(id: 'resume' | 'restart' | 'line' | 'graphics' | 'sound' | 'quit', d = 1): void {
    if (id === 'resume') this.togglePause();
    else if (id === 'restart') this.startRace();
    else if (id === 'line') this.toggleGuide();
    else if (id === 'graphics') this.nextQuality(d);
    else if (id === 'sound') this.toggleMute();
    else this.quit();
  }

  quit(): void {
    this.go(this.mode() === 'career' ? 'cups' : this.mode() === 'license' ? 'licenses' : 'tracks');
  }

  readonly guide = computed(() => !this.save().noGuide);

  readonly quality = computed(() => this.save().quality ?? 1);
  readonly graphics = computed(() => QUALITY[this.quality()].label);

  nextQuality(d = 1): void {
    this.sound.fx('move');
    this.store({ ...this.save(), quality: mod(this.quality() + d, QUALITY.length) });
    this.renderer.setQuality(this.quality());
    this.resize();
    // The race is frozen behind the pause menu: show it with the new look
    if (this.paused()) this.draw(0);
  }

  toggleGuide(): void {
    const noGuide = this.guide();
    this.store({ ...this.save(), noGuide });
    this.renderer.guide = !noGuide;
    this.say(noGuide ? 'LINE OFF' : 'LINE ON', 1);
  }

  toggleMute(): void {
    this.muted.update((m) => !m);
    this.sound.setMuted(this.muted());
  }

  private onKey(e: KeyboardEvent): void {
    this.sound.unlock();
    // A focused button already handles Enter by itself: do not press it twice
    const onButton = e.target instanceof HTMLButtonElement;
    const ok = !onButton && (e.code === 'Enter' || e.code === 'Space');
    const side = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
    const vert = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0;
    if (e.code === 'KeyM' && !e.repeat) this.toggleMute();
    const s = this.screen();
    if (s === 'title' && !e.repeat && this.secret(e)) return;
    if (s === 'race') {
      if (this.paused()) {
        if (side || vert) e.preventDefault();
        if (e.repeat && !vert) return;
        const menu = this.pauseMenu();
        if (vert) {
          // A button clicked before would keep the focus, and Enter would go to it
          if (onButton) (e.target as HTMLElement).blur();
          this.sound.fx('move');
          this.row.update((r) => mod(r + vert, menu.length));
        } else if (e.code === 'KeyL') this.toggleGuide();
        else if (e.code === 'Escape' || e.code === 'KeyP') this.togglePause();
        else if (ok || (side && ['line', 'graphics', 'sound'].includes(menu[this.row()].id))) {
          e.preventDefault();
          this.choosePause(menu[this.row()].id, side || 1);
        }
        return;
      }
      if (this.input.key(e, true)) e.preventDefault();
      if (e.code === 'KeyL' && !e.repeat) this.toggleGuide();
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) this.togglePause();
      return;
    }
    if (side || vert) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (s === 'replay') this.endReplay();
      else if (s === 'unlock') this.leaveUnlock();
      else if (s === 'results' || s === 'verdict' || s === 'trophy') this.quit();
      else if (s !== 'title') this.back();
      return;
    }
    const move = (rows: number) => {
      this.sound.fx('move');
      this.row.update((r) => mod(r + vert, rows));
    };
    switch (s) {
      case 'title':
        // After the modes come the trophies and the graphics setting
        if (vert) move(MODES.length + 2);
        else if (this.row() === MODES.length) {
          if (ok) this.go('awards');
        } else if (this.row() > MODES.length) {
          if (side || ok) this.nextQuality(side || 1);
        } else if (ok) this.chooseMode(MODES[this.row()].id);
        break;
      case 'cups':
        if (side) this.nextCup(side);
        else if (ok) this.confirmCup();
        break;
      case 'awards':
        if (side) this.pickAward(mod(this.awardIndex() + side, AWARDS.length));
        else if (vert) this.awardRow(vert);
        break;
      case 'licenses':
        if (side || vert) this.nextLesson(side || vert * LICENSES[0].lessons.length);
        else if (ok) this.confirmLesson();
        break;
      case 'verdict':
        if (side) this.row.update((r) => 1 - r);
        else if (ok && this.row()) this.nextTest();
        else if (ok) this.startRace();
        break;
      case 'garage':
        if (side) this.nextCar(side);
        else if (vert) this.nextPaint(vert);
        else if (ok) this.confirmCar();
        break;
      case 'tracks':
        if (vert) move(this.trackRows().length + 1);
        else if (side && !this.row()) this.nextTrack(side);
        else if (side) this.tune(this.trackRows()[this.row() - 1].id, side);
        else if (ok) this.confirmTrack();
        break;
      case 'setup':
        if (vert) move(this.setupRows().length + 1);
        else if (side) this.adjust(this.row(), side);
        else if (ok) this.startRace();
        break;
      case 'replay':
        if (side) this.watch(side);
        else if (vert) this.pace(-vert);
        else if (ok) this.endReplay();
        break;
      case 'results':
        if (side) this.row.update((r) => mod(r + side, 3));
        else if (ok) [() => this.quit(), () => this.replay(), () => this.next()][this.row()]();
        break;
      case 'trophy':
        if (ok) this.leaveTrophy();
        break;
      case 'unlock':
        if (ok) this.leaveUnlock();
    }
  }

  /** Follows the secret code on the title screen. True when the key belongs to it and to nothing else. */
  private secret(e: KeyboardEvent): boolean {
    const key = e.code.replace(/^(Shift)(Left|Right)$/, '$1');
    if (key !== SECRET[this.code]) {
      this.code = key === SECRET[0] ? 1 : 0;
      return false;
    }
    this.code++;
    if (key.startsWith('Arrow')) return false;
    // The space bar would also press the highlighted button
    e.preventDefault();
    if (this.code === SECRET.length) {
      this.code = 0;
      this.store({ ...this.save(), all: true });
      this.notice.set('EVERYTHING UNLOCKED!');
      this.sound.fx('secret');
    }
    return true;
  }

  // ---- Race ----

  private loadWorld(): void {
    const def = this.track();
    if (this.world?.track.def === def) return;
    this.world = { track: buildTrack(def), props: makeProps(def) };
    this.renderer.setWorld(this.world.track, this.world.props);
  }

  /** Self-driving race that runs behind the menus */
  private openDemo(): void {
    if (this.screen() === 'cups') this.showTrack(this.cup().races[0][0]);
    if (this.screen() === 'licenses') this.showTrack(this.lesson().track);
    this.loadWorld();
    if (this.screen() === 'licenses') this.goals.set(targets(this.world.track, this.world.props, this.car(), this.lesson()));
    if (this.mode() === 'trial' && (this.screen() === 'tracks' || this.screen() === 'setup')) this.goals.set(targets(this.world.track, this.world.props, this.ride().car));
    const options = { mode: 'demo' as const, laps: 99, rivals: 7, pace: 1, tier: this.tier() };
    this.race = new Race(this.world.track, this.world.props, this.ride().car, this.ride().paint, options);
  }

  private showTrack(id: string): void {
    this.trackIndex.set(TRACKS.findIndex((t) => t.id === id));
  }

  startRace(): void {
    const mode = this.mode();
    const cup = this.cup();
    const [cupTrack, cupLaps] = cup.races[this.round()];
    const lesson = mode === 'license' ? this.lesson() : undefined;
    if (mode === 'career') this.showTrack(cupTrack);
    this.loadWorld();
    this.input.reset();
    const base = { tier: this.tier(), pace: LEVELS[this.level()].pace, setup: this.setup(), compound: this.compound(), rain: lesson || mode === 'trial' ? undefined : this.rainAt() };
    this.race = new Race(this.world.track, this.world.props, lesson ? carById(lesson.car) : this.ride().car, lesson ? 0 : this.ride().paint, {
      career: { ...base, mode: 'race' as const, laps: cupLaps, rivals: cup.rivals.length, pace: cup.pace, roster: cup.rivals },
      race: { ...base, mode: 'race' as const, laps: this.laps(), rivals: this.rivals() },
      trial: { ...base, mode: 'trial' as const, laps: Infinity, rivals: 0, ghost: this.save().laps[this.track().id] },
      license: { ...base, mode: 'license' as const, laps: 1, rivals: 0, lesson },
    }[mode]);
    this.renderer.prepare(this.race.racers.map((r) => r.car));
    this.sound.prepare(this.race.racers.map((r) => r.car));
    this.paused.set(false);
    this.newRecord.set(false);
    this.sectors.set([]);
    this.leader.set(undefined);
    this.brakeNow.set(false);
    this.lapCount.set(this.race.options.laps);
    this.field.set(this.race.racers.length);
    this.say(lesson ? 'READY' : '3', 1);
    this.resultsIn = 0;
    this.screen.set('race');
    this.sound.silence();
    this.sound.music(true, this.track().tempo, this.trackIndex());
    this.sound.fx('count');
  }

  private frame(now: number): void {
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0);
    this.last = now;
    this.sound.tick();
    if (this.paused()) return;
    const s = this.screen();
    if (s === 'garage' || s === 'trophy' || s === 'unlock') {
      this.showroom(dt, s);
      return;
    }
    if (s === 'replay') return this.play(dt);
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.race.step(STEP, this.input.read());
      this.handleEvents();
    }
    this.draw(dt);
    if (s === 'race') this.publishHud(dt);
  }

  private draw(dt: number): void {
    const [s, r] = [this.screen(), this.renderer];
    r.race(this.race, dt, s === 'race');
    if (s === 'race') r.minimap(this.race.track, r.w - 10, 36, 58, this.race.racers, this.race.ghostPose());
    else if (s === 'tracks') {
      const size = Math.min(140, r.w * 0.4, r.h * 0.6);
      const wide = r.w > r.h;
      const x = wide ? r.w * 0.25 : r.w * 0.5;
      r.minimap(this.race.track, Math.round(x + size / 2), Math.round(r.h * (wide ? 0.52 : 0.3) - size / 2), size, this.race.racers);
    }
  }

  private showroom(dt: number, screen: Screen): void {
    const r = this.renderer;
    this.spin += dt * (screen === 'unlock' ? 1.6 : 0.7);
    let { car, paint } = this.ride();
    if (screen === 'unlock') {
      // Parade of the new cars, one per turn
      const news = this.prize()?.cars ?? [];
      car = news[Math.floor(this.spin / (Math.PI * 2)) % news.length] ?? car;
      paint = 0;
      const base = car.version ? carById(car.base!) : car;
      this.unlocked.set(this.save().all || owns(this.save(), base) ? car.name : `${car.name} ${money(priceOf(car))}`);
    }
    const locked = screen === 'garage' && (this.carLocked() || this.versionLocked());
    // Same rule as the style sheets
    const wide = r.w > r.h;
    const middle = !wide || screen === 'unlock';
    const sprite = renderCar(car, paint, { yaw: this.spin, scale: Math.min(2, r.h / 130) });
    r.showroom(sprite, Math.round(r.w * (middle ? 0.5 : 0.27)), Math.round(r.h * (wide ? 0.68 : 0.42)), hex(locked ? '#5a46a0' : car.paints[paint][0]), locked);
  }

  private handleEvents(): void {
    const race = this.race;
    for (const e of race.events) {
      if (e !== 'brake' || this.guide()) this.sound.fx(e);
      if (e === 'count') this.say(String(Math.ceil(race.countdown)), 1);
      if (e === 'rain') this.say('RAIN!', 1.8);
      if (e === 'go') this.say('GO!', 0.9);
      if (e === 'off') this.say(String(race.offLeft), 1);
      if (e === 'back') this.say('BACK ON TRACK', 1.4);
      if (e === 'split') this.sectorDone();
      if (e === 'lap') this.lapDone();
      // The clock stops at the exact time that counts, not at the last frame before it
      if (e === 'finish') this.clock.set(formatTime(race.player.finish));
      if (e === 'fail') {
        this.say(Math.abs(race.player.x) > 1.15 ? 'OFF THE ROAD' : this.lesson().box ? 'MISSED THE BOX' : 'FAILED', 1.6);
        this.resultsIn = 1.5;
        this.sound.silence();
      } else if (e === 'finish' && race.options.lesson) {
        const medal = medalFor(race.player.finish, this.goals());
        this.say(['TOO SLOW', 'GOLD!', 'SILVER!', 'BRONZE!'][medal], 1.8);
        this.resultsIn = 1.8;
        this.sound.silence();
      } else if (e === 'finish') {
        this.checkRecord();
        this.finalPosition.set(race.standings().indexOf(race.player) + 1);
        if (this.finalPosition() === 1) this.raceWon();
        this.pay(this.mode() === 'career'
          ? cupRacePrize(this.cupIndex(), this.finalPosition())
          : singleRacePrize(this.track().id, this.laps(), this.rivals(), this.level(), this.finalPosition()));
        this.say('FINISH!', 2.4);
        this.resultsIn = 2.6;
        this.sound.silence();
      }
    }
    race.events = [];
  }

  /** Compares the sector just finished with the same one in your best lap */
  private sectorDone(last = false): void {
    const race = this.race;
    const { splits, track } = race;
    const n = last ? 3 : splits.length;
    const best = this.save().laps[race.track.def.id];
    const mine = last ? this.lastSector : splits[n - 1] - (splits[n - 2] ?? 0);
    const his = best ? (n === 3 ? best.time : passed(best, (n / 3) * track.length)) - (n > 1 ? passed(best, ((n - 1) / 3) * track.length) : 0) : mine;
    if (n === 1) this.sectors.set([]);
    if (n === 2) this.beforeLast = splits[1];
    this.sectors.update((s) => [...s.slice(0, n - 1), { time: mine.toFixed(2), gap: mine - his }]);
  }
  private beforeLast = 0;
  private get lastSector(): number {
    return this.race.lastLap - this.beforeLast;
  }

  private lapDone(): void {
    const race = this.race;
    this.sectorDone(true);
    const before = this.save().laps[race.track.def.id];
    const record = this.checkRecord();
    const time = formatTime(race.lastLap);
    if (this.mode() === 'trial') {
      const gap = before ? race.lastLap - before.time : 0;
      const { id } = race.track.def;
      const medal = medalFor(race.lastLap, this.goals());
      const old = this.save().medals?.[id]?.medal ?? 0;
      const better = medal && (!old || medal < old);
      if (better) {
        this.store({ ...this.save(), medals: { ...this.save().medals, [id]: { medal, time: race.lastLap } } });
        this.pay(trialPrize(id, medal, old));
        this.announce({ title: `${['GOLD', 'SILVER', 'BRONZE'][medal - 1]} MEDAL`, text: `+${money(this.earned())}`, metal: medal });
        this.sound.fx('record');
      }
      this.say(better ? `${time} ${['GOLD', 'SILVER', 'BRONZE'][medal - 1]}!` : before ? `${time} ${gap < 0 ? '-' : '+'}${Math.abs(gap).toFixed(2)}` : time, 2.6);
      // From now on, race against the best lap
      race.options.ghost = this.save().laps[race.track.def.id];
    } else if (race.lapOf(race.player) === race.options.laps) this.say('FINAL LAP!', 1.8);
    else this.say(record && before ? 'NEW RECORD!' : time, 1.8);
  }

  private publishHud(dt: number): void {
    const race = this.race;
    const p = race.player;
    this.speed.set(Math.round(p.speed * KMH));
    this.lap.set(race.lapOf(p));
    this.position.set(race.standings().indexOf(p) + 1);
    if (race.phase !== 'finished') this.clock.set(formatTime(this.mode() === 'trial' ? race.time - race.lapStart : race.time));
    this.turbo.set(Math.round(p.turbo * 20));
    this.gear.set(race.phase === 'grid' ? 'N' : p.speed < -50 ? 'R' : String(p.gear));
    this.rpm.set(Math.round(Math.min(1, p.rpm) * 20));
    const front = race.standings()[this.position() - 2];
    const gap = front && !race.options.lesson && !front.finish ? (front.dist - p.dist) / Math.max(p.speed, 2000) : 99;
    const now = gap < 9 ? { name: front.name, temper: front.driver.temper.label, gap: gap.toFixed(1) } : undefined;
    if (now?.name !== this.ahead()?.name || now?.gap !== this.ahead()?.gap) this.ahead.set(now);
    this.leader.set(race.gap);
    this.brakeNow.set(!!race.hardCorner && this.guide());
    this.rubber.set(p.wears ? Math.round(Math.max(0, 1 - p.wear) * 20) : -1);
    this.tow.set(p.slipstream > (this.tow() ? 0.12 : 0.25));
    if (race.wrongWay > 0.6) this.say('WRONG WAY', 0.3);
    if (this.messageLeft > 0 && (this.messageLeft -= dt) <= 0) this.message.set('');
    if (race.phase === 'finished') {
      if ((this.resultsIn -= dt) <= 0) this.showResults();
    } else {
      this.engineSound(p, this.input.read().gas);
    }
  }

  /** What there is to hear next to a car */
  private engineSound(p: Racer, gas: number): void {
    const { race } = this;
    this.sound.drive({
      car: p.car, rpm: p.rpm, speed: Math.min(1, p.speed / 14600), gas, shifting: p.shifting, spool: p.spool,
      // Front tyres moan, rear tyres scream, wheelspin does both
      front: p.air > 20 ? 0 : p.slip.front, rear: p.air > 20 ? 0 : Math.max(p.slip.rear, p.drifting ? 1.5 : 0), power: p.slip.power, brake: p.brake,
      boost: p.boosting, offroad: p.offroad, kerb: Math.abs(Math.abs(p.x) - 1.06) < 0.16 && Math.abs(race.segAt(p.dist).bend) > 1 / 12000,
      tunnel: race.segAt(p.dist).tunnel, town: !!this.track().theme.street || !!this.track().theme.paved, rain: this.track().theme.rain ? 1 : race.wet,
      slabs: race.onSlabs(p.dist), crowd: race.crowdAt(p.dist),
      rivals: race.racers
        .filter((r) => r !== p && Math.abs(r.dist - p.dist) < 5000)
        .map((r) => ({
          id: r.name, car: r.car, rpm: r.rpm, gas: !r.brake && !r.shifting, gap: r.dist - p.dist, side: r.x - p.x,
          closing: ((p.speed - r.speed) * Math.sign(r.dist - p.dist)) / REF_SPEED,
        }))
        .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap)),
    });
  }

  private pay(credits: number): void {
    this.earned.set(credits);
    if (credits) this.store({ ...this.save(), credits: this.save().credits + credits });
  }

  /** Notices wait for their turn */
  private announce(toast: { title: string; text: string; metal: number }): void {
    this.toasts.push(toast);
    if (!this.toast()) this.nextToast();
  }

  private nextToast(): void {
    // New cars have the stage to themselves
    if (this.screen() === 'unlock' && this.toasts.length) {
      this.toast.set(this.toasts[0]);
      setTimeout(() => this.nextToast(), 300);
      return;
    }
    this.toast.set(this.toasts.shift());
    if (this.toast()) setTimeout(() => this.nextToast(), 2800);
  }

  /** Winning often enough with a car opens its better versions */
  private raceWon(): void {
    const car = this.car();
    const wins = this.wins() + 1;
    this.store({ ...this.save(), wins: { ...this.save().wins, [car.id]: wins } });
    const v = VERSIONS.find((o) => o.wins === wins);
    if (v && !this.save().all) {
      this.prize.set({ title: `${v.id} UNLOCKED!`, note: `${wins} wins! It is next to the paints`, cars: [versionOf(car, v.id)], next: 'results' });
    }
  }

  private showVerdict(): void {
    const { failed } = this.race;
    // Not race.time: that clock keeps running while the car parks
    const time = this.race.player.finish;
    const license = Math.floor(this.lessonIndex() / LICENSES[0].lessons.length);
    const passed = this.licensePassed(license);
    const { id } = this.lesson();
    const medal = failed ? 0 : medalFor(time, this.goals());
    const old = this.save().medals?.[id];
    const best = !failed && (!old || time < old.time);
    if (best) this.store({ ...this.save(), medals: { ...this.save().medals, [id]: { medal: medal && old?.medal ? Math.min(medal, old.medal) : medal || (old?.medal ?? 0), time } } });
    this.pay(lessonPrize(license, medal, old?.medal ?? 0));
    this.verdict.set({ medal, time: failed ? 0 : time, best: best && !!old });
    this.message.set('');
    this.sound.music(true, 112);
    this.sound.fx(medal ? 'win' : 'lose');
    this.row.set(medal ? 1 : 0);
    this.screen.set('verdict');
    if (!passed && this.licensePassed(license) && !this.save().all) {
      const cars = CARS.filter((c) => c.license === license);
      this.prize.set({ title: 'NEW CAR UNLOCKED!', note: `License ${LICENSES[license].name} passed. It is in the garage`, cars, next: 'verdict' });
      this.award();
    }
  }

  private showResults(): void {
    if (this.race.options.lesson) return this.showVerdict();
    const race = this.race;
    race.film.over = true;
    const career = this.mode() === 'career';
    this.results.set(
      race.standings().map((r, i) => {
        const points = career ? (POINTS[i] ?? 0) : 0;
        this.points[r.name] = (this.points[r.name] ?? 0) + points;
        return {
          name: r.name,
          car: r.car.name,
          // Whoever has not arrived yet gets an estimate at their average pace
          time: formatTime(r.finish || (race.time * race.total) / r.dist),
          points,
          total: this.points[r.name],
          player: r.player,
        };
      }),
    );
    this.message.set('');
    this.sound.music(true, 112);
    this.sound.fx(this.finalPosition() <= 3 ? 'win' : 'lose');
    this.row.set(2);
    this.screen.set('results');
    if (this.prize()) this.award();
  }

  private finishCup(): void {
    const table = [...this.results()].sort((a, b) => b.total - a.total || +b.player - +a.player);
    const place = table.findIndex((r) => r.player) + 1;
    const i = this.cupIndex();
    const before = this.tier();
    const best = this.save().cups[i];
    if (!best || place < best) this.store({ ...this.save(), cups: this.save().cups.map((c, k) => (k === i ? place : c)) });
    this.results.set(table);
    this.finalPosition.set(place);
    this.pay(cupBonus(i, place));
    const cars = tierCars(this.tier());
    this.prize.set(this.tier() > before && cars.length ? { title: 'NEW CARS UNLOCKED!', note: `The ${cars[0].name} is yours. The others are for sale in the garage`, cars, next: 'cups' } : undefined);
    this.go('trophy');
    this.sound.fx(place <= 3 ? 'win' : 'lose');
  }

  private say(text: string, secs: number): void {
    this.message.set(text);
    this.messageLeft = secs;
  }

  private checkRecord(): boolean {
    const id = this.track().id;
    const { lastLap: time, lastTape: tape, player } = this.race;
    const best = this.save().laps[id];
    if (!time || (best && time >= best.time)) return false;
    this.store({ ...this.save(), laps: { ...this.save().laps, [id]: { car: player.car.id, paint: player.paint, time, tape, size: this.track().size } } });
    this.newRecord.set(true);
    return true;
  }

  private store(save: Save): void {
    const fresh = AWARDS.filter((a: Award) => won(a, save) && !won(a, this.save()));
    this.save.set(save);
    for (const a of fresh) this.announce({ title: a === PLATINUM ? 'PLATINUM TROPHY!' : 'TROPHY!', text: a.name, metal: a.metal });
    if (fresh.includes(PLATINUM)) this.sound.fx('secret');
    try {
      localStorage.setItem(STORE, JSON.stringify(save));
    } catch {
      // No storage (private browsing): progress lasts as long as the session
    }
  }

  private load(): void {
    try {
      const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Save> | null;
      const old = OLD_STORES.map(read).find((v) => v);
      const s = read(STORE) ?? { ...old, laps: undefined };
      // Laps on a layout that has changed since then mean nothing. The first saves did not say which one it was
      const laps = Object.fromEntries(Object.entries(s.laps ?? {}).filter(([id, lap]) => {
        const t = TRACKS.find((d) => d.id === id.replace(/-r$/, ''));
        return t && (lap.size ? lap.size === t.size : !t.course);
      }));
      this.renderer.guide = !s.noGuide;
      // Saves from before there was money: you keep the cars you have won with
      const garage = s.garage ?? CARS.filter((c) => c.license === undefined && s.wins?.[c.id]).map((c) => c.id);
      this.save.set({ credits: s.credits ?? 0, garage, shopped: s.shopped, all: s.all, noGuide: s.noGuide, medals: s.medals, wins: s.wins, setups: s.setups, compound: s.compound, quality: QUALITY[s.quality ?? 1] ? s.quality : 1, laps, cups: CUPS.map((_, i) => s.cups?.[i] ?? 0) });
    } catch {
      // Unreadable save: start from scratch
    }
  }

  /** Always whole pixels, and a full screen with no black bars. The interface keeps its size whatever the quality */
  private resize(): void {
    const dpr = devicePixelRatio || 1;
    const W = Math.round(innerWidth * dpr);
    const H = Math.round(innerHeight * dpr);
    const ratio = Math.min(H / 216, W / 300);
    const lines = QUALITY[this.quality()].lines / 216;
    // Every menu fits in 264 game pixels: never fewer than that, or they stick out on a phone held upright
    const k = Math.max(1, Math.min(Math.round(H / 216), Math.floor(W / 264)));
    // The finer picture rounds down: when in doubt, sharper
    const fine = Math.max(1, lines > 1 ? Math.floor(ratio / lines) : lines < 1 ? Math.max(k + 1, Math.round(ratio / lines)) : k);
    const sizes = [fine, k].map((p, i) => {
      const [c, w, h] = [this.canvases[i], Math.ceil(W / p), Math.ceil(H / p)];
      c.width = w;
      c.height = h;
      c.style.width = `${(w * p) / dpr}px`;
      c.style.height = `${(h * p) / dpr}px`;
      return [w, h];
    });
    this.unit.set(k / dpr);
    this.renderer.resize(sizes[1][0], sizes[1][1], sizes[0][0], sizes[0][1]);
  }
}
