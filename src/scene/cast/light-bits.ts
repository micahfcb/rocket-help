/** The material of the traffic light, and its light effects in one draw call: the halos of the three lamps, the flash with its beam, stars around the head, and the shadow. */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

const eyes = () => [new Vector3(), new Vector3(), new Vector3()];
/** x red, y yellow, z green, w the flash. And the places of the lamps, seen from the eye. */
export const lightLook = { ...bossLook(), uLamp: { value: new Vector4() }, uLampAt: { value: eyes() }, /** 1: calm. The flash is a soft warm glow without white. */ uSoft: { value: 0 } };
lightLook.uFace.value.set("#fff2e0").multiplyScalar(1.3);
export const LIGHT_GLSL = {
  head: "uniform vec4 uLamp; uniform vec3 uLampAt[3]; uniform float uSoft;", rim: 0.3,
  color: /* glsl */ `float kind = vFlag.w, isEye = step(.05, kind) * step(kind, .15), isCone = step(.16, kind) * step(kind, .24), isRed = step(.25, kind) * step(kind, .34), isGreen = step(.35, kind) * step(kind, .44), isTash = step(.45, kind) * step(kind, .54), isGlove = step(.55, kind) * step(kind, .64), isBall = step(.75, kind), isCar = step(.65, kind) * step(kind, .74), isEnamel = step(kind, .04) * smoothstep(.35, .6, (diffuseColor.b - diffuseColor.r) / max(diffuseColor.b, .001)); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .66, .68), isEnamel);
    float mark = isRed * smoothstep(.10, .45, tex.b) + isGreen * smoothstep(.20, .55, tex.r), lens = isRed + isGreen, on = isRed * uLamp.x + isGreen * uLamp.z;
    // Glass that is off is nearly black, so that a lamp that is on wins, also at noon.
    diffuseColor.rgb *= mix(1., mix(.16, .30, mark), lens * (1. - clamp(on, 0., 1.)));`,
  glow: /* glsl */ `{ vec3 view_ = normalize(vViewPosition); float edge = 1. - clamp(abs(dot(normal, view_)), 0., 1.), own = step(.01, uFace.x); edge *= edge;
      totalEmissiveRadiance += own * vec3(.75, .86, 1.) * edge * edge * .30 * (1. - isEye - lens);
      // Enamel shows the sky on its edges and above, and never sinks into black.
      totalEmissiveRadiance += own * isEnamel * (diffuseColor.rgb * .10 + vec3(.30, .58, .74) * edge * smoothstep(-.6, .6, normal.y + .4 * abs(normal.x)) * .80 + vec3(.012, .035, .045) * smoothstep(.2, 1., normal.y)); totalEmissiveRadiance += own * isCar * diffuseColor.rgb * .22;
      totalEmissiveRadiance += own * diffuseColor.rgb * (isGlove * .20 + isTash * .12 + isCone * .10 + isEye * .16 + isBall * .25);
      totalEmissiveRadiance += own * on * mix(isRed * vec3(2.8, .07, .04) + isGreen * vec3(.03, 1.6, .28), vec3(2.3, 2.1, 1.8), mark * .92);
      totalEmissiveRadiance += own * isRed * uLamp.w * mix(vec3(4.), vec3(1.5, .75, .45), uSoft);
      diffuseColor.rgb *= mix(vec3(1.), vec3(1., .62, .10), isEye * clamp(uLamp.y, 0., 1.)); totalEmissiveRadiance += own * isEye * uLamp.y * tex.rgb * vec3(2.3, 1.15, .06);
      // Each lamp lights its own hood, the board and the gloves.
      vec3 tone[3]; tone[0] = vec3(1.6, .10, .05) * uLamp.x + mix(vec3(2.4), vec3(1.2, .6, .35), uSoft) * uLamp.w; tone[1] = vec3(1.5, .85, .10) * uLamp.y; tone[2] = vec3(.08, 1.3, .30) * uLamp.z;
      for (int i = 0; i < 3; i++) { vec3 to = uLampAt[i] + vViewPosition; float d = length(to), near = (exp(-d * d * .55) + .42 * exp(-d * d * .075)) * max((dot(normal, to / max(d, .01)) + .55) / 1.1, 0.); totalEmissiveRadiance += own * near * tone[i] * (diffuseColor.rgb * .9 + .16) * (1. - lens) * (1. - isEye); } }`,
};

