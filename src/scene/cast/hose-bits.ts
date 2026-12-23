/**
 * The material of the orange hose, and its light effects in one mesh and one draw call: the thin aiming line and the beam,
 * the dot where it aims, the glow in the nozzle, three stars when it is dizzy, the green gunk, and the rainbow in the sprinkler.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";
import { RAINBOW } from "./unicorn-model.ts";

/** What the pose tells the material. */
export const hoseLook = {
  ...bossLook(),
  /** x glow inside the nozzle, y wet and shiny, z the rubber is stretched thin and pale, w grumpy red in the face. */
  uState: { value: new Vector4() },
  uHot: { value: new Color("#ff3a5c") },
};
export const HOSE_GLSL = {
  head: "uniform vec4 uState; uniform vec3 uHot;", rim: 0.35,
  color: /* glsl */ `float isRubber = step(.15, vFlag.w) * step(vFlag.w, .35), isMaw = step(.7, vFlag.w) * step(vFlag.w, .9), isMoss = step(.4, vFlag.w) * step(vFlag.w, .6);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .8, .9), isMoss);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(1., .62, .30), .45), isRubber * uState.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1., .55, .5), isRubber * uState.w * .8);`,
  rough: "roughnessFactor = mix(roughnessFactor, .22, isRubber * max(uState.y, uState.z));",
  glow: /* glsl */ `totalEmissiveRadiance += isMaw * uHot * uState.x * (1.6 + .5 * sin(uTime * 31.)); totalEmissiveRadiance += diffuseColor.rgb * (isRubber * .06 + isMoss * .5);`,
};

export const Ray = { line: 0, dot: 1, glow: 2, stars: 3, gunk: 6, bow: 7 } as const;
export type Rays = { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** The beam runs from a to b. */ a: Vector3; b: Vector3; /** x thin line, y beam, z the dot, w glow in the nozzle. */ on: Vector4; /** x how far the beam has come back, y stars, z gunk, w rainbow. */ more: Vector4; dot: Vector3; stars: Vector3; gunk: Vector3; bow: Vector3; dispose(): void };

