import { Component, inject } from '@angular/core';
import { money } from '../game/economy';
import { GameService } from '../game.service';

const CHEERS = ['YOU WIN!', 'SO CLOSE!', 'ON THE PODIUM!'];

@Component({
  selector: 'app-results',
  template: `
    <section class="panel">
      <h2>{{ cheer }}</h2>
      <table>
        @for (r of game.results(); track r.name) {
          <tr [class.me]="r.player">
            <td>{{ $index + 1 }}</td><td>{{ r.name }}</td>
            @if (career) {<td>{{ r.time }}</td><td>+{{ r.points }}</td><td>{{ r.total }}</td>}
            @else {<td class="car">{{ r.car }}</td><td>{{ r.time }}</td>}
          </tr>
        }
      </table>
      <p>
        @if (career) {RACE {{ game.round() + 1 }} OF {{ game.cup().races.length }}}
        @else {BEST LAP {{ game.record() }} @if (game.newRecord()) {<b>NEW!</b>}}
        @if (game.earned()) {<b>+{{ prize }}</b>}
      </p>
      <footer>
        <button [class.on]="game.row() === 0" (click)="game.quit()">{{ career ? 'QUIT CUP' : 'BACK' }}</button>
        <button [class.on]="game.row() === 1" (click)="game.replay()">REPLAY</button>
        <button [class.on]="game.row() === 2" (click)="game.next()">{{ career ? 'NEXT' : 'RACE AGAIN' }}</button>
      </footer>
    </section>
  `,
  styles: `
    :host { position: absolute; inset: 0; display: grid; place-items: center; background: #1a142680; }
    h2 { text-align: center; color: #ffd23f; }
    p { text-align: center; margin: 0 0 calc(6 * var(--u)); }
    p b { font-weight: normal; color: #ffd23f; }
    @media (orientation: landscape) {
      section { padding: calc(4 * var(--u)) calc(8 * var(--u)); }
      table { margin: calc(2 * var(--u)) 0; }
      td { padding-block: calc(2 * var(--u)); }
      p { margin-bottom: calc(3 * var(--u)); }
      button { padding-block: calc(3 * var(--u)); }
    }
    footer { display: flex; justify-content: space-between; gap: calc(16 * var(--u)); }
    @media (orientation: portrait) {
      section { max-width: calc(100vw - 6 * var(--u)); }
      td { padding: calc(2 * var(--u)) calc(4 * var(--u)); }
      p { line-height: 1.5; }
      .car { white-space: normal; }
      footer { gap: calc(4 * var(--u)); }
    }
  `,
})
export class Results {
  protected readonly game = inject(GameService);
  protected readonly career = this.game.mode() === 'career';
  protected readonly prize = money(this.game.earned());
  protected readonly cheer = CHEERS[this.game.finalPosition() - 1] ?? 'KEEP TRYING';
}
