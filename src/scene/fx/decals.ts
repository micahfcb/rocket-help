/**
 * Marks on the ground: the burning bed of a fire, the wet film, rings. One draw call.
 * A mark is a disc that bends with the globe. The game writes all marks again for every frame.
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial } from "three";
import { GLOBE_R } from "../../contract.ts";
import { FX_VERTEX, fxLook } from "./glsl.ts";

const STRIDE = 12;
/** bed: `a` heat, `b` char. wet: `a` amount of water, `b` glow of the coals below. ring: `a` strength, `b` thickness. threat: `a` strength, `b` 0 to 1 how near the fire is. */
export const MARK = { bed: 0, wet: 1, ring: 2, ripple: 3, threat: 4 } as const;

const vertexShader = /* glsl */ `
${FX_VERTEX}
attribute vec4 a0, a1, a2; uniform float uEarth;
varying vec2 vAt; varying vec4 vMark; varying float vWhen; varying vec3 vDeep, vShine, vGlow, vSunOn;
void main() {
  vec3 n = normalize(a1.xyz), t = normalize(cross(n, abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(n, t);
  float r = a0.w, d = dot(position.xy, position.xy) * r * r;
  vec3 p = a0.xyz + (t * position.x + b * position.y) * r - n * (d * uGlobe / ${(2 * GLOBE_R).toFixed(1)}) + n * .05;
  gl_Position = lifted(p, .35 + r * .12);
  vAt = position.xy; vMark = vec4(a1.w, a2.x, a2.y, a2.z); vWhen = a2.w;
  float party = partyAt(p), h = hazeAt(p); vec3 haze = hazeColor(p);
  vec3 sky = skyLight(n, n, party), sun = sunColorAt(p, party), fire = spotLight(p + n * .3, n);
  bool wet = a1.w > .5 && a1.w < 1.5;
  vDeep = finished(wet ? sky * vec3(.020, .024, .034) + min(fire * .008, vec3(.03, .012, .006)) : sky * vec3(.02, .015, .014) + fire * vec3(.02, .012, .01), haze, h, 1.);
  if (wet) vDeep = mix(vDeep, finished(sky * vec3(.085, .046, .030) + sun * vec3(.030, .016, .010), haze, h, 1.), uEarth);
  vShine = finished(sky * .7 + dot(sun, vec3(.3, .5, .2)) * vec3(.12, .17, .22) + min(fire * .12, vec3(.45, .22, .10)), haze, h, 1.);
  vGlow = finished(wet ? vec3(3.0, .34, .02) * mix(.33, 1., uWide) : vec3(3.4, .62, .05), haze, h, 0.);
  // The mirror direction of the sun in the plane of the mark. The film shines where its small waves point there.
  vec3 v = normalize(cameraPosition - p), half_ = normalize(v + sunAt(p));
  vSunOn = vec3(dot(half_, t), dot(half_, b), dot(half_, n));
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D uFlow; uniform float uNow, uWide, uEarth;
varying vec2 vAt; varying vec4 vMark; varying float vWhen; varying vec3 vDeep, vShine, vGlow, vSunOn;
void main() {
  float r = length(vAt), kind = vMark.x, a = vMark.y, b = vMark.z, seed = vMark.w;
  if (kind < .5) {
    vec3 n = texture2D(uFlow, vAt * .34 + seed).rgb;
    float ragged = r + (n.r - .5) * .55;
    float burnt = smoothstep(.98, .55, ragged) * b;
    float beat = .75 + .25 * sin(uNow * 5.1 + n.r * 14. + seed * 40.);
    float coal = smoothstep(.62, .95, n.b + (n.r - .5) * .5) * smoothstep(.86, .25, ragged) * a * beat;
    float core = smoothstep(.62, .0, r) * a * (.55 + .45 * n.b);
    float light = coal * 1.1 + core * .9;
    gl_FragColor = vec4(vDeep * burnt * .82 + vGlow * light, burnt * .82);
  } else if (kind < 1.5) {
    // Dark burnt earth, soaked. It is nearly black, only the small waves that face the sun shine, and cracks still glow.
    vec3 m = texture2D(uFlow, vAt * .42 + seed).rgb;
    vec3 n = texture2D(uFlow, vAt * .95 + m.rb * .22 - vAt / max(r, .08) * vWhen * .10 + seed).rgb;
    float rim = r + (m.r - .5) * .62 + (n.r - .5) * .18;
    float film = smoothstep(.84, .58, rim) * a;
    vec2 wave = vec2(n.r - .5, n.r * .6 + m.r - .8) * .62;
    float shine = smoothstep(.15, .03, length(vSunOn.xy * .7 + wave)) * film;
    float sheen = smoothstep(.45, .85, m.r + (n.r - .5) * .3) * film * .17;
    float line = texture2D(uFlow, vAt * .52 + (m.rg - .5) * .10 + seed * 3., -2.).b;   // -2: a small picture must keep the thin lines
    float crack = smoothstep(.82, .95, line) * smoothstep(.12, .42, m.r) * smoothstep(.72, .15, r) * b * (.8 + .2 * sin(uNow * 3.3 + m.r * 20.));
    if (uWide < .5) crack = sqrt(min(crack * 16., 1.));   // here the tone curve is already in the colour: a dim red shown strongly stays red, a bright one shown faintly turns grey
    gl_FragColor = vec4(vDeep * film * .86 + vShine * (shine * .45 + sheen) * (1. - .78 * uEarth) + vGlow * crack, film * .86);
  } else if (kind > 3.5) {
    // Fire will come here: a glowing ring, and a second one that closes in on the middle.
    float w = fwidth(r) + .02, n = texture2D(uFlow, vec2(atan(vAt.y, vAt.x) * .4774 + uNow * .05, r * .3 + seed)).r, in1 = mix(.86, .16, fract(vWhen));
    float ring = smoothstep(.085 + w, .03, abs(r - .84 + (n - .5) * .06)), run = smoothstep(.075 + w, .02, abs(r - in1)) * smoothstep(.0, .25, fract(vWhen)) * (.35 + .65 * b);
    float soft = exp(-pow((r - .84) * 5., 2.)) * .30 + smoothstep(1., .0, r) * (.10 + .30 * b), k = (ring * 1.25 + run + soft) * a;
    gl_FragColor = vec4(vGlow * k * vec3(1., 1.35, 1.6), min(k * .35, .6));
  } else {
    float wide = b, at = 1. - wide;
    vec3 n = texture2D(uFlow, vec2(atan(vAt.y, vAt.x) * .4774, r * .4 + seed)).rgb;
    float band = smoothstep(at - wide, at, r + (n.r - .5) * wide) * smoothstep(1., at + wide * .35, r);
    float k = band * a * (kind < 2.5 ? 1. : .55 + .45 * n.g);
    gl_FragColor = vec4(vShine * k, k * .55);
  }
}`;

