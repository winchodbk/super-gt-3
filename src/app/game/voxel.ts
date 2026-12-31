/**
 * Turns the recipes in cars.ts into voxels and draws them as pixel art sprites
 * from any angle. There are no image files: every frame is computed and cached.
 */
import { CarDef, CarShape, Decal, M, Profile } from './cars';
import { hex, mix, smooth, Sprite } from './pixels';

const NX = 72;
const NY = 48;
const NZ = 96;
const CX = NX / 2;
const Z0 = 6; // room behind the car for rear wings

interface Model {
  mat: Uint8Array;
  /** Which way the surface faces at each voxel, three numbers per voxel */
  normals: Float32Array;
  len: number;
}

function sample(p: Profile, z: number): number {
  if (z < p[0][0] || z > p[p.length - 1][0]) return -1;
  for (let i = 1; i < p.length; i++) {
    if (z <= p[i][0]) {
      const [z0, y0] = p[i - 1];
      const [z1, y1] = p[i];
      return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
    }
  }
  return -1;
}

function bodyAt(s: CarShape, ax: number, y: number, z: number): number {
  let top = sample(s.body, z);
  if (top < 0) return 0;
  // Bulging fenders: however low the body is, there is always metal over each wheel
  let fender = 0;
  for (const wz of [s.wheel.rear, s.wheel.front]) {
    const R = s.wheel.r + 4.6;
    const d = Math.abs(z - wz);
    if (d < R) fender = Math.max(fender, s.wheel.r + Math.sqrt(R * R - d * d));
  }
  // Wedges run in one straight line from the crown of the front wheel to the nose
  if (s.wedge && z > s.wheel.front) {
    const nose = s.body[s.body.length - 1][1];
    fender = Math.max(fender, nose + (s.wheel.r * 2 + 4.6 - nose) * (1 - (z - s.wheel.front) / (s.len - s.wheel.front)) ** 0.8);
  }
  top = Math.max(top, fender - Math.max(0, s.hw - s.wheel.w - 2 - ax) * 1.1);
  if (y < s.clear || y > top) return 0;
  let hw = s.hw;
  const end = Math.min(z, s.len - z);
  if (end < s.round) hw -= s.round * (1 - Math.sqrt(1 - (1 - end / s.round) ** 2));
  const d = top - y;
  if (d < s.edge) hw -= s.edge - Math.sqrt(s.edge ** 2 - (s.edge - d) ** 2);
  if (y < s.clear + 2) hw -= 1;
  for (const wz of [s.wheel.rear, s.wheel.front]) {
    const r = Math.hypot(z - wz, y - s.wheel.r);
    if (r < s.wheel.r + 1.6 && ax > s.hw - s.wheel.w - 1) return 0;
    if (r < s.wheel.r + 6) hw += s.wheel.flare * (1 - (r - s.wheel.r) / 6);
  }
  if (ax > hw) return 0;
  if (s.open && z > s.open.z0 && z < s.open.z1 && y > 13 && ax < s.hw - 5) return 0;
  // Doors: they fit between the wheel arches, with a handle at the back
  if (ax > hw - 2 && y > 7 && y < top - 1) {
    const reach = s.wheel.r + 5.6;
    const a = Math.round(Math.max(s.cabin ? s.cabin.pillarB : s.open!.z0 + 1, s.wheel.rear + reach));
    const b = Math.round(Math.min(s.cabin ? s.cabin.profile[s.cabin.profile.length - 1][0] - 1 : s.open!.screenZ + 1, s.wheel.front - reach));
    if (z === a || z === b || (y === 8 && z > a && z < b)) return M.seam;
    if (y === 20 && z > a + 1 && z < a + 5) return M.seam;
  }
  if (s.stripe && ax >= s.stripe[0] && ax <= s.stripe[1]) return M.second;
  return s.twoTone && y < s.twoTone ? M.second : M.body;
}

