/**
 * The fight with the glove: a trampled place in the snow at the foot of the gigantic pink tree, at night. Homes, candles and mirror balls stand at both sides, and children watch.
 * Two things must read at once, because the eye looks along the ground: where the blow lands (a red bed with a wall of light, arrows run down on it) and where it is safe (a golden spot with a beam, and arrows on the snow that run there).
 * The lamps of the tree are low while the glove is lonely. In the high five its ring of light runs up, lamp after lamp stays bright, and at the end the star goes on.
 * Only pictures: the numbers of the places are the ones of the rules.
 */
import { AddEquation, AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CustomBlending, CylinderGeometry, DoubleSide, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshLambertMaterial, type Object3D, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, Quaternion, ShaderMaterial, Vector3, Vector4 } from "three";
import type { LevelState, Tier } from "../../contract.ts";
import { HALF, onPlace } from "../../sim/bosses/glove.ts";
import type { GloveActor } from "../cast/glove.ts";
import { MARK, NEAR } from "../cast/glove-pose.ts";
import { createKids } from "../cast/kids.ts";
import { seaHero } from "../hero-hole.ts";
import { has, many, thing } from "../kit.ts";
import { finish, look, SHADE } from "../shade.ts";
import { createMirrors, createTopStar, lampsOf, treeLampLook, type Lying } from "../tree.ts";
import type { Arena } from "./honey-arena.ts";
import { randomFrom } from "./layout.ts";
import { box, put, sewBits, type Bit, type SeaPiece } from "./sea-props.ts";
import { seaSet } from "./sea-real.ts";
import { FLAME, ornaments, shadedBranch } from "./tree-props.ts";
import { NIGHT } from "./tree-air.ts";

/** The ground under the glove, see run/notes/glove.md. */
const SNOW = -4.9, Y = new Vector3(0, 1, 0);
/** The tree: its middle, its height without the star, and how wide it is at its foot. */
const TREE = { z: -36, high: 18.4, wide: 14.5 };
/** The arena ends here at the sides: a safe spot is never outside. */
const SIDE = 9.4, WALL = 3.4;

