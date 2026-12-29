/** GLSL for the renderer. Everything is drawn at low resolution; `POST` adds the ink and the pixel art palette. */

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

/** Shared by every shader that paints the world */
const LIGHT = `
uniform vec3 uCam;
uniform vec3 uHaze;
uniform float uFog;
uniform vec3 uSun;
uniform vec4 uLamp; // headlights: position and strength
uniform vec2 uBeam; // and direction
uniform float uTime, uCloud;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(374761393u, 668265263u);
  uint n = q.x ^ q.y;
  n = (n ^ (n >> 13)) * 1274126177u;
  return float((n ^ (n >> 16)) & 0xffffu) / 65535.;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 lit(vec3 c, vec3 p) {
  vec2 d = p.xz - uLamp.xz;
  float along = dot(d, uBeam);
  float across = abs(d.x * uBeam.y - d.y * uBeam.x);
  float cone = smoothstep(along * .55 + 260., along * .16 + 60., across) * smoothstep(60., 500., along) * exp(-along / 3600.);
  c *= 1. + uLamp.w * cone * vec3(1.7, 1.5, 1.1);
#if QUALITY == 2
  // Shadows of the clouds, drifting over the landscape
  vec2 w = p.xz / 7200. + uTime * vec2(.035, .02);
  c *= 1. - uCloud * .3 * smoothstep(.5, .68, noise(w) * .65 + noise(w * 2.7) * .35);
#endif
  float f = clamp(length(p - uCam) / uFog, 0., 1.);
  return mix(c, uHaze, f * f * (1.6 - .6 * f));
}
`;

const FULLSCREEN = `
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.;
  gl_Position = vec4(p, 0, 1);
}`;

export const SKY: [string, string] = [
  HEAD + FULLSCREEN,
  HEAD + `
uniform sampler2D uTex;
uniform vec3 uHaze, uRight, uUp, uFront;
uniform vec4 uView; // centre of the view and focal length, in pixels (x is flipped in the mirror)
out vec4 o;
void main() {
  vec3 d = uFront + uRight * (gl_FragCoord.x - uView.x) / uView.z + uUp * (gl_FragCoord.y - uView.y) / uView.w;
  float up = d.y / length(d.xz);
  float a = fract(atan(d.z, d.x) / 6.2831853 + 1.);
  vec3 c = texelFetch(uTex, ivec2(a * 1024., 239 - int(clamp(up * 163., 0., 239.))), 0).rgb;
  o = vec4(mix(uHaze, c, smoothstep(-.005, .09, up)), 1);
}`,
];

