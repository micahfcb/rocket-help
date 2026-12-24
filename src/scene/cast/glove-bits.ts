/** The wool of the glove, the fluff on its edge, and its effects in one draw call: the shadow, the mark on the snow, the burst of the high five, and stars. */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SkinnedMesh, Vector2, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { bossLook } from "./boss-kit.ts";

/** uBend: how much the four fingers are folded. x of uSoul: the shine of the eye. y the thumb. */
export const gloveLook = { ...bossLook(), uBend: { value: new Vector4() }, uSoul: { value: new Vector4() } };
gloveLook.uFace.value.set("#fff0f2").multiplyScalar(1.45);
const FINGERS = "float nr = vRest.x < -.86 ? 0. : vRest.x < 0. ? 1. : vRest.x < .85 ? 2. : 3.;";
export const GLOVE_GLSL = {
  head: "uniform vec4 uBend, uSoul;", rim: 0.46,
  color: /* glsl */ `float kind = vFlag.w, isEye = step(.05, kind) * step(kind, .15), isCuff = step(.16, kind) * step(kind, .24), isBrow = step(.25, kind) * step(kind, .34), isButton = step(.35, kind) * step(kind, .44), isFinger = step(.45, kind) * step(kind, .54), isThumb = step(.55, kind) * step(kind, .64), isWool = 1. - isEye - isButton;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(.86, .87, .96), .28) * .90, isCuff);
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.10, .80, .30), isEye * uSoul.x * .85); // The real sign: the white of the eye turns to gold. This works without any glow in the picture.
    float bright = clamp(diffuseColor.g * 3.2, 0., 1.); ${FINGERS}
    { // Where a finger is bent, the stitches on its back open: thin light threads, and dark holes between them.
      float along = vFlag.z * 2.95, bend = isFinger > .5 ? (nr < .5 ? uBend.x : nr < 1.5 ? uBend.y : nr < 2.5 ? uBend.z : uBend.w) : uSoul.y * isThumb, joint = exp(-pow((along - 1.02) / .34, 2.)) + exp(-pow((along - 1.95) / .34, 2.)) + exp(-pow((along - .05) / .34, 2.)); float pull = clamp(joint * bend, 0., 1.) * smoothstep(.10, -.30, vRest.z) * (isFinger + isThumb);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.004, .020, .016), diffuseColor.rgb * 1.7 + vec3(.02, .06, .04), smoothstep(.22, .62, bright)), pull * .85);
      // The tip of the little finger is darned with mustard wool.
      float tip = isFinger * step(2.5, nr) * smoothstep(.655, .675, along / 2.95 + .012 * sin(vRest.x * 23.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.22, .075, .006), vec3(.95, .50, .055), smoothstep(.08, .75, bright)), tip); }`,
  glow: /* glsl */ `{ vec3 view_ = normalize(vViewPosition); float face_ = clamp(abs(dot(normal, view_)), 0., 1.), edge = 1. - face_, own = step(.01, uFace.x);
      // Wool is soft: its fine hairs catch the thousand lights of the tree around the edge.
      float up = .5 + .5 * normal.y; vec3 party = mix(vec3(1., .34, .62), vec3(1., .82, .60), up); totalEmissiveRadiance += own * isWool * (diffuseColor.rgb * (.35 + party * .9) + party * .030) * pow(edge, 2.2) * (.8 - isCuff * .55);
      totalEmissiveRadiance += own * diffuseColor.rgb * (isCuff * .12 + isBrow * .16 + isEye * .20 + isButton * .10 + (isWool - isCuff - isBrow) * .10);
      totalEmissiveRadiance += own * isEye * uSoul.x * tex.rgb * vec3(1.15, .70, .22) * .30; }`,
};