function ground(low: boolean, danger: { value: Vector4 }, bed: { value: Vector4 }, safe: { value: Vector4 }, foot: { value: Vector4 }, glow: { value: number }): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(new PlaneGeometry(320, 220).rotateX(-Math.PI / 2).translate(0, SNOW, -70), new ShaderMaterial({
    uniforms: { ...look, uDanger: danger, uBed: bed, uSafe: safe, uFoot: foot, uGlow: glow, uSeaHero: seaHero }, defines: low ? { PLAIN: 1 } : {}, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NIGHT} varying vec3 vW; uniform vec4 uDanger, uBed, uSafe, uFoot, uSeaHero; uniform float uGlow;
      vec3 lampTone(float r) { return r < .70 ? vec3(1.5, .82, .26) : r < .85 ? vec3(1.5, .34, .55) : vec3(.35, .95, 1.35); }
      void main() {
        vec3 to = vW - cameraPosition, up = vec3(0., 1., 0.); float dist = length(to); vec2 p = vW.xz; vec4 a = texture2D(uNoise, p * vec2(.022, .035)), b = texture2D(uNoise, p * .21);
        // Snow in soft waves. Where the glove walks it is trampled flat, with a wall of snow around.
        float yard = length((p - vec2(0., -3.)) / vec2(17.5, p.y > -3. ? 24. : 10.5)) + (a.r - .5) * .22, open = smoothstep(1.04, .94, yard), wall = smoothstep(.17, .0, abs(yard - 1.08));
        vec3 n = normalize(vec3((a.g - .5) * .55 * (1. - open) + (b.r - .5) * mix(.20, .34, open), 1., (a.b - .5) * .55 * (1. - open) + (b.g - .5) * mix(.20, .34, open))); n = normalize(n + vec3(0., 0., .5) * wall * sign(1.08 - yard));
        vec3 c = mix(vec3(.62, .62, .74), vec3(.80, .78, .84), smoothstep(.25, .75, a.g * .6 + b.b * .4)) * mix(1., .86 + .2 * b.r, open);
        float lit = max(dot(n, uSun), 0.); vec2 o = p - uSeaHero.xz - vec2(.35, -.35) * (uSeaHero.y - ${SNOW.toFixed(1)}) * .35; lit *= 1. - .70 * smoothstep(1.8, .5, length(o * vec2(1., 1.3))) * uSeaHero.w; lit *= 1. - .62 * smoothstep(1.2, .40, length((p - uFoot.xz - vec2(.8, -.6)) / vec2(3.4, 2.4)));
        vec3 col = c * (uSunColor * lit * .25 + skyLight(n, up, 0.) * .58) + spotLight(vW, n) * c;
        // The thousand lamps lie on the snow: a warm breath before the tree, and single soft pools.
        float near1 = exp(-pow(max(length((p - vec2(0., ${TREE.z.toFixed(1)})) * vec2(.8, 1.)) - ${(TREE.wide * 0.8).toFixed(1)}, 0.) * .085, 1.4)); col += c * vec3(1.35, .52, .42) * near1 * (.16 + .55 * uGlow);
        vec2 g = p * vec2(.13, .19), id = floor(g); for (int i = 0; i < 2; i++) { vec2 q = id + vec2(float(i), 0.); float r = shHash(vec3(q, 4.)); vec2 f = g - q - vec2(.2 + .6 * r, .5); col += c * lampTone(fract(r * 7.)) * exp(-dot(f, f) * 8.) * (.16 + .30 * uGlow) * (.8 + .2 * sin(uTime * (1. + r) + r * 30.)) * (1. - .6 * open); }
        vec3 s = floor(vec3(p * 5., 1.)); float gl = shHash(s); col += vec3(1.5, 1.6, 2.) * step(.972, gl) * smoothstep(.26, .0, length(fract(p * 5.) - .5)) * (.25 + .75 * pow(.5 + .5 * sin(uTime * 2.4 + gl * 900.), 4.)) * smoothstep(75., 45., dist);
        // Where the blow lands: a dark red bed in the snow with a white edge. It burns brighter when the place stands still.
        if (uDanger.w > .01) { vec2 q = abs(p - uDanger.xz) - uBed.xy + 1.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 1.; float k = uDanger.w; col = mix(col, vec3(.55, .020, .030) * (.75 + .35 * uBed.z * sin(uTime * 14.) + uBed.z * .5), smoothstep(.05, -.15, d) * k * .90); col = mix(col, vec3(1.9, 1.2, 1.0), smoothstep(.20, .08, abs(d)) * k); }
        // Where it is safe: a golden round, and arrows that run there from the place under the rocket.
        if (uSafe.w > .01) { float d = length((p - uSafe.xz) * vec2(1., .9)); col = mix(col, vec3(1.35, .74, .06) * (.85 + .15 * sin(uTime * 6.)), smoothstep(1.75, 1.60, d) * min(uSafe.w * 1.3, .95)); col = mix(col, vec3(2.0, 1.8, 1.1), smoothstep(.16, .07, abs(d - 1.68)) * uSafe.w);
          float way = uSafe.x - uSeaHero.x, side = sign(way), t = (p.x - uSeaHero.x) * side, v = fract((t + abs(p.y - uSafe.z) * .75) / 1.5 - uTime * 1.6); float lane = step(1.1, t) * step(t, abs(way) - 1.9) * smoothstep(1.35, 1.25, abs(p.y - uSafe.z)); col = mix(col, vec3(2.0, 1.55, .45), smoothstep(.0, .08, v) * smoothstep(.50, .42, v) * lane * uSafe.w * uSafe.y); }
        vec3 air = nightSky(.01, 0.) + vec3(.16, .045, .11) * (.4 + .6 * uGlow); col = mix(col, air, smoothstep(45., 125., dist)); gl_FragColor = vec4(shadeGrade(col), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.name = "snow"; m.frustumCulled = false; return m;
}

/** Walls of light around the dangerous place, and the beam over the safe one. One draw call: part 0 is the box, part 1 the beam. */
function curtains(danger: { value: Vector4 }, bed: { value: Vector4 }, safe: { value: Vector4 }): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], part: number[] = [], index: number[] = [], sheet = (n: number, k: number, f: (u: number) => [number, number]) => { for (let i = 0; i < n; i++) { const s = part.length; for (const [u, y] of [[i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, 1], [i / n, 1]]) { const [x, z] = f(u); at.push(x, y, z); uv.push(u, y); part.push(k); } index.push(s, s + 1, s + 2, s, s + 2, s + 3); } };
  // The box: a square with round corners, all around once.
  const R = 24; sheet(R, 0, (u) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** (-1 / 5); return [c * k, s * k]; }); sheet(20, 1, (u) => [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)]);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(index);
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...look, uDanger: danger, uBed: bed, uSafe: safe }, side: DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec4 uDanger, uBed, uSafe; attribute float aPart; varying vec2 vUv; varying vec4 vK; void main() { vUv = uv; float live = aPart < .5 ? uDanger.w : uSafe.w; vec3 p = aPart < .5 ? vec3(uDanger.x + position.x * uBed.x, ${SNOW.toFixed(2)} + position.y * ${WALL.toFixed(1)} * live, uDanger.z + position.z * uBed.y) : vec3(uSafe.x + position.x * 1.62, ${SNOW.toFixed(2)} + position.y * 4.2 * live, uSafe.z + position.z * 1.62);
      vK = vec4(live, aPart, uBed.z, aPart < .5 ? (uv.x * 2. * (uBed.x + uBed.y)) : 0.); gl_Position = live < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vUv; varying vec4 vK;
      void main() { float a; vec3 c;
        if (vK.y < .5) { // Arrows run down on it: something falls here.
          float x = fract(vK.w * .62) - .5, stripe = fract(vUv.y * 1.7 - abs(x) * .85 + uTime * (.9 + vK.z * 1.6)), arrow = smoothstep(.0, .06, stripe) * smoothstep(.36, .30, stripe) * smoothstep(.46, .38, abs(x)); a = (.34 + .22 * vK.z + .45 * arrow) * pow(max(1. - vUv.y, 0.), 1.05) * vK.x; c = mix(vec3(1.3, .07, .06), vec3(1.9, .95, .55), arrow * .85); a = min(a, .86); }
        else { float edge = abs(fract(vUv.x * 4. + uTime * .08) - .5) * 2., rise = fract(vUv.y * 3. - uTime * .7); a = (.14 + .22 * smoothstep(.55, 1., edge) + .22 * smoothstep(.2, .0, abs(rise - .5))) * pow(max(1. - vUv.y, 0.), 1.5) * vK.x; c = mix(vec3(1.7, 1.0, .20), vec3(1.9, 1.7, 1.0), smoothstep(.2, .0, abs(rise - .5))); }
        if (a < .004) discard; gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
  })); m.name = "places"; m.frustumCulled = false; m.renderOrder = 15; return m;
}

