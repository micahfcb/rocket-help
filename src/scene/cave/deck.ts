/**
 * The last fire of the sea: the deck of the ferry on the open water, with fog all around. It is no cave. The chimney is the hole where the fires come out.
 * Nobody says that the ferry is a whale. After each wave of fire it breathes: the water sinks along its sides, rings run out and the lamps swing. At the end it opens its eyes, lifts its tail and thanks with a fountain.
 * The real ship is the model `deckship`, posed by whale.ts. Without it, painted stand-ins are drawn.
 * The deck itself never moves, because fires and rocket have fixed places in the rules. So the sea moves instead.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, Vector4, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier, V3 } from "../../contract.ts";
import { CAVE_FLOOR, caveZ } from "../../sim/cave.ts";
import { randomFrom } from "../globe/layout.ts";
import { createOpenAir } from "../globe/sea-air.ts";
import { createFogBanks, createOpenWater, PRE, SOFT } from "../globe/sea-arena.ts";
import { washUniform } from "../globe/sea-ground.ts";
import { box, CREAM, DARK, gable, pole, put, RED, round, sewBits, TEAL, WARM, WOOD, type Bit } from "../globe/sea-props.ts";
import { seaSet } from "../globe/sea-real.ts";
import { has, thing } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { poseFerry } from "../whale.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";

/** Water under the deck while the whale has breathed in, and how far it sinks along the hull. */
const WATER_AT = CAVE_FLOOR - 1.0, SINK = 0.75, BACK = "#35596e", BELLY = "#c8432e", MOON_AT = new Vector4(0.36, 0, -0.93, 0.145), EYE = new Vector3(3.55, -0.55, -7.1), HALF: [number, number] = [4.5, 8.5];
type Deck = { half: [number, number]; hole: V3 };
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const deckOf = (place: PlaceDef): Deck => (place.inside.deck ?? { half: HALF, hole: [0, CAVE_FLOOR, caveZ(place) - 4.4] });

export const holeOf = (place: PlaceDef) => deckOf(place).hole;

