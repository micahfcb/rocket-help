/**
 * The material of the alarm clock, and its light effects in one mesh and one draw call: the shadow of the foot with the three rings,
 * the wave of the stomp, the cracks in the glass, strings of wax, the light of the ruby, stars and the letters of sleep.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

/** What the pose tells the material. */
export const clockLook = { ...bossLook(), /** x light behind the door, y the ruby calls for a hit, z blushing, w anger. */ uState: { value: new Vector4() }, /** x water in the bells, y hot sole, z the heart beats, w the big toe swells. */ uMore2: { value: new Vector4() } };
export const CLOCK_GLSL = {
  head: "uniform vec4 uState, uMore2;\n#ifdef USE_ENVMAP\n#define RIM_OWN 1.\n#else\n#define RIM_OWN .55\n#endif\n", rim: 0.12,
  color: /* glsl */ `float kind = vFlag.w, isFace = step(.2, kind) * step(kind, .3), isWax = step(.35, kind) * step(kind, .45), isSkin = step(.46, kind) * step(kind, .6), isCloth = step(.7, kind) * step(kind, .8), isWork = step(.81, kind) * step(kind, .9), isRuby = step(.95, kind);
    float isBell = step(.05, kind) * step(kind, .15);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, .72, .66), isFace * uState.z * .45); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, .34, .26), isFace * uState.w * (.75 + .25 * smoothstep(-.8, 1.2, vRest.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, .42, .30), isSkin * clamp(uMore2.y * smoothstep(1.4, .1, vRest.y) + uMore2.w * smoothstep(.2, .9, vRest.z) * step(length(vRest.xy), .7), 0., 1.) * .8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .20, .30) + diffuseColor.rgb * .5, isBell * uMore2.x * .7); diffuseColor.rgb *= 1. - isCloth * .35;`,
  rough: /* glsl */ `roughnessFactor = mix(roughnessFactor, .08, isBell * uMore2.x);`,
  // The honey light is warm and comes from the left. A cool edge on the other side keeps every part of him apart from the wall, on all devices.
  glow: /* glsl */ `metalnessFactor *= 1. - .8 * smoothstep(.0, .10, tex.g - tex.r) * step(.6, vFlag.x);
    { vec3 view_ = normalize(vViewPosition); float edge = 1. - clamp(abs(dot(normal, view_)), 0., 1.), own = step(.01, uFace.x) * RIM_OWN * (1. - clamp(isCloth + isWork + isRuby + isFace + isWax, 0., 1.)), thin = edge * edge * edge; edge *= edge; totalEmissiveRadiance += vec3(.14, .62, 1.0) * thin * (.12 + 1.25 * smoothstep(-.30, .70, normal.x * .85 + normal.y * .45)) * own * mix(1., .55, isSkin); totalEmissiveRadiance += isWax * diffuseColor.rgb * (.10 + 1.5 * edge); }
    totalEmissiveRadiance += diffuseColor.rgb * (isFace * .07 + isSkin * vec3(.13, .07, .05) + step(.61, kind) * step(kind, .69) * .45);
    totalEmissiveRadiance += isCloth * uState.x * vec3(.030, .008, .110); totalEmissiveRadiance += isWork * uState.x * diffuseColor.rgb * vec3(1.25, .66, .20) * (.68 + .25 * uState.y * uMore2.z); totalEmissiveRadiance += isRuby * (.10 + uState.x * (.30 + .75 * uState.y * uMore2.z)) * vec3(1.7, .03, .07);`,
};

const STRINGS = 7;
export const Part = { shadow: 0, wave: 1, glass: 2, halo: 3, stars: 4, sleep: 8, glint: 12, strings: 20 } as const;
export type Effects = {
  mesh: Mesh<BufferGeometry, ShaderMaterial>; /** Middle of the shadow. w: the turn of the foot. */ spot: Vector4; /** x strength, y rings that are left, z how far time is, w the wave from 0 to 1. */ mark: Vector4;
  /** x cracks 0 to 3, y halo, z stars, w sleep. */ on: Vector4; /** x strings, y glint, z size, w what floats up: 0 letters of sleep, 1 notes, 2 bubbles. */ more: Vector4; drum: Matrix4; heart: Vector3; /** Where the heart is in its beat, and how loud. */ beat: Vector2; dispose(): void;
};

