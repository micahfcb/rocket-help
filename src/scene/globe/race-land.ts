/** What stands on the race planet and never moves: table rocks, the looping, garages, stands, pumps, flags, cactus and walls of tyres. Also the shadows for the painter. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { laneAt, lightOf, nearRoad, roadAt } from "../../sim/track.ts";
import { finishAt, ROAD_UP } from "./race-road.ts";
import { toRoad } from "./race-dunes.ts";
import { metres, step } from "./layout.ts";
import type { Caster } from "./paint.ts";
import { stand } from "./plants.ts";
import type { SeaPiece } from "./sea-props.ts";
import { drawnPoint } from "./shape.ts";

const vec = (d: Dir) => new Vector3(...d);
/** Up is `dir`, the front looks along `way`. */
const basis = (dir: Vector3, way: Vector3) => { const front = way.clone().addScaledVector(dir, -way.dot(dir)).normalize(); return new Matrix4().makeBasis(new Vector3().crossVectors(dir, front), dir, front); };
/** A place on the road for things that drive: up is away from the ball, the front looks ahead. */
export function onRoad(place: PlaceDef, m: number, out = new Matrix4()): Matrix4 { const r = roadAt(place, m), up = vec(r.dir); return out.copy(basis(up, vec(r.way))).setPosition(vec(r.pos).addScaledVector(up, ROAD_UP)); }
/** Beside the road at `m` metres, `x` metres to the left of the cars. */
export function besideRoad(place: PlaceDef, m: number, x: number): Dir { const r = roadAt(place, m), d = vec(r.dir); return d.addScaledVector(new Vector3().crossVectors(d, vec(r.way)), Math.tan(x / GLOBE_R)).normalize().toArray() as Dir; }
/** The great garage: its gate looks to the road. */
export function pitAt(place: PlaceDef): Matrix4 { const d = place.opening.dir, m = nearRoad(place.track!, d).m; return basis(vec(d), vec(roadAt(place, m).pos)).setPosition(drawnPoint(place, d, -0.03)); }
/** The stands: on the outside of each northern bend, a little behind the light, so that the children see the face of the car that stops. */
export const standsAt = (place: PlaceDef): { at: Matrix4; dir: Dir }[] => place.track!.lights.map((l) => { const dir = besideRoad(place, l + 3.6, 4.3); return { dir, at: basis(vec(dir), vec(roadAt(place, l + 1.6).pos)).setPosition(drawnPoint(place, dir, -0.04)) }; });
export const signalAt = (place: PlaceDef, i: number) => vec(lightOf(place, i)).multiplyScalar(1 + ROAD_UP / GLOBE_R);

