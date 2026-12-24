/**
 * The last fire of the pink tree: the round room inside a mirror ball. Walls, tiles and mirrors are made in `treein.ts`.
 * Here they get their life: the wall turns with the three flames, small lamps hang where two petals meet, two bowls hold bright water under a blue drop,
 * and at the end all tiles light up, the ball opens like a flower, and outside stand the night and the lit tree.
 */
import { BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, ShaderMaterial, SphereGeometry, Vector3, type Material, type WebGLRenderer } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ } from "../../sim/cave.ts";
import { lampPoints } from "../globe/tree-arena.ts";
import { NIGHT } from "../globe/tree-air.ts";
import { bowlWater } from "../globe/tree-ground.ts";
import { has, many } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { createTopStar } from "../tree.ts";
import { BALLROOM, createBallRoom, createWallMirrors, petalAt } from "../treein.ts";
import type { Cave } from "./index.ts";

/** The lamps on the seam of two petals, as angles over the middle of the ball, in radians. */
const SEAM = [-0.02, 0.14, 0.30, 0.46, 0.62, 0.78, 0.94, 1.10, 1.26];
/** Seconds at the end until all tiles are lit. */
const LIT = 0.8;
/** The top of the tree behind the ball, in metres from the middle of the floor. */
const TOP = { x: 13, y: -4, z: -38, size: 3.4 };
const smooth = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

/** Only the hook with its drop, cut from the bowl outside. So inside and outside show the same sign. */
function hookOnly(from: BufferGeometry): BufferGeometry {
  const p = from.getAttribute("position"), index = from.getIndex()!, keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) { const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (t.every((v) => p.getY(v) > 0.42)) keep.push(...t); }
  const g = new BufferGeometry(); for (const name of Object.keys(from.attributes)) g.setAttribute(name, from.getAttribute(name)); g.setIndex(keep); return g;
}

