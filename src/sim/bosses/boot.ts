/**
 * Boss 8: an old walking boot with a very big nose. It must smell everything, and everything goes up its nose. It teaches: use its breath against it.
 *
 * It breathes in three times, and leaves fly into its nose. The wind of its sneeze will come exactly where the nose points, and from 62 % of the sign on it stands still.
 * Whoever throws a star or a glass ball now sees it sucked in (plug): the sneeze goes the wrong way, the boot falls on its back, and its sole hangs open like a mouth, for a long time.
 * Whoever only leaves the wind, up, down or to a side, or hides behind a piece of land, sees it sneeze so hard that it falls over by itself, for a short time.
 * Anything that is thrown into the sole is a hit, and so is a sole full of water. It swallows one mouthful, and stands up. Stage 1 is one mouthful, stages 2 and 3 are two.
 * Water or flame that is held while it breathes in makes it take its handkerchief: the nose is dry, nothing happens, and the thing falls out. So holding everything never wins.
 *
 * Acts: "intro" "idle" "sniff" "sneeze" "plug" "back" "hanky" "hurt" "angry" "out". The numbers in `v`:
 * tx ty tz (metres from `boss.pos`: the place to which the nose points), locked, what (1 star, 2 glass ball, 0 nothing: in the nose), fill (0 to 1: water in the sole), part (0 to 1: how much of this stage is done), react, wrong.
 */
