/**
 * The last boss: a knitted glove without its other half. It only wants a high five, but it is far too strong. It teaches: read the sign, and go to the free place.
 *
 * It shows what it will do. 1 fist: go aside. 2 flat hand: the place is wider, go to its edge. 3 scissors: they cut the half where the rocket is, go to the other half.
 * The place lies on the snow from the first moment of each sign, goes along with the rocket for a short time, and then stands still until the blow. Whoever is not there sees the open palm. Water into its eye, or anything that is thrown, is a hit.
 * The better trick: a piece of land between the scissors. The fingers are stuck, the palm stays open longer, and one hit does two parts.
 * Stage 1 has the fist and then the flat hand, stage 2 brings the scissors. In stage 3 it shows two signs, and the eye tells which one is real. Then the place of the real one lies on the snow for a moment before it hits: no lie costs a heart.
 * Water in the sign makes the wool heavy: it shakes itself, and the fist stays closed. So holding everything never wins.
 *
 * Acts: "intro" "idle" "sign" "signs" "hit" "open" "hurt" "angry" "out". The numbers in `v`: sign (1 to 3), a, b (the two signs of stage 3), real (0 or 1), side (scissors: -1 left half, 1 right half, else 0),
 * ax (metres from `boss.pos[0]`: the middle of the place), wrong, react (1 wheel, 2 glass ball, 3 flame, 4 land, 5 star, 6 water), locked, fill (0 to 1: water in the eye), part (0 to 1: how much of this stage is done), wet (0 to 1), stuck (1: land is between the fingers).
 */
