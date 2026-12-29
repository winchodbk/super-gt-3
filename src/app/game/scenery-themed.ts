/** Scenery of the tracks that feel like a film or a game: a neon beach, a desert canyon, a small town and a city of hills. */
import { Canvas, hex, mix, rng, textWidth } from './pixels';
import type { PropSprite } from './scenery';

const INK = hex('#1a1426');
const prop = (c: Canvas, k: number, hit: number): PropSprite => ({ w: c.w, h: c.h, data: c.data, k, hit });
const centred = (c: Canvas, t: string, x: number, y: number, color: string, k = 1) => c.text(t, x - (textWidth(t, k) >> 1), y, hex(color), k);

// ---- Neon beach ----

/** Art deco hotel: pastel wall, rounded eyebrows over the windows, a fin with the name and neon everywhere */
function deco(wall: string, trim: string, neon: string, name: string, h: number): PropSprite {
  const c = new Canvas(84, h);
  const a = hex(wall);
  c.rect(2, 16, 80, h - 16, a);
  c.rect(2, 13, 80, 3, hex(trim));
  // Stepped parapet and the central fin
  for (let k = 0; k < 3; k++) c.rect(26 + k * 5, 11 - k * 3, 32 - k * 10, 6 + k * 3, hex(k % 2 ? trim : wall));
  for (let y = 24, f = 0; y < h - 34; y += 17, f++) {
    for (const x of [7, 21, 53, 67]) {
      const lit = (x + f * 5) % 3 === 0;
      c.rect(x, y, 10, 10, hex('#fff5e8'));
      c.rect(x + 1, y + 1, 8, 8, hex(lit ? '#ffd98a' : '#46668c'));
      c.rect(x + 5, y + 1, 1, 8, hex('#fff5e8'));
    }
    c.rect(3, y - 4, 29, 2, hex(trim));
    c.rect(52, y - 4, 29, 2, hex(trim));
    c.rect(3, y + 13, 78, 1, mix(a, hex('#6a4a86'), 0.3));
  }
  c.rect(35, 5, 14, h - 34, mix(a, hex('#ffffff'), 0.35));
  c.rect(34, 5, 1, h - 34, hex(neon));
  c.rect(49, 5, 1, h - 34, hex(neon));
  [...name].forEach((ch, i) => c.text(ch, 39, 14 + i * 12, hex(neon), 2));
  // Porch with its awning and a warm lobby
  c.rect(2, h - 26, 80, 26, mix(a, hex('#4a3a70'), 0.45));
  c.rect(6, h - 20, 72, 20, hex('#ffd98a'));
  for (let x = 6; x < 78; x += 12) c.rect(x, h - 20, 2, 20, hex('#fff5e8'));
  c.rect(36, h - 16, 12, 16, hex('#6a4a5c'));
  c.rect(0, h - 27, 84, 5, hex(trim));
  c.rect(0, h - 23, 84, 1, hex(neon));
  return prop(c.outline(INK), 2.7, 0.4);
}

function lifeguard(): PropSprite {
  const c = new Canvas(56, 58);
  for (const x of [10, 26, 42]) c.rect(x, 36, 3, 21, hex('#f7efe0'));
  c.line(8, 56, 20, 36, hex('#f7efe0'), 2);
  c.rect(6, 32, 44, 5, hex('#ff8fb0'));
  c.rect(12, 14, 30, 19, hex('#6fe0d6'));
  c.rect(16, 18, 10, 9, hex('#35506e'));
  c.rect(30, 18, 8, 15, hex('#f7efe0'));
  for (let y = 0; y < 8; y++) c.rect(17 - y * 1.3, 6 + y, 20 + y * 2.6, 1, hex(y < 5 ? '#ffd23f' : '#ff8a3d'));
  c.rect(46, 4, 1, 28, hex('#8b90a6'));
  c.rect(47, 5, 7, 5, hex('#e2473f'));
  return prop(c.outline(INK), 2.4, 0.3);
}