function mirrorAt(s: CarShape, ax: number, y: number, z: number): number {
  const c = s.cabin;
  const mz = c ? c.profile[c.profile.length - 1][0] - 6 : s.open!.screenZ - 1;
  const mx = (c ? c.base : 21) + 2;
  return Math.hypot((ax - mx) / 3.4, (y - (c ? 27 : 25)) / 2.4, (z - mz) / 2) < 1 ? M.body : 0;
}

const roofs = new Map<Profile, number>();
function roofOf(p: Profile): number {
  let y = roofs.get(p);
  if (y === undefined) roofs.set(p, (y = Math.max(...p.map((q) => q[1]))));
  return y;
}

function cabinAt(s: CarShape, ax: number, y: number, z: number): number {
  const o = s.open;
  if (o) {
    // thin windscreen and seats
    const zs = o.screenZ - (y - 22) * 0.45;
    if (y >= 21 && y <= o.screenY && Math.abs(z - zs) < 1.3 && ax < 21 - (y - 21) * 0.15) {
      return y > o.screenY - 2 || ax > 18 - (y - 21) * 0.15 ? M.black : M.glass;
    }
    if (y > 12 && z > 23 && z < 28 && ax > 4 && ax < 15) {
      if (y < 25) return M.seat;
      if (y < 30 && ax > 6 && ax < 13) return M.seat;
    }
    return 0;
  }
  const c = s.cabin!;
  const top = sample(c.profile, z);
  // It never hangs over the tail, or it would hide the lights
  if (top < 0 || y > top || y < 18 || z < 0) return 0;
  const base = c.profile[0][1];
  const roof = roofOf(c.profile);
  const t = Math.max(0, Math.min(1, (y - base) / (roof - base)));
  let hw = c.base + (c.top - c.base) * t;
  const d = top - y;
  if (d < 2 && t > 0.8) hw -= 2 - d;
  if (ax > hw) return 0;
  if (y > roof - 3 && (s.darkRoof || (s.stripe && ax >= s.stripe[0] && ax <= s.stripe[1]))) return M.second;
  if (y > roof - 3 || t < 0.08) return M.body;
  if (d < 3.5) return ax < hw - 2.6 ? M.glass : M.body; // rear window and windscreen
  if (Math.abs(z - c.pillarB) < 1.6) return M.body;
  return M.glass;
}

/** Where each style of rim has its gaps: angle, and distance to the hub */
const RIMS: Record<NonNullable<CarShape['rims']>, (a: number, r: number) => boolean> = {
  star: (a, r) => r > 3 && Math.cos(a * 5 + 0.6) < -0.2,
  six: (a, r) => r > 2.6 && Math.cos(a * 6) < -0.1,
  eight: (a, r) => r > 3.4 && Math.cos(a * 8) < 0,
  mesh: (a, r) => r > 2.8 && r < 6 && Math.cos(a * 10) < 0.1,
  holes: (a, r) => r > 3 && r < 5.8 && Math.cos(a * 5 + 0.6) < -0.35,
  turbine: (a, r) => r > 2.6 && Math.cos(a * 7 + r * 0.7) < -0.2,
  steel: (_, r) => r > 4 && r < 5.2,
};

function wheelAt(s: CarShape, ax: number, y: number, z: number): number {
  const w = s.wheel;
  if (ax > s.hw || ax < s.hw - w.w) return 0;
  for (const wz of [w.rear, w.front]) {
    const r = Math.hypot(z - wz, y - w.r + 0.5);
    if (r > w.r) continue;
    if (r > w.r * 0.7 || ax < s.hw - 1.5) return M.tire;
    if (r < 1.6) return M.black;
    const a = Math.atan2(y - w.r + 0.5, z - wz);
    return RIMS[s.rims ?? 'star'](a, r) ? M.black : M.rim;
  }
  return 0;
}

function wingAt(s: CarShape, ax: number, y: number, z: number): number {
  for (const w of s.wings ?? []) {
    if (z >= w.z0 && z <= w.z1 && ax <= w.hw) {
      if (y >= w.y && y < w.y + w.h) return w.mat;
      if (w.ends && ax > w.hw - 2 && y > w.y - 4 && y < w.y + w.h + 2) return w.mat;
      if (y > 18 && y < w.y) {
        if (w.post && Math.abs(ax - w.post) < 1.6 && z < w.z1 - 1) return w.mat;
        if (w.plate && ax > w.hw - 2) return w.mat;
      }
    }
  }
  return 0;
}

