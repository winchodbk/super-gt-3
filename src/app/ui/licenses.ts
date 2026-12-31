import { Component, computed, inject } from '@angular/core';
import { carById, CARS } from '../game/cars';
import { money } from '../game/economy';
import { LESSONS, LICENSES } from '../game/licenses';
import { formatTime, GameService } from '../game.service';
import { METAL, Trophy } from './trophy-icon';

@Component({
  selector: 'app-licenses',
  imports: [Trophy],
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>LICENSES</h2></header>
    <nav>
      @for (l of licenses; track l.name; let row = $index) {
        <b [style.color]="l.color">{{ l.name }}</b>
        @for (t of l.lessons; track t.id) {
          <button [class.on]="row * 4 + $index === game.lessonIndex()" [class.locked]="game.licenseLocked(row)" [style.--c]="l.color" (click)="game.nextLesson(row * 4 + $index - game.lessonIndex())" [attr.aria-label]="t.name">
            <app-trophy [place]="game.medals()[row * 4 + $index]" [locked]="game.licenseLocked(row)" />
          </button>
        }
      }
    </nav>
    <section class="panel">
      <h3>{{ game.lesson().name }}</h3>
      @if (game.lessonLocked()) {
        <p>LOCKED<br />Get at least a bronze in every test of the license before</p>
      } @else {
        <p>{{ game.lesson().brief }}</p>
        <p class="goals">
          @for (g of game.goals(); track $index) {<span [style.color]="metal[$index]">{{ g.toFixed(1) }}</span>}
          @if (game.lessonBest()) {<span>YOU {{ best() }}</span>}
        </p>
        @if (!game.licensePassed(license())) {<p class="prize">PRIZE FOR LICENSE {{ licenses[license()].name }}: {{ prize() }}</p>}
        <button class="main" (click)="game.confirmLesson()">DRIVE THE {{ car() }}</button>
      }
    </section>
  `,
  styles: `
    nav { position: absolute; top: calc(44 * var(--u)); left: 50%; transform: translateX(-50%); display: grid; grid-template-columns: auto repeat(4, auto); align-items: center; gap: calc(2 * var(--u)) calc(6 * var(--u)); }
    nav b { font-weight: normal; font-size: calc(16 * var(--u)); }
    nav button { padding: 0 calc(6 * var(--u)); background: var(--c); }
    nav button.on { background: var(--c); border-color: #fff5e0; }
    nav button.locked { background: #43367a; }
    app-trophy { display: block; zoom: 0.8; }
    section { position: absolute; bottom: calc(16 * var(--u)); left: 50%; transform: translateX(-50%); width: calc(252 * var(--u)); text-align: center; padding: calc(6 * var(--u)); }
    h3 { color: #ffd23f; }
    p { margin: calc(5 * var(--u)) 0; line-height: 1.3; }
    .prize { color: #6ff3ee; }
    .goals { display: flex; flex-wrap: wrap; justify-content: center; gap: calc(6 * var(--u)) calc(12 * var(--u)); }
    @media (orientation: landscape) {
      nav { left: calc(12 * var(--u)); top: 50%; transform: translateY(-46%); gap: calc(8 * var(--u)) calc(5 * var(--u)); }
      nav button { padding: calc(4 * var(--u)) calc(3 * var(--u)); }
      section { left: auto; right: calc(8 * var(--u)); top: 50%; bottom: auto; transform: translateY(-46%); width: calc(174 * var(--u)); }
      p { margin: calc(10 * var(--u)) 0; line-height: 1.5; }
      .main { width: 100%; line-height: 1.4; }
    }
  `,
})
export class Licenses {
  protected readonly game = inject(GameService);
  protected readonly licenses = LICENSES;
  protected readonly metal = METAL;
  protected readonly license = computed(() => Math.floor(this.game.lessonIndex() / LICENSES[0].lessons.length));
  protected readonly prize = computed(() => CARS.find((c) => c.license === this.license())?.name);
  /** Whole hundredths, cut like every other clock in the game */
  protected readonly best = computed(() => (Math.floor(this.game.lessonBest() * 100) / 100).toFixed(2));
  protected car = () => carById(this.game.lesson().car).name;
}

@Component({
  selector: 'app-verdict',
  imports: [Trophy],
  template: `
    <section class="panel">
      <h2>{{ game.lesson().name }}</h2>
      <app-trophy [place]="v.medal" />
      <h3>{{ v.medal ? ['GOLD', 'SILVER', 'BRONZE'][v.medal - 1] : v.time ? 'NOT FAST ENOUGH' : 'FAILED' }}</h3>
      @if (v.time) {<p>{{ time }} @if (v.best) {<em>NEW BEST</em>}</p>}
      @if (game.earned()) {<p><em>+{{ prize }}</em></p>}
      <p>
        @for (g of game.goals(); track $index) {<span [style.color]="metal[$index]">{{ g.toFixed(1) }} </span>}
      </p>
      <footer>
        <button [class.on]="!game.row()" (click)="game.startRace()">RETRY</button>
        <button [class.on]="game.row()" (click)="game.nextTest()">{{ last ? 'DONE' : 'NEXT TEST' }}</button>
      </footer>
    </section>
  `,
  styles: `
    :host { position: absolute; inset: 0; display: grid; place-items: center; background: #1a142680; text-align: center; }
    section { min-width: calc(200 * var(--u)); }
    h2, em { color: #ffd23f; font-style: normal; }
    app-trophy { display: grid; place-items: center; margin: calc(8 * var(--u)) 0; }
    p { margin: calc(8 * var(--u)) 0; }
    footer { display: flex; justify-content: center; gap: calc(12 * var(--u)); }
  `,
})
export class Verdict {
  protected readonly game = inject(GameService);
  protected readonly v = this.game.verdict();
  protected readonly prize = money(this.game.earned());
  protected readonly time = formatTime(this.v.time);
  protected readonly metal = METAL;
  protected readonly last = this.game.lessonIndex() === LESSONS.length - 1;
}
