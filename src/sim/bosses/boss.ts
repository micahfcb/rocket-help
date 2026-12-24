/** What a boss file must provide. The frame around it (src/sim/phases/boss.ts) owns the rocket, the shots, the water and the drifting things. */
import type { BossId, BossState, Input, Tool, V3 } from "../../contract.ts";
import type { World } from "../world.ts";

export type BossRules = {
  id: BossId;
  /** The state at the start of the reveal. */
  start(w: World): BossState;
  /** The reveal: it shows its trick once, and nothing hurts. `t` in seconds. */
  introTime: number;
  intro(w: World, t: number): void;
  /** The reveal is over: it starts its first act. */
  begin(w: World): void;
  /** One step of the fight. Hearts go through `hurt(w, by, "boss")`. Call `beaten(w)` at the end. */
  step(w: World, input: Input): void;
  /**
   * A shot touches the body. "hurt" is a counted hit, "wrong" is a funny reaction, "none" lets it pass.
   * The boss changes its own state. The frame sends the events.
   */
  hit(w: World, tool: Tool, pos: V3): "hurt" | "wrong" | "none";
  /** Water or flame touches the body in this step, at `at`. `power` 0 to 1. */
  spray(w: World, tool: "water" | "fire", power: number, at: V3): "wrong" | "none" | "wash" | "hurt";
  /** A shot piece of land floats in front of the rocket now. Leave out when the boss has no use for it: then it drifts off. */
  placed?(w: World, pos: V3): void;
  /** Special places of the body for the light pull, now: eyes for water, a stalk for a shot. Without it, or when none is near, the pull goes to the body. */
  aims?(w: World, tool: "spray" | "shot"): V3[];
  /** Water in the sign spoils the attack. Hints and scripted players use it. */
  wet?: boolean;
  /** Half width and half height of the body that can be hit. */
  size: [number, number];
  /** The funny exit. */
  outTime: number;
  /** From this second of the exit on, a tap may skip it. Without it: after 2 s. */
  skipAfter?: number;
  out(w: World, t: number): void;
  /** The act in which the needed thing counts. Hints and scripted players use it. */
  openAct: string;
  /** A second, long opening: everything that is thrown finds its mark, and water works too. */
  jamAct?: string;
  signActs: string[];
  /** Water counts in the opening, and not a found thing. */
  water?: boolean;
  /** The found thing turns its attack back, and that opens it (`state.tip` "bend"). Water counts after that. */
  bends?: boolean;
  /** Acts, besides the opening, in which water may be the answer. Anywhere else it counts as blind tapping, see wild.ts. */
  wets?: string[];
  /** What the loss page calls its attack (`by` of the events "hurt" and "lost"). */
  by: string;
  /** In the opening every found thing does it, not only the one that the place is about. */
  any?: boolean;
  /** Water and shots find the places of `aims` from everywhere. */
  pulls?: boolean;
  /** Where the body is now, when the picture moves it away from `boss.pos`. Shots are judged there. */
  at?(w: World): V3;
  /** The player seems lost (two attacks without an opening, two openings without a hit, or a lost heart): the picture of the trick (`state.tip`) has to come again. */
  forget?(w: World): void;
  /** Longer signs give no better chance to open this boss, so they stay as they are for a slow player. */
  steady?: boolean;
  /** Openings without the needed thing in which nothing comes yet. Without it: it always comes at once. */
  serve?: number;
};

/** Starts an act of the boss. */
export function act(b: BossState, name: string, len: number) {
  b.act = name; b.t = 0; b.len = len;
}