import type { BossState, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { clamp, ease, mix, smooth } from "../math.ts";
import { arena, beaten } from "../phases/boss.ts";
import { hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

/** The ground under it, the middle of its body, and the eye in the palm. The numbers of the places and the times are the ones of src/scene/cast/glove-pose.ts. */
const HOME: V3 = [0, -4.9, -7], BODY: V3 = [0, -1.2, -7], EYE: V3 = [0, -1, -6.2];
/** By the number of the sign: half the width of the place, how far its middle may go to the side, and when it arrives after the start of "hit". */
export const HALF = [0, 2.2, 3, 4.5], MOST = [0, 6.8, 6, 0], STRIKE = [0, 0.52, 0.56, 0.6];
/** The rocket is hit this far outside the place too, and for the scissors this near to the middle it is safe. */
const EDGE = 0.3, MIDDLE = 0.4;
/** When the second of two signs starts, as a part of the act. The real one gets more time. */
export const secondAt = (real: number) => (real < 0.5 ? 0.54 : 0.46);
/** The place goes along for this part of the sign at the start of the fight. In stage 3 it stands still from the first moment. */
const FOLLOWS = 0.4;
const HIT = 1.6, OPEN = 3, STUCK = 4.5, HURT = 2.2, ANGRY = 2.2, SIGNS = 2.8, PLACE = 1.9;
/** The first place of a fight lies this far beside the rocket. After so many hits in a row the next one goes past. */
const FIRST = 4.4, FULL = 2;
/** Seconds of water in the eye, and flame is this much slower. Seconds of water until the wool is heavy. */
const FILLS = 1, BURNS = 0.7, HEAVY = 0.7;
/** The high five: the rocket sets off, the hands meet, it flies back, and the star on the top goes on. */
const SETS_OFF = 2.1, SLAP = 3.6, BACK = 4.4, TOP = 5.2, OUT = 9;
const MEET: V3 = [0, 7.2, 6.1], MEET_X = 5;

/** `sign`: seconds, by its number. `needs`: hits for the stage. */
const STAGES = [
  { idle: 1.2, sign: [0, 1.9, 2.3, 2.6], turns: [1, 2], needs: 1 },
  { idle: 1, sign: [0, 1.8, 2.1, 2.4], turns: [3, 1, 3, 2], needs: 2 },
  { idle: 0.8, sign: [0, PLACE, PLACE, PLACE], turns: [3, 1, 2], needs: 2 },
];
const WHAT = ["", "fist", "flat", "scissors"];

type Own = {
  done: boolean; first: boolean; /** Signs in this stage. */ turn: number; struck: boolean; /** Hits on the rocket since the last opening. */ full: number;
  /** In this stage: the player went aside, hit the palm, or blocked the scissors. */ aside: boolean; palm: boolean; jam: boolean; early: boolean;
};
const own = (w: World) => w.own.glove as Own;
const stageOf = (b: BossState) => STAGES[Math.min(2, b.stage)];

/** The sign that it shows now, and whether it means it. */
export const shows = (b: BossState): { sign: number; real: boolean } => {
  if (b.act !== "signs") return { sign: b.act === "sign" || b.act === "hit" ? b.v.sign : 0, real: true };
  const second = b.t >= b.len * secondAt(b.v.real);
  return { sign: second ? b.v.b : b.v.a, real: (b.v.real > 0.5) === second };
};
/** Is somebody at `x` on the place? */
export const onPlace = (b: BossState, x: number) => (b.v.sign === 3 ? (x - b.pos[0]) * b.v.side > MIDDLE : Math.abs(x - b.pos[0] - b.v.ax) < HALF[b.v.sign] + EDGE);

export const glove: BossRules = {
  id: "glove",
  size: [2, 3.2],
  introTime: 10.6,
  outTime: OUT,
  skipAfter: 4.5, // never the high five
  openAct: "open",
  by: "glove",
  steady: true,
  jamAct: "open",
  signActs: ["sign"],
  any: true,
  wet: true,
  forget: (w) => { const o = own(w); o.aside = o.palm = o.jam = false; },

  start(w) {
    w.own.glove = { done: false, first: true, turn: 0, struck: false, full: 0, aside: false, palm: false, jam: false, early: false } satisfies Own;
    return { id: "glove", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 4.4, stage: 0, v: { sign: 1, a: 1, b: 2, real: 0, side: 0, ax: 0, wrong: 0, react: 0, locked: 0, fill: 0, part: 0, wet: 0, stuck: 0 } };
  },
  // It walks in on two fingers. Then it shows its game once: a fist beside the rocket, and the open palm.
  intro(w, t) {
    const b = w.s.boss!, v = b.v;
    if (t < 4.4) return;
    if (t < 6.2) { if (b.act !== "sign") { act(b, "sign", 1.8); v.ax = 5; w.events.push({ e: "bossSign", what: "fist" }); } v.locked = b.t > b.len * FOLLOWS ? 1 : 0; return; }
    if (t < 7.8) { if (b.act !== "hit") { act(b, "hit", HIT); v.locked = 0; w.events.push({ e: "bossAttack", what: "fist" }); } return; }
    if (t < 10.4) { if (b.act !== "open") { act(b, "open", 2.6); w.events.push({ e: "bossOpen" }); } return; }
    if (b.act !== "idle") rest(b, 1);
  },
  begin(w) { rest(w.s.boss!, 1.2); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = stageOf(b);
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    if (!input.water || !(b.act === "sign" || b.act === "signs" || b.act === "hit")) v.wet = Math.max(0, v.wet - STEP * 0.8);
    s.tip = tipNow(w, b, o);
    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        next(w, b, o);
        break;
      case "signs":
        if (b.t < b.len) break;
        v.sign = v.real > 0.5 ? v.b : v.a;
        sign(w, b, o, st.sign[v.sign]);
        break;
      case "sign":
        if (b.t < b.len * (b.stage < 2 ? FOLLOWS : 0)) { if (v.sign !== 3) v.ax += (placeFor(w, o, v.sign) - v.ax) * ease(8, STEP); } else v.locked = 1;
        if (b.t < b.len) break;
        o.struck = false; v.locked = 0; act(b, "hit", HIT); w.events.push({ e: "bossAttack", what: WHAT[v.sign] });
        break;
      case "hit":
        if (!o.struck && b.t >= STRIKE[v.sign]) {
          o.struck = true; o.first = false;
          if (v.stuck) w.events.push({ e: "stuck", pos: EYE });
          else if (onPlace(b, s.rocket.pos[0])) { o.full++; o.aside = false; hurt(w, "glove", "boss"); }
          else { o.full = 0; o.aside = true; if (v.wet >= 0.5) { v.react = 6; v.wrong = 1; w.events.push({ e: "slip", pos: EYE }); } else o.early = true; }
        }
        // The palm opens right after the blow.
        if (b.t < b.len) break;
        if (o.early || v.stuck) { o.early = false; v.fill = 0; v.side = 0; act(b, "open", (v.stuck ? STUCK : OPEN) + w.tune.openMore); w.events.push({ e: "bossOpen" }); }
        else rest(b, st.idle);
        break;
      case "open":
        if (v.fill >= 1) { strike(b, o); w.events.push({ e: "bossHit", tool: "water", stage: b.stage, pos: EYE }); break; }
        if (b.t >= b.len) rest(b, st.idle);
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        if (v.part > 0) rest(b, st.idle); else { act(b, "angry", ANGRY); arena(w).drift = Math.min(arena(w).drift, 0.1); }
        break;
      case "angry":
        if (b.t >= b.len) rest(b, 0.8);
        break;
    }
  },

  at: (w) => (w.s.boss!.act === "open" ? EYE : BODY),
  aims: (w) => [w.s.boss!.act === "open" ? EYE : BODY],

  hit(w, tool) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (b.act === "open") { strike(b, o); return "hurt"; }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },
  placed(w) {
    const b = w.s.boss!, v = b.v, o = own(w), now = shows(b);
    if (o.done || b.act === "hurt" || b.act === "out") return;
    if (b.act === "open") { strike(b, o); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos: EYE }); return; }
    // Between the fingers. From wet wool it slips off.
    if (now.sign === 3 && now.real && !o.struck && v.wet < 0.5) {
      if (b.act === "signs") { v.sign = 3; v.side = w.s.rocket.pos[0] < 0 ? -1 : 1; }
      if (b.act !== "hit") { act(b, "hit", HIT); w.events.push({ e: "bossAttack", what: "scissors" }); }
      v.stuck = 1; v.locked = 0; o.jam = true; o.full = 0;
      return;
    }
    v.react = 4; v.wrong = 1; w.events.push({ e: "bossWrong", tool: "land", pos: BODY });
  },
  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (b.act === "open") { v.fill = Math.min(1, v.fill + (power * STEP * (tool === "water" ? 1 : BURNS)) / FILLS); return "none"; }
    if (tool === "water" && (b.act === "sign" || b.act === "signs" || b.act === "hit")) { v.wet = Math.min(1, v.wet + (power * STEP) / HEAVY); return "none"; }
    v.react = tool === "fire" ? 3 : 6; v.wrong = 1;
    return "wrong";
  },

  // It asks, very shyly. And then the best high five of the world.
  out(w, t) {
    const s = w.s, b = s.boss!, v = b.v, r = s.rocket;
    if (b.act !== "out") { v.wrong = v.stuck = v.wet = v.side = 0; v.ax = clamp(r.pos[0] - b.pos[0], -MEET_X, MEET_X); act(b, "out", OUT); s.things = []; }
    const k = smooth((t - SETS_OFF) / (SLAP - SETS_OFF)) * (1 - smooth((t - BACK) / 1.4));
    if (k > 0) r.pos = mix(r.pos, [b.pos[0] + v.ax + MEET[0], b.pos[1] + MEET[1], b.pos[2] + MEET[2]], k);
    if (t >= SLAP && t - STEP < SLAP) w.events.push({ e: "slap", pos: r.pos });
    if (t >= TOP && !s.star) { s.star = true; w.events.push({ e: "starOn", pos: r.pos }); }
  },
};

