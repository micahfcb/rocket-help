/**
 * Everything that burns with a flame: planet fires, the flame thrower, the engine, rainbow fire.
 * One draw call. A flame is a flat shape that turns to the camera around its own axis. The moving heat comes from
 * a small baked simulation, and the shader cuts it into a pale core, an orange body and a dark red edge.
 */
import {
  BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial,
  type Camera, type Vector3,
} from "three";
import { FX_VERTEX, fxLook } from "./glsl.ts";

const STRIDE = 20;
export const PAINT = { fire: 0, engine: 1, rainbow: 2 } as const;

export type Flame = {
  x: number; y: number; z: number;
  /** Unit vector from the root to the tips. */
  ax: number; ay: number; az: number;
  /** How far the tips are blown away, in metres. */
  bx: number; by: number; bz: number;
  height: number; width: number;
  /** Place in the loop, 0 to 1. Its fraction is the time, `seed` moves the small detail. */
  phase: number; seed: number;
  /** 0 to 1: water at the root. */
  wet: number;
  /** 0 to 1: brighter and fuller. */
  flare: number;
  /** One of PAINT. Rainbow: 2 + hue (0 to 0.99). Fire: up to 0.45 more turns it from orange to red. */
  paint: number;
  opacity: number;
  /** Width at the root and at the tip, as parts of the width. */
  foot: number; head: number;
  /** Metres that it is drawn in front of its true place, so that the ground does not cut it. */
  lift: number;
};

const vertexShader = /* glsl */ `
${FX_VERTEX}
attribute vec4 a0, a1, a2, a3, a4;
varying vec4 vUv; varying vec4 vLife;
varying vec3 vEdge, vBody, vHot, vCore;
void main() {
  vec3 root = a0.xyz, axis = a1.xyz; float height = a0.w, width = a1.w;
  float paint = a3.x, y = position.y;
  vec3 eye = cameraPosition - root; float far = length(eye); eye /= far;
  // Seen from above, a real upright card would vanish. Then it leans into the view and stays a flame.
  float along = dot(axis, eye); vec3 flat_ = axis - eye * along; float seen = length(flat_);
  vec3 shown = seen > .02 ? flat_ / seen : normalize(cross(eye, vec3(eye.z, eye.x, eye.y)));
  if (a4.x > .5) axis = mix(axis, shown * .74, smoothstep(.74, .35, seen));   // a thrown flame has a narrow foot and must reach its target
  vec3 side = normalize(cross(axis, eye));
  float narrow = mix(a4.x, a4.y, y);
  // The foot starts a little above the edge of the card, so the card starts a little lower.
  vec3 p = root + axis * ((y - .045) * height) + side * (position.x * width * narrow) + a2.xyz * (y * y);
  gl_Position = lifted(p, a4.z);
  vUv = vec4(position.x + .5, y, fract(a2.w), fract(a3.y * 7.31));
  vLife = vec4(a3.z, a3.w, a4.w * smoothstep(.5, 2.4, far), paint > 1.5 ? .95 : .30);   // w: how round the foot is. Rainbow fire flies free, so its front is a ball

  vec3 edge, body, hot, core;
  if (paint < .5) {   // fed fire is yellower and brighter
    float fed = smoothstep(.1, .8, a3.w);
    edge = mix(vec3(.50, .022, .004), vec3(1.1, .10, .008), fed); body = mix(vec3(1.75, .22, .010), vec3(2.7, .52, .02), fed);
    hot = mix(vec3(3.3, .95, .06), vec3(4.2, 1.5, .13), fed); core = mix(vec3(4.8, 2.9, .80), vec3(5.2, 3.2, .85), fed);
    float cold = paint / .45;   // a beaten fire is red
    edge = mix(edge, vec3(.22, .006, .004), cold); body = mix(body, vec3(1.05, .045, .012), cold); hot = mix(hot, vec3(2.1, .2, .03), cold); core = mix(core, vec3(3., .8, .16), cold);
  }
  else if (paint < 1.5) { edge = vec3(1.1, .16, .03); body = vec3(2.6, .75, .12); hot = vec3(3.6, 2.6, 1.5); core = vec3(3.4, 4.6, 6.4); }
  else {
    vec3 hue = clamp(abs(fract(paint + y * .78 + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.);
    edge = hue * hue * .6; body = (hue * .94 + .06) * 1.6; hot = mix(hue, vec3(1.), .16) * 2.2; core = mix(hue, vec3(1.), .5) * 2.8;
  }
  float power = 1. + .12 * a3.w;
  float h = hazeAt(root); vec3 haze = hazeColor(root);
  vEdge = finished(edge, haze, h, .8); vBody = finished(body * power, haze, h, .8);
  vHot = finished(hot * power, haze, h, .8); vCore = finished(core * power, haze, h, .8);
}`;

