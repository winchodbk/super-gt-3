import { Component, inject } from '@angular/core';
import { money } from '../game/economy';
import { GameService } from '../game.service';
import { Trophy } from './trophy-icon';

const CHEERS = ['CUP WINNER!', 'SO CLOSE!', 'ON THE PODIUM!'];

@Component({
  selector: 'app-podium',
  imports: [Trophy],
  template: `
    <header><app-trophy [place]="place" /><h2>{{ cheer }}</h2></header>
    <section class="panel">
      <h3>{{ game.cup().name }}</h3>
      <table>
        @for (r of game.results(); track r.name) {
          <tr [class.me]="r.player"><td>{{ $index + 1 }}</td><td>{{ r.name }}</td><td>{{ r.total }}</td></tr>
        }
      </table>
      @if (place > 3) {<p>Top three needed for a trophy</p>} @else {<p class="bonus">BONUS +{{ bonus }}</p>}
      <button class="main" (click)="game.leaveTrophy()">CONTINUE</button>
    </section>
  `,
  styles: `
    section { position: absolute; right: calc(10 * var(--u)); top: 50%; transform: translateY(-50%); width: calc(168 * var(--u)); text-align: center; }
    h3 { color: #ffd23f; }
    table { width: 100%; }
    p { margin: 0 0 calc(6 * var(--u)); line-height: 1.4; }
    .bonus { color: #7ce87c; }
    .main { width: 100%; }
    @media (orientation: portrait) {
      section { right: 50%; top: auto; bottom: calc(16 * var(--u)); transform: translateX(50%); }
    }
  `,
})
export class Podium {
  protected readonly game = inject(GameService);
  protected readonly place = this.game.finalPosition();
  protected readonly bonus = money(this.game.earned());
  protected readonly cheer = CHEERS[this.place - 1] ?? 'NEXT TIME...';
}

@Component({
  selector: 'app-unlock',
  template: `
    <h2>{{ game.prize()?.title }}</h2>
    <h3>{{ game.unlocked() }}</h3>
    <p>{{ game.prize()?.note }}</p>
    <button class="main" (click)="game.leaveUnlock()">NICE!</button>
  `,
  styles: `
    :host { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding: calc(16 * var(--u)) 0 calc(10 * var(--u)); }
    h2 { font-size: calc(16 * var(--u)); text-align: center; color: #ffd23f; }
    h3 { margin-top: calc(8 * var(--u)); }
    p { margin: auto calc(12 * var(--u)) calc(8 * var(--u)); text-align: center; line-height: 1.4; }
  `,
})
export class Unlock {
  protected readonly game = inject(GameService);
}
