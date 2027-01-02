import { Controls } from './vehicle';

const KEYS: Record<string, keyof Pad> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake', Space: 'drift', ShiftLeft: 'turbo', ShiftRight: 'turbo', KeyX: 'turbo',
};

export interface Pad {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  turbo: boolean;
}

const idle = (): Pad => ({ left: false, right: false, gas: false, brake: false, drift: false, turbo: false });

/** Merges keyboard, gamepad and touch into a single set of controls. */
export class Input {
  readonly keys = idle();
  readonly touch = idle();
  /** The steering pad of touch screens, -1..1 */
  wheel = 0;
  /** On touch screens the car accelerates by itself */
  autoGas = false;

  key(e: KeyboardEvent, down: boolean): boolean {
    const k = KEYS[e.code];
    if (k) this.keys[k] = down;
    return !!k;
  }

  reset(): void {
    Object.assign(this.keys, idle());
    Object.assign(this.touch, idle());
    this.wheel = 0;
  }

  read(): Controls {
    const { keys: k, touch: t } = this;
    const g = navigator.getGamepads?.().find((p) => p?.connected);
    const b = (i: number) => !!g?.buttons[i]?.pressed;
    const axis = g && Math.abs(g.axes[0]) > 0.15 ? g.axes[0] : 0;
    const digital = +(k.right || b(15)) - +(k.left || b(14));
    // Triggers are analogue; keys and buttons are all or nothing
    const pedal = (i: number) => g?.buttons[i]?.value ?? 0;
    const brake = k.brake || t.brake || b(1) ? 1 : pedal(6);
    const gas = k.gas || b(0) ? 1 : pedal(7);
    const auto = this.autoGas && !gas && !brake;
    return {
      steer: digital || this.wheel || axis,
      gas: auto ? 1 : gas,
      auto,
      brake,
      drift: k.drift || t.drift || b(5) || b(2),
      turbo: k.turbo || t.turbo || b(4) || b(3),
    };
  }
}