function parasol(): PropSprite {
  const c = new Canvas(74, 36);
  [['#ff5f8f', '#fff5e8'], ['#43c7c0', '#fff5e8'], ['#ffce3a', '#ff7a4a']].forEach(([a, b], i) => {
    const x = 13 + i * 24;
    c.rect(x, 12, 1, 22, hex('#c9ccd6'));
    for (let y = 0; y < 9; y++) for (let k = -y * 1.35; k <= y * 1.35; k++) c.set(x + k, 5 + y + (i % 2), hex(Math.floor((k + 40) / 4) % 2 ? a : b));
    c.rect(x + 3, 30, 9, 2, hex(b));
    c.rect(x + 10, 26, 2, 5, hex(b));
  });
  return prop(c.outline(INK), 1.7, 0);
}

// ---- Desert canyon ----

const STONE = ['#7a4632', '#a8663f', '#cf8f55', '#efc07c'].map(hex);

function layered(c: Canvas, x: number, y: number, w: number, h: number, rand: () => number): void {
  for (let j = 0; j < h; j++) {
    const wob = Math.sin(j * 0.45) * 1.6 + Math.sin(j * 0.17 + x) * 2.4;
    const band = (j >> 2) % 3;
    for (let i = 0; i < w + wob; i++) {
      const t = i / w;
      const tone = t < 0.3 ? 3 : t < 0.62 ? 2 : t < 0.86 ? 1 : 0;
      c.set(x + i - wob / 2, y + j, rand() < 0.1 ? STONE[Math.max(0, tone - 1)] : mix(STONE[tone], STONE[1], band === 0 ? 0.3 : 0));
    }
  }
}

/** Needle of rock that the wind has been working on */
function spire(): PropSprite {
  const c = new Canvas(60, 140);
  const rand = rng(6);
  layered(c, 4, 96, 50, 44, rand);
  layered(c, 13, 44, 32, 56, rand);
  layered(c, 9, 20, 40, 26, rand);
  layered(c, 17, 8, 22, 14, rand);
  return prop(c.outline(INK), 3.4, 0.45);
}

/** Natural bridge over the road */
function rockarch(): PropSprite {
  const c = new Canvas(250, 160);
  const rand = rng(8);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 250; x++) {
      const outer = Math.hypot((x - 125) / (124 + Math.sin(y * 0.21) * 3), (y - 160) / (152 + Math.sin(x * 0.09) * 8));
      const inner = Math.hypot((x - 122) / (88 + Math.sin(y * 0.3) * 3), (y - 160) / (104 + Math.sin(x * 0.13) * 4));
      if (outer > 1 || inner < 1) continue;
      const light = 0.55 - (x - 125) / 420 + (1 - outer) * -0.5 + (rand() - 0.5) * 0.12 - (((y + x * 0.06) | 0) % 13 < 3 ? 0.22 : 0);
      c.set(x, y, STONE[Math.max(0, Math.min(3, Math.floor(light * 4 + 0.6)))]);
    }
  }
  return prop(c.outline(INK), 2.2, 0);
}

/** Adobe house with a dome, half buried to keep cool */
function dome(tall: boolean): PropSprite {
  const c = new Canvas(92, 58);
  const adobe = ['#a87c58', '#d3a878', '#efd0a0', '#fff0d0'].map(hex);
  c.blob(40, 30, 28, 26, adobe, 0.05, rng(3));
  c.rect(4, 32, 84, 26, adobe[2]);
  c.rect(60, 32, 28, 26, adobe[1]);
  c.rect(4, 31, 84, 2, adobe[3]);
  if (tall) {
    c.rect(66, 14, 18, 20, adobe[2]);
    c.blob(75, 14, 9, 9, adobe);
    c.rect(72, 18, 5, 6, hex('#4a2f38'));
  }
  c.blob(36, 48, 9, 11, [hex('#4a2f38')]);
  c.rect(27, 48, 19, 10, hex('#4a2f38'));
  c.rect(33, 50, 7, 8, hex('#ffc060'));
  for (const x of [11, 54, 76]) c.rect(x, 40, 6, 6, hex('#4a2f38'));
  c.rect(4, 55, 84, 3, adobe[1]);
  return prop(c.outline(INK), 3, 0.45);
}

