/** The place that the player tapped. The rocket flies there by itself, and the picture draws a ring on it. */
import type { Input, LevelState, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { flat, overLake } from "./ground.ts";
import { dist, norm } from "./math.ts";
import { nearestWater, targetsOf } from "./targets.ts";
import { REACH } from "./tuning.ts";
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
    // Any place on the closed present means the present.
    const shut = s.phase === "planet" && best.kind === "spot" ? w.rules.hiding.wall?.(w) : null;
    if (shut && flat(input.tap, shut.dir) < shut.r) best = { kind: "cave", pos: s.opening!.pos, t: 0 };
    s.goal = best;
    if ((best.kind === "cave" || best.kind === "melt") && s.phase === "planet" && s.fires.some((f) => f.size > 0)) because(w, "fires");
    w.events.push({ e: "goal", kind: best.kind, pos: best.pos });
  } else if (s.goal) {
    const g = s.goal;
    if (byHand(input)) s.goal = null;
    else if (g.kind === "spot" || g.kind === "lake" || g.kind === "cave") s.goal = { ...g, t: g.t + STEP };
    else {
      // The ice is open now: the rocket goes on into it.
      const now = targetsOf(s).find((t) => t.id === g.id && (t.kind === g.kind || (g.kind === "melt" && t.kind === "cave")));
      s.goal = now ? { ...g, kind: now.kind, pos: now.pos, t: g.t + STEP } : null;
    }
  }
  w.whyFor = Math.max(0, w.whyFor - STEP);
  if (w.whyFor === 0) s.why = null;
  if (input.water && (w.dry || s.tank === 0)) because(w, "empty", 0.3);
  s.source = s.why === "empty" ? s.source ?? nearestWater(s) : null;
}

/** Metres before the goal at which the rocket stops. */
export const stopBefore = (w: World, g: Goal) => (g.kind === "fire" || g.kind === "melt" ? REACH - 0.3 + (w.tune.reach - 1) * 2.5 : g.kind === "kid" ? 1.5 : 0);

/** Tells the screens why nothing happens, for a moment. */
export function because(w: World, why: NonNullable<LevelState["why"]>, seconds = 2) { w.s.why = why; w.whyFor = Math.max(w.whyFor, seconds); }

/** A held finger near a fire means the fire: the rocket stops at the right distance and never flies into the flames. */
export function fireAt(s: LevelState, at: V3) {
  let best: LevelState["fires"][number] | undefined, least = 2.6;
  for (const f of s.fires) { const d = dist(f.pos, at); if (f.size > 0 && d < least) { least = d; best = f; } }
  return best;
}
