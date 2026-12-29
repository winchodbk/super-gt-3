/** Scenery and backdrops, drawn by code when a track loads. */
import { bayer, Canvas, hex, mix, rng, smooth, Sprite, textWidth } from './pixels';
import { THEMED } from './scenery-themed';
import { Ridge, TrackDef } from './tracks';

const INK = hex('#1a1426');
const r = (...c: string[]) => c.map(hex);

export interface PropSprite extends Sprite {
  /** Screen pixels per sprite pixel at the player's distance */
  k: number;
  /** Crash radius, in half road widths. 0 = drive through it */
  hit: number;
}

const prop = (c: Canvas, k: number, hit: number): PropSprite => ({ w: c.w, h: c.h, data: c.data, k, hit });

function palm(): PropSprite {
  const c = new Canvas(74, 104);
  const cx = 37;
  for (let y = 24; y < 103; y++) {
    const x = cx + Math.round(Math.sin((y - 24) / 50) * 6);
    const w = y > 96 ? 7 : 5;
    c.rect(x - 2, y, w, 1, hex(y % 5 === 0 ? '#7a4a34' : '#a9704a'));
    c.rect(x - 2, y, 2, 1, hex(y % 5 === 0 ? '#93603f' : '#cf9660'));
  }
  const leaf = r('#1f6b4a', '#2f9458', '#58bd5c', '#a5e06a');
  for (const [dx, dy, tone] of [[-33, 14, 0], [33, 14, 0], [-22, 30, 0], [22, 30, 0], [-30, -4, 1], [30, -4, 1], [-15, -14, 2], [16, -14, 2]]) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = cx + dx * t;
      const y = 24 + dy * t - Math.sin(t * Math.PI) * 13;
      const len = Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI) * 9;
      c.rect(x, y, 1, Math.max(1, len), leaf[tone]);
      c.rect(x, y - 1, 1, 2, leaf[Math.min(3, tone + 1)]);
    }
  }
  c.blob(cx - 2, 27, 3, 3, r('#6b3a2a', '#a5633a'));
  c.blob(cx + 4, 28, 3, 3, r('#6b3a2a', '#a5633a'));
  return prop(c.outline(INK), 1.7, 0.12);
}

function pine(ramp: number[]): PropSprite {
  const c = new Canvas(58, 92);
  const rand = rng(4);
  c.rect(26, 74, 6, 17, hex('#6b4232'));
  c.rect(26, 74, 2, 17, hex('#94603f'));
  for (const [y, rx, ry] of [[66, 26, 14], [48, 21, 13], [31, 16, 12], [16, 10, 11]]) {
    c.blob(29, y, rx, ry, ramp, 0.35, rand);
  }
  return prop(c.outline(INK), 1.9, 0.12);
}

function cypress(ramp: number[]): PropSprite {
  const c = new Canvas(28, 100);
  const rand = rng(9);
  c.rect(12, 88, 4, 11, hex('#5b3532'));
  c.blob(14, 48, 11, 45, ramp, 0.3, rand);
  return prop(c.outline(INK), 1.9, 0.1);
}

function bush(ramp: number[]): PropSprite {
  const c = new Canvas(44, 24);
  const rand = rng(2);
  c.blob(12, 15, 11, 8, ramp, 0.3, rand);
  c.blob(32, 16, 10, 7, ramp, 0.3, rand);
  c.blob(22, 12, 13, 10, ramp, 0.3, rand);
  return prop(c.outline(INK), 1.4, 0);
}

function rock(ramp: number[]): PropSprite {
  const c = new Canvas(66, 46);
  c.blob(22, 28, 20, 18, ramp, 0.12, rng(7));
  c.blob(45, 32, 18, 13, ramp, 0.12, rng(8));
  c.rect(0, 43, 66, 3, 0);
  return prop(c.outline(INK), 1.8, 0.2);
}

function house(dusk: boolean): PropSprite {
  const c = new Canvas(96, 70);
  const wall = hex(dusk ? '#e0a578' : '#fbf6ea');
  const shade = hex(dusk ? '#a86a62' : '#c9d3e6');
  const door = hex(dusk ? '#5e2f52' : '#2f78c9');
  c.rect(6, 28, 84, 41, wall);
  c.rect(62, 28, 28, 41, shade);
  c.rect(6, 28, 84, 3, shade);
  for (let y = 0; y < 16; y++) {
    for (let x = 14 - y; x < 82 + y; x++) c.set(x, 12 + y, hex((x >> 2) % 2 ? '#d9603f' : y % 5 === 4 ? '#8c3440' : '#b9483c'));
  }
  c.rect(26, 45, 14, 24, door);
  c.rect(26, 45, 2, 24, mix(door, hex('#ffffff'), 0.4));
  for (const x of [11, 46, 69]) {
    c.rect(x, 40, 11, 12, door);
    c.rect(x + 2, 42, 7, 8, hex(dusk ? '#ffd77a' : '#1d3a66'));
    c.rect(x - 1, 53, 13, 3, hex('#4aa35a'));
    c.set(x + 2, 53, hex('#ff5a7a'));
    c.set(x + 8, 53, hex('#ff5a7a'));
  }
  return prop(c.outline(INK), 2.2, 0.45);
}

function tower(seed: number, body: string, w: number, h: number): PropSprite {
  const c = new Canvas(w, h);
  const rand = rng(seed);
  const b = hex(body);
  c.rect(1, 8, w - 2, h - 8, b);
  c.rect(w - 12, 8, 11, h - 8, mix(b, hex('#0a0820'), 0.45));
  c.rect(1, 8, w - 2, 2, hex('#ff4fa0'));
  c.rect(w >> 1, 0, 1, 8, hex('#6f6790'));
  c.rect(w >> 1, 0, 2, 2, hex('#ff3b30'));
  const lit = r('#ffd86b', '#ffb04a', '#6ff3ee', '#ff7ab8');
  for (let y = 15; y < h - 16; y += 7) {
    const tint = lit[(rand() * 4) | 0];
    for (let x = 5; x < w - 6; x += 6) c.rect(x, y, 3, 4, rand() < 0.5 ? tint : mix(b, 0xff000000, 0.4));
  }
  c.rect(5, h - 13, w - 10, 12, hex('#ffe9a8'));
  for (let x = 5; x < w - 5; x += 7) c.rect(x, h - 13, 1, 12, INK);
  c.rect(3, h - 17, w - 6, 4, hex(seed % 2 ? '#43e7e0' : '#ff3f8e'));
  return prop(c.outline(INK), 2.7, 0.4);
}

function neon(): PropSprite {
  const c = new Canvas(34, 92);
  c.rect(15, 60, 4, 31, hex('#4d4570'));
  c.rect(5, 2, 24, 60, hex('#1a1033'));
  c.rect(7, 4, 20, 1, hex('#ff3f8e'));
  c.rect(7, 59, 20, 1, hex('#ff3f8e'));
  c.rect(7, 4, 1, 56, hex('#ff3f8e'));
  c.rect(26, 4, 1, 56, hex('#ff3f8e'));
  [...'BAR'].forEach((ch, i) => c.text(ch, 13, 9 + i * 17, hex('#6ff3ee'), 3));
  return prop(c.outline(INK), 1.7, 0.1);
}

function kiosk(): PropSprite {
  const c = new Canvas(64, 48);
  c.rect(4, 14, 56, 33, hex('#4a3a80'));
  c.rect(9, 20, 46, 15, hex('#ffe08a'));
  c.rect(4, 37, 56, 2, hex('#ff3f8e'));
  for (let x = 0; x < 64; x++) c.rect(x, 9, 1, 8, hex((x >> 3) % 2 ? '#ff5f52' : '#fff5e0'));
  c.rect(16, 25, 5, 10, hex('#35245c'));
  c.rect(17, 22, 3, 3, hex('#e8a87c'));
  c.text('RAMEN', 23, 2, hex('#6ff3ee'));
  return prop(c.outline(INK), 1.7, 0.25);
}

function lamp(dir: number): PropSprite {
  const c = new Canvas(44, 110);
  const x = dir > 0 ? 6 : 36;
  c.rect(x, 6, 3, 103, hex('#8279ab'));
  c.rect(x - 1, 100, 5, 9, hex('#5a5280'));
  c.rect(dir > 0 ? x : x - 26, 5, 29, 2, hex('#8279ab'));
  c.rect(dir > 0 ? x + 18 : x - 26, 7, 11, 3, hex('#fff1b0'));
  return prop(c.outline(INK), 1.8, 0.06);
}

function arrow(dir: number): PropSprite {
  const c = new Canvas(40, 40);
  c.rect(7, 26, 3, 13, hex('#8b879e'));
  c.rect(30, 26, 3, 13, hex('#8b879e'));
  c.rect(1, 3, 38, 24, hex('#ffd23f'));
  for (const o of [6, 20]) {
    for (let i = 0; i < 9; i++) {
      const x = dir > 0 ? o + i : 33 - o - i;
      c.rect(x, 6 + i, 5, 1, INK);
      c.rect(x, 23 - i, 5, 1, INK);
    }
  }
  return prop(c.outline(INK), 1.2, 0.12);
}

function billboard(text: string, bg: string, fg: string): PropSprite {
  const w = Math.max(80, textWidth(text, 3) + 14);
  const c = new Canvas(w, 66);
  c.rect(12, 38, 4, 27, hex('#7a6a78'));
  c.rect(w - 16, 38, 4, 27, hex('#7a6a78'));
  c.rect(1, 3, w - 2, 36, hex('#f7f3e3'));
  c.rect(3, 5, w - 6, 32, hex(bg));
  for (let i = 0; i < 32; i++) c.rect(3 + i, 36 - i, 5, 1, mix(hex(bg), hex('#ffffff'), 0.2));
  c.text(text, ((w - textWidth(text, 3)) >> 1) + 1, 14, INK, 3);
  c.text(text, (w - textWidth(text, 3)) >> 1, 13, hex(fg), 3);
  return prop(c.outline(INK), 1.6, 0.3);
}

