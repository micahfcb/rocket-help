/**
 * All soft bits: steam, smoke, drops, sparks, snow. Fixed slots, one draw call for each pool, one shared material.
 * A bit is written once, at birth. After that its place follows from its age, in the vertex shader.
 */
import {
  BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial,
} from "three";
import { FX_VERTEX, fxLook } from "./glsl.ts";
import { CELL } from "./maps.ts";

const STRIDE = 20;

/** What a new bit looks like. One object is used again and again: set what differs with `put`. */
export type Bit = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Seconds, metres, radians, radians per second. */
  life: number; size: number; angle: number; spin: number;
  /** Colour of the surface, or of the light when `glow` is 1. A puff with `glow` BALL is a ball of fire and makes its own colour. */
  r: number; g: number; b: number; glow: number;
  cell: number; opacity: number;
  drag: number;
  /** Metres per second squared toward the ground. Below 0 it rises. */
  gravity: number;
  /** Longer along its flight, per metre per second. Below 0: the picture's foot leads. */
  stretch: number;
  /** Size at birth as a part of the full size. */
  from: number;
};

/** For `glow`: a rolling ball of fire that cools from pale yellow to dark red. */
export const BALL = 2;

const vertexShader = /* glsl */ `
#define GLOW ${CELL.glow.toFixed(1)}
#define RING ${CELL.ring.toFixed(1)}
#define BEAM ${CELL.beam.toFixed(1)}
#define STICK ${CELL.stick.toFixed(1)}
#define BUBBLE ${CELL.bubble.toFixed(1)}
${FX_VERTEX}
attribute vec4 a0, a1, a2, a3, a4;
uniform vec2 uCells;
varying vec2 vUv; varying vec3 vLit, vDark; varying vec3 vFade; varying float vKind, vSoft;
vec3 fireAt(float t) {
  vec3 c = mix(vec3(5., 3.2, 1.), vec3(3., .95, .06), smoothstep(0., .24, t));
  return mix(mix(c, vec3(1.5, .20, .010), smoothstep(.2, .58, t)), vec3(.10, .016, .010), smoothstep(.55, 1.05, t));
}
void main() {
  float age = uNow - a0.w, t = age / a1.w;
  if (!(t >= 0. && t < 1.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 up = uGlobe > .5 ? normalize(a0.xyz) : vec3(0., 1., 0.);
  float slow = exp(-a4.x * age), glow = min(a2.w, 1.); bool ball = a2.w > 1.5;
  vec3 p = a0.xyz + a1.xyz * (1. - slow) / a4.x - up * (.5 * a4.y * age * age);
  vec3 v = a1.xyz * slow - up * (a4.y * age);
  // Light things curl on their way.
  float curl = a4.z == 0. ? .10 + .22 * glow : 0.;
  p += curl * age * vec3(sin(age * 3.1 + a3.z * 5.), sin(age * 2.3 + a3.z * 9.) * .4, cos(age * 2.7 + a3.z * 7.));
  float grown = 1. - (1. - t) * (1. - t) * (1. - t);
  float size = a3.y * mix(a4.w, 1., grown);
  if (a3.x >= STICK && a3.x < BUBBLE) size *= smoothstep(1., .72, t);   // sticks and stars of a trail get small, they never crumble
  vec4 view = viewMatrix * vec4(p, 1.);
  vec2 corner = position.xy * size;
  if (a4.z != 0.) {
    vec2 way = (viewMatrix * vec4(v, 0.)).xy; float l = length(way);
    way = l > .001 ? way / l : vec2(0., 1.);
    if (a4.z < 0.) way = -way;
    corner = vec2(way.y, -way.x) * corner.x + way * corner.y * (1. + min(abs(a4.z) * l, 6.));
  } else {
    float a = a3.z + a3.w * age, c = cos(a), s = sin(a);
    corner = mat2(c, s, -s, c) * corner;
  }
  float far = -view.z;
  view.xy += corner;
  gl_Position = projectionMatrix * view;
  vec4 near = projectionMatrix * vec4(view.xy, min(view.z + size * .5, -.35), 1.);
  gl_Position.z = near.z / near.w * gl_Position.w;
  float cell = floor(a3.x), opacity = fract(a3.x) / .99;
  // Never a cloud on the glass.
  opacity *= smoothstep(.8, 3.2, far) * smoothstep(0., .035, age + .012);
  vUv = (vec2(mod(cell, uCells.x), uCells.y - 1. - floor(cell / uCells.x)) + position.xy * .94 + .5) / uCells;   // .94: never a line of the next picture
  // Clouds open softly and thin out, water and sparks break with sharp edges.
  float cloud = step(cell, 6.5), soft = ball ? .20 : mix(.10, .95, cloud);
  vFade = vec3((ball || cloud < .5 ? t : t * sqrt(t)) * (1. + soft), opacity * mix(1., smoothstep(1., ball ? .8 : .42, t), cloud), ball ? .9 : 1. - glow); vSoft = soft;
  vKind = ball ? 2. : step(18.5, cell);
  // Light does not tear: glows, beams and rings thin out as a whole.
  if (cell == GLOW || cell == RING || cell == BEAM) vFade = vec3(-1., opacity * (1. - t) * (1. - t), 1. - glow);
  // Sugar sticks, round stars and soap bubbles are drawn from numbers: sharp, and whole until the end.
  if (cell >= STICK) { vFade = vec3(-1., opacity * (cell < BUBBLE ? 1. : smoothstep(1., .78, t)), 1. - glow); vKind = cell - STICK + 3.; vUv = position.xy; }
  vec3 col = a2.rgb, lit = col, dark = col;
  if (glow < .99) {
    float party = partyAt(p);
    vec3 sky = skyLight(up, up, party) , low = skyLight(-up, up, party);
    vec3 fire = spotLight(p, -up);
    // Clouds let light through, so they are never black, and the nearest fire colours them from below.
    vec3 sun = sunColorAt(p, party); float white = dot(sun, vec3(.3, .5, .2));
    lit = col * (mix(sun, vec3(white), .55) * .26 + sky * .62 + min(fire * .10, vec3(.5, .32, .2)) + .05);
    dark = col * (sky * .52 + low * .25 + white * .05 + min(fire * .30, vec3(1.0, .34, .10)) + .025);
    // Steam is the sign that the water works, so it stays pale in a dark cave.
    float pale = smoothstep(.6, .9, col.g); lit = max(lit, col * .62 * pale); dark = max(dark, col * .34 * pale);
    lit = mix(lit, col, glow); dark = mix(dark, col, glow);
  }
  if (ball) { lit = fireAt(t); dark = fireAt(t + .50); }
  float h = hazeAt(p); vec3 haze = hazeColor(p);
  vLit = finished(lit, haze, h, 1. - glow); vDark = finished(dark, haze, h, 1. - glow);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D uSprites;
varying vec2 vUv; varying vec3 vLit, vDark; varying vec3 vFade; varying float vKind, vSoft;
vec4 stick(vec2 p) {
  float d = length(vec2(p.x, max(abs(p.y) - .32, 0.))); float a = smoothstep(.155, .125, d);
  return vec4(mix(vDark, vLit, .35 + .65 * smoothstep(.13, -.02, abs(p.x + .035))) * a, a);
}
vec4 sweet(vec2 p) {
  // Distance to a star with five points, then rounded.
  const vec2 k = vec2(.809017, -.587785); vec2 q = vec2(abs(p.x), p.y); q -= 2. * max(dot(k, q), 0.) * k; q -= 2. * max(dot(vec2(-k.x, k.y), q), 0.) * vec2(-k.x, k.y); q.x = abs(q.x); q.y -= .40;
  vec2 e = .52 * vec2(-k.y, k.x) - vec2(0., 1.); float h = clamp(dot(q, e) / dot(e, e), 0., .40), d = length(q - e * h) * sign(q.y * e.x - q.x * e.y);
  float a = smoothstep(.065, .035, d); return vec4(mix(vDark, vLit, smoothstep(.05, -.09, d)) * (.80 + .30 * smoothstep(.03, -.12, d)) * a, a);
}
vec4 bubble(vec2 p) {
  float r = length(p), rim = smoothstep(.28, .45, r), skin = smoothstep(.495, .47, r); rim *= rim;
  // Oil colours run around the skin. Two windows shine in it.
  vec3 c = mix(vLit, vLit.gbr, .5 + .5 * sin(atan(p.y, p.x) * 2. + r * 9. + vFade.z * 6.));
  float glint = smoothstep(.10, .05, length((p - vec2(-.17, .21)) * vec2(1., 1.5))) + .5 * smoothstep(.05, .02, length(p - vec2(.21, -.22)));
  // The rim covers what is behind it. Over snow a thin rim would only add light to white, and nobody would see the bubble.
  return vec4(c * mix(vec3(1.), c, rim * .6) * (rim * .95 + .10) + glint, min(1., rim * .95 + .07 + glint * .6)) * skin;
}
void main() {
  if (vKind > 2.5) { gl_FragColor = (vKind > 4.5 ? bubble(vUv) : vKind > 3.5 ? sweet(vUv) : stick(vUv)) * vFade.y; return; }
  vec3 m = texture2D(uSprites, vUv).rgb;
  // Fire breaks up along its folds, so it ends ragged. Clouds thin out from the outside.
  if (vKind > 1.5) { m.g = mix(m.g, m.b, .6); m.b = smoothstep(.15, .85, m.b); }
  float a = max(m.r - .025, 0.) * 1.0256 * smoothstep(vFade.x - vSoft, vFade.x, m.g) * vFade.y;
  vec3 c = mix(vDark, vLit, m.b);
  if (vKind > .5 && vKind < 1.5) c *= clamp(abs(fract((1. - m.b) * .78 + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.);
  gl_FragColor = vec4(c * a, a * vFade.z);
}`;

