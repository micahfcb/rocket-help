/**
 * Small solid pieces: broken shell, confetti, folded paper. One draw call, nothing see-through.
 * Thrown once, then the vertex shader moves them. Shell falls and tumbles, confetti sails and flutters.
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial } from "three";
import { FX_VERTEX, fxLook } from "./glsl.ts";

const STRIDE = 16;
export type Piece = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; long: number; bend: number; r: number; g: number; b: number; seed: number; drag: number; gravity: number };

const vertexShader = /* glsl */ `
${FX_VERTEX}
attribute vec4 a0, a1, a2, a3;
varying vec3 vOut, vIn;
mat3 turn(vec3 k, float a) { float c = cos(a), s = sin(a), d = 1. - c;
  return mat3(c + k.x*k.x*d, k.x*k.y*d + k.z*s, k.x*k.z*d - k.y*s, k.x*k.y*d - k.z*s, c + k.y*k.y*d, k.y*k.z*d + k.x*s, k.x*k.z*d + k.y*s, k.y*k.z*d - k.x*s, c + k.z*k.z*d); }
void main() {
  float age = uNow - a0.w, t = age / a1.w;
  if (!(t >= 0. && t < 1.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float seed = fract(a3.x), bend = floor(a3.x) * .1, slow = exp(-a3.y * age);
  vec3 up = uGlobe > .5 ? normalize(a0.xyz) : vec3(0., 1., 0.);
  vec3 c = a0.xyz + a1.xyz * (1. - slow) / a3.y - up * (.5 * a3.z * age * age);
  float flutter = 1. - min(bend, 1.);
  c += flutter * .35 * smoothstep(0., .5, age) * vec3(sin(age * 5. + seed * 40.), 0., cos(age * 4.3 + seed * 60.));
  float size = floor(a2.w) * .01, long_ = fract(a2.w) * 4.;
  float shrink = smoothstep(1., .82, t);
  vec3 k = normalize(vec3(sin(seed * 91.), cos(seed * 57.), sin(seed * 33. + 1.)));
  mat3 m = turn(k, seed * 6.28 + age * (5. + 7. * seed) * mix(.35 + .65 * slow, 1., flutter));
  // A cut plate, curved like a piece of an egg.
  vec3 q = vec3(position.x * (1. + .3 * sin(seed * 70. + position.y * 5.)), position.y * long_, 0.);
  float d = dot(q.xy, q.xy); q.z = -d * bend; vec3 n = normalize(vec3(2. * bend * q.xy, 1.));
  vec3 p = c + m * (q * size * shrink); n = m * n;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  float party = partyAt(p), h = hazeAt(p); vec3 haze = hazeColor(p), sun = sunColorAt(p, party), toSun = sunAt(p), eye = normalize(cameraPosition - p);
  float face = max(dot(n, toSun), 0.), back = max(-dot(n, toSun), 0.);
  float gloss = pow(max(dot(n, normalize(toSun + eye)), 0.), 24.), gloss2 = pow(max(dot(-n, normalize(toSun + eye)), 0.), 24.);
  // Confetti is thin and bright: some light always comes through it.
  float through = flutter * .55;
  vOut = finished(a2.rgb * (through + sun * face * .32 + skyLight(n, up, party) + spotLight(p, n) + sun * back * .07) + sun * gloss * .25, haze, h, 1.);
  vIn = finished(a2.rgb * mix(vec3(1.), vec3(.9, .74, .6), min(bend, 1.)) * (through + sun * back * .32 + skyLight(-n, up, party) + spotLight(p, -n) + sun * face * .07) + sun * gloss2 * .25 * flutter, haze, h, 1.);
}`;
const fragmentShader = /* glsl */ `varying vec3 vOut, vIn; void main() { gl_FragColor = vec4(gl_FrontFacing ? vOut : vIn, 1.); }`;

export class Solids {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  readonly piece: Piece = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 0.2, long: 1, bend: 0, r: 1, g: 1, b: 1, seed: 0, drag: 1, gravity: 9 };
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly range = { start: 0, count: 0 };
  private next = 0;
  private until = -1;
  private dirty = false;

  constructor(readonly size: number, order: number) {
    // Seven corners and a middle: an uneven plate.
    const ring = [0.5, 0.05, 0.3, 0.42, -0.12, 0.5, -0.46, 0.24, -0.42, -0.26, 0.02, -0.5, 0.38, -0.34], at = [0, 0, 0], index: number[] = [];
    for (let i = 0; i < 7; i++) { at.push(ring[i * 2], ring[i * 2 + 1], 0); index.push(0, i + 1, ((i + 1) % 7) + 1); }
    const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
    this.data = new Float32Array(size * STRIDE);
    for (let i = 0; i < size; i++) { this.data[i * STRIDE + 3] = -1e4; this.data[i * STRIDE + 7] = 1; }
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE); this.buffer.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 4; i++) g.setAttribute(`a${i}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = size;
    this.material = new ShaderMaterial({ name: "fx-pieces", vertexShader, fragmentShader, uniforms: fxLook, toneMapped: false, side: 2 });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  add(now: number) {
    const d = this.data, o = this.next * STRIDE, p = this.piece; this.next = (this.next + 1) % this.size;
    d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = now; d[o + 4] = p.vx; d[o + 5] = p.vy; d[o + 6] = p.vz; d[o + 7] = p.life;
    d[o + 8] = p.r; d[o + 9] = p.g; d[o + 10] = p.b; d[o + 11] = Math.round(p.size * 100) + Math.min(p.long / 4, 0.98);
    d[o + 12] = Math.round(p.bend * 10) + Math.min(p.seed, 0.98); d[o + 13] = Math.max(p.drag, 0.01); d[o + 14] = p.gravity;
    this.until = Math.max(this.until, now + p.life); this.dirty = true;
  }
  flush(now: number) {
    this.mesh.visible = now < this.until;
    if (!this.dirty) return;
    this.range.start = 0; this.range.count = this.data.length; if (this.buffer.updateRanges.length === 0) this.buffer.updateRanges.push(this.range);
    this.buffer.needsUpdate = true; this.dirty = false;
  }
  alive(now: number) { let n = 0; for (let i = 0; i < this.size; i++) if (now - this.data[i * STRIDE + 3] < this.data[i * STRIDE + 7]) n++; return n; }
  clear() { for (let i = 0; i < this.size; i++) this.data[i * STRIDE + 3] = -1e4; this.until = -1; this.dirty = true; }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}
