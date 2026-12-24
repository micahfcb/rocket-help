/** On the way up: the desert ball far away with its road, the looping, garages and table rocks, all larger than they are, so that it is known from far. */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { lapOf, laneAt, roadAt } from "../../sim/track.ts";
import { has } from "../kit.ts";
import { besideRoad, signalAt } from "./race-land.ts";
import { seaPaint, type SeaPiece } from "./sea-props.ts";
import { seaSet, type SeaSet } from "./sea-real.ts";
import { drawnRadius } from "./shape.ts";

/** The road twice as wide as it is, with its kerbs in blocks of 3 m. */
function ribbon(place: PlaceDef): Mesh {
  const lap = lapOf(place.track!), n = Math.round(lap / 3) * 2, position: number[] = [], normal: number[] = [], color: number[] = [], glow: number[] = [], index: number[] = [], u = new Vector3(), side = new Vector3(), w = new Vector3();
  const strip = (from: number, to: number, high: number, paint: (i: number) => [number, number, number]) => { for (let i = 0; i < n; i++) { const c = paint(i), at = position.length / 3; for (const [k, x] of [[i, from], [i, to], [i + 1, from], [i + 1, to]]) { const r = roadAt(place, ((k % n) * lap) / n); u.set(...r.dir); side.crossVectors(u, w.set(...r.way)); u.addScaledVector(side, x / GLOBE_R).normalize(); position.push(...u.clone().multiplyScalar(drawnRadius(place, u.toArray() as Dir) + high).toArray()); normal.push(u.x, u.y, u.z); color.push(...c); glow.push(0.05); } index.push(at, at + 2, at + 1, at + 1, at + 2, at + 3); } };
  strip(-2.3, 2.3, 0.22, () => [0.10, 0.095, 0.11]); for (const s of [-1, 1]) strip(s > 0 ? 2.3 : -3.3, s > 0 ? 3.3 : -2.3, 0.3, (i) => (i % 2 ? [0.9, 0.84, 0.74] : [0.72, 0.06, 0.03]));
  const g = new BufferGeometry(); for (const [name, list, k] of [["position", position, 3], ["normal", normal, 3], ["color", color, 3], ["aGlow", glow, 1]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), k)); g.setIndex(index); return new Mesh(g, seaPaint());
}
export function farTrack(place: PlaceDef): SeaSet {
  const pieces: SeaPiece[] = [], add = (names: string[], dir: Dir, to: Dir, size: number, sink = 0) => { const name = names.find((n) => has(n)); if (!name) return; const up = new Vector3(...dir), front = new Vector3(...to).addScaledVector(up, -up.dot(new Vector3(...to))).normalize(); pieces.push({ name, at: new Matrix4().makeBasis(new Vector3().crossVectors(up, front), up, front).scale(new Vector3(size, size, size)).setPosition(up.multiplyScalar(drawnRadius(place, dir) - sink)) }); };
  const k = place.track!, home = (place.party ?? place.arrive).dir, ring = laneAt(place, k.loop); add(["loopingfar", "looping"], ring.dir, ring.way, 1.5); add(["pitfar", "pit"], place.opening.dir, home, 1.5);
  place.houses.forEach((h) => add([`garage${h.skin}far`, `garage${h.skin}`], h.dir, [0, 1, 0], 1.35)); place.bumps.filter((b) => b.height >= 2).forEach((b, i) => add([`racerock${i % 2}`], b.dir, home, 1.3, 0.8)); k.lights.forEach((l, i) => add(["signal"], signalAt(place, i).normalize().toArray() as Dir, besideRoad(place, l, 6), 3.4, -4.5));
  const set = seaSet(pieces, "far track"), road = ribbon(place); set.group.add(road); return { group: set.group, dispose() { set.dispose(); road.geometry.dispose(); } };
}
