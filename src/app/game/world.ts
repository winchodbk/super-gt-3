/** Turns a track into triangles: terrain, road, barriers, tunnels and scenery. */
import { rng } from './pixels';
import { PropSprite } from './scenery';
import { bank, NARROW, HALF, Nearby, OPEN, Prop, SEG, Segment, SHOULDER, Track, TUBE } from './tracks';

type V3 = [number, number, number];

/** Part of a mesh that can be skipped when it is out of sight: first vertex or index, how many, and where */
export interface Chunk {
  from: number;
  count: number;
  x: number;
  z: number;
  r: number;
}

export interface World {
  groundChunks: Chunk[];
  solidChunks: Chunk[];
  /** Terrain and road. See GROUND in renderer.ts for the layout */
  ground: Float32Array;
  groundIndex: Uint32Array;
  /** Barriers and tunnels: position, normal, colour, glow */
  solid: Float32Array;
  /** One list per sprite: position, offset towards the camera's right and up, texture, tint */
  sprites: Map<string, Float32Array>;
  /** Flat stains on the ground: position, camera offset, texture, colour */
  shadows: Float32Array;
  /** Same layout, added on top: street lamps and their pools of light */
  glows: Float32Array;
  /** Water surface: centre, radius and height */
  water?: { x: number; z: number; r: number; y: number };
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rgb = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as V3;

/** Scenery that wanders off into the hills, not just along the road */
const WILD = new Set(['tree', 'pine', 'cypress', 'sakura', 'palm', 'bush', 'rock', 'flats', 'flats2', 'tower', 'tower2', 'granite', 'galeria', 'eixample', 'eixample2', 'azulejo', 'azulejo2', 'soportal', 'deco', 'deco2', 'deco3', 'victorian', 'victorian2', 'victorian3', 'brick', 'brick2', 'spire']);
/** Buildings get four walls. Everything else is a cut-out, either facing the road or facing you */
const BOXES = new Set(['flats', 'flats2', 'tower', 'tower2', 'stand', 'pits', 'granite', 'galeria', 'eixample', 'eixample2', 'azulejo', 'azulejo2', 'cathedral', 'raxoi', 'hostal', 'market', 'estadi', 'mnac', 'pobleesp', 'queijo', 'tram', 'soportal', 'berenguela', 'deco', 'deco2', 'deco3', 'victorian', 'victorian2', 'victorian3', 'brick', 'brick2', 'brick3', 'courthouse', 'cinema', 'diner', 'cablecar']);
/** Monuments whose front does not make sense on the sides: there, only the masonry of one end is used */
const FRONTS = new Set(['cathedral', 'raxoi', 'hostal', 'market', 'estadi', 'mnac', 'pobleesp', 'queijo', 'tram', 'courthouse', 'cinema', 'diner', 'cablecar']);
const SIGNS = new Set(['arrowL', 'arrowR', 'ad0', 'ad1', 'ad2', 'gantry', 'arch', 'footbridge', 'lampL', 'lampR', 'torii', 'neon', 'shell', 'rockarch', 'tower-bridge', 'dragongate', 'pennants', 'mallsign']);
const LEAFY = new Set(['tree', 'pine', 'cypress', 'sakura', 'palm', 'balloon', 'balloon2', 'bush']);
/** Always the same size */
const LANDMARKS = new Set(['stand', 'pits', 'wheel', 'castle', 'casino', 'control', 'plane', 'cathedral', 'raxoi', 'hostal', 'market', 'convent', 'marias', 'pilgrims', 'cruceiro', 'horreo', 'estadi', 'mnac', 'pobleesp', 'queijo', 'tram', 'calatrava', 'santjordi', 'fontmagica', 'venecia', 'anemona', 'balloon', 'balloon2', 'windsock', 'pagoda', 'windmill', 'bull', 'vending', 'camper', 'camper2', 'berenguela', 'courthouse', 'cinema', 'diner', 'gas', 'cablecar', 'pyramid', 'lifeguard', 'parasol', 'vaporator', 'dome', 'dome2']);
const GROWTH: Record<string, number> = {
  suburb: 1.4, suburb2: 1.4, courthouse: 1.35,
  deco: 1.5, deco2: 1.5, deco3: 1.5, brick: 1.5, brick2: 1.5, brick3: 1.5, victorian: 1.5, victorian2: 1.5, victorian3: 1.5, spire: 1.5, cathedral: 1.4, berenguela: 1.2,
  tree: 1.5, pine: 1.75, cypress: 1.6, sakura: 1.5, palm: 1.6, flats: 1.5, flats2: 1.5, tower: 2, tower2: 2, stand: 1.25, plane: 2, hangar: 1.7, torii: 1.5, house: 1.4, wheel: 2.1, castle: 1.3, pits: 1.3, lantern: 1.3, balloon: 1.9, balloon2: 1.9, cabin: 1.4, fachwerk: 1.4, fachwerk2: 1.4, windmill: 1.3, bull: 1.6, pagoda: 1.2, granite: 1.5, galeria: 1.5, eixample: 1.5, eixample2: 1.5, azulejo: 1.4, azulejo2: 1.4, soportal: 1.5,
};
/** Height of the towers of a suspension bridge above the road */
const TOWER = 6800;
/** World units per sprite pixel, before each sprite's own scale */
export const PX = 5.26;

/** Smooth noise, roughly -1..1 */
function noise(x: number, z: number): number {
  const h = (a: number, b: number) => {
    let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smoothstep(0, 1, x - i), smoothstep(0, 1, z - j)];
  const a = h(i, j) + (h(i + 1, j) - h(i, j)) * u;
  const b = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * u;
  return a + (b - a) * v;
}

class Terrain {
  static readonly MARGIN = 60000;
  readonly cell: number;
  readonly nx: number;
  readonly nz: number;
  readonly x0: number;
  readonly z0: number;
  readonly h: Float32Array;
  /** Distance to the road */
  readonly away: Float32Array;
  water?: World['water'];

