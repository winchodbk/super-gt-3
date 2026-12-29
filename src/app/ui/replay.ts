import { Component, inject } from '@angular/core';
import { GameService } from '../game.service';

@Component({
  selector: 'app-replay',
  template: `
    <header><button (click)="game.endReplay()" aria-label="Back">&lt;</button><h2>REPLAY</h2></header>
    <footer>
      <button (click)="game.watch(-1)" aria-label="Previous driver">&lt;</button>
      <span>{{ game.star() }}</span>
      <button (click)="game.watch(1)" aria-label="Next driver">&gt;</button>
      <button (click)="game.pace(1)">SPEED {{ game.reel() }}</button>
    </footer>
  `,
  styles: `
    h2 { color: #ff5f52; }
    footer { position: absolute; left: calc(10 * var(--u)); right: calc(10 * var(--u)); bottom: calc(8 * var(--u)); display: flex; align-items: center; gap: calc(6 * var(--u)); }
    footer span { min-width: calc(60 * var(--u)); text-align: center; color: #ffd23f; }
    footer button:last-child { margin-left: auto; }
  `,
})
export class ReplayView {
  protected readonly game = inject(GameService);
}
