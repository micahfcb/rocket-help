/**
 * The way to the race planet: a floating road crosses the way, with cars on it, nose to tail, and beside it floats a traffic light. A tap or water makes it red, the cars brake, and a gap opens.
 * It is the lesson for the planet, so the signs are the same as there: the gold ring on the light that waits, the red and white ring while it is red. The rules own the things (`signal`, and `racecar` with `skin` 1).
 */
import { BoxGeometry, Color, DodecahedronGeometry, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3, type Camera } from "three";
import type { Thing } from "../contract.ts";
import { createArrow } from "./globe/arrow.ts";
import { createRings } from "./globe/race-cars.ts";
import { put as place, sewBits, type Bit } from "./globe/sea-props.ts";
import { has, many } from "./kit.ts";
import * as racers from "./racers.ts";

/** Two rows of cars, and three lights, can be in sight. */
const CARS = 12, LIGHTS = 3, MOST: Record<string, number> = { carfar: CARS, racerfar: CARS, signal: LIGHTS, "signal-red": LIGHTS, "signal-green": LIGHTS, "signal-hand": LIGHTS };
/** Metres of road under one car: with the gap of the rules the pieces touch, and where a car is missing the road is open. */
const LONG = 5.2, WIDE = 2.5;
export type RaceFloats = { group: Group; update(things: readonly Thing[], camera: Camera, time: number, dt: number): void; dispose(): void };

/** A broken piece of road, front +z: asphalt, red and white kerbs, white dashes, and the sand that hangs under it. */
function slab(): Bit[] {
  const out: Bit[] = [{ shape: new BoxGeometry(WIDE, 0.22, LONG).translate(0, -0.11, 0), color: "#4a4850" }, { shape: new BoxGeometry(0.12, 0.02, 1.5).translate(0, 0.01, 0), color: "#f0e8d8" }, { shape: new BoxGeometry(0.12, 0.02, 0.5).translate(0, 0.01, LONG / 2 - 0.25), color: "#f0e8d8" }, { shape: new BoxGeometry(0.12, 0.02, 0.5).translate(0, 0.01, -LONG / 2 + 0.25), color: "#f0e8d8" }];
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) out.push({ shape: new BoxGeometry(0.42, 0.32, LONG / 4 - 0.03).translate(x * (WIDE / 2 + 0.16), -0.08, (i - 1.5) * (LONG / 4)), color: i % 2 ? "#f4ead8" : "#d8301c", glow: 0.06 });
  for (const [x, y, z, r] of [[-0.6, -0.55, -1.2, 0.72], [0.5, -0.65, 0.1, 0.86], [-0.3, -0.5, 1.3, 0.66], [0.8, -0.4, 1.5, 0.5]]) out.push({ shape: place(new DodecahedronGeometry(r, 0), x, y, z, r * 5, r * 9, 0, 1, 0.8, 1), color: r > 0.7 ? "#c8935a" : "#a8733f" });
  return out;
}

export function createRaceFloats(): RaceFloats {
  const group = new Group(), rings = createRings(LIGHTS), arrow = createArrow(); group.name = "race floats"; group.add(rings.mesh, arrow.mesh);
  const pool = new Map<string, { parts: InstancedMesh[]; n: number }>(), white = new Color("#ffffff"), colors = racers.CAR_COLORS.map((c) => new Color(c)); let paint = white;
  for (const [name, most] of Object.entries(MOST)) { if (!has(name)) continue; const parts = many(name, most); for (const p of parts) { p.frustumCulled = false; for (let i = 0; i < most; i++) p.setColorAt(i, white); group.add(p); } pool.set(name, { parts, n: 0 }); }
  const one = sewBits([{ bits: slab(), at: new Matrix4() }]), road = new InstancedMesh(one.geometry, one.material, CARS); road.frustumCulled = false; group.add(road);
  const put: racers.Put = (name, at) => { const x = pool.get(name); if (!x || x.n >= MOST[name]) return; for (const p of x.parts) { p.setMatrixAt(x.n, at); p.setColorAt(x.n, racers.PAINTED.has(name) ? paint : white); } x.n++; };
  const red = new Map<number, number>(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), size = new Vector3(), up = new Vector3(), side = new Vector3(), eye = new Vector3(), foot = new Vector3(), foot1 = new Vector3(), /** Up in the picture. */ top = new Vector3();
  return {
    group,
    update(things, camera, time, dt) {
      for (const x of pool.values()) x.n = 0; let k = 0, n = 0, ask = 0; eye.copy(camera.position); top.set(0, 1, 0).applyQuaternion(camera.quaternion);
      for (const t of things) {
        if (t.kind === "racecar" && t.skin === 1 && k < CARS) {
          // To the right of the picture. The eye looks from below and behind, so the road tips its top to it: one sees the number and the driver. In red the nose goes down.
          p.set(...t.pos); p.y += 0.10 * Math.sin(time * 1.1 + t.pos[0] * 0.35); side.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(0.62).addScaledVector(foot1.copy(eye).sub(p).normalize(), 0.78); up.addScaledVector(side, -up.dot(side)).normalize(); q.setFromRotationMatrix(m.makeBasis(foot1.crossVectors(up, side), up, side)); m.compose(p, q, size.setScalar(1)); road.setMatrixAt(k++, m);
          paint = colors[t.id % 3]; m.multiply(M.makeRotationX(0.07 * t.alert + 0.012 * Math.sin(time * 31 + t.id) * (1 - t.alert))); m.multiply(M.makeScale(1.18, 1.18, 1.18)); racers.far(m, "car", put);
        } else if (t.kind === "signal" && n < LIGHTS) {
          const lit = t.lit === 1 ? 1 : 0, now = (red.get(t.id) ?? 0) + (lit - (red.get(t.id) ?? 0)) * (1 - Math.exp(-14 * dt)); red.set(t.id, now);
          p.set(...t.pos); p.y += 0.12 * Math.sin(time * 1.3 + t.id); q.copy(camera.quaternion).multiply(Q.setFromEuler(e.set(0, 0.25 * Math.sin(time * 0.8 + t.id), 0.07 * Math.sin(time * 1.1)))); const big = t.r * 1.45 * (1 + 0.12 * now * Math.max(0, Math.sin(time * 9)));
          m.compose(p, q, size.setScalar(big)); racers.light(m, now, put); rings.at.setXYZ(n, p.x, p.y, p.z); rings.kind.setXYZ(n++, lit ? 1 : 0, lit ? 0 : 1, 1); if (!lit && !ask) { ask = 1; foot.copy(p).addScaledVector(top, 0.7); }
        }
      }
      if (!n) red.clear(); rings.set(n); arrow.update(foot, top, eye, ask * 0.6, false);
      for (const x of pool.values()) for (const o of x.parts) { o.count = x.n; o.visible = x.n > 0; if (x.n) { o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; } } road.count = k; road.visible = k > 0; road.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const x of pool.values()) for (const o of x.parts) o.dispose(); road.dispose(); one.geometry.dispose(); rings.dispose(); arrow.dispose(); },
  };
}
const M = new Matrix4(), Q = new Quaternion();
