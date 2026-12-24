/** The material of the pot, and its light effects in one draw call: the fire in the basket, the shadow, and the marks where dumplings will land. */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

/** x the fire, y ice, z how hot the belly is, w the soup is the target. */
export const potLook = { ...bossLook(), /** Iron without a fire. */ uGray: { value: 0 }, uState: { value: new Vector4(1, 0, 0, 0) }, /** The place of the fire, seen from the eye, and how far its light goes. */ uFire: { value: new Vector4() } };
potLook.uFace.value.set("#fff0dc").multiplyScalar(1.35);
export const POT_GLSL = {
  head: "uniform vec4 uState, uFire; uniform float uGray;", rim: 0.25,
  color: /* glsl */ `float kind = vFlag.w, isEye = step(.05, kind) * step(kind, .15), isEnamel = step(.16, kind) * step(kind, .24), isIron = step(.25, kind) * step(kind, .33), isSoup = step(.46, kind) * step(kind, .55), isBasket = step(.56, kind) * step(kind, .65), isCoal = step(.66, kind) * step(kind, .75), isDough = step(.76, kind) * step(kind, .85);
    float bare = isIron * smoothstep(.12, .0, diffuseColor.r - diffuseColor.b); diffuseColor.rgb *= 1. - .52 * bare; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.125, .135, .150) + dot(diffuseColor.rgb, vec3(.5)), uGray * bare * .85);
    float ember = (isBasket + isCoal) * smoothstep(.25, .60, diffuseColor.r - diffuseColor.b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .055, .065), ember * (1. - clamp(uState.x, 0., 1.)));
    float ice = uState.y * (1. - isEye) * (1. - isSoup) * (1. - isDough); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(.80, 1., 1.25) + vec3(.05, .09, .14), ice * .34);`,
  // Black iron must never be a hole: it shows the sky from above, the garden from below, and its own fire.
  glow: /* glsl */ `{ vec3 view_ = normalize(vViewPosition); float edge = 1. - clamp(abs(dot(normal, view_)), 0., 1.), own = step(.01, uFace.x), up = smoothstep(-.15, 1., normal.y); edge *= edge;
      totalEmissiveRadiance += own * isIron * (vec3(.022, .042, .075) * up * up + vec3(.016, .024, .010) * smoothstep(.1, -.8, normal.y) + vec3(.42, .62, .85) * edge * smoothstep(-.7, .5, normal.y + normal.x * .3) * .60);
      totalEmissiveRadiance += own * (1. - isIron) * vec3(.85, .92, 1.) * edge * edge * .28 * (1. - isEye);
      vec3 to = uFire.xyz + vViewPosition; float d = length(to), near = exp(-d * d / (uFire.w * uFire.w)) * max(dot(normal, to / max(d, .01)) + .35, 0.); totalEmissiveRadiance += own * uState.x * near * vec3(1., .38, .08) * (diffuseColor.rgb * 1.1 + .05);
      totalEmissiveRadiance += own * isIron * uState.z * smoothstep(1.25, -.1, vRest.y) * vec3(1.15, .12, .012) * (.55 + .45 * shFbm(vec3(vRest.xz * 1.6, uTime * .9)));
      float frost = smoothstep(.50, .66, shFbm(vRest * 2.6) + .24 * normal.y) * ice * (isIron > .5 || isEnamel > .5 ? 1. : .5); totalEmissiveRadiance += own * frost * vec3(.36, .50, .64) * .62;
      totalEmissiveRadiance += own * (ember * uState.x * diffuseColor.rgb * 2.6 + isEye * diffuseColor.rgb * .14 + isEnamel * diffuseColor.rgb * .06 + isDough * diffuseColor.rgb * .16 + isSoup * diffuseColor.rgb * (.22 + .42 * uState.w)); }`,
};

