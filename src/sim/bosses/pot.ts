/**
 * Boss 9: an iron pot on two hen's legs. It cooks as other hens lay eggs: with much noise, and very proud. It teaches: when it attacks, it is open.
 *
 * It squats over its fire and presses, and three rings on the ground show where its dumplings will land. One of them is always where the rocket is, and from 62 % of the sign on they stand still. Between two rings nothing falls.
 * When its hat flies, it stands tall, and the little fire under its belly is free: during the toss, and a short moment after it. Water on that fire: it gets cold, shivers, and loses its hat.
 * Then the soup is open. Anything that is thrown into it is a hit, and so is a pot full of water. It swallows one mouthful, and its fire lights again. Stages 1 and 2 are one mouthful, stage 3 is two.
 * Water that is held while it squats makes it sit down on its fire (cover): the dumplings fly, but nobody gets at the fire this time. So holding everything never wins.
 *
 * Acts: "intro" "idle" "sign" "toss" "cold" "open" "hurt" "angry" "out". The numbers in `v`:
 * ax bx cx and az bz cz (metres from `boss.pos` to the middles of the three rings), locked, wet (0 to 1: water on its fire), cover (0 or 1: it sits on its fire in this toss), fill (0 to 1: water in the soup), part (0 to 1: how much of this stage is done),
 * react (1 wheel, 2 glass ball, 3 flame, 4 land, 5 star, 6 water while the fire is not free), wrong.
 */