function gantry(): PropSprite {
  const c = new Canvas(232, 92);
  c.rect(3, 6, 7, 85, hex('#d9d6e6'));
  c.rect(222, 6, 7, 85, hex('#d9d6e6'));
  for (let y = 26; y < 91; y += 10) {
    c.rect(3, y, 7, 5, hex('#e2473f'));
    c.rect(222, y, 7, 5, hex('#e2473f'));
  }
  c.rect(1, 3, 230, 26, hex('#2a2140'));
  for (let x = 0; x < 230; x++) {
    for (let y = 0; y < 6; y++) c.set(1 + x, 23 + y, hex(((x / 3) | 0) + ((y / 3) | 0) & 1 ? '#f7f3e3' : '#1a1426'));
  }
  const t = 'SUPER GT 3';
  c.text(t, (232 - textWidth(t, 3)) >> 1, 6, hex('#ffd23f'), 3);
  return prop(c.outline(INK), 1.85, 0);
}

/** Round-topped tree: an oak or a cherry tree in bloom, depending on the colours */
function tree(ramp: number[]): PropSprite {
  const c = new Canvas(74, 78);
  const rand = rng(12);
  c.rect(34, 44, 6, 33, hex('#5f3d35'));
  c.rect(34, 44, 2, 33, hex('#8a5b45'));
  c.line(36, 56, 24, 44, hex('#5f3d35'), 3);
  c.line(38, 54, 50, 42, hex('#5f3d35'), 3);
  for (const [x, y, rx, ry] of [[19, 36, 17, 14], [55, 36, 17, 14], [37, 22, 23, 19], [37, 40, 18, 10]]) c.blob(x, y, rx, ry, ramp, 0.3, rand);
  return prop(c.outline(INK), 1.9, 0.12);
}

function stand(seed: number): PropSprite {
  const c = new Canvas(124, 62);
  const rand = rng(seed);
  c.rect(3, 8, 118, 5, hex('#e2473f'));
  c.rect(3, 8, 118, 2, hex('#f7f3e3'));
  for (const x of [6, 60, 115]) c.rect(x, 12, 3, 20, hex('#8b879e'));
  for (let row = 0; row < 6; row++) {
    c.rect(4, 26 + row * 5, 116, 5, hex(row % 2 ? '#5d5a74' : '#6d6a86'));
    for (let x = 6; x < 117; x += 4) {
      if (rand() < 0.2) continue;
      c.rect(x, 25 + row * 5, 3, 3, hex(['#e2473f', '#ffd23f', '#3f8cf0', '#f7f3e3', '#58bd5c'][(rand() * 5) | 0]));
      c.rect(x + 1, 23 + row * 5, 2, 2, hex(rand() < 0.5 ? '#e8b48c' : '#8a5a42'));
    }
  }
  c.rect(4, 55, 116, 6, hex('#3f8cf0'));
  return prop(c.outline(INK), 2.2, 0.5);
}

/** The jumbo jet that lives at the edge of the airfield */
function plane(): PropSprite {
  const c = new Canvas(150, 62);
  const [lo, hi] = [hex('#aeb4c4'), hex('#f4f4f8')];
  for (let x = 8; x < 142; x++) {
    const nose = x > 118 ? ((x - 118) / 24) ** 2 * 8 : 0;
    const tail = x < 40 ? ((40 - x) / 32) * 9 : 0;
    const hump = x > 94 && x < 130 ? 5 * Math.sin(((x - 94) / 36) * Math.PI) ** 0.5 : 0;
    c.rect(x, 26 + nose - hump, 1, 18 - nose * 1.6 - tail + hump, hi);
    c.rect(x, 39 - nose * 0.6 - tail, 1, 5, lo);
  }
  for (let k = 0; k < 24; k++) c.rect(6 + k * 0.7, 4 + k, 14, 1, hex(k < 9 ? '#e2473f' : '#f4f4f8'));
  c.rect(24, 31, 106, 2, hex('#2f78c9'));
  for (let x = 30; x < 118; x += 4) c.rect(x, 29, 2, 2, hex('#35374e'));
  c.rect(124, 26, 6, 2, hex('#35374e'));
  for (let k = 0; k < 12; k++) c.rect(86 - k * 3, 38 + k, 22, 1, hex(k < 2 ? '#cfd3df' : '#8b90a6'));
  c.blob(84, 50, 9, 4, [hex('#5b5f78'), hex('#cfd3df')]);
  for (const x of [44, 72, 122]) {
    c.rect(x, 44, 2, 12, hex('#5b5f78'));
    c.blob(x + 1, 57, 4, 4, [hex('#1a1426'), hex('#35374e')]);
  }
  return prop(c.outline(INK), 2.8, 0.7);
}

function tyres(): PropSprite {
  const c = new Canvas(46, 24);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      c.rect(2 + i * 11, 2 + j * 7, 10, 6, hex((i + j) % 2 ? '#e2473f' : '#f4f1ea'));
      c.rect(2 + i * 11, 6 + j * 7, 10, 2, hex('#2a2433'));
    }
  }
  return prop(c.outline(INK), 1.3, 0.18);
}

function hangar(): PropSprite {
  const c = new Canvas(116, 54);
  for (let y = 0; y < 50; y++) {
    const half = 54 * Math.sqrt(Math.min(1, y / 26));
    c.rect(58 - half, 3 + y, half * 2, 1, hex(y % 4 ? '#7f8f86' : '#6c7b74'));
  }
  c.rect(24, 22, 68, 31, hex('#3b4048'));
  for (let x = 24; x < 92; x += 17) c.rect(x, 22, 1, 31, hex('#5c636e'));
  c.rect(24, 20, 68, 2, hex('#ffd23f'));
  return prop(c.outline(INK), 2.6, 0.5);
}

function torii(): PropSprite {
  const c = new Canvas(64, 62);
  const red = hex('#d9362f');
  c.rect(12, 12, 6, 49, red);
  c.rect(46, 12, 6, 49, red);
  c.rect(12, 12, 2, 49, hex('#f3685a'));
  c.rect(46, 12, 2, 49, hex('#f3685a'));
  c.rect(8, 20, 48, 5, red);
  c.rect(3, 6, 58, 6, red);
  c.rect(1, 3, 62, 4, hex('#2a2433'));
  c.rect(11, 56, 8, 5, hex('#2a2433'));
  c.rect(45, 56, 8, 5, hex('#2a2433'));
  return prop(c.outline(INK), 1.8, 0.25);
}

/** Riviera apartment block with balconies and awnings */
function flats(wall: string, w: number, h: number): PropSprite {
  const c = new Canvas(w, h);
  const a = hex(wall);
  c.rect(1, 6, w - 2, h - 6, a);
  c.rect(w - 14, 6, 13, h - 6, mix(a, hex('#6a5a86'), 0.35));
  c.rect(0, 3, w, 5, hex('#fff5e0'));
  for (let y = 14, f = 0; y < h - 22; y += 16, f++) {
    for (let x = 6; x < w - 8; x += 13) {
      c.rect(x, y, 6, 10, hex('#3a5a86'));
      c.rect(x, y, 6, 2, hex('#8fc3e8'));
      if ((x + f) % 3) c.rect(x - 1, y - 2, 8, 3, hex(f % 2 ? '#e2473f' : '#f0a33a'));
    }
    c.rect(3, y + 9, w - 6, 1, hex('#fff5e0'));
    c.rect(3, y + 11, w - 6, 1, hex('#8b7f8e'));
  }
  c.rect(4, h - 16, w - 8, 15, hex('#4b3f5e'));
  for (let x = 4; x < w - 4; x++) c.rect(x, h - 18, 1, 5, hex((x >> 2) % 2 ? '#fff5e0' : '#2f9458'));
  return prop(c.outline(INK), 2.6, 0.4);
}

// ---- Landmarks: what makes each place recognisable ----

/** Ferris wheel, as seen from the esses in Japan or the paddock in France */
function wheel(): PropSprite {
  const c = new Canvas(132, 142);
  const [cx, cy, R] = [66, 64, 56];
  for (const d of [-26, 26]) c.line(cx, cy, cx + d, 141, hex('#f7f3e3'), 4);
  c.rect(34, 134, 64, 8, hex('#3f8cf0'));
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    c.line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, hex('#f3b0a8'));
  }
  for (const [r0, color] of [[R, '#e2473f'], [R - 5, '#f7f3e3'], [18, '#e2473f']] as [number, string][]) {
    for (let a = 0; a < 720; a++) c.rect(cx + Math.cos((a * Math.PI) / 360) * r0, cy + Math.sin((a * Math.PI) / 360) * r0, 2, 2, hex(color));
  }
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const [x, y] = [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
    c.rect(x - 4, y + 1, 9, 9, hex(['#ffd23f', '#3f8cf0', '#58bd5c', '#ff7ab8'][k % 4]));
    c.rect(x - 2, y + 3, 5, 3, hex('#35374e'));
  }
  return prop(c.outline(INK), 5, 0);
}

/** Footbridge shaped like half a tyre, a classic of the French night */
function arch(): PropSprite {
  const c = new Canvas(232, 122);
  for (let y = 0; y < 122; y++) {
    for (let x = 0; x < 232; x++) {
      const d = Math.hypot((x - 116) / 114, (y - 121) / 118);
      if (d > 1 || d < 0.8) continue;
      const a = Math.atan2(121 - y, x - 116);
      c.set(x, y, hex(d > 0.965 ? (Math.floor(a * 40) % 2 ? '#1a1426' : '#35304a') : d > 0.94 ? '#35304a' : d < 0.825 ? '#1a1426' : '#ffce2b'));
    }
  }
  const t = 'DONUT';
  c.rect(74, 4, 84, 22, hex('#ffce2b'));
  c.text(t, 116 - (textWidth(t, 4) >> 1), 6, INK, 4);
  return prop(c.outline(INK), 1.95, 0);
}

function footbridge(text: string): PropSprite {
  const c = new Canvas(232, 92);
  for (const x of [2, 218]) {
    c.rect(x, 20, 12, 72, hex('#c9ccd6'));
    c.rect(x + 8, 20, 4, 72, hex('#8b90a6'));
  }
  c.rect(1, 8, 230, 26, hex('#f7f3e3'));
  c.rect(1, 30, 230, 5, hex('#e2473f'));
  for (let x = 4; x < 230; x += 9) c.rect(x, 1, 1, 8, hex('#8b90a6'));
  c.rect(1, 1, 230, 1, hex('#8b90a6'));
  c.text(text, 116 - (textWidth(text, 3) >> 1), 12, hex('#2456c9'), 3);
  return prop(c.outline(INK), 1.85, 0);
}

