/**
 * The golden evening over flat places of the autumn planet: the gallery high on the mill, and the clearing of the boot.
 * The sky is the same as over the ball (`FALL`, `WOOD` in autumn-air.ts). `createMistSea` is the mist from which the crowns of the wood look out, far below the gallery.
 * `createDrift` are the leaves in the wind for these places. One draw call. They can also turn into the great gust at the end of the gallery.
 */
import { BackSide, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from "three";
import type { Tier } from "../../contract.ts";
import { seaHero } from "../hero-hole.ts";
import { look, SHADE } from "../shade.ts";
import { FALL, WOOD } from "./autumn-air.ts";
import { FREE, leafShape, LEAF_TINT } from "./autumn-leaves.ts";
import { randomFrom } from "./layout.ts";

const VERTEX = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
/** `sun`: x and z its side, w its height in radians. `dip`: how far below the eye the far wood begins, in radians. */
export function createOpenFall(sun: Vector4, dip: number, low: boolean): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uSunAt: { value: sun }, uDip: { value: dip } }, defines: low ? { PLAIN: 1 } : {}, side: BackSide, transparent: true, depthWrite: false, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${FALL} ${WOOD} varying vec3 vW; uniform vec4 uSunAt; uniform float uDip;
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = vec3(0., 1., 0.), way = normalize(vec3(uSunAt.x, 0., uSunAt.z)), across = cross(up, way), flat1 = normalize(vec3(rd.x, 0., rd.z) + 1e-4);
        float e = asin(clamp(rd.y, -1., 1.)), high = e + uDip, h0 = max(high, 0.), s1 = .5 + .5 * dot(flat1, way), around = atan(dot(flat1, across), dot(flat1, way)); vec3 c = fallSky(rd, up, way, high * 1.25, 0.);
        vec4 veil = texture2D(uNoise, vec2(dot(rd, across) * .30 + uTime * .0014, high * 1.5 + dot(rd, way) * .12)); float body = smoothstep(.46, .80, veil.r * .8 + veil.g * .26) * smoothstep(.08, .26, high) * smoothstep(1.05, .45, high); c = mix(c, mix(vec3(.26, .31, .29), vec3(1.10, .56, .33), pow(s1, 4.)), body * .55);
        { vec3 m = normalize(way * cos(uSunAt.w) + up * sin(uSunAt.w)); float r = acos(clamp(dot(rd, m), -1., 1.)) / .060; c += vec3(1.05, .62, .24) * exp(-r * .62) * .34 + vec3(.72, .40, .14) * exp(-r * .21) * .16; c = mix(c, vec3(1.30, .80, .34), smoothstep(1.05, .93, r)); }
        vec3 mist = fallSky(rd, up, way, .02, 0.);
        // Farther away than single trees: the soft edge of one long wood.
        { float x = around * 1.6, edge = .030 + .030 * texture2D(uNoise, vec2(x * .21, .37)).r + .016 * texture2D(uNoise, vec2(x * 1.3, .71)).g; c = mix(c, mist * vec3(.80, .78, .80), smoothstep(.006, -.004, h0 - edge) * smoothstep(.004, .040, h0) * .75); }
        vec2 w2 = rowAt(around, h0 + .010, .036, .115, 7.); c = mix(c, mix(mist, mix(vec3(.105, .165, .165), vec3(.30, .165, .085), pow(s1, 9.)), .26 + .22 * w2.y), w2.x * .70 * smoothstep(.0, .05, h0));
        #ifndef PLAIN
          vec2 w1 = rowAt(around + 1.7, h0 + .025, .058, .165, 23.); c = mix(c, mix(mist, mix(vec3(.062, .100, .102), vec3(.23, .105, .045), pow(s1, 9.)), .36 + .32 * w1.y), w1.x * .80 * smoothstep(.0, .07, h0));
        #endif
        c = mix(c, mist * 1.06, exp(-h0 * h0 * 260.) * .85);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.renderOrder = -50; m.frustumCulled = false; return m;
}