/** Planks along the ship, cut to its round outline. The tone changes from plank to plank. */
function planks(a: number, b: number): BufferGeometry {
  const at: number[] = [], tone: number[] = [], rnd = randomFrom(5), n = 21, w = (2 * a) / n, end = (x: number) => b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2));
  const quad = (x0: number, x1: number, z00: number, z01: number, z10: number, z11: number, k: number) => { for (const [x, z] of [[x0, z00], [x0, z01], [x1, z11], [x0, z00], [x1, z11], [x1, z10]]) { at.push(x, 0, z); tone.push(k, k, k); } };
  for (let i = 0; i < n; i++) {
    const x0 = -a + i * w, x1 = x0 + w, e0 = end(x0), e1 = end(x1), cut = [-1, -0.45 + rnd() * 0.3, 0.2 + rnd() * 0.4, 1], g = 0.022;
    for (let k = 0; k < 3; k++) { const lo = cut[k], hi = cut[k + 1], c = 0.78 + rnd() * 0.36; quad(x0 + g, x1 - g, lo * e0 + (k ? g : 0), hi * e0, lo * e1 + (k ? g : 0), hi * e1, c); }
  }
  const s = new BufferGeometry(); s.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); s.setAttribute("normal", new BufferAttribute(new Float32Array(at.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); s.setAttribute("color", new BufferAttribute(new Float32Array(tone), 3)); return s;
}

/** The hull, the rail and everything that stands on the deck. Origin on the deck in the middle, bow toward -z. `hole`: the foot of the chimney. */
function ship([a, b]: [number, number], hole: Vector3, low: boolean): Bit[] {
  const out: Bit[] = [], n = low ? 40 : 64, ring = (r: number, k = 0) => new Vector3(Math.sin(k) * a * r, 0, Math.cos(k) * b * r);
  // A lathe, stretched to the outline. A little too round for a ship.
  const hull = (from: number, to: number) => { const pts: Vector2[] = []; for (let i = 0; i <= 10; i++) { const y = from + ((to - from) * i) / 10; pts.push(new Vector2(1.36 * Math.sqrt(Math.max(0.0001, 1 - ((y + 2.0) / 2.75) ** 2)), y)); } return new LatheGeometry(pts, n).scale(a, 1, b); };
  out.push({ shape: hull(-3.6, -1.35), color: BELLY }, { shape: hull(-1.35, -0.28), color: BACK }, { shape: put(new CylinderGeometry(1, 1, 0.1, n), 0, -0.08, 0, 0, 0, 0, a * 1.02, 1, b * 1.02), color: "#4a3428" }, { shape: planks(a, b), color: "#96745c" });
  out.push({ shape: new LatheGeometry([[1.055, -0.30], [1.06, 0.06], [1.045, 0.16], [1.01, 0.17], [0.995, 0.08], [0.995, -0.06]].reverse().map(([r, y]) => new Vector2(r, y)), n).scale(a, 1, b), color: CREAM });
  // The mouth: a long smile around the bow, right over the water. And red cheeks. The pilot sees them only at the end.
  const skin = (k: number, y: number, over = 0.04) => { const r = 1.36 * Math.sqrt(1 - ((y + 2.0) / 2.75) ** 2) + over / 4; return new Vector3(Math.sin(k) * a * r, y, -Math.cos(k) * b * r); }, smile = Array.from({ length: 17 }, (_, i) => { const k = (i / 8 - 1) * 0.98; return skin(k, -1.62 + 0.72 * Math.abs(k / 0.98) ** 2.2); });
  out.push({ shape: new TubeGeometry(new CatmullRomCurve3(smile), low ? 28 : 48, 0.075, 6), color: "#16262f" }); for (const x of [-1, 1]) { const at = skin(x * 1.12, -1.12, 0); out.push({ shape: put(new SphereGeometry(0.42, 16, 10), at.x, at.y, at.z, 0, x * 2.0, 0, 1.2, 0.8, 0.3), color: "#e07a66" }); }
  // Lamps on posts, with a rope from one to the next.
  const posts = 12; for (let i = 0; i < posts; i++) {
    const k = ((i + 0.5) / posts) * 6.2832, p = ring(1.025, k), q = ring(1.025, k + 6.2832 / posts), way = q.clone().sub(p); out.push({ shape: pole(0.05, 0.07, 1.35, p.x, 0.68, p.z, 7), color: WOOD });
    for (let j = 0; j < 4; j++) { const s = (t: number) => p.clone().addScaledVector(way, t).setY(1.28 - 1.5 * t * (1 - t)), f = s(j / 4), g = s((j + 1) / 4), d = g.clone().sub(f), l = d.length(), m = new Matrix4().compose(f.add(g).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d.normalize()), new Vector3(1, 1, 1)); out.push({ shape: box(0.045, 0.045, l).applyMatrix4(m), color: "#d8c8a8" }); }
  }
  // Chimney: short and wide, red and cream. Everybody takes it for one.
  const { x, z } = hole; out.push({ shape: round([[1.32, 0], [1.30, 0.16], [1.02, 0.30], [0.92, 0.34]], 32).translate(x, 0, z), color: "#4a6474" }, { shape: round([[0.92, 0.3], [0.86, 1.05]], 32).translate(x, 0, z), color: RED }, { shape: round([[0.86, 1.05], [0.84, 1.5]], 32).translate(x, 0, z), color: CREAM }, { shape: round([[0.84, 1.5], [0.83, 1.86], [0.93, 1.9], [0.94, 2.02], [0.80, 2.03], [0.72, 1.9], [0.72, 0.4]], 32).translate(x, 0, z), color: RED }, { shape: put(new CylinderGeometry(0.72, 0.72, 0.02, 24), x, 0.9, z), color: "#160f10" });
  // The wheelhouse behind it, with warm windows.
  const h = z - 2.35; out.push({ shape: box(2.5, 1.7, 1.5, x, 0.85, h), color: CREAM }, { shape: box(2.8, 0.14, 1.8, x, 1.74, h), color: RED }, { shape: box(1.7, 0.75, 1.0, x, 2.15, h), color: CREAM }, { shape: gable(2.2, 0.55, 1.5, x, 2.5, h), color: TEAL });
  for (const f of [-1, 1]) for (const s of [-0.78, 0, 0.78]) if (f > 0 || s) out.push({ shape: box(0.5, 0.55, 0.08, x + s, 1.12, h + 0.76 * f), color: WARM, glow: 1.5 }); out.push({ shape: box(0.6, 1.2, 0.08, x, 0.62, h - 0.76), color: "#5a2a22" }); for (const s of [-1, 1]) out.push({ shape: box(0.08, 0.55, 0.7, x + 1.26 * s, 1.12, h), color: WARM, glow: 1.5 }, { shape: box(0.08, 0.34, 0.6, x + 0.86 * s, 2.18, h), color: WARM, glow: 1.5 }); for (const f of [-1, 1]) out.push({ shape: box(1.2, 0.34, 0.08, x, 2.18, h + 0.51 * f), color: WARM, glow: 1.6 });
  // Cargo at the edge: barrels, crates, rope, two rings. The middle stays free.
  for (const [cx, cz, s] of [[-3.25, -3.5, 1], [-3.65, -2.75, 0.85], [3.6, 3.0, 1], [2.9, 6.1, 0.9]] as const) out.push({ shape: round([[0, 0], [0.30, 0], [0.38, 0.35], [0.38, 0.5], [0.30, 0.85], [0, 0.85]], 16).scale(s, s, s).translate(cx, 0, cz), color: "#8a5a3a" }, { shape: put(new TorusGeometry(0.375, 0.03, 5, 18), cx, 0.27 * s, cz, Math.PI / 2, 0, 0, s), color: DARK }, { shape: put(new TorusGeometry(0.375, 0.03, 5, 18), cx, 0.58 * s, cz, Math.PI / 2, 0, 0, s), color: DARK });
  for (const [cx, cz, s, t] of [[3.3, -3.2, 0.85, 0.3], [3.75, -2.35, 0.6, -0.2], [-3.55, 3.6, 0.9, 0.5], [-2.7, 6.2, 0.7, 0.1]] as const) out.push({ shape: box(s, s, s, cx, s / 2, cz, 0, t), color: "#a8825a" }, { shape: box(s * 1.04, s * 0.12, s * 1.04, cx, s * 0.86, cz, 0, t), color: "#7a5a3e" }, { shape: box(s * 1.04, s * 0.12, s * 1.04, cx, s * 0.12, cz, 0, t), color: "#7a5a3e" });
  for (const [cx, cz] of [[-3.7, 0.3], [2.0, 7.0]] as const) for (let i = 0; i < 3; i++) out.push({ shape: put(new TorusGeometry(0.42 - i * 0.05, 0.075, 6, 22), cx, 0.07 + i * 0.12, cz, Math.PI / 2), color: "#d8b888" });
  return out;
}
/** What the ferry really is. The eyes are outside on the hull, where the pilot cannot see them while it burns. */
function tail(): Bit[] { return [{ shape: put(new ConeGeometry(2.2, 8.5, 24), 0, 1.5, 2.4, 0.72, 0, 0, 1, 1, 0.7), color: BACK }, ...[-1, 1].map((x) => ({ shape: put(new SphereGeometry(1, 22, 12), x * 2.1, 5.0, 5.35, 0.9, x * 0.55, x * -0.22, 2.6, 0.34, 1.25), color: BACK }))]; }
const fins = (): Bit[] => [-1, 1].map((x) => ({ shape: put(new SphereGeometry(1, 20, 12), x * 5.7, -1.35, -2.2, 0, x * 0.5, x * -0.45, 2.6, 0.32, 1.2), color: BACK }));
const eyeball = (): Bit[] => [{ shape: new SphereGeometry(0.86, 28, 18), color: "#fbf6ea", glow: 0.12 }, { shape: put(new SphereGeometry(0.62, 24, 14), 0, 0, 0.33, 0, 0, 0, 1, 1, 0.95), color: "#2f8a9c" }, { shape: put(new SphereGeometry(0.44, 22, 12), 0, 0, 0.56, 0, 0, 0, 1, 1, 0.9), color: "#10202c" }, { shape: put(new SphereGeometry(0.15, 12, 8), 0.17, 0.2, 0.86, 0, 0, 0, 1, 1, 0.4), color: "#ffffff", glow: 1.2 }, { shape: put(new SphereGeometry(0.08, 10, 6), -0.16, -0.12, 0.90, 0, 0, 0, 1, 1, 0.4), color: "#ffffff", glow: 0.8 }];
/** Half a ball over the eye. Shut it hides all of it. */
const lid = (): Bit[] => [{ shape: new SphereGeometry(1.0, 28, 16, 0, 6.2832, 0, Math.PI / 2 + 0.12), color: BACK }, { shape: put(new TorusGeometry(0.98, 0.05, 6, 30), 0, -0.1, 0, Math.PI / 2), color: "#1c2e3a" }];