/** Pit garages with a glazed upper floor */
function pits(): PropSprite {
  const c = new Canvas(150, 48);
  c.rect(1, 6, 148, 42, hex('#e6e4ec'));
  c.rect(0, 2, 150, 5, hex('#e2473f'));
  c.rect(4, 11, 142, 10, hex('#35506e'));
  for (let x = 4; x < 146; x += 9) c.rect(x, 11, 1, 10, hex('#8fc3e8'));
  for (let i = 0; i < 6; i++) {
    c.rect(5 + i * 24, 26, 20, 22, hex(i % 3 === 1 ? '#7a8296' : '#2a2838'));
    if (i % 3 !== 1) c.rect(9 + i * 24, 41, 12, 6, hex(['#e2473f', '#3f8cf0', '#ffd23f'][i % 3]));
  }
  return prop(c.outline(INK), 2.3, 0.5);
}

function yacht(): PropSprite {
  const c = new Canvas(104, 74);
  for (let y = 0; y < 18; y++) c.rect(4 + y * 0.9, 52 + y, 96 - y * 2.2 + (y < 3 ? 2 : 0), 1, hex(y < 3 ? '#2456c9' : y > 13 ? '#c9d3e6' : '#ffffff'));
  c.rect(20, 40, 58, 12, hex('#f7f7fb'));
  c.rect(24, 43, 50, 5, hex('#35506e'));
  c.rect(28, 28, 38, 12, hex('#ffffff'));
  c.rect(32, 31, 32, 5, hex('#35506e'));
  c.rect(40, 20, 18, 8, hex('#e6e4ec'));
  c.line(48, 20, 48, 3, hex('#8b90a6'), 2);
  c.rect(50, 4, 9, 6, hex('#e2473f'));
  return prop(c.outline(INK), 3.2, 0);
}

function casino(): PropSprite {
  const c = new Canvas(170, 104);
  const [wall, shade, roof] = ['#f3dcb0', '#cfae84', '#4f8f86'].map(hex);
  c.rect(6, 42, 158, 61, wall);
  c.rect(6, 42, 158, 4, hex('#fff5e0'));
  for (const x of [18, 124]) {
    c.rect(x, 18, 28, 85, wall);
    c.rect(x + 20, 18, 8, 85, shade);
    for (let y = 0; y < 14; y++) c.rect(x + 14 - y, 4 + y, y * 2, 1, roof);
    c.rect(x + 13, 0, 2, 6, hex('#ffd23f'));
  }
  c.blob(85, 42, 24, 16, ['#2f6a64', '#4f8f86', '#8cc4b4'].map(hex));
  c.rect(60, 42, 50, 6, hex('#fff5e0'));
  for (let x = 12; x < 160; x += 14) {
    c.rect(x, 56, 7, 15, hex('#3a5a86'));
    c.rect(x, 80, 7, 23, hex('#4b3f5e'));
  }
  c.rect(54, 68, 62, 9, hex('#2a2140'));
  c.text('CASINO', 85 - (textWidth('CASINO', 2) >> 1), 68, hex('#ffd23f'), 2);
  return prop(c.outline(INK), 3.4, 0);
}

/** The ruin that gives the Eifel circuit its name, on its hill */
function castle(): PropSprite {
  const c = new Canvas(150, 118);
  c.blob(75, 112, 74, 46, ['#1f4a3c', '#2f6650', '#4b7d5c'].map(hex), 0.15, rng(5));
  const [wall, hi] = ['#77747f', '#a19eaa'].map(hex);
  c.rect(34, 54, 84, 24, wall);
  c.rect(64, 14, 24, 62, hi);
  c.rect(80, 14, 8, 62, wall);
  c.rect(108, 42, 14, 36, hi);
  c.rect(28, 46, 12, 32, hi);
  for (const [x, w, y] of [[62, 28, 9], [106, 18, 37], [26, 16, 41]]) for (let k = 0; k < w; k += 6) c.rect(x + k, y, 4, 6, hi);
  for (const [x, y] of [[73, 24], [73, 40], [50, 60], [96, 60], [113, 50], [32, 54]]) c.rect(x, y, 3, 7, INK);
  c.rect(75, 0, 1, 10, INK);
  c.rect(76, 1, 10, 6, hex('#e2473f'));
  return prop(c.outline(INK), 5.4, 0);
}

function control(): PropSprite {
  const c = new Canvas(56, 104);
  c.rect(16, 34, 24, 69, hex('#d9dcd8'));
  c.rect(33, 34, 7, 69, hex('#a3a8ad'));
  for (let y = 44; y < 100; y += 14) c.rect(21, y, 7, 6, hex('#35506e'));
  for (let y = 0; y < 17; y++) c.rect(9 - y * 0.3, 18 + y, 38 + y * 0.6 - 4, 1, hex(y > 13 || y < 2 ? '#f7f7fb' : (y + 2) % 9 ? '#4f8fb4' : '#35506e'));
  c.rect(6, 13, 42, 5, hex('#e2473f'));
  c.rect(27, 0, 1, 13, hex('#5b5f78'));
  c.rect(22, 5, 11, 2, hex('#e2473f'));
  return prop(c.outline(INK), 3.4, 0.3);
}

/** Roadside shrine lantern of the mountain pass */
function lantern(): PropSprite {
  const c = new Canvas(28, 48);
  const [a, b] = ['#6d7390', '#484d68'].map(hex);
  c.rect(4, 42, 20, 5, b);
  c.rect(11, 26, 6, 16, a);
  c.rect(6, 23, 16, 4, b);
  c.rect(8, 13, 12, 10, a);
  c.rect(10, 15, 8, 7, hex('#ffd77a'));
  for (let y = 0; y < 7; y++) c.rect(13 - y * 1.7, 6 + y, 2 + y * 3.4, 1, y < 3 ? a : b);
  return prop(c.outline(INK), 1.5, 0.1);
}

/** Hot air balloon. The sprite is tall and mostly empty: that is what keeps it in the air */
function balloon(a: string, b: string): PropSprite {
  const c = new Canvas(64, 210);
  const cols = [hex(a), hex(b)];
  for (let y = 0; y < 66; y++) {
    const half = y < 34 ? 30 * Math.sqrt(1 - ((34 - y) / 34) ** 2) : 30 - ((y - 34) / 32) ** 1.6 * 22;
    for (let x = -Math.floor(half); x <= half; x++) {
      const gore = Math.floor((Math.asin(Math.max(-1, Math.min(1, x / (half + 0.5)))) / Math.PI + 0.5) * 7);
      c.set(32 + x, 2 + y, mix(cols[gore % 2], hex(x < 0 ? '#ffffff' : '#2b1b4d'), Math.min(0.3, Math.abs(x) / 90)));
    }
  }
  for (const x of [25, 38]) c.rect(x, 68, 1, 10, hex('#6b4232'));
  c.rect(24, 77, 16, 10, hex('#94603f'));
  c.rect(24, 77, 16, 2, hex('#c98f5c'));
  return prop(c.outline(INK), 3.4, 0);
}

function windsock(): PropSprite {
  const c = new Canvas(44, 76);
  c.rect(4, 6, 2, 69, hex('#c9ccd6'));
  for (let x = 0; x < 34; x++) c.rect(6 + x, 7 + x * 0.22, 1, 13 - x * 0.2, hex((x / 7) & 1 ? '#f7f3e3' : '#ff7a2f'));
  return prop(c.outline(INK), 1.9, 0.06);
}

/** Motorhome with its awning out, as seen on any race weekend */
function camper(stripe: string): PropSprite {
  const c = new Canvas(92, 48);
  c.rect(4, 6, 62, 32, hex('#f4f1ea'));
  c.rect(64, 16, 16, 22, hex('#f4f1ea'));
  c.rect(4, 6, 62, 2, hex('#ffffff'));
  c.rect(4, 26, 76, 4, hex(stripe));
  c.rect(4, 34, 76, 4, hex('#b9b6c6'));
  c.rect(68, 19, 10, 8, hex('#35506e'));
  for (const x of [10, 48]) c.rect(x, 13, 12, 9, hex('#35506e'));
  c.rect(29, 13, 10, 23, hex('#c9ccd6'));
  for (let x = 6; x < 46; x++) c.rect(x, 9, 1, 5, hex((x >> 2) % 2 ? stripe : '#fff5e0'));
  c.rect(6, 14, 1, 30, hex('#8b90a6'));
  for (const x of [17, 66]) c.blob(x, 40, 6, 6, r('#1a1426', '#2a2433', '#6d6a86'));
  return prop(c.outline(INK), 1.7, 0.35);
}

/** Log cabin with a smoking chimney */
function cabin(dusk: boolean): PropSprite {
  const c = new Canvas(88, 66);
  c.rect(62, 4, 8, 20, hex('#77747f'));
  for (let y = 30; y < 64; y++) c.rect(9, y, 70, 1, hex(y % 5 === 4 ? '#54332a' : y % 5 ? '#94603f' : '#b37a50'));
  for (let y = 0; y < 22; y++) c.rect(44 - 18 - y * 1.1, 10 + y, 36 + y * 2.2, 1, hex(y % 6 === 5 ? '#24433a' : '#3a6a58'));
  c.rect(38, 42, 13, 22, hex('#54332a'));
  for (const x of [16, 60]) {
    c.rect(x - 1, 39, 14, 12, hex('#f4e3c0'));
    c.rect(x + 1, 41, 10, 8, hex(dusk ? '#ffd77a' : '#ffe9a8'));
    c.rect(x + 5, 41, 1, 8, hex('#54332a'));
  }
  return prop(c.outline(INK), 2.2, 0.45);
}

