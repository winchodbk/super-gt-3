/** WebGL2 renderer, no libraries. The world is drawn in 3D into a tiny buffer and scaled up in whole pixels. */
import { carById, CarDef } from './cars';
import { bayer, hex, mix, Sprite } from './pixels';
import { Race, Racer, REF_SPEED } from './race';
import { Director } from './replay';
import { makeSky, PropSprite } from './scenery';
import { CAR, DECAL, GROUND, POINT, POST, SKY, SOLID, SPRITE, WATER } from './shaders';
import { HALF, SEG, Track } from './tracks';
import { carMesh, carPalette } from './voxel';
import { buildWorld, Chunk, World } from './world';

type V3 = [number, number, number];

/** World units per voxel: the cars come out 1.8 m wide and rather short */
const VOXEL = 5;
const NEAR = 70;
const DAY_FOG = 95000;
/** Signs that can be read from both sides */
const BOARDS = /^(gantry|ad\d|dragongate|mallsign)$/;
/** Tyre marks kept on the ground */
const MARKS = 260;
/** LOW, MEDIUM, HIGH: lines on screen, how far you can see (1 = the haze of the track) and how far cars keep their detail */
export const QUALITY = [
  { label: 'LOW', lines: 180, sight: 0.6, detail: 1100 },
  { label: 'MEDIUM', lines: 216, sight: 1, detail: 1700 },
  { label: 'HIGH', lines: 432, sight: 1, detail: 5200 },
];

interface Program {
  id: WebGLProgram;
  at: Record<string, WebGLUniformLocation | null>;
}
interface Mesh {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  index?: WebGLBuffer;
  count: number;
  chunks?: Chunk[];
}
interface CarModel extends Mesh {
  shape: [number, number, number, number];
}
interface Camera {
  p: V3;
  right: V3;
  up: V3;
  front: V3;
  focal: number;
}
interface Particle {
  p: V3;
  v: V3;
  life: number;
  age: number;
  size: number;
  grow: number;
  color: V3;
}

