/**
 * Boss 1: an egg with horns that charges to poke. It teaches: lure.
 *
 * It charges at the place where the rocket is when its head is down. If a big piece of land floats there, the horns
 * stick in it, and the wheel cracks the shell. From the second stage on the rock is pushed, and moves the rocket aside. That costs nothing.
 *
 * Who only runs away in circles makes it angry after three misses in a row: then it aims where the rocket is going.
 *
 * Acts: "idle" "sign" "fake" "attack" "open" (horns stuck) "miss" (skids past) "back" "hurt" "out".
 * v: hard   0 to 1, cooked by fire: brown, wheels bounce off. Falls to 0 in 5 s, or at once with water.
 *    blink  0 to 1, wet eyes.      wrong  0 to 1, falls after a shot that did nothing.
 *    fake   1 during a sign that is only a trick (it grins, and its horns do not glow).
 *    angry  0 or 1: red eyes and steam. It aims ahead of a rocket that keeps moving.
 *    locked 1 when the place is chosen.   tx, ty   that place.      stuck  id of the rock in its horns.
 */
import type { BossState, V3 } from "../../contract.ts";
import { ARENA_X, ARENA_Y, STEP } from "../../contract.ts";
import { clamp, ease, lerp, norm, smooth, toward } from "../math.ts";
import { LAND_BIG, BIG_LAND_R } from "../phases/climb-plan.ts";
import { arena, beaten, shove } from "../phases/boss.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME_Z = -14, ROCK_Z = -2.5;
/** The rocks float low: from the camera they stand under the face of the egg, and still cover a rocket behind them. */
const ROCK_Y = -3.2, OVER = 2.9;
const LOCK = 0.5; // it still follows the rocket for this part of the sign
const CHARGE = 0.55;
const ANGRY_MISSES = 3, ANGRY_AFTER = 110, ANGRY_LOCK = 0.6; // seconds before the charge at which an angry egg chooses the place
/** Per stage: the pause before a sign, the sign, how long the horns stick, and how many rocks float here. */
const STAGES = [
  { idle: 1.7, sign: 1.9, open: 4, rocks: 2 },
  { idle: 1.2, sign: 1.5, open: 3, rocks: 2 },
  { idle: 1, sign: 1.1, open: 2.4, rocks: 1 },
];
const COOKED = 5;
/** The horns reach this far in front of its middle. So it stops here, and never comes into the eye of the camera. */
const STOP_Z = -3;
/** Halfway it sees whether somebody is still there. If not, it skids off to the side. */
const LOOK_Z = -9;
/** A skid ends in the open space over the rocks, so that nothing hides the face. */
const SKID_Y = 2.4, SKID_X = 7;
/** More time before the first sign. */
const LOOK_AROUND = 1.5;
/** After this many charges in stage 1 without a rock, the nearest rock glows. */
const TEACH_AFTER = 1;
/** The rock shakes for this long before the push. */
const WARN = 1.6;
const PUSH = 0.75, PUSH_LESS = 0.6; // the pushed rock reaches this far around itself, and less after each of two losses

type Rock = { id: number; home: V3; age: number; firm: boolean };
type Own = { rocks: Rock[]; next: number; from: V3; faked: boolean; misses: number; age: number; done: boolean; /** The side to which it skids after a miss. */ skid: number; /** Charges in stage 1, and whether one of them ran into a rock. */ charges: number; learned: boolean; /** The rock that glows, and how much. */ shows: number; glow: number };
const own = (w: World) => w.own.egg as Own;

const rockThing = (w: World, r: Rock) => w.s.things.find((t) => t.id === r.id)!;
function addRock(w: World, x: number, y: number, firm = false, from: V3 = [x * 1.9, y + 6, ROCK_Z - 3]): Rock {
  const t = addThing(w, "land", firm ? [x, y, ROCK_Z] : from, firm ? 1.6 : BIG_LAND_R, LAND_BIG);
  const r = { id: t.id, home: [x, y, ROCK_Z] as V3, age: 0, firm };
  own(w).rocks.push(r);
  return r;
}
function removeRock(w: World, r: Rock) {
  const t = rockThing(w, r);
  w.events.push({ e: "bump", pos: t.pos });
  drop(w, t);
  own(w).rocks = own(w).rocks.filter((o) => o !== r);
}

