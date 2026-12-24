/**
 * Blind tapping. Whoever presses everything all the time, without a look at the picture, is "wild" (`state.wild`). It is measured from the hands alone:
 * presses of a weapon that nothing asks for, water or flame that nothing asks for, and taps that jump from place to place. Together they are a number per second, smoothed over SPAN.
 *
 * Children who play tap too, but they stay far below it: the scripted beginner, the sloppy one and the slow one reach 1.0 in a fight at the very most, the blind ones have 1.3 to 2 on average.
 *
 * What it does. In a fight nothing that the player throws or sprays counts, and the boss laughs: an answer is an answer to the sign, and no luck. A shot does not leave its slot either, and for FED_UP seconds no attack of the boss does harm.
 * After that it has enough, and its attacks find the rocket everywhere. On the planet and in the cave the heat rises, also while water runs.
 * Whoever keeps still, or does only what the picture asks for, is free after CALM seconds, always, and has lost nothing but time. Whoever begins again at once is wild again at once.
 */
import type { Ev, Input, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { clamp01, dist, sub } from "./math.ts";
import { HEAT_TIME, TOO_HOT } from "./tuning.ts";
import { lose, type World } from "./world.ts";

const SPAN = 10, FAR = 3;
/** Wild from here on, and calm again below. In a fight there is less to press, so less is a lot. */
const FIGHT = { on: 1.3, off: 0.55 }, LAND = { on: 1.4, off: 0.8 };
/** So many seconds without anything unasked, and it is over at once. `much` falls to AFTER: a few careless presses do not bring it back. */
export const CALM = 2;
const AFTER = 0.55;
/** But whoever starts again soon, with four or more within SHORT seconds, is wild at once: for so many seconds after it ended. */
const SOON = 20, SHORT = 3, BURST = 1.1;
/** Seconds of it, after which the boss has enough, and the time between two attacks that find the rocket. */
export const FED_UP = 15, AGAIN = 8;
/** The next attack of the boss does it. When none comes, it happens after so long. */
const WAITS = 5;
export const late = (o: Wild) => o.long > o.next + WAITS;
/** Whoever became calm may look for so long before an attack harms the rocket again. */
const LOOKS = 2;
/** Seconds of it on the planet or in the cave, after which the heat rises. */
export const WARMS = 8;
/** Seconds without any step forward while something burns, after which the heat rises too, whatever the player does. On the race track a red light is a step too: some good players need more than 200 s there from one fire to the next. Without this, water that runs in vain would hold the heat down for ever. */
export const VAIN = 100;
/** A step forward on the planet or in the cave. */
const FORWARD = new Set<Ev["e"]>(["phase", "fireOut", "thaw", "flood", "layer", "ribbonWet", "lineWet", "who", "lid", "steam", "beam", "fogGone", "signalRed", "gate", "mirror", "stick", "pileWet", "stream", "plug", "drown", "pop", "cold", "mirrorWet", "ball"]);

export type Wild = { much: number; last: [V3, V3] | null; down: boolean; held: boolean[]; /** Seconds of it. It runs back while it is over, and three times as fast while nothing unasked comes at all. */ long: number; /** At so many seconds of it the next attack finds the rocket. */ next: number; /** Seconds without a step forward while something burns. */ vain: number;
  /** Seconds without anything unasked. */ quiet: number; /** Seconds since it ended. */ since: number; /** Like `much`, over SHORT. */ burst: number;
  /** The attacks of the boss do no harm: it only laughs until it has enough. */ spared: boolean };
export const calm = (): Wild => ({ much: 0, last: null, down: false, held: [false, false, false], long: 0, next: FED_UP, vain: 0, quiet: 0, since: SOON, burst: 0, spared: false });

/** Runs before the phases: they read `state.wild`. */
export function watch(w: World, input: Input) {
  const s = w.s, o = w.wild;
  if (s.phase === "launch" || s.phase === "climb") return; // there everybody flies to and fro
  const place = input.tap ?? (input.touch && !o.down ? input.at : undefined), fight = s.phase === "boss" || s.phase === "bossIntro";
  // A closed present wants a found thing, and the player tries which one.
  const tries = !fight && !!w.rules.hiding.wall && s.fires.every((f) => f.size === 0);
  let more = 0, wrong = false;
  // The same place on the ground is the same choice, and so is the same place before the nose: who taps ahead again and again flies on, and does not jump.
  if (place) { const from = sub(place, s.rocket.pos); if (o.last && Math.min(dist(o.last[0], place), dist(o.last[1], from)) > FAR) more++; o.last = [place, from]; }
  if ((input.water || input.fire) && !(fight ? soaks(w) : s.jet.aimOn && !s.wants || s.wants === (input.water ? "water" : "fire"))) more += STEP;
  input.slots.forEach((on, i) => { if (on && !o.held[i] && !(s.open && s.wants !== "water") && s.right !== i && !tries) more++; else if (on && !o.held[i] && s.open && s.right !== i) wrong = true; o.held[i] = on; });
  o.down = !!input.touch;
  o.much += (more - o.much * STEP) / SPAN; o.burst += (more - o.burst * STEP) / SHORT;
  o.quiet = more || wrong ? 0 : o.quiet + STEP;
  if (s.wild && o.quiet >= CALM) { s.wild = false; o.since = o.burst = 0; o.much = Math.min(o.much, AFTER); if (fight) s.rocket.safe = Math.max(s.rocket.safe, LOOKS); }
  const { on, off } = fight ? FIGHT : LAND;
  o.since = s.wild ? o.since : o.since + STEP; if (!s.wild && o.since < SOON && o.burst > BURST) o.much = Math.max(o.much, on + 0.01);
  s.wild = o.much > (s.wild ? off : on) && (fight || s.phase === "planet" || s.phase === "inside");
  o.long = s.wild ? o.long + STEP : Math.max(0, o.long - (o.quiet > CALM ? 3 : 1) * STEP);
  o.spared = !!s.wild && fight && o.long < FED_UP;
}
/** The water button may be right now. */
const soaks = (w: World) => !!w.s.open || w.s.wants === "water" || w.s.tip === "meet" || !!w.rules.boss.wets?.includes(w.s.boss?.act ?? "");
/** Runs after the phases: they have said what happened. */
export function count(w: World) {
  const s = w.s, burns = (s.phase === "planet" || s.phase === "inside") && s.fires.some((f) => f.size > 0);
  w.wild.vain = !burns || w.events.some((e) => FORWARD.has(e.e)) ? 0 : w.wild.vain + STEP;
}
/** The planet or the cave gets hot, also while water runs and when the last fire hides. True while it does. */
export function warm(w: World): boolean {
  const s = w.s, all = HEAT_TIME * w.tune.heatSlow;
  if (!(s.wild && w.wild.long >= WARMS) && w.wild.vain < VAIN) return false;
  s.heat = clamp01(s.heat + STEP / all);
  s.tooHot = Math.min(clamp01(1 - ((1 - s.heat) * all) / TOO_HOT), (s.tooHot ?? 0) + STEP);
  if (s.heat >= 1) lose(w, "heat", "heat");
  return true;
}