function rest(b: BossState, idle: number) { const v = b.v; v.locked = v.fill = v.stuck = v.side = 0; act(b, "idle", idle); }

/** Where the place lies: under the rocket, or beside it when this one goes past. */
function placeFor(w: World, o: Own, sign: number): number {
  const b = w.s.boss!, x = w.s.rocket.pos[0], past = o.first || o.full >= FULL;
  return clamp((past ? x + (x > 0 ? -1 : 1) * (FIRST + (sign === 2 ? 1 : 0)) : x) - b.pos[0], -MOST[sign], MOST[sign]);
}
/** The next sign, or two of them in stage 3. */
function next(w: World, b: BossState, o: Own) {
  const v = b.v, st = stageOf(b), kind = st.turns[o.turn++ % st.turns.length];
  if (b.stage < 2) { v.sign = kind; sign(w, b, o, st.sign[kind]); return; }
  const others = [1, 2, 3].filter((n) => n !== kind), lie = others[Math.floor(w.rnd() * others.length)];
  v.real = w.rnd() < 0.5 ? 0 : 1; v.a = v.real ? lie : kind; v.b = v.real ? kind : lie;
  act(b, "signs", SIGNS + w.tune.signMore * 0.5); w.events.push({ e: "bossSign", what: "signs" });
}
function sign(w: World, b: BossState, o: Own, len: number) {
  const v = b.v, x = w.s.rocket.pos[0], past = o.first || o.full >= FULL;
  act(b, "sign", len + w.tune.signMore);
  v.ax = v.sign === 3 ? 0 : placeFor(w, o, v.sign); v.side = v.sign === 3 ? (x < 0 ? -1 : 1) * (past ? -1 : 1) : 0; v.locked = 0; o.struck = false;
  w.events.push({ e: "bossSign", what: WHAT[v.sign] });
}

/** From the first moment of each sign: go to the free place, until it worked once in this stage. Whoever has land sees that picture at the scissors. Then the palm. */
function tipNow(w: World, b: BossState, o: Own): World["s"]["tip"] {
  const now = shows(b);
  if ((b.act === "sign" || b.act === "signs") && now.sign === 3 && now.real && !o.jam && w.s.slots.some((x) => x?.kind === "land")) return "jam";
  if (b.act === "sign") return o.aside ? null : "aside";
  return b.act === "open" && !o.palm ? "palm" : null;
}
/** Right in the palm, and there it is the most ticklish. */
function strike(b: BossState, o: Own) {
  const v = b.v;
  v.part += (v.stuck ? 2 : 1) / stageOf(b).needs; v.fill = 0; o.palm = true;
  if (v.part > 0.99) { v.part = 0; b.stage++; o.turn = 0; o.done = b.stage >= 3; o.aside = o.palm = o.jam = false; }
  v.stuck = 0;
  act(b, "hurt", HURT);
}
