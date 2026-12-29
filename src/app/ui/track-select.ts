import { Component, computed, inject } from '@angular/core';
import { CUPS, trackTier } from '../game/career';
import { formatTime, GameService } from '../game.service';
import { METAL, Trophy } from './trophy-icon';

@Component({
  selector: 'app-track-select',
  imports: [Trophy],
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>CHOOSE A TRACK</h2></header>
    <section class="panel">
      <nav [class.on]="!game.row()">
        <button (click)="game.nextTrack(-1)" aria-label="Previous track">&lt;</button>
        <h3>{{ game.track().name }}</h3>
        <button (click)="game.nextTrack(1)" aria-label="Next track">&gt;</button>
      </nav>
      @if (game.trackLocked()) {
        <p>LOCKED<br /><br />Reach the podium in the {{ needed() }}</p>
      } @else {
        <p>{{ game.track().tag }}</p>
          @for (o of game.trackRows(); track o.id) {
            <div [class.on]="game.row() === $index + 1">
              <span>{{ o.label }}</span>
              <button (click)="game.tune(o.id, -1)" [attr.aria-label]="'Less ' + o.label">&lt;</button>
              <span class="value">{{ o.value }}</span>
              <button (click)="game.tune(o.id, 1)" [attr.aria-label]="'More ' + o.label">&gt;</button>
            </div>
          }
        @if (game.mode() === 'trial') {
          <p class="medal"><app-trophy [place]="game.trackMedal()" /><span>@for (g of game.goals(); track $index) {<b [style.color]="metal[$index]">{{ lap(g) }}</b>}</span></p>
        }
        <p class="best">BEST LAP {{ game.record() }}</p>
        <button class="main" (click)="game.confirmTrack()">RACE!</button>
      }
    </section>
  `,
  styles: `
    section { position: absolute; right: calc(10 * var(--u)); top: 50%; transform: translateY(-50%); width: calc(180 * var(--u)); min-height: calc(176 * var(--u)); }
    nav, div { display: flex; align-items: center; justify-content: space-between; }
    div { padding: calc(1 * var(--u)) calc(2 * var(--u)); }
    div button { padding: calc(2 * var(--u)) calc(4 * var(--u)); }
    div span:first-child { width: calc(64 * var(--u)); }
    .value { width: calc(62 * var(--u)); text-align: center; }
    .on { background: #43367a; }
    h3 { color: #ffd23f; text-align: center; line-height: 1.3; }
    p { text-align: center; margin: calc(5 * var(--u)) 0; line-height: 1.4; }
    .main { width: 100%; }
    .medal { display: flex; align-items: center; justify-content: center; gap: calc(10 * var(--u)); }
    .medal b { display: block; font-weight: normal; }
    @media (orientation: landscape) and (max-height: 460px) {
      section { padding: calc(4 * var(--u)) calc(8 * var(--u)); min-height: 0; }
      nav button { padding: calc(3 * var(--u)) calc(6 * var(--u)); }
      p { margin: calc(2 * var(--u)) 0; line-height: 1.2; }
      div button { padding: calc(1 * var(--u)) calc(4 * var(--u)); }
    }
    @media (orientation: portrait) {
      section { right: 50%; top: auto; bottom: calc(16 * var(--u)); transform: translateX(50%); }
    }
  `,
})
export class TrackSelect {
  protected readonly game = inject(GameService);
  protected readonly metal = METAL;
  protected readonly lap = formatTime;
  protected readonly needed = computed(() => CUPS[Math.max(0, trackTier(this.game.track().id) - 1)].name);
}