function pagoda(): PropSprite {
  const c = new Canvas(104, 150);
  const red = hex('#c93a34');
  c.rect(50, 0, 3, 24, hex('#e8b23a'));
  for (let f = 0; f < 4; f++) {
    const y = 24 + f * 31;
    const w = 26 + f * 5;
    for (let k = 0; k < 10; k++) c.rect(52 - w * 0.55 - k * (1.1 + f * 0.25) - (k > 7 ? 3 : 0), y + k, w * 1.1 + 2 * k * (1.1 + f * 0.25) + (k > 7 ? 6 : 0), 1, hex(k < 3 ? '#5d6c84' : '#3b4760'));
    c.rect(52 - w * 0.55, y + 10, w * 1.1, 21, hex('#f7efe0'));
    for (let x = 0; x < 5; x++) c.rect(52 - w * 0.55 + (x * (w * 1.1 - 3)) / 4, y + 10, 3, 21, red);
    c.rect(52 - w * 0.62, y + 26, w * 1.24, 3, red);
  }
  return prop(c.outline(INK), 3.2, 0.4);
}

/** Half-timbered house of the Eifel */
function fachwerk(wall: string): PropSprite {
  const c = new Canvas(80, 92);
  const beam = hex('#4b2f2a');
  c.rect(8, 36, 64, 55, hex(wall));
  for (let y = 0; y < 36; y++) c.rect(40 - y * 0.95, 2 + y, 2 + y * 1.9, 1, y < 8 ? hex('#8c3440') : hex(wall));
  for (let k = 0; k < 5; k++) for (const d of [-1, 1]) c.line(40, 1 + k, 40 + d * 37, 39 + k, hex('#a5463c'), 2);
  for (const y of [38, 62, 88]) c.rect(8, y, 64, 3, beam);
  for (const x of [8, 28, 49, 69]) c.rect(x, 38, 3, 53, beam);
  for (const [x, d] of [[11, 1], [68, -1]]) c.line(x, 61, x + d * 15, 41, beam, 2);
  for (const [x, y] of [[34, 45], [35, 22], [14, 69], [55, 69]]) {
    c.rect(x, y, 11, 12, hex('#fff5e0'));
    c.rect(x + 1, y + 1, 9, 10, hex('#35506e'));
    c.rect(x - 1, y + 12, 13, 3, hex('#d9405a'));
  }
  c.rect(34, 69, 12, 20, hex('#2f6a40'));
  return prop(c.outline(INK), 2.2, 0.45);
}

/** The giants of La Mancha */
function windmill(): PropSprite {
  const c = new Canvas(116, 124);
  for (let y = 46; y < 123; y++) {
    const w = 17 + (y - 46) * 0.13;
    c.rect(58 - w, y, w * 2, 1, hex(y > 112 ? '#3f6fc4' : '#fff0dc'));
    c.rect(58 + w * 0.35, y, w * 0.65, 1, hex(y > 112 ? '#2c4f94' : '#d9a894'));
  }
  for (let y = 0; y < 18; y++) c.rect(58 - y * 1.15, 29 + y, y * 2.3, 1, hex('#4a3040'));
  c.rect(53, 100, 11, 23, hex('#5e2f52'));
  for (const y of [60, 80]) c.rect(48, y, 6, 7, hex('#ffd77a'));
  for (let k = 0; k < 4; k++) {
    const a = 0.45 + (k * Math.PI) / 2;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    c.line(58, 48, 58 + u * 50, 48 + v * 50, hex('#4a3040'), 2);
    for (let d = 14; d < 50; d += 1) for (let e = 2; e < 11; e++) c.set(58 + u * d - v * e, 48 + v * d + u * e, hex(d % 6 < 1 || e % 4 === 0 ? '#6b4245' : '#fff5e0'));
  }
  return prop(c.outline(INK), 3, 0.4);
}

/** Black, enormous and on top of a hill: there is one on every Spanish road */
function bull(): PropSprite {
  const c = new Canvas(120, 104);
  const k = hex('#1d1622');
  c.blob(52, 42, 36, 17, [k]);
  c.blob(80, 36, 20, 19, [k]);
  c.blob(102, 34, 11, 9, [k]);
  c.blob(110, 41, 6, 6, [k]);
  c.blob(28, 46, 15, 17, [k]);
  for (const [x, h] of [[17, 40], [31, 38], [72, 40], [87, 38]]) c.rect(x, 48, 7, h, k);
  c.line(98, 27, 94, 14, k, 3);
  c.line(106, 27, 114, 13, k, 3);
  c.line(14, 38, 5, 62, k, 3);
  for (const x of [38, 78]) c.line(x, 56, x, 102, hex('#5b4a58'), 2);
  return prop(c.outline(INK), 4.2, 0);
}

/** The only light for miles: a drinks machine */
function vending(): PropSprite {
  const c = new Canvas(58, 46);
  for (const [x, body] of [[3, '#d9362f'], [30, '#3f8cf0']] as [number, string][]) {
    c.rect(x, 3, 24, 42, hex(body));
    c.rect(x + 2, 6, 20, 22, hex('#fff7dc'));
    for (let i = 0; i < 12; i++) c.rect(x + 4 + (i % 4) * 5, 8 + ((i / 4) | 0) * 7, 3, 5, hex(['#e2473f', '#58bd5c', '#3f8cf0', '#ffb04a'][(i * 7) % 4]));
    c.rect(x + 4, 35, 16, 6, hex('#1a1426'));
  }
  return prop(c.outline(INK), 1.5, 0.15);
}

// ---- Santiago de Compostela ----

const GRANITE = ['#54504d', '#77716a', '#9c9486', '#c2b9a5'].map(hex);
/** The cathedral was cleaned not long ago, and its stone is golden again */
const GOLDEN = ['#5a4a38', '#8f7a56', '#c2a674', '#ecd8a4'].map(hex);
const LICHEN = hex('#a8985c');
const PANE = hex('#2f3a48');

/** Draws the same rectangle on both sides of a vertical axis */
const twin = (c: Canvas, axis: number) => (x: number, y: number, w: number, h: number, color: number) => {
  c.rect(axis - x - w, y, w, h, color);
  c.rect(axis + x, y, w, h, color);
};

/** The Obradoiro front of the cathedral: two baroque towers, the great window between them and the double staircase */
function cathedral(): PropSprite {
  const c = new Canvas(190, 206);
  const [deep, dark, mid, hi] = GOLDEN;
  const m = twin(c, 95);
  const rand = rng(12);
  // Wings with their arcades
  m(66, 122, 28, 62, mid);
  m(66, 119, 28, 3, hi);
  for (let i = 0; i < 4; i++) {
    m(69 + i * 6, 130, 3, 9, PANE);
    m(69 + i * 6, 150, 3, 12, PANE);
  }
  // Towers: square shafts, then tiers that get narrower up to the finial
  m(34, 76, 32, 108, mid);
  m(34, 76, 4, 108, dark);
  m(62, 76, 4, 108, hi);
  m(44, 76, 3, 108, hi);
  m(54, 76, 3, 108, dark);
  for (const y of [84, 106, 128, 150]) {
    m(33, y - 5, 34, 2, hi);
    m(48, y, 5, 11, PANE);
  }
  for (const [x, y, w, h] of [[36, 54, 28, 22], [39, 36, 22, 18], [42, 22, 16, 14]]) {
    m(x, y, w, h, mid);
    m(x - 1, y, w + 2, 2, hi);
    m(x, y + 2, 3, h - 2, dark);
    m(x + w - 3, y + 2, 3, h - 2, hi);
    m(x + w / 2 - 3, y + 5, 6, h - 7, PANE);
    m(x - 2, y - 4, 2, 5, hi);
    m(x + w, y - 4, 2, 5, hi);
  }
  for (let y = 0; y < 9; y++) m(50 - 1 - y * 0.7, 13 + y, 2 + y * 1.4, 1, y % 3 ? mid : LICHEN);
  m(49, 4, 2, 9, hi);
  m(47.5, 7, 5, 1, hi);
  // Centre: great window, columns and the gable with the apostle
  c.rect(61, 78, 68, 106, mid);
  for (const x of [2, 12, 24]) m(x + 5, 80, 3, 100, hi);
  for (const x of [15, 27]) m(x + 5, 80, 2, 100, dark);
  c.rect(82, 92, 26, 42, PANE);
  c.blob(95, 92, 13, 12, [PANE, PANE]);
  for (let x = 84; x < 108; x += 6) c.rect(x, 82, 1, 52, dark);
  for (let y = 88; y < 134; y += 8) c.rect(82, y, 26, 1, dark);
  c.rect(60, 74, 70, 4, hi);
  c.rect(60, 138, 70, 3, hi);
  for (let y = 0; y < 44; y++) {
    const w = 11 + Math.floor(y / 11) * 6;
    c.rect(95 - w, 30 + y, w * 2, 1, y % 11 === 0 ? hi : mid);
  }
  c.rect(89, 42, 12, 20, deep);
  c.rect(93, 47, 5, 13, hi);
  c.rect(94, 44, 3, 3, hi);
  c.rect(94, 20, 2, 11, hi);
  c.rect(91, 23, 8, 2, hi);
  // Doors and double staircase
  m(3, 150, 10, 26, deep);
  for (let i = 0; i < 22; i++) {
    m(4 + i * 2.2, 178 + i, 24, 1, i % 2 ? hi : dark);
    m(0, 178 + i, 4 + i * 2.2, 1, mid);
  }
  c.rect(20, 184, 150, 21, mid);
  for (let i = 0; i < 18; i++) {
    m(2 + i * 3, 186 + i, 16, 2, i % 2 ? hi : dark);
  }
  c.rect(88, 190, 14, 15, deep);
  // Moss and golden lichen on centuries of wet stone
  for (let i = 0; i < 1500; i++) {
    const [x, y] = [(rand() * 190) | 0, (rand() * 206) | 0];
    const old = c.data[y * 190 + x];
    if (old === mid || old === hi) c.set(x, y, rand() < 0.45 ? LICHEN : dark);
  }
  return prop(c.outline(INK), 6.6, 0);
}