export function createRays(): Rays {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [];
  const sheet = (kind: number, a: number, b: number) => { const s = part.length; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { at.push(i / a, j / b, 0); uv.push(i / a, j / b); part.push(kind); if (i < a && j < b) { const k = s + i * (b + 1) + j; idx.push(k, k + 1, k + b + 1, k + 1, k + b + 2, k + b + 1); } } };
  sheet(Ray.bow, 20, 1); sheet(Ray.line, 1, 1); sheet(Ray.dot, 1, 1); sheet(Ray.glow, 1, 1); for (let i = 0; i < 3; i++) sheet(Ray.stars + i, 1, 1); sheet(Ray.gunk, 1, 1);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx);
  const v = () => new Vector3(), a = v(), b = v(), dot = v(), stars = v(), gunk = v(), bow = v(), on = new Vector4(), more = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uA: { value: a }, uB: { value: b }, uDot: { value: dot }, uStars: { value: stars }, uGunk: { value: gunk }, uBow: { value: bow }, uOn: { value: on }, uMore: { value: more }, uHot: hoseLook.uHot } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec3 uA, uB, uDot, uStars, uGunk, uBow; uniform vec4 uOn, uMore; uniform float uTime; varying vec2 vUv; varying float vPart, vLong;
      void main() { vUv = uv; vPart = aPart; vLong = 1.; vec4 v; float live; vec2 q = position.xy - .5;
        if (aPart < .5) { live = max(uOn.x, uOn.y); vec4 a = viewMatrix * vec4(uA, 1.), b = viewMatrix * vec4(uB, 1.); vec2 pa = a.xy / -a.z, pb = b.xy / -b.z, d = pb - pa; d = length(d) < 1e-4 ? vec2(0., -1.) : normalize(d); vec4 p = mix(a, b, position.x); float w = mix(.26, 2.3, uOn.y); p.xy += vec2(-d.y, d.x) * q.y * w; vLong = length(b.xyz - a.xyz); v = p; }
        else if (aPart < 1.5) { live = uOn.z; v = viewMatrix * vec4(uDot, 1.); v.xy += q * 3.; v.z += .5; }
        else if (aPart < 2.5) { live = max(uOn.w, uOn.y); v = viewMatrix * vec4(uA, 1.); v.xy += q * (1.8 + 1.6 * uOn.w + 1.2 * uOn.y); v.z += .3; }
        else if (aPart < 5.5) { live = uMore.y; float k = (aPart - 3.) * 2.094 + uTime * 3.4; v = viewMatrix * vec4(uStars + vec3(cos(k) * 1.28, .15 * sin(k * 2.), sin(k) * 1.28), 1.); v.xy += q * .95 * live; }
        else if (aPart < 6.5) { live = uMore.z; v = viewMatrix * vec4(uGunk, 1.); v.xy += q * 2.1 * live; }
        else { live = uMore.w; float k = 3.1416 * (1. - position.x), r = 5.2 - 1.1 * position.y; v = viewMatrix * vec4(uBow + vec3(cos(k) * r, sin(k) * r * .8, 0.), 1.); }
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      ${RAINBOW}
      uniform vec4 uOn, uMore; uniform vec3 uHot; varying vec2 vUv; varying float vPart, vLong;
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p), t = uTime;
        if (vPart < .5) { float tip = step(.001, uMore.x) * smoothstep(.86, 1., vUv.x), y = min(1., sqrt(p.y * p.y + tip * tip)), far = vUv.x * vLong;
          vec3 thin = uHot * 2.2 * smoothstep(1., .2, y) * uOn.x * (.75 + .25 * step(.5, fract(far * .7 - t * 3.)));
          float ringing = .82 + .18 * sin(far * 1.6 - t * 42.), core = smoothstep(.34, .16, y / ringing), halo = pow(max(1. - y, 0.), 2.2) * (1. - tip) * smoothstep(0., .05, vUv.x); vec3 hot = mix(uHot, vec3(1., .72, .12), step(1. - uMore.x, vUv.x) * step(.001, uMore.x));
          vec3 beam = hot * halo * 1.5 + vec3(1.7, 1.6, 1.5) * core; c = mix(thin, beam, uOn.y); a = mix(.35 * smoothstep(1., .2, y) * uOn.x, core * .9 + halo * .25, uOn.y);
        } else if (vPart < 1.5) { // A soft red spot with a ring that closes while it waits.
          float r = mix(.80, .42, uOn.x), ring = exp(-pow((d - r) * 13., 2.)); c = uHot * (2.2 * smoothstep(.20, .12, d) + 1.7 * ring) * uOn.z; a = .3 * ring * uOn.z;
        } else if (vPart < 2.5) { float g = pow(max(1. - d, 0.), 2.4); c = (uHot * g * 1.8 + vec3(1.5) * pow(g, 3.)) * max(uOn.w, uOn.y); }
        else if (vPart < 5.5) { float k = atan(p.x, p.y), r = .52 + .36 * cos(k * 5.), in_ = smoothstep(r + .05, r - .05, d); c = mix(vec3(1., .66, .10), vec3(1.4, 1.2, .55), smoothstep(.5, 0., d)) * in_; a = in_; }
        else if (vPart < 6.5) { float n = texture2D(uNoise, vUv * .5 + vec2(t * .15, 0.)).r, r = .72 + .22 * n + .08 * sin(atan(p.y, p.x) * 3. + t * 9.), in_ = smoothstep(r, r - .06, d), light = .55 + .6 * smoothstep(.7, -.6, d + p.x * .4 - p.y * .7); c = (vec3(.36, .74, .16) * light + vec3(.9, 1., .7) * smoothstep(.24, .16, length(p - vec2(-.24, .30)))) * in_; a = in_ * .96; }
        else { float soft = smoothstep(0., .2, vUv.y) * smoothstep(1., .8, vUv.y) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x); vec3 r = rainbow(1. - vUv.y); a = soft * .30 * uMore.w; c = (r * r + r * .3) * soft * .6 * uMore.w; }
        if (a < .003 && dot(c, vec3(1.)) < .004) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = "hose rays"; mesh.visible = false;
  return { mesh, a, b, dot, stars, gunk, bow, on, more, dispose() { g.dispose(); m.dispose(); } };
}
