import { Component, inject } from '@angular/core';
import { GameService, MODES } from '../game.service';

@Component({
  selector: 'app-title',
  template: `
    <h1><span>SUPER</span><b>GT 3</b></h1>
    <nav>
      @for (m of modes; track m.id) {
        <button [class.on]="$index === game.row()" (pointerenter)="game.row.set($index)" (click)="game.chooseMode(m.id)">{{ m.label }}</button>
      }
      <button [class.on]="game.row() === modes.length" (pointerenter)="game.row.set(modes.length)" (click)="game.go('awards')">TROPHIES</button>
      <button [class.on]="game.row() === modes.length + 1" (pointerenter)="game.row.set(modes.length + 1)" (click)="game.nextQuality()">GRAPHICS: {{ game.graphics() }}</button>
    </nav>
    <p>{{ game.notice() || 'ARROWS DRIVE · SPACE DRIFT · SHIFT TURBO' }}</p>
  `,
  styles: `
    :host { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding: calc(18 * var(--u)) 0 calc(8 * var(--u)); }
    h1 { margin: 0; text-align: center; font-weight: normal; transform: skewX(-10deg); }
    h1 span, h1 b { display: block; font-weight: normal; }
    h1 span { font-size: calc(24 * var(--u)); }
    h1 b { font-size: calc(48 * var(--u)); line-height: 1.05; word-spacing: calc(-32 * var(--u)); color: #ffd23f; text-shadow: calc(2 * var(--u)) calc(2 * var(--u)) #e2473f, calc(4 * var(--u)) calc(4 * var(--u)) var(--ink); }
    nav { margin: auto 0; display: grid; gap: calc(2 * var(--u)); }
    button { min-width: calc(120 * var(--u)); }
    p { margin: 0; text-align: center; }
    @media (orientation: landscape) {
      nav { grid-template-columns: 1fr 1fr; }
    }
  `,
})
export class Title {
  protected readonly game = inject(GameService);
  protected readonly modes = MODES;
}
