/**
 * The water jet: one ribbon that turns to the camera.
 *
 * The ribbon remembers. Every part of the water left the nose a moment ago, so its place comes from where the nose and
 * the target were at that moment. A turning rocket therefore swings the jet like a real hose, a new jet shoots out from
 * the nose, and a closed one flies away to its end. The swing has a limit, so a hard turn never makes a hook. Pressure changes travel along the water in the same way.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3 } from "three";
import type { Jet } from "../../contract.ts";
import { FX_VERTEX, fxLook } from "./glsl.ts";
import { DRESS } from "./wear.ts";
import { look } from "../shade.ts";

const PARTS = 30, PAST = 96;
/** Seconds from the nose to the target at full pressure. */
export const FLIGHT = 0.2;
/** How far the water may swing behind a turn, as a part of its way from the nose. */
const SWING = 0.16;

const vertexShader = /* glsl */ `
${FX_VERTEX}
attribute vec4 a0; attribute vec2 a1; attribute vec3 a2;
varying vec4 vFlow; varying vec4 vForm; varying vec3 vDeep, vClear, vWhite, vWarm;
void main() {
  vec3 p = position, side = a2;
  gl_Position = lifted(p, .25);
  // a0: metres along the water, side -1 to 1, core part of the width, break-up. a1: pressure, warmth. a2: toward side +1.
  vFlow = vec4(a0.x, a0.y, a0.x * .04, dot(a2, normalize(upAt(p) + sunAt(p))));
  vForm = vec4(a0.z, a0.w, a1.x, a1.y);
  vec3 up = upAt(p); float party = partyAt(p), h = hazeAt(p); vec3 haze = hazeColor(p);
  vec3 sky = skyLight(up, up, party), sun = sunColorAt(p, party), low = skyLight(-up, up, party);
  vec3 light = sky * .75 + sun * .20 + low * .3 + .05;
  light = mix(light, vec3(dot(light, vec3(.3, .5, .2))), .6);   // water keeps its own colour under a warm sun
  light = max(light, vec3(.42));   // and it can be seen in a dark cave
  vDeep = finished(light * vec3(.012, .15, .42), haze, h, 1.);
  vClear = finished(light * vec3(.10, .58, 1.10), haze, h, 1.);
  vWhite = finished(light * vec3(1.55, 1.8, 2.0) + .10, haze, h, 1.);
  vWarm = finished(vec3(2.4, .72, .14) * (.35 + a1.y), haze, h, 0.) * a1.y;
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D uFlow; uniform float uNow, uWide, uDress, uTop; uniform vec3 uTints[6];
varying vec4 vFlow; varying vec4 vForm; varying vec3 vDeep, vClear, vWhite, vWarm;
/** A colour of the look in the light of this place. The varyings are finished, so on a plain screen the colour must be too. */
vec3 tint(vec3 c, float shade) { return mix(sqrt(c), c, uWide) * max(vWhite.g, .3) * mix(mix(.62, 1.02, shade), mix(.22, .80, shade), uWide); }
void main() {
  float along = vFlow.x, v = vFlow.y, core = vForm.x, rough = vForm.y, press = vForm.z;
  float run = along * .115 - uNow * 2.3;
  vec3 A = texture2D(uFlow, vec2(run, v * .24 + vFlow.z)).rgb;
  vec3 B = texture2D(uFlow, vec2(along * .27 - uNow * 4.1, v * .62 + .37)).rgb;
  // The rim is calm at the nose and torn at the end.
  float e = abs(v) / core + (B.r - .5) * (.18 + 1.3 * rough) + (A.g - .5) * .5 * rough;
  float inside = max(1. - e * e, 0.), thick = sqrt(inside);
  float body = smoothstep(1.02, .80, e);
  // Later the body opens into sheets and threads.
  float hole = smoothstep(rough * .92 - .32, rough * .92 - .02, A.g * .62 + B.b * .30 + .10 + thick * .25);
  body *= mix(1., hole, smoothstep(.12, .5, rough));
  float spray = smoothstep(.60, .86, B.g * .62 + A.g * .42 - abs(v) * .30) * smoothstep(1., .55, abs(v)) * smoothstep(.06, .5, rough);
  // A round body: the surface leans to the side, threads give it relief.
  float lean = v / core * .9 * vFlow.w + (A.g - .5) * 1.5 + (B.g - .5) * .7;
  float lit = clamp(.5 + .5 * lean, 0., 1.);
  float gloss = smoothstep(.74, .97, A.g * .72 + B.g * .36) * (.35 + .65 * thick);
  float band = smoothstep(.16, .0, abs(v / core - .36 * vFlow.w + (A.g - .5) * .5)) * (1. - rough) * .75;
  vec3 c = mix(vDeep, vClear, clamp(lit * .55 + thick * .55 - .12, 0., 1.));
  vec3 edge = vDeep; float glint = 0.;
  if (uDress > .5) {
    float shade = clamp(lit * .6 + thick * .5 - .05, 0., 1.), across = v / core * uTop;
    if (uDress < 1.5) {   // six bands side by side, that sway around each other
      float u = clamp(across * .50 + .5 + sin(along * .55 - uNow * 5.) * .07 + (A.g - .5) * .20, 0., .999) * 6.; int i = int(u);
      vec3 near = uTints[i], next = uTints[min(i + 1, 5)]; c = tint(mix(near, next, smoothstep(.72, 1., fract(u))), shade); edge = c * .45;
    } else if (uDress < 2.5) {   // clear water with grains of gold that light up and go out
      vec2 q = vec2(along * 3.4 - uNow * 21., (v * .5 + .5) * 3.6), cell = floor(q), h = fract(sin(vec2(dot(cell, vec2(12.7, 311.7)), dot(cell, vec2(269.5, 83.3)))) * 4375.85), d = abs(fract(q) - .28 - h.yx * .44);
      // Four thin points, like a star in the sun. Every grain has its own size and beat.
      float big = (.22 + .34 * h.y) * (.55 + .45 * sin(uNow * 17. + h.x * 50.)) * step(.30, h.x), grain = smoothstep(big, big * .35, sqrt(d.x) * sqrt(d.y) * 1.5 + max(d.x, d.y) * .75);
      c = mix(c, tint(uTints[0], .45 + .55 * shade) * vec3(1.12, 1.06, .7), smoothstep(.43, .62, A.g * .6 + B.r * .4) * .85); glint = grain * smoothstep(1.05, .8, e);
    } else {   // slanted stripes that turn around the jet
      float s = fract(along * .62 - uNow * 3.2 + across * .34 + (A.g - .5) * .08), w = smoothstep(.0, .07, s) * smoothstep(.44, .37, s);
      c = tint(mix(uTints[0], uTints[1], w), shade); edge = tint(uTints[0], .25);
    }
  }
  float white = clamp(gloss + band + rough * rough * (.15 + .75 * A.g) + spray * .8, 0., 1.);
  // A look shows its colours, so the foam covers less of it.
  if (uDress > .5) white *= uDress > 2.5 ? .7 : .42;
  c = mix(c, vWhite, white);
  if (glint > 0.) c = mix(c, tint(mix(uTints[0], uTints[1], smoothstep(.55, 1., glint)), 1.) * mix(1.2, 2., uWide), min(glint * 1.6, 1.));
  float rim = smoothstep(.55, .95, e) * body;
  // A dark blue edge holds the shape in front of bright flames, also without colour.
  c = mix(c, edge, rim * (1. - .8 * spray) * .8);
  float a = clamp(body * mix(.42, .90, thick) + gloss * body * .35 + rim * .42, 0., .96);
  if (uDress > .5 && (uDress < 1.5 || uDress > 2.5)) a = max(a, body * .86);   // thin water would take the colour of the ground
  a = max(max(a, spray * .8), glint);
  a *= smoothstep(0., .08, press);
  gl_FragColor = vec4(c * a + vWarm * (rim * .8 + gloss * .5 + .10) * a, a);
}`;

