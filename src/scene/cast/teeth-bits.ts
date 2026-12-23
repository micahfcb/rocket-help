/**
 * The material of the wind-up teeth, and their light effects in one mesh and one draw call: the mark where it will bite,
 * the wind that pulls, foam, sparkles, and the star that it uses as a toothpick.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

/** What the pose tells the material. */
export const teethLook = {
  ...bossLook(),
  /** One number per tooth: 0 ivory, -1 the bad grey one, 1 gold. */
  uTooth: { value: new Float32Array(20) },
  /** x light inside the mouth, y clean and shiny, z the bad tooth calls for a hit, w too hot. */
  uState: { value: new Vector4() },
};
export const TEETH_GLSL = {
  head: "uniform float uTooth[20]; uniform vec4 uState;", rim: 0.4,
  color: /* glsl */ `float isTooth = step(.15, vFlag.w) * step(vFlag.w, .35), isInside = step(.7, vFlag.w) * step(vFlag.w, .9); float own = isTooth * uTooth[int(clamp(floor(vFlag.z * 20.), 0., 19.))], bad = max(-own, 0.), gold = max(own, 0.);
    { float grey = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .31, .29) * (.40 + .75 * grey), bad * .92); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .56, .07) * (.55 + .6 * grey), gold); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey * 1.10, grey * 1.12, grey * 1.16), isTooth * (1. - gold) * (1. - bad) * uState.y * .8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .30, .10) * grey, isTooth * uState.w * .35); }`,
  rough: "roughnessFactor = mix(roughnessFactor, .55, bad); roughnessFactor = mix(roughnessFactor, .16, gold);",
  glow: /* glsl */ `totalEmissiveRadiance += isInside * diffuseColor.rgb * uState.x * 1.5; totalEmissiveRadiance += gold * vec3(.20, .09, .0); totalEmissiveRadiance += isTooth * (1. - bad) * diffuseColor.rgb * .05;
    totalEmissiveRadiance += bad * vec3(1., .55, .10) * uState.z * .5 * smoothstep(.2, 1., sin(uTime * 8.));`,
};

const FOAM = 26, WIND = 16;
export const Part = { mark: 0, sparkle: 1, pick: 4, wind: 10, foam: 40 } as const;
export type Effects = {
  mesh: Mesh<BufferGeometry, ShaderMaterial>; mark: Vector3; mouth: Vector3; pick: Vector3; /** Three places for a sparkle. */ shine: Vector3[]; body: Matrix4;
  /** x the mark, y how far it is closed, z wind, w foam. */ on: Vector4; /** x to z the three sparkles, w the toothpick. */ more: Vector4; dispose(): void;
};

