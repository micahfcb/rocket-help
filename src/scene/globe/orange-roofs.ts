/**
 * The fight over the roofs: the city stands below and behind the teeth, with the clock tower. Washing flies through the evening, and when the mouth breathes in it is eaten.
 * At the end the children come riding on the toothbrush, all the washing comes out again, clean, and the teeth get a nightcap.
 * In the third round a piece of street gets between, and the bite goes straight through it. Only pictures: the rules know nothing of all this.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, SphereGeometry, TubeGeometry, CatmullRomCurve3, Object3D, Quaternion, Shape, ShapeGeometry, Euler, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LevelState, Tier } from "../../contract.ts";
import { createKids } from "../cast/kids.ts";
import type { TeethActor } from "../cast/teeth.ts";
import { FAREWELL } from "../cast/teeth-pose.ts";
import { has, thing } from "../kit.ts";
import { finish } from "../shade.ts";
import { randomFrom } from "./layout.ts";
import { TINTS } from "./orange-land.ts";
import { createScenery, type Piece } from "./scenery.ts";

export type Roofs = { group: Group; update(state: LevelState, teeth: TeethActor, time: number, dt: number): void; dispose(): void };
const outline = (points: number[][], size: number): BufferGeometry => { const s = new Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x * size, y * size) : s.moveTo(x * size, y * size))); const g = new ShapeGeometry(s); g.setAttribute("color", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(1), 3)); return g; };
const SHIRT = [[-0.32, -0.55], [0.32, -0.55], [0.32, 0.15], [0.62, -0.05], [0.78, 0.22], [0.36, 0.52], [0.14, 0.52], [0, 0.42], [-0.14, 0.52], [-0.36, 0.52], [-0.78, 0.22], [-0.62, -0.05], [-0.32, 0.15]];
const SOCK = [[-0.16, 0.5], [0.16, 0.5], [0.16, -0.12], [0.42, -0.28], [0.44, -0.48], [0.1, -0.5], [-0.16, -0.3]];
const COLOURS = ["#ffffff", "#ff8a3c", "#ffd45a", "#ff6a7a", "#6fd0ff", "#fff0c0", "#a8e060"].map((h) => new Color(h));

/** A long striped nightcap whose tip falls to the side, with a ball on it. */
function nightcap(material: MeshLambertMaterial): Mesh {
  const way = new CatmullRomCurve3([[0, -0.15, 0], [0, 0.5, 0], [0.15, 1.15, 0], [0.75, 1.55, 0.1], [1.5, 1.2, 0.2], [1.75, 0.45, 0.25]].map(([x, y, z]) => new Vector3(x, y, z))), tube = new TubeGeometry(way, 36, 1, 18), at = tube.getAttribute("position"), axis = new Vector3(), v = new Vector3(), c = new Color(), paint = (g: BufferGeometry, hue: (i: number) => string) => { const n = g.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(hue(i)).toArray(a, i * 3); g.setAttribute("color", new BufferAttribute(a, 3)); return g; };
  for (let i = 0; i <= 36; i++) { way.getPointAt(i / 36, axis); const r = i < 3 ? 1.02 : 0.92 * (1 - i / 36) ** 0.8 + 0.10; for (let k = 0; k <= 18; k++) { const n = i * 19 + k; v.fromBufferAttribute(at, n).sub(axis).multiplyScalar(r).add(axis); at.setXYZ(n, v.x, v.y, v.z); } }
  tube.computeVertexNormals(); const ball = new SphereGeometry(0.30, 14, 10).translate(1.75, 0.25, 0.25), all = mergeGeometries([paint(tube, (i) => { const row = Math.floor(i / 19); return row < 3 ? "#fff4e0" : row % 6 < 3 ? "#ff7a2c" : "#ffe6b8"; }), paint(ball, () => "#ffffff")])!; tube.dispose(); ball.dispose();
  return new Mesh(all, material);
}

