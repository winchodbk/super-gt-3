import { Component, computed, inject } from '@angular/core';
import { CUPS } from '../game/career';
import { VERSIONS } from '../game/cars';
import { money } from '../game/economy';
import { LICENSES } from '../game/licenses';
import { GameService } from '../game.service';

@Component({
  selector: 'app-garage',
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>CHOOSE YOUR CAR</h2></header>
    <aside>{{ game.cash() }}</aside>
    <section class="panel">
      <nav>
        <button (click)="game.nextCar(-1)" aria-label="Previous car">&lt;</button>
        <h3>{{ game.carLocked() ? '???' : game.car().name }}</h3>
        <button (click)="game.nextCar(1)" aria-label="Next car">&gt;</button>
      </nav>
      @if (game.carLocked()) {
        <p class="lock">LOCKED<br /><br />{{ needed() }}</p>
      } @else {
        <p>{{ about() }}</p>
        @for (s of stats(); track s.label) {
          <div class="stat"><span>{{ s.label }}</span><em>{{ s.value }}</em></div>
        }
        <div class="stat">
          <span>GRIP</span>
          <i>@for (n of grip(); track n) {<b [class.on]="n <= game.ride().car.stats.grip" [class.half]="n - 0.5 === game.ride().car.stats.grip"></b>}</i>
        </div>
        @if (game.forSale()) {<div class="stat"><span>PRICE</span><em [class.dear]="!game.affordable()">{{ price() }}</em></div>}
        @else {<div class="stat"><span>WINS</span><em>{{ wins() }}</em></div>}
        <div class="paints">
          @for (p of game.car().paints; track $index) {
            <button [style.background]="p[0]" [class.on]="$index === game.paint()" (click)="game.paint.set($index)" [attr.aria-label]="'Paint ' + ($index + 1)"></button>
          }
          @for (v of versions; track v.id) {
            <button class="version" [class.on]="$index === game.version()" [class.open]="v.open()" (click)="game.paint.set(game.car().paints.length + $index)" [attr.aria-label]="v.id + ' version'">{{ v.id[0] }}</button>
          }
        </div>
        <button class="main" [class.shut]="game.forSale() ? !game.affordable() : game.versionLocked()" (click)="game.confirmCar()">{{ game.forSale() ? (game.affordable() ? 'BUY' : 'NOT ENOUGH CREDITS') : game.versionLocked() ? 'LOCKED' : game.mode() === 'career' ? 'START CUP' : 'CHOOSE TRACK' }}</button>
      }
    </section>
  `,
  styles: `
    aside { position: absolute; left: calc(10 * var(--u)); bottom: calc(10 * var(--u)); color: #7ce87c; }
    .dear { color: #ff8a7a; }
    section { position: absolute; right: calc(10 * var(--u)); top: 50%; transform: translateY(-50%); width: calc(186 * var(--u)); min-height: calc(180 * var(--u)); }
    nav { display: flex; align-items: center; justify-content: space-between; }
    h3 { color: #ffd23f; text-align: center; }
    p { height: calc(24 * var(--u)); margin: calc(8 * var(--u)) 0; text-align: center; line-height: 1.5; }
    .lock { margin-top: calc(40 * var(--u)); }
    .stat { display: flex; justify-content: space-between; margin: calc(6 * var(--u)) 0; }
    em { font-style: normal; color: #ffd23f; }
    i { display: flex; gap: calc(2 * var(--u)); }
    b { width: calc(11 * var(--u)); height: calc(7 * var(--u)); background: #43367a; }
    b.on { background: #ffd23f; }
    b.half { background: linear-gradient(90deg, #ffd23f 50%, #43367a 50%); }
    .paints { display: flex; justify-content: center; gap: calc(6 * var(--u)); margin: calc(12 * var(--u)) 0; }
    .paints button { width: calc(20 * var(--u)); height: calc(14 * var(--u)); padding: 0; }
    .paints .version { background: #43367a; color: #8b87a8; }
    .paints .version.open { background: #ff8a3d; color: inherit; }
    .main.shut { background: #43367a; }
    .paints .on { border-color: #fff; }
    .main { width: 100%; }
    /* The screen may be as low as 180 game pixels */
    @media (orientation: landscape) {
      section { padding-block: calc(4 * var(--u)); min-height: 0; }
      p { margin: calc(2 * var(--u)) 0; }
      .lock { height: auto; margin: calc(24 * var(--u)) 0; }
      .stat { margin: calc(2 * var(--u)) 0; }
      .paints { margin: calc(4 * var(--u)) 0; }
    }
    @media (orientation: portrait) {
      aside { left: 0; right: 0; top: calc(38 * var(--u)); bottom: auto; text-align: center; }
      section { right: 50%; top: auto; bottom: calc(16 * var(--u)); transform: translateX(50%); }
    }
  `,
})
export class Garage {
  protected readonly game = inject(GameService);
  protected readonly versions = VERSIONS.map((v) => ({ ...v, open: computed(() => !!this.game.save().all || this.game.wins() >= v.wins) }));
  protected readonly needed = computed(() => {
    const { license, tier } = this.game.car();
    return license === undefined ? `Reach the podium in the ${CUPS[Math.max(0, tier - 1)].name}` : `Pass every test of license ${LICENSES[license].name}`;
  });
  protected readonly about = computed(() => {
    const v = VERSIONS[this.game.version()];
    if (!v) return this.game.car().tag;
    return this.game.versionLocked() ? `${v.id}: win ${v.wins} races with this car` : v.id === 'SPORT' ? 'SPORT version: more power, body kit' : 'RACING version: the ultimate one';
  });
  protected readonly price = computed(() => money(this.game.price()));
  /** Wins so far, and how many the next version takes */
  protected readonly wins = computed(() => {
    const n = this.game.wins();
    const next = VERSIONS.find((v) => n < v.wins);
    return next ? `${n}/${next.wins}` : String(n);
  });
  protected readonly grip = computed(() => (this.game.ride().car.stats.grip > 5 ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]));
  protected readonly stats = computed(() => {
    const { car } = this.game.ride();
    const { top, sprint, power } = car.stats;
    return [
      { label: 'TOP', value: `${top} KM/H` },
      { label: '0-100', value: `${sprint.toFixed(1)} S` },
      { label: 'POWER', value: `${power} HP` },
      { label: car.layout, value: `${car.mass.kg} KG` },
    ];
  });
}
