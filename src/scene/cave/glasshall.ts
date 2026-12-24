/**
 * The last fire of the vegetable planet: a round bright hall of glass, no cave. The compost heap lies at its far end, with three holes and three carrots (`state.holes`, `state.heap`).
 * The fire looks out of one hole, dives, and runs to the next one: a hump runs over the heap, and the carrot of that hole wiggles, with the same sign as outside.
 * At the end the roof opens like a flower, the greatest fountain lifts the rocket, and vegetables rain.
 */
import { BackSide, DataTexture, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Raycaster, ShaderMaterial, SphereGeometry, TextureLoader, Vector3, type InstancedMesh, type Material, type Object3D, type Texture, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier, V3 } from "../../contract.ts";
import { asset, get } from "../../asset.ts";
import { CAVE_FLOOR, caveZ } from "../../sim/cave.ts";
import { createHallFloor, HALL, HALL_SKY, hallPetal, hallPlaces } from "../farm.ts";
import { createCarrots } from "../globe/farm-carrots.ts";
import { COALS } from "../globe/farm-digs.ts";
import { randomFrom } from "../globe/layout.ts";
import { box, put, sewBits, type Bit } from "../globe/sea-props.ts";
import { seaSet } from "../globe/sea-real.ts";
import { seaHero } from "../hero-hole.ts";
import { changed, has, many } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import type { Cave } from "./index.ts";

/** These come from the pack of the planet, so they are sewn apart from the hall. */
const FROM_FARM = new Set(["heap", "rainbarrel", "wheelbarrow", "can"]);
/** What rains at the end: model, size, how many (fewer on low). */
const RAIN: [string, number, number][] = [["carrot", 0.30, 12], ["pumpkin0far", 0.34, 8], ["cabbage0far", 0.17, 10]];

/** Until the pack `glasshall` is there: the iron, the brick beds and dark bushes, so that light, view and times can be judged. */
function plainWall(): Bit[] {
  const w = HALL.wall * Math.tan(Math.PI / 12), z = HALL.wall, out: Bit[] = [{ shape: box(w * 2, 0.95, 0.3, 0, 0.47, z - 1.1), color: "#8a4a36" }, { shape: box(w * 2, 0.14, 0.18, 0, HALL.eave, z), color: "#1f7a6c" }, { shape: box(0.22, HALL.eave, 0.22, w, HALL.eave / 2, z), color: "#1f7a6c" }];
  for (let i = -2; i <= 2; i++) out.push({ shape: box(0.07, HALL.eave, 0.07, (i * w) / 2.6, HALL.eave / 2, z), color: "#dfe8e0" }); for (let i = 0; i < 9; i++) out.push({ shape: put(new SphereGeometry(1, 10, 7), ((i - 4) * w) / 4.4, 1.5 + (i % 3) * 0.75, z - 0.5, 0, i, 0, 0.85, 1.2, 0.5), color: ["#1c4a24", "#245a28", "#17402a"][i % 3] }); return out;
}
function plainPetal(): Bit[] {
  const w = HALL.wall * Math.tan(Math.PI / 12), out: Bit[] = [], line = [[0, 0], [0, 1.6], [-0.9, 3.9], [-3.6, 6.2], [-8, 8.2], [-12.7, 9.7]];
  for (let i = 0; i < line.length - 1; i++) { const [z0, y0] = line[i], [z1, y1] = line[i + 1], l = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(z1 - z0, y1 - y0), k = (HALL.wall + (z0 + z1) / 2) / HALL.wall; for (const s of [-1, -0.33, 0.33, 1]) out.push({ shape: put(box(Math.abs(s) === 1 ? 0.16 : 0.06, l, 0.1), s * w * k, (y0 + y1) / 2, (z0 + z1) / 2, a), color: Math.abs(s) === 1 ? "#1f7a6c" : "#dfe8e0" }); out.push({ shape: box(w * 2 * k, 0.06, 0.06, 0, y1, z1), color: "#dfe8e0" }); } return out;
}