function decalAt(list: Decal[], ax: number, y: number): number {
  let m = 0;
  for (const d of list) {
    if (d[0] === 'c') {
      if (Math.hypot(ax - d[1], y - d[2]) <= d[3]) m = d[4];
    } else if (ax >= d[1] && y >= d[2] && ax <= d[3] && y <= d[4]) m = d[5];
  }
  return m;
}

function build(s: CarShape): Model {
  const mat = new Uint8Array(NX * NY * NZ);
  const at = (x: number, y: number, z: number) => (z * NY + y) * NX + x;
  for (let z = 0; z < NZ; z++) {
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < CX; x++) {
        const cz = z - Z0;
        const m = wheelAt(s, x, y, cz) || bodyAt(s, x, y, cz) || wingAt(s, x, y, cz) || cabinAt(s, x, y, cz) || mirrorAt(s, x, y, cz);
        if (m) mat[at(CX + x, y, z)] = mat[at(CX - 1 - x, y, z)] = m;
      }
    }
  }
  // Decals: painted on the first layer visible from the rear and from the front
  for (let x = 0; x < NX; x++) {
    const ax = x < CX ? CX - 1 - x : x - CX;
    for (let y = 0; y < 30; y++) {
      const paint = (list: Decal[], from: number, dir: number) => {
        const m = decalAt(list, ax, y);
        if (!m) return;
        for (let i = 0; i < 16; i++) {
          const k = at(x, y, from + i * dir);
          if (mat[k] === M.tire) return;
          if (!mat[k]) continue;
          for (let j = 0; j < 2; j++) if (mat[k + j * dir * NX * NY]) mat[k + j * dir * NX * NY] = m;
          return;
        }
      };
      paint(s.rear, Z0, 1);
      paint(s.front, Z0 + s.len, -1);
    }
  }
  // Strakes, vents and stripes on the flanks
  for (const [z0, y0, z1, y1, m] of s.side ?? []) {
    for (let z = Math.round(z0); z <= z1; z++) {
      for (let y = y0; y <= y1; y++) {
        for (let x = 0; x < 14; x++) {
          const k = at(x, y, z + Z0);
          if (!mat[k]) continue;
          if (mat[k] === M.body || mat[k] === M.second || mat[k] === M.seam) for (let j = 0; j < 2; j++) mat[k + j] = mat[at(NX - 1 - x - j, y, z + Z0)] = m;
          break;
        }
      }
    }
  }
  return { mat, normals: normalsOf(mat), len: s.len };
}

/** Points away from the bulk of the 7x7x7 voxels around, in separate passes along each axis */
function normalsOf(mat: Uint8Array): Float32Array {
  const strides = [1, NX, NX * NY];
  const sizes = [NX, NY, NZ];
  const pass = (src: Float32Array, axis: number, weighted: boolean) => {
    const out = new Float32Array(src.length);
    const [step, size] = [strides[axis], sizes[axis]];
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (!v) continue;
      const at = Math.floor(i / step) % size;
      for (let k = Math.max(-3, -at); k <= Math.min(3, size - 1 - at); k++) out[i + k * step] += weighted ? k * v : v;
    }
    return out;
  };
  const solid = Float32Array.from(mat, (m) => (m ? 1 : 0));
  const [bx, bz] = [pass(solid, 0, false), pass(solid, 2, false)];
  const parts = [pass(pass(bz, 1, false), 0, true), pass(pass(bz, 0, false), 1, true), pass(pass(bx, 1, false), 2, true)];
  const out = new Float32Array(mat.length * 3);
  for (let i = 0; i < mat.length; i++) {
    if (!mat[i]) continue;
    const l = Math.hypot(parts[0][i], parts[1][i], parts[2][i]) || 1;
    for (let a = 0; a < 3; a++) out[i * 3 + a] = parts[a][i] / l;
  }
  return out;
}