export const GROUND: [string, string] = [
  HEAD + `
uniform mat4 uVP;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec4 aR;
layout(location=3) in float aS;
out vec3 vP, vN;
out vec4 vR;
out float vS;
void main() { vP = aP; vN = aN; vR = aR; vS = aS; gl_Position = uVP * vec4(aP, 1); }`,
  HEAD + LIGHT + `
uniform vec3 uGround[2], uHills[2], uRoad[2], uKerb[2], uLine, uRock;
uniform float uLap;
uniform int uStreet, uPaved;
uniform float uWet;
uniform vec2 uSlabs; // paved with granite between these distances
in vec3 vP, vN;
in vec4 vR; // sideways, distance, bend, racing line
in float vS;
out vec4 o;
void main() {
  float x = vR.x, a = abs(x), dist = vR.y, bend = vR.z;
  float px = fwidth(x);
  float near = exp(-length(vP - uCam) / 3000.);
  float grain = hash(floor(vP.xz / 16.)) - .5;
  vec3 n = normalize(vN);

  // Grass: patches, tufts, and bare rock where it gets steep
#if QUALITY == 0
  float patches = noise(vP.xz / 700.);
#else
  float patches = noise(vP.xz / 1500.) * .5 + noise(vP.xz / 420.) * .3 + noise(vP.xz / 130.) * .2;
#endif
  bool hills = a > 50.;
  vec3 c = mix((hills ? uHills[1] : uGround[1]) * .9, (hills ? uHills[0] : uGround[0]) * 1.06, smoothstep(.3, .7, patches));
#if QUALITY > 0
  if (uPaved == 0 || hills) c *= 1. + (noise(vP.xz / 34.) - .5) * .34 * near;
#endif
#if QUALITY == 2
  // Blades of grass, up close
  if (uPaved == 0 && a > 1.1) c *= 1. + (noise(vP.xz / vec2(9., 15.)) - .5) * .4 * near * near;
#endif
  c *= 1. + grain * .16 * near;
  vec3 rock = uRock * (.8 + .4 * noise(vec2(vP.x + vP.z, vP.y * 3.) / 210.));
  c = mix(c, rock, smoothstep(.86, .66, n.y + (patches - .5) * .1));

  if (a < 50.) {
    float turn = smoothstep(1. / 15000., 1. / 9000., abs(bend));
    // Gravel traps on the outside of the corners
    if (uStreet == 0 && uPaved == 0) {
      float trap = smoothstep(1. / 9000., 1. / 6500., abs(bend)) * step(x * bend, 0.) * smoothstep(1.2, 1.3, a) * smoothstep(2.35, 2.2, a + (patches - .5) * .5);
      c = mix(c, vec3(.79, .71, .55) * (1. + grain * .25), trap);
    }
    // Worn verge next to the tarmac
    c = mix(c, uRoad[1] * vec3(1.05, .98, .85), smoothstep(1.2, 1.08, a + (patches - .5) * .12) * .75);
    // Kerbs, only where they are needed
    float kerb = step(1., a) * step(a, 1.12) * turn;
    float stripe = step(.5, fract(dist / 400.));
    c = mix(c, mix(uKerb[0], uKerb[1], stripe) * (.94 + grain * .1), kerb);
    if (a < 1.) {
      vec3 r = mix(uRoad[1], uRoad[0], smoothstep(.25, .75, noise(vec2(x * 3., dist / 700.))));
      r *= 1. + grain * .22 * near + (noise(vec2(x * 24., dist / 1200.)) - .5) * .1;
      bool slabs = dist > uSlabs.x && dist < uSlabs.y;
      if (slabs) {
        // Big granite slabs, laid like bricks
        float row = floor(dist / 190.);
        vec2 b = vec2(x * 3.1 + mod(row, 2.) * .5, dist / 190.);
        vec2 joint = min(fract(b), 1. - fract(b)) * vec2(258., 190.);
        r = vec3(.56, .54, .50) * (.86 + .24 * hash(floor(b) + 40.)) * (1. + grain * .14 * near);
        r *= 1. - .34 * smoothstep(11., 5., min(joint.x, joint.y)) * near;
      }
#if QUALITY == 2
      // Stones in the tarmac, seams, and the odd crack sealed with tar
      if (!slabs) {
        r *= 1. + (hash(floor(vP.xz / 5.)) - .5) * .26 * near * near;
        r *= 1. - .22 * near * smoothstep(9., 3., abs(noise(vP.xz / 340.) - .5) * 340.) * step(.55, noise(vP.xz / 1900.));
      }
#endif
      // Rubber on the racing line, darker in the corners
      float lane = min(abs(x - vR.w - .11), abs(x - vR.w + .11));
      r *= 1. - smoothstep(.13, .02, lane) * (.08 + .2 * smoothstep(1. / 30000., 1. / 7000., abs(bend)));
      // Patches of newer tarmac
      r *= 1. - .07 * step(.82, hash(vec2(floor(dist / 2600.), floor(x * 2.) + 9.)));
      // Paint
      float edge = smoothstep(.022 + px, .022, abs(a - .945));
      float mid = uStreet == 1 ? smoothstep(.016 + px, .016, a) * step(fract(dist / 900.), .5) : 0.;
      r = mix(r, uLine * (.9 + grain * .15), max(edge, mid) * (slabs ? 0. : .85));
      if (uWet > 0.) {
        // Wet ground is darker and mirrors the sky when seen from low down; puddles even more so
        float puddle = smoothstep(.56, .66, noise(vP.xz / 620.) * .7 + noise(vP.xz / 170.) * .3);
        float low = pow(1. - abs(normalize(vP - uCam).y), 3.);
        r = mix(r * (1. - .2 * uWet), uHaze * .92, low * uWet * (.2 + .5 * puddle));
      }
#if QUALITY == 2
      else if (!slabs) {
        // Low sun shining on the tarmac
        vec3 v = normalize(vP - uCam);
        r += uCloud * vec3(1., .93, .8) * .3 * pow(max(0., dot(reflect(v, n), uSun)), 5.) * (.7 + .3 * grain);
        r = mix(r, uHaze, .16 * pow(1. - abs(v.y), 6.));
      }
#endif
      // Starting grid and finish line
      float s = dist > uLap * .5 ? dist - uLap : dist;
      if (s > -20. && s < 200.) r = mix(vec3(.1, .08, .14), vec3(.96), mod(floor(x * 12.) + floor(s / 68.), 2.));
      float slot = mod(-s - 30., 330.);
      float side = mod(floor((-s - 30.) / 330.), 2.) < .5 ? 1. : -1.;
      if (s < -30. && s > -4000. && abs(x * side - .42) < .2 && slot < 26.) r = uLine;
      c = r;
    }
  }
  if (vS < .9 && a > 1. && a < 50.) c = uRoad[1] * (1.12 + grain * .2);
  c *= (.56 + .56 * max(0., dot(n, uSun))) * vS;
  // Lamps inside the tunnels
  if (vS < .9) c *= 1. + 1.1 * smoothstep(.5, 0., abs(fract(dist / 1400. - .21) - .5)) * smoothstep(1.4, .1, a);
  o = vec4(lit(c, vP), 1);
}`,
];

