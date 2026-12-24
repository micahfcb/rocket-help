/** The last planet, a gigantic pink fir at night: lamps in the needles, the star on top, mirror balls, and where the branches lie. The shapes come from art/tree.py. */
import { BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from "three";
import type { Tier } from "../contract.ts";
import { changedMaterial, geometryOf, type Change } from "./models.ts";
import { look, SHADE } from "./shade.ts";
import { LAMPS } from "./tree-lamps.ts";

type Shader = Parameters<Change["change"]>[0];

/** The lamps around a fire are out. `uTreeDark`: direction of the place, and how far the dark reaches in metres. `uTreeWave`: the ring in which they go on again, metres from there. With 0 all lamps are on. */
export const treeLampLook = { uTreeDark: { value: Array.from({ length: 3 }, () => new Vector4(0, 1, 0, 0)) }, uTreeWave: { value: [-9, -9, -9] } };
/** How bright the lamps are at a place: 0 out, 1 on, more while the ring of light runs over it. */
export const TREE_LAMPS = /* glsl */ `
uniform vec4 uTreeDark[3]; uniform float uTreeWave[3];
float treeLampsAt(vec3 p) {
  vec3 u = normalize(p); float on = 1., ring = 0.;
  for (int i = 0; i < 3; i++) { float d = distance(u, uTreeDark[i].xyz) * 16., w = uTreeDark[i].w, r = uTreeWave[i]; on = min(on, 1. - .97 * (1. - smoothstep(w - 1.8, w, d)) * step(.01, w) * smoothstep(r - .6, r + .6, d)); float e = (d - r + .8) * .75; ring += step(0., r) * exp(-e * e) * (1. - smoothstep(12., 26., r)); }
  return on + 1.5 * ring;
}`;

/**
 * Paint that is warm glows: the needles and the snow beside a lamp are painted gold, all else on this planet has more blue than green.
 * So every lamp lights its place without a light and without one more picture. Metal keeps its own shine.
 * At the skyline the needles shine more, so that the crown stands out from the black sky.
 */
export function lit(s: Shader): void {
  Object.assign(s.uniforms, treeLampLook); s.fragmentShader = s.fragmentShader.replace("void main() {", `${TREE_LAMPS}\nvoid main() {`);
  s.fragmentShader = s.fragmentShader.replace("diffuseColor.rgb *= 1. - .75 * lamp;", `diffuseColor.rgb *= 1. - .75 * lamp;
    if (vFlag.x < .1 && lamp < .05) { float warm = smoothstep(.02, .30, tex.g - tex.b); float on = treeLampsAt(vW), edge = 1. - smoothstep(.04, .42, dot(upAt(vW), normalize(cameraPosition - vW))); totalEmissiveRadiance += (tex.rgb * tex.rgb * vec3(1.5, 1.05, .8) * warm * (1. + .8 * edge) + (vFlag.z > .5 ? tex.rgb * vec3(.30, .13, .10) * edge : vec3(0.))) * on; }`);
}

/** The star on the top. `set(0)` is dark, `set(1)` is lit. */
export function createTopStar(): { mesh: Mesh; set(on: number): void; dispose(): void } {
  const uStar = { value: 0 }, material = changedMaterial("topstar", { name: "topstar", change(s) {
    s.uniforms.uStar = uStar;
    s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uStar;\nvoid main() {")
      // Asleep it is smoky violet glass that shows a little sky.
      .replace("float lamp = vFlag.y;", "float lamp = vFlag.y; if (lamp > .9) { float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(vec3(.10, .09, .22) * (.35 + l), diffuseColor.rgb * 1.5, uStar); lamp *= .12 + .88 * uStar; }");
  } });
  const mesh = new Mesh(geometryOf("topstar"), material); mesh.name = "topstar";
  return { mesh, set: (on) => { uStar.value = on; }, dispose: () => material.dispose() };
}

// ---------------------------------------------------------------- where the branches lie

export type Lying = { name: "branch0" | "branch1" | "branch2"; at: Matrix4 };
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
/**
 * Branches in rows around the top, tips away from it, each row over the next one like tiles.
 * `clear`: round places without branches (unit direction, metres). `radius`: of the globe. `rich` 1 for all, less for wider rows.
 */
export function crownRows(top: Vector3, clear: { dir: Vector3; r: number }[], radius: number, rich = 1): Lying[] {
  const out: Lying[] = [], side = new Vector3(0, 0, 1).cross(top).lengthSq() > 0.01 ? new Vector3(0, 0, 1).cross(top).normalize() : new Vector3(1, 0, 0), front = new Vector3().crossVectors(top, side), up = new Vector3(), away = new Vector3(), mid = new Vector3(), step = 3.0 / Math.sqrt(rich);
  for (let row = 0, way = 3.4; way < radius * Math.PI - 5; row++, way += step) {
    const a = way / radius, n = Math.max(5, Math.round((2 * Math.PI * Math.sin(a + 0.13) * radius) / (3.35 / Math.sqrt(rich))));
    for (let i = 0; i < n; i++) {
      const seed = row * 97 + i, b = ((i + (row % 2) * 0.5 + (rnd(seed) - 0.5) * 0.22) / n) * Math.PI * 2, flat = mid.copy(front).multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b));
      up.copy(top).multiplyScalar(Math.cos(a)).addScaledVector(flat, Math.sin(a)); away.copy(flat).multiplyScalar(Math.cos(a)).addScaledVector(top, -Math.sin(a));
      const heart = up.clone().multiplyScalar(radius).addScaledVector(away, 2.2).normalize(); if (clear.some((c) => heart.angleTo(c.dir) * radius < c.r + 1.9)) continue;
      const at = new Matrix4().makeBasis(new Vector3().crossVectors(up, away), up, away), size = 0.92 + 0.2 * rnd(seed + 41); at.multiply(new Matrix4().makeRotationY((rnd(seed + 7) - 0.5) * 0.3)).scale(new Vector3(size, size, size)).setPosition(up.x * (radius - 0.06), up.y * (radius - 0.06), up.z * (radius - 0.06));
      out.push({ name: `branch${Math.floor(rnd(seed + 3) * 2.999)}` as Lying["name"], at });
    }
  }
  return out;
}

