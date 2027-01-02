import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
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
    @if (game.brakeNow()) {<div class="sign" role="alert"><b>!</b>BRAKE<b>!</b></div>}
    @if (game.message(); as m) {
      <div class="msg" [class.big]="m.length < 5">{{ m }}</div>
    }
    @if (touch) {
      <div class="wheel" (pointerdown)="turn($event, true)" (pointermove)="turn($event)" (pointerup)="letGo($event)" (pointercancel)="letGo($event)">
        <div #pad [class.held]="thumb() !== undefined"><span>&lt;</span><span>&gt;</span><i [style.left.%]="50 + 36 * (thumb() ?? 0)"></i></div>
      </div>
      <div class="pad right">
        @for (b of actions; track b.key) {
          <button [class]="b.key" [class.now]="b.key === 'brake' && game.brakeNow()" (pointerdown)="press($event, b.key, true)" (pointerup)="press($event, b.key, false)" (pointercancel)="press($event, b.key, false)">{{ b.label }}</button>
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
    .sign { top: calc(54 * var(--u)); left: 50%; translate: -50%; padding: calc(4 * var(--u)) calc(8 * var(--u)) calc(3 * var(--u)); font-size: calc(16 * var(--u)); background: #e2473f; border: calc(2 * var(--u)) solid #fff5e0; outline: calc(2 * var(--u)) solid var(--ink); white-space: nowrap; animation: blink 0.3s steps(2, jump-none) infinite alternate; }
    .sign b { color: #ffd23f; padding: 0 calc(3 * var(--u)); }
    .sign ~ .msg { top: 42%; }
    @keyframes blink { to { background: #8f1f2c; } }
    .pad .now { background: #e2473f; opacity: 1; border-color: #fff5e0; }
    /* The thumb may land anywhere in the corner of the screen: only how far left or right of the pad's middle it is matters */
    .wheel { left: 0; bottom: 0; width: 46%; height: 58%; touch-action: none; }
    .wheel div { position: absolute; left: calc(8 * var(--u)); bottom: calc(54 * var(--u)); width: calc(132 * var(--u)); height: calc(52 * var(--u)); display: flex; align-items: center; justify-content: space-between; padding: 0 calc(12 * var(--u)); font-size: calc(16 * var(--u)); background: #5a46a0bf; border: calc(2 * var(--u)) solid var(--ink); }
    .wheel i { position: absolute; top: calc(4 * var(--u)); bottom: calc(4 * var(--u)); width: calc(24 * var(--u)); translate: -50%; background: #b9a8e880; border: calc(2 * var(--u)) solid var(--ink); }
    .wheel .held i { background: #ffd23f; }
    @keyframes pop { from { transform: scale(1.8); } }
    .pad { --size: calc(52 * var(--u)); bottom: calc(54 * var(--u)); display: flex; gap: calc(6 * var(--u)); }
    .pad button { min-width: var(--size); height: var(--size); opacity: 0.75; touch-action: none; }
    .pad.right { right: calc(8 * var(--u)); }
    .pause { position: absolute; top: calc(48 * var(--u)); left: calc(10 * var(--u)); min-width: calc(32 * var(--u)); height: calc(28 * var(--u)); }
    .pause.high { top: calc(8 * var(--u)); left: calc(82 * var(--u)); }
    @media (orientation: portrait) {
      .pad { --size: calc(50 * var(--u)); gap: calc(4 * var(--u)); }
      /* The brake takes the whole lower row, under the thumb */
      .pad.right { display: grid; grid-template-columns: 1fr 1fr; }
      .pad .brake { grid-area: 2 / 1 / 3 / 3; }
      .sign { top: 24%; }
      .wheel { width: 54%; height: 45%; }
      .wheel div { height: calc(104 * var(--u)); }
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
  /** Where the thumb holds the steering pad, -1..1. Undefined = not touching it */
  protected readonly thumb = signal<number | undefined>(undefined);
  private readonly pad = viewChild<ElementRef<HTMLElement>>('pad');
  private finger = -1;
  protected readonly actions: { key: keyof Pad; label: string }[] = [
    { key: 'brake', label: 'BRK' },
    { key: 'drift', label: 'DFT' },
    { key: 'turbo', label: 'TRB' },
  ];

  constructor() {
    this.game.input.autoGas = this.touch;
  }

  /** Further from the middle turns more. A third of the pad's width is full lock, so there is no need to reach the edge */
  protected turn(e: PointerEvent, down = false): void {
    if (down && this.finger < 0) {
      this.finger = e.pointerId;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (e.pointerId !== this.finger) return;
    e.preventDefault();
    const box = this.pad()!.nativeElement.getBoundingClientRect();
    const off = (e.clientX - box.left - box.width / 2) / box.width;
    const size = Math.min(1, Math.max(0, (Math.abs(off) - 0.03) / 0.27));
    this.thumb.set(Math.sign(off) * size);
    // Any touch off the centre has to be felt at once
    this.game.input.wheel = size ? Math.sign(off) * (0.3 + 0.7 * size) : 0;
  }

  protected letGo(e: PointerEvent): void {
    if (e.pointerId !== this.finger) return;
    this.finger = -1;
    this.thumb.set(undefined);
    this.game.input.wheel = 0;
  }

  protected press(e: PointerEvent, key: keyof Pad, down: boolean): void {
    e.preventDefault();
    this.game.input.touch[key] = down;
  }
}