export const SOLID: [string, string] = [
  HEAD + `
uniform mat4 uVP;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec4 aC;
out vec3 vP, vN;
out vec4 vC;
void main() { vP = aP; vN = aN; vC = aC; gl_Position = uVP * vec4(aP, 1); }`,
  HEAD + LIGHT + `
in vec3 vP, vN;
in vec4 vC;
out vec4 o;
void main() {
  vec3 n = normalize(vN);
  if (dot(n, uCam - vP) < 0.) n = -n;
  vec3 c = vC.rgb;
#if QUALITY > 0
  c *= 1. + (noise(vec2(vP.x + vP.z, vP.y) / 120.) - .5) * .14;
#endif
  c *= mix(.6 + .5 * max(0., dot(n, uSun)), 1.3, vC.a);
  o = vec4(lit(c, vP), 1);
}`,
];

export const WATER: [string, string] = [
  HEAD + `
uniform mat4 uVP;
uniform vec4 uPool; // x, height, z, radius
out vec3 vP;
void main() {
  // A disc made of a single fan of triangles
  int t = gl_VertexID / 3, k = gl_VertexID % 3;
  float a = float(t + (k == 2 ? 1 : 0)) / 48. * 6.2831853;
  vec2 d = k == 0 ? vec2(0) : vec2(cos(a), sin(a)) * uPool.w;
  vP = vec3(uPool.x + d.x, uPool.y, uPool.z + d.y);
  gl_Position = uVP * vec4(vP, 1);
}`,
  HEAD + LIGHT + `
in vec3 vP;
out vec4 o;
void main() {
  vec3 v = normalize(vP - uCam);
  float w = noise(vP.xz / vec2(520., 190.) + uTime * .5) + noise(vP.zx / vec2(300., 160.) - uTime * .4);
  vec3 c = mix(vec3(.10, .36, .55), uHaze, pow(1. - abs(v.y), 5.) * .75);
  c = mix(c, c * 1.18, step(1.05, w));
  c = mix(c, vec3(1), step(1.62, w) * .8);
  o = vec4(lit(c, vP), 1);
}`,
];

export const SPRITE: [string, string] = [
  HEAD + `
uniform mat4 uVP;
uniform vec3 uSide;
layout(location=0) in vec3 aP;
layout(location=1) in vec2 aO;
layout(location=2) in vec3 aT;
out vec3 vP, vT;
void main() {
  vP = aP + uSide * aO.x + vec3(0, aO.y, 0);
  vT = aT;
  gl_Position = uVP * vec4(vP, 1);
}`,
  HEAD + LIGHT + `
uniform sampler2D uTex;
uniform float uDim;
uniform int uBack; // boards with writing on both sides: which face is the back. 0 = everything else
in vec3 vP, vT;
out vec4 o;
void main() {
  bool behind = uBack != 0 && gl_FrontFacing == (uBack == 1);
  vec4 t = texture(uTex, behind ? vec2(1. - vT.x, vT.y) : vT.xy);
  if (t.a < .4) discard;
  o = vec4(lit(t.rgb / t.a * vT.z * uDim, vP), 1);
}`,
];