function normalAt(m: Model, x: number, y: number, z: number): [number, number, number] {
  const k = ((z * NY + y) * NX + x) * 3;
  return [m.normals[k], m.normals[k + 1], m.normals[k + 2]];
}

const INK = hex('#1a1426');
const SHADOW = hex('#2b1b4d');
const LIGHT = hex('#fff6d8');

/** 5-tone ramp: shadows lean violet, highlights lean cream. */
function ramp(c: string): number[] {
  const b = hex(c);
  return [mix(b, SHADOW, 0.62), mix(b, SHADOW, 0.36), mix(b, SHADOW, 0.12), b, mix(b, LIGHT, 0.45)];
}

const flat = (c: string) => new Array<number>(5).fill(hex(c));

const COMMON: number[][] = [];
COMMON[M.glass] = ['#2b2c40', '#35374e', '#43465f', '#555a76', '#d3dce6'].map(hex);
COMMON[M.black] = ['#15121d', '#1d1a27', '#272433', '#343042', '#4a4559'].map(hex);
COMMON[M.tire] = ['#14111c', '#1a1724', '#221e2d', '#2d2839', '#3b3549'].map(hex);
COMMON[M.rim] = ['#6f7299', '#8d91b8', '#aab0d4', '#cbd0ea', '#ffffff'].map(hex);
COMMON[M.head] = flat('#fff3b8');
COMMON[M.plate] = flat('#f3f1e6');
COMMON[M.orange] = flat('#ff9d2e');
COMMON[M.chrome] = ['#7c7a92', '#a3a1b8', '#c9c8d8', '#e9e9f2', '#ffffff'].map(hex);
COMMON[M.exhaust] = ['#4b4860', '#6e6a85', '#8f8ba6', '#b3b0c6', '#dad8e6'].map(hex);
COMMON[M.seat] = ramp('#a5683c');
COMMON[M.seam] = flat('#1a1426');
COMMON[M.white] = flat('#ffe3d6');

export interface CarView {
  /** Rotation in radians. 0 = seen from behind, positive = nose to the right */
  yaw: number;
  pitch?: number;
  /** Pixels per voxel */
  scale?: number;
  brake?: boolean;
}

const models = new Map<string, Model>();

function modelOf(car: CarDef): Model {
  let m = models.get(car.id);
  if (!m) models.set(car.id, (m = build(car.shape)));
  return m;
}

function rampsOf(car: CarDef, paint: number, brake: boolean): number[][] {
  const [main, second] = car.paints[paint];
  const colors = COMMON.slice();
  colors[M.body] = ramp(main);
  colors[M.second] = ramp(second);
  if (car.rim) colors[M.rim] = ramp(car.rim);
  colors[M.tail] = brake
    ? ['#ff3b30', '#ff3b30', '#ff5a48', '#ff7a60', '#ffd0b8'].map(hex)
    : ['#a81733', '#a81733', '#bd1f36', '#d42c3a', '#f0665a'].map(hex);
  // 5 key tones become 13, for soft shading
  return colors.map((c) => c && smooth(c, 3));
}