// ---------------------------------------------------------------- lights

/**
 * A soft light around every lamp. One draw call. `places`: x, y, z in the world. They twinkle, each in its own time.
 * `power` 0 to 1 is for the evening when the lamps go out and on again.
 */
export function createTreeLights(places: ArrayLike<number>, tier: Tier): { points: Points; power: { value: number }; dispose(): void } {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(places instanceof Float32Array ? places : Float32Array.from(places), 3));
  const power = { value: 1 }, material = new ShaderMaterial({
    uniforms: { ...look, ...treeLampLook, uPower: power }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${SHADE} ${TREE_LAMPS} varying vec3 vC; uniform float uPower;
      void main() {
        vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float r = shHash(position * 3.1), far = -m.z, twinkle = .72 + .28 * sin(uTime * (1.1 + 2.2 * r) + r * 40.);
        vec3 up = upAt(position), v = normalize(cameraPosition - position); gl_Position = projectionMatrix * (m + viewMatrix * vec4(up * .05 + v * .10, 0.)); float seen = smoothstep(-.15, .15, dot(up, v) + .5 * max(length(position) - 17.6, 0.)), edge = 1. - smoothstep(.05, .40, dot(up, v));
        vC = (r < .80 ? vec3(1.0, .56, .10) : r < .95 ? vec3(1.0, .76, .36) : vec3(1.0, .42, .30)) * (twinkle * uPower * treeLampsAt(position) * seen * ${tier === "low" ? "1.15" : ".66"} * smoothstep(70., 25., far) * (1. + ${tier === "low" ? ".10" : ".35"} * edge));
        gl_PointSize = clamp(projectionMatrix[1][1] * ${tier === "low" ? ".40" : ".46"} / (uPixel.y * far), 2., ${tier === "low" ? "34." : "60."}) * (.8 + .4 * r) * (1. + .30 * edge);
      }`,
    fragmentShader: `varying vec3 vC; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; float k = 1. - d; gl_FragColor = vec4(vC * (k * k * k * .42) + (${tier === "low" ? "vC * vec3(1.08, 1.08, .30) + vec3(.05, .07, .0) * length(vC)" : "vC * 1.9 + vec3(.30, .20, .05) * length(vC)"}) * smoothstep(${tier === "low" ? ".085, .040" : ".050, .024"}, d), ${tier === "low" ? "smoothstep(.085, .040, d) * min(length(vC) * 1.5, .9)" : "0."}); }`,
  });
  const points = new Points(g, material); points.name = "tree lights"; points.frustumCulled = false; points.renderOrder = 4;
  return { points, power, dispose: () => { g.dispose(); material.dispose(); } };
}

/** All lamps of these models, in the world. `every` 2 takes only each second one. */
export function lampsOf(list: { name: string; at: Matrix4 }[], every = 1): Float32Array {
  const out: number[] = [], p = new Vector3(); let k = 0;
  for (const { name, at } of list) { const l = LAMPS[name] ?? []; for (let i = 0; i < l.length; i += 3) if (k++ % every === 0) { p.set(l[i], l[i + 1], l[i + 2]).applyMatrix4(at); out.push(p.x, p.y, p.z); } }
  return Float32Array.from(out);
}

// ---------------------------------------------------------------- mirror balls

/** The false flame: cool silver, no smoke. The same in the balls and in the wall of the room inside. `f`: x -1 to 1, y 0 at its foot and 1 at its tip. `e` is over 0 inside of it. Needs SHADE (uNoise, uTime). */
export const COOL_FLAME = /* glsl */ `
vec4 coolFlame(vec2 f, float seed, out float e) {
  vec4 w1 = texture2D(uNoise, vec2(f.x * .30 + seed, f.y * .34 - uTime * .42)), w2 = texture2D(uNoise, vec2(f.x * .7 - seed, f.y * .75 - uTime * .85)); float yy = clamp(f.y, 0., 1.);
  f.x += ((w1.r - .5) * 1.15 + (w2.g - .5) * .45) * yy * yy; float wide = 1.55 * pow(1. - yy, .85) * sqrt(yy * .8 + .10); e = (wide - abs(f.x)) * step(-.06, f.y) * step(f.y, 1.) + (w2.r - .5) * .22 * yy;
  float inner = smoothstep(.22, .42, e - yy * .25), core = smoothstep(.50, .70, e - yy * .55); return vec4(mix(mix(vec3(.20, .34, .74), vec3(.55, .74, 1.05), inner), vec3(1.05, 1.18, 1.32), core), smoothstep(.0, .10, e));
}`;

/**
 * Balls of silver glass in one draw call. The picture in them is drawn, not mirrored: night, an edge of snow, a few lamps, the rocket, and a flame of cool silver.
 *   set(i, on, wash, bend)   on: how strong the false flame is. wash: water runs down, at 1 the glass is empty. bend: the picture trembles.
 *   put(i, at, radius)       the middle of the ball, in the world
 */
export function createMirrors(count: number, tier: Tier): { mesh: InstancedMesh; put(i: number, at: Vector3, radius: number): void; set(i: number, on: number, wash?: number, bend?: number): void; dispose(): void } {
  const g = new SphereGeometry(1, tier === "low" ? 24 : 40, tier === "low" ? 14 : 28), state = new InstancedBufferAttribute(new Float32Array(count * 4), 4); state.setUsage(DynamicDrawUsage); g.setAttribute("aState", state);
  const material = new ShaderMaterial({ uniforms: { ...look }, dithering: true,
    vertexShader: "attribute vec4 aState; varying vec3 vW, vN, vMid; varying vec4 vState; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vMid = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vN = w.xyz - vMid; vState = aState; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${COOL_FLAME} varying vec3 vW, vN, vMid; varying vec4 vState;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), up = upAt(vMid), eye = normalize(cameraPosition - vMid), side = normalize(cross(up, eye)), high = cross(eye, side); vec2 q = vec2(dot(n, side), dot(n, high));
        float on = vState.x, wash = vState.y, bend = vState.z, seed = vState.w, line = texture2D(uNoise, vec2(q.x * .35 + seed, .3)).r, gone = wash <= 0. ? 0. : smoothstep(-.10, .10, q.y - 1.25 + 2.7 * wash + (line - .5) * .9);
        // Water runs down in cords and bends all that is in the glass.
        float cord = (texture2D(uNoise, vec2(q.x * 1.6 + seed, q.y * .16 + uTime * .22)).g - .5) * gone * (1. - smoothstep(1.2, 1.7, wash)); q.x += cord * .22 + bend * (.095 * sin(q.y * 8.5 + uTime * 11.) + .03 * sin(q.y * 21. - uTime * 17.)); q *= 1. - .16 * bend * sin(uTime * 7.3); n = normalize(n + side * cord * .5);
        vec3 r = reflect(-v, n); float h = dot(r, up); vec3 flat_ = r - up * h; float az = atan(dot(flat_, side), dot(flat_, eye));
        // Calm on purpose, because the flame is the message: night above, one dusky slope, a few lamps on it, and a soft edge of snow at the bottom.
        float hills = .07 + .035 * sin(az * 2. + seed * 9.) + .015 * sin(az * 5. + seed * 4.), land = smoothstep(hills, hills - .05, h);
        vec3 c = mix(vec3(.26, .24, .56), vec3(.020, .026, .10), smoothstep(.0, .65, h)); c = mix(c, mix(vec3(.40, .17, .38), vec3(.13, .05, .18), smoothstep(-.02, -.80, h)), land);
        float cell = az * 2.6 + seed * 5., k = shHash(vec3(floor(cell), seed, 2.)); vec2 o = vec2(fract(cell) - .5 - (k - .5) * .5, (h + .03 + .16 * fract(k * 7.)) * 4.5); c += vec3(1.5, .95, .42) * exp(-dot(o, o) * 75.) * step(.22, k) * 1.4;
        float rim = -.60 + .035 * sin(q.x * 4.5 + seed * 20.) + .10 * q.x * q.x, deep = rim - q.y; c = mix(c, mix(vec3(.66, .74, 1.02), vec3(.26, .30, .62), smoothstep(.0, .38, deep)), smoothstep(-.045, .045, deep));
        float l = dot(c, vec3(.3, .5, .2)); c = mix(vec3(l) * vec3(.94, .99, 1.12), c, .80) * 1.10;
        // The picture. A wide lens: small in the middle, squeezed at the rim.
        vec2 p = q * (1. + .45 * dot(q, q)); float show = 1. - gone;
        {
          vec2 b = (p - vec2(-.52, .16)) / .30; float y = b.y, body = .46 * sqrt(max(0., 1. - (y * .92) * (y * .92))) * smoothstep(-1.02, -.55, y + .25); float d = abs(b.x) - body, legs = abs(abs(b.x) - .34 - .22 * (-.45 - y)) - .06;
          vec3 paint = mix(vec3(.72, .76, .84), vec3(.30, .58, .82), step(.42, y)); paint = mix(paint, vec3(.62, .18, .26), step(abs(y - .38), .07)); paint = mix(paint, vec3(.95, .82, .45), step(length(b - vec2(.0, .06)), .17)); paint *= .72 + .5 * smoothstep(.3, -.4, b.x);
          float a = max(smoothstep(.04, -.04, d) * step(abs(y), 1.08), smoothstep(.03, -.03, legs) * step(-1.05, y) * step(y, -.42)); c = mix(c, paint, a * show * .92);
        }
        if (on > .01) {
          float e; vec4 flame = coolFlame((p - vec2(.16, -.62)) / vec2(.56, 1.30 * (.55 + .45 * on)), seed, e);
          c *= 1. - .55 * on * show * smoothstep(-.35, .05, e) * (1. - flame.a) * step(-.62, p.y); c = mix(c, flame.rgb * (.86 + .14 * on), flame.a * on * show); c += vec3(.10, .16, .30) * on * show * exp(-dot(p - vec2(.10, -.05), p - vec2(.10, -.05)) * 3.2) * (1. - flame.a);
        }
        float f = 1. - clamp(dot(n, v), 0., 1.), f3 = f * f * f; c *= 1. - .45 * smoothstep(.40, .80, f); c = mix(c, vec3(.74, .80, 1.05), f3 * f * .9);
        // Glass over all: the moon in it, a window of light, and the fire beside it as a warm spark on the rim.
        float shine = max(dot(r, sunAt(vMid)), 0.); shine *= shine; shine *= shine; shine *= shine; shine *= shine; c += vec3(1.5, 1.5, 1.7) * smoothstep(.45, .75, shine) + vec3(.22, .24, .32) * shine; c += vec3(.75, .85, 1.1) * max(cord, 0.) * 1.6;
        c += min(spotLight(vW, n), vec3(1.2)) * (.05 + .55 * f3);
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }` });
  const mesh = new InstancedMesh(g, material, count), m = new Matrix4(); mesh.name = "mirrors"; mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); state.setXYZW(i, 1, 0, 0, i * 0.37 + 0.1); }
  return {
    mesh, put(i, at, radius) { mesh.setMatrixAt(i, m.compose(at, new Quaternion(), new Vector3(radius, radius, radius))); mesh.instanceMatrix.needsUpdate = true; },
    set(i, on, wash = 0, bend = 0) { state.setXYZ(i, on, wash, bend); state.needsUpdate = true; }, dispose: () => { g.dispose(); material.dispose(); mesh.dispose(); },
  };
}

