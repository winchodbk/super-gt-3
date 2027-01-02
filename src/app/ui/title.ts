import { Component, computed, inject } from '@angular/core';
import { AWARDS, PLATINUM, totalWins, won } from '../game/awards';
import { CUPS } from '../game/career';
import { LESSONS } from '../game/licenses';
import { TRACKS } from '../game/tracks';
import { GameService, MODES } from '../game.service';
import { Trophy } from './trophy-icon';

interface Card {
  title: string;
  text: string;
  /** What the figure below counts. With a goal there is a bar too */
  label: string;
  value: number | string;
  goal?: number;
}

@Component({
  selector: 'app-title',
  imports: [Trophy],
  template: `
    <div class="side">
      <h1 [class.platinum]="platinum()"><span>SUPER</span><b>GT 3</b></h1>
      <nav>
        @for (m of modes; track m.id) {
          <button [class.on]="$index === game.row()" (pointerenter)="game.row.set($index)" (click)="game.chooseMode(m.id)">{{ m.label }}</button>
        }
        <button [class.on]="game.row() === modes.length" (pointerenter)="game.row.set(modes.length)" (click)="game.go('awards')">TROPHIES</button>
        <button [class.on]="game.row() === modes.length + 1" (pointerenter)="game.row.set(modes.length + 1)" (click)="game.nextQuality()">GRAPHICS: {{ game.graphics() }}</button>
      </nav>
    </div>
    <div class="purse">
      <span class="chip">{{ game.cash() }}</span>
      <span class="chip"><app-trophy [place]="platinum() ? 4 : 1" />{{ total() }}/{{ all }}</span>
    </div>
    <section class="panel">
      <h3>{{ card().title }}</h3>
      <p>{{ card().text }}</p>
      <div class="count"><span>{{ card().label }}</span><em>{{ card().value }}@if (card().goal) {/{{ card().goal }}}</em></div>
      @if (card().goal) {<i><u [style.width.%]="bar()"></u></i>}
    </section>
    @if (game.notice(); as n) {<p class="hint">{{ n }}</p>} @else if (!touch) {<p class="hint">ARROWS DRIVE<br />SPACE DRIFT<br />SHIFT TURBO</p>}
  `,
  styles: `
    :host { --side: calc(148 * var(--u)); position: absolute; inset: 0; }
    .side { isolation: isolate; position: absolute; inset: 0 auto 0 0; width: var(--side); padding: calc(8 * var(--u)) calc(8 * var(--u)) calc(6 * var(--u)); display: flex; flex-direction: column; justify-content: space-between; }
    /* The strip behind the menu leans like the logo, with a kerb along its edge */
    .side::before, .side::after { content: ''; position: absolute; z-index: -1; top: 0; bottom: 0; left: calc(-40 * var(--u)); transform: skewX(-5deg); }
    .side::before { right: calc(-15 * var(--u)); background: repeating-linear-gradient(#e2473f 0 calc(12 * var(--u)), #fff5e0 0 calc(24 * var(--u))); border-right: calc(2 * var(--u)) solid var(--ink); }
    .side::after { right: calc(-9 * var(--u)); background: #2b1f52f2; border-right: calc(2 * var(--u)) solid var(--ink); }
    h1 { margin: 0; font-weight: normal; transform: skewX(-10deg); }
    h1 span, h1 b { display: block; font-weight: normal; white-space: nowrap; }
    h1 span { font-size: calc(16 * var(--u)); padding-left: calc(6 * var(--u)); }
    h1 b { font-size: calc(40 * var(--u)); line-height: 1; word-spacing: calc(-27 * var(--u)); color: #ffd23f; text-shadow: calc(2 * var(--u)) calc(2 * var(--u)) #e2473f, calc(3 * var(--u)) calc(3 * var(--u)) var(--ink); }
    h1.platinum b { color: #c9f6ff; text-shadow: calc(2 * var(--u)) calc(2 * var(--u)) #4a90ea, calc(3 * var(--u)) calc(3 * var(--u)) var(--ink); }
    nav { display: grid; gap: calc(1 * var(--u)); }
    nav button { padding: calc(3 * var(--u)) calc(5 * var(--u)); text-align: left; white-space: nowrap; background: #43367a; }
    nav button.on { background: #e2473f; transform: translateX(calc(5 * var(--u))); }
    .purse { position: absolute; top: calc(8 * var(--u)); right: calc(8 * var(--u)); display: grid; justify-items: end; gap: calc(3 * var(--u)); }
    .chip { display: flex; align-items: center; gap: calc(4 * var(--u)); padding: calc(3 * var(--u)) calc(5 * var(--u)); background: #2b1f52; border: calc(2 * var(--u)) solid var(--ink); color: #ffd23f; }
    .chip app-trophy { zoom: 0.375; }
    section { position: absolute; right: calc(8 * var(--u)); bottom: calc(40 * var(--u)); width: min(calc(200 * var(--u)), calc(100% - var(--side) - 26 * var(--u))); }
    h3, em { color: #ffd23f; font-style: normal; }
    p { margin: calc(6 * var(--u)) 0; line-height: 1.4; }
    .count { display: flex; justify-content: space-between; gap: calc(4 * var(--u)); }
    .count span { color: #b9a8e8; }
    i { display: block; margin-top: calc(4 * var(--u)); height: calc(8 * var(--u)); border: calc(2 * var(--u)) solid var(--ink); background: #43367a; }
    u { display: block; height: 100%; background: #ffd23f; }
    .hint { position: absolute; right: calc(8 * var(--u)); bottom: calc(6 * var(--u)); margin: 0; text-align: right; }
    @media (pointer: coarse) { section { bottom: calc(8 * var(--u)); } }
    @media (orientation: portrait) {
      .side { inset: 0; width: auto; padding: calc(34 * var(--u)) calc(16 * var(--u)) calc(30 * var(--u)); text-align: center; }
      .side::before, .side::after { left: calc(-20 * var(--u)); right: calc(-20 * var(--u)); top: auto; transform: skewY(-4deg); border: 0; border-top: calc(2 * var(--u)) solid var(--ink); }
      .side::before { bottom: calc(-20 * var(--u)); height: calc(256 * var(--u)); background: repeating-linear-gradient(90deg, #e2473f 0 calc(12 * var(--u)), #fff5e0 0 calc(24 * var(--u))); }
      .side::after { bottom: calc(-20 * var(--u)); height: calc(250 * var(--u)); }
      h1 span { font-size: calc(24 * var(--u)); padding: 0; }
      h1 b { font-size: calc(56 * var(--u)); word-spacing: calc(-38 * var(--u)); }
      nav { gap: calc(3 * var(--u)); }
      nav button { padding: calc(8 * var(--u)); text-align: center; }
      nav button.on { transform: none; }
      .purse { left: calc(8 * var(--u)); display: flex; justify-content: space-between; }
      section { right: calc(16 * var(--u)); left: calc(16 * var(--u)); width: auto; bottom: calc(256 * var(--u)); }
      .hint { left: 0; right: 0; text-align: center; }
      .hint br { display: none; }
    }
    /* Not enough height for the card between the logo and the menu */
    @media (orientation: portrait) and (min-aspect-ratio: 11/20) { section { display: none; } }
  `,
})
export class Title {
  protected readonly game = inject(GameService);
  protected readonly modes = MODES;
  protected readonly all = AWARDS.length;
  protected readonly touch = matchMedia('(pointer: coarse)').matches;
  protected readonly total = computed(() => AWARDS.filter((a) => won(a, this.game.save())).length);
  protected readonly platinum = computed(() => won(PLATINUM, this.game.save()));
  protected readonly bar = computed(() => (100 * +this.card().value) / (this.card().goal ?? 1));

