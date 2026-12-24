/**
 * The fight with the old traffic light: a crossing in the desert, in the afternoon. One road comes from far away and runs under the rocket to the eye. The light stands in its middle, on a round island. A second road crosses it far behind,
 * and there the cars of the planet drive. They obey the light: in red all of them stand, in green they race off. So the whole place shows what to do now. Kerbs are red and white, as on the planet.
 * The marks say it once more, in the same signs as on the planet: a red and white ring that runs down means "wait", a gold ring means "here".
 * Only pictures: the rules know nothing of all this.
 */
import { Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4, type InstancedMesh } from "three";
import type { LevelState, Tier } from "../../contract.ts";
import { BEFORE, EYE as EYE_AT, LAMP, STAR } from "../../sim/bosses/light.ts";
import { createKids, type KidAct } from "../cast/kids.ts";
import type { LightActor } from "../cast/light.ts";
import { has, many } from "../kit.ts";
import * as racers from "../racers.ts";
import { look, SHADE } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import type { Arena } from "./honey-arena.ts";
import { createDesertAir, DESERT } from "./race-air.ts";
import { createRocks } from "./race-rocks.ts";
import type { SeaPiece } from "./sea-props.ts";
import { seaSet } from "./sea-real.ts";

/** The ground under the light, see run/notes/light.md. */
export const YARD = -4.9;
/** Half of the road to the eye, the middle of the road behind, half of it, and the round island. */
const WIDE = 6.4, CROSS = -41, NARROW = 3.6, ISLE = 2.75, Y = new Vector3(0, 1, 0);
/** The middle of the road to the eye. The car of the farewell comes along its right lane, see `crossing` in cast/light.ts. */
const roadX = (z: number) => 0.9 + 0.103 * Math.max(0, -z - 8);
const soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Dunes on both sides, higher far away. The roads and the yard are flat. */
const height = (x: number, z: number) => {
  const free = Math.min(soft(WIDE + 2.5, WIDE + 11, Math.abs(x - roadX(z))), soft(NARROW + 2, NARROW + 11, Math.abs(z - CROSS))), far = soft(0, 90, -z), p = x * 0.075 + 0.5 * Math.sin(z * 0.06 + 1) + 0.3 * Math.sin(x * 0.03 - z * 0.09), f = p - Math.floor(p), saw = f < 0.7 ? soft(0, 0.7, f) : 1 - soft(0.7, 1, f);
  return free * (saw * (0.8 + 2.4 * far) * (0.6 + 0.4 * Math.sin(z * 0.11 + x * 0.05)) + 1.2 * soft(16, 60, Math.abs(x)) + 3 * soft(60, 200, -z));
};