export class JetRibbon {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  /** Middle line, for drops and hits: x, y, z, pressure, of PARTS + 1 points. */
  readonly line = new Float32Array((PARTS + 1) * 4);
  readonly parts = PARTS;
  /** Metres from nose to target, and how much water arrives at the end. */
  length = 0;
  arrives = 0;
  /** True while any water is in the air. */
  flying = false;
  /** Gives the nearest fires' warmth at a point. Set by the owner. */
  warmth: (x: number, y: number, z: number) => number = () => 0;
  private readonly past = new Float32Array(PAST * 8);
  private newest = 0;
  private filled = 0;
  private readonly position = new BufferAttribute(new Float32Array((PARTS + 1) * 6), 3);
  private readonly a0 = new BufferAttribute(new Float32Array((PARTS + 1) * 8), 4);
  private readonly a1 = new BufferAttribute(new Float32Array((PARTS + 1) * 4), 2);
  private readonly a2 = new BufferAttribute(new Float32Array((PARTS + 1) * 6), 3);
  private readonly side = new Vector3();
  private readonly way = new Vector3();
  private readonly eye = new Vector3();
  private readonly up = new Vector3();
  private readonly old = new Vector3();
  /** 1 or -1: which side of the ribbon is up on the screen. There the first colour of a look lies. */
  private readonly top = { value: 1 };