const rgb = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as V3;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Renderer {
  /** Size of the overlay, which is always about 216 lines tall */
  w = 0;
  h = 0;
  /** Size of the world: depends on the quality */
  private W = 0;
  private H = 0;
  private quality = 1;
  private readonly gl: WebGL2RenderingContext;
  private readonly ui: CanvasRenderingContext2D;
  private prog!: Record<'sky' | 'ground' | 'solid' | 'water' | 'sprite' | 'decal' | 'point' | 'car' | 'post', Program>;
  private frameBuffer!: WebGLFramebuffer;
  private target?: WebGLTexture;
  private depth?: WebGLRenderbuffer;

  // The loaded track
  private track!: Track;
  private director!: Director;
  private pool: World['water'];
  private sky?: WebGLTexture;
  private meshes: { ground?: Mesh; solid?: Mesh; shadows?: Mesh; glows?: Mesh } = {};
  private sprites: { mesh: Mesh; tex: WebGLTexture; board: boolean }[] = [];
  private map?: { canvas: HTMLCanvasElement; size: number; track: Track };

  // Kept for the whole session
  private readonly models = new Map<string, CarModel>();
  private readonly palettes = new Map<string, WebGLTexture>();
  private readonly loose: Mesh;
  private readonly dots: Mesh;
  private readonly quads: WebGLBuffer;

  // Camera and effects
  private seen?: Race;
  private yaw = 0;
  private pitch = 0;
  private rush = 0;
  private lean: V3 = [0, 0, 0];
  private speed = 0;
  private time = 0;
  private particles: Particle[] = [];
  private marks: number[] = [];
  private readonly lastWheels = new Map<Racer, V3[]>();
  /** How wet everything looks, 0..1 */
  private wet = 0;
  private pose = { h: 0, pitch: 0 };
  private overlay = false;
  /** Paint the racing line on the road */
  guide = true;
  private stage?: ImageData;
  private frame = 0;

  constructor(world: HTMLCanvasElement, ui: HTMLCanvasElement) {
    const gl = world.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('SUPER GT 3 needs WebGL 2');
    this.gl = gl;
    this.ui = ui.getContext('2d')!;
    this.loose = this.mesh([3, 4, 4]);
    this.dots = this.mesh([4, 4]);
    // Every car shares the same list of indices: 0 1 2, 0 2 3, 4 5 6...
    const list = new Uint32Array(60000 * 6);
    for (let i = 0; i < 60000; i++) list.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
    this.quads = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quads);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
  }

  /** Shaders are compiled for the quality in use, so the cheap ones do not even mention the expensive effects */
  setQuality(q: number): void {
    if (this.prog && q === this.quality) return;
    this.quality = q;
    for (const p of Object.values(this.prog ?? {})) this.gl.deleteProgram(p.id);
    const make = (src: [string, string]) => this.program(src.map((s) => s.replace('es\n', `es\n#define QUALITY ${q}\n`)) as [string, string]);
    this.prog = {
      sky: make(SKY), ground: make(GROUND), solid: make(SOLID), water: make(WATER), sprite: make(SPRITE),
      decal: make(DECAL), point: make(POINT), car: make(CAR), post: make(POST),
    };
  }

  /** Overlay size first, world size after */
  resize(uiW: number, uiH: number, w: number, h: number): void {
    const { gl } = this;
    [this.w, this.h, this.W, this.H] = [uiW, uiH, w, h];
    gl.deleteTexture(this.target ?? null);
    gl.deleteRenderbuffer(this.depth ?? null);
    this.target = this.texture({ w, h, data: new Uint32Array(w * h) }, false);
    this.depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    this.frameBuffer ??= gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frameBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    this.ui.imageSmoothingEnabled = false;
  }

  setWorld(track: Track, props: Record<string, PropSprite>): void {
    const { gl } = this;
    for (const m of [...Object.values(this.meshes), ...this.sprites.map((s) => s.mesh)]) this.drop(m);
    for (const s of this.sprites) gl.deleteTexture(s.tex);
    gl.deleteTexture(this.sky ?? null);
    const world = buildWorld(track, props);
    this.track = track;
    this.director = new Director(track);
    this.pool = world.water;
    this.meshes = {
      ground: this.mesh([3, 3, 4, 1], world.ground, world.groundIndex),
      solid: this.mesh([3, 3, 4], world.solid),
      shadows: this.mesh([3, 4, 4], world.shadows),
      glows: this.mesh([3, 4, 4], world.glows),
    };
    this.meshes.ground!.chunks = world.groundChunks;
    this.meshes.solid!.chunks = world.solidChunks;
    this.sprites = [...world.sprites].map(([name, data]) => ({ mesh: this.mesh([3, 2, 3], data), tex: this.texture(props[name], true), board: BOARDS.test(name) }));
    this.sky = this.texture(makeSky(track.def), false);
  }

  // ---- Race ----

  race(race: Race, dt: number, mirror: boolean): void {
    this.time += dt;
    if (this.seen !== race) this.reset(race);
    this.wet = this.track.def.theme.rain ? 1 : race.wet;
    const p = race.star ?? race.player;
    const pct = p.speed / REF_SPEED;
    // The camera trails the direction you are moving in, so you see the car turn
    const moving = Math.min(1, Math.hypot(p.vx, p.vz) / 1500);
    const way = Math.atan2(p.vz, p.vx);
    const target = moving > 0.3 && Math.abs(wrap(way - p.heading)) < 1.5 ? p.heading + wrap(way - p.heading) * 0.55 : p.heading;
    this.yaw = wrap(this.yaw + wrap(target - this.yaw) * Math.min(1, dt * 6.5));
    this.rush += ((p.boosting ? 1 : p.slipstream * 0.3) - this.rush) * Math.min(1, dt * 5);
    const accel = clamp((p.speed - this.speed) / Math.max(dt, 0.001) / REF_SPEED, -1, 1);
    this.speed = p.speed;
    const roll = clamp(p.spin * pct * 0.075, -0.075, 0.075);
    this.lean[0] += (roll - this.lean[0]) * Math.min(1, dt * 7);
    this.lean[1] += (clamp(accel * 0.06, -0.035, 0.03) - this.lean[1]) * Math.min(1, dt * 6);
    this.lean[2] = clamp(p.wheels * 1.25, -0.45, 0.45);
    this.effects(race, dt);

    const cars = this.cars(race);
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frameBuffer);
    this.scene(race, race.star ? this.television(race, race.star) : this.chase(race, pct, dt), cars, [0, 0, this.W, this.H], false);
    let frame = [0, 0, 0, 0];
    if (mirror) {
      const k = this.H / this.h;
      const w = Math.round(Math.min(this.W * 0.34, 150 * k));
      const h = Math.round(w * 0.24);
      const box: [number, number, number, number] = [(this.W - w) >> 1, this.H - h - Math.round(5 * k), w, h];
      const y = race.heightAt(p.dist) + p.air + 215;
      const cam = this.camera([p.px, y, p.pz], p.heading + Math.PI, -this.pose.pitch * 0.8 - 0.05, w * 0.95);
      this.scene(race, cam, cars.filter((c) => !c.player), box, true);
      frame = [box[0], box[1], box[0] + w, box[1] + h];
    }
    // Finishing touches, straight to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.W, this.H);
    gl.disable(gl.DEPTH_TEST);
    const { id, at } = this.prog.post;
    gl.useProgram(id);
    gl.bindTexture(gl.TEXTURE_2D, this.target!);
    gl.uniform2f(at['uSize'], this.W, this.H);
    gl.uniform1i(at['uPx'], Math.max(1, Math.floor(this.H / this.h)));
    gl.uniform4f(at['uMirror'], frame[0], frame[1], frame[2], frame[3]);
    gl.uniform1f(at['uRush'], this.rush);
    gl.uniform1f(at['uRain'], race.segAt(p.dist).tunnel ? 0 : Math.min(1, this.wet * 4));
    gl.uniform1f(at['uGloom'], race.wet);
    gl.uniform1f(at['uTime'], this.time);
    // A soft glow behind the clouds every now and then, never a strobe
    const bolt = this.time % 17;
    gl.uniform1f(at['uFlash'], this.track.def.theme.storm && !race.segAt(p.dist).tunnel ? Math.exp(-Math.abs(bolt - 1) * (bolt < 1 ? 14 : 2.6)) : 0);
    gl.bindVertexArray(this.loose.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.overlay) this.ui.clearRect(0, 0, this.w, this.h);
    this.overlay = false;
  }

  private reset(race: Race): void {
    this.seen = race;
    this.yaw = race.player.heading;
    this.pitch = race.segAt(race.player.dist).grade;
    this.speed = race.player.speed;
    this.particles = [];
    this.marks = [];
    this.lastWheels.clear();
    this.lean = [0, 0, 0];
  }

  private camera(p: V3, yaw: number, pitch: number, focal: number): Camera {
    const front: V3 = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];
    const right: V3 = [-Math.sin(yaw), 0, Math.cos(yaw)];
    return { p, front, right, up: cross(right, front), focal };
  }

  /** The view of whichever trackside camera has the car in sight */
  private television(race: Race, star: Racer): Camera {
    const { p, zoom } = this.director.shot(race, star);
    const d: V3 = [star.px - p[0], race.heightAt(star.dist) + star.air + 90 - p[1], star.pz - p[2]];
    return this.camera(p, Math.atan2(d[2], d[0]), Math.atan2(d[1], Math.hypot(d[0], d[2])), Math.min(this.H * 0.95, this.W * 0.66) * zoom);
  }

  private chase(race: Race, pct: number, dt: number): Camera {
    const p = race.player;
    const seg = race.segAt(p.dist);
    const back = 880 + pct * 130 + this.rush * 130;
    const y = race.heightAt(p.dist) + p.air * 0.8;
    const slope = (race.heightAt(p.dist + 1400) - race.heightAt(p.dist - 300)) / 1700;
    this.pitch += (slope - this.pitch) * Math.min(1, dt * 5);
    let x = p.px - Math.cos(this.yaw) * back;
    let z = p.pz - Math.sin(this.yaw) * back;
    const behind = race.segAt(p.dist - back);
    if (seg.tunnel || behind.tunnel) {
      // Never through the tunnel walls
      const side = -(x - behind.x) * Math.sin(behind.heading) + (z - behind.z) * Math.cos(behind.heading);
      const fix = clamp(side, -HALF * 1.12, HALF * 1.12) - side;
      x -= Math.sin(behind.heading) * fix;
      z += Math.cos(behind.heading) * fix;
    }
    const shake = p.shake * 9;
    const ground = race.heightAt(p.dist - back);
    const cy = Math.max(y + 345 - this.pitch * back * 0.85, ground + 210) + (Math.random() - 0.5) * shake;
    const cam = this.camera([x, cy, z], this.yaw + (Math.random() - 0.5) * shake * 0.0009, Math.atan(this.pitch) * 0.85 - 0.15, 1);
    cam.focal = Math.min(this.H * 0.95, this.W * 0.66) * (1 - pct * 0.07 - this.rush * 0.1);
    return cam;
  }

  /** Draws the world from a camera into a rectangle of the buffer */
  private scene(race: Race, cam: Camera, cars: CarPose[], box: [number, number, number, number], flip: boolean): void {
    const { gl, prog } = this;
    const { theme } = this.track.def;
    const { sight, detail } = QUALITY[this.quality];
    const fog = (theme.fog ?? DAY_FOG) * (flip ? Math.min(0.7, sight) : sight);
    const far = fog * 1.02;
    const [bx, by, bw, bh] = box;
    gl.viewport(bx, by, bw, bh);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(bx, by, bw, bh);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // Perspective times view, column by column
    const kx = ((flip ? -2 : 2) * cam.focal) / bw;
    const ky = (2 * cam.focal) / bh;
    const [za, zb] = [(far + NEAR) / (far - NEAR), (-2 * far * NEAR) / (far - NEAR)];
    const { right: R, up: U, front: F } = cam;
    const [tr, tu, tf] = [-dot(R, cam.p), -dot(U, cam.p), -dot(F, cam.p)];
    const vp = new Float32Array(16);
    for (let i = 0; i < 3; i++) vp.set([R[i] * kx, U[i] * ky, F[i] * za, F[i]], i * 4);
    vp.set([tr * kx, tu * ky, tf * za + zb, tf], 12);

    const sun = unit(theme.dusk ? [0.75, 0.42, 0.35] : theme.night ? [-0.3, 0.8, 0.45] : [0.42, 0.78, 0.4]);
    const night = theme.night ? 1 : 0;
    const lead = race.star ?? race.player;
    const beam: V3 = [Math.cos(lead.heading), 0, Math.sin(lead.heading)];
    const lampY = race.heightAt(lead.dist);
    const use = (p: Program) => {
      gl.useProgram(p.id);
      gl.uniformMatrix4fv(p.at['uVP'], false, vp);
      gl.uniform3fv(p.at['uCam'], cam.p);
      gl.uniform3fv(p.at['uHaze'], rgb(theme.haze));
      gl.uniform1f(p.at['uFog'], fog);
      gl.uniform1f(p.at['uTime'], this.time);
      gl.uniform1f(p.at['uCloud'], theme.night ? 0 : 1 - this.wet);
      gl.uniform3fv(p.at['uSun'], sun);
      gl.uniform4f(p.at['uLamp'], lead.px, lampY, lead.pz, night);
      gl.uniform2f(p.at['uBeam'], beam[0], beam[2]);
      gl.uniform3fv(p.at['uSide'], R);
      return p.at;
    };
    const level = Math.hypot(F[0], F[2]) || 1;
    const look = [F[0] / level, F[2] / level];
    const spread = (bw / 2 / cam.focal) * 1.12;
    const edge = Math.hypot(1, spread);
    const draw = (m: Mesh | undefined) => {
      if (!m?.count) return;
      gl.bindVertexArray(m.vao);
      const part = (from: number, count: number) => {
        if (m.index) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
        else gl.drawArrays(gl.TRIANGLES, from, count);
      };
      if (!m.chunks) return part(0, m.count);
      // Skip what is behind, too far away or off to the sides. Neighbours go in a single call
      let [from, count] = [0, 0];
      for (const c of m.chunks) {
        const [dx, dz] = [c.x - cam.p[0], c.z - cam.p[2]];
        const ahead = dx * look[0] + dz * look[1];
        const side = Math.abs(dz * look[0] - dx * look[1]);
        if (!c.count || ahead < -c.r || ahead > far + c.r || side > Math.max(0, ahead) * spread + c.r * edge) continue;
        if (from + count !== c.from) {
          if (count) part(from, count);
          [from, count] = [c.from, 0];
        }
        count += c.count;
      }
      if (count) part(from, count);
    };

    // Sky
    gl.disable(gl.DEPTH_TEST);
    let at = use(prog.sky);
    gl.uniform3fv(at['uRight'], R);
    gl.uniform3fv(at['uUp'], U);
    gl.uniform3fv(at['uFront'], F);
    gl.uniform4f(at['uView'], bx + bw / 2, by + bh / 2, flip ? -cam.focal : cam.focal, cam.focal);
    gl.bindTexture(gl.TEXTURE_2D, this.sky!);
    gl.bindVertexArray(this.loose.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    at = use(prog.ground);
    gl.uniform3fv(at['uGround[0]'], theme.ground.flatMap(rgb));
    gl.uniform3fv(at['uRoad[0]'], theme.road.flatMap(rgb));
    gl.uniform3fv(at['uKerb[0]'], theme.rumble.flatMap(rgb));
    gl.uniform3fv(at['uLine'], rgb(theme.line));
    gl.uniform3fv(at['uRock'], rgb(theme.rock[1]));
    gl.uniform1f(at['uLap'], this.track.length);
    gl.uniform1i(at['uStreet'], theme.street ? 1 : 0);
    gl.uniform1i(at['uPaved'], theme.paved ? 1 : 0);
    gl.uniform3fv(at['uHills[0]'], (theme.hills ?? theme.ground).flatMap(rgb));
    gl.uniform1f(at['uWet'], this.wet);
    const [s0, s1] = this.track.def.slabs ?? [0, 0];
    gl.uniform2f(at['uSlabs'], s0 * this.track.length, s1 * this.track.length);
    draw(this.meshes.ground);
    use(prog.solid);
    draw(this.meshes.solid);

    if (this.pool) {
      at = use(prog.water);
      gl.uniform4f(at['uPool'], this.pool.x, this.pool.y, this.pool.z, this.pool.r);
      gl.bindVertexArray(this.loose.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 144);
    }

    at = use(prog.sprite);
    gl.uniform1f(at['uDim'], 1);
    for (const s of this.sprites) {
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform1i(at['uBack'], s.board ? (flip ? 1 : 2) : 0);
      draw(s.mesh);
    }

    // Shadows and tyre marks lie on the ground: no depth writes, and the outline ids stay as they are
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -4);
    use(prog.decal);
    draw(this.meshes.shadows);
    const flat = [...this.marks];
    if (this.guide && !flip && !race.demo && race.phase !== 'finished') this.racingLine(flat, race);
    if (race.options.lesson) this.finishMark(flat, race);
    for (const c of cars) if (!c.ghost) this.shadow(flat, c);
    this.refill(this.loose, flat);
    draw(this.loose);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    at = use(prog.car);
    gl.uniform3fv(at['uSky'], rgb(theme.sky[Math.floor(theme.sky.length / 2)]));
    cars.forEach((c, i) => {
      const d: V3 = [c.p[0] - cam.p[0], c.p[1] - cam.p[1], c.p[2] - cam.p[2]];
      const away = dot(d, F);
      // Whoever gets between the camera and your car turns see-through
      const close = !flip && !race.star && !c.player && away < 640;
      if (away < (flip ? 60 : 260) || away > fog * 0.9) return;
      const m = this.model(c.car, away > (flip ? 700 : detail) ? 2 : 1);
      const { front, right, up } = c;
      const s = VOXEL;
      gl.uniformMatrix4fv(at['uModel'], false, [
        right[0] * s, right[1] * s, right[2] * s, 0, up[0] * s, up[1] * s, up[2] * s, 0,
        front[0] * s, front[1] * s, front[2] * s, 0, c.p[0], c.p[1], c.p[2], 1,
      ]);
      gl.uniform4fv(at['uShape'], m.shape);
      gl.uniform3fv(at['uLean'], c.lean);
      gl.uniform4f(at['uTag'], 0.15 + (i % 12) * 0.05, c.light, close ? 2 : c.ghost ? 1 : 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, this.palette(c.car, c.paint, c.brake));
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    });

    // Light and smoke
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
    use(prog.decal);
    draw(this.meshes.glows);
    const shine: number[] = [];
    for (const c of cars) this.lights(shine, c, !!theme.night);
    this.refill(this.loose, shine);
    draw(this.loose);
    if (!flip && this.particles.length) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      at = use(prog.point);
      gl.uniform2f(at['uFocal'], cam.focal, (40 * this.H) / this.h);
      this.refill(this.dots, this.particles.flatMap((q) => [...q.p, q.size + q.grow * q.age, ...q.color, Math.min(0.75, (1 - q.age / q.life) * 1.1)]));
      gl.bindVertexArray(this.dots.vao);
      gl.drawArrays(gl.POINTS, 0, this.dots.count);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Where every car is in the world, slope included */
  private cars(race: Race): CarPose[] {
    const add = (r: Pick<Racer, 'car' | 'paint' | 'dist' | 'heading' | 'air' | 'brake' | 'boosting'>, x: number, z: number, player: boolean, ghost: boolean, lean: V3): CarPose => {
      const h = r.heading;
      const seg = race.segAt(r.dist);
      const y = race.heightAt(r.dist);
      // Flat on the road, whichever way the car points: nose up or down and, when it is at an angle, leaning too
      const hill = (race.heightAt(r.dist + 260) - race.heightAt(r.dist - 260)) / 520;
      const slope = hill * Math.cos(h - seg.heading);
      const front = unit([Math.cos(h), slope + Math.min(0.12, r.air / 2500), Math.sin(h)]);
      const right = unit([-Math.sin(h), -hill * Math.sin(h - seg.heading), Math.cos(h)]);
      if (player) this.pose = { h, pitch: Math.atan(slope) };
      return {
        car: r.car, paint: r.paint, brake: r.brake, boost: r.boosting, player, ghost, lean,
        p: [x, y + r.air, z], ground: y, front, right, up: cross(right, front), light: seg.tunnel ? 0.62 : this.track.def.theme.night ? 0.72 : 1,
      };
    };
    const list = race.racers.map((r) =>
      add(r, r.px, r.pz, r.player, false, r.player ? this.lean : [clamp((r.spin * r.speed) / REF_SPEED * 0.075, -0.07, 0.07), r.brake ? -0.025 : 0.008, clamp(r.wheels * 1.25, -0.45, 0.45)]));
    const g = race.ghostPose();
    if (g) {
      const w = race.worldOf(g.dist, g.x);
      const { car, paint } = race.options.ghost!;
      list.push(add({ car: carById(car), paint, dist: g.dist, heading: w.heading + g.yaw, air: 0, brake: false, boosting: false }, w.x, w.z, false, true, [0, 0, 0]));
    }
    return list;
  }

  /**
   * Racing line for the next few corners: green to go, yellow to lift, red to brake.
   * It compares your speed with the fastest one that still lets you make the corner, so the first
   * red mark, with a bar across it, is your braking point.
   */
  private racingLine(out: number[], race: Race): void {
    const p = race.player;
    const from = Math.floor(p.dist / SEG) + 2;
    const speed = Math.max(p.speed, 1500);
    let braking = p.limitAt(race.segAt(p.dist)) < speed * 0.97;
    const quad = (dist: number, long: number, x: number, x2: number, wide: number, color: number[]) => {
      const [a, b] = [race.worldOf(dist, x), race.worldOf(dist + long, x2)];
      const v = (w: typeof a, s: number) => [w.x - Math.sin(w.heading) * s, w.y + 7, w.z + Math.cos(w.heading) * s, 0, 0, 0.5, 0.5, ...color];
      out.push(...v(a, -wide), ...v(a, wide), ...v(b, wide), ...v(a, -wide), ...v(b, wide), ...v(b, -wide));
    };
    for (let i = from; i < from + 62; i++) {
      const s = race.segAt(i * SEG);
      const over = speed / p.limitAt(s);
      const fade = Math.min(1, (from + 62 - i) / 18) * 0.8;
      const color = over > 1.03 ? [1, 0.2, 0.16] : over > 0.94 ? [1, 0.8, 0.15] : [0.2, 0.9, 0.42];
      quad(i * SEG, SEG * 0.62, s.line, race.segAt((i + 1) * SEG).line, 48, [...color, fade]);
      if (over > 1.03 && !braking) quad(i * SEG - 50, 70, s.line, s.line, 300, [1, 0.2, 0.16, fade]);
      braking = over > 1.03;
    }
  }

  /** Licence tests: the finish line, or the box to stop in, painted on the road */
  private finishMark(out: number[], race: Race): void {
    const { box } = race.options.lesson!;
    const paint = (dist: number, long: number, from: number, to: number, color: number[]) => {
      const [a, b] = [dist, dist + long].map((d) => [from, to].map((x) => race.worldOf(d, x)));
      const v = (w: { x: number; y: number; z: number }) => [w.x, w.y + 8, w.z, 0, 0, 0.5, 0.5, ...color];
      out.push(...v(a[0]), ...v(a[1]), ...v(b[1]), ...v(a[0]), ...v(b[1]), ...v(b[0]));
    };
    if (box) for (let i = 0; i < box; i++) paint(race.goal + i * SEG, SEG, -0.96, 0.96, [0.25, 0.65, 1, i === 0 || i === box - 1 ? 0.85 : 0.4]);
    else for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) paint(race.goal + r * 130, 130, -0.96 + i * 0.16, -0.8 + i * 0.16, (i + r) % 2 ? [1, 1, 1, 0.9] : [0.08, 0.06, 0.12, 0.9]);
  }

  private shadow(out: number[], c: CarPose): void {
    const [w, l] = [205, 285];
    const lift = (c.p[1] - c.ground) * 0.35;
    const y = c.ground + 9;
    const corner = (a: number, b: number) => {
      const slope = (c.front[1] / Math.hypot(c.front[0], c.front[2])) * b * l;
      return [c.p[0] + lift + c.right[0] * a * w + c.front[0] * b * l, y + slope, c.p[2] + lift + c.right[2] * a * w + c.front[2] * b * l, 0, 0, a / 2 + 0.5, b / 2 + 0.5, 0.05, 0.03, 0.12, 0.72];
    };
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(...corner(a, b));
  }

  /** Tail lights, headlights and turbo flames */
  private lights(out: number[], c: CarPose, night: boolean): void {
    if (c.ghost) return;
    const { hw, len } = c.car.shape;
    const glow = (side: number, up: number, along: number, size: number, color: V3, a: number) => {
      const p = [0, 1, 2].map((i) => c.p[i] + (c.right[i] * side + c.up[i] * up + c.front[i] * along) * VOXEL);
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(p[0], p[1], p[2], x * size, y * size, x / 2 + 0.5, y / 2 + 0.5, ...color, a);
    };
    for (const s of [-1, 1]) {
      if (c.brake || night) glow(s * hw * 0.68, 17, -len / 2 - 2, c.brake ? 75 : 48, [1, 0.15, 0.12], c.brake ? 0.75 : 0.5);
      if (night) glow(s * hw * 0.68, 15, len / 2 + 2, 85, [1, 0.92, 0.7], 0.75);
      if (c.boost) glow(s * hw * 0.4, 8, -len / 2 - 5, 45 + Math.random() * 45, [0.45, 0.75, 1], 0.9);
    }
  }

  // ---- Smoke, dust, sparks and tyre marks ----

  private effects(race: Race, dt: number): void {
    // Yours always; the others when they are close enough to see it
    for (const r of race.racers) if (r.player || Math.abs(r.dist - (race.star ?? race.player).dist) < 9000) this.trail(race, r, dt);
    for (const q of this.particles) {
      q.age += dt;
      for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt;
      q.v[0] *= 1 - 2 * dt;
      q.v[2] *= 1 - 2 * dt;
    }
    this.particles = this.particles.filter((q) => q.age < q.life);
  }

  /** What the wheels of a car leave behind */
  private trail(race: Race, r: Racer, dt: number): void {
    const { theme } = this.track.def;
    const y = race.heightAt(r.dist);
    const [cos, sin] = [Math.cos(r.heading), Math.sin(r.heading)];
    const { wheel, hw, len } = r.car.shape;
    const spot = (side: number, along: number, up = 6): V3 => [r.px + (cos * along - sin * side) * VOXEL, y + up, r.pz + (sin * along + cos * side) * VOXEL];
    const wheels = [spot(-hw + 4, wheel.rear - len / 2), spot(hw - 4, wheel.rear - len / 2)];
    const fast = r.speed > 1200 && r.air < 20;
    // Tyres past their limit, sideways or spinning under power
    const loose = clamp(Math.max((r.slip.rear - 0.95) * 1.3, (r.slip.front - 1.1) * 0.7, r.slip.power * 1.4 - 0.25, r.drifting ? 0.5 : 0), 0, 1);
    const skid = r.speed > 300 && r.air < 20 && !r.offroad && loose > 0.04;
    const rich = this.quality === 2 ? 1.6 : 1;
    const puff = (at: V3, life: number, size: number, grow: number, color: V3, kick = 1) =>
      this.particles.push({
        p: at, life, age: 0, size, grow, color,
        v: [r.vx * 0.25 + (Math.random() - 0.5) * 500 * kick, (60 + Math.random() * 200) * kick, r.vz * 0.25 + (Math.random() - 0.5) * 500 * kick],
      });
    for (const at of wheels) {
      if (skid && this.wet < 0.5 && Math.random() < dt * 34 * rich * Math.min(1, loose * 1.6 + 0.15)) puff([...at], 0.55 + Math.random() * 0.4, 45, 260, theme.night ? [0.5, 0.5, 0.62] : [0.92, 0.91, 0.95]);
      if (fast && r.offroad && Math.random() < dt * 40) puff([...at], 0.6, 40, 200, theme.paved ? [0.6, 0.57, 0.6] : [0.62, 0.52, 0.36], 1.3);
      // Spray
      if (fast && this.wet > 0.3 && !race.segAt(r.dist).tunnel && Math.random() < dt * 22 * rich * Math.min(1, r.speed / 7000)) puff([...at], 0.4, 40, 300, [0.78, 0.82, 0.88], 0.9);
    }
    if (r.shake > 0.45 && r.shake < 1.1 && fast) {
      const side = Math.sign(r.x) * hw;
      for (let i = 0; i < 2; i++) puff(spot(side, (Math.random() - 0.5) * len, 40), 0.25, 9, 0, [1, 0.85, 0.4], 2.4);
    }
    const last = this.lastWheels.get(r);
    if ((skid || (fast && r.offroad)) && last) {
      wheels.forEach((a, i) => {
        const b = last[i];
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 600) return;
        const [wx, wz] = [-sin * 17, cos * 17];
        const ink = r.offroad ? [0.3, 0.22, 0.14, 0.4] : [0.08, 0.06, 0.1, 0.12 + 0.4 * Math.min(1, loose * 2)];
        const v = (q: V3, s: number) => [q[0] + wx * s, q[1], q[2] + wz * s, 0, 0, 0.5, 0.5, ...ink];
        this.marks.push(...v(b, -1), ...v(b, 1), ...v(a, 1), ...v(b, -1), ...v(a, 1), ...v(a, -1));
      });
      if (this.marks.length > MARKS * 66) this.marks.splice(0, 132);
    }
    this.lastWheels.set(r, wheels);
  }

  // ---- Overlay: minimap and garage ----

  minimap(track: Track, right: number, top: number, size: number, racers: Racer[] = [], ghost?: { dist: number }): void {
    const { segs } = track;
    const left = right - size;
    const wide = size > 100;
    const pad = 8;
    if (this.map?.track !== track || this.map.size !== size) {
      // The outline never changes: draw it once
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.ceil(size + pad * 2);
      const c = canvas.getContext('2d')!;
      const stroke = (w: number, color: string) => {
        c.fillStyle = color;
        for (const s of segs) c.fillRect(Math.round(pad + s.mx * size - w / 2), Math.round(pad + s.my * size - w / 2), w, w);
      };
      stroke(wide ? 7 : 4, '#1a1426');
      stroke(wide ? 4 : 2, '#ffffff');
      const s = wide ? 9 : 5;
      c.fillStyle = '#e2473f';
      c.fillRect(Math.round(pad + segs[0].mx * size - s / 2), Math.round(pad + segs[0].my * size - s / 2), s, s);
      this.map = { canvas, size, track };
    }
    const { ui } = this;
    ui.drawImage(this.map.canvas, Math.round(left - pad), Math.round(top - pad));
    const mark = (dist: number, d: number, color: string, rim = '#1a1426') => {
      const s = segs[((Math.floor(dist / SEG) % segs.length) + segs.length) % segs.length];
      for (const [k, c] of [[d + 2, rim], [d, color]] as [number, string][]) {
        ui.fillStyle = c;
        ui.fillRect(Math.round(left + s.mx * size - k / 2), Math.round(top + s.my * size - k / 2), k, k);
      }
    };
    for (const r of racers) if (!r.player) mark(r.dist, 3, r.car.paints[r.paint][0]);
    // The ghost: hollow, with a pale rim
    if (ghost) mark(ghost.dist, 3, '#43366b', '#bfe9ff');
    for (const r of racers) if (r.player) mark(r.dist, 5, '#ffd23f');
    this.overlay = true;
  }

  /** Garage stage: spotlight and chequered floor. Locked cars show as a silhouette. */
  showroom(car: Sprite, cx: number, cy: number, tint: number, locked = false): void {
    const { w, h } = this;
    const [c0, c1, c2] = ['#1b1433', '#2b1f52', '#44307a'].map(hex);
    const floor = Math.round(cy - 14);
    if (this.stage?.width !== w || this.stage.height !== h) this.stage = new ImageData(w, h);
    const data = new Uint32Array(this.stage.data.buffer);
    this.frame++;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let c: number;
        if (y < floor) {
          const d = 1.15 - Math.hypot((x - cx) / (w * 0.42), (y - floor) / (h * 0.75));
          const v = d + (((x + y + (this.frame >> 2)) >> 4) & 1 ? 0.12 : 0);
          c = v > 0.62 + bayer(x, y) * 0.3 ? c2 : v > 0.15 + bayer(x, y) * 0.4 ? c1 : c0;
        } else {
          const z = 900 / (y - floor + 7);
          const on = (Math.floor(((x - cx) * z) / 270 + 1000) + Math.floor(z / 3.2)) & 1;
          const glow = Math.hypot((x - cx) / 120, (y - cy) / 40);
          c = mix(on ? c1 : c0, tint, Math.max(0, 0.45 - glow * 0.3 - bayer(x, y) * 0.12));
          if (Math.hypot((x - cx) / 74, (y - cy - 2) / 15) < 0.8 + bayer(x, y) * 0.25) c = mix(c, 0xff1f0f14, 0.6);
        }
        data[y * w + x] = c;
      }
    }
    const [left, top] = [Math.round(cx - car.w / 2), Math.round(cy + 14 - car.h)];
    for (let y = Math.max(0, -top); y < car.h && y + top < h; y++) {
      for (let x = Math.max(0, -left); x < car.w && x + left < w; x++) {
        const c = car.data[y * car.w + x];
        if (c) data[(y + top) * w + x + left] = locked ? 0xff1f0f14 : c;
      }
    }
    this.ui.putImageData(this.stage, 0, 0);
    this.overlay = true;
  }

  // ---- WebGL plumbing ----

  private model(car: CarDef, lod: 1 | 2): CarModel {
    const key = car.id + lod;
    let m = this.models.get(key);
    if (!m) {
      const { gl } = this;
      const { data, quads, middle, axle, pivot, wheel } = carMesh(car, lod);
      const vao = gl.createVertexArray()!;
      const buffer = gl.createBuffer()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.UNSIGNED_BYTE, false, 8, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.BYTE, true, 8, 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quads);
      gl.bindVertexArray(null);
      this.models.set(key, (m = { vao, buffer, count: quads * 6, shape: [middle, axle, pivot, wheel] }));
    }
    return m;
  }

  /** Builds the meshes of the cars before the race starts, to avoid hiccups later */
  prepare(cars: CarDef[]): void {
    for (const c of cars) for (const lod of [1, 2] as const) this.model(c, lod);
  }

  private palette(car: CarDef, paint: number, brake: boolean): WebGLTexture {
    const key = `${car.id}|${paint}|${brake}`;
    let t = this.palettes.get(key);
    if (!t) this.palettes.set(key, (t = this.texture(carPalette(car, paint, brake), false)));
    return t;
  }

  private program([vs, fs]: [string, string]): Program {
    const { gl } = this;
    const id = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(id, s);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? 'link');
    const at: Program['at'] = {};
    for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(id, i)!;
      at[name] = gl.getUniformLocation(id, name);
    }
    return { id, at };
  }

  /** Interleaved floats: `sizes` is how many each attribute takes. With no data it can be refilled later. */
  private mesh(sizes: number[], data?: Float32Array, index?: Uint32Array): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = sizes.reduce((a, b) => a + b);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    sizes.reduce((offset, size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      return offset + size;
    }, 0);
    const m: Mesh = { vao, buffer, count: index ? index.length : (data?.length ?? 0) / stride };
    if (index) {
      m.index = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return m;
  }

  private refill(m: Mesh, data: number[]): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    m.count = data.length / (m === this.dots ? 8 : 11);
  }

  private drop(m?: Mesh): void {
    if (!m) return;
    this.gl.deleteVertexArray(m.vao);
    this.gl.deleteBuffer(m.buffer);
    if (m.index) this.gl.deleteBuffer(m.index);
  }

  private texture(s: Sprite, mips: boolean): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, s.w, s.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(s.data.buffer, s.data.byteOffset, s.w * s.h * 4));
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
}

interface CarPose {
  car: CarDef;
  paint: number;
  brake: boolean;
  player: boolean;
  ghost: boolean;
  boost: boolean;
  p: V3;
  /** Height of the road below */
  ground: number;
  front: V3;
  right: V3;
  up: V3;
  light: number;
  /** Roll, pitch and steering */
  lean: V3;
}
