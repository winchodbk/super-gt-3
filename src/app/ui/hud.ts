import { Component, computed, inject } from '@angular/core';
import { Pad } from '../game/input';
import { METAL } from './trophy-icon';
import { COMPOUNDS } from '../game/vehicle';
import { formatTime, GameService } from '../game.service';

@Component({
  selector: 'app-hud',
  template: `
    @if (game.mode() === 'license') {
      <div class="pos">
        @for (g of game.goals(); track $index) {<span [style.color]="metal[$index]">{{ g.toFixed(1) }}</span><br />}
      </div>
    } @else if (game.mode() === 'trial') {
      <div class="pos">BEST<br /><em>{{ game.record() }}</em><br />
        @for (g of game.goals(); track $index) {<span [style.color]="metal[$index]">{{ lap(g) }}</span><br />}
      </div>
    } @else {
      <div class="pos"><b>{{ game.position() }}</b><span>/{{ game.field() }}</span>
        @if (game.ahead(); as a) {<div class="ahead" [class.aside]="touch">{{ a.name }} <em>+{{ a.gap }}</em><br /><small>{{ a.temper }}</small></div>}
      </div>
    }
    <div class="info">
      @if (game.mode() !== 'license') {LAP {{ game.lap() }}@if (game.mode() !== 'trial') {/{{ game.lapCount() }}}<br />}<em>{{ game.clock() }}</em>
    </div>
    @if (game.mode() !== 'license') {
      <div class="sectors">
        @if (leader(); as l) {<span [class.up]="l.ahead" [class.down]="!l.ahead">{{ l.text }}</span>}
        @for (s of game.sectors(); track $index) {<span [class.up]="s.gap < 0" [class.down]="s.gap > 0.004">{{ s.time }}</span>}
      </div>
    }
    <div class="speed">
      <i class="revs" [class.red]="game.rpm() > 18"><u [style.width.%]="game.rpm() * 5"></u></i>
      <span class="gear">{{ game.gear() }}</span><b>{{ game.speed() }}</b> KM/H
    </div>
    @if (game.mode() !== 'license') {
    <div class="turbo" [class.ready]="game.turbo() > 2">
      @if (game.tow()) {<em class="tow">SLIPSTREAM</em><br />}
      @if (game.rubber() >= 0) {
        TYRES <span [style.color]="tyre().color">{{ tyre().label }}</span>
        <i class="thin"><u [style.width.%]="game.rubber() * 5" [style.background]="game.rubber() > 6 ? '#7cc760' : '#ff5f52'"></u></i>
      }
      TURBO
      <i><u [style.width.%]="game.turbo() * 5"></u></i>
    </div>
    }
    @if (game.message(); as m) {
      <div class="msg" [class.big]="m.length < 5">{{ m }}</div>
    }
    @if (touch) {
      <div class="pad left">
        @for (b of steer; track b.key) {
          <button (pointerdown)="press($event, b.key, true)" (pointerup)="press($event, b.key, false)" (pointercancel)="press($event, b.key, false)">{{ b.label }}</button>
        }
      </div>
      <div class="pad right">
        @for (b of actions; track b.key) {
          <button (pointerdown)="press($event, b.key, true)" (pointerup)="press($event, b.key, false)" (pointercancel)="press($event, b.key, false)">{{ b.label }}</button>
        }
      </div>
      <button class="pause" [class.high]="game.mode() === 'trial'" (click)="game.togglePause()" aria-label="Pause">II</button>
    }
    @if (game.paused()) {
      <div class="veil">
        <section class="panel">
          <h2>PAUSED</h2>
          @for (o of game.pauseMenu(); track o.id) {
            <button [class.on]="$index === game.row()" (pointerenter)="game.row.set($index)" (click)="game.choosePause(o.id)">{{ o.label }}</button>
          }
        </section>
      </div>
    }
  `,
  styles: `
    :host > div { position: absolute; }
    b { font-weight: normal; }
    .pos { left: calc(10 * var(--u)); top: calc(10 * var(--u)); }
    .pos { line-height: 1.5; }
    .pos b { line-height: 1; font-size: calc(32 * var(--u)); color: #ffd23f; }
    .ahead { margin-top: calc(3 * var(--u)); }
    /* Room for the pause button */
    .ahead.aside { margin-left: calc(37 * var(--u)); }
    small { font-size: inherit; color: #b9a8e8; }
    .tow { color: #6ff3ee; line-height: 1.8; }
    .info { right: calc(10 * var(--u)); top: calc(10 * var(--u)); text-align: right; line-height: 1.5; }
    em { font-style: normal; color: #ffd23f; }
    .speed { right: calc(10 * var(--u)); bottom: calc(8 * var(--u)); }
    .speed { text-align: right; }
    .speed b { display: inline-block; min-width: calc(72 * var(--u)); font-size: calc(24 * var(--u)); }
    .gear { display: inline-block; margin-right: calc(4 * var(--u)); padding: calc(2 * var(--u)) calc(2 * var(--u)) calc(1 * var(--u)) calc(3 * var(--u)); font-size: calc(16 * var(--u)); color: #ffd23f; background: #2b1f52; border: calc(2 * var(--u)) solid var(--ink); }
    .revs { display: block; margin: 0 0 calc(3 * var(--u)) auto; width: calc(130 * var(--u)); height: calc(8 * var(--u)); border: calc(2 * var(--u)) solid var(--ink); background: linear-gradient(90deg, #43366b 90%, #7e2a3c 90%); }
    .revs u { display: block; height: 100%; background: #6ff3ee; }
    .revs.red u { background: #ff5f52; }
    .turbo { left: calc(10 * var(--u)); bottom: calc(8 * var(--u)); }
    .turbo i { display: block; margin-top: calc(3 * var(--u)); width: calc(84 * var(--u)); height: calc(10 * var(--u)); border: calc(2 * var(--u)) solid var(--ink); background: #43367a; }
    .turbo i.thin { height: calc(7 * var(--u)); margin-bottom: calc(4 * var(--u)); }
    .sectors { right: calc(10 * var(--u)); top: calc(98 * var(--u)); display: grid; gap: calc(2 * var(--u)); text-align: right; }
    .up { color: #7ce87c; }
    .down { color: #ff8a7a; }
    .turbo u { display: block; height: 100%; background: #8f8ba6; }
    .turbo.ready u { background: linear-gradient(#ffe9a0 40%, #ff8a3d 40%); }
    .msg { left: 0; right: 0; top: 30%; text-align: center; font-size: calc(16 * var(--u)); color: #ffd23f; animation: pop 0.18s steps(3); }
    .msg.big { font-size: calc(40 * var(--u)); top: 24%; }
    @keyframes pop { from { transform: scale(1.8); } }
    .pad { --size: calc(52 * var(--u)); bottom: calc(54 * var(--u)); display: flex; gap: calc(6 * var(--u)); }
    .pad button { min-width: var(--size); height: var(--size); opacity: 0.75; touch-action: none; }
    .pad.left { left: calc(8 * var(--u)); }
    .pad.right { right: calc(8 * var(--u)); }
    .pause { position: absolute; top: calc(48 * var(--u)); left: calc(10 * var(--u)); min-width: calc(32 * var(--u)); height: calc(28 * var(--u)); }
    .pause.high { top: calc(8 * var(--u)); left: calc(82 * var(--u)); }
    @media (orientation: portrait) {
      .pad { --size: calc(46 * var(--u)); gap: calc(4 * var(--u)); }
    }
    /* Four lines have to fit over the buttons */
    @media (orientation: landscape) and (max-height: 460px) {
      .sectors { top: calc(94 * var(--u)); gap: 0; }
    }
    .veil { inset: 0; background: #1a1426b0; display: grid; place-items: center; }
    .veil .on { background: #ff8a3d; }
    .veil section { display: grid; gap: calc(6 * var(--u)); text-align: center; }
  `,
})
export class Hud {
  protected readonly game = inject(GameService);
  protected readonly metal = METAL;
  protected readonly lap = formatTime;
  protected readonly tyre = computed(() => COMPOUNDS[this.game.compound()]);
  /** Gap to the first car, or to the second when the first is you */
  protected readonly leader = computed(() => {
    const gap = this.game.leader();
    if (gap === undefined) return undefined;
    return gap > 0 ? { ahead: false, text: `1ST +${gap.toFixed(2)}` } : { ahead: true, text: gap ? `2ND ${gap.toFixed(2)}` : 'LEADING' };
  });
  protected readonly touch = matchMedia('(pointer: coarse)').matches;
  protected readonly steer: { key: keyof Pad; label: string }[] = [
    { key: 'left', label: '<' },
    { key: 'right', label: '>' },
  ];
  protected readonly actions: { key: keyof Pad; label: string }[] = [
    { key: 'brake', label: 'BRK' },
    { key: 'drift', label: 'DFT' },
    { key: 'turbo', label: 'TRB' },
  ];

  constructor() {
    this.game.input.autoGas = this.touch;
  }

  protected press(e: PointerEvent, key: keyof Pad, down: boolean): void {
    e.preventDefault();
    this.game.input.touch[key] = down;
  }
}