/** Water is precious here: a machine that squeezes it out of the air */
function vaporator(): PropSprite {
  const c = new Canvas(34, 88);
  c.rect(15, 8, 4, 74, hex('#d9d2c4'));
  c.rect(18, 8, 1, 74, hex('#8f8678'));
  for (const [y, w] of [[14, 7], [24, 10], [34, 7], [50, 12]]) {
    c.rect(17 - w, y, w * 2, 5, hex('#c2b8a4'));
    c.rect(17 - w, y + 3, w * 2, 2, hex('#8f8678'));
  }
  c.rect(6, 66, 22, 18, hex('#b3a78f'));
  c.rect(20, 66, 8, 18, hex('#857a68'));
  c.rect(9, 71, 6, 3, hex('#e2473f'));
  c.rect(17, 0, 1, 9, hex('#8f8678'));
  return prop(c.outline(INK), 2.4, 0.1);
}

/** Bunting between two masts */
function pennants(): PropSprite {
  const c = new Canvas(236, 104);
  for (const x of [4, 228]) c.rect(x, 4, 4, 100, hex('#8a5b45'));
  const cols = ['#e2473f', '#ffd23f', '#43c7c0', '#fff0d0', '#ff8a3d'];
  for (let x = 6; x < 230; x++) {
    const y = 6 + 26 * (1 - ((x - 117) / 112) ** 2);
    c.rect(x, y, 1, 1, hex('#4a2f38'));
    const k = (x - 6) % 16;
    if (k < 13) c.rect(x, y + 1, 1, 15 - Math.abs(k - 6) * 2.2, hex(cols[((x - 6) / 16 | 0) % 5]));
  }
  for (const [x, col] of [[8, 0], [212, 4]]) c.rect(x, 40, 16, 40, hex(cols[col]));
  return prop(c.outline(INK), 1.85, 0);
}

// ---- Small town, 1985 ----

/** Suburban house with clapboard walls, a porch and somebody still awake */
function suburb(wall: string, roof: string): PropSprite {
  const c = new Canvas(104, 66);
  const a = hex(wall);
  const t = hex('#fff5e0');
  c.rect(6, 30, 92, 36, a);
  for (let y = 32; y < 64; y += 3) c.rect(6, y, 92, 1, mix(a, hex('#1a1426'), 0.16));
  for (let y = 0; y < 18; y++) c.rect(12 - y * 0.6, 13 + y, 80 + y * 1.2, 1, mix(hex(roof), INK, y % 4 === 3 ? 0.35 : 0));
  // Front gable
  for (let y = 0; y < 26; y++) c.rect(28 - y * 0.95, 6 + y, 1 + y * 1.9, 1, y < 25 ? a : t);
  for (const d of [-1, 1]) c.line(28, 4, 28 + d * 26, 32, hex(roof), 3);
  c.rect(82, 4, 7, 14, hex('#8a4a44'));
  for (const [x, y, w, h, lit] of [[23, 17, 11, 9, 1], [14, 40, 12, 13, 1], [30, 40, 12, 13, 1], [66, 40, 22, 13, 0]]) {
    c.rect(x - 1, y - 1, w + 2, h + 2, t);
    c.rect(x, y, w, h, hex(lit ? '#ffd27a' : '#3a4a70'));
    c.rect(x + w / 2, y, 1, h, t);
  }
  c.rect(49, 40, 11, 26, t);
  c.rect(51, 42, 7, 24, hex('#8a3a3c'));
  c.rect(44, 34, 21, 3, t);
  for (const x of [45, 62]) c.rect(x, 37, 2, 29, t);
  for (let x = 0; x < 104; x += 5) if (x < 44 || x > 64) c.rect(x, 57, 3, 9, t);
  c.rect(0, 60, 44, 1, t);
  c.rect(66, 60, 38, 1, t);
  return prop(c.outline(INK), 2.2, 0.45);
}

