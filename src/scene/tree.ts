/** The last planet, a gigantic pink fir at night: lamps in the needles, the star on top, mirror balls, and where the branches lie. The shapes come from art/tree.py. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { Tier } from "../contract.ts";
import { changedMaterial, geometryOf, type Change } from "./models.ts";
import { look, SHADE } from "./shade.ts";
import { LAMPS } from "./tree-lamps.ts";

type Shader = Parameters<Change["change"]>[0];

/**
 * Paint that is warm glows: the needles and the snow beside a lamp are painted gold, all else on this planet has more blue than green.
 * So every lamp lights its place without a light and without one more picture. Metal keeps its own shine.
 */
export function lit(s: Shader): void {
  s.fragmentShader = s.fragmentShader.replace("diffuseColor.rgb *= 1. - .75 * lamp;", `diffuseColor.rgb *= 1. - .75 * lamp;
    if (vFlag.x < .1 && lamp < .05) { float warm = smoothstep(.02, .30, tex.g - tex.b); totalEmissiveRadiance += tex.rgb * tex.rgb * vec3(1.5, 1.05, .8) * warm; }`);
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
    uniforms: { ...look, uPower: power }, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: `${SHADE} varying vec3 vC; uniform float uPower;
      void main() {
        vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float r = shHash(position * 3.1), far = -m.z, twinkle = .72 + .28 * sin(uTime * (1.1 + 2.2 * r) + r * 40.);
        vec3 up = upAt(position), v = normalize(cameraPosition - position); gl_Position = projectionMatrix * (m + viewMatrix * vec4(up * .05 + v * .10, 0.)); float seen = smoothstep(-.15, .15, dot(up, v));
        vC = (r < .80 ? vec3(1.0, .50, .13) : r < .93 ? vec3(1.0, .72, .38) : vec3(1.0, .34, .42)) * (twinkle * uPower * seen * ${tier === "low" ? ".95" : ".62"} * smoothstep(70., 25., far));
        gl_PointSize = clamp(projectionMatrix[1][1] * ${tier === "low" ? ".40" : ".46"} / (uPixel.y * far), 2., ${tier === "low" ? "34." : "60."}) * (.8 + .4 * r);
      }`,
    fragmentShader: `varying vec3 vC; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; float k = 1. - d; gl_FragColor = vec4(vC * (k * k * k * .42) + (vC * 1.9 + vec3(.30, .20, .05) * length(vC)) * smoothstep(.045, .020, d), 0.); }`,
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

/**
 * Balls of silver glass in one draw call. The picture in them is drawn, not mirrored: night, snow, rows of lamps, the rocket, and a flame of cool silver.
 *   set(i, on, wash, bend)   on: how strong the false flame is. wash: water runs down, at 1 the glass is empty. bend: the picture trembles.
 *   put(i, at, radius)       the middle of the ball, in the world
 */
export function createMirrors(count: number, tier: Tier): { mesh: InstancedMesh; put(i: number, at: Vector3, radius: number): void; set(i: number, on: number, wash?: number, bend?: number): void; dispose(): void } {
  const g = new SphereGeometry(1, tier === "low" ? 28 : 40, tier === "low" ? 18 : 28), state = new InstancedBufferAttribute(new Float32Array(count * 4), 4); state.setUsage(DynamicDrawUsage); g.setAttribute("aState", state);
  const material = new ShaderMaterial({ uniforms: { ...look }, dithering: true,
    vertexShader: "attribute vec4 aState; varying vec3 vW, vN, vMid; varying vec4 vState; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vMid = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vN = w.xyz - vMid; vState = aState; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW, vN, vMid; varying vec4 vState;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), up = upAt(vMid), eye = normalize(cameraPosition - vMid), side = normalize(cross(up, eye)), high = cross(eye, side); vec2 q = vec2(dot(n, side), dot(n, high));
        float on = vState.x, wash = vState.y, bend = vState.z, seed = vState.w, line = texture2D(uNoise, vec2(q.x * .35 + seed, .3)).r, gone = wash <= 0. ? 0. : smoothstep(-.10, .10, q.y - 1.25 + 2.7 * wash + (line - .5) * .9);
        // Water runs down in cords and bends all that is in the glass.
        float cord = (texture2D(uNoise, vec2(q.x * 1.6 + seed, q.y * .16 + uTime * .22)).g - .5) * gone * (1. - smoothstep(1.2, 1.7, wash)); q.x += cord * .22 + bend * .055 * sin(q.y * 15. + uTime * 13.); n = normalize(n + side * cord * .5);
        vec3 r = reflect(-v, n); float h = dot(r, up); vec3 flat_ = r - up * h; float az = atan(dot(flat_, side), dot(flat_, eye));
        // Night above, rows of pink branches with snow below, smaller and smaller to the horizon. All a little silver.
        vec3 c = mix(vec3(.26, .24, .56), vec3(.020, .026, .10), smoothstep(.0, .65, h)); vec2 plane = vec2(dot(flat_, side), dot(flat_, eye)) / (.16 + max(-h, 0.)) ; float hills = .07 + .13 * texture2D(uNoise, vec2(az * .30 + seed, .7)).r, land = smoothstep(hills, hills - .02, h);
        vec4 rows = texture2D(uNoise, plane * .21 + seed); float lie = smoothstep(.46, .60, rows.g * .6 + rows.b * .45); vec3 crown = mix(vec3(.20, .045, .17), vec3(.62, .22, .44), smoothstep(.30, .62, rows.r)); crown = mix(crown, vec3(.58, .62, .92), lie * .85) * mix(.42, 1., smoothstep(-1., -.12, h)); c = mix(c, crown, land);
        vec2 g = vec2(az * 6., h * 11.), id = floor(g); float k = shHash(vec3(id, seed + 2.)); vec2 o = fract(g) - .5 - (vec2(k, fract(k * 7.)) - .5) * .5; c += vec3(1.5, .95, .42) * (exp(-dot(o, o) * 70.) * step(.30, k) * land * smoothstep(-.75, -.05, h) * 1.3);
        float l = dot(c, vec3(.3, .5, .2)); c = mix(vec3(l) * vec3(.94, .99, 1.12), c, .78) * 1.12;
        // The picture. A wide lens: small in the middle, squeezed at the rim.
        vec2 p = q * (1. + .45 * dot(q, q)); float show = 1. - gone;
        {
          vec2 b = (p - vec2(-.52, .16)) / .30; float y = b.y, body = .46 * sqrt(max(0., 1. - (y * .92) * (y * .92))) * smoothstep(-1.02, -.55, y + .25); float d = abs(b.x) - body, legs = abs(abs(b.x) - .34 - .22 * (-.45 - y)) - .06;
          vec3 paint = mix(vec3(.72, .76, .84), vec3(.30, .58, .82), step(.42, y)); paint = mix(paint, vec3(.62, .18, .26), step(abs(y - .38), .07)); paint = mix(paint, vec3(.95, .82, .45), step(length(b - vec2(.0, .06)), .17)); paint *= .72 + .5 * smoothstep(.3, -.4, b.x);
          float a = max(smoothstep(.04, -.04, d) * step(abs(y), 1.08), smoothstep(.03, -.03, legs) * step(-1.05, y) * step(y, -.42)); c = mix(c, paint, a * show * .92);
        }
        if (on > .01) {
          vec2 f = (p - vec2(.16, -.62)) / vec2(.56, 1.30 * (.55 + .45 * on)); vec4 w1 = texture2D(uNoise, vec2(f.x * .30 + seed, f.y * .34 - uTime * .42)), w2 = texture2D(uNoise, vec2(f.x * .7 - seed, f.y * .75 - uTime * .85)); float yy = clamp(f.y, 0., 1.);
          f.x += ((w1.r - .5) * 1.15 + (w2.g - .5) * .45) * yy * yy; float wide = 1.55 * pow(1. - yy, .85) * sqrt(yy * .8 + .10), e = (wide - abs(f.x)) * step(-.06, f.y) * step(f.y, 1.) + (w2.r - .5) * .22 * yy; float outer = smoothstep(.0, .10, e), inner = smoothstep(.22, .42, e - yy * .25), core = smoothstep(.50, .70, e - yy * .55);
          vec3 flame = mix(vec3(.20, .34, .74), vec3(.55, .74, 1.05), inner); flame = mix(flame, vec3(1.05, 1.18, 1.32), core); c *= 1. - .55 * on * show * smoothstep(-.35, .05, e) * (1. - outer) * step(-.1, f.y); c = mix(c, flame * (.86 + .14 * on), outer * on * show); c += vec3(.10, .16, .30) * on * show * exp(-dot(p - vec2(.10, -.05), p - vec2(.10, -.05)) * 3.2) * (1. - outer);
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
