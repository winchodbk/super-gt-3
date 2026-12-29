import { Component, computed, inject } from '@angular/core';
import { GameService } from '../game.service';

@Component({
  selector: 'app-pit-lane',
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>PIT LANE</h2></header>
    <section class="panel">
      <h3>{{ game.track().name }}</h3>
      <p>{{ about() }}<br /><em>{{ sky() }}</em></p>
      @for (r of game.setupRows(); track r.id) {
        <div [class.on]="game.row() === $index" (pointerenter)="game.row.set($index)">
          <span>{{ r.label }}</span>
          <button (click)="game.adjust($index, -1)" [attr.aria-label]="'Less ' + r.label">&lt;</button>
          <span class="value">{{ r.value }}</span>
          <button (click)="game.adjust($index, 1)" [attr.aria-label]="'More ' + r.label">&gt;</button>
        </div>
      }
      <p class="note">{{ note() }}</p>
      <button class="main" [class.on]="game.row() >= game.setupRows().length" (click)="game.startRace()">START</button>
    </section>
  `,
  styles: `
    section { position: absolute; right: calc(10 * var(--u)); top: 50%; transform: translateY(-46%); width: calc(190 * var(--u)); padding: calc(6 * var(--u)); }
    h3 { color: #ffd23f; text-align: center; }
    div { display: flex; align-items: center; justify-content: space-between; padding: calc(2 * var(--u)); }
    div button { padding: calc(3 * var(--u)) calc(4 * var(--u)); }
    div span:first-child { width: calc(58 * var(--u)); }
    .value { width: calc(62 * var(--u)); text-align: center; color: #ffd23f; }
    div.on { background: #43367a; }
    em { font-style: normal; color: #6ff3ee; }
    @media (orientation: landscape) and (max-height: 460px) {
      section { padding: calc(3 * var(--u)) calc(6 * var(--u)); }
      div { padding: calc(1 * var(--u)) !important; }
      .main { padding: calc(3 * var(--u)); }
    }
    p { text-align: center; margin: calc(3 * var(--u)) 0; line-height: 1.3; }
    .note { height: calc(21 * var(--u)); color: #b9a8e8; }
    .main { width: 100%; background: #5a46a0; }
    .main.on { background: #e2473f; }
    @media (orientation: portrait) {
      section { right: 50%; top: auto; bottom: calc(16 * var(--u)); transform: translateX(50%); }
    }
  `,
})
export class PitLane {
  protected readonly game = inject(GameService);
  protected readonly note = computed(() => this.game.setupRows()[this.game.row()]?.note ?? this.game.car().name);
  protected readonly sky = computed(() => (this.game.track().theme.rain ? 'WET ALL DAY' : this.game.rainAt() !== undefined ? 'RAIN ON THE WAY' : 'DRY'));
  protected readonly about = computed(() => {
    const g = this.game;
    if (g.mode() === 'trial') return 'TIME TRIAL';
    if (g.mode() === 'race') return `${g.laps()} LAPS`;
    const [, laps] = g.cup().races[g.round()];
    return `RACE ${g.round() + 1} OF ${g.cup().races.length} · ${laps} LAP${laps > 1 ? 'S' : ''}`;
  });
}