/** The town hall, with columns, a pediment and the clock that stopped at 10:04 */
function courthouse(): PropSprite {
  const c = new Canvas(172, 126);
  const [lo, mid, hi] = ['#a8a0a4', '#e0d6cc', '#fff8ea'].map(hex);
  c.rect(4, 58, 164, 68, mid);
  c.rect(4, 56, 164, 4, hi);
  for (let x = 10; x < 164; x += 13) {
    if (x > 44 && x < 118) continue;
    for (const y of [68, 92]) {
      c.rect(x, y, 7, 14, hex('#ffd98a'));
      c.rect(x + 3, y, 1, 14, lo);
    }
  }
  // Portico
  c.rect(48, 62, 76, 58, hex('#5a5268'));
  c.rect(78, 92, 16, 30, hex('#ffc870'));
  for (let x = 48; x < 124; x += 14) {
    c.rect(x, 64, 7, 56, hi);
    c.rect(x + 5, 64, 2, 56, lo);
  }
  for (let y = 0; y < 18; y++) c.rect(86 - y * 2.5, 42 + y, y * 5, 1, y > 15 ? lo : hi);
  // Clock tower
  c.rect(66, 10, 40, 36, mid);
  c.rect(98, 10, 8, 36, lo);
  c.rect(63, 8, 46, 4, hi);
  for (let y = 0; y < 8; y++) c.rect(86 - y * 2.6, 1 + y, y * 5.2, 1, lo);
  c.blob(86, 27, 13, 13, [hex('#fff7dc')]);
  c.blob(86, 27, 11, 11, [hex('#fffbe8')]);
  c.line(86, 27, 81, 21, INK, 1);
  c.line(86, 27, 90, 19, INK, 1);
  for (const [x, y] of [[86, 17], [96, 27], [86, 37], [76, 27]]) c.rect(x, y, 1, 1, INK);
  for (let k = 0; k < 4; k++) c.rect(42 - k * 3, 118 + k * 2, 88 + k * 6, 2, k % 2 ? lo : hi);
  return prop(c.outline(INK), 6, 0);
}

/** Main Street: brick shops with lit windows */
function brick(wall: string, sign: string, color: string, h: number): PropSprite {
  const c = new Canvas(78, h);
  const a = hex(wall);
  c.rect(2, 8, 74, h - 8, a);
  for (let y = 12; y < h - 28; y += 4) for (let x = 3 + ((y >> 2) % 2) * 4; x < 75; x += 8) c.rect(x, y, 5, 1, mix(a, hex('#1a1426'), 0.22));
  c.rect(0, 4, 78, 5, mix(a, hex('#fff0d0'), 0.55));
  for (let x = 2; x < 76; x += 6) c.rect(x, 9, 3, 2, mix(a, hex('#fff0d0'), 0.4));
  for (let y = 17; y < h - 42; y += 20) {
    for (let x = 8; x < 68; x += 17) {
      c.rect(x - 1, y - 2, 12, 17, mix(a, hex('#fff0d0'), 0.6));
      c.rect(x, y, 10, 13, hex((x * 3 + y) % 5 < 2 ? '#ffd27a' : '#33405e'));
      c.rect(x, y + 6, 10, 1, hex('#efe6d6'));
    }
  }
  c.rect(4, h - 36, 70, 10, hex(color));
  centred(c, sign, 39, h - 33, '#fff5e0');
  for (let x = 2; x < 76; x++) c.rect(x, h - 26, 1, 6, hex((x >> 2) % 2 ? color : '#fff5e0'));
  c.rect(5, h - 20, 68, 20, hex('#ffd98a'));
  c.rect(5, h - 6, 68, 6, mix(a, INK, 0.4));
  c.rect(33, h - 20, 12, 20, hex('#5a3a3c'));
  c.rect(36, h - 17, 6, 9, hex('#ffe9b8'));
  return prop(c.outline(INK), 2.7, 0.4);
}