const FLAMES = 9, /** Flames that lick up both sides of the belly. */ LICKS = 8;
export type PotBits = { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** The fire: place and size. */ fire: Vector4; /** The middle of the belly and its radius. */ belly: Vector4; /** Three marks on the ground: place, and w how much is there. */ marks: Vector4[]; /** The shadows of the dumplings: 0 far, 1 landed. */ falls: Vector3; near: { value: number }; ground: Vector4; hat: Vector4; dispose(): void };
export function createPotBits(): PotBits {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], sheet = (kind: number, n: number) => { const s = part.length; for (let i = 0; i <= n; i++) for (const x of [0, 1]) { at.push(x - 0.5, i / n, 0); uv.push(x, i / n); part.push(kind); } for (let i = 0; i < n; i++) { const a = s + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }, belly = new Vector4();
  sheet(0, 1); sheet(1, 1); for (let i = 0; i < 3; i++) sheet(2 + i, 1); for (let i = 0; i < FLAMES; i++) sheet(10 + i, 5); for (let i = 0; i < LICKS; i++) sheet(30 + i, 7);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); const fire = new Vector4(), marks = [new Vector4(), new Vector4(), new Vector4()], falls = new Vector3(), near = { value: 0 }, ground = new Vector4(), hat = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uFlame: { value: fire }, uBelly: { value: belly }, uMarks: { value: marks }, uFalls: { value: falls }, uNear: near, uGround: { value: ground }, uHat: { value: hat } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec4 uFlame, uBelly, uMarks[3], uGround, uHat; uniform vec3 uFalls; uniform float uTime; varying vec2 vUv; varying float vPart, vLive, vFall;
      void main() { vUv = uv; vPart = aPart; vFall = 0.; vec4 v; float live;
        if (aPart < 1.5) { vec4 p = aPart < .5 ? uGround : uHat; live = p.w; float s = aPart < .5 ? 6.4 : 5.6; v = viewMatrix * vec4(p.x + position.x * s, p.y, p.z + (.5 - position.y) * s * .8, 1.); }
        else if (aPart < 5.) { int i = int(aPart - 1.5); vec4 p = uMarks[i]; vFall = uFalls[i]; live = p.w; float s = 4.6; v = viewMatrix * vec4(p.x + position.x * s, p.y, p.z + (.5 - position.y) * s, 1.); }
        else if (aPart > 29.) { float i = aPart - 30., s = mod(i, 2.) < .5 ? -1. : 1., k = floor(i / 2.), beat = .5 + .5 * sin(uTime * (7. + k * 1.7) + i * 2.1), t = position.y, on = clamp((uFlame.w - .35) * .8, 0., 1.5), th = .30 + .30 * k + .06 * sin(uTime * 3. + i); vec2 way = vec2(s * sin(th), -cos(th)), up = normalize(vec2(s * cos(th), sin(th)) + vec2(s * .10, .75)), side = vec2(up.y, -up.x);
          live = min(1., on * 1.6); v = viewMatrix * vec4(uBelly.xyz + vec3(0., 0., .15 - .25 * k), 1.); v.xy += way * uBelly.w * .93 + up * t * (1.25 + .28 * k + .75 * beat) * on + side * (position.x * (1.45 - .12 * k) * min(on + .3, 1.2) + (.22 * sin(uTime * 7. - t * 5. + i * 1.9) - s * .45 * t) * t); }
        else { float i = aPart - 10., a = i * 2.4, r = .40 * sqrt((i + .5) / ${FLAMES}.), k = .75 + .45 * fract(i * .618), beat = .85 + .15 * sin(uTime * (7. + i) + i * 2.); live = min(1., uFlame.w * 1.6); vec3 p = uFlame.xyz + vec3(sin(a) * r, -.10, cos(a) * r) * (.6 + .4 * uFlame.w) * 1.75; v = viewMatrix * vec4(p, 1.); float t = position.y, h = 2.5 * k * beat * uFlame.w; v.x += position.x * 1.5 * (.55 + .45 * uFlame.w) + (sin(a) * .30 * t * t + .20 * sin(uTime * 6. + i * 1.7 - t * 4.) * t) * uFlame.w; v.y += t * h; }
        vLive = live; gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform float uNear; varying vec2 vUv; varying float vPart, vLive, vFall;
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p);
        if (vPart < 1.5) { a = smoothstep(1., .1, d) * .55 * vLive; c = vec3(.06, .045, .035); }
        else if (vPart < 5.) { // A ring with a pot flower of steam lines. It fills from the middle: when it is full, the dumpling lands. Nothing is drawn outside of the ring, because there it is safe. Then the dark shadow of the dumpling grows.
          float an = atan(p.x, p.y), w = fwidth(d) * 1.5 + .001, k = clamp(uNear * .5, 0., 1.), base = smoothstep(.055 + w, .055, abs(d - .52)), dash = smoothstep(-.1, .1, sin(an * 12. + uTime * 2.)), grow = mix(.06, .52, k), close = smoothstep(.030 + w, .030, abs(d - grow)), fill = smoothstep(.52, .48, d), shadow = smoothstep(.10 + .36 * vFall, .02, d) * vFall;
          float white = max(base * dash, close); vec3 hot = mix(vec3(1.6, .75, .10), vec3(1.9, .22, .04), k); a = max(max(base, close) * .95, fill * mix(.34, .88, step(d, grow)) * (.9 + .1 * sin(uTime * (5. + 9. * k)))) * vLive; c = mix(hot, vec3(1.7, 1.6, 1.3), white * .85); c = mix(c, vec3(.10, .03, .02), shadow * .85); a = max(a, shadow * .8 * vLive);
          float rim = smoothstep(.10 + w, .08, abs(d - .52)) * (1. - max(base, close)); c = mix(c, vec3(.16, .05, .03), rim); a = max(a, rim * .55 * vLive); }
        else { float i = vPart - 10., t = vUv.y; vec2 q = vec2(p.x, t); float n = shFbm(vec3(q.x * 1.3 + i * 3.1, q.y * 1.9 - uTime * 2.3, i + uTime * .4)), wide = (1. - t) * (.35 + .65 * smoothstep(0., .22, t)) * .95, body = 1. - abs(p.x + (n - .5) * .9 * t) / max(wide, .02) + (n - .5) * .9; a = smoothstep(.02, .22, body) * smoothstep(1., .82, t) * vLive; float core = body * (1.05 - t * .85);
          c = mix(vec3(.62, .035, .008), vec3(1.25, .22, .012), smoothstep(.08, .42, core)); c = mix(c, vec3(1.7, .58, .03), smoothstep(.45, .80, core)); c = mix(c, vec3(2.0, 1.25, .22), smoothstep(.80, 1.20, core)); a *= .95; }
        if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "pot effects"; return { mesh, fire, marks, falls, near, ground, hat, belly, dispose() { g.dispose(); m.dispose(); } };
}