function yard(low: boolean, foot: { value: Vector4 }, hero: { value: Vector4 }): Mesh<PlaneGeometry, ShaderMaterial> {
  const g = new PlaneGeometry(260, 270, low ? 46 : 72, low ? 60 : 96).rotateX(-Math.PI / 2).translate(0, 0, -111), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setY(i, YARD + height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...look, uFoot: foot, uHero: hero }, defines: low ? { PLAIN: 1 } : {}, dithering: true,
    vertexShader: "varying vec3 vW, vN; void main() { vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${DESERT} varying vec3 vW, vN; uniform vec4 uFoot, uHero;
      float bar(float x, float w, float s) { return smoothstep(-s, s, x) * smoothstep(w + s, w - s, x); }
      void main() {
        vec3 to = vW - cameraPosition, up = vec3(0., 1., 0.), n = normalize(vN); float dist = length(to); vec2 p = vW.xz; vec4 a = texture2D(uNoise, p * .021), b = texture2D(uNoise, p * .13); float s = .03 + dist * .0012;
        // Sand as on the planet: pale crests, a shaded steep side, ripples across the wind that fade far away.
        float wave = p.x * 1.05 + p.y * .28 + 1.6 * sin(p.y * .16 + a.g * 5.) + a.r * 6., ripple = sin(wave * 2.6), near = smoothstep(120., 45., dist); vec3 sand = mix(vec3(.560, .385, .245), vec3(.745, .575, .400), smoothstep(.3, .7, a.r * .6 + b.g * .4)); sand = mix(sand, vec3(.930, .800, .630), smoothstep(.2, 1., ripple) * .34 * near); sand = mix(sand, vec3(.470, .300, .200), smoothstep(.1, 1., -ripple) * .22 * near); n = normalize(n + vec3(ripple * .10 * near, 0., ripple * .03 * near));
        // The two roads. x is metres from the middle, m metres along.
        float mid = .9 + .103 * max(0., -p.y - 8.), x1 = p.x - mid, x2 = p.y - (${CROSS.toFixed(1)}), d1 = abs(x1) - ${WIDE.toFixed(1)}, d2 = abs(x2) - ${NARROW.toFixed(1)}, rough = (b.g - .5) * .5, road = smoothstep(s, -s, min(d1, d2)), other = step(d2, d1);
        vec3 tar = mix(vec3(.062, .062, .072), vec3(.112, .109, .116), smoothstep(.35, .70, a.g)) * (.78 + .44 * b.r); float patch1 = smoothstep(.60, .63, a.b + (b.g - .5) * .05); tar = mix(tar, vec3(.030, .029, .034), patch1 * .7); float crack = smoothstep(.020, .006, abs(b.b - .5)) * smoothstep(.52, .62, a.g); tar *= 1. - .55 * crack * near;
        // Rubber: long black marks that go around the island, and a doughnut that somebody drove behind it.
        vec2 q = p - uFoot.xz; float ring = length(q), sway = .35 * sin(p.y * .22) + .12 * sin(p.y * .7), mark = min(abs(abs(x1 - 3.6 - sway) - .5), abs(abs(x1 + 3.5 + sway * .7) - .5)); mark = min(mark, abs(length(p - vec2(4.6, -23.)) - 3.3 - .2 * sin(p.x))); mark = min(mark, abs(length(p - vec2(4.9, -22.6)) - 3.0)); float rubber = smoothstep(.24, .10, mark + (b.g - .5) * .09) * smoothstep(.28, .55, b.r + .22); tar = mix(tar, vec3(.016, .013, .013), rubber * .85);
        // White paint: the dashes between the lanes, the edge of the island, a stop line in front of the crossing road, and the chequers of a finish.
        float dash = bar(mod(-p.y, 6.), 3., s) * bar(x1 + .11, .22, s) * step(ring, 400.) * smoothstep(5.2, 5.6, ring); float line = bar(p.y - (${(CROSS + NARROW + 1.0).toFixed(1)}), .7, s) * step(d1, -.4), dash2 = bar(mod(p.x, 6.), 3., s) * bar(x2 + .10, .20, s); float white = max(max(dash, line) * (1. - step(d2, .4)), dash2 * other) * smoothstep(.28, .44, b.g * .6 + a.g * .4); tar = mix(tar, vec3(.80, .76, .68) * (.8 + .3 * b.r), white * .92);
        vec2 c2 = vec2(x1, p.y + 17.5) / .8; float check = step(.5, fract((floor(c2.x) + floor(c2.y)) * .5)), finish = bar(p.y + 17.5, 2.4, s) * step(d1, 0.) * step(d2, 90.); check = mix(check, .5, smoothstep(40., 160., dist) * .5); tar = mix(tar, mix(vec3(.030, .026, .028), vec3(.84, .79, .70), check) * (.8 + .3 * b.r), finish * .9 * smoothstep(.24, .40, b.g * .6 + a.g * .4));
        // Kerbs: red and white, by hand. They stop where the roads meet, and one runs around the island.
        float kerb1 = bar(d1, 1.0, s) * (1. - smoothstep(1.2, 1., d2)), kerb2 = bar(d2, .8, s) * (1. - smoothstep(1.2, 1., d1)), isle = bar(ring - ${(ISLE - 0.62).toFixed(2)}, .62, s), along = isle > .5 ? atan(q.y, q.x) * 7. / 3.1416 * 2. : kerb2 > .5 ? p.x / 1.7 : p.y / 1.9, tone = abs(fract(along * .5 + (b.r - .5) * .07) * 2. - 1.), kerb = max(max(kerb1, kerb2), isle), w = isle > .5 ? .06 : clamp(s * 1.6, .03, .5);
        vec3 stone = mix(vec3(.600, .050, .026), vec3(.88, .81, .70), smoothstep(.5 - w, .5 + w, tone)) * (.80 + .34 * b.g); stone = mix(stone, vec3(.40, .33, .26), smoothstep(.34, .24, b.g * .6 + a.r * .4) * .8); stone = mix(stone, vec3(.05, .04, .04), smoothstep(.62, .74, a.b + b.b * .15) * .5);
        // Sand lies in the corners and reaches over the road in tongues.
        float blown = smoothstep(-1.6, .2, max(min(d1, d2), -9.) + (a.r - .5) * 6.5 + rough) * .92; vec3 c = mix(sand, tar, road * (1. - blown * (1. - .7 * rubber))); c = mix(c, vec3(.44, .36, .29) * (.8 + .4 * b.r), smoothstep(${ISLE.toFixed(2)} + s, ${ISLE.toFixed(2)} - s, ring)); c = mix(c, stone, kerb * (1. - .75 * smoothstep(.56, .70, a.r * .6 + b.g * .4)));
        // Shadows: they lie to the right and to the back, as on the planet. The light has a long one with its head on the road.
        vec2 way = -uSun.xz / max(uSun.y, .2); vec2 r = p - uFoot.xz; float t = clamp(dot(r, way) / dot(way, way), 0., 9.), off = length(r - way * t), fat = t < 2.6 ? 1.5 - .47 * t : 1.35; float shade = 1. - .78 * uFoot.w * smoothstep(fat + .3 + t * .06, fat - .35 - t * .06, off) * smoothstep(9.0, 8.4, t); shade *= 1. - .55 * uFoot.w * smoothstep(2.9, 1.2, length(r)); vec2 o = p - uHero.xz - way * (uHero.y - (${YARD.toFixed(1)})); shade *= 1. - .62 * smoothstep(2.0, .9, length(o)) * uHero.w;
        shade *= 1. - .22 * smoothstep(.52, .68, texture2D(uNoise, p * .0060 + uTime * vec2(.0016, .0007)).r) * smoothstep(40., 70., dist);
        float lit = max(dot(n, uSun), 0.) * shade; vec3 col = c * (uSunColor * (lit * .50 + .020 * shade) + skyLight(n, up, 0.) * .95) + spotLight(vW, up) * c * 1.4;
        #ifndef PLAIN
          // Sand on its way over ground and road.
          vec2 wind = vec2(p.x + p.y * .35, p.y - p.x * .35); vec4 k = texture2D(uNoise, vec2(wind.y * .045 + a.r * .1, wind.x * .010 - uTime * .035)); col = mix(col, vec3(.98, .80, .58) * (uSunColor * .16 * mix(.4, 1., shade) + skyLight(up, up, 0.) * .5), smoothstep(.52, .80, k.g * .75 + b.g * .3) * .42);
        #endif
        // Hot air: the road far away mirrors the edge of the sky. Then everything goes into the dust.
        col = mix(col, desertSky(.04, .5, 0.), smoothstep(80., 170., dist) * road * (1. - kerb) * .5); col = mix(col, desertSky(.015, .55, 0.) * vec3(.94, .90, .90), smoothstep(75., 260., dist) * .86); gl_FragColor = vec4(shadeGrade(col), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.frustumCulled = false; m.name = "yard"; return m;
}

/** The marks, one draw call. kind 0: a ring that runs down (x how much is left). 1: a gold ring that fills with water (x how full). 2: gold arrows from the rocket to the middle. 3: a jagged red star around the rocket that was caught (x from 0 to 1 while it bursts). */
function createMarks() {
  const MOST = 6, quad = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(), at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4), kind = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); g.index = quad.index; g.setAttribute("position", quad.getAttribute("position")); g.setAttribute("aAt", at); g.setAttribute("aKind", kind); g.instanceCount = 0;
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide,
    vertexShader: "attribute vec4 aAt, aKind; varying vec2 vQ; varying vec4 vK; void main() { vQ = position.xy * 1.35; vK = aKind; vec4 v = viewMatrix * vec4(aAt.xyz, 1.); v.xy += position.xy * 1.35 * aAt.w; gl_Position = projectionMatrix * v; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec4 vK;
      float band(float x, float a, float b) { float w = fwidth(x) * .8; return smoothstep(a - w, a + w, x) * smoothstep(b + w, b - w, x); }
      void main() {
        float l = length(vQ), turn = fract(atan(vQ.x, vQ.y) / 6.28318 + 1.), beat = .5 + .5 * sin(uTime * 6.); vec4 c = vec4(0.); vec3 gold = vec3(2.3, 1.35, .16);
        if (vK.x < .5) {
          // z: 0 amber while it warns, 1 red. w: it turns white when somebody moved.
          vec3 hot = mix(mix(vec3(2.2, 1.0, .06), vec3(1.9, 1.7, 1.2), step(.5, fract(turn * 12.))), mix(vec3(2.2, .14, .06), vec3(1.9, 1.75, 1.6), step(.5, fract(turn * 12.))), vK.z);
          c = vec4(.03, .02, .02, .60 * band(l, .82, 1.10)); c = mix(c, vec4(hot, 1.), band(l, .87, 1.05) * step(turn, vK.y));
        } else if (vK.x < 1.5) {
          float wave = fract(uTime * .8); c = vec4(.10, .035, .0, .55 * band(l, .80, 1.08)); c = mix(c, vec4(gold * (.75 + .5 * beat), 1.), band(l, .86, 1.02)); c = mix(c, vec4(.35, 1.25, 2.3, 1.), band(l, .86, 1.02) * step(turn, vK.y)); c = mix(c, vec4(gold, 1.), band(l, 1.02 + wave * .28, 1.06 + wave * .28) * (1. - wave) * .8);
        } else if (vK.x > 2.5) {
          float n = turn * 17. + .4 * sin(turn * 25.13), zig = abs(fract(n) - .5) * 2., tip = (.80 + (.16 + .34 * shHash(vec3(floor(n), 3., 1.))) * pow(1. - zig, 1.6)) * mix(.55, 1., smoothstep(0., .16, vK.y)) - .04, hole = .46 + .80 * smoothstep(.20, .85, vK.y);
          c = vec4(.10, .0, .0, .8 * band(l, hole, tip + .07)); c = mix(c, vec4(mix(vec3(2.5, 1.5, .20), vec3(2.4, .12, .03), smoothstep(hole + .10, hole + .22, l)), 1.), band(l, hole + .04, tip));
        } else {
          float x = abs(vQ.y), y = vQ.x + x * .85 - .30, run = pow(.5 + .5 * cos(vK.y * 1.3 - uTime * 7.), 3.), dark = band(y, -.66, .36) * smoothstep(.98, .92, x), core = band(y, -.46, .16) * smoothstep(.86, .80, x); c = vec4(mix(vec3(.16, .05, .01), gold * (.62 + .75 * run), core), max(dark * .62, core));
        }
        c.a *= vK.w; if (c.a < .01) discard; gl_FragColor = vec4(shadeGrade(c.rgb), c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 27; mesh.name = "marks"; let n = 0;
  return {
    mesh, begin() { n = 0; },
    add(p: Vector3, size: number, type: number, x: number, z: number, show: number) { if (show < 0.02 || n >= MOST) return; at.setXYZW(n, p.x, p.y, p.z, size); kind.setXYZW(n++, type, x, z, show); },
    end() { g.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = kind.needsUpdate = true; }, dispose() { quad.dispose(); g.dispose(); mesh.material.dispose(); },
  };
}

/** Cars on the road behind, far shapes only. */
const CARS = 4, SCALE = 2.0, REACH = 74;
export function createLightArena(tier: Tier, light: LightActor): Arena {
  const group = new Group(), low = tier === "low", foot = { value: new Vector4(0, YARD, -7, 1) }, hero = { value: new Vector4() }, ground = yard(low, foot, hero), air = createDesertAir(YARD), marks = createMarks(), arrow = createArrow(); group.name = "arena"; group.add(air, ground, marks.mesh, arrow.mesh);
  const at = (x: number, z: number, size: number, turn = 0, sink = 0.05) => new Matrix4().compose(new Vector3(x, YARD + height(x, z) - sink * size, z), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(size, size, size));
  const pieces: SeaPiece[] = [], add = (name: string, m: Matrix4, far = low) => { const n = far && has(`${name}far`) ? `${name}far` : name; if (has(n)) pieces.push({ name: n, at: m }); };
  // Left: the looping and the great garage. Right: the smaller garages. The middle behind the light stays open.
  add("looping", at(-25, -57, 2.5, 1.15), low); add("pit", at(25.5, -56, 1.9, -0.45), low); add("garage0", at(-39, -58, 2.1, 0.5), true); add("garage1", at(41, -62, 2.2, -0.5), true); add("garage1", at(-10.5, -63, 1.8, 0.25), true);
  add("flags", at(roadX(-29), -29, 3.6, 0, 0)); for (const [x, z, t] of [[-9.8, -13.5, 1.2], [13.2, -15.5, -1.2], [-9.2, -31.5, 1.4], [14.4, -32, -1.4]] as const) add("tyres", at(x, z, 1.75, t));
  for (const [x, z, s] of [[-12.6, -8.5, 1.9], [15.6, -10, 1.7], [-22, -31, 2.0], [26, -33, 2.1], [-31, -26, 1.8]] as const) add("cactus", at(x, z, s, x * 0.3)); add("pump", at(11.6, -8.8, 1.7, -0.5)); for (const [x, z] of [[-7.4, -5.4], [9.2, -5.6], [-8.6, -34.6], [13, -34.8]]) add("cone", at(x, z, 1.7));
  const props = seaSet(pieces, "race yard"); props.group.traverse((o) => { o.frustumCulled = false; }); group.add(props.group);
  const stones: SeaPiece[] = []; for (const [n, x, z, s, t] of [[0, -47, -92, 3.6, 0.4], [1, -21, -112, 3.8, 1.2], [0, 46, -98, 4.0, 2.2], [1, 66, -112, 4.4, 0.4], [0, 13, -150, 4.6, 1.1], [0, -82, -122, 5.0, 3.0], [2, -27, -40, 1.6, 1], [2, 33, -47, 1.9, 2], [2, -21, -17, 0.8, 2.4], [2, 25, -19, 0.75, 0.7]] as const) if (has(`racerock${n}`)) stones.push({ name: `racerock${n}`, at: at(x, z, s, t, 0.35) });
  const rocks = createRocks(stones, YARD); if (rocks) { rocks.group.traverse((o) => { o.frustumCulled = false; }); group.add(rocks.group); }
  // Two stands with children, and the cars.
  const stands = [at(-15.8, -24.5, 2.0, 0.55), at(18.4, -25.5, 2.0, -0.5)], pool = new Map<string, { parts: InstancedMesh[]; most: number; n: number }>(), white = new Color("#ffffff"), colors = racers.CAR_COLORS.map((c) => new Color(c)); let paint = white;
  for (const [name, most] of [["stand", 2], ["racerfar", 18 + CARS], ["carfar", CARS]] as const) { if (!has(name)) continue; const parts = many(name, most); for (const p of parts) { p.frustumCulled = false; for (let i = 0; i < most; i++) p.setColorAt(i, white); group.add(p); } pool.set(name, { parts, most, n: 0 }); }
  const put: racers.Put = (name, m) => { const x = pool.get(name); if (!x || x.n >= x.most) return; for (const p of x.parts) { p.setMatrixAt(x.n, m); p.setColorAt(x.n, racers.PAINTED.has(name) ? paint : white); } x.n++; };
  const cars = Array.from({ length: CARS }, (_, i) => ({ x: -REACH + (i * 2 * REACH) / CARS, v: 13 + (i % 3), hold: 0 }));
  // Four children beside the road. They do what the player should do: in red they stand like stones, in green they point at the star lamp. Three more cross at the end.
  const SIZE = 2.0, seats = [[-10.6, -9.6], [-12.4, -11.4], [12.8, -11.6], [15, -13.4]] as const, kids = createKids([...seats.map(([x, z], i) => ({ matrix: at(x, z, SIZE, Math.atan2(-x, 14)), body: (i % 2) as 0 | 1, color: 1 + (i % 2), scarf: ["#f0281e", "#1a5fe0", "#ff9a10"][i % 3] })), ...[0, 1, 2].map((i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: 1 + (i % 2), scarf: ["#f0281e", "#1a5fe0", "#ff9a10"][i] }))]); group.add(kids.root);
  let doing = "", clock = 0, wait = 0, aim = 0, target = -1, look1 = 0; const m = new Matrix4(), q = new Quaternion().setFromAxisAngle(Y, Math.PI / 2), size = new Vector3(), p = new Vector3(), r = new Vector3(), goal = new Vector3(), spots = [new Vector3(...STAR), new Vector3(...EYE_AT), new Vector3(...LAMP)];
  return {
    group,
    update(s: LevelState, _time: number, dt: number) {
      const b = s.boss, now = b?.act ?? "", v = b?.v ?? {}, ease = (k: number) => 1 - Math.exp(-k * dt), red = now === "red", over = now === "out" || now === "friend"; r.set(...s.rocket.pos); hero.value.set(r.x, r.y, r.z, 1); if (b) foot.value.set(b.pos[0], YARD, b.pos[2], /* It hops in from the side. */ now === "intro" ? soft(0.6, 0.95, b.t / b.len) : 1);
      if (!red) clock += dt; for (const x of pool.values()) x.n = 0;
      // The cars: in yellow they roll out, in red they stand. In the farewell they stand too, for the children.
      cars.forEach((c, i) => { const want = red || (over && now === "out") ? 1 : now === "yellow" ? 0.55 : 0; c.hold += (want - c.hold) * ease(want > c.hold ? 7 : 2.5); c.x += c.v * (1 - c.hold) * dt; if (c.x > REACH) c.x -= 2 * REACH; paint = colors[i % 3]; m.compose(p.set(c.x, YARD + 0.05, CROSS + (i % 2 ? 1.5 : -1.5)), q, size.setScalar(SCALE)); m.multiply(TILT.makeRotationX(0.06 * c.hold)); racers.far(m, "car", put); });
      const glad = now === "hurt" || over || now === "dazed" ? 1 : now === "green" ? 0.4 : 0.05; look1 += ((red ? 0 : Math.max(-0.7, Math.min(0.7, Math.sin(clock * 0.7) * 0.6))) - look1) * ease(4); stands.forEach((x, i) => { let seat = 0; racers.stand(x, clock + i * 5, look1 * (i ? -1 : 1), glad, (name, k) => { paint = colors[seat++ % 3]; put(name, k); }); });
      for (const x of pool.values()) for (const o of x.parts) { o.count = x.n; o.visible = x.n > 0; o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; }
      const want: KidAct = now === "hurt" || over ? "cheer" : now === "green" || now === "dazed" ? "point" : now === "yellow" ? "hide" : now === "red" ? "idle" : "wave"; if (want !== doing) { doing = want; seats.forEach((_, i) => kids.act(i, want, red ? 0 : i * 0.13)); }
      for (let i = 0; i < 3; i++) { kids.place(4 + i, over ? light.seats[i] : m.makeScale(0, 0, 0)); if (over) kids.act(4 + i, light.acts[i]); } if (!red) kids.update(dt); else kids.update(dt * 0.25);
      // The marks. Yellow: an amber ring comes together around the rocket. Red: it runs down, wait. Then gold: here.
      const fight = s.phase === "boss", warn = now === "yellow", left = b ? 1 - Math.min(1, b.t / Math.max(0.1, b.len)) : 0; wait += ((fight && (red || warn) && !(red && (v.caught ?? 0) > 0) ? 1 : 0) - wait) * ease(red || warn ? 14 : 9);
      const open = now === "green" ? 0 : now === "dazed" ? 1 : warn && s.tip === "ball" ? 2 : -1; if (open >= 0 && aim < 0.05) target = open; aim += ((fight && open >= 0 && open === target ? 1 : 0) - aim) * ease(12);
      marks.begin(); if (wait > 0.02) marks.add(r, warn ? 2.05 + 1.3 * left : 2.05, 0, red ? left : 1, red ? 1 : 0, wait);
      if (fight && (v.caught ?? 0) > 0) marks.add(r, 3.4, 3, 1 - v.caught!, 0, Math.min(1, v.caught! * 2.5));
      if (target >= 0) { goal.copy(target === 0 ? light.green : target === 1 ? light.eye : light.red); if (goal.lengthSq() < 0.1) goal.copy(spots[target]); marks.add(goal, target === 1 ? 1.9 : 1.75, 1, target === 2 ? 0 : (v.fill ?? 0), 0, aim);
        // Too far to the side: the star lamp hears only whoever is in front of it.
        const far = Math.abs(r.x) - BEFORE; if (target === 0 && far > 0) for (let i = 0; i < 3; i++) { p.set(r.x - Math.sign(r.x) * (2.3 + i * 1.15), r.y, r.z); marks.add(p, r.x < 0 ? 0.72 : -0.72, 2, i, 0, aim * Math.min(1, far * 2)); } }
      marks.end(); arrow.update(p.copy(goal).addScaledVector(Y, target === 1 ? 0.9 : 0.2), Y, EYE, fight && target >= 0 ? aim * 0.55 : 0, false);
    },
    dispose() { kids.dispose(); air.release(); marks.dispose(); arrow.dispose(); ground.geometry.dispose(); ground.material.dispose(); props.dispose(); rocks?.dispose(); for (const x of pool.values()) for (const o of x.parts) o.dispose(); },
  };
}
const TILT = new Matrix4(), EYE = new Vector3(0, 3.4, 42);