import type { BossState, Input, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { clamp } from "../math.ts";
import { slower } from "../patience.ts";
import { arena, beaten } from "../phases/boss.ts";
import { sizeOf } from "../phases/climb-plan.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

/** The ground under it. The rings lie on the ground under the rocket. */
const HOME: V3 = [0, -4.9, -7];
/** The rings: their radius, the least from middle to middle, and how far to the sides the outer ones may lie. The rocket is this much wider than its middle. */
export const RING_R = 1.2, APART = 4.9;
const EDGE = 8.2, WIDE = 0.2;
/** From this part of the sign on the rings stand still. When the three dumplings land, in seconds of the toss. The same numbers as in src/scene/cast/pot-pose.ts. */
export const AIM = 0.62, LANDS = [1.06, 1.2, 1.34] as const;
/** The hat flies at LAUNCH, and from here the fire is free until AFTER in the next quiet moment. It gets cold only when all dumplings are down. */
const LAUNCH = 0.14, AFTER = 1.4, DOWN = 1.5;
const TOSS = 2, COLD = 2.2, HURT = 2.6, ANGRY = 2.4;
/** The soup is open from here, and this long before the end the fire lights again. */
const OPENS = 0.5, LIGHTS = 1.15;
/** Seconds of water that put out its fire, and how slowly it dries. */
const DOUSES = 0.65, DRIES = 14;
/** Seconds of held water or flame in the sign until it sits down on its fire, and how fast that is forgotten. */
const COVERS = 0.55, FORGETS = 0.4;
/** Seconds of water until the pot is full. Flame boils it over after a longer time. */
const FILLS = 1.6, BURNS = 0.6;
/** After this many hits in a row the next dumplings fall beside the rocket. */
const FULL = 1;
/** A piece of land in front of the rocket: how far before it, how long it stays, and how far beside it still helps. */
const HANGS = -2.5, STAYS = 9, SHELTER = 1.7;

/** The pot is worn out, and so many tosses came without a cold fire: then its fire burns down by itself. Not for whoever holds the water all the time. */
const STUCK = 3;
/** Seconds. `needs`: mouthfuls. `again`: the wait after a mouthful that is not the last. */
const STAGES = [
  { needs: 1, idle: 2, again: 0, sign: 2.2, open: 5 },
  { needs: 1, idle: 1.9, again: 0, sign: 2.05, open: 5 },
  { needs: 2, idle: 1.8, again: 1.2, sign: 1.9, open: 5 },
];

type Own = {
  done: boolean; first: boolean; /** Dumplings that are down in this toss. */ down: number; /** The rocket was hit in this toss. Hits in a row. */ hit: boolean; full: number;
  /** 0 to 1: how long a button was held while it squats. */ held: number;
  /** The player has got its hat off in this stage, and has stood beside the rings. */ knows: boolean; beside: boolean;
  /** Land in front of the rocket: its id, and seconds until it drifts off. */ rock: number; left: number;
};
const own = (w: World) => w.own.pot as Own;
const stageOf = (b: BossState) => STAGES[Math.min(2, b.stage)];
/** The three middles, as places at the side of the rocket. */
export const ringsOf = (b: BossState): [number, number, number] => [b.pos[0] + b.v.ax, b.pos[0] + b.v.bx, b.pos[0] + b.v.cx];
/** True when a dumpling of this ring falls on somebody at `x`. */
export const inRing = (ring: number, x: number) => Math.abs(ring - x) < RING_R + WIDE;

/** Its fire: under the belly when it stands, and on the ground when it squats. Its body, and the soup when it has tipped forward. */
const fireOf = (b: BossState): V3 => [0, b.act === "sign" ? -4.05 : -2.6, -7];
const BODY: V3 = [0, -1.2, -6.4];
const soupOf = (w: World): V3 => [clamp(w.s.rocket.pos[0] * 0.2, -0.7, 0.7), -0.75, -5.6];
const isOpen = (b: BossState) => b.act === "open" && b.t > OPENS && b.t < b.len - LIGHTS;
/** Water gets to the fire now. */
export const fireFree = (b: BossState) => !b.v.cover && ((b.act === "toss" && b.t > LAUNCH) || (b.act === "idle" && b.v.after > 0));

export const pot: BossRules = {
  id: "pot",
  size: [2.4, 3],
  introTime: 7.4,
  outTime: 7.5,
  openAct: "open",
  by: "dumpling",
  wets: ["sign", "toss"],
  steady: true,
  forget: (w) => { own(w).knows = own(w).beside = false; },
  signActs: ["sign"],
  any: true,
  pulls: true,

  start(w) {
    w.own.pot = { done: false, first: true, down: 0, hit: false, full: 0, held: 0, knows: false, beside: false, rock: 0, left: 0 } satisfies Own;
    return { id: "pot", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.6, stage: 0, v: { ax: -7.2, bx: -2.4, cx: 7.2, az: 7, bz: 7, cz: 7, locked: 0, wet: 0, cover: 0, fill: 0, part: 0, after: 0, react: 0, wrong: 0 } };
  },

  // It runs in like a hen that is late, presses, and throws its dumplings at nobody. Everybody sees the fire under its belly.
  intro(w, t) {
    const b = w.s.boss!, o = own(w);
    if (t < 2.6) return;
    if (t < 4.8) { if (b.act !== "sign") { act(b, "sign", 2.2); w.events.push({ e: "bossSign", what: "sign" }); } b.v.locked = b.t > b.len * AIM ? 1 : 0; return; }
    if (t < 6.8) { if (b.act !== "toss") { act(b, "toss", TOSS); o.down = 0; w.events.push({ e: "bossAttack", what: "toss" }); } land(w, b, o, false); return; }
    if (b.act !== "idle") rest(b, 1);
  },

  begin(w) { rest(w.s.boss!, 1.2); help(w); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = stageOf(b);
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    v.after = Math.max(0, v.after - STEP);
    const rock = s.things.find((x) => x.id === o.rock);
    if (!rock) o.rock = 0; else if ((o.left -= STEP) <= 0 && b.act !== "sign" && b.act !== "toss") { drop(w, rock); o.rock = 0; }
    if (v.wet < 1) v.wet = Math.max(0, v.wet - STEP / DRIES);
    s.tip = tipNow(b, o);

    switch (b.act) {
      case "idle":
        if (v.wet >= 1) { cool(w, b); break; }
        if (b.t < b.len) break;
        act(b, "sign", st.sign + w.tune.signMore); o.held = 0; v.cover = 0; v.after = 0;
        w.events.push({ e: "bossSign", what: "sign" });
        break;
      case "sign":
        o.held = holds(input) ? Math.min(1, o.held + STEP / COVERS) : Math.max(0, o.held - STEP * FORGETS);
        if (b.t < b.len * AIM) aim(w, b, o);
        v.locked = b.t >= b.len * AIM ? 1 : 0;
        if (o.held >= 1 && !v.cover) { v.cover = 1; v.wrong = 1; v.react = 6; w.events.push({ e: "cover", pos: fireOf(b) }); }
        if (b.t < b.len) break;
        act(b, "toss", TOSS); o.down = 0; o.hit = false; o.first = false;
        w.events.push({ e: "bossAttack", what: "toss" });
        break;
      case "toss":
        land(w, b, o, true);
        if (w.next) return;
        if (o.down === 3 && b.t >= DOWN && v.wet >= 1) { settle(o); cool(w, b); break; }
        if (b.t < b.len) break;
        settle(o);
        if (arena(w).tired && arena(w).missed >= STUCK && !v.cover) { cool(w, b); break; }
        // For whoever has missed it twice the fire is free for longer.
        const after = (TOSS - LAUNCH + AFTER) * slower(arena(w).signs) - (TOSS - LAUNCH);
        rest(b, Math.max(st.idle, after)); if (!v.cover) v.after = after;
        help(w);
        break;
      case "cold":
        if (b.t < b.len) break;
        v.fill = 0; o.knows = true;
        act(b, "open", st.open + w.tune.openMore); w.events.push({ e: "bossOpen" });
        break;
      case "open":
        if (v.fill >= 1) { strike(b, o); w.events.push({ e: "bossHit", tool: "water", stage: b.stage, pos: soupOf(w) }); break; }
        if (b.t >= b.len) { rest(b, st.idle); help(w); }
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        // A worn out pot does not light its fire again before the next mouthful: its hat slides off once more.
        if (v.part > 0 && arena(w).tired) { v.fill = 0; act(b, "open", st.open + w.tune.openMore); w.events.push({ e: "bossOpen" }); break; }
        if (v.part > 0) { rest(b, st.again); help(w); break; }
        // It stamps so hard that something falls out of the garden: there is always something to catch.
        act(b, "angry", ANGRY); arena(w).drift = Math.min(arena(w).drift, 0.1);
        break;
      case "angry":
        if (b.t >= b.len) rest(b, st.idle);
        break;
    }
  },

  at: (w) => (w.s.boss!.act === "open" ? soupOf(w) : BODY),
  // Water means the fire under it, also while it is not free: then everybody sees what it is afraid of.
  aims: (w, tool) => [w.s.boss!.act === "open" ? soupOf(w) : tool === "spray" && w.s.boss!.act !== "cold" ? fireOf(w.s.boss!) : BODY],

  hit(w, tool, pos) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (isOpen(b)) { strike(b, o); return "hurt"; }
    // Its hat still slides, or the thing comes too late: it bounces off the rim.
    if (b.act === "open") return pos[2] < soupOf(w)[2] ? "wrong" : "none";
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },

  placed(w, pos) {
    const b = w.s.boss!, o = own(w);
    if (o.done || b.act === "hurt" || b.act === "out") return;
    if (isOpen(b)) { const to = soupOf(w); strike(b, o); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos: to }); return; }
    const old = w.s.things.find((x) => x.id === o.rock); if (old) drop(w, old);
    o.rock = addThing(w, "land", [pos[0], pos[1], HANGS], sizeOf("land")).id; o.left = STAYS;
  },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt" || b.act === "cold" || b.act === "sign") return "none";
    if (b.act === "open") { if (isOpen(b)) v.fill = Math.min(1, v.fill + (power * STEP * (tool === "water" ? 1 : BURNS)) / FILLS); return "none"; }
    if (tool === "water" && fireFree(b)) { v.wet = Math.min(1, v.wet + (power * STEP) / DOUSES); return "none"; }
    if (b.act === "toss" && b.t <= LAUNCH) return "none";
    // More fire? Yes please! Or it holds its handles over its fire.
    if (tool === "fire") v.wet = Math.max(0, v.wet - STEP);
    if (b.act === "toss") return "none";
    v.react = tool === "fire" ? 3 : 6; v.wrong = 1;
    return "wrong";
  },

  // Children come with a spoon and bowls, and they say the one word that it has waited for.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    b.v.locked = 0; b.v.wrong = 0; act(b, "out", 7.5); w.s.things = [];
  },
};