  constructor(track: Track, near: Nearby) {
    const { segs, def } = track;
    const xs = segs.map((s) => s.x);
    const zs = segs.map((s) => s.z);
    this.x0 = Math.min(...xs) - Terrain.MARGIN;
    this.z0 = Math.min(...zs) - Terrain.MARGIN;
    const w = Math.max(...xs) - this.x0 + Terrain.MARGIN;
    const d = Math.max(...zs) - this.z0 + Terrain.MARGIN;
    this.cell = Math.max(1100, Math.max(w, d) / 230);
    this.nx = Math.ceil(w / this.cell) + 1;
    this.nz = Math.ceil(d / this.cell) + 1;
    this.h = new Float32Array(this.nx * this.nz);
    this.away = new Float32Array(this.nx * this.nz);

    const low = Math.min(...segs.map((s) => s.y));
    const every = Math.ceil(segs.length / 260);
    const some = segs.filter((_, i) => i % every === 0);
    const { coast } = def;
    const reach = (def.canyon ? NARROW + 260 : SHOULDER) + this.cell * 1.5;
    const relief = def.hillside ?? 4200;
    const [mx, mz] = [this.x0 + w / 2, this.z0 + d / 2];
    const lake = def.water && { x: def.water[0] * track.scale, z: def.water[1] * track.scale, r: def.water[2] * track.scale };
    const oval = def.water ? def.water[2] / (def.water[3] ?? def.water[2]) : 1;
    // Height and distance of the road from afar: smooth enough to work it out on a coarse grid and interpolate
    const STEP = 4;
    const cw = Math.ceil(this.nx / STEP) + 2;
    const ch = Math.ceil(this.nz / STEP) + 2;
    const rough = new Float32Array(cw * ch);
    const gap = new Float32Array(cw * ch);
    /** 1 = this spot looks at the waterfront, 0 = inland */
    const sea = new Float32Array(cw * ch);
    for (let k = 0; k < rough.length; k++) {
      const x = this.x0 + (k % cw) * STEP * this.cell;
      const z = this.z0 + Math.floor(k / cw) * STEP * this.cell;
      let [sum, all, away, best] = [0, 0, Infinity, 0];
      for (let i = 0; i < some.length; i++) {
        const s = some[i];
        const q = (s.x - x) ** 2 + (s.z - z) ** 2;
        const e = q + 4e6;
        const w = 1 / (e * Math.sqrt(e));
        sum += s.y * w;
        all += w;
        if (q < away) {
          away = q;
          best = i;
        }
      }
      if (coast) {
        const s = some[best];
        const at = (best * every) / segs.length;
        const side = (z - s.z) * Math.cos(s.heading) - (x - s.x) * Math.sin(s.heading);
        sea[k] = at >= coast.from && at < coast.to && side * coast.side > 0 ? 1 : 0;
      }
      rough[k] = sum / all;
      gap[k] = Math.sqrt(away);
    }
    const blend = (list: Float32Array, i: number, j: number) => {
      const [a, b] = [Math.floor(i / STEP), Math.floor(j / STEP)];
      const [f, g] = [i / STEP - a, j / STEP - b];
      const k = b * cw + a;
      return (list[k] * (1 - f) + list[k + 1] * f) * (1 - g) + (list[k + cw] * (1 - f) + list[k + cw + 1] * f) * g;
    };
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) {
        const [x, z] = [this.x0 + i * this.cell, this.z0 + j * this.cell];
        let away = blend(gap, i, j);
        if (away < 14000) away = Math.min(away, near.closest(x, z).d);
        let h = blend(rough, i, j) - 150;
        const wild = smoothstep(4500, 32000, away);
        const bumps = noise(x / 21000, z / 21000) * 0.6 + noise(x / 9000 + 7, z / 9000) * 0.28 + noise(x / 4000, z / 4000 + 3) * 0.12;
        h += wild * relief * (0.45 + bumps * 1.15) + smoothstep(2600, 9000, away) * bumps * relief * 0.3;
        if (coast) {
          // The harbour on one side, the town climbing up the mountain on the other
          const wet = smoothstep(0.35, 0.65, blend(sea, i, j));
          h += (1 - wet) * smoothstep(3000, 30000, away) * (coast.climb ?? 9000);
          h += (low - 1800 - h) * wet * smoothstep(1000 + (coast.beach ?? 0) * 0.55, 2600 + (coast.beach ?? 0), away);
        }
        if (lake) {
          const r = Math.hypot(x - lake.x, (z - lake.z) * oval) / lake.r;
          if (coast) h += (low - 1800 - h) * smoothstep(1.1, 0.85, r);
          else h -= smoothstep(1.25, 0.6, r) * 2600;
        }
        if (def.canyon) {
          // Two terraces of rock, lower now and then to let the light in
          const wall = away + noise(x / 5200, z / 5200) * 900;
          const tall = def.canyon * (0.75 + noise(x / 24000 + 5, z / 24000) * 0.75);
          h += tall * (smoothstep(2500, 4300, wall) * 0.6 + smoothstep(7000, 9500, wall) * 0.4);
        }
        if (away < reach) {
          for (const s of near.within(x, z, reach)) h = Math.min(h, segs[s].y - (segs[s].bridge ? 700 : 170));
        }
        this.h[j * this.nx + i] = h;
        this.away[j * this.nx + i] = away;
      }
    }
    if (coast) this.water = { x: mx, z: mz, r: 400000, y: low - 420 };
    if (lake && !coast) {
      // Fills up to the lowest point of the shore
      let y = Infinity;
      for (let a = 0; a < 6.28; a += 0.1) y = Math.min(y, this.at(lake.x + Math.cos(a) * lake.r, lake.z + Math.sin(a) * lake.r));
      this.water = { ...lake, r: lake.r * 1.02, y: y - 20 };
    }
  }

  at(x: number, z: number, list = this.h): number {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.cell));
    const v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.cell));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [f, g] = [u - i, v - j];
    const k = j * this.nx + i;
    // Same split as the triangles
    return f > g
      ? list[k] + (list[k + 1] - list[k]) * f + (list[k + 1 + this.nx] - list[k + 1]) * g
      : list[k] + (list[k + this.nx + 1] - list[k + this.nx]) * f + (list[k + this.nx] - list[k]) * g;
  }
}