/** Mist between the trunks, seen from above: gold toward the sun, blue-green away from it, in slow soft waves. */
export function createMistSea(level: number, middle: number, sun: Vector4): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(new PlaneGeometry(340, 340).rotateX(-Math.PI / 2).translate(0, level, middle), new ShaderMaterial({
    uniforms: { ...look, uSunAt: { value: sun } }, dithering: true, vertexShader: VERTEX,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${FALL} varying vec3 vW; uniform vec4 uSunAt;
      void main() {
        vec3 to = vW - cameraPosition, up = vec3(0., 1., 0.), way = normalize(vec3(uSunAt.x, 0., uSunAt.z)); float dist = length(to); vec3 rd = to / dist, flat1 = normalize(vec3(rd.x, 0., rd.z) + 1e-4); float s = pow(.5 + .5 * dot(flat1, way), 6.);
        vec2 q = vW.xz + uTime * vec2(.30, .12); vec4 a = texture2D(uNoise, q * .011), b = texture2D(uNoise, q * .034 + a.rg * .12); float puff = smoothstep(.25, .85, a.r * .6 + b.g * .5), edge = clamp((texture2D(uNoise, (q + way.xz * 2.4) * .034 + a.rg * .12).g - b.g) * 2.4 + .5, 0., 1.);
        vec3 c = mix(mix(uMistColor * .62, uMistColor * 1.25, puff), mix(uMistMoon * .62, uMistMoon * 1.35, puff), s) * mix(.82, 1.22, edge) + vec3(.16, .10, .04) * edge * puff;
        c = mix(c, fallSky(rd, up, way, .02, 0.) * 1.06, smoothstep(24., 120., dist)); gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.frustumCulled = false; m.renderOrder = -40; return m;
}

const DRIFT: Record<Tier, number> = { low: 420, mid: 900, high: 1500 }, CLEAR = 3;
export type Drifting = { mesh: Mesh; /** Leaves that turn around `at` and rise. `power` 0 to 1. */ swirl(at: Vector3, power: number, dt: number): void; /** How strong the wind is, 1 is a breeze. */ step(dt: number, wind: number): void; /** Up to three places that stay free: x, y, z, radius. */ clear: Vector4[]; dispose(): void };
/** `box`: the size of the air that they fill, around `middle`. `way`: metres per second. */
export function createDrift(tier: Tier, middle: Vector3, box: Vector3, way: Vector3, large = 1): Drifting {
  const n = DRIFT[tier], rnd = randomFrom(505), home = new Float32Array(n * 4), kind = new Float32Array(n); for (let i = 0; i < n; i++) { home.set([rnd(), rnd() * rnd() * 0.5 + rnd() * 0.5, rnd(), rnd()], i * 4); kind[i] = rnd(); }
  const shape = new InstancedBufferGeometry(); leafShape(shape); shape.setAttribute("aHome", new InstancedBufferAttribute(home, 4)); shape.setAttribute("aKind", new InstancedBufferAttribute(kind, 1)); shape.instanceCount = n;
  const clear = Array.from({ length: CLEAR }, () => new Vector4()), blown = new Vector3(), pull = new Vector4(), u = { uMiddle: { value: middle }, uBox: { value: box }, uWay: { value: way.clone().normalize() }, uBlown: { value: blown }, uSwirl: { value: pull }, uSwirlAt: { value: new Vector3() }, uClear: { value: clear }, uSeaHero: seaHero, uLarge: { value: (tier === "low" ? 0.36 : tier === "mid" ? 0.29 : 0.25) * large } };
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...u }, side: DoubleSide, dithering: true,
    vertexShader: `${SHADE} ${FREE} attribute vec4 aHome; attribute float aKind; uniform vec3 uMiddle, uBox, uWay, uBlown, uSwirlAt; uniform vec4 uSwirl, uClear[${CLEAR}], uSeaHero; uniform float uLarge; varying vec3 vC, vW;
      void main() {
        float seed = aHome.w, t = uTime * (.7 + .6 * seed) + seed * 40., size = uLarge * (.65 + .8 * aKind), fast = .75 + .5 * seed; vec3 k = fract(aHome.xyz + uBlown * fast / uBox), up = vec3(0., 1., 0.), across = normalize(cross(up, uWay));
        vec3 at = uMiddle + (k - .5) * uBox + across * .5 * sin(t * .9) + up * (.4 * sin(t * .8 + seed * 20.) + .3 * sin(k.x * 12. + uTime)), way = normalize(uWay + up * .35 * cos(t * .8 + seed * 20.) + across * .4 * cos(t * .9)); vec3 rim = smoothstep(vec3(0.), vec3(.08), k) * smoothstep(vec3(1.), vec3(.92), k); size *= rim.x * rim.z * rim.y;
        // The gust: all of them turn around the mill and rise, one after the other.
        float g = smoothstep(seed * .45, seed * .45 + .5, uSwirl.x);
        if (g > 0.) { float r = 2.8 + 11. * aHome.z * (.8 + .4 * sin(t)), a = aHome.x * 6.283 + uSwirl.y * (1.7 - r * .075), rise = fract(aHome.y + aKind + uSwirl.z * (.6 + .7 * aKind)); vec3 round1 = uSwirlAt + vec3(sin(a) * r, rise * 27. - 2., cos(a) * r); at = mix(at, round1, g); way = normalize(mix(way, vec3(cos(a), .55, -sin(a)), g)); size = mix(size, uLarge * (.8 + .9 * aKind) * smoothstep(0., .1, rise) * smoothstep(1., .85, rise), g); }
        { float d = distance(at, cameraPosition); size = min(size, d * .036) * smoothstep(3., 6., d); size *= mix(1., free(at, uSeaHero.xyz, 1.9), uSeaHero.w); for (int i = 0; i < ${CLEAR}; i++) if (uClear[i].w > .05) size *= free(at, uClear[i].xyz, uClear[i].w); if (size < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } }
        vec3 side = normalize(cross(way, up)), top = cross(side, way); float roll = t * (aKind > .5 ? 3.2 : -2.7), c1 = cos(roll), s1 = sin(roll); vec3 p = position * vec3(1., 1., 1.25) * size, x = side * c1 + top * s1, y = top * c1 - side * s1; vW = at + x * p.x + y * p.y + way * p.z;
        ${LEAF_TINT} vC += tint * g * vec3(.55, .40, .16); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vC, vW;
      void main() { gl_FragColor = vec4(shadeFinish(vC, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.name = "drifting leaves";
  return {
    mesh, clear,
    step(dt, wind) { blown.addScaledVector(way, dt * wind); for (const k of ["x", "y", "z"] as const) blown[k] %= box[k] * 400; },
    swirl(at, power, dt) { u.uSwirlAt.value.copy(at); pull.x = power * 1.0; if (power > 0) { pull.y += dt * (2.2 + 2.2 * power); pull.z += dt * 0.42; } },
    dispose() { shape.dispose(); (mesh.material as ShaderMaterial).dispose(); },
  };
}