/**
 * The smoke over the cap of the real ball. The dark smoke of the other planets cannot be seen in a black sky, so this one is pale and lit from below.
 * Put the mesh at the top of the cap, with its y away from the ground. It turns to the eye by itself. `set`: 0 none, 1 all.
 */
export function createCapSmoke(): { mesh: Mesh; set(much: number): void; dispose(): void } {
  const uMuch = { value: 1 }, g = new PlaneGeometry(2.4, 5.2, 1, 6).translate(0, 2.4, 0), material = new ShaderMaterial({ uniforms: { ...look, uMuch }, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: "varying vec2 vP; varying vec3 vW; void main() { vec3 at = modelMatrix[3].xyz, up = normalize(modelMatrix[1].xyz), side = normalize(cross(up, cameraPosition - at)); vec4 w = vec4(at + side * position.x + up * position.y, 1.); vW = w.xyz; vP = vec2(position.x / 1.2, (position.y + .2) / 5.2); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vP; varying vec3 vW; uniform float uMuch;
      void main() {
        float y = vP.y, t = uTime; vec4 a = texture2D(uNoise, vec2(vP.x * .22, y * .42 - t * .13)), b = texture2D(uNoise, vec2(vP.x * .55 + .3, y * 1.05 - t * .24));
        float x = vP.x + .26 * y * sin(y * 5.5 - t * 1.5) + (a.r - .5) * .9 * y, wide = .15 + .62 * y, body = 1. - abs(x) / wide, d = smoothstep(.0, .55, body + (b.r - .5) * .9 * (.35 + y)) * smoothstep(1., .55, y + (a.g - .5) * .4) * smoothstep(-.01, .04, y) * uMuch;
        if (d < .01) discard; float light = smoothstep(-.7, .6, x / wide + (b.g - .5) * 1.2), foot = exp(-y * 7.);
        vec3 c = mix(vec3(.13, .10, .22), vec3(.50, .42, .60), light) + vec3(1.9, .60, .12) * foot; gl_FragColor = shadeBlend(vec4(c * d * .88, d * .88), vW);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new Mesh(g, material); mesh.name = "cap smoke"; mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, set: (much) => { uMuch.value = much; mesh.visible = much > 0.01; }, dispose: () => { g.dispose(); material.dispose(); } };
}
