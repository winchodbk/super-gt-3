import { Component, computed, inject } from '@angular/core';
import { AWARD_GROUPS, AWARDS, won } from '../game/awards';
import { GameService } from '../game.service';
import { Trophy } from './trophy-icon';

@Component({
  selector: 'app-awards',
  imports: [Trophy],
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>TROPHIES {{ total() }}/{{ all }}</h2></header>
    <nav>
      @for (g of rows(); track g.name) {
        <div>
          @for (a of g.awards; track a.index) {
            <button [class.on]="a.index === game.awardIndex()" (click)="game.pickAward(a.index)" [attr.aria-label]="a.name"><app-trophy [place]="a.place" /></button>
          }
        </div>
      }
    </nav>
    <section class="panel">
      <em>{{ group() }}</em>
      <h3>{{ award().name }}</h3>
      <p>{{ award().brief }}</p>
      <p [class.done]="done()">{{ done() ? 'DONE!' : award().goal > 1 ? count() + '/' + award().goal : 'NOT YET' }}</p>
    </section>
  `,
  styles: `
    nav { position: absolute; top: calc(48 * var(--u)); left: 50%; transform: translateX(-50%); display: grid; gap: calc(6 * var(--u)); }
    div { display: flex; justify-content: center; gap: calc(2 * var(--u)); }
    nav button { padding: calc(2 * var(--u)); background: #43367a; }
    nav button.on { background: #e2473f; }
    app-trophy { display: block; zoom: 0.5; }
    section { position: absolute; bottom: calc(16 * var(--u)); left: 50%; transform: translateX(-50%); width: calc(240 * var(--u)); min-height: calc(90 * var(--u)); text-align: center; }
    em { font-style: normal; color: #b9a8e8; }
    h3 { margin-top: calc(8 * var(--u)); color: #ffd23f; line-height: 1.3; }
    p { margin: calc(8 * var(--u)) 0 0; line-height: 1.4; }
    .done { color: #7ce87c; }
    @media (orientation: landscape) {
      nav { top: calc(34 * var(--u)); left: calc(10 * var(--u)); transform: none; gap: calc(2 * var(--u)); }
      div { justify-content: flex-start; }
      nav button { padding: calc(1 * var(--u)); }
      section { left: calc(222 * var(--u)); right: calc(8 * var(--u)); top: calc(34 * var(--u)); bottom: auto; width: auto; max-width: calc(200 * var(--u)); transform: none; }
    }
  `,
})
export class Awards {
  protected readonly game = inject(GameService);
  protected readonly all = AWARDS.length;
  protected readonly rows = computed(() => {
    const save = this.game.save();
    return AWARD_GROUPS.map((g) => ({ name: g.name, awards: g.awards.map((a) => ({ name: a.name, index: AWARDS.indexOf(a), place: won(a, save) ? a.metal : 0 })) }));
  });
  protected readonly total = computed(() => AWARDS.filter((a) => won(a, this.game.save())).length);
  protected readonly award = computed(() => AWARDS[this.game.awardIndex()]);
  protected readonly group = computed(() => AWARD_GROUPS.find((g) => g.awards.includes(this.award()))!.name);
  protected readonly done = computed(() => won(this.award(), this.game.save()));
  protected readonly count = computed(() => this.award().count(this.game.save()));
}