function cinema(): PropSprite {
  const c = new Canvas(110, 104);
  c.rect(2, 14, 106, 90, hex('#8a4a5c'));
  c.rect(0, 10, 110, 5, hex('#e8c8a0'));
  c.rect(44, 0, 22, 62, hex('#2f3f8c'));
  [...'ESSEX'].forEach((ch, i) => c.text(ch, 51, 4 + i * 11, hex('#ffd23f'), 2));
  for (let y = 2; y < 60; y += 4) for (const x of [45, 64]) c.rect(x, y, 1, 2, hex('#fff7dc'));
  for (const x of [10, 26, 74, 90]) c.rect(x, 24, 10, 24, hex('#33405e'));
  c.rect(4, 60, 102, 18, hex('#fff7dc'));
  c.rect(4, 60, 102, 2, hex('#e2473f'));
  c.rect(4, 76, 102, 2, hex('#e2473f'));
  centred(c, 'TONIGHT 10-04', 55, 63, '#1a1426');
  centred(c, 'CLOCK STOPPERS', 55, 70, '#c0303c');
  c.rect(8, 80, 94, 24, hex('#ffd98a'));
  for (const x of [14, 34, 66, 86]) c.rect(x, 83, 12, 15, hex('#6a4a86'));
  c.rect(49, 82, 13, 22, hex('#5a3a3c'));
  return prop(c.outline(INK), 3.2, 0.4);
}

function diner(): PropSprite {
  const c = new Canvas(116, 56);
  c.rect(3, 22, 110, 34, hex('#d5dbe6'));
  for (const y of [24, 42, 46, 50]) c.rect(3, y, 110, 2, hex(y === 24 ? '#e2473f' : '#93a0b8'));
  c.rect(8, 28, 100, 13, hex('#ffe3a0'));
  for (let x = 8; x < 108; x += 12) c.rect(x, 28, 1, 13, hex('#7f8ba3'));
  c.rect(52, 28, 12, 28, hex('#c0303c'));
  c.rect(55, 31, 6, 10, hex('#fff5e0'));
  c.rect(30, 4, 56, 15, hex('#c0303c'));
  c.rect(28, 2, 60, 2, hex('#6ff3ee'));
  centred(c, 'DINER', 58, 7, '#fff5e0', 2);
  c.rect(1, 19, 114, 4, hex('#f4f6fa'));
  return prop(c.outline(INK), 2.8, 0.4);
}

function gas(): PropSprite {
  const c = new Canvas(130, 70);
  c.rect(6, 20, 118, 8, hex('#f4f1ea'));
  c.rect(6, 23, 118, 3, hex('#e2473f'));
  for (const x of [18, 106]) c.rect(x, 28, 5, 42, hex('#c9ccd6'));
  c.rect(40, 36, 60, 34, hex('#efe6d6'));
  c.rect(44, 42, 34, 16, hex('#ffd98a'));
  c.rect(82, 42, 13, 28, hex('#4a5a86'));
  for (const x of [26, 32]) {
    c.rect(x, 48, 5, 22, hex(x === 26 ? '#e2473f' : '#3f8cf0'));
    c.rect(x + 1, 51, 3, 4, hex('#fff7dc'));
  }
  c.blob(65, 10, 11, 10, [hex('#e2473f')]);
  c.blob(65, 10, 8, 7, [hex('#fff5e0')]);
  centred(c, 'OIL', 65, 8, '#c0303c');
  return prop(c.outline(INK), 2.8, 0.45);
}

function mallsign(): PropSprite {
  const c = new Canvas(86, 72);
  for (const x of [14, 68]) c.rect(x, 40, 5, 32, hex('#8a5b45'));
  c.rect(2, 4, 82, 40, hex('#2f5d46'));
  c.rect(4, 6, 78, 36, hex('#3a7a58'));
  for (const x of [12, 66]) for (let y = 0; y < 14; y++) c.rect(x + 4 - y * 0.42, 9 + y, 1 + y * 0.84, 1, hex('#bfe8a8'));
  centred(c, 'LONE PINE', 43, 26, '#fff5e0');
  centred(c, 'MALL', 43, 11, '#ffd23f', 2);
  centred(c, 'SINCE 1985', 43, 34, '#bfe8a8');
  return prop(c.outline(INK), 2.2, 0.2);
}

