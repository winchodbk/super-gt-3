import { Component, computed, inject } from '@angular/core';
import { CUPS } from '../game/career';
import { GameService } from '../game.service';

@Component({
  selector: 'app-garage',
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>CHOOSE YOUR CAR</h2></header>
    <section class="panel">
      <nav>
        <button (click)="game.nextCar(-1)" aria-label="Previous car">&lt;</button>
        <h3>{{ game.carLocked() ? '???' : game.car().name }}</h3>
        <button (click)="game.nextCar(1)" aria-label="Next car">&gt;</button>
      </nav>
      @if (game.carLocked()) {
        <p class="lock">LOCKED<br /><br />Reach the podium in the {{ needed() }}</p>
      } @else {
        <p>{{ game.car().tag }}</p>
        @for (s of stats(); track s.label) {
          <div class="stat"><span>{{ s.label }}</span><em>{{ s.value }}</em></div>
        }
        <div class="stat">
          <span>GRIP</span>
          <i>@for (n of [1, 2, 3, 4, 5]; track n) {<b [class.on]="n <= game.car().stats.grip"></b>}</i>
        </div>
        <div class="paints">
          @for (p of game.car().paints; track $index) {
            <button [style.background]="p[0]" [class.on]="$index === game.paint()" (click)="game.paint.set($index)" [attr.aria-label]="'Paint ' + ($index + 1)"></button>
          }
        </div>
        <button class="main" (click)="game.confirmCar()">{{ game.mode() === 'career' ? 'START CUP' : 'CHOOSE TRACK' }}</button>
      }
    </section>
  `,
  styles: `
    section { position: absolute; right: calc(10 * var(--u)); top: 50%; transform: translateY(-50%); width: calc(168 * var(--u)); min-height: calc(180 * var(--u)); }
    nav { display: flex; align-items: center; justify-content: space-between; }
    h3 { color: #ffd23f; text-align: center; }
    p { height: calc(24 * var(--u)); margin: calc(8 * var(--u)) 0; text-align: center; line-height: 1.5; }
    .lock { margin-top: calc(40 * var(--u)); }
    .stat { display: flex; justify-content: space-between; margin: calc(6 * var(--u)) 0; }
    em { font-style: normal; color: #ffd23f; }
    i { display: flex; gap: calc(2 * var(--u)); }
    b { width: calc(11 * var(--u)); height: calc(7 * var(--u)); background: #43367a; }
    b.on { background: #ffd23f; }
    .paints { display: flex; justify-content: center; gap: calc(8 * var(--u)); margin: calc(12 * var(--u)) 0; }
    .paints button { width: calc(20 * var(--u)); height: calc(14 * var(--u)); padding: 0; }
    .paints .on { border-color: #fff; }
    .main { width: 100%; }
    @media (orientation: landscape) and (max-height: 460px) {
      section { padding-block: calc(5 * var(--u)); min-height: 0; }
      p { margin: calc(3 * var(--u)) 0; }
      .stat { margin: calc(3 * var(--u)) 0; }
      .paints { margin: calc(6 * var(--u)) 0; }
    }
    @media (orientation: portrait) {
      section { right: 50%; top: auto; bottom: calc(16 * var(--u)); transform: translateX(50%); }
    }
  `,
})
export class Garage {
  protected readonly game = inject(GameService);
  protected readonly needed = computed(() => CUPS[Math.max(0, this.game.car().tier - 1)].name);
  protected readonly stats = computed(() => {
    const { top, sprint, power } = this.game.car().stats;
    return [
      { label: 'TOP', value: `${top} KM/H` },
      { label: '0-100', value: `${sprint.toFixed(1)} S` },
      { label: 'POWER', value: `${power} HP` },
      { label: this.game.car().layout, value: `${this.game.car().mass.kg} KG` },
    ];
  });
}
