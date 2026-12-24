/**
 * The old traffic light: it wants that somebody stops when it says stop, only once in its life.
 *
 * Yellow: both hands fly up. Red: one huge flat hand. Hands off! Nothing may move now: who still steers, sprays or throws gets the flash, and no green. Green: it sinks down, and its star lamp is low and open. Then water in front of it, or anything that is thrown, goes in.
 * The better trick: a glass ball in yellow sits in the red lamp. The flash goes off in its own head, and it is dazed for a long time: no red, and a hit counts from anywhere. Water washes the ball off.
 * In stage 3 it cheats once in each turn, and only in the harmless way: green with a red lamp. Hands and face always tell the truth.
 *
 * Acts: "intro" "idle" "yellow" "red" "green" "mirror" "dazed" "hurt" "angry" "out". The numbers in `v`:
 * caught (1 to 0 after somebody moved in red), lie (1: the lamp shows red in green), wrong, react (1 wheel, 2 glass ball, 3 flame, 4 land, 5 star, 6 water), fill (0 to 1: water in the star lamp), part (0 to 1: how much of this stage is done).
 */
import type { BossState, Input, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { ease, mix } from "../math.ts";
import { arena, beaten, GAIN } from "../phases/boss.ts";
import { hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

/** Its foot, the middle of its body, the red lamp, the star lamp in green, and the eye. */
const HOME: V3 = [0, -4.9, -7], BODY: V3 = [0, 0.3, -7];
export const LAMP: V3 = [0, 1.9, -6.2], STAR: V3 = [0, -1.7, -6.2], EYE: V3 = [0, -0.2, -6.2];
/** Seconds in red that are free: time to let go. After that the finger may still rest, tremble by this many metres, and drift slowly as far as it likes: the place where it rests follows it by FOLLOWS of the way in a second. */
export const FREE = 0.8, RESTS = 1.6;
const FOLLOWS = 1.5;
/** Whoever is this near to the middle is in front of the star lamp. */
export const BEFORE = 3.6;
const RED = 2.6, GREEN = 3, MIRROR = 1.4, DAZED = 4.5, HURT = 2.6, ANGRY = 2.4;
/** Seconds: it shakes its head after it has caught somebody. */
const AGAIN = 1.1;
/** Seconds of water for one mouthful. Flame is this much slower. */
const FILLS = 1, BURNS = 0.7;
/** Water in this last time washes the glass ball off. */
const WET = 0.5;
/** `needs`: mouthfuls for the stage. `lie`: the lamp of green shows red. */
const STAGES = [
  { idle: 1.6, yellow: 2, needs: 1, lie: false },
  { idle: 1.3, yellow: 1.7, needs: 2, lie: false },
  { idle: 1.1, yellow: 1.5, needs: 2, lie: true },
];

type Own = {
  done: boolean; /** Somebody stood still in red in this stage, hit the star lamp, or knows the ball. */ still: boolean; knows: boolean; ball: boolean;
  /** Somebody moved in this red. */ moved: boolean; /** Where the finger rests. */ rest: V3 | null; /** The same for a finger without a place in the world: how far it went, in parts of the height. */ went: [number, number]; /** Seconds since the last water or flame. */ dry: number;
};
const own = (w: World) => w.own.light as Own;
const stageOf = (b: BossState) => STAGES[Math.min(2, b.stage)];
export const isOpen = (b: BossState) => b.act === "green" || b.act === "dazed";

export const light: BossRules = {
  id: "light",
  size: [2, 3.6],
  introTime: 10.6,
  outTime: 8.4,
  openAct: "green",
  by: "flash",
  jamAct: "dazed",
  signActs: ["yellow"],
  any: true,
  forget: (w) => { const o = own(w); o.still = o.knows = o.ball = false; },

  start(w) {
    w.own.light = { done: false, still: false, knows: false, ball: false, moved: false, rest: null, went: [0, 0], dry: 9 } satisfies Own;
    return { id: "light", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.6, stage: 0, v: { caught: 0, lie: 0, wrong: 0, react: 0, fill: 0, part: 0 } };
  },
  // It hops in and salutes. Then it shows its game once: yellow, red, green.
  intro(w, t) {
    const b = w.s.boss!;
    if (t < 2.6) return;
    if (t < 4.4) { if (b.act !== "yellow") { act(b, "yellow", 1.8); w.events.push({ e: "bossSign", what: "yellow" }); } return; }
    if (t < 7) { if (b.act !== "red") { act(b, "red", RED); w.events.push({ e: "bossAttack", what: "red" }); } return; }
    if (t < 10) { if (b.act !== "green") { act(b, "green", GREEN); w.events.push({ e: "bossOpen" }); } return; }
    if (b.act !== "idle") rest(b, 1);
  },
  begin(w) { rest(w.s.boss!, 1.2); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = stageOf(b);
    v.wrong = Math.max(0, v.wrong - STEP / 1.8); v.caught = Math.max(0, v.caught - STEP);
    o.dry = input.water || input.fire ? 0 : o.dry + STEP;
    s.tip = tipNow(w, b, o);
    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        o.moved = false; act(b, "yellow", st.yellow + w.tune.signMore); w.events.push({ e: "bossSign", what: "yellow" });
        break;
      case "yellow":
        if (b.t < b.len) break;
        o.rest = null; act(b, "red", RED); w.events.push({ e: "bossAttack", what: "red" });
        break;
      case "red":
        watch(w, b, o, input);
        // Whoever moved sees it shake its head, and it begins again.
        if (o.moved && v.caught <= 0) { rest(b, AGAIN); break; }
        if (b.t < b.len) break;
        o.still = true; v.fill = 0; v.lie = st.lie ? 1 : 0;
        act(b, "green", GREEN + w.tune.openMore); w.events.push({ e: "bossOpen" });
        break;
      case "mirror":
        if (b.t < b.len) break;
        v.fill = 0; act(b, "dazed", DAZED + w.tune.openMore); w.events.push({ e: "bossOpen" });
        break;
      case "green": case "dazed":
        if (v.fill >= 1) { strike(b, o); w.events.push({ e: "bossHit", tool: "water", stage: b.stage, pos: targetOf(b) }); break; }
        if (b.t >= b.len) rest(b, st.idle);
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        if (v.part > 0) rest(b, st.idle); else { act(b, "angry", ANGRY); arena(w).drift = Math.min(arena(w).drift, 0.1); }
        break;
      case "angry":
        if (b.t >= b.len) rest(b, st.idle);
        break;
    }
  },

  at: (w) => (isOpen(w.s.boss!) ? targetOf(w.s.boss!) : BODY),
  aims(w, tool) {
    const b = w.s.boss!, x = Math.abs(w.s.rocket.pos[0]);
    if (b.act === "dazed") return [EYE];
    if (b.act === "green") return x < BEFORE ? [STAR] : [];
    return b.act === "yellow" && tool === "shot" && w.s.slots.some((q) => q?.kind === "ornament") ? [LAMP] : [BODY];
  },

  hit(w, tool, pos) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt" || b.act === "mirror") return "none";
    if (isOpen(b)) { strike(b, o); return "hurt"; }
    if (b.act === "yellow" && tool === "ornament" && o.dry > WET) {
      o.ball = true; v.caught = 0; act(b, "mirror", MIRROR); w.events.push({ e: "mirror", pos: LAMP });
      const shot = w.s.shots.find((x) => x.pos === pos); if (shot) shot.pos = [pos[0], pos[1], -99];
      return "none";
    }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },
  placed(w, pos) {
    const b = w.s.boss!, o = own(w);
    if (o.done || b.act === "hurt" || b.act === "out") return;
    if (b.act === "dazed" || (b.act === "green" && Math.abs(pos[0]) < BEFORE)) { const to = targetOf(b); strike(b, o); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos: to }); return; }
    if (b.act === "idle") { b.v.react = 4; b.v.wrong = 1; }
  },
  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt" || b.act === "mirror" || b.act === "red" || b.act === "yellow") return "none";
    if (isOpen(b)) { if (b.act === "dazed" || Math.abs(w.s.rocket.pos[0]) < BEFORE) v.fill = Math.min(1, v.fill + (power * STEP * (tool === "water" ? 1 : BURNS)) / FILLS); return "none"; }
    v.react = tool === "fire" ? 3 : 6; v.wrong = 1;
    return "wrong";
  },

  // Children want to cross. It lifts its hand, and the car stops. It really stops!
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    b.v.lie = b.v.wrong = b.v.caught = 0; act(b, "out", 8.4); w.s.things = [];
  },
};

