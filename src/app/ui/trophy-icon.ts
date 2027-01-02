import { Component, computed, input } from '@angular/core';

/** Gold, silver, bronze and platinum */
export const METAL = ['#ffd23f', '#dfe3ee', '#d98a4a', '#b5ecf7'];

/** Pixel trophy: gold, silver, bronze, platinum, an empty outline or a padlock */
@Component({
  selector: 'app-trophy',
  template: `
    <svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      @if (locked()) {
        <path fill="#1a1426" d="M5 2h6v5h2v8H3V7h2zM7 4v3h2V4z" />
        <path fill="#8b87a8" d="M4 8h8v6H4z" /><path fill="#1a1426" d="M7 10h2v3H7z" />
      } @else {
        <path fill="#1a1426" d="M3 1h10v1h2v5h-2v2h-2v1h-1v2h2v3H4v-3h2v-2H5V9H3V7H1V2h2z" />
        <path [attr.fill]="color()" d="M4 2h8v6h-2v1H9v4h2v1H5v-1h2V9H6V8H4zM2 3h1v3H2zM13 3h1v3h-1z" />
        <path fill="#fff" fill-opacity=".6" d="M5 3h1v4H5z" />
      }
    </svg>
  `,
  styles: `
    svg { display: block; width: calc(32 * var(--u)); height: calc(32 * var(--u)); }
  `,
})
export class Trophy {
  readonly place = input(0);
  readonly locked = input(false);
  protected readonly color = computed(() => METAL[this.place() - 1] ?? '#5b4a8c');
}
