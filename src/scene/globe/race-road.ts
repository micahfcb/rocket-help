/**
 * The road of the race planet: one closed ribbon from `roadAt`, painted in its shader. Gray asphalt that the sun bleached, red and white kerbs painted by hand,
 * long skid marks before the lights, a stop line for each light, and sand that the wind blows over the edges. One draw call.
 */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector3, type WebGLCubeRenderTarget } from "three";
import type { Dir, PlaceDef, Tier } from "../../contract.ts";
import { ahead, lapOf, roadAt } from "../../sim/track.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { DESERT } from "./race-air.ts";
import { SNAKES } from "./race-ground.ts";
import { drawnRadius } from "./shape.ts";

/** Metres of road over the ground: everything that drives stands this much higher. */
export const ROAD_UP = 0.05;
/** The cross-section from the left of the cars to their right: metres from the middle, height. The outer rows lie in the sand. */
const CUT: [number, number][] = [[-1.92, -0.16], [-1.70, 0.05], [-1.34, 0.10], [-1.30, 0.035], [0, ROAD_UP + 0.015], [1.30, 0.035], [1.34, 0.10], [1.70, 0.05], [1.92, -0.16]];
/** Metres before a light at which the cars stop, as in sim/drive.ts, and where the front of a car is then. */
const LINE = 2.4, FRONT = 1.35;

/** The finish line with its chequers: between the looping and the first light, in the first view. */
export const finishAt = (place: PlaceDef) => place.track!.lights[0] - 6.4;