/** Short hairs around the outline. One more draw, only on mid and high. */
export function createFuzz(geometry: BufferGeometry, skin: SkinnedMesh): { mesh: SkinnedMesh; dispose(): void } {
  const m = new ShaderMaterial({
    uniforms: { ...look, uFace: gloveLook.uFace } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec4 aFlag; varying vec4 vFlag; varying vec3 vN, vV, vRest, vW; varying vec2 vUv;
      void main() { vUv = uv; vFlag = aFlag; vRest = position; vec3 objectNormal = normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec3 transformed = position + normal * (aFlag.w > .16 && aFlag.w < .24 ? .17 : .13);
        #include <skinning_vertex>
        vec4 v = modelViewMatrix * vec4(transformed, 1.); vN = normalize(normalMatrix * objectNormal); vV = -v.xyz; vW = (modelMatrix * vec4(transformed, 1.)).xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec3 uFace; varying vec4 vFlag; varying vec3 vN, vV, vRest, vW; varying vec2 vUv;
      void main() { float kind = vFlag.w; if ((kind > .05 && kind < .15) || (kind > .24 && kind < .44) || kind > .65 || uFace.x < .01) discard;
        float edge = 1. - abs(dot(normalize(vN), normalize(vV))); if (edge < .30) discard; float hair = texture2D(uNoise, vUv * vec2(23., 17.)).a * .6 + texture2D(uNoise, vUv * 41. + .3).a * .4, thin = mix(.40, .72, smoothstep(.45, .97, edge)), a = smoothstep(.30, .62, edge) * smoothstep(thin, thin + .10, hair) * smoothstep(1., .80, edge) * (kind > .16 && kind < .24 ? .45 : .8); if (a < .02) discard; // The hairs get fewer to the outside, so there is no hard line.
        float cuff = step(.16, kind) * step(kind, .24), brow = step(.25, kind) * step(kind, .34), up = .5 + .5 * normalize(vN).y; vec3 c = mix(mix(vec3(.07, .34, .22), vec3(.86, .84, .92), cuff), vec3(.95, .55, .10), brow); c *= mix(vec3(1.0, .82, 1.0), vec3(1.4, 1.3, 1.25), up); c = shadeFinish(c, vW);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`,
  });
  const mesh = new SkinnedMesh(geometry, m); mesh.bind(skin.skeleton, new Matrix4()); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = "fluff"; return { mesh, dispose() { m.dispose(); } };
}

const STARS = 7;
export type GloveBits = { mesh: Mesh<BufferGeometry, ShaderMaterial>; ground: Vector4; /** x where, y the kind of the sign, z which side, w how much is there. */ mark: Vector4; /** The ground, how full the mark is, the depth of the place that it hits. */ lane: Vector4; /** Wide and deep. */ size: Vector2; burst: Vector4; /** Foot of the tree and its height. */ tree: Vector4; /** How high the ring is, its light, how wide the tree is. */ ring: Vector4; /** The gleam around the eye: its place and its light. */ gleam: Vector4; dispose(): void };
export function createGloveBits(): GloveBits {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], sheet = (kind: number) => { const s = part.length; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.5, y - 0.5, 0); uv.push(x, y); part.push(kind); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  sheet(0); sheet(1); sheet(2); sheet(3); sheet(4); for (let i = 0; i < STARS; i++) sheet(10 + i);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); const ground = new Vector4(), mark = new Vector4(), lane = new Vector4(), burst = new Vector4(), tree = new Vector4(), ring = new Vector4(), size = new Vector2(4, 7), gleam = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uGround: { value: ground }, uMark: { value: mark }, uLane: { value: lane }, uBurst: { value: burst }, uTree: { value: tree }, uRing: { value: ring }, uSize: { value: size }, uGleam: { value: gleam } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform vec4 uGround, uMark, uLane, uBurst, uTree, uRing, uGleam; uniform vec2 uSize; uniform float uTime; varying vec2 vUv, vSize; varying float vPart, vLive;
      void main() { vUv = uv; vPart = aPart; vSize = vec2(1.); vec4 v; float live;
        if (aPart < .5) { live = uGround.w; v = viewMatrix * vec4(uGround.x + position.x * 6.4, uGround.y, uGround.z - position.y * 4.8, 1.); }
        else if (aPart < 1.5) { live = uMark.w; vec2 s = uSize; vSize = s; float x = uMark.y > 2.5 ? uMark.x + uMark.z * s.x * .5 : uMark.x; v = viewMatrix * vec4(x + position.x * s.x, uLane.x, uLane.z - s.y * .5 - position.y * s.y, 1.); }
        else if (aPart < 2.5) { live = uBurst.w; v = viewMatrix * vec4(uBurst.xyz, 1.); v.z -= 4.2; v.xy += position.xy * 17. * (.55 + .45 * live); }
        else if (aPart < 3.5) { live = uRing.y; float r = uRing.z * (1.04 - uRing.x); vSize = vec2(r * 1.25 + 2., r * .30 + 5.); v = viewMatrix * vec4(uTree.xyz + vec3(position.x * 2. * vSize.x, uTree.w * uRing.x + 1.5 + position.y * 2. * vSize.y, 0.), 1.); vSize = vec2(vSize.x / vSize.y, r / vSize.y); }
        else if (aPart < 4.5) { live = uGleam.w; v = viewMatrix * vec4(uGleam.xyz, 1.); v.xy += position.xy * 6.0; v.z += 2.; }
        else { float i = aPart - 10., a = i / ${STARS}. * 6.2832 + .3, out_ = 1. - pow(1. - clamp(1. - uBurst.w, 0., 1.), 2.); live = uBurst.w; v = viewMatrix * vec4(uBurst.xyz, 1.); v.z += .6; float r = 2.6 + 3.2 * (.35 + out_) + .6 * sin(i * 5.); v.xy += vec2(cos(a), sin(a) * .85 + .1) * r; float w = .4 * sin(uTime * 5. + i); v.xy += mat2(cos(w), -sin(w), sin(w), cos(w)) * position.xy * (1.1 + .5 * fract(i * .618)) * live; }
        vLive = live; gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      uniform vec4 uMark, uLane; varying vec2 vUv, vSize; varying float vPart, vLive;
      float star(vec2 p) { float a = atan(p.x, p.y), t = abs(fract(a / 6.2832 * 5. + .5) - .5) * 2.; return length(p) - (.80 - .40 * pow(min(t, 1.), .85)); }
      void main() { vec3 c = vec3(0.); float a = 0., over = 1.; vec2 p = (vUv - .5) * 2.; float d = length(p), an = atan(p.x, p.y);
        if (vPart < .5) { a = smoothstep(1., .1, d) * .55 * vLive; c = vec3(.05, .04, .12); }
        else if (vPart < 1.5) { // A seam of coral wool around the dangerous place. Inside it gets warmer.
          vec2 m = (vUv - .5) * vSize, h = vSize * .5 - .35, q = abs(m) - (h - .9); float box = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .9, line = 1. - smoothstep(.16, .22, abs(box)), run = abs(m.x) > h.x - .9 && q.y < 0. ? m.y : q.x > 0. ? atan(q.y, q.x) * 1.0 : m.x, dash = smoothstep(.20, .26, abs(fract(run * .85 + uTime * .5) - .5)); float in_ = smoothstep(.0, -.2, box);
          a = max(line * dash * .95, in_ * (.10 + .30 * uLane.y)) * vLive; c = mix(vec3(.95, .10, .13), vec3(1.7, .24, .20), line * dash); }
        else if (vPart < 2.5) { float turn = an + uTime * .25, rays = pow(.5 + .5 * cos(turn * 12.), 3.), heart = exp(-d * d * 7.), fade = smoothstep(1., .15, d); a = clamp(heart * .95 + rays * fade * .75 + .25 * fade * fade, 0., 1.) * vLive; c = mix(vec3(1.9, .85, .30), vec3(2.2, 1.7, .9), heart); over = .7; }
        else if (vPart < 3.5) { // A band of light around the tree. Only its front side is there. Sparks hang below it.
          vec2 e = vec2(p.x * vSize.x, p.y); float R = vSize.y, k = clamp(e.x / max(R, .001), -1., 1.), front = -R * .18 * sqrt(1. - k * k), g = (e.y - front) * 5., in_ = smoothstep(R * 1.02, R * .90, abs(e.x)); float core = exp(-g * g * 9.), soft = exp(-g * g * .9), spark = pow(texture2D(uNoise, vec2(k * 1.7, e.y * .35 + uTime * .22)).a, 5.) * 5. * smoothstep(.4, -.2, g) * smoothstep(-4.5, -.5, g);
          a = clamp(core * .95 + soft * .42 + spark * .7, 0., 1.) * in_ * vLive; c = mix(vec3(1.9, .80, .22), vec3(2.1, 1.7, .85), core); over = .8; }
        else if (vPart < 4.5) { float hole = smoothstep(.30, .40, d), rays = .72 + .28 * cos(an * 8. + uTime * .6); a = hole * exp(-pow(max(d - .36, 0.) * 3.4, 1.2)) * smoothstep(1., .7, d) * rays * .55 * vLive; c = vec3(1.9, .95, .14); over = .3; }
        else { float s = star(p * 1.08), w = fwidth(s) + .001; a = smoothstep(w, -w, s) * min(1., vLive * 3.); vec3 t = mod(vPart, 3.) < .5 ? vec3(1.9, 1.25, .16) : mod(vPart, 3.) < 1.5 ? vec3(1.8, .30, .55) : vec3(.35, 1.5, 1.5); c = mix(t, t * .16, smoothstep(-.16, -.10, s)); }
        if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * over);
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "glove effects"; return { mesh, ground, mark, lane, size, burst, tree, ring, gleam, dispose() { g.dispose(); m.dispose(); } };
}