const holds = (i: Input) => i.water || i.fire;
function rest(b: BossState, idle: number) { b.v.locked = 0; b.v.fill = 0; act(b, "idle", idle); }
/** Its fire is out. */
function cool(w: World, b: BossState) { b.v.locked = 0; b.v.after = 0; b.v.wrong = 0; act(b, "cold", COLD); w.events.push({ e: "cold", pos: fireOf(b) }); }
/** Something to throw floats in soon when the player has nothing. */
function help(w: World) { const s = w.s; if (s.slots.every((x) => !x) && !s.things.some((t) => t.kind === w.rules.needs)) arena(w).drift = Math.min(arena(w).drift, 0.1); }

/** One picture at a time: between the rings, then water on the fire, then into the soup. */
function tipNow(b: BossState, o: Own): World["s"]["tip"] {
  if (b.act === "open") return "soup";
  if (b.act === "sign") return o.beside ? null : "aside";
  return !o.knows && fireFree(b) ? "under" : null;
}

/** The rings follow the rocket: one is always under it, and the two others lie beside it, never closer than APART. The first time, and after two hits, the rocket stands between two of them. */
function aim(w: World, b: BossState, o: Own) {
  const x = clamp(w.s.rocket.pos[0], -EDGE, EDGE), past = o.first || o.full >= FULL, side = x > 0 ? -1 : 1;
  let rings: [number, number, number];
  if (past) { const near = clamp(x, -EDGE + APART / 2, EDGE - APART / 2), a = near - (side * APART) / 2; rings = [a, a + side * APART, a + side * 2 * APART]; }
  else rings = Math.abs(x) + APART <= EDGE ? [x, x - APART, x + APART] : [x, x + side * APART, x + side * 2 * APART];
  [b.v.ax, b.v.bx, b.v.cx] = rings;
}
/** Plop, plop, plop. A piece of land in front of the rocket catches one, and flies away. */
function land(w: World, b: BossState, o: Own, hurts: boolean) {
  const s = w.s;
  while (o.down < 3 && b.t >= LANDS[o.down]) {
    const ring = ringsOf(b)[o.down++], r = s.rocket.pos;
    w.events.push({ e: "land3", pos: [ring, HOME[1], 0] });
    if (!hurts || !inRing(ring, r[0])) continue;
    const rock = s.things.find((x) => x.id === o.rock);
    if (rock && Math.abs(rock.pos[0] - r[0]) < SHELTER) { w.events.push({ e: "bump", pos: rock.pos }); drop(w, rock); o.rock = 0; continue; }
    o.hit = true;
    hurt(w, "dumpling", "boss");
  }
}
function settle(o: Own) { if (o.hit) { o.full++; o.beside = false; } else { o.full = 0; o.beside = true; } }
/** Gulp. That is so hot that its fire lights again, and its hat falls over its eyes. */
function strike(b: BossState, o: Own) {
  b.v.part += 1 / stageOf(b).needs; b.v.fill = 0; b.v.wet = 0; b.v.cover = 0; b.v.locked = 0;
  if (b.v.part > 0.99) { b.v.part = 0; b.stage++; o.done = b.stage >= 3; o.knows = o.beside = false; }
  act(b, "hurt", HURT);
}