// ---- City of hills ----

/** Wooden house with a bay window and a gable, one colour each */
function victorian(wall: string, trim: string): PropSprite {
  const c = new Canvas(56, 112);
  const a = hex(wall);
  const t = hex(trim);
  const shade = mix(a, hex('#4a4a80'), 0.28);
  c.rect(3, 34, 50, 78, a);
  for (let y = 36; y < 88; y += 3) c.rect(3, y, 50, 1, mix(a, shade, 0.5));
  // Gable with its rosette
  for (let y = 0; y < 34; y++) c.rect(28 - y * 0.8, 2 + y, 1 + y * 1.6, 1, y < 3 ? t : a);
  for (const d of [-1, 1]) c.line(28, 1, 28 + d * 27, 35, t, 2);
  c.blob(28, 24, 5, 5, [hex('#fff5e0')]);
  c.blob(28, 24, 3, 3, [hex('#4a6a94')]);
  c.rect(1, 35, 54, 3, t);
  // Bay window
  c.rect(6, 41, 28, 46, mix(a, hex('#ffffff'), 0.18));
  c.rect(27, 41, 7, 46, shade);
  for (const y of [45, 67]) {
    for (const x of [8, 16, 27]) {
      c.rect(x, y, x === 16 ? 10 : 6, 15, t);
      c.rect(x + 1, y + 1, x === 16 ? 8 : 4, 13, hex('#4a6a94'));
      c.rect(x + 1, y + 1, x === 16 ? 8 : 4, 4, hex('#a8cbe0'));
    }
    c.rect(5, y + 17, 30, 2, t);
  }
  c.rect(39, 45, 9, 15, t);
  c.rect(40, 46, 7, 13, hex('#4a6a94'));
  // Garage and front steps
  c.rect(6, 91, 25, 21, mix(a, hex('#2a2140'), 0.35));
  for (let y = 94; y < 112; y += 4) c.rect(8, y, 21, 1, mix(a, hex('#ffffff'), 0.1));
  c.rect(37, 72, 13, 25, t);
  c.rect(39, 75, 9, 22, hex('#7a3a34'));
  for (let y = 0; y < 5; y++) c.rect(35, 97 + y * 3, 17, 3, hex(y % 2 ? '#d5cfc8' : '#b3aca8'));
  return prop(c.outline(INK), 2.7, 0.4);
}

function cablecar(): PropSprite {
  const c = new Canvas(104, 58);
  c.rect(8, 6, 88, 5, hex('#7a2f34'));
  c.rect(26, 1, 52, 6, hex('#d9b24f'));
  for (const x of [10, 30, 44, 58, 72, 91]) c.rect(x, 11, 3, 26, hex('#d9b24f'));
  c.rect(30, 11, 45, 16, hex('#ffe9b8'));
  for (const x of [44, 58]) c.rect(x, 11, 3, 16, hex('#7a2f34'));
  c.rect(6, 34, 92, 13, hex('#a3353a'));
  c.rect(6, 38, 92, 2, hex('#ffd23f'));
  c.rect(30, 27, 45, 8, hex('#7a2f34'));
  centred(c, 'POWELL ST', 52, 41, '#fff5e0');
  for (const [x, col] of [[17, '#3f8cf0'], [82, '#58bd5c']] as [number, string][]) {
    c.rect(x, 22, 6, 13, hex(col));
    c.rect(x + 1, 16, 4, 6, hex('#e8b48c'));
  }
  c.rect(8, 47, 88, 4, hex('#3a3444'));
  for (const x of [22, 34, 68, 80]) c.blob(x, 52, 4, 4, [INK, hex('#5b5f78')]);
  return prop(c.outline(INK), 2, 0.35);
}

