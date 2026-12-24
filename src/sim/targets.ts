/**
 * What a tap can mean. `SceneApi.pick` finds the thing that is drawn nearest to the finger and gives its place.
 * Here the rules find out which thing stands there. See goal.ts.
 */
import type { GoalKind, LevelState, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { scale } from "./math.ts";
import { surfacePoint, windowOf } from "./ground.ts";
import { CAVE_FLOOR } from "./cave.ts";
import { lidOf } from "./lids.ts";
import { LAND_BIG } from "./phases/climb-plan.ts";
import { defOf } from "../places/index.ts";
import { lampOf } from "./beam.ts";
import { pilePos } from "./wind.ts";
import { holesOf } from "./dig.ts";
import { lightOf } from "./track.ts";

export type Target = { kind: GoalKind; pos: V3; id?: number };

const FOUND = new Set(["wheel", "star", "ornament", "land", "heart"]);

export function targetsOf(s: LevelState): Target[] {
  const def = defOf(s.setup.place), out: Target[] = [];
  for (const f of s.fires) if (f.size > 0) out.push({ kind: "fire", pos: f.pos, id: f.id });
  // A carrot whose fire is out is only a carrot.
  if (s.holes && (s.phase === "planet" || s.phase === "inside")) holesOf({ s, def }).forEach((pos, i) => { if (!s.holes![i].open && s.fires.some((f) => f.size > 0 && (s.phase === "inside" || f.source === def.holes![i].fire))) out.push({ kind: "hole", pos, id: i }); });
  // A mirror whose fire is out is only a mirror.
  if (s.mirrors && (s.phase === "planet" || s.phase === "inside")) s.mirrors.forEach((m, i) => { if (m.rest === 0 && m.on > 0.2) out.push({ kind: "mirror", pos: m.pos, id: i }); });
  if (s.phase === "planet") {
    if (def.sea) out.push({ kind: "light", pos: lampOf(def) });
    if (def.track) def.track.lights.forEach((_, i) => out.push({ kind: "signal", pos: lightOf(def, i), id: i }));
    if (s.search && s.fires.every((f) => f.size === 0)) s.search.windows.forEach((x, i) => { if (x.open === 0 && !s.housesLost.includes(i)) out.push({ kind: "house", pos: windowOf(def, i).pos, id: i }); });
    else if (s.lids && s.lids.all[s.lids.hot].soft < 1) s.lids.all.forEach((x, i) => { if (x.soft < 1) out.push({ kind: "lid", pos: lidOf(def, i).pos, id: i }); });
    else if (s.opening && !s.tanker) out.push({ kind: s.wind && s.fires.some((f) => f.size > 0) ? "mill" : def.opening.kind === "ice" && s.opening.open < 1 ? "melt" : "cave", pos: s.opening.pos });
    if (s.piles && s.fires.some((f) => f.size > 0)) s.piles.forEach((p, i) => { if (!p.burnt && p.wet < 1) out.push({ kind: "pile", pos: pilePos(def, i), id: i }); });
    for (const l of def.lakes) if (!l.frozen) out.push({ kind: "lake", pos: surfacePoint(def, l.dir) });
    for (const t of s.things) if (FOUND.has(t.kind)) out.push({ kind: "thing", pos: t.pos, id: t.id });
    def.geysers?.forEach((g, i) => out.push({ kind: "geyser", pos: surfacePoint(def, g.dir), id: i }));
  } else if (s.phase === "presents" && s.friends) {
    def.friends!.slice(0, s.friends.shown).forEach((dir, i) => out.push({ kind: "friend", pos: surfacePoint(def, dir), id: i }));
  } else if (s.phase === "presents") {
    for (const t of s.things) if (t.kind === "present") out.push({ kind: "present", pos: t.pos, id: t.id });
    def.kids.forEach((k, i) => { if (!s.kidsGiven?.includes(i)) out.push({ kind: "kid", pos: surfacePoint(def, k.dir), id: i }); });
  } else if (s.phase === "inside") {
    for (const p of s.falls === 1 ? [...def.inside.pools, def.inside.falls!.pos] : def.inside.pools) out.push({ kind: "lake", pos: p });
    if (def.inside.falls && s.falls! < 1) out.push({ kind: "melt", pos: def.inside.falls.pos });
  } else if (s.phase === "climb" || s.phase === "boss") {
    for (const t of s.things) {
      if (t.kind === "land" && t.skin === LAND_BIG) { if (s.phase === "boss") out.push({ kind: "rock", pos: t.pos, id: t.id }); }
      else if (t.kind === "icechunk" || t.kind === "waxlump") out.push({ kind: "melt", pos: t.pos, id: t.id });
      else if (t.kind === "buoy") { if (!t.lit) out.push({ kind: "light", pos: t.pos, id: t.id }); }
      else if (t.kind === "mirrorball") { if (!t.lit) out.push({ kind: "mirror", pos: t.pos, id: t.id }); }
      else if (t.kind === "signal") { if (!t.lit) out.push({ kind: "signal", pos: t.pos, id: t.id }); }
      else if (t.kind === "sprout") { if (!t.lit) out.push({ kind: "thing", pos: t.pos, id: t.id }); }
      else if (FOUND.has(t.kind)) out.push({ kind: "thing", pos: t.pos, id: t.id });
    }
  }
  return out;
}
/** The nearest open water, for the arrow while the tank is empty. */
export function nearestWater(s: LevelState): V3 | null {
  if (s.phase !== "planet" && s.phase !== "inside") return null;
  const def = defOf(s.setup.place), r = s.rocket.pos, deck = def.inside.deck;
  if (def.sea && s.phase === "planet") return null; // it is everywhere: letting go is enough
  if (deck && s.phase === "inside") return [(r[0] < 0 ? -1 : 1) * (deck.half[0] + 1.5), CAVE_FLOOR, r[2]];
  const all = s.phase === "inside" ? def.inside.pools : [...def.lakes.filter((l) => !l.frozen), ...(def.geysers ?? [])].map((l) => scale(l.dir, GLOBE_R));
  return all.reduce<V3 | null>((best, p) => (!best || Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < Math.hypot(best[0] - r[0], best[1] - r[1], best[2] - r[2]) ? p : best), null);
}