export const egg: BossRules = {
  id: "egg",
  size: [1.9, 2.5],
  introTime: 4.6,
  outTime: 5,
  serve: 1,
  openAct: "open",
  by: "horns",
  forget: (w) => { own(w).learned = false; },
  signActs: ["sign"],

  start(w) {
    w.own.egg = { rocks: [], next: 0, from: [0, 1, HOME_Z], faked: false, misses: 0, age: 0, done: false, skid: 1, charges: 0, learned: false, shows: 0, glow: 0 } satisfies Own;
    addRock(w, -5, ROCK_Y); addRock(w, 5, ROCK_Y + 0.1);
    return { id: "egg", pos: [0, 9, HOME_Z - 8], nose: [0, 0, 1], act: "idle", t: 0, len: 1.15, stage: 0, v: { hard: 0, blink: 0, wrong: 0, fake: 0, angry: 0, locked: 0, tx: 0, ty: 0, stuck: 0 } };
  },

  // It comes up, lowers its head, runs into a rock beside the rocket, and pulls itself out.
  intro(w, t) {
    const b = w.s.boss!, o = own(w), rock = o.rocks[1];
    rocks(w);
    if (t < 1.1) b.pos = [lerp(0, 5, smooth(t)), lerp(9, 1, smooth(t / 1.1)), lerp(HOME_Z - 8, HOME_Z, smooth(t / 1.1))];
    else if (t < 2) { if (b.act !== "sign") { act(b, "sign", 0.9); b.v.tx = rock.home[0]; b.v.ty = rock.home[1]; b.v.locked = 1; w.events.push({ e: "bossSign", what: "charge" }); } }
    else if (t < 2.4) {
      if (b.act !== "attack") { act(b, "attack", 0.4); o.from = b.pos; w.events.push({ e: "bossAttack", what: "charge" }); }
      ram(b, o.from, stuckAt(rock.home), (t - 2) / 0.4);
    } else if (t < 4) {
      if (b.act !== "open") { act(b, "open", 1.6); b.v.stuck = rock.id; w.events.push({ e: "bossOpen" }); }
      b.pos = stuckAt(rock.home);
    } else {
      if (b.act !== "back") { act(b, "back", 0.6); b.v.stuck = 0; o.from = b.pos; }
      home(b, o.from, (t - 4) / 0.6);
    }
  },

  // The first pause is longer: time to look at the rocks.
  begin(w) { const b = w.s.boss!; b.v.stuck = 0; b.pos = [0, 1, HOME_Z]; act(b, "idle", 1.2 + LOOK_AROUND); },

  step(w) {
    const s = w.s, b = s.boss!, o = own(w), st = STAGES[Math.min(2, b.stage)], r = s.rocket;
    b.v.hard = Math.max(0, b.v.hard - STEP / COOKED);
    b.v.blink = Math.max(0, b.v.blink - STEP * 1.5);
    b.v.wrong = Math.max(0, b.v.wrong - STEP * 1.6);
    o.age += STEP;
    b.v.angry = o.misses >= ANGRY_MISSES || o.age > ANGRY_AFTER ? 1 : 0;
    supply(w, st.rocks);
    rocks(w);
    warn(w, b, o);
    teach(w, b, o);

    switch (b.act) {
      case "idle":
        b.v.locked = 0;
        sway(b, r.pos, 2.2);
        if (b.t >= b.len) {
          b.v.fake = b.stage === 2 && !o.faked ? 1 : 0;
          act(b, "sign", st.sign + w.tune.signMore);
          w.events.push({ e: "bossSign", what: b.v.fake ? "fake" : "charge" });
        }
        break;
      case "sign":
        if (b.t < (b.v.angry ? b.len - ANGRY_LOCK : LOCK)) {
          const a = arena(w).across, lead = b.v.angry ? ANGRY_LOCK + CHARGE : 0;
          sway(b, r.pos, 5);
          b.v.tx = clamp(r.pos[0] + a.vx * lead, -ARENA_X, ARENA_X); b.v.ty = clamp(r.pos[1] + a.vy * lead, -ARENA_Y, ARENA_Y);
        } else b.v.locked = 1;
        if (b.t >= b.len) {
          o.from = b.pos;
          if (b.v.fake) { act(b, "fake", 0.9); o.faked = true; }
          else { act(b, "attack", CHARGE); o.faked = false; o.charges++; w.events.push({ e: "bossAttack", what: "charge" }); }
        }
        break;
      case "fake": {
        // A short jump forward, and a grin. The real one comes right after it.
        const k = Math.sin(Math.PI * Math.min(1, b.t / b.len));
        b.pos = [o.from[0], o.from[1], o.from[2] + 4.5 * k];
        if (b.t >= b.len) { b.v.fake = 0; b.v.locked = 0; act(b, "sign", st.sign + w.tune.signMore); w.events.push({ e: "bossSign", what: "charge" }); }
        break;
      }
      case "attack": charge(w, b, o, st.open); break;
      case "open":
        if (b.t >= b.len) release(w, b, o);
        break;
      case "hurt":
        b.pos = [b.pos[0], b.pos[1] + STEP * 2.5 * (1 - b.t / b.len), toward(b.pos[2], HOME_Z, STEP * 14)];
        if (b.t >= b.len) {
          if (o.done) { beaten(w); return; }
          o.from = b.pos; act(b, "back", 0.7);
        }
        break;
      case "miss":
        b.pos = [clamp(b.pos[0] + o.skid * STEP * 15 * (1 - b.t / b.len), -SKID_X, SKID_X), b.pos[1] + (SKID_Y - b.pos[1]) * ease(6, STEP), b.pos[2] - STEP * 4];
        if (b.t >= b.len) { o.from = b.pos; act(b, "back", 1.3); }
        break;
      case "back":
        home(b, o.from, b.t / b.len);
        if (b.t >= b.len) act(b, "idle", st.idle);
        break;
    }
  },

  hit(w, tool, _pos) {
    const b = w.s.boss!, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (tool === "wheel" && b.act === "open" && b.v.hard === 0) {
      b.stage++;
      o.done = b.stage >= 3;
      const rock = o.rocks.find((x) => x.id === b.v.stuck);
      if (rock) removeRock(w, rock);
      b.v.stuck = 0;
      act(b, "hurt", 1.2);
      return "hurt";
    }
    b.v.wrong = 1;
    return "wrong";
  },

  spray(w, tool, power) {
    const b = w.s.boss!;
    if (tool === "fire") {
      b.v.hard = Math.min(1, b.v.hard + power * STEP * 3);
      return "wrong";
    }
    b.v.blink = 1;
    if (b.v.hard > 0) { b.v.hard = 0; return "wash"; }
    return "wrong";
  },

  // A piece of land that the player shot: a rock at a place of their own choice, and it holds firm.
  placed(w, pos) {
    const o = own(w), old = o.rocks.find((r) => r.firm && r.id !== w.s.boss!.v.stuck);
    if (old) removeRock(w, old);
    addRock(w, pos[0], pos[1], true);
  },

  // The last crack runs around the shell, the top jumps off, and a tiny chick with tiny horns looks out.
  out(w, t) {
    const b = w.s.boss!;
    if (b.act !== "out") { act(b, "out", 5); w.s.things = []; own(w).rocks = []; }
    b.pos = [toward(b.pos[0], 0, STEP * 6), toward(b.pos[1], 0.5, STEP * 5), toward(b.pos[2], -9, STEP * 8)];
    b.v.hatch = clamp((t - 0.8) / 1.2, 0, 1);
  },
};

