/** One thing to remember in each part of the flight, far from the village: an arch of stones, giant flowers, the wreck of a race car, sunken glass balls, eggshells. */
import { Color, Group, Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { cross, norm } from "../../sim/math.ts";
import { has, many } from "../kit.ts";
import { metres, step } from "./layout.ts";
import { drawnPoint } from "./shape.ts";

type Kind = "arch" | "flowers" | "blossoms" | "wreck" | "ball" | "shells";
/** Kind, the wished place in degrees, how much free ground it needs. */
const WISHES: Record<string, [Kind, number, number, number][]> = {
  pink: [["arch", 22, -34, 3.4], ["flowers", -58, -32, 2.6], ["wreck", -150, -38, 2.6], ["blossoms", -92, 12, 2.4], ["ball", 100, -46, 2.8], ["shells", 146, 6, 2.2], ["ball", 70, 62, 2.6], ["flowers", 120, 62, 2.4]],
};
export type Landmark = { kind: Kind; dir: Dir; room: number };
const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };

/** The nearest free ground to each wish: not on trees, houses, fires, water or the way in. */
export function landmarksOf(place: PlaceDef): Landmark[] {
  const taken: [Dir, number][] = [...place.trees.map((t): [Dir, number] => [t.dir, 0.9 * t.scale]), ...place.houses.map((h): [Dir, number] => [h.dir, 2.2]), ...place.fires.map((f): [Dir, number] => [f.dir, 4]), ...place.lakes.map((l): [Dir, number] => [l.dir, l.angle * GLOBE_R + 0.5]), ...place.kids.map((k): [Dir, number] => [k.dir, 1]), [place.opening.dir, 4.5]];
  return (WISHES[place.id] ?? []).flatMap(([kind, lon, lat, room]) => {
    const wish = degrees(lon, lat);
    for (let i = 0; i < 90; i++) { const dir = i ? step(wish, Math.sqrt(i) * 0.75, i * 2.4) : wish; if (taken.every(([d, r]) => metres(d, dir) > r + room)) { taken.push([dir, room + 3]); return [{ kind, dir, room }]; } }
    return [];
  });
}

export function createLandmarks(place: PlaceDef, list: Landmark[]): Group {
  const group = new Group(); group.name = "landmarks"; if (!has("racecar") || !has("rock1")) return group;
  const pieces = new Map<string, { m: Matrix4; tint: string }[]>();
  /** Metres to the side, up and ahead from the middle, turn (x, y, z), size. Up follows the ground there. */
  const put = (l: Landmark, name: string, x: number, y: number, z: number, turn: [number, number, number], size: number, tint = "#ffffff", flat = false) => {
    const e = norm(cross(Math.abs(l.dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], l.dir)), f = cross(l.dir, e);
    const dir = flat ? l.dir : norm([l.dir[0] + (e[0] * x + f[0] * z) / GLOBE_R, l.dir[1] + (e[1] * x + f[1] * z) / GLOBE_R, l.dir[2] + (e[2] * x + f[2] * z) / GLOBE_R]);
    const at = drawnPoint(place, dir, y); if (flat) at.addScaledVector(new Vector3(...e), x).addScaledVector(new Vector3(...f), z);
    const up = new Vector3(...dir), side = new Vector3(...e).projectOnPlane(up).normalize(), base = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, up, new Vector3().crossVectors(side, up)));
    base.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn[1])).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn[2])).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), turn[0]));
    let at1 = pieces.get(name); if (!at1) pieces.set(name, at1 = []); at1.push({ m: new Matrix4().compose(at, base, new Vector3().setScalar(size)), tint });
  };
  list.forEach((l, k) => {
    if (l.kind === "arch") {
      // Eleven stones that lean on each other, and rubble at the feet.
      // Drawn without the turn of the ground, so that both legs belong to one arch.
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI, r = 2.9, low = Math.abs(i - 6) / 6; put(l, i % 3 === 1 ? "rock0" : "rock1", Math.sin(i * 2.1) * 0.12, Math.sin(a) * r * 1.35 - 0.4, Math.cos(a) * r, [Math.sin(i) * 0.12, i * 1.7, 0], 1.25 + low * 0.7 + Math.sin(i * 1.3) * 0.15, "#ffffff", true); }
      for (let i = 0; i < 5; i++) put(l, "rock2", (i % 2 ? 1 : -1) * (2 + i * 0.35), -0.05, Math.sin(i * 3) * 1.1, [0, i, 0], 1.3);
    } else if (l.kind === "flowers" || l.kind === "blossoms") {
      const name = l.kind === "flowers" ? "flower0" : "flower1";
      put(l, name, 0, -0.1, 0, [0, k, 0.06], 7.4); put(l, name, 1.5, -0.1, 0.8, [0.1, 2 + k, -0.12], 4.8); put(l, name, -1.3, -0.1, 1.1, [0, 4 + k, 0.14], 3.6); put(l, name, 0.4, -0.05, -1.6, [0, 1 + k, 0], 2.6);
    } else if (l.kind === "wreck") {
      // Nose in the ground, one wheel lost.
      put(l, "racecar", 0, 0.75, 0, [0.62, 0.5, 0.2], 1.75, "#b8a8b0"); put(l, "wheel", 2.1, 0.28, 1.2, [0.2, 0.4, 1.35], 0.75, "#c8c0c8"); put(l, "rock0", 0.7, -0.1, 1.5, [0, 1, 0], 1.5); put(l, "rock2", -1.2, 0, 1.2, [0, 2, 0], 1.6);
    } else if (l.kind === "ball") {
      put(l, `ornament${k % 3}`, 0, 0.85, 0, [0.35, k * 1.3, 0.42], 2.6); put(l, "present0", 1.9, 0.35, 1, [0.1, 0.6, 0.12], 0.75, k % 2 ? "#ffffff" : "#ffd9a0"); put(l, `ornament${(k + 1) % 3}`, -1.9, 0.3, 0.9, [0.2, 1, -0.5], 0.9);
    } else {
      put(l, "shell0", 0, 0.45, 0, [-0.35, 0.4, 0.25], 1.9, "#d8ccc4"); put(l, "shell1", 1.7, 0.22, 0.9, [0.15, 1.7, -0.2], 1.3, "#d8ccc4"); put(l, "shell2", -1.2, 0.2, 1.3, [0.3, 3, 0.1], 1.2, "#d8ccc4");
    }
  });
  const c = new Color();
  for (const [name, all] of pieces) for (const mesh of many(name, all.length)) { all.forEach((p, i) => { mesh.setMatrixAt(i, p.m); mesh.setColorAt(i, c.set(p.tint)); }); mesh.computeBoundingSphere(); group.add(mesh); }
  return group;
}