const STARS = 5;
export type LightBits = { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** Three lamps in the world, w how bright. */ lamps: Vector4[]; /** Where the light of the red lamp goes. w 1 flash, 0 only watching. */ to: Vector4; watch: { value: number }; /** The flash that stays in its own head. */ bang: { value: number }; /** The crossing on the ground: x, y, z of its middle, w how much of it is there. */ zebra: Vector4; ground: Vector4; /** The middle of the head, w how dizzy. */ head: Vector4; dispose(): void };
export function createLightBits(): LightBits {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], sheet = (kind: number) => { const s = part.length; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.5, y - 0.5, 0); uv.push(x, y); part.push(kind); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  sheet(0); sheet(1); for (let i = 0; i < 3; i++) sheet(2 + i); for (let i = 0; i < 3; i++) sheet(6 + i); sheet(5); sheet(8.6); sheet(9.2); for (let i = 0; i < STARS; i++) sheet(10 + i);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); const lamps = [new Vector4(), new Vector4(), new Vector4()], to = new Vector4(), watch = { value: 0 }, bang = { value: 0 }, zebra = new Vector4(), ground = new Vector4(), head = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uLamps: { value: lamps }, uTo: { value: to }, uWatch: watch, uBang: bang, uZebra: { value: zebra }, uSoft: lightLook.uSoft, uGround: { value: ground }, uHead: { value: head } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec4 uLamps[3], uTo, uGround, uHead, uZebra; uniform float uWatch, uBang, uTime; varying vec2 vUv; varying float vPart, vLive;
      void main() { vUv = uv; vPart = aPart; vec4 v; float live;
        if (aPart < .5) { live = uGround.w; v = viewMatrix * vec4(uGround.x + position.x * 5.2, uGround.y, uGround.z - position.y * 4., 1.); }
        else if (aPart < 1.5) { // From the red lamp to the rocket. Narrow at the lamp.
          live = max(uWatch, uTo.w); vec4 a = viewMatrix * vec4(uLamps[0].xyz, 1.), b = viewMatrix * vec4(uTo.xyz, 1.); vec2 way = normalize(b.xy - a.xy + vec2(.0001)), side = vec2(-way.y, way.x); float t = position.y + .5; v = mix(a, b, t * 1.25); v.xy += side * position.x * mix(.75, 3.6, t); v.z += .3; }
        else if (aPart > 8.5 && aPart < 9.) { live = min(uLamps[0].w + uLamps[1].w + uLamps[2].w + 1.4 * uTo.w, 1.4); v = viewMatrix * vec4(uGround.x + position.x * 17., uGround.y + .02, uGround.z + 1.2 - position.y * 11., 1.); } // Colored light on the ground.
        else if (aPart > 9. && aPart < 9.5) { live = uZebra.w; v = viewMatrix * vec4(uZebra.x + position.x * 15., uZebra.y + .03, uZebra.z - position.y * 3.6, 1.); }
        else if (aPart < 9.) { // The large halo stands behind the case, so that the lamps stay clear. A small one is in front of the glass.
          bool far_ = aPart < 4.5, near_ = aPart > 5.5; int i = far_ ? int(aPart - 1.5) : near_ ? int(aPart - 5.5) : 0; vec4 p = uLamps[i]; live = far_ || near_ ? p.w : max(uTo.w, uBang); v = viewMatrix * vec4(p.xyz, 1.); v.z += far_ ? -2.2 : near_ ? 1.0 : 1.4; v.xy += position.xy * (far_ ? 15. : near_ ? 4.4 : 8.6 * (.6 + .4 * live)); }
        else { float i = aPart - 10., a = uTime * 3.4 + i * 6.2832 / ${STARS}.; live = uHead.w; v = viewMatrix * vec4(uHead.xyz + vec3(cos(a) * 2.1, .25 * sin(a * 2.), sin(a) * 1.5), 1.); float r = .35 * sin(uTime * 5. + i); v.xy += mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy * 1.05 * live; }
        vLive = live; gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform float uWatch, uSoft; uniform vec4 uTo, uLamps[3], uZebra; varying vec2 vUv; varying float vPart, vLive;
      float star(vec2 p) { float a = atan(p.x, p.y), t = abs(fract(a / 6.2832 * 5. + .5) - .5) * 2.; return length(p) - (.80 - .40 * pow(min(t, 1.), .85)); }
      void main() { vec3 c = vec3(0.); float a = 0., over = 1.; vec2 p = (vUv - .5) * 2.; float d = length(p), an = atan(p.x, p.y);
        if (vPart < .5) { a = smoothstep(1., .1, d) * .55 * vLive; c = vec3(.07, .040, .025); }
        else if (vPart < 1.5) { float side = 1. - abs(p.x), soft = smoothstep(0., .5, side); c = mix(vec3(1.5, .06, .03), mix(vec3(2.2, 2.1, 1.8), vec3(1.5, .80, .50), uSoft), smoothstep(0., .4, uTo.w)); a = soft * max(uWatch * .34 * (.35 + .65 * vUv.y) * smoothstep(1., .72, vUv.y), uTo.w * mix(.62, .34, uSoft) * smoothstep(1., .55, vUv.y)); over = .7; }
        else if (vPart < 4.5 || (vPart > 5.5 && vPart < 8.55)) { // Real light: a bright heart, a soft halo, and a few long rays that fade out. At noon light also has to darken a little behind itself, or nobody would see it.
          float n = vPart > 5.5 ? vPart - 6. : vPart - 2.; vec3 tone = n < .5 ? vec3(1.75, .045, .03) : n < 1.5 ? vec3(2.1, .92, .02) : vec3(.02, 1.05, .20), hot = n < .5 ? vec3(2.2, .55, .35) : n < 1.5 ? vec3(2.5, 2.0, .55) : vec3(.75, 2.1, .85);
          if (vPart < 5.) { float turn = an + uTime * .07, ray = pow(.5 + .5 * cos(turn * 7.), 9.) * (.62 + .38 * sin(turn * 3. + 1.)) + .55 * pow(.5 + .5 * cos(turn * 11. - uTime * .11 + 2.), 14.), fade = smoothstep(1., .12, d);
            float haze_ = exp(-d * d * 3.9) * 1.02 + .16 * fade * fade; haze_ += (texture2D(uNoise, p * .35 + uTime * .01).r - .5) * .10 * fade; a = clamp(haze_ + ray * fade * .60, 0., .96) * smoothstep(1., .86, d) * min(vLive, 1.1); c = mix(tone, hot, smoothstep(.42, .10, d) * .6); over = .80; }
          else { float ring = smoothstep(.40, .62, d) * smoothstep(1., .62, d); a = (ring * .55 + .06 * smoothstep(1., 0., d)) * min(vLive, 1.); c = tone; over = .4; } }
        else if (vPart < 5.5) { float rays = pow(abs(sin(an * 6. + .4)), 14.) + .6 * pow(abs(sin(an * 9.)), 20.); a = clamp(exp(-d * d * 30.) * 1.3 + .22 * exp(-d * d * 7.) + rays * pow(smoothstep(1., .05, d), 2.) * .7 * (1. - uSoft), 0., 1.) * smoothstep(1., .8, d) * vLive * mix(1., .6, uSoft); c = mix(vec3(2.4, 2.3, 2.0), vec3(1.6, .85, .5), uSoft); over = .85; }
        else if (vPart < 9.) { vec3 sum = vec3(1.7, .10, .05) * uLamps[0].w + vec3(1.8, .85, .05) * uLamps[1].w + vec3(.05, 1.15, .28) * uLamps[2].w + mix(vec3(1.6), vec3(1.2, .6, .35), uSoft) * uTo.w * 1.4; c = sum / max(max(sum.r, max(sum.g, sum.b)), .01) * 1.15; a = exp(-d * d * 3.4) * smoothstep(1., .7, d) * .50 * vLive; over = .55; }
        else if (vPart < 9.5) { float n = texture2D(uNoise, vUv * vec2(2.2, .8)).r, bar = abs(fract(vUv.x * 8.) - .5); a = smoothstep(.27, .24, bar) * smoothstep(.5, .47, abs(vUv.y - .5)) * step(vUv.x, vLive * 1.02) * (.80 + .2 * smoothstep(.35, .5, n)); c = vec3(.92, .90, .82) * (.75 + .5 * n); }
        else { float s = star(p * 1.08), w = fwidth(s) + .001; a = smoothstep(w, -w, s) * vLive; c = mix(vec3(1.9, 1.25, .16), vec3(.24, .08, .02), smoothstep(-.16, -.10, s)); }
        if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * over);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "light effects"; return { mesh, lamps, to, watch, bang, zebra, ground, head, dispose() { g.dispose(); m.dispose(); } };
}
