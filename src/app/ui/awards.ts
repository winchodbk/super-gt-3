import { Component, computed, inject } from '@angular/core';
import { AWARD_GROUPS, AWARDS, PLATINUM, won } from '../game/awards';
import { GameService } from '../game.service';
import { METAL, Trophy } from './trophy-icon';

const METAL_NAMES = ['GOLD', 'SILVER', 'BRONZE', 'PLATINUM'];

@Component({
  selector: 'app-awards',
  imports: [Trophy],
  template: `
    <header><button (click)="game.back()" aria-label="Back">&lt;</button><h2>TROPHIES <em>{{ total() }}/{{ all }}</em></h2></header>
    <button class="hero" [class.on]="award() === platinum" [class.won]="complete()" (click)="game.pickAward(0)">
      <app-trophy [place]="complete() ? 4 : 0" />
      <span>PLATINUM<br /><em>{{ platinumCount() }}/{{ platinum.goal }}</em><i><u [style.width.%]="(100 * platinumCount()) / platinum.goal"></u></i></span>
    </button>
    <nav>
      @for (g of rows(); track g.name) {
        <div class="shelf" [class.full]="g.won === g.awards.length">
          <h3>{{ g.name }} <em>{{ g.won }}/{{ g.awards.length }}</em></h3>
          <div>
            @for (a of g.awards; track a.index) {
              <button [class.on]="a.index === game.awardIndex()" (click)="game.pickAward(a.index)" [attr.aria-label]="a.name"><app-trophy [place]="a.place" /></button>
            }
          </div>
        </div>
      }
    </nav>
    <section class="panel">
      <h3 [style.color]="metal().color">{{ award().name }}</h3>
      <p>{{ award().brief }}</p>
      <p class="state" [class.done]="done()">{{ done() ? 'DONE!' : award().goal > 1 ? count() + '/' + award().goal : 'NOT YET' }}<span [style.color]="metal().color">{{ metal().name }}</span></p>
      @if (award().goal > 1) {<i><u [style.width.%]="(100 * shown()) / award().goal"></u></i>}
    </section>
  `,
  styles: `
    :host { position: absolute; inset: 0; background: #1a1426c8; }
    em { font-style: normal; color: #ffd23f; }
    header { top: calc(6 * var(--u)); left: calc(8 * var(--u)); }
    header button { padding: calc(3 * var(--u)) calc(6 * var(--u)); }
    nav { position: absolute; top: calc(30 * var(--u)); bottom: calc(6 * var(--u)); left: calc(8 * var(--u)); width: calc(190 * var(--u)); display: flex; flex-direction: column; justify-content: space-between; }
    .shelf { border-bottom: calc(2 * var(--u)) solid #7a4a34; }
    .shelf.full { border-color: #ffd23f; }
    .shelf h3 { display: flex; justify-content: space-between; line-height: 1; color: #b9a8e8; }
    .shelf div { display: flex; gap: calc(1 * var(--u)); }
    .shelf button { padding: 0 calc(1 * var(--u)); background: none; border-color: transparent; border-width: 0 calc(1 * var(--u)); }
    .shelf button.on { background: #e2473f; }
    .shelf app-trophy { display: block; zoom: 0.5; }
    .hero { position: absolute; top: calc(30 * var(--u)); left: calc(208 * var(--u)); right: calc(8 * var(--u)); max-width: calc(220 * var(--u)); display: flex; align-items: center; gap: calc(8 * var(--u)); padding: calc(5 * var(--u)); background: #2b1f52; text-align: left; line-height: 1.5; }
    .hero.on { background: #5a2a5c; }
    .hero.won { background: #24507c; }
    .hero.won app-trophy { animation: shine 1.6s steps(4) infinite alternate; }
    @keyframes shine { to { filter: brightness(1.25) drop-shadow(0 0 calc(4 * var(--u)) #c9f6ff); } }
    .hero span { flex: 1; }
    i { display: block; height: calc(8 * var(--u)); border: calc(2 * var(--u)) solid var(--ink); background: #43367a; }
    u { display: block; height: 100%; background: #ffd23f; }
    .hero u { background: #b5ecf7; }
    section { position: absolute; top: calc(86 * var(--u)); left: calc(208 * var(--u)); right: calc(8 * var(--u)); max-width: calc(220 * var(--u)); }
    section h3 { line-height: 1.3; }
    p { margin: calc(6 * var(--u)) 0 0; line-height: 1.4; }
    .state { display: flex; justify-content: space-between; flex-wrap: wrap; }
    .done { color: #7ce87c; }
    @media (orientation: portrait) {
      header { left: calc(10 * var(--u)); top: calc(10 * var(--u)); }
      .hero { top: calc(36 * var(--u)); left: 50%; right: auto; transform: translateX(-50%); width: calc(244 * var(--u)); max-width: none; }
      nav { top: calc(92 * var(--u)); bottom: calc(112 * var(--u)); left: 50%; transform: translateX(-50%); width: calc(244 * var(--u)); max-height: calc(360 * var(--u)); }
      .shelf app-trophy { zoom: 0.75; }
      .shelf div { gap: 0; }
      section { top: auto; bottom: calc(10 * var(--u)); left: 50%; transform: translateX(-50%); width: calc(244 * var(--u)); max-width: none; min-height: calc(88 * var(--u)); }
    }
  `,
})
export class Awards {
  protected readonly game = inject(GameService);
  protected readonly all = AWARDS.length;
  protected readonly platinum = PLATINUM;
  /** The platinum has a place of its own, above the shelves */
  protected readonly rows = computed(() => {
    const save = this.game.save();
    return AWARD_GROUPS.slice(1).map((g) => {
      const awards = g.awards.map((a) => ({ name: a.name, index: AWARDS.indexOf(a), place: won(a, save) ? a.metal : 0 }));
      return { name: g.name, awards, won: awards.filter((a) => a.place).length };
    });
  });
  protected readonly total = computed(() => AWARDS.filter((a) => won(a, this.game.save())).length);
  protected readonly platinumCount = computed(() => PLATINUM.count(this.game.save()));
  protected readonly complete = computed(() => won(PLATINUM, this.game.save()));
  protected readonly award = computed(() => AWARDS[this.game.awardIndex()]);
  protected readonly metal = computed(() => ({ name: METAL_NAMES[this.award().metal - 1], color: METAL[this.award().metal - 1] }));
  protected readonly done = computed(() => won(this.award(), this.game.save()));
  protected readonly count = computed(() => this.award().count(this.game.save()));
  protected readonly shown = computed(() => Math.min(this.count(), this.award().goal));
}
