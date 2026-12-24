/**
 * The inside of the hill of cells: a dome like a church window, with the evening sun behind its honey. The way in is a tube of wax.
 * The fire makes it rain: honey swells on the ceiling, falls slowly, and the floor shows where it lands. Between them strings of honey creep down the walls and never stop.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, FrontSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, TUNNEL_R, tunnelCentre } from "../../sim/cave.ts";
import { randomFrom } from "../globe/layout.ts";
import { createScenery, type Piece } from "../globe/scenery.ts";
import { domePart, HONEY, honeyFloor } from "../honey.ts";
import { has, many } from "../kit.ts";
import { finish, look, SHADE } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";
import { saucerWater } from "./workshop.ts";

/** The models of the dome have a radius of 13 m. So much larger they stand here, so that the eye behind the rocket stays inside. */
const SIZE = 1.2, UP = new Vector3(0, 1, 0);
/** The wall of the dome from the floor to the hole in the top: metres from the middle, and height. The same line stands in art/honeycomb.py. */
const LINE: readonly (readonly [number, number])[] = [[13, 0], [13.35, 3], [12.7, 6.4], [10.4, 9.7], [6.8, 12], [3.1, 13]];
const LONG = LINE.map((_, i) => LINE.slice(1, i + 1).reduce((sum, p, j) => sum + Math.hypot(p[0] - LINE[j][0], p[1] - LINE[j][1]), 0));
/** A place on that line, `s` metres along it from the floor. */
function onLine(s: number): [number, number] {
  let i = 0; while (i < LINE.length - 2 && s > LONG[i + 1]) i++;
  const t = Math.min(1, Math.max(0, (s - LONG[i]) / (LONG[i + 1] - LONG[i]))), at = (j: number, k: 0 | 1) => LINE[Math.min(LINE.length - 1, Math.max(0, j))][k];
  const curve = (k: 0 | 1) => { const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  return [curve(0), curve(1)];
}
/** Height of the ceiling over the floor, so many metres from the middle. */
const ceiling = (far: number) => { let s = LONG[LONG.length - 1]; while (s > 0 && onLine(s)[0] * SIZE < far) s -= 0.25; return onLine(s)[1] * SIZE; };

/** The tube of wax, and the one part of the dome that it breaks through. `aCell`: a place on the surface, 1 is one cell. `aRoom`: 0 in the tube, 1 in the dome. */
function wayIn(place: PlaceDef, low: boolean): BufferGeometry {
  const round = low ? 30 : 48, rows = low ? 34 : 56, Z = caveZ(place), end = Z + onLine(4.6)[0] * SIZE, begin = 11, position: number[] = [], cell: number[] = [], room: number[] = [], index: number[] = [];
  const ring = (n: number) => { const k = position.length / 3 - n - 1; if (k >= n + 1) for (let i = 0; i < n; i++) { const a = k + i, b = a - n - 1; index.push(b, a, b + 1, b + 1, a, a + 1); } };
  for (let j = 0; j <= rows; j++) {
    const z = begin + (end - begin) * (j / rows), [cx, cy] = tunnelCentre(place, Math.min(0, z)), near = Math.min(1, Math.max(0, (end + 2.4 - z) / 2.4));
    for (let i = 0; i <= round; i++) { const a = (i / round) * Math.PI * 2, lump = 0.22 * Math.sin(a * 3 + z * 0.35) + 0.16 * Math.sin(a * 5 - z * 0.6), r = TUNNEL_R + 0.25 + lump * (1 - near) - 0.35 * near * near; position.push(cx + Math.sin(a) * r, cy + Math.cos(a) * r, z); cell.push((i / round) * 20, z / 1.6); room.push(0); }
    ring(round);
  }
  // From the end of the tube outward to the edge of its part of the dome.
  const half = Math.PI / 8, top = LONG[LONG.length - 1], middle = 4.6, wide = 13.1, steps = low ? 9 : 16;
  for (let j = -2; j <= steps; j++) {
    const t = Math.max(0, j) / steps;
    // Two more rings make a collar of wax between the tube and the wall.
    if (j === -2) { const from = position.length - (round + 1) * 3; for (let i = 0; i <= round; i++) { position.push(position[from + i * 3], position[from + i * 3 + 1], position[from + i * 3 + 2]); cell.push(i * 0.5, 0); room.push(-1); } continue; }
    for (let i = 0; i <= round; i++) {
      const a = (i / round) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), hole = (TUNNEL_R - 0.1) / SIZE, reach = Math.min(Math.abs(x) > 1e-4 ? (half * wide) / Math.abs(x) : 99, y > 0 ? (top - middle) / y : (middle + 0.1) / Math.max(1e-4, -y));
      const d = hole + (Math.max(hole, reach) - hole) * t, X = x * d, S = Math.min(top, Math.max(-0.1, middle + y * d)), [r, h] = onLine(S), turn = (X / wide), lip = 0.55 * Math.exp(-(d - hole) * 1.6);
      position.push(Math.sin(turn) * (r - lip) * SIZE, CAVE_FLOOR + h * SIZE - (S < 0 ? 0.2 : 0), Z + Math.cos(turn) * (r - lip) * SIZE); cell.push((X * SIZE) / 1.9 + 40, (S * SIZE) / 1.9); room.push(j < 0 ? -1 : 1);
    }
    if (j) ring(round); // ring 0 is the seam: the same place as ring -1, but with cells
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setAttribute("aCell", new BufferAttribute(new Float32Array(cell), 2)); g.setAttribute("aRoom", new BufferAttribute(new Float32Array(room), 1)); g.setIndex(index); g.computeVertexNormals(); return g;
}

type Clear = { uHero: { value: Vector3 }; uFlame: { value: Vector3 } };
const END = /* glsl */ `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`;

/** Cells of wax, filled with honey. The sun is behind them. */
function cellMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: look, dithering: true, side: FrontSide,
    vertexShader: "attribute vec2 aCell; attribute float aRoom; varying vec3 vW, vN; varying vec2 vC; varying float vR; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vC = aCell; vR = aRoom; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HONEY} varying vec3 vW, vN; varying vec2 vC; varying float vR;
      void main() {
        vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 v = toEye / dist, n = normalize(vN); if (dot(n, v) < 0.) n = -n;
        vec2 bend = (texture2D(uNoise, vC * .11).rg - .5) * .26, p = vC + bend, r = vec2(1., 1.7320508), a = mod(p, r) - r * .5, b = mod(p - r * .5, r) - r * .5, g = dot(a, a) < dot(b, b) ? a : b, id = floor((p - g) * 2. + .5); id.x = mod(id.x, 40.);
        float edge = vR < -.01 ? .02 : .5 - max(abs(g.x), dot(abs(g), vec2(.5, .8660254))), kind = vR < -.01 ? .5 : shHash(vec3(id, 3.)), wide = .075 + .05 * texture2D(uNoise, vC * .21).g, wax = smoothstep(wide + .035, wide - .01, edge), wall = smoothstep(wide + .16, wide, edge);
        // No two cells have the same colour: the thicker the honey, the darker. Each creeps a little inside.
        float cloud = texture2D(uNoise, vC * .17 + vec2(kind, uTime * .004)).r, deep = mix(6.4, 1.3, smoothstep(.74, .97, kind)) + cloud * 1.4 + smoothstep(1., -5., vW.y) * 2.2;
        vec3 honey = honeyThrough(deep), dark = honeyThrough(5.4 + 2.4 * cloud), light = spotLight(vW, n), c;
        // The side toward the sun is brighter. In the tube the light comes from both ends.
        float sun = mix(.55, .50 + .9 * smoothstep(-.3, 1., dot(-n, uSun)), vR);
        c = honey * uSunColor * sun * (.62 + .5 * smoothstep(.0, .35, edge)) * (1. - .55 * wall);
        float bub = texture2D(uNoise, vC * .45 + kind).b; c += honeyThrough(deep * .4) * uSunColor * smoothstep(.13, .08, bub) * .10 * (1. - wall) * smoothstep(16., 5., dist);
        c += vec3(.050, .026, .046) * skyLight(n, vec3(0., 1., 0.), 0.) * 2.; vec3 ribs = dark * (honeySky(skyLight(n, vec3(0., 1., 0.), 0.), .8) * 1.5 + uSunColor * .10) + honeyThrough(2.6) * uSunColor * .16 * smoothstep(wide, wide * .3, edge) * (.4 + cloud);
        c = mix(c, ribs, wax); c += light * mix(honey * .8, honeyThrough(3.4), wax) * .8;
        c += honeyShine(normalize(n + vec3(g, 0.) * .25 * wall), v, vec3(0., 1., 0.), uSun, uSunColor, 0., 1. - wax) * .8;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);${END}`,
  });
}

/** Strings of honey: a tube of 1 m that hangs from its origin. Beads run down in it. */
function stringMaterial(clear: Clear): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, ...clear }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `uniform float uTime; varying vec3 vW, vN; varying float vB;
      void main() { mat4 at = modelMatrix * instanceMatrix; float len = length(instanceMatrix[1].xyz), y = -position.y * len, seed = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7, bead = pow(.5 + .5 * sin(y * 1.5 - uTime * .75 + seed), 6.) + .5 * pow(.5 + .5 * sin(y * .63 - uTime * .42 + seed * 2.), 8.);
        vec3 p = position; p.xz *= .7 + 1.5 * bead + 1.2 * exp(-y * 1.8); vB = bead; vec4 w = at * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(at) * vec3(normal.x, 0., normal.z)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HONEY} ${CLEAR} varying vec3 vW, vN; varying float vB;
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float face = clamp(dot(n, v), 0., 1.), d = .5 + 1.9 * face * face * (.6 + vB);
        vec3 c = honeyThrough(d) * (uSunColor * (.30 + .45 * pow(1. - face, 2.)) + spotLight(vW, n) * .5) + vec3(1., .9, .7) * pow(max(0., 1. - abs(dot(n, normalize(cross(v, vec3(0., 1., 0.)))) - .45) * 3.4), 4.) * .5;
        gl_FragColor = vec4(shadeFinish(c, vW), stays(vW));${END}`,
  });
}

/** A drop of the honey rain. Its edge is pale, its heart is amber, and light gathers at the side away from the sun, as in a glass ball. */
function dropMaterial(clear: Clear): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, ...clear }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `varying vec3 vW, vN; varying float vY;
      void main() { mat4 at = modelMatrix * instanceMatrix; vY = position.y; vec4 w = at * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(at) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HONEY} ${CLEAR} varying vec3 vW, vN; varying float vY;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), side = normalize(cross(vec3(0., 1., 0.), v)), high = cross(v, side); vec2 q = vec2(dot(n, side), dot(n, high)); float face = clamp(dot(n, v), 0., 1.), cloud = texture2D(uNoise, vW.xy * .22 - v.xy * .3 + vec2(0., uTime * .02)).r;
        float d = .30 + 2.6 * face * (.55 + .75 * cloud) * smoothstep(.72, -.1, vY), gather = exp(-dot(q - vec2(.30, -.46), q - vec2(.30, -.46)) * 5.5);
        vec3 c = honeyThrough(d) * (uSunColor * (.26 + .20 * pow(1. - face, 2.)) + spotLight(vW, n) * .35) + honeyThrough(d * .35) * uSunColor * gather * .42;
        // One window of light above, one small below it: the drop reads as wet from every side.
        c += vec3(1., .94, .8) * (smoothstep(.075, .045, length((q - vec2(-.38, .34)) * vec2(1., .62))) * 1.5 + smoothstep(.055, .03, length(q - vec2(-.50, .06))) * .8);
        float bub = texture2D(uNoise, vW.xy * .5 - v.xy * .4).b; c += honeyThrough(.8) * uSunColor * smoothstep(.12, .07, bub) * .10;
        gl_FragColor = vec4(shadeFinish(c, vW), stays(vW));${END}`,
  });
}

/** How much of a thing stays when it hangs between the eye and the rocket, or the eye and the fire. */
const CLEAR = /* glsl */ `uniform vec3 uHero, uFlame;
float clearOf(vec3 p, vec3 goal, float wide) { vec3 way = goal - cameraPosition; float l = length(way); way /= l; float t = dot(p - cameraPosition, way); return max(smoothstep(wide, wide * 1.7, length(p - cameraPosition - way * t)), smoothstep(l - 1.4, l + .2, t)); }
float stays(vec3 p) { return (.16 + .84 * min(clearOf(p, uHero, 1.1), clearOf(p, uFlame, 1.3))) * smoothstep(2.5, 6., distance(p, cameraPosition)); }`;

/** Where a drop will land: a soft shadow that gets smaller and darker, and a bright ring that closes. The colour's red says how near it is. */
function markMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vP; varying float vK; varying vec3 vW; void main() { vP = uv * 2. - 1.; vK = instanceColor.r; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vP; varying float vK; varying vec3 vW;
      void main() { float r = length(vP), body = smoothstep(.72 - .2 * vK, .20, r) * (.25 + .55 * vK), at = mix(.93, .50, vK), ring = smoothstep(.085, .03, abs(r - at)) * smoothstep(0., .15, vK) * (.75 + .25 * sin(uTime * 9.));
        vec3 c = mix(vec3(.10, .03, .01), mix(vec3(.62, .30, .10), vec3(2.3, 1.2, .25), smoothstep(.45, .9, vK)), ring); float a = max(body, ring * mix(.55, 1., vK)); gl_FragColor = vec4(shadeGrade(c) * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, premultipliedAlpha: true,
  });
}

/** Light that falls through the hole in the top and through the thinnest cells: a few flat sheets in one mesh. */
function sunSheets(Z: number, low: boolean): Mesh {
  const at: number[] = [], where: number[] = [], power: number[] = [], index: number[] = [], dir = new Vector3(0.34, -0.74, 0.58).normalize(), wide = new Vector3(), end = new Vector3();
  const put = (from: Vector3, w: number, k: number, long: number, turn: number) => { const i = at.length / 3; wide.set(Math.cos(turn), 0, -Math.sin(turn)).multiplyScalar(w); end.copy(from).addScaledVector(dir, long); for (const [p, s, t] of [[from, -1, 0], [from, 1, 0], [end, -1, 1], [end, 1, 1]] as const) { at.push(p.x + wide.x * s * (1 + t * 0.5), p.y, p.z + wide.z * s * (1 + t * 0.5)); where.push(s * 0.5 + 0.5, t); power.push(k); } index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
  const high = CAVE_FLOOR + 13.4 * SIZE; for (const [turn, w, k] of low ? [[0.3, 1.7, 1.7]] : [[0.1, 1.5, 1], [0.7, 1.9, 0.9]]) put(new Vector3(0, high, Z), w, k, 22, turn);
  for (const [x, z, w, k] of low ? [[-6, -8, 1.8, 0.7], [3, -9.5, 1.5, 0.6]] : [[-8.5, -5.5, 1.5, 0.55], [-5, -8.4, 1.9, 0.75], [-0.5, -9.8, 1.4, 0.55], [4.4, -8.8, 1.8, 0.6]]) put(new Vector3(x, CAVE_FLOOR + ceiling(Math.hypot(x, z)) - 0.3, Z + z), w, k, 19, 0.25);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aWhere", new BufferAttribute(new Float32Array(where), 2)); g.setAttribute("aPower", new BufferAttribute(new Float32Array(power), 1)); g.setIndex(index);
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: "attribute vec2 aWhere; attribute float aPower; varying vec2 vK; varying vec3 vW; varying float vP; void main() { vK = aWhere; vP = aPower; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vK; varying vec3 vW; varying float vP;
      void main() { float body = smoothstep(0., .4, vK.x) * smoothstep(1., .6, vK.x) * smoothstep(1., .3, vK.y) * smoothstep(0., .06, vK.y) * smoothstep(2., 7., distance(vW, cameraPosition)) * smoothstep(${CAVE_FLOOR.toFixed(1)}, ${(CAVE_FLOOR + 2).toFixed(1)}, vW.y), n = texture2D(uNoise, vec2(vW.x * .12 + uTime * .005, vW.y * .05 + vW.z * .06 - uTime * .008)).r;
        gl_FragColor = vec4(shadeGrade(vec3(1.25, .74, .24) * body * vP * (.3 + n) * .15), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.renderOrder = 3; m.name = "beams"; return m;
}

const MOST = 8;

export async function createDome(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", Z = caveZ(place), rnd = randomFrom(31), own: InstancedMesh[] = [], q = new Quaternion(), p = new Vector3(), s = new Vector3(), m = new Matrix4(), c = new Color(), gone = new Matrix4().makeScale(0, 0, 0); group.name = "cave";
  const room = new Matrix4().makeScale(SIZE, SIZE, SIZE).setPosition(0, CAVE_FLOOR, Z), pieces: Piece[] = [], at = (x: number, y: number, z: number, size = 1, turn = 0) => new Matrix4().compose(new Vector3(x, CAVE_FLOOR + y, Z + z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(size, size, size));
  for (let i = 0; i < 8; i++) if (i !== 4) pieces.push({ name: `domewall${i % 2}`, at: room.clone().multiply(domePart(i)) }); // part 4 is the way in
  pieces.push({ name: "domecrown", at: room.clone() }); honeyFloor(17).forEach((a, i) => pieces.push({ name: `domefloor${(i * 7) % 3 ? 1 : 0}`, at: room.clone().multiply(a) }));
  const walls = createScenery(pieces, 1, "dome"); group.add(walls.group); await pause();

  // What stands and hangs around the free middle.
  const things: Piece[] = [], stand = (name: string, turn: number, far: number, size: number, own = 0) => things.push({ name, at: at(Math.sin(turn) * far, 0, -Math.cos(turn) * far, size, own) }), hang = (name: string, turn: number, far: number, size: number, own = 0) => things.push({ name, at: at(Math.sin(turn) * far, ceiling(far) + 0.35, -Math.cos(turn) * far, size, own) });
  for (const [a, r, k] of [[-0.55, 13.6, 1.5], [-0.72, 12.6, 0.95], [0.42, 13.9, 1.2], [0.95, 13.4, 1.6], [1.12, 12.3, 1.0], [-1.35, 13.5, 1.3], [1.9, 13.6, 1.35], [-2.1, 13.6, 1.5], [-2.3, 12.6, 0.9], [2.55, 13.5, 1.1]]) stand("waxcone", a, r, k, rnd() * 6);
  stand("cradle", -0.06, 12.6, 1.5, 0); stand("honeypot", 0.68, 12.7, 1.35, 0.6); stand("honeypot", -1.02, 12.9, 1.1, 2.2); stand("honeypot", 2.25, 12.8, 1.25, 4);
  for (const [a, r, k] of [[0.15, 6.4, 1.1], [1.25, 7.6, 1.35], [-0.8, 7.0, 1.0], [2.4, 6.8, 1.2], [-1.9, 7.8, 1.3], [-2.8, 6.2, 0.9], [0.62, 10.2, 1.3], [-0.42, 10.6, 1.15]]) hang("waxicicle", a, r, k, rnd() * 6);
  for (const [i, a, r, k, own] of [[0, -0.95, 9.8, 1.25, 0.6], [1, -0.62, 11.2, 1.2, 0.3], [0, 1.0, 10.4, 1.2, -0.7], [1, 1.35, 9.4, 1.1, -0.2], [0, 2.7, 9.8, 1.2, 0.4], [1, -2.2, 10.2, 1.3, 1.2]]) hang(`hangcomb${i}`, a, r, k, own);
  // Strings of honey run down before the wall, and each stands in a small puddle.
  const strings = Array.from({ length: low ? 8 : 14 }, (_, i) => { const a = 0.3 + (i * 2.399963) % 6.283, far = 13.7 + 0.9 * rnd(); return { x: Math.sin(a) * far, z: -Math.cos(a) * far, far, wide: 0.05 + 0.05 * rnd(), front: Math.abs(a - Math.PI) < 0.5 }; }).filter((d) => !d.front);
  for (const d of strings) things.push({ name: "splash", at: at(d.x, 0.01, d.z, 0.55 + d.wide * 4, d.x) });
  const stuff = createScenery(things, 1, "wax"); group.add(stuff.group); await pause();

  group.add(new Mesh(wayIn(place, low), cellMaterial()), sunSheets(Z, low)); await pause();

  // The thin cells shine by themselves. Dim while it burns, so that the fire is the brightest thing in the room.
  const shine = [...walls.group.children, ...stuff.group.children].map((o) => ((o as Mesh).material as { userData: { glow?: { value: Vector2 } } }).userData.glow).filter((g) => !!g), bright = shine.map((g) => g!.value.x);
  const clear: Clear = { uHero: { value: new Vector3() }, uFlame: { value: new Vector3() } }, copies = (mesh: InstancedMesh, count: number) => { mesh.frustumCulled = false; for (let i = 0; i < count; i++) mesh.setMatrixAt(i, gone); group.add(mesh); own.push(mesh); return mesh; }, models = (name: string, count: number) => (has(name) ? many(name, count) : []).map((x) => copies(x, count));
  const line = copies(new InstancedMesh(new CylinderGeometry(1, 1, 1, low ? 5 : 8, low ? 16 : 28, true).translate(0, -0.5, 0), stringMaterial(clear), strings.length + MOST), strings.length + MOST);
  strings.forEach((d, i) => line.setMatrixAt(i, m.compose(p.set(d.x, CAVE_FLOOR + ceiling(d.far) + 0.3, Z + d.z), q.identity(), s.set(d.wide, ceiling(d.far) + 0.3, d.wide))));
  const drops = [copies(new InstancedMesh(new LatheGeometry([[0, -0.45], [0.10, -0.44], [0.21, -0.39], [0.31, -0.30], [0.385, -0.18], [0.415, -0.04], [0.395, 0.09], [0.33, 0.22], [0.235, 0.34], [0.15, 0.45], [0.085, 0.56], [0.03, 0.68], [0, 0.72]].map(([x, y]) => new Vector2(x, y)), low ? 16 : 26), dropMaterial(clear), MOST), MOST)], blots = models("splash", MOST), mark = copies(new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), markMaterial(), MOST), MOST); for (let i = 0; i < MOST; i++) mark.setColorAt(i, c.set(0)); mark.renderOrder = 2; line.renderOrder = drops[0].renderOrder = 4;
  const wet = Array.from({ length: MOST }, () => ({ x: 0, z: 0, t: 99, size: 1 })), last = new Map<number, { x: number; y: number; z: number; r: number }>(); let next = 0;

  // A bowl of wax full of dew: here the tank fills. Its water is the one cool thing in the room.
  const cup = finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { rim: 0.4 }), rim = new LatheGeometry([[0.1, 0.30], [2.0, 0.34], [2.9, 0.62], [3.3, 1.05], [3.55, 1.12], [3.75, 0.95], [3.55, 0.5], [3.75, 0.0]].map(([x, y]) => new Vector2(x, y)), low ? 30 : 48), rp = rim.getAttribute("position"), paint = new Float32Array(rp.count * 3);
  for (let i = 0; i < rp.count; i++) { const a = Math.atan2(rp.getZ(i), rp.getX(i)), r = Math.hypot(rp.getX(i), rp.getZ(i)); if (r > 3.2) { rp.setY(i, rp.getY(i) * (1 + 0.10 * Math.sin(a * 3) + 0.06 * Math.sin(a * 7 + 1))); } c.set(i % 8 > 5 ? "#c8761c" : i % 8 > 3 ? "#ffd884" : "#eab04c").toArray(paint, i * 3); } rim.setAttribute("color", new BufferAttribute(paint, 3)); rim.computeVertexNormals();
  const calm = { value: { x: 0, y: 0, z: 0, w: 0 } }, water = saucerWater(calm, low); water.fragmentShader = water.fragmentShader.replace("shadeFinish(c, vW)", "shadeFinish(c * mix(.55, 1., uRoom.w), vW)"); // the fire is the brightest thing
  for (const o of place.inside.pools) { const bowl = new Mesh(rim, cup), face = new Mesh(new CircleGeometry(3.3, 40).rotateX(-Math.PI / 2), water); bowl.position.set(o[0], CAVE_FLOOR, o[2]); face.position.set(o[0], CAVE_FLOOR + 0.86, o[2]); face.renderOrder = 1; group.add(bowl, face); }

  const gold = new Color("#ffc050"), amber = new Color("#ff9a30"), cool = new Color("#8fe8f0"), lamps: Lamp[] = [{ at: new Vector3(0, CAVE_FLOOR + 9, Z), color: gold, power: 3.6 }, { at: new Vector3(-9.5, CAVE_FLOOR + 5, Z - 5), color: amber, power: 3.2 }, { at: new Vector3(9.5, CAVE_FLOOR + 5, Z - 6), color: amber, power: 4 }, { at: new Vector3(-8, CAVE_FLOOR + 4, Z + 8), color: gold, power: 3.4 }];
  for (const o of place.inside.pools) lamps.push({ at: new Vector3(o[0], CAVE_FLOOR + 2.4, o[2]), color: cool, power: 1.6 });
  for (let i = 0; i < 6; i++) { const z = -3 - i * 5.4, [cx, cy] = tunnelCentre(place, z), a = i * 2.2; lamps.push({ at: new Vector3(cx + Math.sin(a) * 3.2, cy + Math.cos(a) * 3.2, z), color: i % 2 ? gold : amber, power: 2.6 }); }

  const v = new Vector3(), sorted = [...lamps], score = new Map<Lamp, number>(), day = new Color("#ffd27a").multiplyScalar(1.1), floor = new Color("#b06a28").multiplyScalar(0.7), sun = new Color("#ffb850").multiplyScalar(3.6), warm = new Color("#7a4418").multiplyScalar(0.6), power = lamps.map((l) => l.power); let old = 0;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const time = look.uTime.value, dt = Math.min(0.1, Math.max(0, time - old)), burning = state.fires.some((x) => x.size > 0.02); old = time;
      calm.value.w += ((burning ? 0 : 1) - calm.value.w) * (1 - Math.exp(-2.4 * dt)); const k = calm.value.w * 0.7; shine.forEach((g, i) => { g!.value.x = bright[i] * (0.30 + 0.70 * calm.value.w); }); look.uSky.value.lerp(day, k); look.uBounce.value.lerp(floor, k); look.uSunColor.value.lerp(sun, k); look.uHazeColor.value.lerp(warm, k); look.uHazeSun.value.lerp(warm, k); look.uHaze.value.z *= 1 - 0.7 * calm.value.w; lamps.forEach((l, i) => { l.power = power[i] * (0.16 + 0.84 * calm.value.w); });
      clear.uHero.value.set(...state.rocket.pos); const f0 = state.fires.find((x) => x.size > 0.05); if (f0) clear.uFlame.value.set(f0.pos[0], f0.pos[1] + 1.2, f0.pos[2]); else clear.uFlame.value.copy(clear.uHero.value);
      const rain = state.things.filter((x) => x.kind === "honeydrop"), here = new Set<number>();
      for (let i = 0; i < MOST; i++) {
        const d = rain[i]; if (!d) { for (const x of drops) x.setMatrixAt(i, gone); line.setMatrixAt(strings.length + i, gone); mark.setMatrixAt(i, gone); continue; }
        here.add(d.id); const roof = CAVE_FLOOR + ceiling(Math.hypot(d.pos[0], d.pos[2] - Z)), falls = d.alert >= 1, size = (d.r / 0.45) * (falls ? 1 : 0.25 + 0.75 * d.alert), wave = 0.06 * Math.sin(time * 5 + d.id), hangs = Math.max(0.05, roof - d.pos[1]);
        const seen = last.get(d.id); if (seen) { seen.x = d.pos[0]; seen.y = d.pos[1]; seen.z = d.pos[2]; seen.r = d.r; } else last.set(d.id, { x: d.pos[0], y: d.pos[1], z: d.pos[2], r: d.r });
        for (const x of drops) x.setMatrixAt(i, m.compose(p.set(...d.pos), q.identity(), s.set(size * (1 + wave), size * (falls ? 1.12 : 1) * (1 - wave), size * (1 + wave))));
        // While it falls its string gets thinner, and at last it lets go.
        const pull = Math.max(0, 1 - hangs / 6); line.setMatrixAt(strings.length + i, pull > 0.02 ? m.compose(p.set(d.pos[0], roof + 0.2, d.pos[2]), q.identity(), s.set(0.085 * pull, hangs + 0.2, 0.085 * pull)) : gone);
        const down = d.aim ?? [d.pos[0], CAVE_FLOOR, d.pos[2]], high = Math.max(1, roof - down[1]), near = falls ? 0.3 + 0.7 * (1 - Math.min(1, (d.pos[1] - down[1]) / high)) : d.alert * 0.3; mark.setMatrixAt(i, m.compose(p.set(down[0], down[1] + 0.07, down[2]), q.identity(), s.set(d.r * 2.9, 1, d.r * 2.9))); mark.setColorAt(i, c.setRGB(near, 0, 0));
      }
      // Who is gone and was near the floor leaves a blot, which sinks in slowly.
      for (const [id, d] of last) if (!here.has(id)) { last.delete(id); if (d.y < CAVE_FLOOR + 2) { const w = wet[next++ % MOST]; w.x = d.x; w.z = d.z; w.t = 0; w.size = d.r * 1.9; } }
      wet.forEach((w, i) => { w.t += dt; const grow = 0.3 + 0.7 * (1 - Math.exp(-w.t * 7)), sink = Math.max(0, 1 - Math.max(0, w.t - 1.2) / 3.2); for (const x of blots) x.setMatrixAt(i, sink > 0 ? m.compose(p.set(w.x, CAVE_FLOOR + 0.02, w.z), q.setFromAxisAngle(UP, i * 1.7), s.set(w.size * grow, w.size * (1.6 - 0.8 * grow) * sink, w.size * grow)) : gone); });
      for (const x of own) x.instanceMatrix.needsUpdate = true; mark.instanceColor!.needsUpdate = true;
    },
    dispose() { shine.forEach((g, i) => { g!.value.x = bright[i]; }); walls.dispose(); stuff.dispose(); rim.dispose(); cup.dispose(); for (const x of own) x.dispose(); group.traverse((o) => { const x = o as Mesh; if (x.geometry && (x.material as ShaderMaterial).isShaderMaterial) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } }); },
  };
}
