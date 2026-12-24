/** Burnt ground. Each patch belongs to a fire of the place. A creeping fire draws its patch out into a trail, a leaping one starts a new patch where it lands. */
import { Vector4 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type V3 } from "../../contract.ts";
import { surfaceRadius } from "../../sim/ground.ts";
import { groundUniforms, SCORCHES } from "./ground.ts";

/** A fire on a chimney has this height: it stands like one on the ground, but it leaves no mark in the air. */
export const CHIMNEY = 0.3;

const unit = (p: V3): V3 => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const metres = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * GLOBE_R;
type Patch = { source: number; from: V3; to: V3; r: number };

/** How high a fire is over the ground, in metres. */
export const above = (place: PlaceDef, p: V3) => Math.hypot(p[0], p[1], p[2]) - surfaceRadius(place, unit(p));

/** The places where fire will come next: the spark of a leaping fire, and a flame of a group that a neighbour lights again. 0 to 1. */
export function threatAt(state: LevelState, place: PlaceDef, i: number): number {
  const f = state.fires[i], s = f.source; if (s === undefined) return 0;
  const way = place.fires[s]?.way?.kind; if (way !== "leap" && way !== "group") return 0;
  let breath = 0, first = true;
  for (const o of state.fires) if (o !== f && o.source === s) { breath = Math.max(breath, o.breath ?? 0); if (o.id < f.id) first = false; }
  return way === "leap" ? (first ? 0 : 0.35 + 0.65 * breath) : f.size > 0 ? 0 : breath;
}

export function createBurns(place: PlaceDef) {
  const patches: Patch[] = [];
  for (let i = 0; i < SCORCHES; i++) { groundUniforms.uScorch.value[i].set(0, 1, 0, 0); groundUniforms.uScorchTo.value[i].set(0, 1, 0, 0); }
  return (state: LevelState) => {
    state.fires.forEach((f, i) => {
      if (f.source === undefined && !place.fires[i]) return;
      const source = f.source ?? i, def = place.fires[source], way = def?.way; if (!def || f.size <= 0.02 || f.roof !== undefined || way?.kind === "drive") return; // in a chimney it burns no ground
      if (way?.kind === "leap" && (threatAt(state, place, i) > 0 || above(place, f.pos) > 0.3)) return; // the spark, or in the air
      const group = way?.kind === "group", dir = group ? def.dir : unit(f.pos), want = (group ? way.spread + 0.5 : 1.1) + f.size * 0.42;
      let p = patches.find((x) => x.source === source && (way?.kind !== "leap" && !place.wind || metres(x.to, dir) < 2));
      if (!p) { if (patches.length >= SCORCHES) return; patches.push(p = { source, from: dir, to: dir, r: 0 }); }
      p.to = dir; p.r = Math.max(p.r, want);
    });
    patches.forEach((p, i) => { (groundUniforms.uScorch.value[i] as Vector4).set(p.from[0], p.from[1], p.from[2], p.r); (groundUniforms.uScorchTo.value[i] as Vector4).set(p.to[0], p.to[1], p.to[2], 0); });
  };
}