/** The target in the open palm: a golden ring that closes on the eye again and again, and a blue ring that fills while water runs in. */
function target(): { mesh: Mesh<PlaneGeometry, ShaderMaterial>; at: Vector4; fill: { value: number } } {
  const at = new Vector4(), fill = { value: 0 }, mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { ...look, uAt: { value: at }, uFill: fill }, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: "uniform vec4 uAt; varying vec2 vQ; void main() { vQ = position.xy * 1.35; vec4 v = viewMatrix * vec4(uAt.xyz, 1.); v.xy += position.xy * 3.1; v.z += 2.2; gl_Position = uAt.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform vec4 uAt; uniform float uFill; varying vec2 vQ;
      void main() { float d = length(vQ), an = atan(vQ.x, vQ.y), t = fract(uTime * 1.1), r = mix(1.25, .74, smoothstep(.0, .75, t)), go = smoothstep(.0, .15, t) * smoothstep(1., .80, t), w = fwidth(d) + .004;
        float ring = smoothstep(.075 + w, .075 - w, abs(d - r)) * go; float q = abs(fract(an / 1.5708 + .5) - .5) * 1.5708 * d, tri = (d - r - .10) * 1.1, arrow = smoothstep(w, -w, q - tri * .75) * smoothstep(w, -w, d - r - .38) * go;
        float all_ = smoothstep(.085 + w, .085 - w, abs(d - .62)) * step(.01, uFill), full = all_ * step((an + 3.14159) / 6.28318, uFill); float dark = smoothstep(.13 + w, .10, abs(d - r)) * go;
        vec3 c = mix(vec3(.10, .03, .02), vec3(2.0, 1.25, .16), max(ring, arrow)); float a = max(max(ring, arrow), dark * .55); c = mix(c, vec3(.03, .08, .16), all_); a = max(a, all_ * .75); c = mix(c, vec3(.25, 1.2, 2.0), full); a = max(a, full); a *= uAt.w; if (a < .004) discard; gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
  })); mesh.name = "target"; mesh.frustumCulled = false; mesh.renderOrder = 24; return { mesh, at, fill };
}