import type { BossState, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { add, clamp, dist, ease, norm, sub } from "../math.ts";
import { arena, beaten } from "../phases/boss.ts";
import { sizeOf } from "../phases/climb-plan.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

/** The ground under it. So far away the wind is as wide at the rocket as in the picture. */
const HOME: V3 = [0, -4.9, -12];
/** The wind, the same numbers as `CONE` in src/scene/cast/boot-pose.ts, and how steep it can go up and down (`way` in boot.ts). */
export const CONE = { near: 0.5, far: 3.6, length: 13 } as const, SLOPE_UP = 0.9, SLOPE_DOWN = 0.5;
/** The boot turns on its heel. The nostril, measured in the picture: metres to the front of its foot and over the ground, in the sneeze and in the breath. */
const HEEL = 2.96, SNEEZES: [number, number] = [7, 2.6], BREATHES: [number, number] = [5.2, 4.9];
/** The rocket is this much wider than its middle. */
const WIDE = 0.4;
/** From this part of the sign on the place stands still. The wind blows between these seconds of the sneeze. */
export const AIM = 0.62, WIND = [0.16, 0.72] as const;
const SNEEZE = 1.3, PLUG = 1.5, HANKY = 3, HURT = 2.4, ANGRY = 2.4;
/** It lies and is open from here, and this long before the end it gets up. */
const LIES = 0.4, RISES = 0.8;
/** The first sneeze goes this far beside the rocket. The place never leaves the picture. */
const FIRST = 4.8, EDGE = 8;
/** The picture "fly aside" is for a sneeze that comes to the rocket, until the rocket is out of the wind by so many metres. */
const NEARLY = 0.6;
/** After this many sneezes that hit the rocket, the next one goes past it. */
const FULL = 2;
/** Seconds of held water or flame until it takes the handkerchief, and how fast that is forgotten. Before the sign it gets only half wet. A wet nose holds nothing: a thing slips out of it from SLIPS on. */
const TICKLES = 0.55, FORGETS = 0.8, HALF = 0.5, SLIPS = 0.3;
/** Seconds of water until the sole is full. Flame makes it hop up after a longer time. */
const FILLS = 1.6, BURNS = 0.6;
/** A thing flies into the nose this fast, and is inside so near to it. */
const SUCKS = 26, IN = 1.4;
/** A piece of land in front of the rocket: how far before it, how long it stays, and how far beside it still helps. */
const HANGS = -2.5, STAYS = 9, SHELTER = 1.7;

/** Seconds. `needs`: mouthfuls. `again`: the wait after a mouthful that is not the last. `long`: the sneeze went the wrong way, `short`: it fell over by itself. */
const STAGES = [
  { needs: 1, idle: 2.4, again: 0, sniff: 2.4, long: 5, short: 3.7 },
  { needs: 2, idle: 2.2, again: 2, sniff: 2.2, long: 4.8, short: 3.4 },
  { needs: 2, idle: 2, again: 1.8, sniff: 2, long: 4.6, short: 3.2 },
];

type Own = {
  done: boolean; first: boolean; /** The wind has hit the rocket in this sneeze. Hits since the last opening. */ hit: boolean; full: number; /** A piece of land took this wind. */ kept: boolean;
  /** 0 to 1: how much a held button has tickled the nose. */ wet: number; /** The player has had an opening in this stage. */ knows: boolean;
  /** The side to which it turned the last time. */ facing: number; /** Land in front of the rocket: its id, and seconds until it drifts off. */ rock: number; left: number;
};
const own = (w: World) => w.own.boot as Own;
/** The first sneeze, and the one after two hits, goes beside the rocket. */
const goesPast = (o: Own) => o.first || o.full >= FULL;
const stageOf = (b: BossState) => STAGES[Math.min(2, b.stage)];
/** The boot turns to a place at `x` in the plane of the rocket when `v.tx` is this. */
const turnTo = (x: number) => (x * (-HOME[2] - HEEL)) / -HOME[2];
const yawOf = (b: BossState) => Math.atan2(b.v.tx, -HOME[2] - HEEL);
/** The open nose while it breathes in, and at the sneeze. */
export function nostrilOf(b: BossState): V3 { const y = yawOf(b), [far, high] = b.act === "sneeze" || b.act === "plug" ? SNEEZES : BREATHES; return add(b.pos, [far * Math.sin(y), high, far * Math.cos(y)]); }
/** The open sole while it lies on its back: on the other side than the one it turned to. */
const SOLE: V3 = [2.2, 5.15, -0.6];
const soleOf = (w: World): V3 => add(w.s.boss!.pos, [-SOLE[0] * own(w).facing, SOLE[1], SOLE[2]]);
const BODY: V3 = [0, -1.6, -10.5];
const lies = (b: BossState) => b.act === "back" && b.t > LIES && b.t < b.len - RISES;

/** The way of the wind, from the nose. */
export function windOf(b: BossState): { from: V3; way: V3 } {
  const y = yawOf(b), n = add(b.pos, [SNEEZES[0] * Math.sin(y), SNEEZES[1], SNEEZES[0] * Math.cos(y)]), to: V3 = [b.pos[0] + b.v.tx, b.pos[1] + b.v.ty, b.pos[2] + b.v.tz];
  return { from: n, way: norm([Math.sin(y), clamp((to[1] - n[1]) / Math.max(4, Math.hypot(to[0] - n[0], n[2])), -SLOPE_DOWN, SLOPE_UP), Math.cos(y)]) };
}
/** Metres from the middle of the wind to its edge at the rocket, minus the way of the rocket to the middle: over 0 it blows on the rocket. */
export function inWind(b: BossState, p: V3): number {
  const { from, way } = windOf(b), v = sub(p, from), along = v[0] * way[0] + v[1] * way[1] + v[2] * way[2];
  if (along < 0 || along > CONE.length) return -9;
  return CONE.near + ((CONE.far - CONE.near) * along) / CONE.length + WIDE - dist(v, [way[0] * along, way[1] * along, way[2] * along]);
}

export const boot: BossRules = {
  id: "boot",
  size: [2.6, 3.2],
  introTime: 9.4,
  outTime: 7.5,
  openAct: "back",
  by: "sneeze",
  forget: (w) => { own(w).knows = false; },
  signActs: ["sniff"],
  any: true,
  pulls: true,

  start(w) {
    w.own.boot = { done: false, first: true, hit: false, full: 0, kept: false, wet: 0, knows: false, facing: -1, rock: 0, left: 0 } satisfies Own;
    return { id: "boot", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.6, stage: 0, v: { tx: 0, ty: 4, tz: -HOME[2], locked: 0, what: 0, fill: 0, part: 0, react: 0, wrong: 0 } };
  },

  // It hops out of the wood, smells something, and sneezes at nothing. It falls over, and everybody sees its open sole.
  intro(w, t) {
    const b = w.s.boss!, v = b.v;
    if (t < 2.6) return;
    if (t < 5) { if (b.act !== "sniff") { act(b, "sniff", 2.4); v.tx = turnTo(6.5); v.ty = 4.4; own(w).facing = 1; w.events.push({ e: "bossSign", what: "sniff" }); } v.locked = b.t > b.len * AIM ? 1 : 0; return; }
    if (t < 5 + SNEEZE) { if (b.act !== "sneeze") { act(b, "sneeze", SNEEZE); w.events.push({ e: "bossAttack", what: "sneeze" }); } return; }
    if (t < 9.3) { if (b.act !== "back") { act(b, "back", 3); w.events.push({ e: "bossOpen" }); } return; }
    if (b.act !== "idle") rest(b, 1);
  },

  begin(w) { rest(w.s.boss!, 1.2); help(w); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), r = s.rocket, st = stageOf(b);
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    const rock = s.things.find((x) => x.id === o.rock);
    if (!rock) o.rock = 0; else if ((o.left -= STEP) <= 0 && b.act !== "sniff" && b.act !== "sneeze") { drop(w, rock); o.rock = 0; }
    const held = input.water || input.fire;
    o.wet = held && b.act === "sniff" ? Math.min(1, o.wet + STEP / TICKLES) : held && b.act === "idle" ? Math.max(o.wet - STEP * FORGETS, Math.min(HALF, o.wet + STEP / TICKLES)) : Math.max(0, o.wet - STEP * FORGETS);
    const thing = s.slots.some((x) => x?.kind === "star" || x?.kind === "ornament");
    s.tip = b.act === "back" ? "sole" : b.act === "sniff" && !o.knows ? (thing ? "nose" : (v.locked ? inWind(b, r.pos) > -NEARLY : !goesPast(o)) ? "aside" : null) : null;

    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        act(b, "sniff", st.sniff + w.tune.signMore); o.hit = o.kept = false; v.what = 0;
        w.events.push({ e: "bossSign", what: "sniff" });
        break;
      case "sniff":
        if (b.t < b.len * AIM) {
          const past = goesPast(o) ? (r.pos[0] > 0 ? -FIRST : FIRST) : 0, k = ease(7, STEP);
          v.tx += (turnTo(clamp(r.pos[0] + past, -EDGE, EDGE)) - v.tx) * k; v.ty += (r.pos[1] - b.pos[1] - v.ty) * k;
        }
        v.locked = b.t >= b.len * AIM ? 1 : 0;
        if (Math.abs(v.tx) > 1.2) o.facing = Math.sign(v.tx);
        if (o.wet >= 1) { wipe(w, b, o); break; }
        if (suck(w)) break;
        if (b.t < b.len) break;
        act(b, "sneeze", SNEEZE); w.events.push({ e: "bossAttack", what: "sneeze" });
        break;
      case "sneeze":
        // A thing that was thrown at the last moment still counts.
        if (b.t < WIND[0] && suck(w)) break;
        if (b.t >= WIND[0] && b.t < WIND[1] && !o.hit) blow(w, b, o);
        if (b.t < b.len) break;
        o.first = false;
        if (o.hit) { o.full++; o.knows = false; rest(b, st.idle); help(w); } else open(w, st.short);
        break;
      case "plug":
        if (b.t >= b.len) open(w, st.long);
        break;
      case "back":
        if (v.fill >= 1) { strike(b, o); w.events.push({ e: "bossHit", tool: "water", stage: b.stage, pos: soleOf(w) }); break; }
        if (b.t >= b.len) { rest(b, st.idle); help(w); }
        break;
      case "hanky":
        if (b.t >= b.len) { rest(b, 0.6); help(w); }
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        if (v.part > 0) { rest(b, st.again); help(w); break; }
        // It stamps so hard that something falls out of the wood: there is always something to catch.
        act(b, "angry", ANGRY); arena(w).drift = Math.min(arena(w).drift, 0.1);
        break;
      case "angry":
        if (b.t >= b.len) rest(b, st.idle);
        break;
    }
  },

  at: (w) => (w.s.boss!.act === "back" ? soleOf(w) : BODY),
  aims: (w) => [w.s.boss!.act === "back" ? soleOf(w) : w.s.boss!.act === "sniff" ? nostrilOf(w.s.boss!) : BODY],

  hit(w, tool, pos) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (lies(b)) { strike(b, o); return "hurt"; }
    // The breath takes it: see `suck`.
    if (b.act === "sniff" && (tool === "star" || tool === "ornament")) return "none";
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },

  placed(w, pos) {
    const b = w.s.boss!, o = own(w);
    if (o.done || b.act === "hurt" || b.act === "out") return;
    if (lies(b)) { const to = soleOf(w); strike(b, o); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos: to }); return; }
    const old = w.s.things.find((x) => x.id === o.rock); if (old) drop(w, old);
    o.rock = addThing(w, "land", [pos[0], pos[1], HANGS], sizeOf("land")).id; o.left = STAYS;
  },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (lies(b)) { v.fill = Math.min(1, v.fill + (power * STEP * (tool === "water" ? 1 : BURNS)) / FILLS); return "none"; }
    if (b.act !== "idle" && b.act !== "angry") return "none";
    v.react = tool === "fire" ? 3 : 6; v.wrong = 1;
    return "wrong";
  },

  // Its nose is free again. The handkerchief becomes a sail, and three mice move in.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    b.v.locked = 0; b.v.wrong = 0; act(b, "out", 7.5); w.s.things = [];
  },
};

