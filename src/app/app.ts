import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { GameService } from './game.service';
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

@Component({
  selector: 'app-root',
  imports: [Title, Cups, Licenses, Verdict, Garage, TrackSelect, PitLane, Hud, ReplayView, Results, Podium, Unlock],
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
    }
  `,
  styles: `
    :host { position: fixed; inset: 0; overflow: hidden; }
    canvas { position: absolute; top: 0; left: 0; image-rendering: pixelated; }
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