/** Shadows, tyre marks and glows */
export const DECAL: [string, string] = [
  HEAD + `
uniform mat4 uVP;
uniform vec3 uSide;
layout(location=0) in vec3 aP;
layout(location=1) in vec4 aO;
layout(location=2) in vec4 aC;
out vec2 vU;
out vec4 vC;
out float vD;
void main() {
  vU = aO.zw * 2. - 1.;
  vC = aC;
  gl_Position = uVP * vec4(aP + uSide * aO.x + vec3(0, aO.y, 0), 1);
  vD = gl_Position.w;
}`,
  HEAD + `
uniform float uFog;
in vec2 vU;
in vec4 vC;
in float vD;
out vec4 o;
void main() {
  float a = vC.a * smoothstep(1., .55, length(vU)) * max(0., 1. - vD / uFog);
  o = vec4(vC.rgb, a);
}`,
];

export const POINT: [string, string] = [
  HEAD + `
uniform mat4 uVP;
uniform vec2 uFocal; // focal length and largest size
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aC;
out vec4 vC;
void main() {
  vC = aC;
  gl_Position = uVP * vec4(aP.xyz, 1);
  gl_PointSize = clamp(aP.w * uFocal.x / gl_Position.w, 1., uFocal.y);
}`,
  HEAD + `
in vec4 vC;
out vec4 o;
void main() {
  if (length(gl_PointCoord - .5) > .5) discard;
  o = vC;
}`,
];

export const CAR: [string, string] = [
  HEAD + `
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec4 uShape; // middle, front axle, wheel pivot, wheel radius
uniform vec3 uLean;  // roll, pitch, steering
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aN;
out vec3 vP, vN, vQ;
flat out int vM;
void main() {
  vec3 q = aP.xyz - vec3(36, 0, 0);
  vec3 n = normalize(aN.xyz);
  vM = int(aP.w);
  bool wheel = (vM == 4 || vM == 5 || vM == 6) && abs(q.x) > uShape.z - 5. && q.y < uShape.w * 2. + 1.;
  if (wheel) {
    if (abs(q.z - uShape.y) < uShape.w + 2.) {
      float s = sin(uLean.z), c = cos(uLean.z);
      vec2 d = vec2(q.x - sign(q.x) * uShape.z, q.z - uShape.y);
      // A turned wheel takes more room: tuck it in by as much as it would stick out of the arch
      float tuck = max(0., uShape.w * abs(s) - 6. * (1. - c));
      q.xz = vec2(sign(q.x) * (uShape.z - tuck), uShape.y) + vec2(d.x * c + d.y * s, d.y * c - d.x * s);
      n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
    }
  } else {
    // The body leans on its suspension; the wheels stay on the ground
    q.y += q.x * uLean.x + (q.z - uShape.x) * uLean.y;
  }
  vQ = q;
  q.z -= uShape.x;
  vP = (uModel * vec4(q, 1)).xyz;
  vN = mat3(uModel) * n;
  gl_Position = uVP * vec4(vP, 1);
}`,
  HEAD + LIGHT + `
uniform sampler2D uTex;
uniform vec4 uTag; // outline id, light, ghost
uniform vec3 uSky;
in vec3 vP, vN, vQ;
flat in int vM;
out vec4 o;
void main() {
  if (uTag.z > 0. && (int(gl_FragCoord.x) + int(gl_FragCoord.y)) % 2 == 0) discard;
  if (uTag.z > 1. && int(gl_FragCoord.x) % 2 == 0) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(uCam - vP);
  float l = dot(n, uSun) * .62 + dot(n, normalize(v + vec3(0, 1.1, 0))) * .42;
  bool paint = vM == 1 || vM == 2, glass = vM == 3;
  if (glass) l *= .55;
  float t = (l + .2) / .3;
  if (paint) t += clamp((vQ.y - 15.) * .075, -1.1, .35);
  vec3 c = texelFetch(uTex, ivec2(int(clamp(t * 3. + .5, 0., 12.)), vM), 0).rgb;
  // Clear coat: the sky reflects at grazing angles, and the sun leaves a glint
  if (paint || glass) {
    vec3 r = reflect(-v, n);
    float f = pow(1. - max(0., dot(n, v)), 3.);
    vec3 env = r.y > .02 ? mix(uHaze, uSky, clamp(r.y * 1.6, 0., 1.)) : vec3(.2, .18, .26);
#if QUALITY == 2
    // Whatever stands beside the road slides over the bodywork
    float skyline = .1 + .22 * noise(vec2(atan(r.z, r.x) * 5., 3.) + (vP.xz + uCam.xz) / 2600.);
    env = mix(mix(vec3(.16, .17, .2), uHaze * .55, .35), env, smoothstep(skyline - .03, skyline + .03, r.y));
    c = mix(c, env, paint ? .1 : .16);
#endif
    c = mix(c, env, (glass ? .22 : .05) + f * .45);
    c += pow(max(0., dot(r, uSun)), 26.) * .6 * uTag.y;
  }
  bool glows = vM == 7 || vM == 8;
  c *= glows ? 1.15 : uTag.y;
  c = glows ? c : lit(c, vP);
  o = vec4(c, uTag.x);
}`,
];

