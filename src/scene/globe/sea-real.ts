/** The things of the sea: the real models of the pack `sea` where they are loaded, painted stand-ins for the rest. Each name changes over by itself. */
import { Group, Matrix4, Mesh, type Camera, type Object3D, type Vector3 } from "three";
import { has, thing } from "../kit.ts";
import { createScenery, type Scenery } from "./scenery.ts";
import { createSeaProps, sewProps, type SeaPiece } from "./sea-props.ts";

export type SeaSet = { group: Group; dispose(): void };
/** The real buoy is made for the climb, where 1 is about its radius. On the water it is half as large. */
const fitted = (p: SeaPiece): SeaPiece => (p.name === "buoy" ? { ...p, at: p.at.clone().multiply(new Matrix4().makeScale(0.55, 0.55, 0.55)) } : p);
/** Many pieces that never move, as one mesh or two. */
export function seaSet(pieces: SeaPiece[], name = "sea set"): SeaSet {
  const group = new Group(), real = pieces.filter((p) => has(p.name)).map(fitted), rest = pieces.filter((p) => !has(p.name)), sewn = real.length ? createScenery(real, 1, name) : null, plain = rest.length ? sewProps(rest) : null; group.name = name;
  if (sewn) group.add(sewn.group); if (plain) { plain.frustumCulled = false; group.add(plain); }
  return { group, dispose() { sewn?.dispose(); plain?.geometry.dispose(); } };
}
/** The same on the ball, one part for each middle. Behind the horizon nothing is drawn, and from `rough` metres on a part has its light shapes. */
export function seaBall(pieces: SeaPiece[], middles: Vector3[], rough: number): SeaSet & { update(camera: Camera): void } {
  const group = new Group(), real = pieces.filter((p) => has(p.name)).map(fitted), rest = pieces.filter((p) => !has(p.name)), sewn: Scenery | null = real.length ? createScenery(real, middles, "sea things", rough) : null, plain = rest.length ? createSeaProps(rest, middles) : null; group.name = "sea props";
  if (sewn) group.add(sewn.group); if (plain) group.add(plain.group);
  return { group, update(camera) { sewn?.update(camera); plain?.update(camera); }, dispose() { sewn?.dispose(); plain?.dispose(); } };
}
/** One thing that moves as a whole: write its `matrix`. */
export function seaThing(name: string): { root: Object3D; dispose(): void } {
  const real = has(name), root = real ? thing(name) : sewProps([{ name, at: new Matrix4() }]); root.matrixAutoUpdate = false; root.traverse((o) => { o.frustumCulled = false; });
  return { root, dispose() { if (!real) (root as Mesh).geometry.dispose(); } };
}