/** Town hall: a long arcade and a pediment with the saint on horseback */
function raxoi(): PropSprite {
  const c = new Canvas(170, 74);
  const [deep, dark, mid, hi] = GRANITE;
  c.rect(1, 22, 168, 52, hi);
  c.rect(1, 20, 168, 3, dark);
  for (let x = 4; x < 166; x += 9) {
    c.rect(x, 27, 4, 8, PANE);
    c.rect(x, 40, 4, 9, PANE);
    c.rect(x - 1, 38, 6, 1, mid);
    c.rect(x - 1, 56, 6, 18, deep);
    c.rect(x, 55, 4, 1, deep);
  }
  c.rect(1, 52, 168, 2, mid);
  for (let y = 0; y < 13; y++) c.rect(85 - y * 2, 8 + y, y * 4, 1, y > 11 ? dark : mid);
  c.rect(82, 1, 6, 7, dark);
  c.rect(80, 4, 11, 2, dark);
  for (const x of [22, 148]) for (let y = 0; y < 8; y++) c.rect(x - y * 1.4, 13 + y, y * 2.8, 1, mid);
  return prop(c.outline(INK), 5.4, 0);
}

/** Pilgrims' hospital, now a grand hotel: plain wall, plateresque doorway and one long balcony */
function hostal(): PropSprite {
  const c = new Canvas(160, 62);
  const [deep, dark, mid, hi] = GRANITE;
  for (let y = 0; y < 9; y++) c.rect(4 - y * 0.4, 3 + y, 152 + y * 0.8, 1, hex(y % 3 ? '#b0573f' : '#8c4236'));
  c.rect(1, 12, 158, 50, mid);
  c.rect(1, 12, 158, 2, hi);
  for (let x = 8; x < 152; x += 14) {
    if (x > 64 && x < 92) continue;
    c.rect(x, 20, 6, 9, PANE);
    c.rect(x - 1, 18, 8, 2, hi);
    c.rect(x, 42, 6, 9, PANE);
  }
  c.rect(4, 32, 152, 2, dark);
  for (let x = 4; x < 156; x += 3) c.rect(x, 30, 1, 3, deep);
  c.rect(68, 10, 24, 52, hi);
  for (const x of [70, 75, 84, 89]) c.rect(x, 12, 1, 48, dark);
  c.rect(75, 42, 10, 20, deep);
  c.rect(77, 18, 6, 9, PANE);
  return prop(c.outline(INK), 5, 0);
}

/** Baroque convent church */
function convent(): PropSprite {
  const c = new Canvas(120, 124);
  const [deep, dark, mid, hi] = GRANITE;
  const m = twin(c, 60);
  c.rect(26, 40, 68, 84, mid);
  m(34, 26, 24, 98, mid);
  m(34, 26, 3, 98, dark);
  m(55, 26, 3, 98, hi);
  m(40, 34, 11, 14, PANE);
  m(33, 24, 26, 2, hi);
  for (let y = 0; y < 12; y++) m(46 - y * 0.8, 12 + y, y * 1.6, 1, y % 4 ? mid : LICHEN);
  m(45, 5, 2, 8, hi);
  for (const x of [5, 18, 29]) m(x, 44, 3, 78, hi);
  for (const y of [42, 72, 98]) c.rect(26, y, 68, 2, hi);
  for (let y = 0; y < 16; y++) c.rect(60 - y * 2, 26 + y, y * 4, 1, y > 13 ? hi : mid);
  c.blob(60, 60, 8, 8, [PANE, PANE]);
  c.rect(52, 102, 16, 22, deep);
  m(20, 104, 6, 14, PANE);
  return prop(c.outline(INK), 5.6, 0);
}

/** Food market: granite naves in a row and the clock tower */
function market(): PropSprite {
  const c = new Canvas(150, 74);
  const [deep, dark, mid, hi] = GRANITE;
  for (let k = 0; k < 4; k++) {
    const x = 2 + k * 37;
    for (let y = 0; y < 14; y++) c.rect(x + 17 - y * 1.25, 26 + y, y * 2.5 + 1, 1, hex(y < 2 ? '#8c4236' : '#b0573f'));
    c.rect(x, 40, 35, 34, mid);
    c.rect(x, 40, 35, 2, hi);
    c.rect(x + 11, 50, 13, 24, deep);
    c.blob(x + 17.5, 50, 6, 6, [deep, deep]);
    for (const w of [3, 28]) c.rect(x + w, 48, 4, 10, PANE);
  }
  c.rect(64, 8, 18, 40, hi);
  c.rect(64, 8, 3, 40, dark);
  c.blob(74, 18, 5, 5, [hex('#fff5e0'), hex('#fff5e0')]);
  c.rect(74, 14, 1, 5, INK);
  for (let y = 0; y < 7; y++) c.rect(73 - y * 1.5, 1 + y, y * 3, 1, dark);
  return prop(c.outline(INK), 3.8, 0);
}

/** Granite town house with tiled roof */
function granite(): PropSprite {
  const c = new Canvas(72, 92);
  const [, dark, mid, hi] = GRANITE;
  c.rect(2, 12, 68, 80, mid);
  c.rect(0, 5, 72, 8, hex('#b0573f'));
  for (let x = 0; x < 72; x += 4) c.rect(x, 5, 1, 8, hex('#8c4236'));
  for (const y of [20, 44]) {
    for (let x = 8; x < 60; x += 17) {
      c.rect(x - 1, y - 2, 11, 18, hi);
      c.rect(x, y, 9, 15, hex('#f1efe8'));
      c.rect(x + 1, y + 1, 3, 13, PANE);
      c.rect(x + 5, y + 1, 3, 13, PANE);
    }
    c.rect(4, y + 16, 64, 1, INK);
  }
  // Arcade, to walk under when it rains
  for (let x = 5; x < 62; x += 16) {
    c.rect(x, 72, 12, 20, hex('#4a434a'));
    c.rect(x + 2, 75, 8, 9, hex((x >> 4) % 3 === 1 ? '#8a6a4a' : '#ffd98a'));
    c.rect(x, 70, 12, 2, dark);
  }
  return prop(c.outline(INK), 2.7, 0.4);
}

/** House covered in white glazed balconies, the galerias of every Galician town */
function galeria(): PropSprite {
  const c = new Canvas(72, 98);
  const [deep, dark, mid, hi] = GRANITE;
  for (let y = 0; y < 9; y++) c.rect(5 - y * 0.6, 2 + y, 62 + y * 1.2, 1, hex(y % 3 ? '#b0573f' : '#8c4236'));
  c.rect(2, 11, 68, 87, mid);
  for (const y of [14, 35, 56]) {
    c.rect(5, y, 62, 19, hex('#f7f7f2'));
    for (let x = 7; x < 64; x += 10) {
      c.rect(x, y + 2, 8, 11, hex('#6f8fa8'));
      c.rect(x, y + 2, 8, 3, hex('#c0dae6'));
      c.rect(x + 4, y + 2, 1, 11, hex('#f7f7f2'));
      c.rect(x, y + 7, 8, 1, hex('#f7f7f2'));
      c.rect(x, y + 15, 8, 2, hex('#d5d8d2'));
    }
    c.rect(3, y + 19, 66, 1, dark);
  }
  c.rect(2, 77, 68, 2, hi);
  for (let x = 6; x < 66; x += 21) {
    c.rect(x, 82, 17, 16, deep);
    c.rect(x + 2, 84, 13, 10, hex('#ffd98a'));
    c.rect(x - 1, 80, 19, 4, hex(['#2f6a40', '#b8433c', '#2f5d8c'][((x - 6) / 21) | 0]));
  }
  return prop(c.outline(INK), 2.7, 0.4);
}

/** Stone house on pillars: you can cross the old town without getting wet */
function soportal(): PropSprite {
  const c = new Canvas(72, 90);
  const [deep, dark, mid, hi] = GRANITE;
  const rand = rng(4);
  for (let y = 0; y < 10; y++) c.rect(6 - y * 0.6, 2 + y, 60 + y * 1.2, 1, hex(y % 3 ? '#a8503a' : '#8c4236'));
  c.rect(54, 0, 7, 9, hi);
  c.rect(2, 12, 68, 78, mid);
  for (let y = 14; y < 62; y += 6) for (let x = 3 + ((y / 6) % 2 | 0) * 6; x < 68; x += 12) if (rand() < 0.5) c.rect(x, y, 10, 1, dark);
  for (const y of [18, 40]) {
    for (const x of [9, 30, 51]) {
      c.rect(x - 2, y - 2, 16, 19, hi);
      c.rect(x, y, 12, 15, hex('#2f6a40'));
      c.rect(x + 2, y + 1, 8, 13, PANE);
      c.rect(x + 5, y + 1, 2, 13, hex('#f1efe8'));
    }
  }
  // Iron balcony with geraniums
  c.rect(5, 34, 62, 1, INK);
  for (let x = 5; x < 67; x += 3) c.rect(x, 29, 1, 6, INK);
  for (let x = 7; x < 66; x += 5) if (rand() < 0.7) c.rect(x, 28, 3, 2, hex(rand() < 0.5 ? '#e2473f' : '#ff8fb0'));
  c.rect(2, 61, 68, 3, hi);
  c.rect(2, 64, 68, 26, hex('#3a3440'));
  for (const x of [10, 32, 54]) c.rect(x, 72, 10, 12, hex('#ffc870'));
  for (const x of [2, 23, 45, 65]) {
    c.rect(x, 64, 5, 26, hi);
    c.rect(x + 4, 64, 1, 26, dark);
  }
  c.rect(2, 64, 68, 1, deep);
  return prop(c.outline(INK), 2.7, 0.4);
}

/** The clock tower of the cathedral, on the side of the Quintana */
function berenguela(): PropSprite {
  const c = new Canvas(58, 190);
  const [deep, dark, mid, hi] = GOLDEN;
  c.rect(8, 84, 42, 106, mid);
  c.rect(8, 84, 6, 106, hi);
  c.rect(43, 84, 7, 106, dark);
  c.rect(5, 82, 48, 4, hi);
  c.blob(29, 104, 12, 12, [hex('#efe6d0')]);
  c.blob(29, 104, 9, 9, [hex('#fff9e8')]);
  c.line(29, 104, 29, 97, INK, 1);
  c.line(29, 104, 34, 107, INK, 1);
  for (const y of [130, 158]) c.rect(25, y, 8, 16, PANE);
  c.rect(12, 50, 34, 32, mid);
  c.rect(12, 50, 34, 3, hi);
  for (const x of [17, 34]) {
    c.rect(x, 58, 7, 18, PANE);
    c.rect(x - 1, 56, 9, 2, hi);
  }
  for (const x of [5, 49]) c.rect(x, 70, 4, 13, hi);
  c.rect(18, 28, 22, 22, mid);
  c.rect(26, 33, 6, 13, PANE);
  for (const x of [12, 42]) c.rect(x, 40, 3, 11, hi);
  for (let y = 0; y < 16; y++) c.rect(29 - y * 0.75, 12 + y, 1 + y * 1.5, 1, y % 4 ? mid : LICHEN);
  c.rect(28, 1, 2, 12, hi);
  c.rect(25, 5, 8, 2, hi);
  c.rect(8, 186, 42, 4, deep);
  return prop(c.outline(INK), 6.6, 0);
}

