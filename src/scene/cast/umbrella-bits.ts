/** The material of the umbrella, and its effects in one mesh and one draw call: the mark of the lick, the slap, and the foam around the hook. */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

/** What the pose tells the material. x hole, y blushing, z anger, w the light through its cloth. */
export const umbrellaLook = { ...bossLook(), uState: { value: new Vector4(0, 0, 0, 1) } };
umbrellaLook.uFace.value.set("#ffd6a8").multiplyScalar(1.35);
export const UMBRELLA_GLSL = {
  head: `uniform vec4 uState;
    float tearAt(vec3 r) { vec2 q = r.xz - vec2(-1.02, 1.55); q = vec2(q.x * .84 + q.y * .54, -q.x * .54 + q.y * .84); float a = atan(q.y, q.x); return length(q * vec2(1., .72)) / (.50 + .07 * sin(a * 5. + 1.) + .05 * sin(a * 11.)); }
  `, rim: 0.2,
  color: /* glsl */ `float kind = vFlag.w, isCloth = step(.2, kind) * step(kind, .3), isIn = step(.45, kind) * step(kind, .55), isLips = step(.35, kind) * step(kind, .44), isTongue = step(.6, kind) * step(kind, .7), isEye = step(.05, kind) * step(kind, .15);
    // Strong colours: they must stand out in pale fog.
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * diffuseColor.rgb * vec3(1.18, 1.04, .92) + diffuseColor.rgb * .04, isCloth * .62);
    if (uState.x > .01 && isCloth + isIn > .5) { float tear = tearAt(vRest) / uState.x; if (tear < 1.) discard; diffuseColor.rgb = mix(vec3(.95, .86, .70), diffuseColor.rgb, smoothstep(1.0, 1.16, tear)); }
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, .55, .5), clamp(isIn * uState.y * .35 + isLips * uState.z * .3, 0., 1.));`,
  // The beam of the lighthouse shines through the old cloth: its inside is the warmest place in the fog.
  glow: /* glsl */ `{ vec3 view_ = normalize(vViewPosition); float edge = 1. - clamp(abs(dot(normal, view_)), 0., 1.), own = step(.01, uFace.x); edge *= edge;
      totalEmissiveRadiance += own * vec3(.30, .55, .90) * edge * edge * (1. - isTongue - isLips) * .55 * smoothstep(-.5, .8, normal.x * .6 + normal.y * .8);
      totalEmissiveRadiance += own * diffuseColor.rgb * (isIn * vec3(.46, .30, .20) * uState.w + isCloth * vec3(.10, .07, .05) + isTongue * vec3(.22, .12, .13) + isLips * .12 + isEye * .16); }`,
};

export type UmbrellaBits = { mesh: Mesh<BufferGeometry, ShaderMaterial>; /** The place, and how large. */ spot: Vector4; /** x mark, y how near the lick is, z the slap from 0 to 1, w foam. */ on: Vector4; /** The hook on the water. w: size. */ foot: Vector4; dispose(): void };
export function createUmbrellaBits(): UmbrellaBits {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = []; for (let k = 0; k < 3; k++) { const s = k * 4; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.5, y - 0.5, 0); uv.push(x, y); part.push(k); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx);
  const spot = new Vector4(), on = new Vector4(), foot = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uSpotAt: { value: spot }, uOn: { value: on }, uFoot: { value: foot } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec4 uSpotAt, uOn, uFoot; varying vec2 vUv; varying float vPart;
      void main() { vUv = uv; vPart = aPart; float live = aPart < .5 ? uOn.x : aPart < 1.5 ? step(.001, uOn.z) * step(uOn.z, .999) : uOn.w; vec4 v;
        if (aPart < 1.5) { v = viewMatrix * vec4(uSpotAt.xyz, 1.); v.xy += position.xy * (aPart < .5 ? 5.2 : 7.) * uSpotAt.w; v.z += aPart < .5 ? .1 : .5; } else v = viewMatrix * vec4(uFoot.x + position.x * 7. * uFoot.w, uFoot.y + .03, uFoot.z - position.y * 7. * uFoot.w, 1.);
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec4 uOn; varying vec2 vUv; varying float vPart;
      /** A tongue: a bar with a round end. */
      float lap(vec2 p) { vec2 q = vec2(p.x, p.y - clamp(p.y, -.12, .34)); return length(q) - .30 - .05 * smoothstep(.2, -.2, p.y); }
      void main() { vec3 c = vec3(0.); float a = 0.; vec2 p = (vUv - .5) * 2.; float d = length(p), t = uTime;
        if (vPart < .5) { float n = uOn.y, beat = .5 + .5 * sin(t * (7. + 15. * n)), an = atan(p.x, p.y) / 6.2832 + .5, R = .78, ringed = smoothstep(.055, .03, abs(d - R)) * step(an, n + .001), base = smoothstep(.055, .03, abs(d - R)) * .28, s = lap((p + vec2(0., .76)) * 3.1), in_ = smoothstep(.02, -.02, s), edge = smoothstep(.12, .06, abs(s)), line = smoothstep(.016, .007, abs(p.x)) * step(p.y, -.70) * in_, dark = smoothstep(.17, .0, abs(d - R)) * .34; // open in the middle: the player must see the rocket and the face behind it
          c = vec3(.10, .01, .05) * dark; a = dark; float ink = clamp(ringed + base + edge, 0., 1.); vec3 pink = mix(vec3(1.5, .20, .42), vec3(2.2, .55, .70), beat); c = mix(c, pink * .62, in_); a = max(a, in_); c = mix(c, pink, ink); a = max(a, ink); c *= 1. - .5 * line; c *= uOn.x; a *= uOn.x; }
        else if (vPart < 1.5) { float k = uOn.z, an = atan(p.x, p.y), r = .25 + .68 * sqrt(k), rays = smoothstep(.25, .75, sin(an * 9. + .6) * .5 + .5), w = smoothstep(.16, .0, abs(d - r)) * rays * (1. - k); c = vec3(1.5, .95, 1.0) * w; a = w * .9; }
        else { float an = atan(p.x, p.y), wob = .16 * (shFbm(vec3(p * 5., t * .5)) - .5) + .012 * sin(an * 3. + t), go = fract(t * .35), r1 = .22 + wob, w = smoothstep(.06, .01, abs(d - r1)) * (.45 + .9 * shFbm(vec3(p * 9., t))) + .5 * smoothstep(.05, .0, abs(d - (.25 + .6 * go) - wob * .6)) * (1. - go); float shade_ = smoothstep(.30, .05, d) * .45; c = vec3(.62, .78, .90) * w; a = max(w, shade_); c *= uOn.w; a *= uOn.w; }
        if (a < .003) discard; float cover = max(a, .001); gl_FragColor = vec4(c / cover, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * cover, a);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "umbrella effects";
  return { mesh, spot, on, foot, dispose() { g.dispose(); m.dispose(); } };
}
