/**
 * The large far thing beside the first half of the climb. Every planet has its own: a giant with a ring, two worlds side by side, a galaxy, or a comet. Side, size, tilt and colours change too,
 * so that no two climbs begin with the same picture. It stands on the other side than the sleepy monster, and the burning planet stands across from it. After each loss everything changes sides, as the rules mirror the climb.
 */
import { AddEquation, Color, CustomBlending, DoubleSide, Group, Mesh, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RingGeometry, ShaderMaterial, SphereGeometry, Vector2, type BufferGeometry, type Material } from "three";
import type { PlaceId, Tier } from "../contract.ts";
import { finish, look, SHADE } from "./shade.ts";

/** Metres beside the path, part of the climb where it stands, metres behind the path, size. */
type Seat = { side: -1 | 1; x: number; at: number; z: number; size: number; /** x and z lean, in radians. */ tilt: [number, number] };
type Looks =
  | { kind: "ring"; bands: [string, string, string]; ring: [string, string]; /** Inner and outer edge, 1 is the ball. */ reach: [number, number] }
  | { kind: "twin"; bands: [string, string, string]; small: [string, string, string] }
  | { kind: "galaxy"; heart: string; arms: string; rims: string; turns: number }
  | { kind: "comet"; heart: string; dust: string; gas: string };
type Giant = Seat & Looks;

const GIANTS: Record<PlaceId, Giant> = {
  pink: { side: -1, x: 50, at: 0.36, z: -52, size: 19, tilt: [0.5, 0.42], kind: "ring", bands: ["#5a8cc4", "#e8dccc", "#e2958e"], ring: ["#ac95bc", "#ffe8cc"], reach: [1.35, 2.15] },
  ice: { side: 1, x: 47, at: 0.36, z: -58, size: 40, tilt: [0.5, -0.62], kind: "galaxy", heart: "#fff0d8", arms: "#6fe8f0", rims: "#5a8cff", turns: 2.5 },
  red: { side: -1, x: 60, at: 0.35, z: -58, size: 24, tilt: [0.15, -0.62], kind: "ring", bands: ["#b4482c", "#f0b070", "#7c2440"], ring: ["#c07a4a", "#ffd8a0"], reach: [1.22, 1.62] },
  green: { side: 1, x: 62, at: 0.35, z: -52, size: 46, tilt: [0, 0.55], kind: "comet", heart: "#f2ffe8", dust: "#e8ffc0", gas: "#38e8a0" },
  orange: { side: -1, x: 46, at: 0.34, z: -50, size: 18, tilt: [0.3, 0.2], kind: "twin", bands: ["#2c8f9c", "#e8f0c8", "#f09a50"], small: ["#e87848", "#ffd890", "#8c3454"] },
  honey: { side: 1, x: 49, at: 0.355, z: -52, size: 15, tilt: [1.05, 0.30], kind: "ring", bands: ["#7a4cb0", "#f0c0e0", "#4a2c84"], ring: ["#e09a30", "#fff0a8"], reach: [1.4, 2.6] },
  sea: { side: -1, x: 46, at: 0.36, z: -58, size: 36, tilt: [0.55, 0.5], kind: "galaxy", heart: "#ffffff", arms: "#a8dcff", rims: "#ff9ad8", turns: 1.5 },
  autumn: { side: 1, x: 50, at: 0.36, z: -54, size: 21, tilt: [0.4, -0.3], kind: "twin", bands: ["#3c7a6c", "#d8d4a0", "#98502c"], small: ["#d8c89c", "#fff4d8", "#a88468"] },
  farm: { side: -1, x: 70, at: 0.335, z: -52, size: 48, tilt: [0, 0.30], kind: "comet", heart: "#fffbe8", dust: "#ffc070", gas: "#58b0ff" },
  race: { side: 1, x: 51, at: 0.36, z: -54, size: 20, tilt: [0.35, -0.85], kind: "ring", bands: ["#c42c30", "#f4ece0", "#401c2c"], ring: ["#6c7c94", "#f4f8ff"], reach: [1.3, 2.0] },
  tree: { side: -1, x: 45, at: 0.36, z: -56, size: 36, tilt: [0.85, 0.35], kind: "galaxy", heart: "#fff0c0", arms: "#ff8ad0", rims: "#7cf0c8", turns: 3 },
};
/** -1 left, 1 right. A lost try is followed by a mirrored one. */
export const giantSide = (place: PlaceId, losses: number) => (losses % 2 ? -GIANTS[place].side : GIANTS[place].side);

