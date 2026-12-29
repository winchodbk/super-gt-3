/** Tiny pixel-by-pixel drawing toolkit. The whole game paints on these buffers. */

export interface Sprite {
  w: number;
  h: number;
  /** 0xAABBGGRR colours (ImageData's native order). 0 = transparent. */
  data: Uint32Array;
}

/** '#rrggbb' -> 0xAABBGGRR */
export function hex(c: string): number {
  const n = parseInt(c.slice(1), 16);
  return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}

/** Blends a into b, t in 0..1 */
export function mix(a: number, b: number, t: number): number {
  const k = (t * 256) | 0;
  const i = 256 - k;
  const rb = (((a & 0xff00ff) * i + (b & 0xff00ff) * k) >>> 8) & 0xff00ff;
  const g = (((a & 0xff00) * i + (b & 0xff00) * k) >>> 8) & 0xff00;
  return (0xff000000 | rb | g) >>> 0;
}

/** Fills in the steps between the colours of a ramp, `k` per gap */
export function smooth(ramp: number[], k: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < (ramp.length - 1) * k; i++) out.push(mix(ramp[Math.floor(i / k)], ramp[Math.floor(i / k) + 1], (i % k) / k));
  return [...out, ramp[ramp.length - 1]];
}

/** Normalised 4x4 Bayer matrix, for dithered gradients. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER[(x & 3) | ((y & 3) << 2)];

/** Deterministic random numbers: the same scenery every time. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 3x5 font: each letter is 5 rows of 3 bits. */
const FONT: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
  I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '75744',
  Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247', '0': '75557', '1': '26227', '2': '61247', '3': '61216', '4': '55711',
  '5': '74616', '6': '34757', '7': '71122', '8': '75757', '9': '75716', '!': '22202', '-': '00700',
};

export class Canvas implements Sprite {
  readonly data: Uint32Array;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  set(x: number, y: number, c: number): void {
    x |= 0;
    y |= 0;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, thick = 1): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), thick, thick, c);
    }
  }

  /** Dithered ball lit from the top left. ramp goes from dark to light. */
  blob(cx: number, cy: number, rx: number, ry: number, ramp: number[], rough = 0, rand?: () => number): void {
    const tones = smooth(ramp, 3);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const d = nx * nx + ny * ny + (rough && rand ? (rand() - 0.5) * rough : 0);
        if (d > 1) continue;
        const light = 0.5 - nx * 0.28 - ny * 0.42 + (bayer(x, y) - 0.5) * 0.1 + (rough && rand ? (rand() - 0.5) * rough * 0.9 : 0);
        const i = Math.max(0, Math.min(tones.length - 1, Math.floor(light * tones.length)));
        this.set(x, y, tones[i]);
      }
    }
  }

  text(s: string, x: number, y: number, c: number, k = 1): void {
    for (const ch of s) {
      const g = FONT[ch];
      if (g) {
        for (let r = 0; r < 5; r++) {
          for (let b = 0; b < 3; b++) if (+g[r] & (4 >> b)) this.rect(x + b * k, y + r * k, k, k, c);
        }
      }
      x += 4 * k;
    }
  }

  /** Surrounds whatever is drawn with a 1px outline. */
  outline(c: number): this {
    const { w, h, data } = this;
    const src = data.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (src[i]) continue;
        if ((x && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y && src[i - w]) || (y < h - 1 && src[i + w])) data[i] = c;
      }
    }
    return this;
  }
}

export const textWidth = (s: string, k = 1) => (s.length * 4 - 1) * k;