/** Casts one orthographic ray per pixel against the voxel grid. */
export function renderCar(car: CarDef, paint: number, view: CarView): Sprite {
  const model = modelOf(car);
  const { mat, len } = model;
  const { yaw, pitch = 0.24, scale = 1, brake = false } = view;
  const ramps = rampsOf(car, paint, brake);

  // The camera orbits the opposite way to the car
  const sy = Math.sin(-yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const fx = sy * cp;
  const fy = -sp;
  const fz = cy * cp;
  const rx = cy;
  const rz = -sy;
  const ux = sy * sp;
  const uy = cp;
  const uz = cy * sp;
  // Light fixed to the camera: above, to the left and slightly behind
  const lx = ux * 0.78 - fx * 0.42 - rx * 0.38;
  const ly = uy * 0.78 - fy * 0.42;
  const lz = uz * 0.78 - fz * 0.42 - rz * 0.38;

  const w = Math.ceil((Math.abs(cy) * 66 + Math.abs(sy) * (len + 10)) * scale) + 6;
  const h = Math.ceil((44 * cp + (len + 10) * sp * Math.abs(cy) + 60 * sp * Math.abs(sy)) * scale) + 6;
  const data = new Uint32Array(w * h);
  const depth = new Float32Array(w * h).fill(1e9);
  const oz = Z0 + len / 2;

  for (let py = 1; py < h - 1; py++) {
    for (let px = 1; px < w - 1; px++) {
      const a = (px + 0.5 - w / 2) / scale;
      const b = (h / 2 - py - 0.5) / scale;
      const x0 = CX + rx * a + ux * b;
      const y0 = 21 + uy * b;
      const z0 = oz + rz * a + uz * b;
      // clip against the grid box
      let t0 = -200;
      let t1 = 200;
      const clip = (o: number, d: number, max: number) => {
        if (Math.abs(d) < 1e-6) {
          if (o < 0 || o >= max) t1 = -1e9;
          return;
        }
        const p = -o / d;
        const q = (max - o) / d;
        t0 = Math.max(t0, Math.min(p, q));
        t1 = Math.min(t1, Math.max(p, q));
      };
      clip(x0, fx, NX);
      clip(y0, fy, NY);
      clip(z0, fz, NZ);
      if (t0 >= t1) continue;
      t0 += 1e-3;
      // DDA, voxel by voxel
      let X = Math.floor(x0 + fx * t0);
      let Y = Math.floor(y0 + fy * t0);
      let Z = Math.floor(z0 + fz * t0);
      const ix = fx > 0 ? 1 : -1;
      const iz = fz > 0 ? 1 : -1;
      const dx = Math.abs(1 / fx);
      const dy = Math.abs(1 / fy);
      const dz = Math.abs(1 / fz);
      let tx = ((fx > 0 ? X + 1 : X) - x0) / fx;
      let ty = (Y - y0) / fy;
      let tz = ((fz > 0 ? Z + 1 : Z) - z0) / fz;
      if (tx !== tx) tx = 1e9;
      if (tz !== tz) tz = 1e9;
      let t = t0;
      while (X >= 0 && Y >= 0 && Z >= 0 && X < NX && Y < NY && Z < NZ) {
        const m = mat[(Z * NY + Y) * NX + X];
        if (m) {
          const n = normalAt(model, X, Y, Z);
          let l = n[0] * lx + n[1] * ly + n[2] * lz;
          // diagonal glass glare
          if (m === M.glass) l = l * 0.5 + ((a + b * 1.2 + 300) % 26 < 6 ? 0.5 : 0);
          let t5 = (l + 0.2) / 0.3;
          if (m === M.body || m === M.second) {
            // Paint picks up the sky above and the dark road below
            t5 += Math.max(-1.1, Math.min(0.35, (Y - 15) * 0.075));
          }
          const i = py * w + px;
          data[i] = ramps[m][Math.max(0, Math.min(12, Math.round(t5 * 3)))];
          if (l > 0.955 && m === M.body) data[i] = mix(data[i], 0xffffffff, 0.45);
          depth[i] = t;
          break;
        }
        if (tx < ty && tx < tz) {
          t = tx;
          tx += dx;
          X += ix;
        } else if (ty < tz) {
          t = ty;
          ty += dy;
          Y--;
        } else {
          t = tz;
          tz += dz;
          Z += iz;
        }
      }
    }
  }

  // Outer outline, plus lines wherever depth jumps
  let out = data.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const near = Math.min(depth[i - 1], depth[i + 1], depth[i - w], depth[i + w]);
      if (!data[i]) {
        if (near < 1e8) out[i] = mix(data[i - 1] || data[i + 1] || data[i - w] || data[i + w], INK, 0.8);
      } else if (depth[i] - near > 9) {
        out[i] = mix(data[i], INK, 0.5);
      }
    }
  }
  // At large sizes the ink gets thicker too
  if (scale > 1.4) {
    const fat = out.slice();
    for (let i = w; i < fat.length - w; i++) {
      if (!out[i] && (out[i - 1] || out[i + 1] || out[i - w] || out[i + w])) fat[i] = INK;
    }
    out = fat;
  }
  return trim({ w, h, data: out });
}