/** Milestone of the Way of St James: the yellow shell on blue, and an arrow */
function shell(): PropSprite {
  const c = new Canvas(30, 60);
  const [, dark, mid, hi] = GRANITE;
  c.rect(4, 4, 22, 55, mid);
  c.rect(4, 4, 4, 55, hi);
  c.rect(22, 4, 4, 55, dark);
  c.rect(6, 8, 18, 18, hex('#1f4fa8'));
  for (let k = -3; k <= 3; k++) c.line(10, 17, 21, 17 + k * 2.2, hex('#ffd23f'), 1);
  c.rect(8, 16, 3, 3, hex('#ffd23f'));
  c.rect(9, 34, 10, 3, hex('#ffd23f'));
  for (let k = 0; k < 5; k++) c.rect(16 + k, 31 + k, 2, 9 - k * 2, hex('#ffd23f'));
  return prop(c.outline(INK), 1.7, 0.1);
}

/** The two Marias, who walked the Alameda every day at two o'clock */
function marias(): PropSprite {
  const c = new Canvas(46, 54);
  c.rect(4, 48, 38, 6, GRANITE[2]);
  const lady = (x: number, coat: string, skirt: string, scarf: string, dir: number) => {
    c.rect(x - 1, 40, 2, 8, hex('#e8b48c'));
    c.rect(x + 3, 40, 2, 8, hex('#e8b48c'));
    c.rect(x - 4, 30, 13, 11, hex(skirt));
    c.rect(x - 3, 17, 11, 14, hex(coat));
    c.rect(x - 1, 8, 7, 8, hex('#f0c8a4'));
    c.rect(x - 2, 5, 9, 4, hex('#3a2a2a'));
    c.rect(x - 2, 15, 9, 3, hex(scarf));
    c.set(x + 1, 11, INK);
    c.set(x + 4, 11, INK);
    c.rect(x + 1, 14, 3, 1, hex('#d8232a'));
    c.line(x + (dir > 0 ? 8 : -4), 19, x + (dir > 0 ? 15 : -11), 11, hex(coat), 3);
  };
  lady(13, '#d8232a', '#2f9458', '#ffd23f', -1);
  lady(28, '#3f8cf0', '#e0569a', '#f7f3e3', 1);
  return prop(c.outline(INK), 2.4, 0.15);
}

/** Pilgrims on their last kilometre, with staff, rucksack and raincoat */
function pilgrims(): PropSprite {
  const c = new Canvas(58, 48);
  [['#e2473f', '#2f78c9'], ['#ffd23f', '#2f9458'], ['#3f8cf0', '#e08a3a']].forEach(([cape, bag], i) => {
    const x = 9 + i * 18;
    const y = i % 2 ? 2 : 0;
    c.rect(x - 1, 36 + y, 3, 10 - y, hex('#4b3f5e'));
    c.rect(x + 4, 36 + y, 3, 10 - y, hex('#4b3f5e'));
    c.rect(x - 7, 17 + y, 6, 14, hex(bag));
    for (let k = 0; k < 20; k++) c.rect(x + 1 - k * 0.22, 17 + k + y, 5 + k * 0.35, 1, hex(cape));
    c.rect(x, 9 + y, 6, 7, hex('#e8b48c'));
    c.rect(x - 2, 7 + y, 10, 3, hex('#7a5a3c'));
    c.rect(x + 1, 4 + y, 5, 3, hex('#7a5a3c'));
    c.rect(x + 10, 8 + y, 1, 38 - y, hex('#8a5b45'));
    c.rect(x + 1, 22 + y, 3, 3, hex('#fff5e0'));
  });
  return prop(c.outline(INK), 1.7, 0);
}

function cruceiro(): PropSprite {
  const c = new Canvas(36, 88);
  const [, dark, mid, hi] = GRANITE;
  for (let i = 0; i < 3; i++) c.rect(2 + i * 4, 82 - i * 5, 32 - i * 8, 5, i % 2 ? hi : mid);
  c.rect(16, 26, 5, 46, mid);
  c.rect(19, 26, 2, 46, dark);
  c.rect(13, 22, 11, 5, hi);
  c.rect(17, 2, 3, 20, hi);
  c.rect(10, 8, 17, 3, hi);
  c.rect(17, 9, 3, 8, dark);
  return prop(c.outline(INK), 2.1, 0.12);
}

/** Granary on stilts */
function horreo(): PropSprite {
  const c = new Canvas(92, 56);
  const [, dark, mid, hi] = GRANITE;
  for (const x of [10, 32, 55, 77]) {
    c.rect(x, 38, 6, 17, mid);
    c.rect(x - 3, 35, 12, 3, hi);
  }
  c.rect(4, 14, 84, 21, mid);
  for (let x = 9; x < 86; x += 3) c.rect(x, 17, 1, 15, hex('#5f3d35'));
  for (const x of [4, 29, 54, 84]) c.rect(x, 14, 4, 21, hi);
  for (let y = 0; y < 9; y++) c.rect(9 - y, 6 + y, 74 + y * 2, 1, hex(y % 3 ? '#b0573f' : '#8c4236'));
  c.rect(8, 0, 2, 7, dark);
  c.rect(6, 2, 6, 2, dark);
  c.rect(82, 0, 2, 7, dark);
  return prop(c.outline(INK), 2.4, 0.3);
}

// ---- Barcelona ----

const SAND = ['#8f6f55', '#b8936c', '#dcb98a', '#f3dcb0'].map(hex);
const TILE = ['#8c4236', '#b0573f'].map(hex);

/** Palau Nacional, at the top of the stairs of Montjuic */
function mnac(): PropSprite {
  const c = new Canvas(230, 128);
  const [deep, dark, mid, hi] = SAND;
  const m = twin(c, 115);
  m(22, 62, 88, 44, mid);
  m(22, 60, 88, 3, hi);
  for (let i = 0; i < 8; i++) {
    m(28 + i * 10, 68, 4, 9, PANE);
    m(27 + i * 10, 84, 6, 16, deep);
  }
  // Four corner towers
  for (const x of [32, 92]) {
    m(x, 34, 14, 72, mid);
    m(x, 34, 3, 72, dark);
    m(x - 1, 32, 16, 3, hi);
    m(x + 2, 20, 10, 12, mid);
    m(x + 5, 23, 4, 9, PANE);
    for (let y = 0; y < 7; y++) m(x + 7 - y, 13 + y, y * 2, 1, TILE[y % 2]);
  }
  c.rect(85, 48, 60, 58, hi);
  c.rect(85, 46, 60, 3, dark);
  for (const x of [4, 12, 20]) m(x, 56, 5, 50, mid);
  c.rect(105, 76, 20, 30, deep);
  // The great dome
  c.rect(93, 34, 44, 13, mid);
  for (let x = 95; x < 136; x += 6) c.rect(x, 37, 3, 8, PANE);
  for (let y = 0; y < 21; y++) {
    const w = Math.round(Math.sqrt(1 - ((20 - y) / 21) ** 2) * 22);
    c.rect(115 - w, 13 + y, w * 2, 1, hex('#8d9a86'));
    c.rect(115 - w, 13 + y, w, 1, hex('#a9b49c'));
  }
  c.rect(112, 5, 6, 9, hi);
  c.rect(114, 0, 2, 6, dark);
  // Stairs down to the fountains
  for (let i = 0; i < 22; i++) c.rect(70 - i * 2, 106 + i, 90 + i * 4, 1, i % 3 ? hi : dark);
  return prop(c.outline(INK), 7.5, 0);
}

/** Olympic stadium: the façade from 1929 */
function estadi(): PropSprite {
  const c = new Canvas(210, 82);
  const [deep, dark, mid, hi] = SAND;
  const m = twin(c, 105);
  c.rect(1, 34, 208, 48, hi);
  c.rect(1, 32, 208, 3, dark);
  for (let x = 6; x < 204; x += 11) {
    c.rect(x, 40, 5, 8, PANE);
    c.rect(x - 1, 60, 7, 22, deep);
    c.blob(x + 2.5, 60, 3.5, 4, [deep, deep]);
  }
  c.rect(1, 53, 208, 2, mid);
  m(18, 10, 16, 72, mid);
  m(18, 10, 3, 72, dark);
  m(17, 8, 18, 3, hi);
  m(23, 16, 6, 12, PANE);
  for (let y = 0; y < 7; y++) m(26 - y, 1 + y, y * 2, 1, dark);
  c.rect(87, 26, 36, 56, mid);
  c.rect(96, 48, 18, 34, deep);
  c.blob(105, 48, 9, 9, [deep, deep]);
  for (let i = 0; i < 5; i++) c.blob(93 + i * 6, i % 2 ? 36 : 32, 3, 3, [hex(['#3f8cf0', '#ffd23f', '#26232e', '#2f9458', '#e2473f'][i]), hex(['#3f8cf0', '#ffd23f', '#26232e', '#2f9458', '#e2473f'][i])]);
  for (const x of [50, 75, 98]) {
    m(x, 14, 1, 20, dark);
    m(x + 1, 14, 9, 6, hex(x === 75 ? '#ffd23f' : '#e2473f'));
  }
  return prop(c.outline(INK), 5, 0);
}

