/**
 * The rainbow fire of the winged unicorn: wheels of flame that fly to the rocket, the ring where each one will arrive, and the
 * rainbow that stands in the steam when water has put one out. One draw call. Seven colors as rings, red outside, violet inside, a white
 * core. Water eats the rings from the outside. A fake wheel has no flame at all: only stars with four points.
 */
import { AddEquation, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from "three";
import type { LevelState, V3 } from "../contract.ts";
import { RAINBOW } from "./cast/unicorn-model.ts";
import { look, SHADE } from "./shade.ts";

const MOST = 18;
/** Kinds of cards. */
const FLAME = 0, STARS = 1, RING = 2, BOW = 3;
/** Seconds that the rainbow stands. */
const BOW_TIME = 1.7;

export type Wheels = { mesh: Mesh; /** Water has put out a wheel here. */ meet(at: V3): void; update(state: LevelState, dt: number): void; dispose(): void };
export function createWheels(): Wheels {
  const shape = new InstancedBufferGeometry(), card = new PlaneGeometry(2, 2), at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4), kind = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); at.setUsage(DynamicDrawUsage); kind.setUsage(DynamicDrawUsage);
  shape.index = card.index; shape.setAttribute("position", card.getAttribute("position")); shape.setAttribute("aAt", at); shape.setAttribute("aKind", kind); shape.instanceCount = 0;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt, aKind; varying vec2 vQ; varying vec4 vK;
      void main() { vQ = position.xy; vK = aKind; vec4 v = viewMatrix * vec4(aAt.xyz, 1.); v.xy += position.xy * aAt.w; gl_Position = projectionMatrix * v; if (aKind.x > 1.5 && aKind.x < 2.5) gl_Position.z = gl_Position.w * -.6; }`,
    // vK: x the kind, y strength, z how much fire is left (flame), 1 when the place is fixed (ring), age 0 to 1 (rainbow), w a number of its own.
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      ${RAINBOW}
      varying vec2 vQ; varying vec4 vK;
      float star(vec2 p, float r) { p = abs(p); return smoothstep(r, 0., p.x + p.y * 6.) + smoothstep(r, 0., p.y + p.x * 6.); }
      void main() {
        float d = length(vQ), g = atan(vQ.y, vQ.x) * .1591549, t = uTime + vK.w * 7.; vec3 c = vec3(0.); float a = 0.;
        if (d > 1.) discard;
        if (vK.x < .5) {
          // Tongues run outward and turn a little. Without water the edge is torn, with water the outer rings go first.
          float spin = g + t * .10, n = texture2D(uNoise, vec2(spin * 3., d * .30 - t * .85)).r, n2 = texture2D(uNoise, vec2(spin * 7. + .3, d * .8 - t * 1.5)).r, left = vK.z, edge = mix(.34, .84, left);
          float tongue = d + (n - .5) * .52 + (n2 - .5) * .16, body = smoothstep(edge, edge - .10, tongue) * smoothstep(1., .92, d), ring1 = clamp((edge - tongue) / (edge - .12), 0., 1.); vec3 r = rainbow(ring1);
          float hot = smoothstep(.80, 1.04, ring1 + (n2 - .5) * .1), rim = smoothstep(.0, .10, ring1) * smoothstep(.28, .12, ring1); c = (r * r * 1.55 + r * .22) * (.80 + .55 * n2) + vec3(.9, .35, .10) * rim * .5; c = mix(c, vec3(2.2, 2.0, 1.7), hot); c = mix(vec3(dot(c, vec3(.33))) * .8, c, .35 + .65 * left);
          a = body * mix(.72, .97, smoothstep(.0, .2, ring1)); c *= a; c += r * exp(-max(d - edge, 0.) * 7.) * (1. - body) * .16 * smoothstep(1., .75, d);
          vec2 q = vQ * 3.2 * mat2(cos(t), -sin(t), sin(t), cos(t)), id = floor(q); vec2 h = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 43758.5); c += (rainbow(h.y) + .4) * star(fract(q) - .5 - (h - .5) * .5, .34) * step(.62, h.x) * smoothstep(1., .8, d) * smoothstep(edge - .1, edge + .1, d);
        } else if (vK.x < 1.5) {
          for (int i = 0; i < 2; i++) { float k = i == 0 ? 2.3 : 3.7, w = i == 0 ? t * .8 : -t * .6; vec2 q = vQ * k * mat2(cos(w), -sin(w), sin(w), cos(w)), id = floor(q); vec2 h = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1))) + float(i)) * 43758.5); float s = star(fract(q) - .5 - (h - .5) * .4, .46) * (.55 + .45 * sin(t * 9. + h.x * 30.)) * smoothstep(1., .7, d); c += (rainbow(h.y) * 1.1 + .5) * s; a = max(a, s * .5); }
        } else if (vK.x < 2.5) {
          // The place where it arrives: a ring of the seven colors that turns. When it is fixed it closes and beats.
          float beat = .5 + .5 * sin(t * 15.), wide = mix(.86, .70 + .04 * beat, vK.z), w = fwidth(d) * 1.5 + .012, line = smoothstep(.052 + w, .020, abs(d - wide)); float dash = smoothstep(.02, .06, abs(fract(g * 12. + t * .25) - .5) - .12 * (1. - vK.z));
          float far = d - wide, tip = smoothstep(.03, -.03, abs(fract(g * 4. + t * .08) - .5) / 4. * 6.28318 * d - (d - wide - .02) * .75) * step(wide + .02, d) * smoothstep(wide + .20, wide + .16, d);
          vec3 r = mix(rainbow(abs(fract(g + t * .2) * 2. - 1.)) * 1.05 + .10, vec3(1.7, .26, .10) + vec3(.5, .2, .1) * beat, vK.z * .85); float soft = exp(-far * far * 60.) * .28; float k = line * mix(dash, 1., vK.z) + tip * .9;
          c = r * (k + soft); a = min(1., k) * .8;
        } else {
          // A rainbow in the spray. It opens like a fan and thins out.
          float up = smoothstep(-.10, .16, vQ.y), open = smoothstep(0., .22, vK.z), show = open * smoothstep(1., .55, vK.z), band = (d - .58) / .30, grow = smoothstep(open * .52, open * .52 - .05, abs(g - .25)); vec3 r = rainbow(1. - band); float soft = smoothstep(0., .14, band) * smoothstep(1., .86, band), n = texture2D(uNoise, vQ * .5 + t * .05).r;
          a = soft * up * grow * show * (.55 + .35 * n); c = (r * r + r * .4) * a; }
        a *= vK.y; c *= vK.y; if (a < .003 && dot(c, vec3(1.)) < .006) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 27; mesh.name = "wheels"; mesh.visible = false;
  const bows = [0, 1].map(() => ({ pos: [0, 0, 0] as V3, age: 9 })); let n = 0, ringOn = 0, fixed = 0;
  const add = (x: number, y: number, z: number, r: number, k: number, on: number, more: number, own: number) => { if (n >= MOST) return; at.setXYZW(n, x, y, z, r); kind.setXYZW(n, k, on, more, own); n++; };
  return {
    mesh,
    meet(p) { const b = bows[0].age > bows[1].age ? bows[0] : bows[1]; b.pos = [p[0], p[1], p[2]]; b.age = 0; },
    update(state, dt) {
      n = 0; const b = state.boss?.id === "unicorn" ? state.boss : null, v = b?.v;
      const aims = !!b && b.act === "sign" && state.phase === "boss"; ringOn += ((aims ? 1 : 0) - ringOn) * (1 - Math.exp(-(aims ? 6 : 14) * dt)); fixed += ((aims && v!.locked ? 1 : 0) - fixed) * (1 - Math.exp(-12 * dt));
      // Far wheels first, so that near ones cover them. The ring lies over all.
      for (let pass = 0; pass < 2; pass++) for (const s of state.shots) {
        if (s.kind !== "rainbow") continue; const [x, y, z] = s.pos, r = s.r ?? 1, left = s.left ?? 1, own = (s.id * 0.618) % 1, past = Math.min(1, Math.max(0, 1 - z / 3));
        if (pass === 0) { if (s.fake) { add(x, y, z, r * 1.5, STARS, past, 1, own); continue; } for (let k = 2; k >= 0; k--) add(x - s.vel[0] * k * 0.10, y - s.vel[1] * k * 0.10, z - s.vel[2] * k * 0.10, r * (1.42 - 0.20 * k), FLAME, past * (k ? 0.55 : 1), left, own + k * 0.13); }
        else if (!s.fake && z < 0.2 && s.vel[2] > 0 && state.phase === "boss") { const t = -z / s.vel[2]; add(x + s.vel[0] * t, y + s.vel[1] * t, 0, 1.95, RING, Math.min(1, left * 2), 1, 0.3); }
      }
      if (ringOn > 0.02 && v) add(v.tx ?? 0, v.ty ?? 0, 0, v.fake ? 1.6 : 2.4 - 0.45 * fixed, v.fake ? STARS : RING, ringOn * (v.fake ? 0.7 : 1), fixed, 0.3);
      for (const w of bows) { if (w.age > BOW_TIME) continue; w.age += dt; const k = w.age / BOW_TIME; add(w.pos[0], w.pos[1] - 0.4, w.pos[2], 3.3 + 0.7 * k, BOW, 1, Math.min(1, k), 0); }
      shape.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = kind.needsUpdate = true;
    },
    dispose() { shape.dispose(); card.dispose(); (mesh.material as ShaderMaterial).dispose(); },
  };
}