export function buildWorld(track: Track, props: Record<string, PropSprite>): World {
  const { segs, def } = track;
  const { theme } = def;
  const n = segs.length;
  const near = new Nearby(segs, 4200);
  const land = new Terrain(track, near);
  const at = (i: number) => segs[((i % n) + n) % n];
  const spot = (s: Segment, x: number, y = 0): V3 => [s.x - Math.sin(s.heading) * x, s.y + y, s.z + Math.cos(s.heading) * x];

  // ---- Town square: level with the road that crosses it ----
  const middle = def.square && at(Math.round(def.square.at * n));
  const plaza = def.square && middle ? { c: spot(middle, def.square.x * HALF), r: def.square.r * HALF } : undefined;
  /** 0 outside the square .. 1 well inside */
  const inPlaza = (x: number, z: number) => (plaza ? smoothstep(plaza.r, plaza.r * 0.75, Math.hypot(x - plaza.c[0], z - plaza.c[2])) : 0);
  if (plaza) {
    for (let c = 0; c < land.h.length; c++) {
      const f = inPlaza(land.x0 + (c % land.nx) * land.cell, land.z0 + Math.floor(c / land.nx) * land.cell);
      if (f) land.h[c] += (Math.min(land.h[c], plaza.c[1] - 150) - land.h[c]) * f;
    }
  }

  // ---- Terrain and road, in one mesh: position, normal, [lateral, distance, bend, racing line], light ----
  const FLOATS = 11;
  const terrain = land.nx * land.nz;
  const ground = new Float32Array((terrain + n * 12) * FLOATS);
  const index = new Uint32Array((land.nx - 1) * (land.nz - 1) * 6 + n * 30);
  let v = 0;
  let k = 0;
  for (let j = 0; j < land.nz; j++) {
    for (let i = 0; i < land.nx; i++) {
      const c = j * land.nx + i;
      const l = land.h[i ? c - 1 : c];
      const r = land.h[i < land.nx - 1 ? c + 1 : c];
      const u = land.h[j ? c - land.nx : c];
      const d = land.h[j < land.nz - 1 ? c + land.nx : c];
      const N = [l - r, land.cell * 2, u - d];
      const len = Math.hypot(...N);
      ground.set([land.x0 + i * land.cell, land.h[c], land.z0 + j * land.cell, N[0] / len, N[1] / len, N[2] / len, inPlaza(land.x0 + i * land.cell, land.z0 + j * land.cell) > 0 ? 30 : 99, 0, 0, 0, 1], v);
      v += FLOATS;
    }
  }
  const groundChunks: Chunk[] = [];
  const BLOCK = 12;
  for (let bz = 0; bz < land.nz - 1; bz += BLOCK) {
    for (let bx = 0; bx < land.nx - 1; bx += BLOCK) {
      const from = k;
      for (let j = bz; j < Math.min(bz + BLOCK, land.nz - 1); j++) {
        for (let i = bx; i < Math.min(bx + BLOCK, land.nx - 1); i++) {
          const c = j * land.nx + i;
          index.set([c, c + 1, c + land.nx + 1, c, c + land.nx + 1, c + land.nx], k);
          k += 6;
        }
      }
      const half = (BLOCK / 2) * land.cell;
      groundChunks.push({ from, count: k - from, x: land.x0 + bx * land.cell + half, z: land.z0 + bz * land.cell + half, r: half * 1.42 });
    }
  }
  /** Segments per chunk of road and barriers */
  const RUN = 32;
  const run = (i: number, from: number, count: number): Chunk => {
    const m = at(i + RUN / 2);
    return { from, count, x: m.x, z: m.z, r: (RUN / 2 + 1) * SEG + SHOULDER + 1600 };
  };
  const slice = (s: Segment, dist: number, shade: number) => {
    const slope = [-Math.cos(s.heading) * s.grade, 1, -Math.sin(s.heading) * s.grade];
    const put = (p: V3, N: number[], x: number) => {
      ground.set([...p, ...N, x / HALF, dist, s.bend, s.line, shade], v);
      v += FLOATS;
    };
    const edge = (side: number) => {
      const dir = side ? 1 : -1;
      const x = s.room[side] * dir;
      const wide = bank(s, side);
      const p = spot(s, x + wide * dir);
      p[1] = s.bridge ? s.y - 190 : Math.min(land.at(p[0], p[2]) - 60, s.y + 900);
      const drop = Math.max(0, s.y - p[1]) / wide;
      const l = Math.hypot(1, drop);
      const N = [(-Math.sin(s.heading) * dir * drop) / l, 1 / l, (Math.cos(s.heading) * dir * drop) / l];
      return { x, p, N, out: x + (s.bridge ? 0 : wide * dir) };
    };
    const [L, R] = [edge(0), edge(1)];
    if (s.bridge) {
      L.p = spot(s, L.x, -190);
      R.p = spot(s, R.x, -190);
    }
    put(L.p, L.N, L.out);
    put(spot(s, L.x), slope, L.x);
    put(spot(s, -HALF * 1.12), slope, -HALF * 1.12);
    put(spot(s, HALF * 1.12), slope, HALF * 1.12);
    put(spot(s, R.x), slope, R.x);
    put(R.p, R.N, R.out);
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    const base = v / FLOATS;
    if (i % RUN === 0) groundChunks.push(run(i, k, 0));
    slice(a, i * SEG, a.tunnel ? 0.5 : 1);
    slice(b, (i + 1) * SEG, a.tunnel ? 0.5 : 1);
    for (let q = 0; q < 5; q++) {
      index.set([base + q, base + q + 1, base + q + 7, base + q, base + q + 7, base + q + 6], k);
      k += 6;
    }
    groundChunks[groundChunks.length - 1].count += 30;
  }

  // ---- Barriers and tunnels ----
  const solid: number[] = [];
  const solidChunks: Chunk[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, color: V3, glow = 0) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [wx, wy, wz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const N = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const l = Math.hypot(...N) || 1;
    for (const p of [a, b, c, a, c, d]) solid.push(...p, N[0] / l, N[1] / l, N[2] / l, ...color, glow);
  };
  const rail = (theme.rail?.colors ?? ['#f4f1ea', '#e2473f', '#3a3444']).map(rgb);
  const street = !!theme.paved;
  const hull = rgb(street ? '#8d8494' : theme.ground[1]);
  const inner = rgb(def.canyon ? theme.rock[1] : theme.night ? '#54507a' : '#77727f');
  const face = rgb(street ? '#a59cab' : '#8b8792');
  const lamp = rgb('#ffdf9a');
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    if (i % RUN === 0) solidChunks.push(run(i, solid.length / 10, 0));
    if (a.tunnel) {
      const H = 1050;
      const t = TUBE * HALF;
      for (const x of [-t, t]) {
        quad(spot(a, x), spot(b, x), spot(b, x, H), spot(a, x, H), inner);
        quad(spot(a, x * 0.995, 130), spot(b, x * 0.995, 130), spot(b, x * 0.995, 210), spot(a, x * 0.995, 210), rgb('#e9e4d4'));
      }
      quad(spot(a, -t, H), spot(b, -t, H), spot(b, t, H), spot(a, t, H), inner.map((c) => c * 0.55) as V3);
      if (i % 7 < 3) quad(spot(a, -90, H - 12), spot(b, -90, H - 12), spot(b, 90, H - 12), spot(a, 90, H - 12), lamp, 1);
      // The hill, or the building, that the tunnel goes through
      const shell = (s: Segment): V3[] => {
        const [l, r] = s.room.map((q) => Math.max(t + 60, q));
        return [spot(s, -l, -900), spot(s, -Math.min(l, t + 260), H + 160), spot(s, 0, street ? H + 200 : H + 700), spot(s, Math.min(r, t + 260), H + 160), spot(s, r, -900)];
      };
      const [p, q] = [shell(a), shell(b)];
      for (let e = 0; e < 4; e++) quad(p[e], q[e], q[e + 1], p[e + 1], hull);
      for (const [s, other] of [[a, at(i - 1)], [b, at(i + 1)]]) {
        if (other.tunnel) continue;
        const o = shell(s);
        const m: V3[] = [spot(s, -t, -900), spot(s, -t, H), spot(s, t, H), spot(s, t, -900)];
        quad(o[0], o[1], m[1], m[0], face);
        quad(o[1], o[2], o[2], m[1], face);
        quad(o[2], o[3], m[2], m[1], face);
        quad(o[3], o[4], m[3], m[2], face);
      }
      continue;
    }
    for (const side of [0, 1]) {
      if ((a.wall[side] >= OPEN && b.wall[side] >= OPEN) || a.gap?.[side] || b.gap?.[side]) continue;
      const dir = side ? 1 : -1;
      const [xa, xb] = [a.wall[side] * HALF * dir, b.wall[side] * HALF * dir];
      const blocks = !theme.rail && (i >> 1) % 2;
      const [top, mid, low] = blocks ? [rail[1], rail[1], rail[2]] : rail;
      [low, mid, top].forEach((c, j) => {
        const [y0, y1] = [j * 45, j * 45 + 45];
        quad(spot(a, xa, y0), spot(b, xb, y0), spot(b, xb, y1), spot(a, xa, y1), c);
      });
      quad(spot(a, xa, 135), spot(b, xb, 135), spot(b, xb + 35 * dir, 135), spot(a, xa + 35 * dir, 135), top);
    }
    if (a.bridge) quad(spot(a, -960, -190), spot(b, -960, -190), spot(b, 960, -190), spot(a, 960, -190), inner);
  }

  // Cables and hangers, one arc between the towers and half an arc on each side
  const { span } = def;
  if (span?.cables) {
    const red = rgb(span.cables);
    const [from, long] = [span.from * n, (span.to - span.from) * n];
    const sag = (i: number) => {
      const t = (i - from) / long;
      const k = t < 0.2 ? (0.2 - t) / 0.2 : t > 0.8 ? (t - 0.8) / 0.2 : Math.min(1, Math.abs(t - 0.5) / 0.3);
      return t < 0.2 || t > 0.8 ? 180 + TOWER * (1 - k) ** 1.4 : 180 + TOWER * k * k;
    };
    for (let i = Math.ceil(from); i < from + long; i++) {
      if (i % RUN === 0 || i === Math.ceil(from)) solidChunks.push(run(i, solid.length / 10, 0));
      const [a, b] = [at(i), at(i + 1)];
      for (const x of [-1010, 1010]) {
        const [p, q] = [sag(i), sag(i + 1)];
        quad(spot(a, x, p), spot(b, x, q), spot(b, x, q + 60), spot(a, x, p + 60), red);
        quad(spot(a, x - 25, p + 60), spot(b, x - 25, q + 60), spot(b, x + 25, q + 60), spot(a, x + 25, p + 60), red);
        if (i % 3 === 0) quad(spot(a, x, 0), spot(a, x + 14, 0), spot(a, x + 14, p), spot(a, x, p), red);
      }
    }
  }

  solidChunks.forEach((c, i) => (c.count = (solidChunks[i + 1]?.from ?? solid.length / 10) - c.from));

  // ---- Scenery ----
  const sprites = new Map<string, number[]>();
  const shadows: number[] = [];
  const glows: number[] = [];
  const floor = (x: number, z: number): number => {
    const { i, d } = near.closest(x, z);
    const h = land.at(x, z);
    if (i < 0) return h;
    const s = segs[i];
    const side = (z - s.z) * Math.cos(s.heading) - (x - s.x) * Math.sin(s.heading) > 0 ? 1 : 0;
    const wide = bank(s, side);
    return d < s.room[side] ? s.y : d < s.room[side] + wide ? s.y + (h - s.y) * ((d - s.room[side]) / wide) : h;
  };
  /** Flat stain, stretched along the light */
  const stain = (list: number[], x: number, y: number, z: number, rx: number, rz: number, color: number[]) => {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of c) list.push(x + a * rx, y, z + b * rz, 0, 0, a * 0.5 + 0.5, b * 0.5 + 0.5, ...color);
  };
  const depth = (name: string) => (name === 'stand' || name === 'pits' || FRONTS.has(name) ? 0.35 : 0.75);
  /** Keeps everything off the tarmac, whatever its size: it moves away from the road until it fits, or it goes */
  const settle = (s: Segment, p: Prop): boolean => {
    const { sprite: name } = p;
    if (!p.x || SIGNS.has(name)) return true;
    const pic = props[name];
    const w = (pic.w * pic.k * PX * (GROWTH[name] ?? 1) * (p.front || LANDMARKS.has(name) ? 1 : 1.35)) / 2;
    const dir = Math.sign(p.x);
    if (p.front) p.x = dir * (p.front + (w * depth(name)) / HALF);
    const heading = p.turn === undefined ? s.heading : (p.turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    // Trees may reach over the road with their branches; their trunks may not
    const r = LEAFY.has(name) ? w * 0.25 : w * 0.95;
    const shape = BOXES.has(name)
      ? [-1, -0.5, 0, 0.5, 1].flatMap((a) => [-1, 1].map((b) => [a * w, b * w * depth(name)])).map(([a, b]) => [cos * a - sin * b, sin * a + cos * b])
      : [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos(k * 0.785) * r, Math.sin(k * 0.785) * r]);
    for (let k = 0; k < 24; k++, p.x += dir * 0.4) {
      const [x, , z] = spot(s, p.x * HALF);
      if (near.closest(x, z).d > HALF * 1.1 + (BOXES.has(name) ? w * 1.25 : r) || shape.every(([a, b]) => near.closest(x + a, z + b).d > HALF * 1.1)) return true;
    }
    return false;
  };
  const rand = rng(def.size + def.tempo);
  const dark = theme.night ? [0, 0, 0, 0.35] : [0.08, 0.05, 0.2, 0.42];
  const plant = (name: string, x: number, y: number, z: number, heading: number, wild = false, fixed = false) => {
    const s = props[name];
    let list = sprites.get(name);
    if (!list) sprites.set(name, (list = []));
    const box = BOXES.has(name);
    const sign = SIGNS.has(name);
    const size = s.k * PX * (GROWTH[name] ?? 1) * (sign || fixed || LANDMARKS.has(name) ? 1 : 0.8 + rand() * 0.55) * (wild && box ? 1.3 : 1);
    const [w, h] = [(s.w * size) / 2, s.h * size];
    const tint = sign ? 1 : 0.88 + rand() * 0.2;
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    const wall = (ax: number, az: number, bx: number, bz: number, shade: number, sink: number, end = 1) => {
      const p = [[ax, az, 0, 1], [bx, bz, 1, 1], [bx, bz, 1, 0], [ax, az, 0, 1], [bx, bz, 1, 0], [ax, az, 0, 0]];
      for (const [px, pz, u, t] of p) list.push(px, y + (t ? -sink : h), pz, 0, 0, (box ? 1 - u : u) * end, t ? 1 + sink / h : 0, shade);
    };
    if (box) {
      // Front along the road, sides across it
      const deep = w * depth(name);
      const c = [[-w, -deep], [w, -deep], [w, deep], [-w, deep]].map(([a, b]) => [x + cos * a - sin * b, z + sin * a + cos * b]);
      c.forEach((p, i) => wall(p[0], p[1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], tint * (i % 2 ? 0.78 : 1), 900, i % 2 && FRONTS.has(name) ? 0.14 : 1));
      const roof = y + h * (name === 'cathedral' ? 0.36 : name.startsWith('victorian') ? 0.68 : name === 'berenguela' ? 0.55 : name === 'courthouse' ? 0.55 : name === 'cinema' ? 0.86 : name === 'diner' || name === 'cablecar' ? 0.66 : name === 'mnac' ? 0.42 : FRONTS.has(name) ? 0.7 : 0.93);
      for (const i of [0, 1, 2, 0, 2, 3]) list.push(c[i][0], roof, c[i][1], 0, 0, 0.5, 0.1, 0.8);
      stain(shadows, x + w * 0.4, y + 14, z + w * 0.3, w * 1.7, w * 1.6, dark);
    } else if (sign) wall(x + sin * w, z - cos * w, x - sin * w, z + cos * w, 1, name === 'tower-bridge' ? 4600 : 0);
    else {
      for (const [a, u, t] of [[-w, 0, 1], [w, 1, 1], [w, 1, 0], [-w, 0, 1], [w, 1, 0], [-w, 0, 0]]) list.push(x, y - 12, z, a, t ? 0 : h, u, t, tint);
      stain(shadows, x + w * 0.35, y + 12, z + w * 0.25, w * 1.15, w * 0.8, dark);
    }
    if (name === 'courthouse') {
      // Floodlit front and a clock you can read from the other end of Main Street
      for (const [up, r, a] of [[0.79, 1500, 0.55], [0.3, 2600, 0.3]]) for (const [b, c] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) glows.push(x, y + h * up, z, b * r, c * r, b / 2 + 0.5, c / 2 + 0.5, 1, 0.85, 0.55, a);
    }
    if (name === 'lantern' || name === 'vending') {
      const [warm, up, r] = name === 'lantern' ? [[1, 0.72, 0.38], 0.62, 300] as const : [[0.85, 0.92, 1], 0.6, 340] as const;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) glows.push(x, y + h * up, z, a * r, b * r, a / 2 + 0.5, b / 2 + 0.5, ...warm, 0.6);
      stain(glows, x, y + 16, z, 900, 900, [...warm, 0.32]);
    }
    if (name.startsWith('lamp')) {
      const dir = name === 'lampL' ? 1 : -1;
      const reach = 24 * size * dir - w * dir;
      const [hx, hz] = [x - sin * reach, z + cos * reach];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) glows.push(hx, y + h * 0.92, hz, a * 190, b * 190, a / 2 + 0.5, b / 2 + 0.5, 1, 0.75, 0.4, 0.9);
      stain(glows, hx, y + 16, hz, 720, 720, [1, 0.72, 0.4, 0.3]);
    }
  };
  segs.forEach((s) => {
    s.props = s.props.filter((p) => settle(s, p));
    for (const p of s.props) {
      const [x, , z] = spot(s, p.x * HALF);
      plant(p.sprite, x, Math.abs(p.x) < 1.4 ? s.y : floor(x, z), z, p.turn === undefined ? s.heading : (p.turn * Math.PI) / 180, false, !!p.front);
    }
  });
  // Boats moored along the waterfront
  if (def.coast && land.water) {
    const { from, to, side } = def.coast;
    for (let i = Math.ceil(from * n); i < to * n; i += 9) {
      const [x, , z] = spot(at(i), side * (2700 + (def.coast.beach ?? 0) + rand() * 6500));
      if (near.closest(x, z).d > 2300 && land.at(x, z) < land.water.y - 200) plant('yacht', x, land.water.y - 10, z, 0);
    }
  }
  // Woods, or city blocks, over the hills
  const wild = def.props.filter((p) => WILD.has(p));
  const area = (land.nx * land.nz * land.cell ** 2) / 1e6;
  for (let i = Math.min(9000, area / 4.5); wild.length && i > 0; i--) {
    const x = land.x0 + rand() * land.cell * (land.nx - 1);
    const z = land.z0 + rand() * land.cell * (land.nz - 1);
    const name = wild[(rand() * wild.length) | 0];
    const away = land.at(x, z, land.away);
    if (away < (BOXES.has(name) ? 5200 : 3800) || away > 45000 || noise(x / 7000 + 11, z / 7000) < rand() * 0.9 - 0.45) continue;
    if (inPlaza(x, z)) continue;
    const y = land.at(x, z);
    if (land.water && y < land.water.y + 60 && Math.hypot(x - land.water.x, z - land.water.z) < land.water.r * 1.1) continue;
    plant(name, x, y, z, rand() * 6.28, true);
  }

  const pack = (l: number[]) => new Float32Array(l);
  return {
    ground, groundIndex: index, groundChunks, solidChunks, solid: pack(solid), shadows: pack(shadows), glows: pack(glows), water: land.water,
    sprites: new Map([...sprites].map(([name, l]) => [name, pack(l)])),
  };
}