const targetOf = (b: BossState) => (b.act === "dazed" ? EYE : STAR);
function rest(b: BossState, idle: number) { b.v.lie = 0; b.v.fill = 0; act(b, "idle", idle); }

/** Red: a button that is held, a throw, or a finger that clearly goes somewhere. A finger that rests, trembles or drifts slowly is still, also when the rocket still glides to it. No small hand is as still as a stone. */
function watch(w: World, b: BossState, o: Own, input: Input) {
  const at = input.at ?? null, r = w.s.rocket.pos, far = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1]) > RESTS;
  if (b.t < FREE || o.moved) { o.rest = at ?? w.s.goal?.pos ?? null; o.went = [0, 0]; return; }
  const from = o.rest ?? r, k = ease(FOLLOWS, STEP);
  o.went = [o.went[0] * (1 - k) + input.dx, o.went[1] * (1 - k) + input.dy];
  const goes = !!input.hold?.[0] || !!input.hold?.[1] || Math.hypot(...o.went) * GAIN > RESTS || (at ? far(at, from) : !!input.tap && far(input.tap, r));
  if (at) o.rest = mix(from, at, k);
  if (!goes && !input.water && !input.fire && !input.slots.some((x) => x)) return;
  o.moved = true; o.still = false; b.v.caught = 1;
  w.events.push({ e: "caught", pos: r });
  hurt(w, "flash", "boss");
}

/** Hands off in yellow and in red, until it worked once in this stage. Whoever has a glass ball sees that picture in yellow, until it worked once. Then the star lamp. */
function tipNow(w: World, b: BossState, o: Own): World["s"]["tip"] {
  if (b.act === "yellow" && !o.ball && o.still && w.s.slots.some((x) => x?.kind === "ornament")) return "ball";
  if (b.act === "yellow" || b.act === "red") return o.still && !(b.act === "red" && b.v.caught > 0) ? null : "off";
  return isOpen(b) && !o.knows ? "go" : null;
}
/** Gulp. Now it has the hiccups. */
function strike(b: BossState, o: Own) {
  b.v.part += 1 / stageOf(b).needs; b.v.fill = 0; o.knows = true; b.v.lie = 0;
  if (b.v.part > 0.99) { b.v.part = 0; b.stage++; o.done = b.stage >= 3; o.still = o.knows = false; }
  act(b, "hurt", HURT);
}
