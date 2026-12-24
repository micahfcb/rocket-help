/** Plays levels with a scripted player and collects numbers. Used by the tests and by tests/balance.ts. */
import type { Ev, Found, LevelSetup, LevelState, Phase, Power } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { createLevel, levelOf } from "../level.ts";
import { angle, dist, norm } from "../math.ts";
import { placeRules } from "../places.ts";
import { createWorld } from "../world.ts";
import { createPlayer, type PlayerName } from "./players.ts";

export const setupOf = (seed: number, more: Partial<LevelSetup> = {}): LevelSetup =>
  ({ place: "pink", rocket: 5, powers: [], seed, losses: 0, help: 0, ...more });

export type Round = {
  won: boolean; toBoss: boolean; lostTo: string | null; by: string | null; time: number; hearts: number;
  goals: { saved: boolean; noHouseLost: boolean; allPresents: boolean }; sprinkles: number; given: number;
  /** Seconds in each phase, and the longest time without anything to do or notice. */
  phases: Partial<Record<Phase, number>>; empty: number; emptyIn: string; stage: number; decisions: Record<string, number>; hurtBy: Record<string, number>;
  events: Record<string, number>; bossAt: number;
  /** On the climb: tools picked up, and swapped. Seconds until water made a fire smaller, and on the planet until a house was lost (0: never). */
  picks: number; swaps: number; firstFire: number; firstHouse: number;
  /** Seconds on the planet until all outside fires are out. */
  savedAt: number;
};

const LIMIT = 420;
/** Events that a player notices or causes. Between them, nothing happens. */
const LIVE = new Set(["launch", "pickup", "swap", "shoot", "empty", "fireSmaller", "fireOut", "fireFed", "bossSign", "bossAttack", "bossOpen", "bossHit", "bossWrong", "bump", "hurt", "give", "party", "houseLost", "phase", "lineSmoke", "lineJump", "lineWet", "who", "wander", "jam", "lid", "steam", "sticky", "gurgle", "slip", "beam", "fogGone", "stick", "whale", "fountain", "signalRed", "brake", "gate", "tanker", "caught", "mirror", "through", "honk", "mirrorWet", "mirrorBack", "balls", "sign", "turn", "flower", "ball", "stuck", "slap", "starOn", "friend"]);
/**
 * Counts only moments with two good options that end differently:
 *  - planet: which fire next, while one of them threatens a house. Refill or go on, when the tank does not last for this fire and water is near.
 *    The spark or the fire, before a leap.
 *  - cave: spray through the deep breath, or refill first. Melt the waterfall first, or spray at once.
 *  - climb and fight: with full slots, whether a thing that floats beside the rocket is worth a swap.
 *  - fight: stand behind a rock and get an opening, or dodge and stay safe, once for each real charge that comes from stage 2 on, and in stage 1 until the first opening.
 *    Set an own rock, once for each piece of land that is ready while no charge runs.
 */
function createJudge(s: LevelState) {
  const def = placeRules(s.setup.place).def, seen = new Set<string>(), all: Record<string, number> = {};
  const once = (key: string) => { if (seen.has(key)) return; seen.add(key); all[s.phase] = (all[s.phase] ?? 0) + 1; };
  let outs = 0, opened = 0, signs = 0;
  return {
    all,
    look(events: Ev[]) {
      for (const e of events) {
        if (e.e === "fireOut") outs++;
        if (e.e === "bossOpen" && s.phase === "boss") opened++;
        if (e.e === "bossSign" && s.phase === "boss" && e.what !== "fake") { signs++; if (s.boss!.stage > 0 || !opened) once(`sign${signs}`); }
      }
      const burning = s.fires.filter((f) => f.size > 0);
      if (s.phase === "planet") {
        const risky = def.fires.some((f, i) => f.way?.kind === "creep" && burning.some((b) => b.source === i)) || s.houseHeat!.some((h, i) => h > 0 && !s.housesLost.includes(i));
        if (new Set(burning.map((f) => f.source)).size > 1 && risky) once(`next${outs}`);
        const near = burning.find((f) => dist(f.pos, s.rocket.pos) < 9), up = norm(s.rocket.pos);
        if (near && s.tank * 7 < near.size && s.tank > 0.05 && [...def.lakes.filter((l) => !l.frozen), ...(def.geysers ?? [])].some((l) => angle(l.dir, up) * 16 < 17)) once(`tank${near.id}`);
        if (burning.some((f) => f.breath && f.source !== undefined)) once(`leap${burning.find((f) => f.breath)!.source}`);
      }
      // The frozen waterfall: melt it first, or spray at once. Each jet costs time while the fire breathes.
      if (s.phase === "inside" && s.falls === 0 && burning.length) once("falls");
      if (s.phase === "inside" && burning.some((f) => f.breath) && s.tank < 0.75) once("breath");
      if (s.phase === "climb" || s.phase === "boss") for (const t of s.things) if ((t.hold ?? 0) > 0) once(`swap${t.id}`);
      if (s.phase === "boss" && s.boss!.act === "idle" && s.slots.some((x) => x?.kind === "land")) once(`land${s.slots.find((x) => x?.kind === "land")!.left}`);
    },
  };
}

export function playRound(name: PlayerName, setup: LevelSetup, opts: { from?: Phase; slots?: Found[]; /** Ends when this phase begins. */ stop?: Phase; watch?: (e: Ev, t: number, s: LevelState) => void } = {}): Round {
  let level = opts.from ? null : createLevel(setup);
  if (!level) {
    const w = createWorld(setup, placeRules(setup.place));
    (opts.slots ?? []).forEach((kind, i) => { w.s.slots[i] = { kind, left: 3 }; });
    level = levelOf(w, opts.from);
  }
  const s = level.state, player = createPlayer(name, setup.seed);
  const out: Round = { won: false, toBoss: false, lostTo: null, by: null, time: 0, hearts: 0, goals: s.goals, sprinkles: 0, given: 0, phases: {}, empty: 0, emptyIn: "", stage: 0, decisions: {}, hurtBy: {}, events: {}, bossAt: 0, picks: 0, swaps: 0, firstFire: 0, firstHouse: 0, savedAt: 0 };
  const judge = createJudge(s); out.decisions = judge.all;
  let live = 0;
  while (s.time < LIMIT) {
    if (s.phase === "gift" && s.t > 1) level.choose(s.offer![setup.seed % 2]);
    const events = level.step(player(s));
    judge.look(events);
    out.phases[s.phase] = (out.phases[s.phase] ?? 0) + STEP;
    for (const e of events) {
      opts.watch?.(e, s.time, s);
      out.events[e.e] = (out.events[e.e] ?? 0) + 1;
      if (e.e === "hurt") out.hurtBy[e.by] = (out.hurtBy[e.by] ?? 0) + 1;
      if (s.phase === "climb" && e.e === "pickup" && e.kind !== "sprinkle" && e.kind !== "racecar") out.picks++;
      if (s.phase === "climb" && e.e === "swap") out.swaps++;
      if ((e.e === "fireSmaller" || e.e === "fireOut") && !out.firstFire) out.firstFire = s.time;
      if (s.phase === "planet" && e.e === "fireOut" && e.last && !out.savedAt) out.savedAt = s.t;
      if (e.e === "houseLost" && !out.firstHouse) out.firstHouse = s.t;
      if (e.e === "lost") out.by = e.by;
      if (e.e === "phase" && e.phase === "boss") { out.toBoss = true; out.bossAt = s.time; }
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