const WORLD = `varying vec3 vO, vWay;
    float seen(vec3 p, float k) { vec3 w = pow(abs(normalize(p)), vec3(6.)); w /= w.x + w.y + w.z; vec4 x = texture2D(uNoise, p.zy * k), y = texture2D(uNoise, p.xz * k + .4), z = texture2D(uNoise, p.xy * k + .7); vec4 n = x * w.x + y * w.y + z * w.z; return n.r * .65 + n.g * .35; }
    float pits(vec3 p, float k) { vec3 w = pow(abs(normalize(p)), vec3(6.)); w /= w.x + w.y + w.z; return texture2D(uNoise, p.zy * k).b * w.x + texture2D(uNoise, p.xz * k + .4).b * w.y + texture2D(uNoise, p.xy * k + .7).b * w.z; }`;
/** A far world with its own light at the side, so that it is half in shade. `paint` writes `diffuseColor` and `relief`, and may read three colours. */
export function world(name: string, paint: string, colors: string[] = []): MeshLambertMaterial {
  const bands = { value: colors.map((c) => new Color(c)) };
  return finish(new MeshLambertMaterial(), { rim: 1.1, extra: { name, change(s) {
    if (colors.length) s.uniforms.uBand = bands;
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vO, vWay;\nvoid main() { vO = position; vWay = normalize(mat3(modelMatrix) * position);").replace("vSun = sunAt(vW);", "vSun = normalize(vec3(-.8, .42, .3));");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `${WORLD}${colors.length ? "\nuniform vec3 uBand[3];" : ""}\nvoid main() {`).replace("#include <map_fragment>", `vec3 o = normalize(vO); float relief = 0.; ${paint}`)
      .replace("#include <normal_fragment_maps>", `{ vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1); normal = normalize(abs(det) * normal + sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2)); }`)
      // Far away, but large: only a little of the haze. The blue light of the climb must not make all worlds blue.
      .replace("gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);", `${colors.length ? "gl_FragColor.rgb = mix(gl_FragColor.rgb, diffuseColor.rgb * (smoothstep(-.12, 1., dot(wN, vSun)) * 2.3 + .05), .80);" : ""}
        gl_FragColor.rgb = shadeGrade(mix(gl_FragColor.rgb, uHazeColor, ${colors.length ? ".08" : ".22"} + .3 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.)));`);
  } } });
}
const STRIPES = `float n = seen(o, .55), l = o.y * 5.5 + (n - .5) * 1.5 + (seen(o * vec3(1., 3., 1.), .9) - .5) * .7, k = .5 + .5 * sin(l * 2.1), f = .5 + .5 * sin(l * 6.7 + 1.);
    diffuseColor.rgb = mix(mix(uBand[0], uBand[1], smoothstep(.2, .8, k)), uBand[2], smoothstep(.62, .95, f) * smoothstep(.5, 0., k) * .8) * (.7 + .6 * f * n);`;

const light = { transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
const END = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;

/** The ring lies around a ball of radius 1, which throws its shadow on it. */
function ringOf(colors: [string, string], [from, to]: [number, number], low: boolean): Mesh {
  return new Mesh(new RingGeometry(from, to, low ? 64 : 96, 1).rotateX(-Math.PI / 2), new ShaderMaterial({
    ...light, uniforms: { ...look, uA: { value: new Color(colors[0]) }, uB: { value: new Color(colors[1]) }, uReach: { value: new Vector2(from, to) } },
    vertexShader: "varying vec3 vO, vS; varying float vEdge; void main() { vO = position; vEdge = smoothstep(.02, .14, abs(dot(normalize(cameraPosition - (modelMatrix * vec4(position, 1.)).xyz), normalize(modelMatrix[1].xyz)))); vS = normalize(vec3(-.8, .42, .3)) * mat3(modelMatrix); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vO, vS; varying float vEdge; uniform vec3 uA, uB; uniform vec2 uReach;
      void main() {
        float r = length(vO.xz), n = texture2D(uNoise, vec2(r * 1.3, .3)).r * .55 + texture2D(uNoise, vec2(r * 4., .7)).g * .45, w = fwidth(r), gap = mix(uReach.x, uReach.y, .59);
        // The giant throws its shadow over the far part of the ring.
        vec3 s = normalize(vS); float away = -dot(vO, s), off = length(vO + s * away), shade = away > 0. ? smoothstep(.93, 1.05, off) : 1.;
        float a = smoothstep(.28, .62, n) * .9 * vEdge * smoothstep(uReach.x, uReach.x + .03 + w, r) * smoothstep(uReach.y, uReach.y - .03 - w, r) * (1. - .8 * smoothstep(.02, .0, abs(r - gap)));
        vec3 c = mix(uA, uB * 1.05, n) * (.12 + .75 * shade);
        gl_FragColor = vec4(shadeGrade(mix(c, uHazeColor, .2) * a), a);${END}
      }`,
  }));
}

/** A flat disc of stars with arms that wind around a bright heart. */
function galaxyOf(g: Extract<Looks, { kind: "galaxy" }>): Mesh {
  return new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({
    ...light, uniforms: { ...look, uHeart: { value: new Color(g.heart) }, uArms: { value: new Color(g.arms) }, uRims: { value: new Color(g.rims) }, uTurns: { value: g.turns } },
    vertexShader: "varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; uniform vec3 uHeart, uArms, uRims; uniform float uTurns;
      void main() {
        float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x); vec4 n = texture2D(uNoise, vQ * .62 + .3), m = texture2D(uNoise, vQ * 2.1 + n.rg * .12);
        // Two arms, and two faint ones between them. They fray toward the edge.
        float wind = a - uTurns * log(r + .06) + (n.r - .5) * 1.5 * r, arm = pow(.5 + .5 * cos(wind * 2.), 2.4), faint = pow(.5 + .5 * cos(wind * 2. + 2.6), 5.) * .35;
        float fade = smoothstep(1., .42, r), body = (arm + faint) * (.35 + 1.0 * m.r * m.g * 1.9) * exp(-r * 1.5) * fade, lane = smoothstep(.55, .8, .5 + .5 * cos(wind * 2. - .95)) * smoothstep(.08, .22, r) * (.4 + .6 * n.g);
        float heart = exp(-r * r * 130.) * 2.2 + exp(-r * 9.) * .85, knots = smoothstep(.74, .92, m.g) * arm * fade * smoothstep(.10, .3, r);
        vec3 c = mix(uArms, uRims, smoothstep(.25, .8, r + (n.g - .5) * .35)) * body * 1.35 * (1. - .55 * lane) + uHeart * heart * (1. - .4 * lane) + mix(uHeart, uRims, .4) * knots * .8 + uArms * exp(-r * 3.4) * .10 * fade;
        float grain = step(.985, texture2D(uNoise, vQ * 1.0 + .5).a) * (arm * .8 + .2) * fade * smoothstep(.08, .2, r); c += vec3(.9, .95, 1.) * grain * .35;
        gl_FragColor = vec4(shadeGrade(c), min(body * .55 + heart * .5, .85));${END}
      }`,
  }));
}

/** A comet: a white head, a wide bent tail of dust and a thin straight one of gas. It flies along +x of its own plane. */
function cometOf(g: Extract<Looks, { kind: "comet" }>): Mesh {
  return new Mesh(new PlaneGeometry(2, 1), new ShaderMaterial({
    ...light, uniforms: { ...look, uHeart: { value: new Color(g.heart) }, uDust: { value: new Color(g.dust) }, uGas: { value: new Color(g.gas) } },
    vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; uniform vec3 uHeart, uDust, uGas;
      void main() {
        vec2 q = vQ - vec2(.70, .12); float back = max(-q.x, 0.), r = length(q), end = smoothstep(1.62, .25, back) * smoothstep(.0, .07, back) * smoothstep(.5, .40, abs(vQ.y));
        // The dust bends away and spreads. Long threads run in it, slowly.
        float bent = q.y + .17 * back * back, wide = .014 + .165 * pow(back, .9), across = bent / wide; vec4 n = texture2D(uNoise, vec2(back * .22 + uTime * .010, across * .22 + .4)), m = texture2D(uNoise, vec2(back * .10 + uTime * .016, across * .55));
        float dust = exp(-across * across * 1.5) * end * (.25 + .9 * n.r) * (.45 + .8 * m.g) * exp(-back * 1.15);
        // The gas is thin and straight, over the dust.
        float up = q.y - .10 * back, thin = up / (.012 + .050 * back); float gas = exp(-thin * thin) * end * (.4 + .8 * texture2D(uNoise, vec2(back * .35 + uTime * .03, thin * .16 + .8)).g) * exp(-back * .75);
        float head = exp(-r * r * 620.) * 3.2 + exp(-r * 20.) * 1.3, coma = exp(-r * 9.) * .42, fly = step(.978, texture2D(uNoise, vec2(vQ.x * .9 + uTime * .006, vQ.y * 1.1)).a) * dust * 2.4;
        vec3 c = mix(uDust, uHeart, exp(-back * 4.)) * (dust * 2.4 + fly) + uGas * (gas * 1.7 + coma) + uHeart * head;
        gl_FragColor = vec4(shadeGrade(c), min(dust * .45 + head * .5, .85));${END}
      }`,
  }));
}

export type GiantScene = { group: Group; update(eyeHeight: number, time: number): void; dispose(): void };
/** `length`: metres of the whole climb. `ball`: a sphere of radius 1 that is shared with the moon. */
export function createGiant(place: PlaceId, losses: number, tier: Tier, length: number, ball: SphereGeometry): GiantScene {
  const g = GIANTS[place], side = giantSide(place, losses), low = tier === "low", group = new Group(), turning: { o: Mesh; from: number; pace: number }[] = []; group.name = "giant";
  const own: { geometry?: BufferGeometry; material: Material }[] = [], add = (m: Mesh, shared = false) => { own.push({ geometry: shared ? undefined : m.geometry, material: m.material as Material }); return m; };
  group.position.set(side * g.x, length * g.at, g.z); const lean = g.tilt[1] * (side === g.side ? 1 : -1);
  if (g.kind === "ring" || g.kind === "twin") {
    const body = add(new Mesh(ball, world("striped", STRIPES, g.bands)), true); body.scale.setScalar(g.size); body.rotation.set(g.tilt[0], 0.4, lean); turning.push({ o: body, from: 0.4, pace: 0.02 }); group.add(body);
    if (g.kind === "ring") { const ring = add(ringOf(g.ring, g.reach, low)); ring.renderOrder = -2; body.add(ring); }
    else { const small = add(new Mesh(ball, world("striped", STRIPES, g.small)), true), k = g.size * 0.46; small.scale.setScalar(k); small.position.set(side * g.size * -1.02, g.size * 0.92, g.size * 0.55); small.rotation.set(-0.3, 1.4, -lean * 1.6); turning.push({ o: small, from: 1.4, pace: -0.035 }); group.add(small); }
  } else if (g.kind === "galaxy") {
    const disc = add(galaxyOf(g)); disc.scale.setScalar(g.size); disc.rotation.set(g.tilt[0], 0, lean); disc.renderOrder = -35; turning.push({ o: disc, from: 0, pace: -0.012 }); group.add(disc);
  } else {
    // Its plane looks at the eye, which comes from below. It flies toward the path and up.
    const tail = add(cometOf(g)); tail.scale.set(g.size * -side, g.size, 1); tail.rotation.set(0.55, 0, Math.abs(g.tilt[1]) * -side); tail.renderOrder = -35; group.add(tail);
  }
  return {
    group,
    update(height, time) { group.visible = Math.abs(group.position.y - height) < 190; for (const t of turning) t.o.rotation.y = t.from + time * t.pace; },
    dispose() { for (const o of own) { o.geometry?.dispose(); o.material.dispose(); } },
  };
}