function trim(s: Sprite): Sprite {
  let top = 0;
  let bottom = s.h - 1;
  const empty = (y: number) => {
    for (let x = 0; x < s.w; x++) if (s.data[y * s.w + x]) return false;
    return true;
  };
  while (top < bottom && empty(top)) top++;
  while (bottom > top && empty(bottom)) bottom--;
  return { w: s.w, h: bottom - top + 1, data: s.data.slice(top * s.w, (bottom + 1) * s.w) };
}

/** Packed quads for WebGL: x, y, z, material, then the normal (3 bytes) and one spare */
export interface CarMesh {
  data: ArrayBuffer;
  quads: number;
  /** Distance from the model's origin to its centre, front axle and wheel pivots */
  middle: number;
  axle: number;
  pivot: number;
  wheel: number;
}

/** Every visible face of the car. `lod` 2 merges voxels in blocks of 2x2x2, for cars far away. */
export function carMesh(car: CarDef, lod: 1 | 2): CarMesh {
  const model = modelOf(car);
  const { mat } = model;
  const [w, h, d] = [NX / lod, NY / lod, NZ / lod];
  let grid = mat;
  if (lod === 2) {
    grid = new Uint8Array(w * h * d);
    for (let z = 0; z < d; z++) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const found: number[] = [];
          for (let i = 0; i < 8; i++) {
            const m = mat[((z * 2 + (i >> 2)) * NY + y * 2 + ((i >> 1) & 1)) * NX + x * 2 + (i & 1)];
            if (m) found.push(m);
          }
          // The most common material wins
          if (found.length > 2) grid[(z * h + y) * w + x] = found.sort((a, b) => found.filter((m) => m === b).length - found.filter((m) => m === a).length)[0];
        }
      }
    }
  }
  const solid = (x: number, y: number, z: number) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && grid[(z * h + y) * w + x] > 0;
  let out = new Uint8Array(1 << 19);
  let o = 0;
  for (let z = 0; z < d; z++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const m = grid[(z * h + y) * w + x];
        if (!m) continue;
        for (let f = 0; f < 6; f++) {
          const axis = f >> 1;
          const dir = f & 1 ? 1 : -1;
          // Nobody looks at the underside
          if (f === 2 && !y) continue;
          if (solid(axis === 0 ? x + dir : x, axis === 1 ? y + dir : y, axis === 2 ? z + dir : z)) continue;
          if (o + 32 > out.length) {
            const more = new Uint8Array(out.length * 2);
            more.set(out);
            out = more;
          }
          const k = ((z * lod * NY + y * lod) * NX + x * lod) * 3;
          for (let c = 0; c < 4; c++) {
            // Corners in ring order: 00, 10, 11, 01
            const u = c === 1 || c === 2 ? 1 : 0;
            const v = c > 1 ? 1 : 0;
            const side = f & 1;
            out[o++] = (x + (axis === 0 ? side : u)) * lod;
            out[o++] = (y + (axis === 1 ? side : axis === 0 ? u : v)) * lod;
            out[o++] = (z + (axis === 2 ? side : v)) * lod;
            out[o++] = m;
            for (let i = 0; i < 3; i++) out[o++] = Math.round(model.normals[k + i] * 127);
            o++;
          }
        }
      }
    }
  }
  const { wheel, hw, len } = car.shape;
  return { data: out.slice(0, o).buffer, quads: o / 32, middle: Z0 + len / 2, axle: Z0 + wheel.front, pivot: hw - wheel.w / 2, wheel: wheel.r };
}

/** Colour ramps of every material, one row per material */
export function carPalette(car: CarDef, paint: number, brake: boolean): { w: number; h: number; data: Uint32Array } {
  const ramps = rampsOf(car, paint, brake);
  const data = new Uint32Array(13 * 20);
  ramps.forEach((r, m) => r && data.set(r, m * 13));
  return { w: 13, h: 20, data };
}