export class Decals {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;
  private readonly range = { start: 0, count: 0 };
  private n = 0;

  constructor(readonly size: number, order: number) {
    const rings = [0.45, 0.8, 1], around = 20, at: number[] = [0, 0, 0], index: number[] = [];
    // The outer corners lie a little outside of the circle, so that the circle is not cut.
    for (const [k, r] of rings.entries()) for (let i = 0; i < around; i++) { const a = (i / around) * Math.PI * 2, q = k === 2 ? r / Math.cos(Math.PI / around) : r; at.push(Math.cos(a) * q, Math.sin(a) * q, 0); }
    for (let i = 0; i < around; i++) {
      const j = (i + 1) % around; index.push(0, 1 + i, 1 + j);
      for (let k = 0; k < 2; k++) { const a = 1 + k * around + i, b = 1 + k * around + j, c = a + around, d = b + around; index.push(a, c, d, a, d, b); }
    }
    const g = (this.geometry = new InstancedBufferGeometry());
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
    this.data = new Float32Array(size * STRIDE);
    this.buffer = new InstancedInterleavedBuffer(this.data, STRIDE); this.buffer.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 3; i++) g.setAttribute(`a${i}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    this.material = new ShaderMaterial({ name: "fx-marks", vertexShader, fragmentShader, uniforms: fxLook, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false;
  }
  begin() { this.n = 0; }
  add(kind: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, radius: number, a: number, b: number, seed: number, when = 0) {
    if (this.n >= this.size || radius <= 0.01) return;
    const d = this.data, o = this.n++ * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = radius; d[o + 4] = nx; d[o + 5] = ny; d[o + 6] = nz; d[o + 7] = kind;
    d[o + 8] = a; d[o + 9] = b; d[o + 10] = seed; d[o + 11] = when;
  }
  end() {
    this.mesh.visible = this.n > 0; this.geometry.instanceCount = this.n; if (!this.n) return;
    this.range.start = 0; this.range.count = this.n * STRIDE;
    if (this.buffer.updateRanges.length === 0) this.buffer.updateRanges.push(this.range);
    this.buffer.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