/** White telecommunications tower: an athlete holding up the torch */
function calatrava(): PropSprite {
  const c = new Canvas(80, 210);
  const [w, g, d] = ['#ffffff', '#cdd3e2', '#8f96ad'].map(hex);
  c.line(34, 200, 46, 70, g, 8);
  c.line(32, 200, 44, 70, w, 4);
  for (let a = -0.4; a < Math.PI + 0.7; a += 0.012) {
    const t = 3 + Math.sin(Math.max(0, Math.min(Math.PI, a))) * 6;
    c.rect(44 + Math.cos(a) * 27 - t / 2, 74 + Math.sin(a) * 27 - t / 2, t, t, a < 1.4 ? g : w);
  }
  c.line(44, 78, 52, 4, w, 3);
  c.line(47, 78, 54, 4, d, 1);
  for (let i = 0; i < 9; i++) c.rect(12 + i, 200 + i, 50 - i * 2, 1, i ? g : w);
  return prop(c.outline(INK), 5.4, 0);
}

/** Olympic sports hall: a turtle shell with skylights */
function santjordi(): PropSprite {
  const c = new Canvas(170, 60);
  for (let y = 0; y < 34; y++) {
    const w = Math.sqrt(1 - ((33 - y) / 34) ** 2) * 78;
    c.rect(85 - w, 6 + y, w * 2, 1, hex(y % 6 ? '#8b93a6' : '#6b7288'));
    c.rect(85 - w, 6 + y, w * 0.7, 1, hex(y % 6 ? '#a8b0c2' : '#8b93a6'));
  }
  for (const x of [45, 65, 85, 105, 125]) c.rect(x - 3, 16 + Math.abs(x - 85) * 0.14, 6, 3, hex('#e8f4ff'));
  c.rect(2, 38, 166, 22, hex('#e9e2d2'));
  for (let x = 6; x < 164; x += 8) c.rect(x, 43, 4, 13, PANE);
  c.rect(2, 38, 166, 2, hex('#b0573f'));
  return prop(c.outline(INK), 5.6, 0);
}

/** Magic fountain, in the middle of its show */
function fontmagica(): PropSprite {
  const c = new Canvas(130, 84);
  const jet = (x: number, h: number, w: number, tone: string) => {
    for (let y = 0; y < h; y++) {
      const s = w * (0.35 + (1 - y / h) * 0.25 + (y > h * 0.75 ? 0.6 : 0));
      c.rect(x - s, 70 - y, s * 2, 1, mix(hex('#ffffff'), hex(tone), (y % 5) / 7));
    }
  };
  for (const [x, h, w, tone] of [[65, 66, 7, '#f59ad0'], [48, 46, 4, '#8fc3ff'], [82, 46, 4, '#8fc3ff'], [33, 32, 4, '#ffd98a'], [97, 32, 4, '#ffd98a'], [20, 20, 3, '#9af0d8'], [110, 20, 3, '#9af0d8']] as const) jet(x, h, w, tone);
  c.rect(6, 70, 118, 5, hex('#8fd3f0'));
  c.rect(2, 74, 126, 9, SAND[2]);
  c.rect(2, 74, 126, 2, SAND[3]);
  return prop(c, 3, 0);
}

/** One of the two Venetian towers of Plaza de Espana */
function venecia(): PropSprite {
  const c = new Canvas(34, 170);
  const [, dark, mid, hi] = SAND;
  c.rect(7, 44, 20, 126, hex('#b0573f'));
  c.rect(7, 44, 4, 126, hex('#8c4236'));
  for (const x of [12, 17, 22]) c.rect(x, 50, 2, 96, hex('#c97050'));
  c.rect(5, 146, 24, 24, mid);
  c.rect(5, 40, 24, 5, hi);
  c.rect(8, 24, 18, 16, hi);
  for (const x of [10, 15, 20]) c.rect(x, 27, 3, 13, PANE);
  c.rect(6, 21, 22, 3, dark);
  for (let y = 0; y < 20; y++) c.rect(17 - y * 0.45, 1 + y, y * 0.9, 1, hex(y % 3 ? '#7f9a86' : '#5f7a6c'));
  return prop(c.outline(INK), 4.6, 0);
}

/** Gate of the Poble Espanyol, copied from the walls of Avila */
function pobleesp(): PropSprite {
  const c = new Canvas(150, 84);
  const [deep, dark, mid, hi] = SAND;
  const rand = rng(8);
  const m = twin(c, 75);
  c.rect(2, 34, 146, 50, mid);
  for (let x = 2; x < 148; x += 8) c.rect(x, 29, 5, 6, mid);
  m(16, 10, 28, 74, mid);
  m(16, 10, 6, 74, dark);
  m(36, 10, 6, 74, hi);
  for (let x = 17; x < 44; x += 7) m(x, 4, 4, 7, mid);
  c.rect(59, 22, 32, 62, dark);
  c.blob(75, 52, 11, 11, [deep, deep]);
  c.rect(64, 52, 22, 32, deep);
  for (const x of [59, 67, 75, 84]) c.rect(x, 17, 5, 6, dark);
  for (let i = 0; i < 900; i++) {
    const [x, y] = [(rand() * 150) | 0, (rand() * 84) | 0];
    if (c.data[y * 150 + x] === mid) c.set(x, y, rand() < 0.5 ? dark : hi);
  }
  return prop(c.outline(INK), 4.6, 0);
}

/** Eixample block: iron balconies, shutters and a shop at street level */
function eixample(wall: string, trim: string): PropSprite {
  const c = new Canvas(72, 118);
  const a = hex(wall);
  c.rect(2, 10, 68, 108, a);
  c.rect(0, 6, 72, 5, hex(trim));
  for (let x = 8; x < 66; x += 14) c.blob(x + 4, 6, 5, 5, [hex(trim), hex(trim)]);
  for (let f = 0; f < 5; f++) {
    const y = 16 + f * 16;
    for (let x = 8; x < 60; x += 15) {
      c.rect(x - 1, y - 1, 12, 13, hex(trim));
      c.rect(x, y, 10, 12, hex('#4f7a5c'));
      c.rect(x + 3, y, 4, 12, PANE);
      c.rect(x - 2, y + 7, 14, 1, INK);
      for (let k = -2; k < 12; k += 2) c.rect(x + k, y + 8, 1, 4, INK);
    }
    c.rect(2, y + 13, 68, 1, mix(a, INK, 0.3));
  }
  c.rect(2, 97, 68, 21, mix(a, INK, 0.25));
  for (let x = 6; x < 60; x += 22) {
    c.rect(x, 101, 17, 17, PANE);
    for (let k = 0; k < 17; k++) c.rect(x + k, 99, 1, 4, hex((k >> 1) % 2 ? '#fff5e0' : '#e2473f'));
  }
  return prop(c.outline(INK), 2.6, 0.4);
}

// ---- Porto ----

/** Narrow house covered in glazed tiles */
function azulejo(tile: string, dots: string, frame: string): PropSprite {
  const c = new Canvas(50, 100);
  c.rect(2, 12, 46, 88, hex(tile));
  for (let y = 14; y < 78; y += 3) for (let x = 3 + ((y / 3) % 2) * 2; x < 47; x += 4) c.rect(x, y, 2, 1, hex(dots));
  c.rect(0, 6, 50, 6, hex('#b0573f'));
  for (let x = 0; x < 50; x += 4) c.rect(x, 6, 1, 6, hex('#8c4236'));
  c.rect(0, 11, 50, 2, GRANITE[3]);
  for (let f = 0; f < 3; f++) {
    for (const x of [7, 20, 33]) {
      const y = 18 + f * 20;
      c.rect(x - 1, y - 1, 12, 16, GRANITE[3]);
      c.rect(x + 1, y + 1, 8, 14, hex(frame));
      c.rect(x + 2, y + 2, 2, 12, PANE);
      c.rect(x + 6, y + 2, 2, 12, PANE);
    }
    c.rect(4, 33 + f * 20, 42, 1, INK);
    for (let x = 4; x < 46; x += 2) c.rect(x, 29 + f * 20, 1, 4, INK);
  }
  c.rect(2, 78, 46, 22, GRANITE[2]);
  c.rect(6, 82, 14, 18, hex(frame));
  c.rect(8, 84, 10, 8, PANE);
  c.rect(26, 82, 18, 18, PANE);
  c.rect(25, 80, 20, 4, hex('#e2473f'));
  return prop(c.outline(INK), 2.7, 0.4);
}

/** The Cheese Castle, a small fort on the rocks */
function queijo(): PropSprite {
  const c = new Canvas(150, 56);
  const [deep, dark, mid, hi] = GRANITE;
  const rand = rng(5);
  for (let y = 0; y < 34; y++) c.rect(12 - y * 0.25, 18 + y, 126 + y * 0.5, 1, y === 7 || y === 8 ? hi : mid);
  for (let x = 14; x < 136; x += 12) c.rect(x, 13, 7, 6, mid);
  for (const x of [10, 74, 132]) {
    c.rect(x - 4, 8, 9, 14, hi);
    c.rect(x - 1, 12, 3, 5, PANE);
    for (let y = 0; y < 6; y++) c.rect(x - y * 0.9, 2 + y, y * 1.8, 1, dark);
  }
  c.rect(96, 34, 11, 18, deep);
  for (let i = 0; i < 40; i++) c.blob(rand() * 150, 52 + rand() * 4, 6, 4, [deep, dark]);
  c.rect(74, 0, 1, 3, dark);
  return prop(c.outline(INK), 4.4, 0);
}

/** The sea anemone: a fisherman's net the size of a roundabout, hanging in the wind */
function anemona(): PropSprite {
  const c = new Canvas(170, 150);
  for (const [x0, x1] of [[20, 34], [150, 138], [92, 88]]) c.line(x0, 149, x1, 20, hex('#e8e8f0'), 3);
  const [red, white] = [hex('#e2473f'), hex('#fff5e0')];
  for (let k = 0; k < 7; k++) {
    const [rx, y0] = [66 - k * 5.5, 26 + k * 11];
    for (let a = 0; a < Math.PI * 2; a += 0.012) {
      const y = y0 + Math.sin(a) * (15 - k) + Math.sin(a * 5 + k) * 2;
      c.rect(86 + Math.cos(a) * rx, y, 1, k < 2 ? 3 : 2, k % 2 ? white : red);
    }
  }
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    c.line(86 + Math.cos(a) * 66, 26 + Math.sin(a) * 15, 86 + Math.cos(a + 0.35) * 33, 92 + Math.sin(a) * 9, i % 2 ? red : white, 1);
  }
  return prop(c, 4.6, 0);
}