/** Night with the wide band of stars, and the glow of the tree on the haze behind it. */
function sky(low: boolean, glow: { value: number }): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(new PlaneGeometry(300, 130).translate(0, 40, -150), new ShaderMaterial({
    uniforms: { ...look, uGlow: glow }, defines: low ? { PLAIN: 1 } : {}, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NIGHT} varying vec3 vW; uniform float uGlow;
      float starsAt(vec2 p, float share, float r) { vec2 i = floor(p), o = fract(p) - .5 - (vec2(shHash(vec3(i, 1.)), shHash(vec3(i, 2.))) - .5) * .6; float k = shHash(vec3(i, 3.)), l = length(o) / r; return step(1. - share, k) * (smoothstep(1., .35, l) + exp(-l * l * .55) * .16) * (.45 + .9 * shHash(vec3(i, 5.))) * (.8 + .2 * sin(uTime * (.8 + k * 4.) + k * 900.)); }
      void main() {
        vec2 p = (vW.xy - vec2(0., ${SNOW.toFixed(1)})) / 100.; float high = max(p.y, 0.); vec3 c = nightSky(high * .8, .25); vec2 q = vec2(p.x * .80 + p.y * .60, -p.x * .60 + p.y * .80); float x = (q.y - .16) / .17;
        vec4 a = texture2D(uNoise, q * vec2(.55, .9)), b = texture2D(uNoise, q * vec2(1.9, 2.6) + a.rg * .15); x += (a.r - .5) * 1.0; float wide = exp(-x * x), heart = exp(-x * x * 5.), cloud = a.g * .5 + b.r * .5, dust = smoothstep(.50, .68, b.g * .6 + a.b * .4) * exp(-pow((x - .12) * 2., 2.));
        vec3 glow = mix(vec3(.012, .050, .15), vec3(.05, .18, .36), smoothstep(.3, .75, cloud)) * wide * (.2 + cloud * cloud) + mix(vec3(.28, .07, .16), vec3(1.0, .54, .24), smoothstep(.42, .72, cloud)) * heart * (.03 + 1.1 * cloud * cloud * cloud); c += glow * (1. - .85 * dust) * smoothstep(.0, .10, high);
        float star = starsAt(p * 42., .10, .07) * 2. + starsAt(p * 95., .08 + .3 * wide, .13) * .8;
        #ifndef PLAIN
          star += starsAt(p * 210., .06 + .7 * wide, .24) * .45 * (.25 + wide);
        #endif
        c += vec3(.85, .92, 1.15) * star * smoothstep(.0, .06, high); c += vec3(.55, .15, .30) * exp(-length((p - vec2(0., .10)) * vec2(1.6, 2.6)) * 3.2) * (.18 + .55 * uGlow); c += vec3(.16, .045, .11) * exp(-high * 13.) * (.4 + .6 * uGlow);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.name = "night"; m.frustumCulled = false; m.renderOrder = -40; return m;
}

/** All lamps of the arena in one draw call. `aWay`: how far up the tree the lamp is, 0 to 1. Those off the tree have -1 and are always on. */
export function lampPoints(at: number[], way: number[], tier: Tier, ring: { value: number }, on: { value: number }): Points<BufferGeometry, ShaderMaterial> {
  const low = tier === "low", g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aWay", new BufferAttribute(new Float32Array(way), 1));
  const m = new Points(g, new ShaderMaterial({
    uniforms: { ...look, uRing: ring, uOn: on }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} attribute float aWay; uniform float uRing, uOn; varying vec3 vC;
      void main() { vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_Position.z -= .004 * gl_Position.w; float r = shHash(position * 3.1), twinkle = .74 + .26 * sin(uTime * (1.1 + 2.2 * r) + r * 40.), passed = aWay < 0. ? 1. : max(uOn, smoothstep(aWay - .02, aWay + .03, uRing)), flash = aWay < 0. ? 0. : exp(-pow((uRing - aWay) * 16., 2.)) * step(.001, uRing) * step(uRing, .999), power = (${low ? ".20" : ".30"} + ${low ? "1.05" : ".95"} * passed + 2.4 * flash) * twinkle;
        vC = (r < .74 ? vec3(1., .56, .12) : r < .86 ? vec3(1., .76, .36) : r < .93 ? vec3(.40, .85, 1.) : vec3(1., .36, .42)) * power * ${low ? ".70" : ".72"}; gl_PointSize = clamp(projectionMatrix[1][1] * (${low ? ".82" : "1.0"} + .40 * flash + .25 * passed) / (uPixel.y * -m.z), 3., ${low ? "26." : "44."}) * (.8 + .4 * r); }`,
    // The bright heart covers the pink needles behind it, or gold and pink would add up to white.
    fragmentShader: `varying vec3 vC; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; float k = 1. - d, core = smoothstep(${low ? ".20, .08" : ".12, .05"}, d); gl_FragColor = vec4(vC * (k * k * k * ${low ? ".26" : ".36"}) + ${low ? "min(vC * vec3(1.25, 1.35, 1.0) + vec3(.10, .08, .0), vec3(1., .86, .50))" : "(vC * vec3(1.7, 1.7, 1.3) + vec3(.16, .16, .03) * length(vC))"} * core, 1.);
      ${low ? "#include <colorspace_fragment>" : ""}
      gl_FragColor.a = core * .85 * min(length(vC) * 1.6, 1.); }`,
  })); m.name = "lamps"; m.frustumCulled = false; m.renderOrder = 4; return m;
}

/** Posts like sugar sticks. The strings of lamps go from them to the tree. */
function sticks(xs: number[], z: number, high: number): Bit[] { return xs.flatMap((x) => Array.from({ length: 9 }, (_, i): Bit => ({ shape: put(new CylinderGeometry(0.24, 0.24, high / 9 + 0.02, 10), x, ((i + 0.5) * high) / 9, z), color: i % 2 ? "#fff0ea" : "#d82c40", glow: 0.1 })).concat({ shape: put(new BoxGeometry(0.7, 0.7, 0.7), x, high + 0.25, z, 0.6, 0.78, 0), color: "#ffc43a", glow: 0.35 }, { shape: box(1.5, 0.5, 1.5, x, 0.1, z, 0, 0.5), color: "#dfe4fa" })); }

function copies(geometry: BufferGeometry, material: Material, at: Matrix4[]): InstancedMesh { const m = new InstancedMesh(geometry, material, at.length); at.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; return m; }

export function createTreeArena(tier: Tier, glove: GloveActor): Arena & { star: Vector3 } {
  const group = new Group(), low = tier === "low", rnd = randomFrom(31), danger = { value: new Vector4(0, SNOW, 0, 0) }, bed = { value: new Vector4(2, 4, 0, 0) }, safe = { value: new Vector4(0, 0, 0, 0) }, foot = { value: new Vector4(0, SNOW, -7, 1) }, glow = { value: 0 }, ring = { value: 0 }, on = { value: 0 }; group.name = "arena";
  const floor = ground(low, danger, bed, safe, foot, glow), light = curtains(danger, bed, safe), night = sky(low, glow), aim = target(); group.add(night, floor, light, aim.mesh);
  const at = (x: number, z: number, size: number, turn = 0, y = 0) => new Matrix4().compose(new Vector3(x, SNOW + y, z), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(size, size, size));

  // The tree: rows of branches on a cone, tips down and out. Only the side that the eye can see.
  const rows = low ? 9 : 11, branches: (Lying & { way: number })[] = [], out = new Vector3(), away = new Vector3(), up = new Vector3(), side = new Vector3(), radius = (k: number) => TREE.wide * (1 - k) ** 0.92 + 0.3;
  for (let r = 0; r < rows; r++) {
    const k = 0.02 + 0.93 * (r / (rows - 1)) ** 0.93, wide = radius(k), size = Math.max(0.62, 0.36 + wide * 0.155), n = Math.max(5, Math.round((wide * 6.283) / (size * (low ? 3.5 : 2.9))));
    for (let i = 0; i < n; i++) {
      const b = ((i + (r % 2) * 0.5 + (rnd() - 0.5) * 0.3) / n) * Math.PI * 2; if (Math.cos(b) < -0.25) continue; const drop = 0.62 + 0.16 * rnd(); out.set(Math.sin(b), 0, Math.cos(b)); away.copy(out).multiplyScalar(Math.cos(drop)).addScaledVector(Y, -Math.sin(drop)); up.copy(out).multiplyScalar(Math.sin(drop)).addScaledVector(Y, Math.cos(drop)); side.crossVectors(up, away);
      const long = 4.3 * size, from = Math.max(0, wide - long * Math.cos(drop)); branches.push({ name: `branch${Math.floor(rnd() * 2.999)}` as Lying["name"], way: k, at: new Matrix4().makeBasis(side, up, away).scale(new Vector3(size, size, size)).setPosition(out.x * from, SNOW + 1.6 + k * TREE.high + long * Math.sin(drop) * 0.55, TREE.z + out.z * from) });
    }
  }
  const drawn: InstancedMesh[] = []; for (const name of ["branch0", "branch1", "branch2"]) { const list = branches.filter((b) => b.name === name), shape = low && has(`${name}far`) ? `${name}far` : name; if (!has(shape) || !list.length) continue; const deep = shadedBranch(shape); for (const c of many(shape, list.length)) { if (deep) c.material = deep; list.forEach((b, i) => c.setMatrixAt(i, b.at)); c.frustumCulled = false; group.add(c); drawn.push(c); } }
  const core = new Mesh(new CylinderGeometry(0.2, TREE.wide * 0.80, TREE.high, 18, 1).translate(0, SNOW + 0.8 + TREE.high / 2, TREE.z), finish(new MeshLambertMaterial({ color: "#2a0c28" }), { rim: 0.1 })); core.frustumCulled = false; group.add(core);
  const star = createTopStar(), top = new Vector3(0, SNOW + TREE.high + 1.6, TREE.z); star.mesh.position.copy(top); star.mesh.scale.setScalar(1.75); star.mesh.frustumCulled = false; group.add(star.mesh);
  // Long soft rays around the star when it is on.
  const uOn = { value: 0 }, aura = new Mesh(new PlaneGeometry(2, 2).scale(11, 11, 1).translate(0, top.y + 2.2, TREE.z - 0.6), new ShaderMaterial({ uniforms: { ...look, uOn }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: "varying vec2 vQ; void main() { vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uOn, uTime; varying vec2 vQ; void main() { float d = length(vQ), a = atan(vQ.y, vQ.x), ray = pow(.5 + .5 * cos(a * 5. - 1.5708 * 5.), 26.) + .55 * pow(.5 + .5 * cos(a * 10. + .3 + .1 * sin(uTime * .7)), 60.); gl_FragColor = vec4(vec3(1., .62, .20) * (exp(-d * d * 26.) * .9 + exp(-d * 5.) * .35 + ray * exp(-d * 3.6) * .5 * (.9 + .1 * sin(uTime * 1.9))) * smoothstep(1., .25, d) * uOn * ${low ? ".34" : ".95"}, 1.);
      ${low ? "#include <colorspace_fragment>" : ""}
    }` })); aura.frustumCulled = false; aura.renderOrder = 3; aura.name = "aura"; group.add(aura);
  glove.tree.x = 0; glove.tree.y = SNOW; glove.tree.z = TREE.z + TREE.wide * 0.9; glove.tree.high = TREE.high; glove.tree.wide = TREE.wide * 0.86;

  // Lamps: at the twigs, and one long string that winds up to the star.
  const lamps: number[] = [], way: number[] = [], lamp = (x: number, y: number, z: number, k: number) => { lamps.push(x, y, z); way.push(k); };
  for (const b of branches) { const l = lampsOf([b], low ? 3 : 2); for (let i = 0; i < l.length; i += 3) lamp(l[i], l[i + 1], l[i + 2] + 0.4, Math.min(1, Math.max(0, (l[i + 1] - SNOW) / TREE.high))); }
  const wind = low ? 150 : 260; for (let i = 0; i < wind; i++) { const k = 1 - Math.sqrt(1 - i / wind), a = Math.sqrt(k) * 7.4 * Math.PI * 2, r = radius(k) + 0.55; if (Math.cos(a) > -0.1) lamp(Math.sin(a) * r, SNOW + 0.9 + k * TREE.high, TREE.z + Math.cos(a) * r, k); }
  // Two strings go from the posts to the tree.
  for (const s of [-1, 1]) for (let i = 0; i <= 14; i++) { const k = i / 14; lamp(s * (17.2 - 10.4 * k), SNOW + 8.4 + 1.6 * k - 5.6 * k * (1 - k), -13 - 12 * k, -1); }

  // Homes, mirror balls and golden balls at the sides. The middle before the tree stays open.
  const pieces: SeaPiece[] = [], add = (name: string, m: Matrix4) => { if (has(name)) pieces.push({ name, at: m }); };
  add("home0", at(-15.6, -20.5, 1.75, 0.55)); add(has("home1") ? "home1" : "home0", at(16.8, -22, 1.9, -0.6)); add(has("home2") ? "home2" : "home0", at(26, -36, 2.0, -0.7)); add("home0", at(-27, -34, 2.1, 0.8)); const cradles = [[-12.2, -14.5, 1.45], [13.0, -15.2, 1.35]] as const; for (const [x, z, s] of cradles) add("mirror", at(x, z, s, x < 0 ? 0.5 : -0.5));
  const props = seaSet(pieces, "homes"); props.group.traverse((o: Object3D) => { o.frustumCulled = false; }); group.add(props.group);
  const glass = createMirrors(cradles.length, tier); group.add(glass.mesh); cradles.forEach(([x, z, s], i) => { glass.put(i, new Vector3(x, SNOW + 1.42 * s, z), 1.2 * s); glass.set(i, 0); });
  const small: InstancedMesh[] = [], spots = [[[-9.6, -17.5, 1.7], [-13.4, -10.8, 1.5], [9.9, -18.5, 1.7], [15.2, -11.2, 1.5], [-20.5, -15, 1.8], [21.5, -16, 1.8], [-6.4, -21, 1.6], [6.6, -21.4, 1.6]], [[-18.2, -11.6, 1.9], [18.8, -12.2, 1.9], [-9, -23, 2.2], [10.5, -24, 2.3], [24, -24, 2.6], [-24, -24, 2.6]]] as const;
  { const { geometry, material } = ornaments(low), c = copies(geometry, material, spots[1].map(([x, z, s]) => at(x, z, s, x))); c.name = "glass balls"; group.add(c); small.push(c); }
  for (const c of many("candle", spots[0].length)) { spots[0].forEach(([x, z, s], i) => c.setMatrixAt(i, at(x, z, s, x))); c.name = "candles"; c.frustumCulled = false; group.add(c); drawn.push(c); } for (const [x, z, s] of spots[0]) lamp(x, SNOW + FLAME * s, z, -1);
  const posts = sewBits([{ bits: sticks([-17.2, 17.2], 0, 8.4), at: at(0, -13, 1) }]); posts.frustumCulled = false; group.add(posts);
  const points = lampPoints(lamps, way, tier, ring, on); group.add(points);

  // Children watch from behind the posts. At the end they come to the glove.
  const SIZE = 1.9, seats = [[-10.9, -12.2], [-8.1, -14.6], [8.6, -14.8], [11.3, -12.6], [-13.8, -17.2], [14.6, -18.0]] as const, kids = createKids(seats.map(([x, z], i) => ({ matrix: at(x, z, SIZE, Math.atan2(-x, 14)), body: (i % 2) as 0 | 1, color: i % 3 }))); group.add(kids.root);
  // The rock between the fingers.
  const lump = has("snow0") ? "snow0" : "land0", rock = has(lump) ? thing(lump) : null, tips: Object3D[] = []; if (rock) { rock.visible = false; rock.scale.setScalar(1.25); group.add(rock); } for (const n of ["f1_1", "f2_1"]) { const o = glove.root.getObjectByName(n); if (o) tips.push(o); }

  let act = "", was = false, starAt = 0; const v = new Vector3(), w = new Vector3();
  const glide = (now: number, want: number, speed: number, dt: number) => now + (want - now) * (1 - Math.exp(-speed * dt));
  return {
    group, star: top,
    update(state: LevelState, _time: number, dt: number) {
      const b = state.boss, now = b?.act ?? "", r = state.rocket.pos, n = b?.v ?? {}; seaHero.value.set(r[0], r[1], r[2], 1); if (b) foot.value.set(b.pos[0], SNOW, b.pos[2], 1);
      if (!was) { was = true; treeLampLook.uTreeDark.value.forEach((d) => d.set(0, 1, 0, 0)); treeLampLook.uTreeWave.value.fill(-9); }
      // The dangerous place of the rules, from the first moment of the sign until the blow. Land in the scissors takes it away.
      const sign = Math.round(n.sign ?? 0) as 1 | 2 | 3, shows = !!b && !!MARK[sign] && !n.stuck && (now === "sign" || (now === "hit" && b.t < 0.62)); let free = 0;
      if (shows) {
        const mid = sign === 3 ? n.side * HALF[3] : n.ax, half = sign === 3 ? HALF[3] : HALF[sign]; danger.value.x = b.pos[0] + mid; danger.value.z = b.pos[2] + NEAR - MARK[sign].deep / 2; bed.value.x = half; bed.value.y = MARK[sign].deep / 2; bed.value.z = glide(bed.value.z, now === "hit" || n.locked ? 1 : 0, 9, dt);
        // The nearest free place. It does not jump from one side to the other while the danger still moves with the rocket.
        const x = r[0] - b.pos[0], hit = onPlace(b, r[0]), gap = half + 2.3, left = mid - gap, right = mid + gap; let to: number;
        if (sign === 3) to = -Math.sign(n.side || 1) * Math.max(2.6, Math.min(4.4, Math.abs(x))); else { const old = safe.value.w > 0.3 ? safe.value.x - b.pos[0] : x, wants = Math.abs(left - old) < Math.abs(right - old) ? left : right; to = wants < -SIDE ? right : wants > SIDE ? left : wants; }
        safe.value.x = safe.value.w < 0.05 ? b.pos[0] + to : glide(safe.value.x, b.pos[0] + to, 14, dt); safe.value.z = 0.2; safe.value.y = glide(safe.value.y, hit ? 1 : 0, 12, dt); free = hit ? 1 : 0.7;
      }
      danger.value.w = glide(danger.value.w, shows ? 1 : 0, shows ? 16 : 14, dt); safe.value.w = glide(safe.value.w, shows ? free : 0, 12, dt); light.visible = danger.value.w > 0.01 || safe.value.w > 0.01;
      // The open palm calls.
      const open = now === "open" ? Math.min(1, b!.t / 0.25) : 0; aim.at.set(glove.eye.x, glove.eye.y, glove.eye.z, open); aim.fill.value = n.fill ?? 0; aim.mesh.visible = open > 0.01;
      if (rock) { const held = !!n.stuck && tips.length === 2; rock.visible = held; if (held) { tips[0].getWorldPosition(v).add(tips[1].getWorldPosition(w)).multiplyScalar(0.5); rock.position.copy(v); rock.position.z += 0.5; rock.rotation.set(0.2, 0.4, Math.sin(b!.t * 21) * 0.05); } }
      // The ring of light, and then all lamps stay on.
      const up1 = now === "out" ? glove.ring() : 0; ring.value = up1; on.value = state.star ? 1 : 0; glow.value = glide(glow.value, state.star ? 1 : up1 > 0 ? 0.3 + up1 * 0.5 : 0.22, 3, dt); starAt = glide(starAt, state.star ? 1 : 0, 2.5, dt); star.set(starAt); uOn.value = starAt; aura.visible = starAt > 0.01;
      const want = now === "out" ? (b!.t > 3.6 ? "cheer" : "wave") : now === "hurt" || now === "open" ? "cheer" : now === "sign" || now === "signs" || now === "angry" || now === "hit" ? "hide" : "idle"; if (want !== act) { act = want; seats.forEach((_, i) => kids.act(i, want, i * 0.13)); } kids.update(dt);
    },
    dispose() { seaHero.value.w = 0; kids.dispose(); props.dispose(); glass.dispose(); star.dispose(); for (const x of [floor, light, night, aim.mesh, points, core, aura]) { x.geometry.dispose(); (x.material as Material).dispose(); } posts.geometry.dispose(); for (const c of drawn) c.dispose(); for (const c of small) { c.geometry.dispose(); (c.material as Material).dispose(); c.dispose(); } },
  };
}
