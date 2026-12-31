import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { GameService } from './game.service';
import { Awards } from './ui/awards';
import { Cups } from './ui/cups';
import { Garage } from './ui/garage';
import { Hud } from './ui/hud';
import { Licenses, Verdict } from './ui/licenses';
import { Podium, Unlock } from './ui/podium';
import { ReplayView } from './ui/replay';
import { Results } from './ui/results';
import { PitLane } from './ui/pit-lane';
import { Title } from './ui/title';
import { TrackSelect } from './ui/track-select';
import { Trophy } from './ui/trophy-icon';

@Component({
  selector: 'app-root',
  imports: [Title, Cups, Licenses, Verdict, Garage, TrackSelect, PitLane, Hud, ReplayView, Results, Podium, Unlock, Awards, Trophy],
  template: `
    <canvas #world></canvas>
    <canvas #overlay></canvas>
    @switch (game.screen()) {
      @case ('title') { <app-title /> }
      @case ('cups') { <app-cups /> }
      @case ('licenses') { <app-licenses /> }
      @case ('verdict') { <app-verdict /> }
      @case ('garage') { <app-garage /> }
      @case ('tracks') { <app-track-select /> }
      @case ('setup') { <app-pit-lane /> }
      @case ('race') { <app-hud /> }
      @case ('replay') { <app-replay /> }
      @case ('results') { <app-results /> }
      @case ('trophy') { <app-podium /> }
      @case ('unlock') { <app-unlock /> }
      @case ('awards') { <app-awards /> }
    }
    @if (game.screen() !== 'unlock' && game.toast(); as t) {
      <aside class="panel" role="status"><app-trophy [place]="t.metal" /><div><em>{{ t.title }}</em><br />{{ t.text }}</div></aside>
    }
  `,
  styles: `
    :host { position: fixed; inset: 0; overflow: hidden; }
    canvas { position: absolute; top: 0; left: 0; image-rendering: pixelated; }
    aside { position: absolute; z-index: 1; top: calc(6 * var(--u)); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: calc(6 * var(--u)); width: max-content; padding: calc(4 * var(--u)) calc(8 * var(--u)); line-height: 1.5; pointer-events: none; }
    em { font-style: normal; color: #ffd23f; }
  `,
  host: { '[style.--u]': "game.unit() + 'px'" },
})
export class App {
  protected readonly game = inject(GameService);
  private readonly world = viewChild.required<ElementRef<HTMLCanvasElement>>('world');
  private readonly overlay = viewChild.required<ElementRef<HTMLCanvasElement>>('overlay');

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => destroy.onDestroy(this.game.start(this.world().nativeElement, this.overlay().nativeElement)));
  }
}