export function raceLand(place: PlaceDef): { pieces: SeaPiece[]; /** The table rocks have a material of their own. */ stones: SeaPiece[]; casters: Caster[]; middles: Vector3[] } {
  const k = place.track!, pieces: SeaPiece[] = [], casters: Caster[] = [], stands = standsAt(place), pit = place.opening.dir, south = vec((place.party ?? place.arrive).dir);
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark: number, turn = 0) => casters.push({ dir, kind, wide, high, dark, turn });
  const stones: SeaPiece[] = [], rock = (name: string, dir: Dir, toward: Vector3, size: number, sink: number) => stones.push({ name, at: basis(vec(dir), toward).multiply(new Matrix4().makeScale(size, size, size)).setPosition(drawnPoint(place, dir, -sink)) });
  const add = (name: string, dir: Dir, toward: Vector3, size = 1, sink = 0.03) => pieces.push({ name, at: basis(vec(dir), toward).multiply(new Matrix4().makeScale(size, size, size)).setPosition(drawnPoint(place, dir, -sink)) });
  // The table rocks on their hills. The rocket flies 4.5 m over the ground, so none is higher than that. Small ones lie at their feet. The one beside the great garage is low: the eye looks over it.
  const hills = place.bumps.filter((b) => b.height >= 2), rocks: { dir: Dir; r: number }[] = [];
  hills.forEach((b, i) => {
    const needle = i === 1 || i === 3, low = metres(pit, b.dir) < 12, size = needle ? 0.72 : low ? 0.36 : 0.92, near = vec(roadAt(place, nearRoad(k, b.dir).m).pos); rock(needle ? "racerock1" : "racerock0", b.dir, near, size, needle ? 1.1 : low ? 0.45 : 1.35); cast(b.dir, 2, needle ? 1.5 : low ? 1.1 : 2.4, low ? 1.6 : 4.6, 0.92); rocks.push({ dir: b.dir, r: 3.2 });
    for (const [a, far, big] of [[0.7, 4.9, 0.40], [2.3, 5.6, 0.26], [3.2, 4.8, 0.32], [5.1, 5.4, 0.46]]) { const d = step(b.dir, far, a + i * 1.3); if (toRoad(k, d) < 3.4 || metres(pit, d) < 6) continue; rock("racerock2", d, near, big, 0.12); cast(d, 2, 4.2 * big, 2.6 * big, 0.85); rocks.push({ dir: d, r: 5 * big }); }
  });
  const lane = laneAt(place, k.loop), ring = lane.dir; pieces.push({ name: "looping", at: basis(vec(ring), vec(lane.way)).setPosition(vec(lane.pos).addScaledVector(vec(ring), 0.02)) });
  for (const z of [-3.0, 3.0]) { const d = vec(ring).addScaledVector(vec(lane.way), z / GLOBE_R).normalize().toArray() as Dir; cast(d, 2, 1.3, 3.4, 0.55); } cast(ring, 4, 1.5, 6.4, 0.75);
  k.lights.forEach((l, i) => { pieces.push({ name: "bow", at: onRoad(place, l) }); for (const x of [-1.98, 1.98]) cast(besideRoad(place, l, x), 4, 0.34, 3.4, 0.7); cast(besideRoad(place, l, 0), 3, 0.5, 0.1, 0.35);
    pieces.push({ name: "stand", at: stands[i].at }); cast(stands[i].dir, 2, 2.1, 2.2, 0.9); for (const x of [-2.25, 2.25]) add("cone", besideRoad(place, l - 3.1, x), south); });
  pieces.push({ name: "pit", at: pitAt(place) }); cast(pit, 2, 3.0, 4.2, 0.95); place.houses.forEach((h) => pieces.push({ name: `garage${h.skin}`, at: stand(place, { ...h, scale: 1 }, 0.08).clone() }));
  // Flags over the finish line and in each southern bend.
  for (const m of [finishAt(place) + 0.5, k.bridge - 9, k.lights[1] + 14, k.lights[2] + 14]) { pieces.push({ name: "flags", at: onRoad(place, m) }); for (const x of [-2.2, 2.2]) cast(besideRoad(place, m, x), 4, 0.16, 3.8, 0.5); }
  pieces.push({ name: "racebridge", at: onRoad(place, k.bridge) });
  // A pump at each pond, on the side of the light, where the rocket comes to drink.
  place.lakes.forEach((l, i) => { const to = vec(roadAt(place, k.lights[i]).dir).sub(vec(l.dir)), up = vec(l.dir), way = to.addScaledVector(up, -to.dot(up)).normalize().applyAxisAngle(up, 0.75), d = up.clone().addScaledVector(way, Math.tan(l.angle + 0.95 / GLOBE_R)).normalize().toArray() as Dir; add("pump", d, south, 1.1); cast(d, 4, 0.7, 2.3, 0.8); });
  // Two cactus for each wall of tyres. Tyres lie beside the road, where a car could slide off.
  place.trees.forEach((t, i) => { if (rocks.some((r) => metres(r.dir, t.dir) < r.r + 0.5) || metres(pit, t.dir) < 5) return; const road = toRoad(k, t.dir), tyres = road < 5.2 && Math.floor(i / 2) % 2 === 0, near = vec(roadAt(place, nearRoad(k, t.dir).m).pos), turn = new Quaternion().setFromAxisAngle(vec(t.dir), Math.sin(i * 7.3) * 0.7); add(tyres ? "tyres" : "cactus", t.dir, tyres ? near : south.clone().applyQuaternion(turn), tyres ? 1.05 : t.scale, 0.05); cast(t.dir, tyres ? 3 : 4, tyres ? 1.1 : 0.75 * t.scale, tyres ? 0.8 : 1.9 * t.scale, 0.8); });
  // Cones around the yard of the great garage.
  const gate = pitAt(place); for (const [x, z] of [[-2.6, 3.6], [-2.9, 4.5], [2.7, 3.7]]) { const d = new Vector3(x, 0, z).applyMatrix4(gate).normalize().toArray() as Dir; if (toRoad(k, d) > 2.1) add("cone", d, south); }
  return { pieces, stones, casters, middles: [...k.lights.map((l) => vec(roadAt(place, l).dir)), vec(pit), vec(place.arrive.dir), ...hills.map((b) => vec(b.dir))] };
}