  constructor(order: number) {
    const g = new BufferGeometry(), index: number[] = [];
    for (let i = 0; i < PARTS; i++) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setIndex(index);
    for (const [name, a] of [["position", this.position], ["a0", this.a0], ["a1", this.a1], ["a2", this.a2]] as const) { a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); }
    this.material = new ShaderMaterial({ name: "fx-jet", vertexShader, fragmentShader, uniforms: { ...fxLook, ...DRESS, uTop: this.top }, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: 2 });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }

  /** Remembers the jet of this frame. `pressure` 0 means closed. */
  remember(jet: Jet, pressure: number, now: number) {
    const d = this.past;
    // The same moment drawn twice is remembered once.
    if (!this.filled || d[this.newest * 8] < now) { this.newest = (this.newest + 1) % PAST; this.filled = Math.min(this.filled + 1, PAST); }
    const o = this.newest * 8;
    d[o] = now; d[o + 1] = jet.from[0]; d[o + 2] = jet.from[1]; d[o + 3] = jet.from[2]; d[o + 4] = jet.to[0]; d[o + 5] = jet.to[1]; d[o + 6] = jet.to[2]; d[o + 7] = pressure;
  }
  forget() { this.filled = 0; this.flying = false; this.arrives = 0; this.mesh.visible = false; }

  build(now: number, eye: Vector3) {
    const { past, line } = this; this.flying = false; this.arrives = 0;
    if (this.filled < 2) { this.mesh.visible = false; return; }
    let at = this.newest, back = 1;
    const first = this.newest * 8;
    const press = past[first + 7], slow = FLIGHT * (1 + 0.9 * (1 - press));
    const ax = past[first + 1], ay = past[first + 2], az = past[first + 3], bx = past[first + 4] - ax, by = past[first + 5] - ay, bz = past[first + 6] - az, now1 = Math.hypot(bx, by, bz);
    for (let i = 0; i <= PARTS; i++) {
      const s = i / PARTS, when = now - s * slow;
      // Walk back to the two remembered frames around this moment.
      let older = (at - 1 + PAST) % PAST;
      while (back < this.filled - 1 && past[older * 8] > when) { at = older; older = (at - 1 + PAST) % PAST; back++; }
      const a = older * 8, b = at * 8, span = past[b] - past[a], k = span > 0 ? Math.min(Math.max((when - past[a]) / span, 0), 1) : 1;
      const p = past[a] > when && back >= this.filled - 1 ? 0 : past[a + 7] + (past[b + 7] - past[a + 7]) * k;
      const m = (c: number) => past[a + c] + (past[b + c] - past[a + c]) * k;
      const fx = m(1), fy = m(2), fz = m(3), tx = m(4), ty = m(5), tz = m(6), dx = tx - fx, dy = ty - fy, dz = tz - fz, l = Math.hypot(dx, dy, dz);
      if (i === 0) this.length = l;
      // How far this part lags behind the line of now, at most a part of its way.
      let gx = fx + dx * s - ax - bx * s, gy = fy + dy * s - ay - by * s, gz = fz + dz * s - az - bz * s; const lag = Math.hypot(gx, gy, gz), most = SWING * now1 * s, keep = lag > 1e-5 ? (most * Math.tanh(lag / Math.max(most, 1e-4))) / lag : 0; gx *= keep; gy *= keep; gz *= keep;
      const g = look.uGlobe.value > 0.5; let ux = 0, uy = 1, uz = 0;
      if (g) { const mx = fx + tx, my = fy + ty, mz = fz + tz, q = Math.hypot(mx, my, mz) || 1; ux = mx / q; uy = my / q; uz = mz / q; }
      // Less pressure, slower water, higher bow.
      const bow = Math.min(now1 * (0.13 + 0.12 * (1 - press)), 2.2) * 4 * s * (1 - s);
      const sway = Math.sin(now * 9 - s * 7) * 0.05 * s * (1.2 - s) * Math.min(l, 8) * 0.25;
      const o = i * 4;
      line[o] = ax + bx * s + gx + ux * bow + sway * uy; line[o + 1] = ay + by * s + gy + uy * bow + sway * uz; line[o + 2] = az + bz * s + gz + uz * bow + sway * ux; line[o + 3] = p;
      if (p > 0.1) this.flying = true;
    }
    this.arrives = line[PARTS * 4 + 3];
    this.mesh.visible = this.flying;
    if (!this.flying) return;
    let along = 0, left = 0, after = 0;
    // Where the water in the air ends before the target: there it is a torn tip, not a cut.
    for (let i = PARTS; i >= 0 && line[i * 4 + 3] <= 0.1; i--) after++;
    for (let i = 0; i <= PARTS && line[i * 4 + 3] <= 0.1; i++) left++;
    const tip = PARTS - after;
    const P = this.position.array as Float32Array, A = this.a0.array as Float32Array, B = this.a1.array as Float32Array, S = this.a2.array as Float32Array;
    for (let i = 0; i <= PARTS; i++) {
      const o = i * 4, n = Math.min(i + 1, PARTS) * 4, b = Math.max(i - 1, 0) * 4, s = i / PARTS, p = line[o + 3];
      this.way.set(line[n] - line[b], line[n + 1] - line[b + 1], line[n + 2] - line[b + 2]);
      if (i) along += Math.hypot(line[o] - line[o - 4], line[o + 1] - line[o - 3], line[o + 2] - line[o - 2]);
      this.eye.set(eye.x - line[o], eye.y - line[o + 1], eye.z - line[o + 2]);
      this.side.crossVectors(this.way, this.eye); const q = this.side.length();
      if (q > 1e-4) this.side.divideScalar(q); else this.side.copy(this.old);
      // A jet that points at the eye would twist: keep the last side there.
      if (i && this.side.dot(this.old) < 0) this.side.negate();
      if (i) this.side.lerp(this.old, 0.35).normalize();
      this.old.copy(this.side);
      if (i === 8) {
        const ball = look.uGlobe.value > 0.5, l = ball ? Math.hypot(line[o], line[o + 1], line[o + 2]) : 1, up = ball ? (this.side.x * line[o] + this.side.y * line[o + 1] + this.side.z * line[o + 2]) / l : this.side.y;
        if (Math.abs(up) > 0.15) this.top.value = up > 0 ? -1 : 1;
      }
      const strong = Math.sqrt(Math.max(p, 0)), rough = Math.min(1, Math.max(0, (s - 0.16 - 0.22 * p) / 0.72) + (1 - p) * 0.35);
      const thick = (0.16 + 0.25 * Math.pow(s, 0.75)) * strong * (1 + 0.06 * Math.sin(now * 31 - s * 19));
      const open = 1.25 + 1.35 * rough, wide = thick * open;
      const front = after ? Math.min(1, Math.max(0, (tip - i) / 6)) : 1, tail = left ? Math.min(1, Math.max(0, (i - left) / 6)) : 1, w = p > 0.02 ? wide * Math.sqrt(front * tail) : 0;
      const warm = this.warmth(line[o], line[o + 1], line[o + 2]);
      for (let e = 0; e < 2; e++) {
        const j = i * 2 + e, m = e ? 1 : -1;
        P[j * 3] = line[o] + this.side.x * w * m; P[j * 3 + 1] = line[o + 1] + this.side.y * w * m; P[j * 3 + 2] = line[o + 2] + this.side.z * w * m;
        A[j * 4] = along; A[j * 4 + 1] = m; A[j * 4 + 2] = 1 / open; A[j * 4 + 3] = Math.max(rough, 0.75 * (1 - front), 0.75 * (1 - tail));
        B[j * 2] = p; B[j * 2 + 1] = warm;
        S[j * 3] = this.side.x; S[j * 3 + 1] = this.side.y; S[j * 3 + 2] = this.side.z;
      }
    }
    this.position.needsUpdate = this.a0.needsUpdate = this.a1.needsUpdate = this.a2.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}
