/**
 * Boss 6: an old alarm clock with one huge bare foot. It teaches: go aside in time, and then look behind him.
 *
 * The shadow of the foot lies under the rocket and follows it. Three ticks, each higher. Then the shadow stands still, the bells ring, and the foot comes down.
 * Whoever flew aside sees him stick in the wax. He pulls, his spring twists, he spins half around, and his small back door hangs open. Anything thrown into the gears counts.
 * Water and flame do it too, only slower. A foot that lands on the rocket lands softly: he is not stuck, and goes home. So nobody wins without flying aside.
 *
 * Stage 1: one stomp, and the very first goes past. Stage 2: two stomps, and he is stuck after the second. Stage 3: the same, faster.
 * Water in the bells, in the quiet time or in the sign: they only gurgle, and he misses this ring. The next one comes for sure.
 * Water that is held from the moment when the shadow stands still until the foot lands makes the wax slippery: he slides off and is not stuck. So holding everything never wins.
 *
 * Acts: "intro" "idle" "sign" "stomp" "open" (stuck; the door is open from READY on) "hurt" "angry" "gurgle" "out". The numbers in `v`:
 * tx (metres from `boss.pos[0]`: where the shadow is), locked, react, wrong.
 */
import type { BossState, Found, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { because } from "../goal.ts";
import { clamp, ease, lerp, smooth } from "../math.ts";
import { arena, beaten } from "../phases/boss.ts";
import { hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME: V3 = [0, 1.1, -7];
/** The shadow stands still this long before the stomp. */
const LOCK = 0.7;
/** The foot meets the ground at this part of the stomp. Whoever is this near to its middle is hit, at any height. */
export const THUD = 0.36, STOMP_X = 2.6;
/** The first stomp of a fight goes this far beside the rocket. The shadow never leaves the picture. */
const FIRST = 4.2, WIDE = 8;
/** After this many stomps that landed on the rocket, the last one of the next turn goes beside it. So nobody waits for ever. */
const FULL = 2;
const STOMP = 1.1, HOP = 0.9, HURT = 2.4, ANGRY = 2.4, GURGLE = 2.6;
/** The door: free this long after the start of "open", and shut this long before its end. */
export const READY = 1.6, SHUTS = 0.95;
/** Seconds of water or flame on the gears. */
const WASHED = 1.3, BURNT = 1.7;
/** Seconds of water in the bells until they gurgle. */
const BELLS = 0.45;
const SLIPS = 0.35;
/** Where the gears are while he is stuck, seen from `boss.pos`, and his bells while he stands at home. */
const GEARS: [number, number] = [-0.2, -0.8], BELL_HIGH = 2.6;

const STAGES = [
  { idle: 2, sign: 2.6, stomps: 1, open: 5.5 },
  { idle: 1.6, sign: 2.3, stomps: 2, open: 5.2 },
  { idle: 1.2, sign: 1.8, stomps: 2, open: 4.7 },
];

type Own = {
  done: boolean; first: boolean; /** Stomps that are left in this turn. */ stomps: number; down: boolean; /** Stomps on the rocket since he was stuck the last time. */ full: number; /** The last one landed softly. */ soft: boolean;
  /** 0 to 1: water in the bells, and under the foot. */ bells: number; wet: number; /** The bells have gurgled in this turn. */ gurgled: boolean;
  /** 0 to 1: how loose the gears are. */ loose: number; /** Something was thrown a little too early: it counts as soon as the door is open. */ early: Found | null;
  /** The player flew aside in this stage. */ knows: boolean;
};
const own = (w: World) => w.own.clock as Own;

/** He is stuck, and the door is open. */
export const doorOpen = (b: BossState) => b.act === "open" && b.t >= READY && b.t < b.len - SHUTS;
const stuck = (b: BossState) => b.act === "open" && b.t < b.len - SHUTS;
const gears = (b: BossState): V3 => [b.pos[0] + b.v.tx, b.pos[1] + GEARS[0], GEARS[1]];
/** Where his body is now. The picture moves him from his home to the shadow by itself. */
function body(b: BossState): V3 {
  const go = b.act === "sign" ? 0.92 * smooth(b.t / b.len) : b.act === "stomp" || b.act === "open" ? 1 : 0;
  return [b.pos[0] + b.v.tx * go, b.pos[1] + GEARS[0] * go, lerp(b.pos[2], GEARS[1], go)];
}

export const clock: BossRules = {
  id: "clock",
  size: [2, 2.4],
  introTime: 9.6,
  outTime: 8,
  openAct: "open",
  by: "stomp",
  jamAct: "open",
  forget: (w) => { own(w).knows = false; },
  signActs: ["sign"],
  any: true,

  start(w) {
    w.own.clock = { done: false, first: true, stomps: 0, down: false, full: 0, soft: false, bells: 0, wet: 0, gurgled: false, loose: 0, early: null, knows: false } satisfies Own;
    return { id: "clock", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.6, stage: 0, v: { tx: 0, locked: 0, react: 0, wrong: 0 } };
  },

  // He lands, and stomps on nothing. The foot sticks in the wax, and the door in his back swings open.
  intro(w, t) {
    const b = w.s.boss!, v = b.v;
    if (t < 2.6) return;
    if (t < 4.8) { if (b.act !== "sign") { act(b, "sign", 2.2); v.tx = 4.6; w.events.push({ e: "bossSign", what: "stomp" }); } v.locked = b.t > b.len - LOCK ? 1 : 0; return; }
    if (t < 5.9) { if (b.act !== "stomp") { act(b, "stomp", STOMP); w.events.push({ e: "bossAttack", what: "stomp" }); } return; }
    if (t < 9.5) { if (b.act !== "open") { act(b, "open", 3.6); w.events.push({ e: "bossOpen" }); } return; }
    if (b.act !== "idle") { rest(b); act(b, "idle", 1); }
  },

  begin(w) { const b = w.s.boss!; rest(b); act(b, "idle", 1.6); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), r = s.rocket, st = STAGES[Math.min(2, b.stage)];
    // Longer signs for a slow player do not make the fight longer: it rests only half as long between them.
    const short = arena(w).signs.steps ? 0.5 : 1, pause = st.idle * short;
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    o.wet = input.water && (v.locked || b.act === "stomp") ? Math.min(1, o.wet + STEP / SLIPS / 2) : Math.max(0, o.wet - STEP * 0.8);
    if (b.act !== "idle" && b.act !== "sign") o.bells = 0; else if (!input.water) o.bells = Math.max(0, o.bells - STEP);
    s.tip = stuck(b) ? "door" : b.act === "sign" && !o.knows ? "aside" : null;

    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        if (o.stomps === 0) { o.stomps = st.stomps; o.gurgled = false; sign(w, b, st.sign); } else sign(w, b, st.sign - 0.4);
        break;
      case "sign": {
        const left = b.len - b.t, lock = LOCK + w.tune.signMore * 0.5;
        if (left > lock) {
          const past = o.first || (o.full >= FULL && o.stomps === 1), x = r.pos[0] + (past ? (r.pos[0] > 0 ? -FIRST : FIRST) : 0);
          v.tx += (clamp(x, -WIDE, WIDE) - b.pos[0] - v.tx) * ease(7, STEP);
        } else v.locked = 1;
        if (left > 0) break;
        act(b, "stomp", STOMP); o.down = false; w.events.push({ e: "bossAttack", what: "stomp" });
        break;
      }
      case "stomp":
        if (!o.down && b.t >= b.len * THUD) {
          o.down = true; o.soft = false;
          if (Math.abs(b.pos[0] + v.tx - r.pos[0]) < STOMP_X) { o.soft = true; o.full++; o.knows = false; hurt(w, "stomp", "boss"); }
          else {
            if (!o.first) o.knows = true;
            if (o.wet >= 0.5) { o.soft = true; v.react = 6; v.wrong = 1; w.events.push({ e: "slip", pos: [b.pos[0] + v.tx, b.pos[1] - 5, 0] }); }
          }
        }
        if (b.t < b.len) break;
        o.first = false; o.stomps--;
        if (o.stomps > 0) { rest(b); act(b, "idle", HOP * short); }
        else if (o.soft) { rest(b); act(b, "idle", pause); }
        else { act(b, "open", st.open + w.tune.openMore); o.full = 0; o.loose = 0; o.early = null; w.events.push({ e: "bossOpen" }); }
        break;
      case "open":
        if (doorOpen(b) && (o.early || o.loose >= 1)) { const tool = o.early ?? "water"; strike(w, b); w.events.push({ e: "bossHit", tool, stage: b.stage, pos: gears(b) }); break; }
        if (b.t < b.len) break;
        rest(b); act(b, "idle", pause);
        break;
      case "gurgle":
        if (b.t >= b.len) { rest(b); act(b, "idle", pause * 0.6); }
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        rest(b); act(b, "angry", ANGRY);
        break;
      case "angry":
        if (b.t >= b.len) act(b, "idle", 0.8);
        break;
    }
  },

  at: (w) => body(w.s.boss!),
  aims(w, tool) { const b = w.s.boss!, p = body(b); return [stuck(b) ? gears(b) : tool === "spray" && !own(w).gurgled ? [p[0], p[1] + BELL_HIGH, p[2]] : p]; },

  hit(w, tool) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (doorOpen(b)) { strike(w, b); return "hurt"; }
    // He is stuck already, and the door opens in a moment: the thing waits for it.
    if (stuck(b)) { o.early ??= tool as Found; return "wrong"; }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },

  // Land is as good as anything else here.
  placed(w) {
    const said = clock.hit(w, "land", gears(w.s.boss!)), b = w.s.boss!, pos = body(b);
    if (said === "hurt") w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos });
    else if (said === "wrong") { w.events.push({ e: "bossWrong", tool: "land", pos }); if (b.act !== "open") because(w, "closed"); }
  },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt" || b.act === "gurgle") return "none";
    if (stuck(b)) { o.loose = Math.min(1, o.loose + (power * STEP) / (tool === "water" ? WASHED : BURNT)); return "none"; }
    if (tool === "fire") { v.react = 3; v.wrong = 1; return "wrong"; }
    if ((b.act === "idle" || b.act === "sign") && !o.gurgled && !v.locked) {
      o.bells += (power * STEP) / BELLS;
      if (o.bells < 1) return "none";
      o.gurgled = true; o.bells = 0; rest(b); act(b, "gurgle", GURGLE);
      w.events.push({ e: "gurgle", pos: [b.pos[0], b.pos[1] + BELL_HIGH, b.pos[2]] });
      return "none";
    }
    v.react = 6; v.wrong = 1;
    return "wrong";
  },

  // Somebody finds his snooze button.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    rest(b); act(b, "out", 8); w.s.things = []; b.v.wrong = 0;
  },
};

function rest(b: BossState) { b.v.locked = 0; }

function sign(w: World, b: BossState, len: number) {
  act(b, "sign", len + w.tune.signMore);
  b.v.tx = clamp(w.s.rocket.pos[0], -WIDE, WIDE) - b.pos[0];
  w.events.push({ e: "bossSign", what: "stomp" });
}

/** Something is in the gears: he spins home, and a piece of him is loose. */
function strike(w: World, b: BossState) {
  const o = own(w);
  b.stage++; o.done = b.stage >= 3; o.loose = 0; o.early = null; o.knows = false; o.stomps = 0;
  act(b, "hurt", HURT);
}