/** Old tram, the one that rattles down to the sea */
function tram(): PropSprite {
  const c = new Canvas(104, 54);
  c.rect(3, 26, 98, 18, hex('#a8432f'));
  c.rect(3, 10, 98, 17, hex('#f3dfae'));
  c.rect(1, 6, 102, 5, hex('#d9c08a'));
  c.rect(12, 3, 80, 3, hex('#8a7a5c'));
  for (let x = 8; x < 94; x += 12) {
    c.rect(x, 13, 9, 11, PANE);
    c.rect(x, 13, 9, 2, hex('#8fc3e8'));
  }
  c.rect(3, 31, 98, 2, hex('#ffd23f'));
  c.rect(16, 44, 72, 4, INK);
  for (const x of [28, 40, 64, 76]) c.blob(x, 48, 5, 5, [INK, GRANITE[1]]);
  return prop(c.outline(INK), 2.3, 0);
}

export function makeProps(def: TrackDef): Record<string, PropSprite> {
  const t = def.theme;
  const leaves = t.foliage.map(hex);
  const dusk = !!t.dusk;
  const [a0, a1, a2] = def.ads;
  const make: Record<string, () => PropSprite> = {
    palm, pine: () => pine(leaves), cypress: () => cypress(leaves), bush: () => bush(leaves), rock: () => rock(t.rock.map(hex)), plane, tyres, hangar,
    tree: () => tree(leaves), sakura: () => tree(r('#a8587c', '#d9809f', '#f5b0c4', '#ffe0e6')), stand: () => stand(def.tempo), torii,
    flats: () => flats('#f0c08a', 70, 120), flats2: () => flats('#f3dcc0', 92, 92),
    house: () => house(dusk), tower: () => tower(3, '#3a2c74', 56, 128), tower2: () => tower(6, '#54307c', 72, 92),
    ...THEMED, soportal, berenguela, shell,
    balloon: () => balloon('#e2473f', '#ffd23f'), balloon2: () => balloon('#3f8cf0', '#f7f3e3'), windsock, pagoda, windmill, bull, vending,
    camper: () => camper('#e2473f'), camper2: () => camper('#2f8f8a'), cabin: () => cabin(dusk || !!t.night),
    fachwerk: () => fachwerk('#f7efe0'), fachwerk2: () => fachwerk('#efc98a'),
    neon, kiosk, wheel, arch, footbridge: () => footbridge(a0), pits, yacht, casino, castle, control, lantern,
    cathedral, raxoi, hostal, convent, market, granite, galeria, marias, pilgrims, cruceiro, horreo,
    mnac, estadi, calatrava, santjordi, fontmagica, venecia, pobleesp, queijo, anemona, tram,
    eixample: () => eixample('#e8c48c', '#f7ecd2'),
    eixample2: () => eixample('#d99a7a', '#f3dcb0'),
    azulejo: () => azulejo('#5f8fd0', '#e6eefc', '#f7f3e3'),
    azulejo2: () => azulejo('#e0b04a', '#fff1c4', '#2f6a40'),
  };
  const out: Record<string, PropSprite> = {
    lampL: lamp(1), lampR: lamp(-1), arrowL: arrow(-1), arrowR: arrow(1), gantry: gantry(),
    ad0: billboard(a0, '#e2473f', '#fff5e0'), ad1: billboard(a1, '#2f78c9', '#ffd23f'), ad2: billboard(a2, '#2a2140', '#6ff3ee'),
  };
  // Only draw what this track uses
  for (const name of new Set([...def.props, ...(def.stands ? ['stand'] : []), ...(def.pits ? ['pits'] : []), ...(def.coast ? ['yacht', 'palm'] : []), ...(def.sights ?? []).map((s) => s[0]), ...(def.zones ?? []).flatMap((z) => [...z.props, ...(z.row ?? [])]), ...(def.span?.cables ? ['tower-bridge'] : [])])) out[name] = make[name]();
  return out;
}

const W = 1024;
const H = 140;
/** Rows of the finished sky */
const SKY = 240;

/** Mountain line that wraps around seamlessly */
function ridge(x: number, a: number, s: number): number {
  const p = (x / W) * Math.PI * 2;
  return a * (0.5 + 0.22 * Math.sin(p * 3 + s) + 0.16 * Math.sin(p * 7 + s * 2) + 0.1 * Math.sin(p * 17 + s) + 0.05 * Math.sin(p * 41) + 0.025 * Math.sin(p * 97 + s));
}

function hills(c: Canvas, r: Ridge): void {
  const tones = smooth([mix(hex(r.low), 0xff3a1a2a, 0.22), hex(r.low), hex(r.top), mix(hex(r.top), 0xffe0f0ff, 0.3)], 4);
  const rand = rng(r.seed);
  const last = tones.length - 1;
  for (let x = 0; x < W; x++) {
    const h = ridge(x, r.height, r.seed);
    for (let y = 0; y < h; y++) {
      // Slopes facing the sun are lighter; folds run down the mountain
      const fold = ridge(x + 5 + (h - y) * 0.35, r.height, r.seed) - ridge(x - 1 + (h - y) * 0.35, r.height, r.seed);
      const k = 0.3 + (y / h) * 0.3 + Math.max(-0.3, Math.min(0.3, (fold / r.height) * 3.2)) + (rand() - 0.5) * 0.12 + (bayer(x, y) - 0.5) * 0.08;
      c.set(x, H - 1 - y, tones[Math.max(0, Math.min(last, Math.round(k * last)))]);
    }
  }
}

function city(c: Canvas, max: number, body: string, chance: number, rand: () => number, lit: string[]): void {
  for (let x = 0; x < W; ) {
    const w = 14 + ((rand() * 22) | 0);
    const h = max * (0.35 + rand() * 0.65);
    c.rect(x, H - h, Math.min(w, W - x), h, hex(body));
    for (let y = H - h + 4; y < H; y += 5) {
      for (let i = 3; i < w - 3; i += 4) {
        if (rand() < chance) c.rect(x + i, y, 2, 2, hex(lit[(rand() * lit.length) | 0]));
      }
    }
    x += w;
  }
}

function fuji(c: Canvas): void {
  for (let y = 0; y < 100; y++) {
    const w = 8 + (y / 100) ** 1.5 * 150;
    for (let x = -w; x < w; x++) {
      const snow = y < 24 + Math.sin(x * 0.6) * 5;
      c.set(560 + x, 40 + y, hex(snow ? (x < 0 ? '#e6ecff' : '#aab6dc') : x < 0 ? '#40548f' : '#334478'));
    }
  }
}

/** Everything beyond the terrain, all the way round: 1024 columns = 360 degrees, horizon on the bottom row */
export function makeSky(def: TrackDef): Canvas {
  const t = def.theme;
  const cols = smooth(t.sky.map(hex).reverse(), 5);
  const sky = new Canvas(W, SKY);
  for (let y = 0; y < SKY; y++) {
    for (let x = 0; x < W; x++) {
      const up = SKY - 1 - y;
      const p = Math.max(0, Math.min(0.999, up / 170)) * (cols.length - 1);
      const i = Math.floor(p);
      sky.set(x, y, p - i > bayer(x, up) ? cols[i + 1] : cols[i]);
    }
  }
  const far = new Canvas(W, H);
  const mid = new Canvas(W, H);
  const rand = rng(def.tempo);

  if (t.stars) for (let i = 0; i < 160; i++) far.set(rand() * W, rand() * 95, hex(rand() < 0.3 ? '#ffffff' : '#a99be0'));
  if (t.moon) {
    far.blob(300, 34, 15, 15, r('#d8c9e8', '#f6ecf4', '#fff9ee'));
    far.blob(306, 30, 3, 3, r('#d8c9e8'));
    far.blob(295, 40, 4, 3, r('#d8c9e8'));
  }
  if (t.sun) {
    for (let y = -30; y <= 30; y++) {
      if (y > 4 && y % 6 < (y > 18 ? 3 : 2)) continue;
      const w = Math.sqrt(900 - y * y);
      for (let x = -w; x <= w; x++) far.set(512 + x, 82 + y, hex(y < -8 ? '#fff0b0' : y < 8 ? '#ffd97a' : '#ff9f5c'));
    }
    if (t.twin) far.blob(566, 58, 15, 15, r('#ff8a4a', '#ffb060', '#ffe0a0'));
  }
  if (t.clouds) {
    const cloud = t.clouds.colors.map(hex);
    for (let i = 0; i < 11; i++) {
      const x = 40 + i * 90 + rand() * 40;
      const y = 14 + rand() * 48;
      const s = 6 + rand() * 7;
      if (t.clouds.streaks) {
        for (let k = 0; k < 4; k++) far.rect(x + rand() * 20 - 10, y + k * 3, 30 + rand() * 50, 2, cloud[k % 3]);
      } else {
        for (const [dx, k] of [[-1.5, 0.6], [1.5, 0.7], [0, 1]]) far.blob(x + dx * s, y + (1 - k) * s * 0.6, s * 1.4 * k, s * 0.8 * k, cloud);
        far.rect(x - 3 * s, y + s * 0.55, 6 * s, s, 0);
      }
    }
  }
  if (t.fuji) fuji(far);
  if (t.far) hills(far, t.far);
  if (t.city) {
    city(far, t.city.low ? 34 : 66, t.city.far, 0.14, rand, t.city.lit);
    city(mid, t.city.low ? 20 : 44, t.city.mid, 0.26, rand, t.city.lit);
  }
  if (t.sea) {
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < W; x++) {
        far.set(x, H - 1 - y, hex(rand() < 0.05 ? '#ffffff' : y > 10 ? '#7fd6ea' : (y + (x >> 4)) % 3 ? '#2f9fd0' : '#45b4dc'));
      }
    }
    for (const x of [140, 260, 420, 610, 700, 930]) {
      for (let k = 0; k < 12; k++) far.rect(x, H - 22 + k, 1 + k * 0.6, 1, hex('#ffffff'));
      far.rect(x - 4, H - 10, 14, 2, hex('#e2473f'));
    }
  }
  if (t.mid) hills(mid, t.mid);
  for (const layer of [far, mid]) layer.data.forEach((c, i) => c && (sky.data[i + W * (SKY - H)] = c));
  return sky;
}