  /** What the highlighted row is about, and how far you have got with it */
  protected readonly card = computed((): Card => {
    const save = this.game.save();
    const cards: Record<string, Card> = {
      career: { title: 'GRAND PRIX', text: 'Cups of four races. The podium opens the next one', label: 'CUPS WON', value: save.cups.filter((c) => c === 1).length, goal: CUPS.length },
      race: { title: 'SINGLE RACE', text: 'Your track, your rivals, your weather', label: 'RACES WON', value: totalWins(save) },
      trial: { title: 'TIME TRIAL', text: 'You against the ghost of your best lap', label: 'GOLDS', value: TRACKS.filter((t) => save.medals?.[t.id]?.medal === 1).length, goal: TRACKS.length },
      license: { title: 'LICENSES', text: 'Short tests that win cars money cannot buy', label: 'PASSED', value: this.game.medals().filter((m) => m).length, goal: LESSONS.length },
      awards: { title: 'TROPHIES', text: this.platinum() ? 'The cabinet is full. Hats off!' : 'Win them all and the platinum is yours', label: 'WON', value: this.total(), goal: this.all },
      graphics: { title: 'GRAPHICS', text: 'LOW runs on anything. HIGH needs a good graphics card', label: 'NOW', value: this.game.graphics() },
    };
    return cards[[...MODES.map((m) => m.id as string), 'awards', 'graphics'][this.game.row()]];
  });
}