export async function createBall(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", Z = caveZ(place), base = new Matrix4().setPosition(0, CAVE_FLOOR, Z); group.name = "mirror ball";
  // The night outside. It shows when the ball opens. Low over the edge the lamps of the crown shine.
  const sky = new Mesh(new SphereGeometry(80, 20, 14), new ShaderMaterial({
    uniforms: look, side: BackSide, depthWrite: false, dithering: true, vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NIGHT} varying vec3 vW;
      float points(vec3 rd, float cells, float share, float r) { vec3 p = rd * cells, i = floor(p), o = fract(p) - .5 - (vec3(shHash(i), shHash(i + 11.), shHash(i + 23.)) - .5) * .6; return step(1. - share, shHash(i + 41.)) * smoothstep(1., .3, length(o) / r) * (.5 + .8 * shHash(i + 57.)); }
      void main() {
        vec3 rd = normalize(vW - cameraPosition); float high = asin(clamp(rd.y, -1., 1.)); vec3 c = nightSky(high, .6);
        vec2 q = vec2(rd.x + rd.z * .6, rd.y * 1.4 - rd.z * .5); vec4 a = texture2D(uNoise, q * .55 + .2), b = texture2D(uNoise, q * 1.9 + a.rg * .2), d = texture2D(uNoise, q * 5.3 + b.rg * .15); float band = exp(-pow((rd.x * .8 + rd.z * .5 + .15 + (a.r - .5) * .3) * 2.6, 2.)), cloud = a.g * .42 + b.r * .42 + d.g * .16;
        c += (vec3(.05, .16, .34) * band * cloud + vec3(.80, .40, .26) * band * band * smoothstep(.38, .85, cloud) * cloud * .55) * smoothstep(.0, .3, high); c += vec3(1.0, .96, .9) * (points(rd, 24., .08, .06) * 1.8 + points(rd, 60., .10 + .2 * band, .12) * .8) * smoothstep(.02, .2, high);
        // The crown of the tree, dark rose, with its lamps.
        float edge = .06 + .10 * a.b, crown = smoothstep(edge + .02, edge - .02, high); vec3 tree = mix(vec3(.05, .012, .07), vec3(.20, .035, .15), b.g) + vec3(1.3, .72, .20) * points(rd, 34., .30, .12) * 1.6; c = mix(c, tree, crown); c += vec3(.32, .09, .16) * exp(-abs(high - edge) * 9.) * .5;
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.position.set(0, CAVE_FLOOR, Z); sky.frustumCulled = false; sky.renderOrder = -50; group.add(sky);
  // The top of the tree. The rocket flies up along it.
  const hill = new Matrix4().makeScale(TOP.size, TOP.size, TOP.size).setPosition(TOP.x, CAVE_FLOOR + TOP.y, Z + TOP.z), tops: InstancedMesh[] = has("top") ? many("top", 1) : [], star = has("topstar") ? createTopStar() : null;
  for (const t of tops) { t.setMatrixAt(0, hill); t.frustumCulled = false; t.visible = false; group.add(t); }
  if (star) { star.set(0); star.mesh.applyMatrix4(hill.clone().multiply(new Matrix4().makeTranslation(0, 6.7, 0))); star.mesh.frustumCulled = false; star.mesh.visible = false; group.add(star.mesh); }
  await pause();

  const room = createBallRoom(tier); room.group.applyMatrix4(base); group.add(room.group); await pause();
  const mirrors = createWallMirrors(2); mirrors.mesh.applyMatrix4(base); group.add(mirrors.mesh);

  // Two bowls of glass with water, and the drop on its hook behind each of them, seen from the middle.
  const spots = place.inside.pools.map(([x, , z]) => new Matrix4().makeRotationY(Math.atan2(-x, Z - z)).setPosition(x, CAVE_FLOOR, z)), copies: InstancedMesh[] = has("glassbowl") ? many("glassbowl", spots.length) : [], owned: BufferGeometry[] = [];
  for (const c of copies) spots.forEach((m, i) => c.setMatrixAt(i, m));
  if (has("meltbowl")) for (const h of many("meltbowl", spots.length)) { const g = hookOnly(h.geometry); owned.push(g); const c = new InstancedMesh(g, h.material as Material, spots.length); spots.forEach((m, i) => c.setMatrixAt(i, m.clone().multiply(new Matrix4().makeScale(0.86, 0.95, 0.86).setPosition(0, 0.05, 0.62)))); h.dispose(); copies.push(c); }
  for (const c of copies) { c.frustumCulled = false; group.add(c); }
  const pool = new CircleGeometry(1.2, low ? 24 : 40).rotateX(-Math.PI / 2), depth = new Float32Array(pool.getAttribute("position").count); depth[0] = 1; pool.setAttribute("aDepth", new BufferAttribute(depth, 1));
  const parts = spots.map((m) => pool.clone().applyMatrix4(m).translate(0, 0.72, 0)), water = new Mesh(mergeGeometries(parts)!, bowlWater(true)); pool.dispose(); for (const g of parts) g.dispose(); water.renderOrder = 1; water.frustumCulled = false; water.name = "water"; group.add(water);

  // A string of small lamps on each seam. It moves with its petal, so the open flower wears them too.
  const seams: Vector3[] = SEAM.flatMap((h, k) => [-1, 1].filter((s) => (k + (s > 0 ? 1 : 0)) % 2 === 0).map((s) => { const a = (s * Math.PI) / BALLROOM.petals, r = BALLROOM.radius - 0.35; return new Vector3(Math.sin(a) * Math.cos(h) * r, Math.sin(h) * r + BALLROOM.middle, Math.cos(a) * Math.cos(h) * r - BALLROOM.foot); }));
  // The same lamps wind around the top of the tree. The closed wall hides them.
  const turns = low ? 70 : 130, wound = Array.from({ length: turns }, (_, i) => { const k = Math.sqrt(i / turns), h = 0.7 + 5.4 * k, a = (1 - (1 - k) ** 1.5) * 6.5 * Math.PI * 2, r = 4.5 * (1 - k) ** 1.25 + 0.22; return [TOP.x + Math.sin(a) * r * TOP.size, TOP.y + h * TOP.size, TOP.z + Math.cos(a) * r * TOP.size]; }).flat();
  const hung = seams.length * BALLROOM.petals, count = hung + wound.length / 3, on = { value: 0 }, lamps = lampPoints([...new Array(hung * 3).fill(0), ...wound], Array.from({ length: count }, (_, i) => (i < hung ? 0.05 + (0.6 * (i % seams.length)) / seams.length : -1)), tier, { value: 0 }, on), spot = lamps.geometry.getAttribute("position") as BufferAttribute; lamps.applyMatrix4(base); group.add(lamps);
  const petal = new Matrix4(), v = new Vector3(); let was = [-1, -1];
  const hang = (open: number, turn: number) => { if (open === was[0] && turn === was[1]) return; was = [open, turn]; let n = 0; for (let i = 0; i < BALLROOM.petals; i++) { petalAt(i, open, turn, petal); for (const s of seams) { v.copy(s).applyMatrix4(petal); spot.setXYZ(n++, v.x, v.y, v.z); } } spot.needsUpdate = true; };
  await pause();

  const angle = (x: number, z: number) => Math.atan2(x, Z - z), shown = [1, 1]; let turn = 0, before: number | null = null, last = look.uTime.value;
  hang(0, 0);
  return {
    group, lamps: () => [],
    update(state: LevelState) {
      const now = look.uTime.value, dt = Math.min(0.1, Math.max(0, now - last)), hall = state.hall, f = state.fires[0], out = state.phase === "exit"; last = now;
      // The wall turns as far as the real flame goes along it. The way in and a new game start at rest.
      if (f && hall && hall.turn > 0) { const a = angle(f.pos[0], f.pos[2]); if (before !== null) turn -= Math.atan2(Math.sin(a - before), Math.cos(a - before)); before = a; } else before = f ? angle(f.pos[0], f.pos[2]) : null;
      const open = out ? hall?.open ?? 0 : 0, light = out ? smooth(state.t / LIT) : 0; room.set(open, light, turn); hang(open, turn); on.value = Math.max(0.55, light);
      for (const t of tops) t.visible = open > 0; if (star) star.mesh.visible = open > 0;
      for (let i = 0; i < 2; i++) {
        const m = state.mirrors?.[i]; if (!m) continue; const empty = m.rest > 0; mirrors.put(i, angle(m.pos[0], m.pos[2]), Math.hypot(m.pos[0], m.pos[2] - Z));
        // After the water the glass stays empty. The picture grows back slowly.
        shown[i] = empty ? 0 : shown[i] + (1 - shown[i]) * (1 - Math.exp(-4 * dt)); mirrors.set(i, m.on * (empty ? 1 : shown[i]), empty ? 1.7 : m.wash);
      }
    },
    dispose() { room.dispose(); star?.dispose(); mirrors.dispose(); for (const o of [...copies, ...tops]) o.dispose(); for (const g of owned) g.dispose(); for (const o of [sky, water]) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } lamps.geometry.dispose(); lamps.material.dispose(); },
  };
}
