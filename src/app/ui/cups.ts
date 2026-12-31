import { Component, computed, inject } from '@angular/core';
import { CUPS } from '../game/career';
import { TRACKS } from '../game/tracks';
import { GameService } from '../game.service';
import { Trophy } from './trophy-icon';

@Component({
  selector: 'app-cups',
  imports: [Trophy],
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>CHOOSE A CUP</h2></header>
    <nav>
      @for (c of cups; track c.name) {
        <button [class.on]="$index === game.cupIndex()" [class.locked]="$index > game.tier()" [style.--c]="c.color" (click)="game.nextCup($index - game.cupIndex())" [attr.aria-label]="c.name">
          <app-trophy [place]="game.trophies()[$index]" [locked]="$index > game.tier()" />
        </button>
      }
    </nav>
    <section class="panel">
      <h3>{{ game.cup().name }}</h3>
      @if (game.cupLocked()) {
        <p>LOCKED<br /><br />Reach the podium in the<br />{{ previous() }} to open it</p>
      } @else {
        <ol>
          @for (r of races(); track $index) {<li>{{ $index + 1 }} {{ r }}</li>}
        </ol>
        <button class="main" (click)="game.confirmCup()">CHOOSE CAR</button>
      }
    </section>
  `,
  styles: `
    nav { position: absolute; top: calc(30 * var(--u)); left: 50%; transform: translateX(-50%); display: flex; gap: calc(6 * var(--u)); }
    nav button { padding: calc(4 * var(--u)); background: var(--c); }
    nav .locked { background: #43367a; }
    section { position: absolute; bottom: calc(8 * var(--u)); left: 50%; transform: translateX(-50%); width: calc(250 * var(--u)); text-align: center; }
    h3 { color: #ffd23f; }
    ol { list-style: none; margin: calc(7 * var(--u)) 0; padding: 0; line-height: 1.5; }
    p { line-height: 1.4; }
    @media (orientation: portrait) {
      nav { top: calc(44 * var(--u)); display: grid; grid-template-columns: repeat(3, auto); gap: calc(8 * var(--u)); }
      section { bottom: calc(16 * var(--u)); }
    }
  `,
})
export class Cups {
  protected readonly game = inject(GameService);
  protected readonly cups = CUPS;
  protected readonly races = computed(() => this.game.cup().races.map(([id]) => TRACKS.find((t) => t.id === id)!.name));
  protected readonly previous = computed(() => CUPS[Math.max(0, this.game.cupIndex() - 1)].name);
}