export function createEffects(): Effects {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], quad = (kind: number) => { const s = part.length; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.5, y - 0.5, 0); uv.push(x, y); part.push(kind); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  quad(Part.shadow); quad(Part.wave); quad(Part.glass); quad(Part.halo); for (let i = 0; i < STRINGS; i++) quad(Part.strings + i); for (let i = 0; i < 3; i++) quad(Part.stars + i); for (let i = 0; i < 3; i++) quad(Part.sleep + i); quad(Part.glint);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx);
  const spot = new Vector4(), mark = new Vector4(), on = new Vector4(), more = new Vector4(0, 0, 1, 0), drum = new Matrix4(), heart = new Vector3(), beat = new Vector2();
  const m = new ShaderMaterial({
    uniforms: { ...look, uSpotAt: { value: spot }, uMark: { value: mark }, uOn: { value: on }, uMore: { value: more }, uDrum: { value: drum }, uHeart: { value: heart }, uBeat: { value: beat } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec4 uSpotAt, uMark, uOn, uMore; uniform mat4 uDrum; uniform vec3 uHeart; uniform float uTime; varying vec2 vUv; varying float vPart, vMore;
      void main() { vUv = uv; vPart = aPart; vMore = 0.; float live = 0., size = uMore.z; vec2 q = position.xy; vec4 v = vec4(0.);
        if (aPart < .5) { live = uMark.x; float c = cos(uSpotAt.w), s = sin(uSpotAt.w); vec2 p = q * 11. * size; v = viewMatrix * vec4(uSpotAt.x + c * p.x - s * p.y, uSpotAt.y, uSpotAt.z - s * p.x - c * p.y, 1.); }
        else if (aPart < 1.5) { live = step(.001, uMark.w) * step(uMark.w, .999); vec2 p = q * 17. * size; v = viewMatrix * vec4(uSpotAt.x + p.x, uSpotAt.y + .02, uSpotAt.z - p.y, 1.); }
        else if (aPart < 2.5) { live = uOn.x; v = viewMatrix * uDrum * vec4(q * 2.9, .93, 1.); }
        else if (aPart < 3.5) { live = uOn.y; v = viewMatrix * vec4(uHeart, 1.); v.xy += q * 3.1 * size; v.z += .35; }
        else if (aPart < 7.5) { float i = aPart - 4., a = uTime * 3.4 + i * 2.094; live = uOn.z; v = viewMatrix * uDrum * vec4(cos(a) * 1.75, 2.15 + .12 * sin(a * 2.), sin(a) * 1.3, 1.); v.xy += q * .95 * size; }
        else if (aPart < 11.5) { float i = aPart - 8., other = step(.5, uMore.w), go = fract(uTime * mix(.33, .75, other) + i / 3.), side = mix(1., mod(i, 2.) * 2. - 1., other); live = uOn.w; vMore = sin(go * 3.1416); v = viewMatrix * uDrum * vec4(side * (1.2 + mix(1.5, .8, other) * go) + .25 * sin(go * 7. + i), 1.5 + mix(2.6, 2.0, other) * go, .8, 1.); v.xy += q * (.75 + 1.1 * go) * size; }
        else if (aPart < 12.5) { live = uMore.y; v = viewMatrix * uDrum * vec4(.86, .72, 1.25, 1.); v.xy += q * 2.6 * live * size; }
        else { float i = aPart - 20., a = i / ${STRINGS}. * 6.283 + .4; live = uMore.x; vMore = live; vec3 foot = vec3(cos(a) * 1.0, .45 + .25 * live, .8 + sin(a) * 1.7), low = vec3(cos(a) * 1.7, .06, .9 + sin(a) * 2.4); float c = cos(uSpotAt.w), s = sin(uSpotAt.w); vec3 p = mix(low, foot, uv.y) * size; vec4 w = vec4(uSpotAt.x + c * p.x + s * p.z, uSpotAt.y + p.y, uSpotAt.z - s * p.x + c * p.z, 1.); v = viewMatrix * w; v.x += q.x * size * (.10 + .30 * pow(abs(uv.y - .5) * 2., 2.)); }
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec4 uMark, uOn, uMore; uniform vec2 uBeat; varying vec2 vUv; varying float vPart, vMore;
      float oval(vec2 p, vec2 at, vec2 r) { vec2 q = (p - at) / r; return (length(q) - 1.) * min(r.x, r.y); }
      float melt(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
      float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      /** A foot from below. Toes to -y. */
      float sole(vec2 p) { float d = melt(oval(p, vec2(0., .62), vec2(.86, .90)), oval(p, vec2(.18, -.55), vec2(.70, 1.1)), .4); d = melt(d, oval(p, vec2(.0, -1.75), vec2(1.12, .72)), .5); d = min(d, oval(p, vec2(-.84, -2.92), vec2(.44, .52))); d = min(d, oval(p, vec2(.06, -2.98), vec2(.27, .36))); d = min(d, oval(p, vec2(.66, -2.74), vec2(.26, .34))); d = min(d, oval(p, vec2(1.16, -2.36), vec2(.25, .31))); return min(d, oval(p, vec2(1.50, -1.86), vec2(.24, .27))); }
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p), t = uTime;
        if (vPart < .5) { vec2 q = p * 5.5; q.y = q.y; float s = sole(q), in_ = smoothstep(.22, -.22, s), k = uMark.x, hot = .7 + .3 * sin(t * (6. + 16. * uMark.z)); a = in_ * .86 * k; c = vec3(.035, .008, .03) * a;
          float r = length((q - vec2(0., -.9)) * vec2(1.12, .92)), rings = 0.; for (int i = 0; i < 3; i++) { float own = clamp(uMark.y - float(i), 0., 1.), R = 3.15 + .62 * float(i); rings += own * smoothstep(.17, .11, abs(r - R)); } float edge = exp(-pow(s * 6., 2.)) * step(uMark.y, 2.99);
          float dark = 0.; for (int i = 0; i < 3; i++) dark += clamp(uMark.y - float(i), 0., 1.) * smoothstep(.34, .17, abs(r - 3.15 - .62 * float(i))); dark = min(dark, 1.) * k * .6; c = mix(c, vec3(.03, .0, .02) * dark, 1. - a); a = max(a, dark); float g = clamp(rings + edge * (1. - in_ * .3), 0., 1.) * k; c = mix(c, vec3(2.3, .10, .16) * hot, g * .96); a = max(a, g * .92);
        } else if (vPart < 1.5) { float r = .15 + .80 * sqrt(uMark.w), w = exp(-pow((d - r) * 13., 2.)) * (1. - uMark.w); c = vec3(1.3, .85, .30) * w; a = w * .8; }
        else if (vPart < 2.5) { // Cracks run out of one point. Each stage has more of them.
          vec2 o = vec2(.42, -.38); float w = 0.; if (d < .98) for (int i = 0; i < 9; i++) { float f = float(i), own = step(f, uOn.x * 3. - .5); if (own < .5) continue; float an = f * 2.4 + .5, L = .38 + .42 * fract(f * .618 + .3); vec2 u = vec2(cos(an), sin(an)), n = vec2(-u.y, u.x), m1 = o + u * L * .45 + n * .07 * sin(f * 5.), e = o + u * L; float s = min(seg(p, o, m1), seg(p, m1, e)), far = length(p - o) / L; w = max(w, smoothstep(.009 + .036 * max(1. - far, 0.), .004, s) * step(far, 1.02)); w = max(w, .8 * smoothstep(.012, .004, abs(length((p - o) * vec2(1., 1.1)) - L * .42)) * step(.9, dot(normalize(p - o), u))); }
          float chip = smoothstep(.075, .05, length((p - o) * vec2(1., 1.3))) * step(.5, uOn.x); c = mix(vec3(1.15, 1.2, 1.25), vec3(.12, .10, .20), chip) * max(w, chip); a = max(w, chip) * .95; float line = p.x * .8 + p.y; float shine = smoothstep(.10, .0, abs(line - .95) - .09) * smoothstep(.98, .7, d) * .10; c += vec3(1., .95, .85) * shine; }
        else if (vPart < 3.5) { float r = .20 + .48 * uBeat.x, w = .75 * exp(-pow((d - r) * 32., 2.)) * (1. - uBeat.x) * uOn.y * uBeat.y * smoothstep(.68, .60, d); c = vec3(1.7, .10, .30) * w; a = w * .5; }
        else if (vPart < 7.5) { float k = atan(p.x, p.y) + sin(t * 3. + vPart) * .4, r = .55 + .33 * cos(k * 5.), in_ = smoothstep(r + .06, r - .06, d); c = mix(vec3(1., .66, .10), vec3(1.5, 1.3, .6), smoothstep(.6, 0., d)) * in_ * uOn.z; a = in_ * uOn.z; }
        else if (vPart < 11.5 && uMore.w > 1.5) { float edge = smoothstep(.62, .72, d) * smoothstep(.86, .76, d), in_ = smoothstep(.84, .74, d), spark = smoothstep(.20, .08, length(p - vec2(-.28, .32))); float k = vMore * uOn.w; c = (vec3(.10, .45, .62) * in_ * .35 + vec3(.7, 1.1, 1.2) * edge + vec3(1.2) * spark) * k; a = clamp(in_ * .35 + edge * .7 + spark, 0., 1.) * k; }
        else if (vPart < 11.5 && uMore.w > .5) { float w = min(oval(p, vec2(-.32, -.48), vec2(.30, .22)), min(seg(p, vec2(-.06, -.44), vec2(-.06, .60)) - .07, seg(p, vec2(-.06, .60), vec2(.46, .30)) - .10)), in_ = smoothstep(.02, -.03, w), rim = smoothstep(.18, .04, w); float k = vMore * uOn.w; c = mix(vec3(.10, .05, .30), vec3(1.25, 1.1, .75), in_) * rim * k; a = rim * k; }
        else if (vPart < 11.5) { vec2 q = p; float w = min(min(seg(q, vec2(-.5, .55), vec2(.5, .55)), seg(q, vec2(.5, .55), vec2(-.5, -.55))), seg(q, vec2(-.5, -.55), vec2(.5, -.55))), in_ = smoothstep(.20, .13, w), rim = smoothstep(.36, .20, w); float k = vMore * uOn.w; c = mix(vec3(.16, .20, .50), vec3(1.2, 1.15, 1.), in_) * rim * k; a = rim * k; }
        else if (vPart < 12.5) { vec2 q = abs(p); float s = .012 / (q.x * q.y * 6. + .012) * smoothstep(1., .1, d), core = pow(max(1. - d, 0.), 5.); c = vec3(1.2, 1.15, 1.) * (s * .9 + core * 1.3); a = min(1., s * .4); }
        else { float w = smoothstep(1., .6, abs(p.x)); c = mix(vec3(.95, .50, .06), vec3(1.4, 1.0, .35), smoothstep(.5, 0., abs(p.x + .2))) * w * vMore; a = w * vMore * .9; }
        if (a < .003 && dot(c, vec3(1.)) < .004) discard;
        // The tone curve sees the full colour, and the cover comes after it. Without this, thin things burn out on devices that draw straight to the screen.
        float cover = max(a, min(1., max(c.r, max(c.g, c.b)) * .6)); gl_FragColor = vec4(c / max(cover, .001), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * cover, a);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "clock effects";
  return { mesh, spot, mark, on, more, drum, heart, beat, dispose() { g.dispose(); m.dispose(); } };
}