function sway(b: BossState, to: V3, speed: number) {
  b.pos = [toward(b.pos[0], clamp(to[0] * 0.75, -6, 6), speed * STEP), b.pos[1] + (1.5 + to[1] * 0.12 - b.pos[1]) * ease(2, STEP), b.pos[2]];
  b.nose = norm([to[0] - b.pos[0], to[1] - b.pos[1], -b.pos[2]]);
}
/** The horns go down into the rock, and the round back of the shell is up where the rocket can hit it. */
const stuckAt = (rock: V3): V3 => [rock[0], rock[1] + 2, rock[2] - 1.6];
function ram(b: BossState, from: V3, to: V3, k: number) {
  const p = clamp(k, 0, 1);
  b.pos = [lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p)];
  b.nose = norm([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
}
function home(b: BossState, from: V3, k: number) {
  const p = smooth(k);
  b.pos = [lerp(from[0], clamp(from[0], -4, 4), p), lerp(from[1], 1, p) + Math.sin(p * Math.PI) * 4, lerp(from[2], HOME_Z, p)];
  b.nose = [0, 0, 1];
}

/** The rock that a charge at this place runs into. A place over a rock counts too: the horns dip into it. */
const catches = (t: { pos: V3; r: number }, x: number, y: number) => Math.abs(x - t.pos[0]) <= t.r + 0.9 && y - t.pos[1] <= t.r + OVER && t.pos[1] - y <= t.r + 1.5;

function charge(w: World, b: BossState, o: Own, open: number) {
  const block = o.rocks.map((x) => rockThing(w, x)).find((t) => catches(t, b.v.tx, b.v.ty));
  const to: V3 = [b.v.tx, block ? Math.min(b.v.ty, block.pos[1] + block.r + 1.4) : b.v.ty, STOP_Z], r = w.s.rocket, before = b.pos[2], push = PUSH - PUSH_LESS * Math.min(2, w.s.setup.losses);
  ram(b, o.from, to, b.t / b.len);
  const there = Math.abs(to[0] - r.pos[0]) < 2.3 && Math.abs(b.v.ty - r.pos[1]) < 2.8;
  if (b.pos[2] > LOOK_Z && !there && !block) {
    // Nobody and nothing is there: away from the rocket, or to the side with more room.
    o.skid = Math.sign(to[0] - r.pos[0]) || (to[0] > 0 ? -1 : 1);
    act(b, "miss", 0.9); o.misses++;
    return;
  }
  // Does a rock float in its way?
  for (const rock of o.rocks) {
    const t = rockThing(w, rock);
    if (before > t.pos[2] || b.pos[2] < t.pos[2] - 1.5) continue;
    if (Math.abs(b.pos[0] - t.pos[0]) > t.r + 0.9 || Math.abs(b.pos[1] - t.pos[1]) > t.r + 1.5) continue;
    b.v.stuck = rock.id; o.misses = 0; o.learned = true;
    act(b, "open", open + w.tune.openMore);
    b.pos = stuckAt(t.pos);
    w.events.push({ e: "bossOpen" });
    // The push: whoever hides behind the rock is moved aside, and that is all. The game says "Hide behind a rock", so it never costs a heart. A rock of the player's own holds.
    if (!rock.firm && b.stage > 0 && Math.abs(r.pos[0] - t.pos[0]) < t.r + push && Math.abs(r.pos[1] - t.pos[1]) < t.r + push) { w.events.push({ e: "bump", pos: t.pos }); shove(w, r.pos[0] - t.pos[0]); }
    return;
  }
  if (b.pos[2] > STOP_Z - 0.6 && Math.abs(b.pos[0] - r.pos[0]) < 2.3 && Math.abs(b.pos[1] - r.pos[1]) < 2.8) hurt(w, "horns", "boss");
  if (b.t >= b.len) { o.skid = Math.sign(to[0] - r.pos[0]) || 1; act(b, "miss", 0.9); o.misses++; }
}

/** Before the push of a charge, the rock that will catch it shakes. */
function warn(w: World, b: BossState, o: Own) {
  const left = b.act === "sign" && b.v.locked && !b.v.fake ? b.len - b.t + CHARGE * 0.75 : b.act === "attack" ? CHARGE * 0.75 - b.t : 9;
  for (const rock of o.rocks) {
    const t = rockThing(w, rock), hit = b.stage > 0 && !rock.firm && catches(t, b.v.tx, b.v.ty);
    t.warn = hit && left < WARN ? clamp(1 - left / WARN, 0.02, 1) : 0;
  }
}

/** Who has not stood behind a rock yet: the one next to the rocket glows until a charge runs into it. */
function teach(w: World, b: BossState, o: Own) {
  const on = !o.learned && o.charges >= TEACH_AFTER && b.act !== "attack" && b.act !== "miss", x = w.s.rocket.pos[0];
  if (on && (o.glow === 0 || !o.rocks.some((r) => r.id === o.shows)))
    o.shows = o.rocks.reduce<Rock | null>((best, r) => (!best || Math.abs(r.home[0] - x) < Math.abs(best.home[0] - x) ? r : best), null)?.id ?? 0;
  o.glow = toward(o.glow, on ? 1 : 0, STEP * 3);
  for (const r of o.rocks) rockThing(w, r).glow = r.id === o.shows ? o.glow : 0;
  w.s.tip = on ? "hide" : null;
}

function release(w: World, b: BossState, o: Own) {
  const rock = o.rocks.find((x) => x.id === b.v.stuck);
  if (rock) removeRock(w, rock);
  b.v.stuck = 0; o.from = b.pos;
  act(b, "back", 1.2);
}

/** Rocks drift a little. In the last stage the only one floats on the far side, so the egg must be led there. */
function rocks(w: World) {
  const o = own(w), stage = w.s.boss!.stage;
  for (const r of o.rocks) {
    const t = rockThing(w, r); r.age += STEP;
    if (r.id === w.s.boss!.v.stuck) continue;
    const wide = r.firm ? 0 : stage === 0 ? 0.5 : 1.1, k = ease(1.8, STEP);
    const x = r.home[0] + Math.sin(r.age * 0.6) * wide, y = r.home[1] + Math.cos(r.age * 0.8) * 0.3;
    t.pos = [t.pos[0] + (x - t.pos[0]) * k, t.pos[1] + (y - t.pos[1]) * k, t.pos[2] + (ROCK_Z - t.pos[2]) * k];
  }
}
function supply(w: World, most: number) {
  const o = own(w), floating = o.rocks.filter((r) => !r.firm);
  if (floating.length >= most) { o.next = 1.6; return; }
  o.next -= STEP;
  if (o.next > 0) return;
  o.next = 1.6;
  // On the side that has none. With only one rock: on the side where the rocket is not.
  const side = floating.length ? -Math.sign(floating[0].home[0]) : w.s.rocket.pos[0] > 0 ? -1 : 1;
  addRock(w, side * w.rnd.range(4.2, ARENA_X - 3), ROCK_Y + w.rnd.range(-0.1, 0.1));
}
