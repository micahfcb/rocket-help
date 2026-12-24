/** The place that the player tapped. The rocket flies there by itself, and the picture draws a ring on it. */
import type { Input, LevelState, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { TOWER_R, tapLight } from "./beam.ts";
import { flat, overLake, overSea, surfacePoint, windowOf } from "./ground.ts";
import { dist, norm } from "./math.ts";
import { lidAt, lidNow, lidOf, onLids } from "./lids.ts";
import { houseAt, toTown } from "./search.ts";
import { nearestWater, targetsOf } from "./targets.ts";
import { REACH } from "./tuning.ts";
import { MILL_STOP, PILE_STOP } from "./wind.ts";
import { MIRROR_STOP, mirrorAt } from "./mirrors.ts";
import { HOLE_STOP } from "./dig.ts";
import { lightAt, turnRed } from "./drive.ts";
import { lightBuoy, openBall } from "./phases/climb.ts";
import type { World } from "./world.ts";

/** A tap this near to a thing means the thing. */
const NEAR = 1.6;
type Goal = NonNullable<LevelState["goal"]>;

export const byHand = (i: Input) => !!i.at || !!i.hold?.[0] || !!i.hold?.[1] || Math.hypot(i.dx, i.dy) > 0.002;

/**
 * What has to open now, while only the right button is held: the thin place, the frozen waterfall, the ribbon and the paper of the present. Flame then never means a fire.
 * The rocket flies there by itself, from any place, also from over the horizon. A finger that steers is stronger, but a finger on a fire is not.
 */
export function toOpen(w: World, input: Input): V3 | null {
  if (onLids(w)) { const i = input.water || input.fire ? lidNow(w) : -1; return i < 0 ? null : lidOf(w.rules.def, i).pos; }
  const s = w.s, on = input.water ? s.tip === "paper" : input.fire && (s.tip === "melt" || s.tip === "flood" || s.tip === "ribbon");
  return !on ? null : s.phase === "planet" ? w.rules.hiding.spot?.(w)?.pos ?? null : s.phase === "inside" ? w.rules.def.inside.falls!.pos : null;
}

/** Who steers by hand forgets the goal. A tap sets a new one. The goal moves along with a moving thing, and ends when the thing is gone. */
export function keepGoal(w: World, input: Input) {
  const s = w.s;
  if (input.tap) {
    let best: Goal | null = null, least = NEAR;
    for (const t of targetsOf(s)) { const d = dist(t.pos, input.tap); if (d < least) { least = d; best = { ...t, t: 0 }; } }
    best ??= { kind: s.phase === "planet" && overLake(w.rules.def, norm(input.tap)) ? "lake" : "spot", pos: input.tap, t: 0 };
    // Over the sea a tap is about the place. It is about water only when the tank wants some.
    if (best.kind === "lake" && s.tank > 0.6 && overSea(w.rules.def, norm(input.tap))) best = { ...best, kind: "spot" };
    // The lighthouse, any part of it, or a buoy: the rocket keeps its way, and the light answers.
    if (best.kind === "light" || (best.kind === "spot" && s.phase === "planet" && w.rules.def.sea && flat(input.tap, w.rules.def.sea.light) < TOWER_R)) {
      w.events.push({ e: "goal", kind: "light", pos: best.pos });
      if (s.phase === "planet") tapLight(w); else lightBuoy(w, best.id!);
      return keepWhy(w, input);
    }
    // A traffic light, or the road under it: the rocket keeps its way, and the light is red.
    const road = s.signals && s.phase === "planet" && best.kind === "spot" ? lightAt(w.rules.def, input.tap) : -1;
    if (best.kind === "signal" || road >= 0) {
      const i = road >= 0 ? road : best.id!; w.events.push({ e: "goal", kind: "signal", pos: best.pos });
      if (s.phase === "planet") turnRed(w, i); else lightBuoy(w, i);
      return keepWhy(w, input);
    }
    // A mirror ball on the climb opens at once. A friend at the last party plays its joke, and nobody flies anywhere.
    if (best.kind === "mirror" && s.phase === "climb") { w.events.push({ e: "goal", kind: "mirror", pos: best.pos }); openBall(w, best.id!); return keepWhy(w, input); }
    if (s.friends) {
      if (best.kind === "friend") { s.friends = { ...s.friends, joke: best.id! }; w.events.push({ e: "goal", kind: "friend", pos: best.pos }, { e: "friend", friend: best.id!, pos: best.pos }); }
      s.goal = null; return keepWhy(w, input);
    }
    if (best.kind === "spot" && s.mirrors && (s.phase === "planet" || s.phase === "inside")) { const m = mirrorAt(w, input.tap); if (m >= 0) best = { kind: "mirror", pos: s.mirrors[m].pos, id: m, t: 0 }; }
    // Any place on the closed present means the present.
    const shut = s.phase === "planet" && best.kind === "spot" ? w.rules.hiding.wall?.(w) : null;
    if (shut && flat(input.tap, shut.dir) < shut.r) best = { kind: "cave", pos: s.opening!.pos, t: 0 };
    // Any place on a house means its window, when only the hidden fire is left.
    const house = best.kind === "spot" ? houseAt(w, input.tap) : -1;
    if (house >= 0) best = { kind: "house", pos: windowOf(w.rules.def, house).pos, id: house, t: 0 };
    // Any place on a lid means the lid, and the rest of the hill the place before it.
    const lid = best.kind === "spot" ? lidAt(w, input.tap) : -1, hill = best.kind === "spot" && s.phase === "planet" ? w.rules.hiding.hill?.(w) : null;
    if (lid >= 0) best = { kind: "lid", pos: lidOf(w.rules.def, lid).pos, id: lid, t: 0 };
    else if (hill && flat(input.tap, hill.dir) < hill.r) best = { kind: s.wind && s.fires.some((f) => f.size > 0) ? "mill" : "cave", pos: s.opening!.pos, t: 0 };
    if (best.kind === "house" && input.sign && toTown(w, best.id!)) best = { kind: "spot", pos: surfacePoint(w.rules.def, w.rules.def.party!.dir), t: 0 };
    s.goal = best;
    if ((best.kind === "cave" || best.kind === "melt") && s.phase === "planet" && s.fires.some((f) => f.size > 0)) because(w, "fires");
    w.events.push({ e: "goal", kind: best.kind, pos: best.pos });
  } else if (s.goal) {
    const g = s.goal;
    if (byHand(input)) s.goal = null;
    else if (g.kind === "spot" || g.kind === "lake" || g.kind === "cave") s.goal = { ...g, t: g.t + STEP };
    else {
      // The ice is open now: the rocket goes on into it.
      const now = targetsOf(s).find((t) => t.id === g.id && (t.kind === g.kind || ((g.kind === "melt" || g.kind === "mill") && t.kind === "cave")));
      s.goal = now ? { ...g, kind: now.kind, pos: now.pos, t: g.t + STEP } : null;
    }
  }
  keepWhy(w, input);
}
function keepWhy(w: World, input: Input) {
  const s = w.s;
  w.whyFor = Math.max(0, w.whyFor - STEP);
  if (w.whyFor === 0) s.why = null;
  if (input.water && (w.dry || s.tank === 0)) because(w, "empty", 0.3);
  s.source = s.why === "empty" ? s.source ?? nearestWater(s) : null;
}

/** Metres before the goal at which the rocket stops. */
export const stopBefore = (w: World, g: Goal) => (g.kind === "mill" ? MILL_STOP : g.kind === "mirror" ? MIRROR_STOP : g.kind === "pile" ? PILE_STOP : g.kind === "hole" ? HOLE_STOP : g.kind === "fire" || g.kind === "melt" ? REACH - 0.3 + (w.tune.reach - 1) * 2.5 : g.kind === "kid" ? 1.5 : 0);

/** Tells the screens why nothing happens, for a moment. */
export function because(w: World, why: NonNullable<LevelState["why"]>, seconds = 2) { w.s.why = why; w.whyFor = Math.max(w.whyFor, seconds); }

/** A held finger near a fire means the fire: the rocket stops at the right distance and never flies into the flames. */
export function fireAt(s: LevelState, at: V3) {
  let best: LevelState["fires"][number] | undefined, least = 2.6;
  for (const f of s.fires) { const d = dist(f.pos, at); if (f.size > 0 && d < least) { least = d; best = f; } }
  return best;
}