/** Ink around the cars, mirror frame, vignette and a limited palette with ordered dithering */
export const POST: [string, string] = [
  HEAD + FULLSCREEN,
  HEAD + `
uniform sampler2D uTex;
uniform vec2 uSize;
uniform vec4 uMirror; // x0, y0, x1, y1
uniform float uRush, uRain, uTime, uFlash, uGloom;
uniform int uPx; // size of the ink and the raindrops
out vec4 o;
float bayer(ivec2 p) {
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[(p.x & 3) | ((p.y & 3) << 2)]) + .5) / 16.;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 top = ivec2(uSize) - 1;
  vec4 t = texelFetch(uTex, p, 0);
  vec3 c = t.rgb;
  bool glass = gl_FragCoord.x > uMirror.x && gl_FragCoord.x < uMirror.z && gl_FragCoord.y > uMirror.y && gl_FragCoord.y < uMirror.w;
  float ink = 0.;
  for (int i = 0; i < 4; i++) {
    ivec2 d = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
    float a = texelFetch(uTex, clamp(p + d * uPx, ivec2(0), top), 0).a;
    if (a < .95 && a < t.a - .01) ink = 1.;
  }
  c = mix(c, vec3(.10, .08, .15), ink * (glass ? .5 : .82));
#if QUALITY == 2
  // Bright things bleed a little light around them
  vec3 halo = vec3(0);
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 2.4, far = (2. + float(i)) * float(uPx) * .8;
    vec3 s = texelFetch(uTex, clamp(p + ivec2(cos(turn) * far, sin(turn) * far), ivec2(0), top), 0).rgb;
    halo += max(vec3(0), s - .82);
  }
  if (!glass) c += halo * .16;
#endif
  if (uRain > 0. && !glass) {
    vec2 cell = floor(gl_FragCoord.xy / float(uPx));
    // Two curtains of slanted drops, the near one longer and faster
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      float col = floor(cell.x + cell.y * (.16 + uRush * .1) + k * 977.);
      float h = fract(sin(col * 12.9898) * 43758.5453);
      float drop = fract((cell.y + uTime * (300. + k * 160.)) / (70. + h * 60.) + h * 17.);
      c = mix(c, vec3(.80, .85, .92), step(.8, fract(h * 7.31)) * step(drop, .07 + k * .06) * (.2 + k * .1) * uRain);
    }
  }
  // Rain clouds take the colour out of a sunny day
  if (!glass) c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.74, .80, .90), uGloom * .55);
  c += vec3(.20, .22, .30) * uFlash * (.35 + .65 * gl_FragCoord.y / uSize.y);
  vec2 q = gl_FragCoord.xy / uSize * 2. - 1.;
  float corner = length(q * vec2(.82, .78));
  if (!glass) c *= 1. - smoothstep(.62, 1.25, corner) * (.34 + uRush * .2);
  else c = c * .92 + .03;
  // Frame of the mirror
  vec2 e = max(uMirror.xy - gl_FragCoord.xy, gl_FragCoord.xy - uMirror.zw);
  float f = max(e.x, e.y) / float(uPx);
  if (uMirror.z > 0. && !glass && f < 3.) c = f < 2. ? (f < 1. ? vec3(.36, .34, .44) : vec3(.18, .16, .24)) : vec3(.10, .08, .15);
  // More contrast and colour, then 5 bits per channel
  float g = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(g), c, 1.1);
  c = mix(c, c * c * (3. - 2. * c), .22);
#if QUALITY == 2
  o = vec4(floor(c * 72. + bayer(p) * .8 + .1) / 72., 1);
#else
  o = vec4(floor(c * 40. + bayer(p) * .8 + .1) / 40., 1);
#endif
}`,
];
