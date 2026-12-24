/** What a scripted person keeps in mind. */
import type { LevelState, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import type { Rnd } from "../rng.ts";
import { letGo, type Hand } from "./finger.ts";
import type { Skill } from "./skills.ts";

export type Mind = {
  k: Skill; h: Hand; rnd: Rnd;
  /** Things noticed at a time: the answer comes `late` seconds after it. */
  seen: Map<string, number>;
  dream: number; fire: number; refill: boolean; empty: number; wander: number; heading: number;
  dodge: { sign: string; on: boolean; x: number; y: number } | null; signs: number; uses: boolean; act: string; lure: boolean; pick: boolean;
  /** Uses the trick of this place now: the waterfall, or water into the eyes. */
  trick: boolean | null;
  /** What it does about the ice: where, with which tool, and since when. */
  /** The window or the lid that it flies to. */
  window?: number;
  /** Autumn planet: the pile that it sprays now. */
  pile?: { at: number; since: number };
  /** Vegetable planet: the hole to which a fire runs, and how often it has raced to a carrot. */
  hole?: number; carrots?: number; /** Race track: which light of the row it likes. */ row?: number;
  /** Pink tree: the mirror that it takes for a fire, and the fire for which it has chosen already. */
  glass?: number; judged?: number;
  /** Sea planet: when it looked for the light the last time. */
  light?: number;
  layer?: { on: number; tool: "water" | "fire" | "slot"; rest: number };
  ice: { at: V3; tool: "water" | "fire"; held: number; rest: number } | null;
};

/** True when the person has seen `what` long enough to answer. */
export function noticed(m: Mind, s: LevelState, what: string, extra = 0) {
  let t = m.seen.get(what);
  if (t === undefined) m.seen.set(what, t = s.time);
  return s.time - t >= m.k.late + extra;
}
/** Seconds in a long opening until somebody who has not tried anything thinks again. */
export const THINKS = 4;
export function dreaming(m: Mind) {
  m.dream -= STEP;
  if (m.dream < -1.2 / Math.max(0.01, m.k.dreams) * 0.5) m.dream = m.k.dreams > 0 ? m.rnd.range(0.3, 0.9) : 0;
  if (m.dream > 0) { letGo(m.h); return true; }
  return false;
}