export async function createGlasshall(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", Z = caveZ(place), base = new Matrix4().setPosition(0, CAVE_FLOOR, Z), real = has("hallwall0"), rnd = randomFrom(77); group.name = "glasshall";
  // The same sky as in the panes. It shows when the roof opens.
  const sky = new Mesh(new SphereGeometry(70, 20, 14), new ShaderMaterial({
    uniforms: look, side: BackSide, depthWrite: false, dithering: true, vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HALL_SKY} varying vec3 vW;
      void main() { gl_FragColor = vec4(shadeGrade(hallSky(normalize(vW - cameraPosition), uSun, uSunColor)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.position.set(0, CAVE_FLOOR, Z); sky.frustumCulled = false; sky.renderOrder = -50; group.add(sky); await pause();

  const places = hallPlaces().map((p) => ({ name: p.name, at: base.clone().multiply(p.at) })), sets = [places.filter((p) => FROM_FARM.has(p.name)), places.filter((p) => !FROM_FARM.has(p.name))].map((list) => list.filter((p) => has(p.name))).filter((l) => l.length).map((l, i) => seaSet(l, `hall things ${i}`)); for (const s of sets) { s.group.traverse((o) => { o.frustumCulled = false; }); group.add(s.group); } await pause();
  const plain = real ? null : sewBits(Array.from({ length: 12 }, (_, i) => ({ bits: plainWall(), at: base.clone().multiply(new Matrix4().makeRotationY(((30 * i + 15) * Math.PI) / 180)) }))); if (plain) { plain.frustumCulled = false; group.add(plain); }
  // The floor. Its picture says where sun and earth lie.
  let picture: Texture; try { if (!real) throw new Error("no pack yet"); const file = URL.createObjectURL(await (await get(asset("models/glasshall-floor.webp"))).blob()); try { picture = await new TextureLoader().loadAsync(file); } finally { URL.revokeObjectURL(file); } } catch { picture = new DataTexture(new Uint8Array([190, 0, 200, 255]), 1, 1); }
  const floor = createHallFloor(picture); floor.position.set(0, CAVE_FLOOR + 0.01, Z); floor.frustumCulled = false; group.add(floor); await pause();
  const petals: InstancedMesh[] = has("hallpetal") ? many("hallpetal", 12) : [], plainPetals = petals.length ? [] : Array.from({ length: 12 }, () => sewBits([{ bits: plainPetal(), at: new Matrix4() }])); for (const p of petals) { p.frustumCulled = false; group.add(p); } for (const p of plainPetals) { p.frustumCulled = false; p.matrixAutoUpdate = false; group.add(p); }
  const m = new Matrix4(), m1 = new Matrix4(); let roof = -1;
  const openRoof = (k: number) => { if (k === roof) return; roof = k; for (let i = 0; i < 12; i++) { m.multiplyMatrices(base, hallPetal(i, k, m1)); for (const p of petals) p.setMatrixAt(i, m); if (plainPetals[i]) { plainPetals[i].matrix.copy(m); plainPetals[i].matrixWorldNeedsUpdate = true; } } for (const p of petals) p.instanceMatrix.needsUpdate = true; floor.material.uniforms.uOpen.value = Math.min(1, Math.max(0, k)); }; openRoof(0);

  // Three carrots. When one pops it flies to the front and lies on the tiles.
  const holes = place.inside.heap!.holes, carrots = createCarrots(place, low, holes.map((h) => ({ at: h, out: [Math.sign(h[0]) * 0.55 || 0.35, 0, 1] as V3, drop: h[1] - CAVE_FLOOR - 0.2 }))); group.add(carrots.group); await pause();
  // The hump follows the skin of the heap. Its height is measured once, on the lines between the holes.
  // It runs in a bow on the side of the player, or the crest of the heap would hide it.
  const STEPS = 24, bow = (k: number) => 1.5 * Math.sin(Math.PI * k), heights = new Map<string, Float32Array>(), key = (a: number, b: number) => `${Math.min(a, b)} ${Math.max(a, b)}`;
  { const ray = new Raycaster(), from = new Vector3(), down = new Vector3(0, -1, 0), heap: Object3D[] = has("heap") ? many("heap", 1) : []; for (const h of heap as InstancedMesh[]) h.setMatrixAt(0, base.clone().multiply(hallPlaces().find((p) => p.name === "heap")!.at));
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) { const line = new Float32Array(STEPS + 1); for (let i = 0; i <= STEPS; i++) { const k = i / STEPS; from.set(holes[a][0] + (holes[b][0] - holes[a][0]) * k, 4, holes[a][2] + (holes[b][2] - holes[a][2]) * k + bow(k)); ray.set(from, down); const hit = ray.intersectObjects(heap, false)[0]; line[i] = hit ? hit.point.y : holes[a][1] - 0.4; }
      // A throat is no way: at both ends it keeps the height of the rim.
      for (let i = 0; i <= STEPS; i++) line[i] = Math.max(line[i], Math.min(holes[a][1], holes[b][1]) - 0.7); heights.set(key(a, b), line); }
    for (const h of heap as InstancedMesh[]) h.dispose(); }
  const coals: Material | null = has("hump") ? changed("hump", COALS) : null, humps = many("hump", 1); for (const h of humps) { if (coals) h.material = coals; h.frustumCulled = false; h.visible = false; group.add(h); }
  let from = 0, to = 0, risen = 0; const p = new Vector3(), a = new Vector3(), b = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), size = new Vector3(), q = new Quaternion(), e = new Euler();
  const skin = (k: number, out: Vector3) => { const line = heights.get(key(from, to)), h0 = holes[from], h1 = holes[to]; let h = h0[1]; if (line) { const s = Math.min(STEPS - 1e-3, Math.max(0, (from < to ? k : 1 - k) * STEPS)), i = Math.floor(s); h = line[i] + (line[i + 1] - line[i]) * (s - i); } return out.set(h0[0] + (h1[0] - h0[0]) * k, h, h0[2] + (h1[2] - h0[2]) * k + bow(k)); };

  // A drop that grows at the tap and falls.
  const drops = has("tapdrop") ? many("tapdrop", 1) : [], barrel = places.find((v) => v.name === "rainbarrel")!.at; for (const d of drops) { d.frustumCulled = false; group.add(d); }
  // The rain of vegetables: thrown up by the fountain, one after the other. They jump once and lie still.
  type Bit1 = { start: number; vx: number; vz: number; vy: number; spin: number; size: number; seed: number }; const rain = RAIN.map(([name, s, n]) => { const count = low ? Math.ceil(n * 0.6) : n, copies = many(name, count); for (const c of copies) { c.frustumCulled = false; c.visible = false; group.add(c); }
    return { copies, bits: Array.from({ length: count }, (): Bit1 => { const w = rnd() * 6.283, r = 1.6 + 4.6 * rnd(); return { start: 1.15 + 1.9 * rnd(), vx: Math.cos(w) * r, vz: Math.sin(w) * r * 0.8 + 0.6, vy: 5 + 4 * rnd(), spin: 2 + 5 * rnd(), size: s * (0.8 + 0.45 * rnd()), seed: rnd() * 6.283 }; }), low: name === "carrot" ? 0.25 : 0.1 }; });
  let last = look.uTime.value;
  return {
    group, lamps: () => [],
    update(state: LevelState) {
      const now = look.uTime.value, dt = Math.min(0.1, Math.max(0, now - last)), f = state.fires[0], heap = state.heap, r = state.rocket.pos; last = now; carrots.update(state, dt, p.set(...r));
      seaHero.value.set(r[0], r[1], r[2], state.phase === "exit" ? 0 : 1);
      // The run: `heap.at` is already the hole to which it runs.
      const runs = !!f && !!heap && f.size > 0 && (f.under ?? 0) > 0.5; if (heap && !runs) from = heap.at; else if (heap) to = heap.at;
      risen += ((runs && from !== to ? 1 : 0) - risen) * (1 - Math.exp(-(runs ? 9 : 12) * dt)); for (const h of humps) h.visible = risen > 0.03 && from !== to;
      if (risen > 0.03 && from !== to && f) {
        const d = holes[to][0] - holes[from][0], k = Math.min(1, Math.max(0, (f.pos[0] - holes[from][0]) / d)), t = now * 9; skin(k, p); skin(Math.max(0, k - 0.05), a); skin(Math.min(1, k + 0.05), b); z.copy(b).sub(a).normalize(); x.set(0, 1, 0).cross(z).normalize(); y.crossVectors(z, x);
        m.makeBasis(x, y, z).scale(size.set(1.7 + 0.04 * Math.sin(t), (2.0 + 0.16 * Math.sin(t * 1.3)) * risen, 1.6)).setPosition(p.addScaledVector(y, -0.05)); for (const h of humps) { h.setMatrixAt(0, m); h.instanceMatrix.needsUpdate = true; }
      }
      if (drops.length) { const t = (now / 1.6) % 1, fall = Math.max(0, t - 0.6) * 1.6; m.copy(barrel).multiply(m1.makeTranslation(0, Math.max(0.02, 0.33 - 4.9 * fall * fall), 0.92)); m.scale(size.setScalar(t < 0.6 ? 0.2 + 1.3 * t : fall < 0.25 ? 1 : 0.001)); for (const d of drops) { d.setMatrixAt(0, m); d.instanceMatrix.needsUpdate = true; } }
      // The end. The petals swing a little too far and come back.
      const out = state.phase === "exit", t = state.t, k = out ? heap?.roof ?? 0 : 0; openRoof(out ? k * (1 + 0.10 * Math.sin(Math.min(1, t / 1.8) * 6.283) * (t > 0.5 ? 1 : 0)) : 0);
      if (out) { const up = Math.min(1, Math.max(0, (t - 1) / 0.35)); carrots.geyser([r[0], CAVE_FLOOR, r[2]], Math.max(1.5, Math.min(r[1], CAVE_FLOOR + 13) - CAVE_FLOOR - 1.7), t < 1 ? 0 : t < 4.1 ? 0.22 * up + 0.7 * Math.min(1, Math.max(0, (t - 1.3) / 0.6)) : 0.92 + (t - 4.1)); } else if (roof === 0) carrots.geyser([0, CAVE_FLOOR - 20, 0], 1, 0);
      for (const { copies, bits, low: deep } of rain) { let n = 0; if (out) for (const c of bits) {
        const s = t - c.start; if (s <= 0) continue; const y0 = CAVE_FLOOR + 6, ground = CAVE_FLOOR + deep, land = (c.vy + Math.sqrt(c.vy * c.vy + 19 * (y0 - ground))) / 9.5, h = s < land ? y0 + c.vy * s - 4.75 * s * s : ground + Math.max(0, 2.6 * (s - land) - 4.75 * (s - land) ** 2), g = Math.min(s, land + 0.5), turn = c.spin * g;
        const l = 1.9 / Math.hypot(c.vx, c.vz); p.set(r[0] + c.vx * (g + l), h, r[2] + c.vz * (g + l)); const away = Math.hypot(p.x, p.z - Z); if (away > 11.4) { p.x *= 11.4 / away; p.z = Z + ((p.z - Z) * 11.4) / away; } m.compose(p, q.setFromEuler(e.set(turn + (s > land ? 0.4 : 0), c.seed, turn * 0.6)), size.setScalar(c.size * Math.min(1, s * 6))); for (const o of copies) o.setMatrixAt(n, m); n++; }
        for (const o of copies) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; } }
    },
    dispose() {
      seaHero.value.w = 0; carrots.dispose(); coals?.dispose(); for (const o of [...petals, ...humps, ...drops, ...rain.flatMap((v) => v.copies)]) o.dispose(); for (const s of sets) s.dispose(); for (const o of [sky, floor]) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } picture.dispose(); plain?.geometry.dispose(); for (const o of plainPetals) o.geometry.dispose();
    },
  };
}