export function createEffects(): Effects {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], quad = (kind: number) => { const s = part.length; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.5, y - 0.5, 0); uv.push(x, y); part.push(kind); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  for (let i = 0; i < WIND; i++) quad(Part.wind + i); quad(Part.mark); for (let i = 0; i < FOAM; i++) quad(Part.foam + i); for (let i = 0; i < 3; i++) quad(Part.sparkle + i); quad(Part.pick);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx);
  const v = () => new Vector3(), mark = v(), mouth = v(), pick = v(), shine = [v(), v(), v()], body = new Matrix4(), on = new Vector4(), more = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uMark: { value: mark }, uMouth: { value: mouth }, uPick: { value: pick }, uShine: { value: shine }, uBody: { value: body }, uOn: { value: on }, uMore: { value: more } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec3 uMark, uMouth, uPick, uShine[3]; uniform mat4 uBody; uniform vec4 uOn, uMore; uniform float uTime; varying vec2 vUv; varying float vPart, vMore;
      float rnd(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() { vUv = uv; vPart = aPart; vMore = 0.; vec4 v; float live; vec2 q = position.xy;
        if (aPart < .5) { live = uOn.x; v = viewMatrix * vec4(uMark, 1.); v.xy += q * vec2(6.8, 5.6); v.xyz *= 1. + 2.6 / v.z; } // 2.6 m nearer, at the same place and size in the picture: before the lower jaw.
        else if (aPart < 3.5) { int i = int(aPart - .5); live = i == 0 ? uMore.x : i == 1 ? uMore.y : uMore.z; v = viewMatrix * vec4(uShine[i], 1.); v.xy += q * 3.6 * live; v.z += .9; }
        else if (aPart < 4.5) { live = uMore.w; v = viewMatrix * vec4(uPick, 1.); v.xy += q * 1.6 * live; v.z += .3; }
        else if (aPart < 35.) { // Air that runs into the mouth.
          float i = aPart - 9., turn = i * 2.4, go = fract(uTime * (.9 + .5 * rnd(i)) + rnd(i + 7.)); live = uOn.z; vMore = sin(go * 3.1416); vec3 far = 1.25 * vec3(cos(turn) * (3.5 + 3. * rnd(i + 3.)), sin(turn) * (2.2 + 2. * rnd(i + 3.)), 7. + 3. * rnd(i + 5.));
          float k = 1. - go, k2 = max(k - .13, 0.); vec3 a = uMouth + far * k * k, b = uMouth + far * k2 * k2; vec4 va = viewMatrix * vec4(a, 1.), vb = viewMatrix * vec4(b, 1.); vec2 d = vb.xy - va.xy; d = length(d) < 1e-4 ? vec2(1., 0.) : normalize(d); v = mix(va, vb, uv.x); v.xy += vec2(-d.y, d.x) * q.y * .16; }
        else { float i = aPart - 39., own = clamp(uOn.w * 1.5 - .5 * rnd(i * 3.1), 0., 1.); live = own; vMore = rnd(i + 2.); vec3 p = vec3((rnd(i) - .5) * 3.9, (rnd(i + 11.) - .5) * 2.1, 1.42 + .25 * rnd(i + 5.)); p.y -= .10 * sin(uTime * 1.3 + i); v = viewMatrix * uBody * vec4(p, 1.); v.xy += q * 1.4 * (.55 + .75 * rnd(i + 17.)) * own * (1. + .05 * sin(uTime * 7. + i * 2.)); }
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec4 uOn, uMore; varying vec2 vUv; varying float vPart, vMore;
      float block(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p), t = uTime;
        if (vPart < .5) { // Two rows of soft blocks that close, like the print of a bite.
          vec2 q = p * vec2(2.7, 2.2); float gap = mix(1.05, .10, uOn.y), bend = .16 * q.x * q.x * (1. - uOn.y * .7), y = abs(q.y) - gap + bend, col = clamp(floor(q.x / .62) + .5, -2.5, 2.5) * .62, s = block(vec2(q.x - col, y - .34), vec2(.26, .34), .13);
          float in_ = smoothstep(.03, -.03, s), line = exp(-pow(s * 17., 2.)), rim = smoothstep(.30, .14, s) * (1. - in_), hot = .75 + .25 * sin(t * (8. + 14. * uOn.y)); c = (vec3(2.0, .33, .12) * line + vec3(.95, .10, .06) * in_ * .30) * uOn.x * hot; a = max(max(in_ * .55, line * .9), rim * .8) * uOn.x;
        } else if (vPart < 3.5) { vec2 q = abs(p); float s = .012 / (q.x * q.y * 6. + .012) * smoothstep(1., .1, d), core = pow(max(1. - d, 0.), 5.); c = vec3(1.2, 1.15, 1.) * (s * .9 + core * 1.3); a = min(1., s * .4); }
        else if (vPart < 4.5) { float k = atan(p.x, p.y) + .3, r = .55 + .33 * cos(k * 5.), in_ = smoothstep(r + .05, r - .05, d); c = mix(vec3(1., .62, .08), vec3(1.4, 1.2, .5), smoothstep(.6, 0., d)) * in_; a = in_; }
        else if (vPart < 35.) { float s = smoothstep(0., .6, vUv.x) * smoothstep(1., .8, vUv.x) * smoothstep(1., .2, abs(p.y)) * vMore; c = vec3(.55, .75, 1.) * s * uOn.z * .75; a = s * .2 * uOn.z; }
        else { float in_ = smoothstep(1., .93, d), light = .72 + .34 * smoothstep(.9, -.7, d * .6 + p.x * .35 - p.y * .75), rim = smoothstep(.62, .98, d); vec3 base = mix(vec3(.96, .98, 1.), vec3(.60, .80, .98), rim * .75 + .15 * vMore); c = (base * light + vec3(.8) * smoothstep(.20, .12, length(p - vec2(-.32, .38)))) * in_; a = in_ * .97; }
        if (a < .003 && dot(c, vec3(1.)) < .004) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = "teeth effects"; mesh.visible = false;
  return { mesh, mark, mouth, pick, shine, body, on, more, dispose() { g.dispose(); m.dispose(); } };
}