function rest(b: BossState, idle: number) { b.v.locked = 0; b.v.what = 0; b.v.fill = 0; act(b, "idle", idle); }
/** It lies on its back. */
function open(w: World, len: number) {
  const b = w.s.boss!, o = own(w);
  b.v.locked = 0; b.v.fill = 0; o.full = 0; o.knows = true;
  act(b, "back", len + w.tune.openMore); w.events.push({ e: "bossOpen" });
}
/** Something for the nose floats in soon when the player has nothing. */
function help(w: World) { const s = w.s; if (!s.slots.some((x) => x?.kind === "star" || x?.kind === "ornament") && !s.things.some((t) => t.kind === "star")) arena(w).drift = Math.min(arena(w).drift, 0.1); }

/** The breath pulls every star and every glass ball into the nose, from any place. True when one is inside. */
function suck(w: World): boolean {
  const s = w.s, b = s.boss!, nose = nostrilOf(b);
  for (const x of s.shots) {
    if (!x.mine || (x.kind !== "star" && x.kind !== "ornament")) continue;
    if (dist(x.pos, nose) > IN) { const d = norm(sub(nose, x.pos)); x.vel = [d[0] * SUCKS, d[1] * SUCKS, d[2] * SUCKS]; continue; }
    s.shots = s.shots.filter((y) => y !== x);
    if (own(w).wet > SLIPS) { wipe(w, b, own(w)); return true; }
    b.v.what = x.kind === "star" ? 1 : 2; b.v.locked = 1;
    act(b, "plug", PLUG); w.events.push({ e: "plug", what: b.v.what, pos: nose });
    return true;
  }
  return false;
}
/** Its nose is wet: it takes the handkerchief. No sneeze, and no opening. */
function wipe(w: World, b: BossState, o: Own) { const pos = nostrilOf(b); act(b, "hanky", HANKY); b.v.locked = 0; o.wet = 0; w.events.push({ e: "wipe", pos }); }

/** The wind. A piece of land in front of the rocket stops it, and flies away. */
function blow(w: World, b: BossState, o: Own) {
  const s = w.s, r = s.rocket.pos, rock = s.things.find((x) => x.id === o.rock);
  if (o.kept || inWind(b, r) <= 0) return;
  if (rock && Math.hypot(rock.pos[0] - r[0], rock.pos[1] - r[1]) < SHELTER) { if (b.t >= WIND[1] - STEP * 1.5) { o.kept = true; w.events.push({ e: "bump", pos: rock.pos }); drop(w, rock); } return; }
  o.hit = true;
  hurt(w, "sneeze", "boss");
}
/** Clap! It swallows. The thing flies out of its nose, and that throws it back on its foot. */
function strike(b: BossState, o: Own) {
  b.v.part += 1 / stageOf(b).needs; o.wet = 0; b.v.fill = 0; b.v.locked = 0;
  if (b.v.part > 0.99) { b.v.part = 0; b.stage++; o.done = b.stage >= 3; o.knows = false; }
  act(b, "hurt", HURT);
}