export function createRoad(place: PlaceDef, painted: { colour: WebGLCubeRenderTarget }, tier: Tier): Mesh<BufferGeometry, ShaderMaterial> {
  const k = place.track!, lap = lapOf(k), n = tier === "low" ? 250 : 340, row = CUT.length, position = new Float32Array((n + 1) * row * 3), normal = new Float32Array((n + 1) * row * 3), about = new Float32Array((n + 1) * row * 4), index = new Uint16Array(n * (row - 1) * 6), p = new Vector3(), u = new Vector3(), way = new Vector3(), side = new Vector3();
  for (let i = 0; i <= n; i++) {
    const m = (i / n) * lap, r = roadAt(place, m); way.set(...r.way); side.crossVectors(new Vector3(...r.dir), way).negate(); // to the right of the cars
    // Black rubber: before each light, and thin in some bends.
    const brake = Math.max(...k.lights.map((l) => { const d = ahead(k, m, l - LINE + 0.6); return d < 12 ? Math.min(1, (12 - d) / 7) : 0; })), bend = Math.max(0, Math.sin(m * 0.127 + 1)) * 0.55;
    CUT.forEach(([x, y], c) => {
      const at = i * row + c; u.set(...r.dir).multiplyScalar(17).addScaledVector(side, x).normalize(); const d = u.toArray() as Dir; p.copy(u).multiplyScalar(drawnRadius(place, d) + y).toArray(position, at * 3);
      const lean = c === 1 || c === 0 ? -0.35 : c >= row - 2 ? 0.35 : 0; u.addScaledVector(side, lean).normalize().toArray(normal, at * 3); about.set([x, m, Math.max(brake, bend), 0], at * 4);
    });
  }
  for (let i = 0, q = 0; i < n; i++) for (let c = 0; c < row - 1; c++) { const a = i * row + c, b = a + 1, d = a + row, e = d + 1; index.set([a, b, d, b, e, d], q); q += 6; }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("aAbout", new BufferAttribute(about, 4)); g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere();
  groundUniforms.uColour.value = painted.colour.texture;
  const stops = [...k.lights.map((l) => l - LINE + FRONT), finishAt(place)];
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, uStops: { value: stops } }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {}, /* The coarse ball of a weak tablet would cut teeth into the kerbs. */ polygonOffset: true, polygonOffsetFactor: tier === "low" ? -2 : -0.5, polygonOffsetUnits: tier === "low" ? -40 : -4,
    vertexShader: `${SHADE} attribute vec4 aAbout; varying vec3 vW, vN, vSun, vSunC; varying vec4 vA; varying float vParty; void main() { vA = aAbout; vW = position; vN = normal; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${DESERT} ${SNAKES}
      uniform samplerCube uColour; uniform float uStops[4]; varying vec3 vW, vN, vSun, vSunC; varying vec4 vA; varying float vParty;
      /** A painted bar from 0 to w, with a worn edge. */
      float bar(float x, float w, float soft) { return smoothstep(-soft, soft, x) * smoothstep(w + soft, w - soft, x); }
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), x = vA.x, m = vA.y, off = abs(x); vec3 view = toEye / dist, sun = normalize(vSun);
        // x and metres are straight here, so a flat picture of the noise fits. b is fine, a is broad.
        vec4 paint = textureCube(uColour, u), b = texture2D(uNoise, vec2(x * .23, m * .23)), a = texture2D(uNoise, vec2(x * .035 + .3, m * .037)); float soft = .012 + dist * .0016, worn = b.g * .6 + a.g * .4;
        // Asphalt: warm dark gray, bleached where the wheels run, with stones in it, patches of new tar and a few cracks.
        vec3 c = mix(vec3(.062, .062, .072), vec3(.112, .109, .116), smoothstep(.35, .70, a.r)); c *= .78 + .44 * b.r; float wheel = exp(-pow((off - .72) * 3.6, 2.)); c = mix(c, c * 1.22, wheel * .6);
        float tar = smoothstep(.60, .63, a.b + (b.g - .5) * .05); c = mix(c, vec3(.030, .029, .034) * (.8 + .4 * b.r), tar * .75); float crack = smoothstep(.020, .006, abs(b.b - .5)) * smoothstep(.52, .62, a.g); c *= 1. - .6 * crack;
        // Rubber: a dark line in the middle of the bends, and double black marks before the lights that wobble and end hard.
        float sway = .10 * sin(m * .55) + .05 * sin(m * 1.7), mark = min(abs(x - .36 - sway), min(abs(x + .40 - sway), min(abs(x - .66 - sway * 2.2), abs(x + .74 + sway * 1.5)))); float rubber = smoothstep(.125, .055, mark + (b.g - .5) * .05) * smoothstep(.02, .55, vA.z) * smoothstep(.25, .50, b.r + vA.z * .32); c = mix(c, vec3(.016, .013, .013), rubber * .88);
        // White paint: dashes in the middle, a thick stop line for each light, and the chequers of the finish.
        float dash = fract(m / 3.2) * 3.2, white = bar(dash, 1.25, soft) * bar(x + .06, .12, soft); for (int i = 0; i < 3; i++) { float s = m - uStops[i]; white = max(white, bar(s + .02 * sin(x * 5.), .34, soft) * step(off, 1.24)); }
        float s = m - uStops[3]; vec2 q = vec2(x, s) / .325; float check = step(.5, fract((floor(q.x) + floor(q.y)) * .5)); vec2 edge = abs(fract(q) - .5); check = mix(check, .5, smoothstep(.5 - soft * 1.6, .5, max(edge.x, edge.y)) * .5); float finish = bar(s, .975, soft) * step(off, 1.28);
        float chips = smoothstep(.30, .46, worn); white *= chips; c = mix(c, vec3(.80, .75, .66) * (.80 + .3 * b.r), white * .92); c = mix(c, mix(vec3(.030, .026, .028), vec3(.84, .79, .70), check) * (.80 + .3 * b.r), finish * mix(.55, .95, chips));
        // Kerbs: blocks of 80 cm, red and white by hand, the edge of the color never straight. Under chips the concrete shows. Black tyre marks run over them.
        float kerb = smoothstep(1.31 - soft * .5, 1.33 + soft * .5, off), block = m / .8 + (b.r - .5) * .16 + (a.r - .5) * .1, tone = smoothstep(.5 - soft * .9, .5 + soft * .9, abs(fract(block * .5) * 2. - 1.)); vec3 red = vec3(.600, .050, .026), pale = vec3(.88, .81, .70), k = mix(red, pale, tone) * (.82 + .30 * b.g);
        k = mix(k, vec3(.40, .33, .26) * (.8 + .4 * b.r), smoothstep(.40, .30, worn) * .85); k = mix(k, vec3(.05, .04, .04), smoothstep(.62, .74, a.b + b.b * .15) * .55); c = mix(c, k, kerb); c *= 1. - .45 * smoothstep(.05, .0, abs(off - 1.315)) * step(dist, 26.);
        // Sand: grains in every hollow, heaps on the edges, and tongues that reach over the road.
        vec3 sandy = vec3(.80, .610, .410) * (.86 + .28 * b.g); float side = x > 0. ? a.g : a.r, reach = mix(1.62, .55, smoothstep(.50, .74, side)), blown = smoothstep(reach - .22, reach + .26, off + (b.g - .5) * .42 + (b.b - .5) * .2); blown = max(blown, smoothstep(.66, .84, a.r * .7 + b.g * .32) * .35); blown *= 1. - .75 * rubber; float sand = clamp(blown * .94 + smoothstep(1.66, 1.80, off + (b.g - .5) * .16), 0., 1.) * mix(1., .55, white * step(off, 1.2)); sand *= mix(1., .62, kerb * (1. - smoothstep(1.62, 1.74, off)));
        c = mix(c, sandy, sand); vec3 e = normalize(cross(vec3(.31, .85, .42), u)), n = normalize(vN + (e * (b.g - .5) + cross(u, e) * (b.r - .5)) * mix(.10, .28, sand) * smoothstep(22., 6., dist));
        float shade = paint.a * rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * shade; vec3 col = c * (vSunC * (lit * .50 + .030) + skyLight(n, u, vParty) * .95);
        #ifndef PLAIN
          vec3 r = reflect(-view, n); float gloss = pow(max(dot(r, sun), 0.), 26.) * (1. - sand); col += vSunC * gloss * .10 * shade * (.4 + b.r);
          float run = snakesAt(vW, u); col = mix(col, vec3(.98, .72, .40) * (vSunC * .16 * mix(.35, 1., shade) + skyLight(u, u, vParty) * .5), run * .16 * smoothstep(1.8, .4, off));
        #endif
        // Hot air over the asphalt: far away and seen flat, the road mirrors the edge of the sky, and the picture trembles.
        float flat1 = max(dot(view, u), 0.), hot = smoothstep(.34, .10, flat1 + .05 * sin(m * 2.1 + uTime * 3.1) * sin(m * .9 - uTime * 2.3)) * smoothstep(9., 17., dist) * (1. - kerb); col = mix(col, desertSky(.05, .5, vParty) * .9, hot * .62 * (1. - sand * .7));
        col += c * spotLight(vW, n) + spotLight(vW, n) * .012 * (1. - sand); gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  mesh.name = "road"; mesh.frustumCulled = false; return mesh;
}