const fragmentShader = /* glsl */ `
uniform highp sampler3D uFlame; uniform sampler2D uFlow; uniform float uNow;
varying vec4 vUv; varying vec4 vLife;
varying vec3 vEdge, vBody, vHot, vCore;
void main() {
  float y = vUv.y, wet = vLife.x;
  vec2 n = texture2D(uFlow, vec2(vUv.x * .45 + vUv.w, y * .55 + vUv.w * 3. - uNow * .62)).rb;
  // The root stands still. The higher, the more the air bends it.
  float x = vUv.x + (n.x - .5) * .30 * y * (1. - .4 * y);
  float heat = texture(uFlame, vec3(x, y * .97 + .012, vUv.z)).r;
  heat += (n.x - .5) * .22 * smoothstep(.1, .6, y) * smoothstep(.0, .12, heat);
  heat *= 1. + .12 * vLife.y;
  // Tips tear off, and water eats the flame from the root up.
  heat -= smoothstep(.62, 1.0, y) * (.10 + .5 * n.y * n.y) + smoothstep(.93, 1., y);
  heat -= wet * (1. - smoothstep(.05, .34 + .3 * n.x, y)) * (.15 + 1.0 * n.y);
  // Nothing reaches the border of the card.
  heat -= smoothstep(.36, .47, abs(vUv.x - .5)) * .9 * smoothstep(.1, .3, y);
  // A round foot instead of a straight cut.
  float foot = y - .045 - vLife.w * pow(abs(vUv.x - .5) * 2.4, 2.) + (n.y - .5) * .08;
  heat *= smoothstep(-.045, .03, foot);
  float soft = clamp(fwidth(heat), .012, .06);
  float a = smoothstep(.13 - soft, .13 + soft * 2.5 + .03, heat) * vLife.z;
  // Height cools the colour too: pale at the root, red at the tips.
  float warm = heat - .30 * y;
  vec3 c = mix(vEdge, vBody, smoothstep(.02, .20, warm));
  c = mix(c, vHot, smoothstep(.34, .60, warm));
  c = mix(c, vCore, smoothstep(.66, .92, warm));
  float cover = mix(.72, .95, smoothstep(.13, .4, heat));
  gl_FragColor = vec4(c * a, a * cover);
}`;

/** Half width of the baked flame at some heights: everything outside is empty and not drawn. */
const HULL: [y: number, half: number][] = [[0, 0.41], [0.35, 0.44], [0.6, 0.5], [1, 0.47]];

export class Flames {
  readonly mesh: Mesh;
  readonly flame: Flame = { x: 0, y: 0, z: 0, ax: 0, ay: 1, az: 0, bx: 0, by: 0, bz: 0, height: 1, width: 1, phase: 0, seed: 0, wet: 0, flare: 0, paint: 0, opacity: 1, foot: 1, head: 1, lift: 0.3 };
  readonly material: ShaderMaterial;
  private readonly raw: Float32Array;
  private readonly data: Float32Array;
  private readonly far: Float32Array;
  private readonly order: Uint16Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;
  private readonly range = { start: 0, count: 0 };
  private n = 0;

  constructor(readonly size: number, order: number) {
    this.raw = new Float32Array(size * STRIDE); this.data = new Float32Array(size * STRIDE); this.far = new Float32Array(size); this.order = new Uint16Array(size);
    const at: number[] = [], index: number[] = [], rows = 9;
    for (let r = 0; r < rows; r++) {
      const y = r / (rows - 1), k = HULL.findIndex((h) => h[0] >= y), b = HULL[Math.max(k, 1)], a = HULL[Math.max(k, 1) - 1];
      const half = a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
      at.push(-half, y, 0, half, y, 0);
      if (r) { const i = r * 2; index.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
    const g = (this.geometry = new InstancedBufferGeometry());
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE); this.buffer.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 5; i++) g.setAttribute(`a${i}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    this.material = new ShaderMaterial({ name: "fx-flames", vertexShader, fragmentShader, uniforms: fxLook, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: 2 });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false;
  }

  begin() { this.n = 0; }

  add() {
    if (this.n >= this.size) return;
    const d = this.raw, o = this.n * STRIDE, f = this.flame;
    d[o] = f.x; d[o + 1] = f.y; d[o + 2] = f.z; d[o + 3] = f.height;
    d[o + 4] = f.ax; d[o + 5] = f.ay; d[o + 6] = f.az; d[o + 7] = f.width;
    d[o + 8] = f.bx; d[o + 9] = f.by; d[o + 10] = f.bz; d[o + 11] = f.phase;
    d[o + 12] = f.paint; d[o + 13] = f.seed; d[o + 14] = f.wet; d[o + 15] = f.flare;
    d[o + 16] = f.foot; d[o + 17] = f.head; d[o + 18] = f.lift; d[o + 19] = f.opacity;
    this.n++;
  }

  /** Far flames first, so that near ones cover them. */
  end(camera: Camera, eye: Vector3) {
    const { raw, data, far, order, n } = this;
    this.mesh.visible = n > 0; this.geometry.instanceCount = n;
    if (!n) return;
    const e = camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10];
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE, d = (raw[o] - eye.x) * fx + (raw[o + 1] - eye.y) * fy + (raw[o + 2] - eye.z) * fz - raw[o + 18] * 0.5;
      let j = i; while (j > 0 && far[order[j - 1]] < d) { order[j] = order[j - 1]; j--; }
      order[j] = i; far[i] = d;
    }
    for (let i = 0; i < n; i++) { const from = order[i] * STRIDE, to = i * STRIDE; for (let k = 0; k < STRIDE; k++) data[to + k] = raw[from + k]; }
    this.range.start = 0; this.range.count = n * STRIDE;
    if (this.buffer.updateRanges.length === 0) this.buffer.updateRanges.push(this.range);
    this.buffer.needsUpdate = true;
  }
  get count() { return this.n; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