/** Foam along the hull, and the rings that run out when the whale breathes. */
function hem([a, b]: [number, number], ring: { value: number }): Mesh<BufferGeometry, ShaderMaterial> {
  const m = new Mesh(new RingGeometry(1.2, 3.0, 64, 1).rotateX(-Math.PI / 2).scale(a, 1, b), new ShaderMaterial({
    ...PRE, uniforms: { ...look, uRing: ring }, vertexShader: "varying vec3 vW; varying vec2 vQ; void main() { vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW; varying vec2 vQ; uniform float uRing;
      void main() { float r = length(vQ / vec2(${a.toFixed(2)}, ${b.toFixed(2)})); vec4 n = texture2D(uNoise, vW.xz * .16 + uTime * .012); float lace = n.r * .6 + n.g * .5, side = r - 1.33 + (lace - .5) * .10 + .012 * sin(uTime * 1.1);
        float foam = smoothstep(.07, .0, abs(side)) * .95 + smoothstep(.22, .0, side) * smoothstep(.45, .75, lace) * .5, out1 = 1.35 + uRing * 1.5; foam += smoothstep(.10, .0, abs(r - out1 + (lace - .5) * .12)) * smoothstep(0., .1, uRing) * smoothstep(1., .5, uRing) * .8;
        float cover = clamp(foam, 0., 1.) * .85 * smoothstep(3.0, 2.5, r); vec3 c = shadeFinish(vec3(.72, .86, .98) + spotLight(vW, vec3(0., 1., 0.)) * .5, vW);${SOFT} }`,
  })); m.renderOrder = 1; return m;
}
/** The fountain: a column of water, and a crown that falls back around it. y from 0 at the hole to 1 at the top. */
function fountain(u: { uHigh: { value: number }; uPower: { value: number } }, low: boolean): Mesh<BufferGeometry, ShaderMaterial> {
  const pts: Vector2[] = [], n = low ? 14 : 22; for (let i = 0; i <= n; i++) pts.push(new Vector2(1, i / n)); const column = new LatheGeometry(pts, low ? 20 : 32);
  return new Mesh(column, new ShaderMaterial({
    ...PRE, uniforms: { ...look, ...u }, side: DoubleSide,
    vertexShader: `uniform float uHigh, uTime, uPower; varying vec3 vW; varying vec3 vQ; void main() {
      float k = position.y, up = min(k / .62, 1.), over = max(k - .62, 0.) / .38, a = atan(position.x, position.z); // the lower part rises, the upper part falls over like a palm
      float r = mix(.66, .95, up) + .10 * sin(a * 3. + uTime * 9. - up * 6.) + over * (1.9 + .5 * sin(a * 5. + 1.)) , y = up * uHigh + (over * 1.5 - over * over * 3.9) ;
      vec4 w = modelMatrix * vec4(position.x * r, y, position.z * r, 1.); vW = w.xyz; vQ = vec3(a, k, over); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW; varying vec3 vQ; uniform float uPower;
      void main() { vec2 q = vec2(vQ.x * .955, vQ.y * 1.4 - uTime * 1.5); vec4 n = texture2D(uNoise, q * vec2(.5, .35)), m = texture2D(uNoise, q * vec2(1.5, .6) + .4); float streak = smoothstep(.36, .72, n.r * .55 + m.g * .55);
        vec3 c = mix(vec3(.16, .52, .72), vec3(1.05, 1.25, 1.35), streak) * (uSky * .5 + .55) + spotLight(vW, vec3(0., 1., 0.)) * .25; float cover = (.42 + .55 * streak) * uPower * mix(1., smoothstep(1., .25, vQ.z) * smoothstep(.2, .6, streak + .35 * (1. - vQ.z)), step(.001, vQ.z));${SOFT} }`,
  }));
}

export async function createDeck(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", def = deckOf(place), Z = caveZ(place), rnd = randomFrom(29), hole = new Vector3(def.hole[0], 0, def.hole[2] - Z), Y = new Vector3(0, 1, 0); group.name = "deck";
  const air = createOpenAir(MOON_AT), water = createOpenWater(0, Z, MOON_AT, low); group.add(air, water); await pause();
  const real = has("deckship") ? thing("deckship") : null; if (real) { real.position.set(0, CAVE_FLOOR, Z); real.rotation.y = Math.PI; real.traverse((o) => { o.frustumCulled = false; }); group.add(real); }
  const base = new Matrix4().setPosition(0, CAVE_FLOOR, Z), body = real ? null : sewBits([{ bits: ship(def.half, hole, low), at: base }, { bits: fins(), at: base }]), fluke = real ? null : sewBits([{ bits: tail(), at: new Matrix4() }]); if (body && fluke) { group.add(body, fluke); fluke.matrixAutoUpdate = false; } await pause();
  // Eyes: one ball and one lid for each side.
  const eyes = (real ? [] : [-1, 1]).map((x) => { const ball = sewBits([{ bits: eyeball(), at: new Matrix4() }]), cover = sewBits([{ bits: lid(), at: new Matrix4() }]), at = new Vector3(EYE.x * x, EYE.y + CAVE_FLOOR, EYE.z + Z), out = new Quaternion().setFromAxisAngle(Y, x * 2.05).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.12)); ball.position.copy(at); ball.quaternion.copy(out); cover.position.copy(at); group.add(ball, cover); return { x, ball, cover, out }; });
  // The paper lamps swing on their posts: one draw call, each copy turns by itself.
  const lampAt: Vector3[] = []; for (let i = 0; i < 12; i++) { const k = ((i + 0.5) / 12) * 6.2832; lampAt.push(new Vector3(Math.sin(k) * def.half[0] * 1.025, CAVE_FLOOR + 1.3, Z + Math.cos(k) * def.half[1] * 1.025)); }
  const colors = ["#ffb050", "#ff7a5a", "#ffe0a0"], hung = has("decklantern0") ? seaSet(lampAt.map((_, i) => { const k = ((i + 0.5) / 12) * 6.2832; return { name: `decklantern${i % 3}`, at: new Matrix4().makeRotationY(k).setPosition(Math.sin(k) * def.half[0] * 1.028, CAVE_FLOOR + 1.34, Z + Math.cos(k) * def.half[1] * 1.028) }; }), "deck lanterns") : null, own = hung ? null : sewBits(lampAt.map((p, i) => ({ bits: [{ shape: put(new SphereGeometry(0.26, 14, 10), 0, 0.22, 0, 0, 0, 0, 1, 1.15, 1), color: colors[i % 3], glow: 1.7 }, { shape: pole(0.09, 0.09, 0.06, 0, 0.52, 0, 8), color: WOOD }], at: new Matrix4().setPosition(p) }))), lanterns = hung?.group ?? own!; group.add(lanterns); await pause();

  const ringU = { value: 0 }, foam = hem(def.half, ringU); group.add(foam);
  const n = low ? 16 : 30, at = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + rnd() * 0.15, r = 15 + (i % 3) * 5 + rnd() * 3; at.set([Math.sin(a) * r, WATER_AT + 2.2, Z + Math.cos(a) * r * 1.15, rnd()], i * 4); } const fog = createFogBanks(at, WATER_AT, MOON_AT); fog.material.uniforms.uTall.value = 4.6; group.add(fog);
  const jetU = { uHigh: { value: 1 }, uPower: { value: 0 } }, spout = fountain(jetU, low); spout.position.set(def.hole[0], CAVE_FLOOR + 1.4, def.hole[2]); spout.frustumCulled = false; spout.renderOrder = 23.5; spout.visible = false; group.add(spout);

  const gold = new Color("#ffb45a"), lamps: Lamp[] = lampAt.filter((_, i) => i % 2 === 0).map((p) => ({ at: p.clone().add(new Vector3(0, 0.25, 0)), color: gold, power: 1.5 })); lamps.push({ at: new Vector3(def.hole[0], CAVE_FLOOR + 1.2, def.hole[2] - 1.1), color: gold, power: 2.2 });
  const v = new Vector3(), q = new Quaternion(), m = new Matrix4(), sorted = [...lamps], score = new Map<Lamp, number>(), mist = look.uMist.value, wash = washUniform.uWash.value, X = new Vector3(1, 0, 0), MIDDLE = new Vector3(); let last = look.uTime.value, thick = 1, tailUp = 0, before = 0, ring = 1, spray = 0, rise = 0;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 30)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const now = look.uTime.value, dt = Math.min(0.1, Math.max(0, now - last)); last = now; const d = state.deck, wake = d?.wake ?? 0, breath = d?.breath ?? 0, out = state.phase === "exit", r = state.rocket.pos;
      // Breath: a big one after each wave, and a small one all the time that hardly anybody sees.
      rise += ((out ? ease(wake) : 0) - rise) * (1 - Math.exp(-2 * dt)); const level = WATER_AT - SINK * breath - 0.95 * rise - 0.06 * Math.sin(now * 0.75); water.position.y = level; foam.position.set(0, level + 0.03, Z);
      if (breath > 0.05 && before <= 0.05) ring = 0; before = breath; ring = Math.min(1, ring + dt / 2.6); ringU.value = ring >= 1 ? 0 : ring; lanterns.rotation.set(0, 0, 0); lanterns.position.y = 0.05 * breath + 0.02 * Math.sin(now * 2.1);
      thick += ((out ? 0.25 : 1) - thick) * (1 - Math.exp(-1.4 * dt)); fog.material.uniforms.uThick.value = 0.12 + 0.62 * thick; mist.set(0.012 + 0.030 * thick, 1.5, level, 1);
      const over = Math.hypot(r[0] / def.half[0], (r[2] - Z) / def.half[1]) > 1.1; wash.set(r[0], level, r[2], over ? 0.35 : 0);
      // The eyes open from below, look at the rocket and blink once.
      const t = state.t, open = ease(wake) * (out && t > 3.1 && t < 3.25 ? 0.15 : 1);
      if (real) { v.set(...r).sub(real.position); poseFerry(real, { wake: out ? wake : 0, t: now, look: [Math.max(-1, Math.min(1, -v.z / 8)), Math.max(-1, Math.min(1, (v.y - 3) / 8))], blink: out && t > 3.1 && t < 3.25 ? 1 : 0 }); }
      for (const e of eyes) { e.cover.quaternion.copy(e.out).multiply(q.setFromAxisAngle(X, 1.52 - 2.45 * open)); v.set(...r).sub(e.ball.position).normalize(); m.lookAt(v, MIDDLE, Y); e.ball.quaternion.copy(e.out).slerp(q.setFromRotationMatrix(m), 0.16 * open); }
      if (fluke) { tailUp += ((out && wake > 0.6 ? 1 : 0) - tailUp) * (1 - Math.exp(-2.6 * dt)); fluke.visible = tailUp > 0.01; m.makeRotationX(-0.5 * (1 - tailUp) + 0.10 * Math.sin(now * 2.4) * tailUp).setPosition(0, CAVE_FLOOR - 1.2 - 6.5 * (1 - tailUp), Z + def.half[1] + 0.2); fluke.matrix.copy(m); fluke.matrixWorldNeedsUpdate = true; }
      // The fountain carries the rocket: its top is always right under the engine.
      const on = out && wake > 0.95 && Math.hypot(r[0] - def.hole[0], r[2] - def.hole[2]) < 2.2; spray += ((on ? 1 : 0) - spray) * (1 - Math.exp(-(on ? 9 : 5) * dt)); spout.visible = spray > 0.01; jetU.uPower.value = spray; jetU.uHigh.value = Math.max(0.4, (r[1] - 1.6 - spout.position.y) * Math.min(1, spray * 1.1));
    },
    dispose() { mist.w = 0; wash.w = 0; for (const x of [air, water, foam, fog, spout]) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } hung?.dispose(); for (const x of [body, fluke, own, ...eyes.flatMap((e) => [e.ball, e.cover])]) x?.geometry.dispose(); },
  };
}