/** The pointed skyscraper that gives the skyline away */
function pyramid(): PropSprite {
  const c = new Canvas(72, 230);
  for (let y = 0; y < 226; y++) {
    const w = y * 0.145;
    c.rect(36 - w, y + 2, w * 2 + 1, 1, hex(y > 34 && y % 5 < 2 ? '#7d8fa8' : '#eeeae4'));
    c.rect(36 + w * 0.35, y + 2, w * 0.65, 1, hex(y > 34 && y % 5 < 2 ? '#5f6f8c' : '#c2bdc4'));
  }
  c.rect(24, 60, 3, 168, hex('#d5d0d0'));
  c.rect(45, 60, 3, 168, hex('#aaa5b0'));
  return prop(c.outline(INK), 9, 0);
}

/** Tower of the red suspension bridge. The road goes through it */
function towerBridge(): PropSprite {
  const c = new Canvas(116, 300);
  const [lo, mid, hi] = ['#8f2f22', '#c8452c', '#e8694a'].map(hex);
  for (const x of [4, 98]) {
    c.rect(x, 6, 14, 294, mid);
    c.rect(x, 6, 4, 294, hi);
    c.rect(x + 11, 6, 3, 294, lo);
    c.rect(x - 1, 2, 16, 5, hi);
  }
  for (const [y, h] of [[12, 20], [70, 22], [134, 24]]) {
    c.rect(18, y, 80, h, mid);
    c.rect(18, y, 80, 3, hi);
    c.rect(18, y + h - 4, 80, 4, lo);
    for (let x = 24; x < 94; x += 10) c.rect(x, y + 6, 5, h - 13, lo);
  }
  return prop(c.outline(INK), 4.7, 0);
}

function dragongate(): PropSprite {
  const c = new Canvas(236, 120);
  const green = ['#1f5a46', '#2f8a68', '#58bd8c'].map(hex);
  for (const x of [6, 218]) {
    c.rect(x, 46, 12, 74, hex('#c9c0ae'));
    c.rect(x + 8, 46, 4, 74, hex('#948b7e'));
  }
  const roof = (cx: number, y: number, w: number) => {
    for (let k = 0; k < 13; k++) c.rect(cx - w / 2 - k * 0.9, y + k, w + k * 1.8, 1, green[k < 3 ? 2 : k % 3 ? 1 : 0]);
    for (const d of [-1, 1]) c.line(cx + d * (w / 2 + 10), y + 12, cx + d * (w / 2 + 17), y + 4, green[2], 3);
  };
  c.rect(4, 38, 228, 12, hex('#c93a34'));
  c.rect(4, 47, 228, 3, hex('#e8b23a'));
  roof(118, 24, 196);
  c.rect(78, 14, 80, 16, hex('#c93a34'));
  roof(118, 2, 76);
  c.rect(66, 34, 104, 15, hex('#2a2140'));
  centred(c, 'DRAGON GATE', 118, 37, '#ffd23f', 2);
  return prop(c.outline(INK), 1.85, 0);
}

export const THEMED: Record<string, () => PropSprite> = {
  deco: () => deco('#ffb3c6', '#fff5e8', '#ff4f9f', 'PEARL', 112),
  deco2: () => deco('#9fe3d8', '#fff0f4', '#ffce3a', 'OCEAN', 98),
  deco3: () => deco('#ffe0a0', '#ff8fb0', '#35d8e0', 'VERSO', 122),
  lifeguard, parasol,
  spire, rockarch, dome: () => dome(false), dome2: () => dome(true), vaporator, pennants,
  suburb: () => suburb('#a8c0c8', '#4a4a64'), suburb2: () => suburb('#e0c890', '#6a4048'),
  courthouse, cinema, diner, gas, mallsign,
  brick: () => brick('#a5523f', 'RECORDS', '#2f5d8c', 92),
  brick2: () => brick('#8a6a58', 'BARBER', '#c0303c', 78),
  brick3: () => brick('#c08a5c', 'ANTIQUES', '#2f6a4a', 104),
  victorian: () => victorian('#8fc4d8', '#fff5e8'),
  victorian2: () => victorian('#f0b8a0', '#fff5e8'),
  victorian3: () => victorian('#c8d890', '#8a5a94'),
  cablecar, pyramid, 'tower-bridge': towerBridge, dragongate,
};
