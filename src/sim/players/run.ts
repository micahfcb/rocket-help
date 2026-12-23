/** Plays levels with a scripted player and collects numbers. Used by the tests and by tests/balance.ts. */
import type { Ev, Found, LevelSetup, Phase, Power } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { createLevel, levelOf } from "../level.ts";
import { placeRules } from "../places.ts";
import { createWorld } from "../world.ts";
import { createPlayer, type PlayerName } from "./players.ts";

export const setupOf = (seed: number, more: Partial<LevelSetup> = {}): LevelSetup =>
  ({ place: "pink", rocket: 5, powers: [], seed, losses: 0, help: 0, ...more });

export type Round = {
  won: boolean; toBoss: boolean; lostTo: string | null; by: string | null; time: number; hearts: number;
  goals: { saved: boolean; noHouseLost: boolean; allPresents: boolean }; sprinkles: number; given: number;
  /** Seconds in each phase, and the longest time without anything to do or notice. */
  phases: Partial<Record<Phase, number>>; empty: number; emptyIn: string; stage: number; decisions: number; hurtBy: Record<string, number>;
  events: Record<string, number>; bossAt: number;
};

const LIMIT = 420;
/** Events that a player notices or causes. Between them, nothing happens. */
const LIVE = new Set(["launch", "pickup", "swap", "shoot", "empty", "fireSmaller", "fireOut", "fireFed", "bossSign", "bossAttack", "bossOpen", "bossHit", "bossWrong", "bump", "hurt", "give", "party", "houseLost", "phase"]);
/** Moments in which the player chooses: a weapon or not, a side, a fire, refill or go, stand or dodge. */
const CHOICE = new Set(["pickup", "swap", "empty", "fireOut", "bossSign", "bossOpen"]);

export function playRound(name: PlayerName, setup: LevelSetup, opts: { from?: Phase; slots?: Found[]; /** Ends when this phase begins. */ stop?: Phase; watch?: (e: Ev, t: number) => void } = {}): Round {
  let level = opts.from ? null : createLevel(setup);
  if (!level) {
    const w = createWorld(setup, placeRules(setup.place));
    (opts.slots ?? []).forEach((kind, i) => { w.s.slots[i] = { kind, left: 3 }; });
    level = levelOf(w, opts.from);
  }
  const s = level.state, player = createPlayer(name, setup.seed);
  const out: Round = { won: false, toBoss: false, lostTo: null, by: null, time: 0, hearts: 0, goals: s.goals, sprinkles: 0, given: 0, phases: {}, empty: 0, emptyIn: "", stage: 0, decisions: 0, hurtBy: {}, events: {}, bossAt: 0 };
  let live = 0;
  while (s.time < LIMIT) {
    if (s.phase === "gift" && s.t > 1) level.choose(s.offer![setup.seed % 2] as Power);
    const events = level.step(player(s));
    out.phases[s.phase] = (out.phases[s.phase] ?? 0) + STEP;
    for (const e of events) {
      opts.watch?.(e, s.time);
      out.events[e.e] = (out.events[e.e] ?? 0) + 1;
      if (e.e === "hurt") out.hurtBy[e.by] = (out.hurtBy[e.by] ?? 0) + 1;
      if (e.e === "lost") out.by = e.by;
      if (e.e === "phase" && e.phase === "boss") { out.toBoss = true; out.bossAt = s.time; }
      if (CHOICE.has(e.e) && !(e.e === "pickup" && (e.kind === "sprinkle" || e.kind === "present"))) out.decisions++;
      if (LIVE.has(e.e)) { if (s.time - live > out.empty) { out.empty = s.time - live; out.emptyIn = s.phase; } live = s.time; }
    }
    if (s.boss) out.stage = s.boss.stage;
    if (s.jet.on && s.jet.aimOn) live = s.time;
    if (s.phase === "won" || s.phase === "lost" || s.phase === opts.stop) break;
  }
  out.won = s.phase === "won"; out.lostTo = s.phase === "lost" ? s.lostTo : out.won ? null : "time";
  out.time = s.time; out.hearts = s.hearts; out.sprinkles = s.sprinkles ?? 0; out.given = s.presents.given;
  return out;
}

/** What a round earned: picture goals, hearts, and a quick finish. The map shows the goals. The tests compare plans with it. */
export function earned(r: Round): number {
  if (!r.won) return 0;
  const goals = Number(r.goals.noHouseLost) + Number(r.goals.allPresents);
  return 1 + goals * 3 + r.hearts * 0.5 + Math.max(0, (200 - r.time) / 30);
}