export function createRoofs(tier: Tier): Roofs {
  const group = new Group(), rnd = randomFrom(88), low = tier === "low", pieces: Piece[] = [], tints = TINTS.map((t) => new Color(t)), q = new Quaternion(), e = new Euler(), m = new Matrix4(), s = new Vector3(), p = new Vector3(), v = new Vector3(), Y = new Vector3(0, 1, 0); group.name = "roofs";
  // Two rows of roofs. The middle is lower, so that the tail of the teeth hangs free.
  for (const [z, y, size, step, far] of [[-21, -14.2, 1.9, 5.6, false], [-31, -13.4, 2.0, 6.2, true]] as const) for (let x = -39, i = 0; x < 40; x += step, i++) {
    const at = x + (far ? 2.6 : 0) + (rnd() - 0.5) * 1.2, down = 1.7 * Math.exp(-((at / 8) ** 2)), name = `town${Math.floor(rnd() * 4)}`; pieces.push({ name: (far || low) && has(`${name}far`) ? `${name}far` : name, at: new Matrix4().compose(new Vector3(at, y - down + (rnd() - 0.5) * 2, z + (rnd() - 0.5) * 2), q.setFromAxisAngle(Y, (rnd() - 0.5) * 0.9 - at * 0.012), s.setScalar(size * (0.92 + rnd() * 0.16))), tint: tints[[0, 3, 1, 2, 4, 3, 0, 1, 5, 2][(i + (far ? 4 : 0)) % 10]], base: 0 });
  }
  const town = createScenery(pieces, 1, "roofs"); group.add(town.group);
  const tower = has("clocktower") ? thing("clocktower") : null, hour = tower?.getObjectByName("hour"), minute = tower?.getObjectByName("minute"); if (tower) { tower.position.set(-11.5, -13.5, -37); tower.scale.setScalar(2.25); tower.rotation.y = 0.22; group.add(tower); }

  const cloth = finish(new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }), { rim: 0.3 }), each = low ? 4 : 6, sets = [outline(SHIRT, 1.15), outline(SOCK, 1.2)].map((g) => { const x = new InstancedMesh(g, cloth, each); x.frustumCulled = false; for (let i = 0; i < each; i++) x.setColorAt(i, COLOURS[Math.floor(rnd() * COLOURS.length)]); group.add(x); return x; });
  type Bit = { home: Vector3; at: Vector3; v: Vector3; size: number; turn: number }; const bits: Bit[] = Array.from({ length: each * 2 }, (_, i) => { const a = (i / (each * 2)) * 6.283 + rnd() * 0.3, home = new Vector3(Math.cos(a) * (12 + rnd() * 5), Math.sin(a) * (5.4 + rnd() * 2) + 0.5, -13 - rnd() * 6); return { home, at: home.clone(), v: new Vector3(), size: 1, turn: rnd() * 6.283 }; });

  const street: Object3D | null = has("landbite") ? thing("landbite") : null; if (street) { street.visible = false; street.scale.setScalar(1.9); group.add(street); }
  // The crew of the toothbrush: they ride in on its handle and jump for joy.
  const crew = createKids([1.75, 2.55, 3.35, 4.15].map((_, i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: i % 3 }))), cap = nightcap(cloth); group.add(crew.root, cap); crew.root.traverse((o) => { o.frustumCulled = false; }); crew.root.visible = cap.visible = false; let spat = false;
  let fall = -1, up = 0, sink = 0, act = ""; const place = new Vector3();
  return {
    group,
    update(state, teeth, time, dt) {
      const b = state.boss, { mouth, bitten } = teeth; if (!b) return; const pull = b.act === "sign" ? b.v.pull ?? Math.min(1, 0.25 + b.t / Math.max(1, b.len)) : b.act === "bite" ? 0.7 : 0;
      bits.forEach((x, i) => {
        v.copy(mouth).sub(x.at); const d = v.length() || 1; v.divideScalar(d);
        if (pull > 0) { x.v.addScaledVector(v, pull * (13 + 26 / d) * dt); p.set(-v.y, v.x, 0.2); x.v.addScaledVector(p, pull * 5 * dt); } else x.v.addScaledVector(p.copy(x.home).sub(x.at), 1.4 * dt);
        x.v.multiplyScalar(Math.exp(-(pull > 0 ? 1.1 : 1.8) * dt)); x.at.addScaledVector(x.v, dt);
        // Eaten. A new one comes from the roofs.
        if (d < 1.3) { x.at.copy(x.home); x.at.y -= 7; x.v.set(0, 2.4, 0); x.size = 0; } x.size = Math.min(1, x.size + dt * 0.8); const near = Math.min(1, d / 4);
        e.set(Math.sin(time * 1.3 + x.turn) * 0.5, Math.sin(time * 0.9 + x.turn * 2) * 0.9, x.turn + Math.sin(time * 0.7 + x.turn) * 0.5 + (pull > 0 ? time * 3 * pull : 0)); p.copy(x.at); p.y += Math.sin(time * 0.8 + x.turn) * 0.5; sets[i % 2].setMatrixAt(i >> 1, m.compose(p, q.setFromEuler(e), s.set(1 + 0.1 * Math.sin(time * 5 + x.turn), 1, 1).multiplyScalar(x.size * near)));
      });
      // The happy end.
      const end = b.act === "out", t = b.t; crew.root.visible = end && t > FAREWELL.brush - 0.2 && t < FAREWELL.stop + 0.7; cap.visible = end && t > FAREWELL.sleep - 0.9; if (!end) spat = false;
      if (crew.root.visible) { for (let i = 0; i < 4; i++) { teeth.on("brush", 1.75 + i * 0.8, 0, 0, p); p.y += 0.12; crew.act(i, t < FAREWELL.scrub ? "point" : "cheer"); crew.place(i, m.compose(p, q.setFromEuler(e.set(0, -0.25 + 0.2 * Math.sin(time * 3 + i), 0.12 * Math.sin(time * 11 + i))), s.setScalar(2.1))); } crew.update(dt); }
      if (end && !spat && t > FAREWELL.rinse) { spat = true; bits.forEach((x, i) => { const a = (i / bits.length) * 6.283; x.at.copy(mouth); x.at.z += 1; x.v.set(Math.cos(a) * (11 + 5 * (i % 3)), Math.sin(a) * 8 + 5, 5 - 9 * (i % 2)); x.size = 0.5; }); }
      if (cap.visible) { // It sails down, lands on the key, and swings out.
        const k = Math.min(1, (t - FAREWELL.sleep + 0.9) / 1.1), land = Math.max(0, t - FAREWELL.sleep - 0.2), swing = Math.exp(-land * 2.2) * Math.sin(land * 9); teeth.on("key", 0, 0.36, 0, p); p.y += 9 * (1 - k) ** 2; p.x += 1.6 * (1 - k) * Math.sin(t * 5); cap.position.copy(p); cap.rotation.set(0.12, 0.25 * swing, 0.1 + 0.3 * swing + 0.5 * (1 - k) * Math.sin(t * 6)); cap.scale.set(1 + 0.12 * swing, 1 - 0.18 * swing, 1).multiplyScalar(1.3); }
      for (const x of sets) x.instanceMatrix.needsUpdate = true;
      if (street) {
        const third = b.stage >= 2; if (b.act !== act) { if (b.act === "sign" && third) { up = 0; fall = -1; } act = b.act; }
        if (third && b.act === "sign") { up = Math.min(1, up + dt / 0.9); place.set(bitten.x, bitten.y, -2.6); }
        if (b.act === "bite" && up > 0 && fall < 0 && b.t > b.len * 0.36) { fall = 0; sink = 0; }
        if (fall >= 0) { fall += dt; sink += 9 * Math.max(0, fall - 0.35) * dt; place.y -= sink * dt; if (fall > 2.2) { up = 0; fall = -1; } }
        street.visible = up > 0 && (b.act === "sign" || b.act === "bite" || fall >= 0); const k = 1 - (1 - up) ** 3, shake = b.act === "sign" ? 0.06 * pull : fall >= 0 ? 0.25 * Math.exp(-fall * 5) : 0;
        // Before the bite its whole side is in front. After it the marks of five big teeth look at the player.
        street.position.set(place.x + shake * Math.sin(time * 61), place.y - (1 - k) * 9 - 0.2 + shake * Math.sin(time * 73), place.z); street.rotation.set(0.42 + (fall > 0 ? fall * 0.5 : 0), fall >= 0 ? 0.15 : Math.PI + 0.3 * Math.sin(time), (fall > 0 ? 0.35 * fall : 0) + 0.1 * Math.sin(time * 1.4)); street.scale.setScalar(1.9 * (fall > 1.6 ? Math.max(0.001, 1 - (fall - 1.6) / 0.6) : 1));
      }
      if (hour && minute) { const run = b.act === "out" ? 0.9 + b.t * 0.8 : 0.9 + state.time * 0.02; minute.rotation.z = -run * 2; hour.rotation.z = -run / 6 - 5.7; }
    },
    dispose() { town.dispose(); crew.dispose(); cap.geometry.dispose(); cloth.dispose(); for (const x of sets) { x.geometry.dispose(); x.dispose(); } },
  };
}