export function spriteMaterial() {
  return new ShaderMaterial({ name: "fx-sprites", vertexShader, fragmentShader, uniforms: fxLook, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false });
}

export class Pool {
  readonly mesh: Mesh;
  /** The bit that `add` writes. `start` gives it calm values. */
  readonly bit: Bit = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 1, angle: 0, spin: 0, r: 1, g: 1, b: 1, glow: 0, cell: 0, opacity: 1, drag: 1, gravity: 0, stretch: 0, from: 0.4 };
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;
  private next = 0;
  private lo = Infinity;
  private hi = -1;
  private readonly range = { start: 0, count: 0 };
  limit: number;
  /** Slots after the limit that never push out the others. For bits that come all the time. */
  private extra = 0;
  private nextExtra = 0;

  constructor(readonly size: number, material: ShaderMaterial, order: number) {
    this.limit = size;
    // An eight-sided shape covers 17% fewer pixels than a square, and the pictures fill a circle.
    const k = Math.tan(Math.PI / 8) * 0.5, h = 0.5;
    const corners = [k, h, h, k, h, -k, k, -h, -k, -h, -h, -k, -h, k, -k, h], at = new Float32Array(24);
    for (let i = 0; i < 8; i++) { at[i * 3] = corners[i * 2]; at[i * 3 + 1] = corners[i * 2 + 1]; }
    const g = (this.geometry = new InstancedBufferGeometry());
    g.setAttribute("position", new BufferAttribute(at, 3));
    g.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 7, 6]);
    this.data = new Float32Array(size * STRIDE);
    for (let i = 0; i < size; i++) { this.data[i * STRIDE + 3] = -1e4; this.data[i * STRIDE + 7] = 1; this.data[i * STRIDE + 16] = 1; }
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE); this.buffer.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 5; i++) g.setAttribute(`a${i}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = size;
    this.mesh = new Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false;
  }

  /** The bit with calm values: a slow puff that opens up. */
  start(cell: number, x: number, y: number, z: number): Bit {
    const b = this.bit; b.cell = cell; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; b.life = 1; b.size = 1; b.angle = 0; b.spin = 0; b.r = b.g = b.b = 1; b.glow = 0; b.opacity = 1; b.drag = 1; b.gravity = 0; b.stretch = 0; b.from = 0.4;
    return b;
  }

  /** Writes the bit into the oldest slot. */
  add(now: number) {
    const i = this.next; this.next = (this.next + 1) % this.limit;
    this.write(i, now); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
  }

  /** The same, into the slots of `extra`. */
  addExtra(now: number) {
    if (!this.extra) return;
    const i = this.limit + this.nextExtra; this.nextExtra = (this.nextExtra + 1) % this.extra;
    this.write(i, now); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
  }

  write(i: number, now: number) {
    const d = this.data, o = i * STRIDE, b = this.bit;
    d[o] = b.x; d[o + 1] = b.y; d[o + 2] = b.z; d[o + 3] = now;
    d[o + 4] = b.vx; d[o + 5] = b.vy; d[o + 6] = b.vz; d[o + 7] = Math.max(b.life, 0.02);
    d[o + 8] = b.r; d[o + 9] = b.g; d[o + 10] = b.b; d[o + 11] = b.glow;
    d[o + 12] = b.cell + Math.min(Math.max(b.opacity, 0), 1) * 0.99; d[o + 13] = b.size; d[o + 14] = b.angle; d[o + 15] = b.spin;
    d[o + 16] = Math.max(b.drag, 0.01); d[o + 17] = b.gravity; d[o + 18] = b.stretch; d[o + 19] = b.from;
  }

  /** Sends only what is new. */
  flush() {
    if (this.hi < 0) return;
    const waiting = this.buffer.updateRanges.length > 0, r = this.range;
    let start = this.lo * STRIDE, end = (this.hi + 1) * STRIDE;
    // Not drawn since the last time: keep the older news too.
    if (waiting) { start = Math.min(start, r.start); end = Math.max(end, r.start + r.count); } else this.buffer.updateRanges.push(r);
    r.start = start; r.count = end - start;
    this.buffer.needsUpdate = true; this.lo = Infinity; this.hi = -1;
  }

  setLimit(n: number, extra = 0) {
    this.limit = Math.min(n, this.size); this.extra = Math.min(extra, this.size - this.limit); this.nextExtra = 0; this.geometry.instanceCount = this.limit + this.extra; if (this.next >= this.limit) this.next = 0;
  }
  /** Draws and sends the first n slots only. */
  show(n: number) { this.mesh.visible = n > 0; this.geometry.instanceCount = n; if (n) { this.lo = 0; this.hi = n - 1; this.flush(); } }
  /** Bits that are alive now. For the tests. */
  alive(now: number) { let n = 0; for (let i = 0; i < this.limit; i++) { const a = now - this.data[i * STRIDE + 3]; if (a >= 0 && a < this.data[i * STRIDE + 7]) n++; } return n; }
  clear() { for (let i = 0; i < this.size; i++) this.data[i * STRIDE + 3] = -1e4; this.lo = 0; this.hi = this.size - 1; }
  dispose() { this.geometry.dispose(); }
}

/** Glows and beams that belong to a thing: written again for every frame. */
export class Held {
  readonly pool: Pool;
  private n = 0;
  constructor(size: number, material: ShaderMaterial, order: number) { this.pool = new Pool(size, material, order); }
  begin() { this.n = 0; }
  start(cell: number, x: number, y: number, z: number) { const b = this.pool.start(cell, x, y, z); b.from = 1; b.life = 1; b.glow = 1; return b; }
  add(now: number) { if (this.n < this.pool.size) this.pool.write(this.n++, now - 0.05); }
  end() { this.pool.show(this.n); }
}
