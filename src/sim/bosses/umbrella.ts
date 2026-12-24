/**
 * Boss 7: a haughty old umbrella with a tongue that is much too long. It teaches: hold something out to it, and then spray where it is tickly.
 *
 * It opens and spins, and everything flies back (shield). Then it folds up thin, licks its lips, and a wet mark follows the rocket and stands still. The tongue shoots there.
 * Whoever throws land or a glass ball hangs it between: the tongue goes there and sticks to it, for a long time. Whoever only flies aside sees it stick to the
 * water, for a short time. A thing that is thrown then still makes it a long one. While it is stuck it cannot shut, and its soft inside is open: water tickles it. What was tickled once stays tickled.
 *
 * Stage 1: one lick, and the very first goes past. Stages 2 and 3: two licks. The water holds the tongue only after the last one, a thing after each.
 * Water or flame that is held from the moment when the mark stands still until the tongue lands makes the tongue slippery: it does not stick. So holding everything never wins.
 *
 * Acts: "intro" "idle" "shield" "sign" "lick" "stuck" "tickled" (water on its inside.) "hurt" "angry" "out". The numbers in `v`:
 * tx ty tz (metres from `boss.pos`: the mark, and then the place of the tongue), locked, what (1 land, 2 glass ball, 0 water), react, wrong, tickle (0 to 1: how much of this stage is done).
 */
import type { BossState, Thing, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { clamp, ease } from "../math.ts";
import { beaten } from "../phases/boss.ts";
import { sizeOf } from "../phases/climb-plan.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

/** Its hook stands here on the water. */
const HOME: V3 = [0, -4.7, -7];
/** The middle of its body, and its inside while it is stuck. */
const BODY: V3 = [0, 0.6, -7], BELLY: V3 = [0, 1.6, -10];
/** From this part of the sign on the mark stands still, and the tongue lands at this part of the lick. It sticks a moment later. */
export const AIM = 0.62, SLAP = 0.3;
const STICKS = 0.36, LICK = 1.3;
/** Whoever is this near to the mark is hit. */
export const HIT_X = 2.4, HIT_Y = 2.2;
/** The first lick of a fight goes this far beside the rocket. The mark never leaves the picture. */
const FIRST = 4.2, WIDE = 8;
/** After this many licks that landed on the rocket, the last one of the next turn goes past it. */
const FULL = 2;
const HOP = 0.9, SHIELD = 2.2, HURT = 2.4, ANGRY = 2.4;
/** What one thrown thing in its folds is worth, of a whole stage. Flame tickles this much slower than water. Without water it stops laughing after CALM. */
const BURNS = 0.7, THING = 0.4, CALM = 0.35;
/** After this many openings of a stage it is ticklish: each further one begins with so much of the stage, up to MOST. The last bit is always water. */
const TRIES = 2, EASIER = 0.3, MOST = 0.8;
/** Seconds of water at the tongue until it is all wet, and how fast it dries. Half wet is slippery. Quick taps wet it too. */
const SLIPS = 0.55, DRIES = 0.25;
/** A thing that hangs in front of the rocket waits this long for the tongue. */
const WAITS = 9;
/** How far before the rocket it hangs, and the height of the water, from the hook. */
const HANGS = -2.5, WATER = 0.2;

/** Seconds. `open`: a thing holds the tongue, `short`: the water holds it. `tickle`: so much water on its inside. What is done stays done, so stage 3 is work for two openings, or for one and a thrown thing. */
const STAGES = [
  { idle: 1.8, sign: 2.7, licks: 1, open: 5.2, short: 2.7, tickle: 2.1 },
  { idle: 1.4, sign: 2.4, licks: 2, open: 5, short: 2.7, tickle: 2.9 },
  { idle: 1.1, sign: 2.1, licks: 2, open: 4.6, short: 2.7, tickle: 4.9 },
];

type Own = {
  done: boolean; first: boolean; /** Licks that are left in this turn. */ licks: number; down: boolean; /** The tongue has landed and will stick. */ sticks: boolean; /** Licks on the rocket since the last opening. */ full: number;
  /** What hangs in front of the rocket: the id of the thing, and seconds until it drifts off. */ bait: number; left: number;
  /** 0 to 1: how slippery the tongue is. */ wet: number;
  /** Seconds that are left of the opening, and since the last water on its inside. */ open: number; dry: number;
  /** The player has had an opening in this stage. */ knows: boolean; /** Openings in this stage. */ tries: number;
};
const own = (w: World) => w.own.umbrella as Own;
const isOpen = (b: BossState) => b.act === "stuck" || b.act === "tickled";
const baitOf = (w: World): Thing | undefined => w.s.things.find((t) => t.id === own(w).bait);
const spot = (b: BossState): V3 => [b.pos[0] + b.v.tx, b.pos[1] + b.v.ty, b.pos[2] + b.v.tz];

export const umbrella: BossRules = {
  id: "umbrella",
  size: [2, 3.8],
  introTime: 9.8,
  outTime: 7.8,
  openAct: "stuck",
  by: "lick",
  wets: ["tickled", "shield"],
  jamAct: "tickled",
  forget: (w) => { own(w).knows = false; },
  signActs: ["sign"],
  water: true,

  start(w) {
    w.own.umbrella = { done: false, first: true, licks: 0, down: false, sticks: false, full: 0, bait: 0, left: 0, wet: 0, open: 0, dry: 0, knows: false, tries: 0 } satisfies Own;
    return { id: "umbrella", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 3.2, stage: 0, v: { tx: 0, ty: 3.7, tz: 7, locked: 0, what: 0, react: 0, wrong: 0, tickle: 0 } };
  },

  // It lands, licks its lips, and licks at nothing. The tongue sticks to the water, and everybody sees its soft inside.
  intro(w, t) {
    const b = w.s.boss!, v = b.v;
    if (t < 3.2) return;
    if (t < 5.6) { if (b.act !== "sign") { act(b, "sign", 2.4); v.tx = 4.6; v.ty = 3.7; w.events.push({ e: "bossSign", what: "lick" }); } v.locked = b.t > b.len * AIM ? 1 : 0; return; }
    if (t < 5.6 + LICK * STICKS) { if (b.act !== "lick") { act(b, "lick", LICK); w.events.push({ e: "bossAttack", what: "lick" }); } return; }
    if (t < 9.7) { if (b.act !== "stuck") { act(b, "stuck", 3.6); w.events.push({ e: "stick", what: 0, pos: spot(b) }, { e: "bossOpen" }); } sink(b); return; }
    if (b.act !== "idle") rest(b, 1);
  },

  begin(w) { rest(w.s.boss!, 1.2); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), r = s.rocket, st = STAGES[Math.min(2, b.stage)];
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    hang(w);
    o.wet = (input.water || input.fire) && (v.locked || b.act === "lick") && !isOpen(b) ? Math.min(1, o.wet + STEP / SLIPS) : Math.max(0, o.wet - STEP * DRIES);
    const thing = s.slots.some((x) => x?.kind === "land" || x?.kind === "ornament");
    s.tip = isOpen(b) ? "belly" : (b.act === "sign" || (b.act === "lick" && !o.down)) && !o.knows && !o.bait ? (thing ? "stick" : "aside") : null;

    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        if (o.licks === 0) { o.licks = st.licks; act(b, "shield", SHIELD); } else sign(w, b, st.sign - 0.4);
        break;
      case "shield":
        if (b.t >= b.len) sign(w, b, st.sign);
        break;
      case "sign": {
        const bait = baitOf(w);
        if (bait) aimAt(b, bait.pos, 9);
        else if (b.t < b.len * AIM) {
          const past = o.first || (o.full >= FULL && o.licks === 1);
          aimAt(b, [clamp(r.pos[0] + (past ? (r.pos[0] > 0 ? -FIRST : FIRST) : 0), -WIDE, WIDE), r.pos[1], 0], 7);
        }
        v.locked = b.t >= b.len * AIM ? 1 : 0;
        if (b.t < b.len) break;
        act(b, "lick", LICK); o.down = o.sticks = false; w.events.push({ e: "bossAttack", what: "lick" });
        break;
      }
      case "lick":
        if (!o.down) {
          const bait = baitOf(w);
          if (bait) aimAt(b, bait.pos, 25);
          if (b.t >= b.len * SLAP) slap(w, b, o, bait);
        } else if (o.sticks && b.t >= b.len * STICKS) {
          o.open = (v.what ? st.open : st.short) + w.tune.openMore; o.dry = 0; o.full = 0; o.licks = 0; o.knows = true;
          act(b, "stuck", o.open); w.events.push({ e: "stick", what: v.what, pos: spot(b) }, { e: "bossOpen" });
          if (++o.tries > TRIES && v.tickle < MOST) tickle(w, Math.min(EASIER, MOST - v.tickle));
        } else if (b.t >= b.len) rest(b, o.licks > 0 ? HOP : st.idle);
        break;
      case "stuck": case "tickled":
        if (v.what === 0) sink(b);
        if (v.tickle >= 1) { strike(b, o); w.events.push({ e: "bossHit", tool: "water", stage: b.stage, pos: BELLY }); break; }
        o.dry += STEP;
        o.open -= STEP;
        if (o.open <= 0) rest(b, st.idle);
        else if (b.act === "tickled" && o.dry > CALM) act(b, "stuck", o.open);
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        act(b, "angry", ANGRY);
        break;
      case "angry":
        if (b.t >= b.len) rest(b, 0.6);
        break;
    }
  },

  at: (w) => (isOpen(w.s.boss!) ? BELLY : BODY),
  aims: (w) => [isOpen(w.s.boss!) ? BELLY : BODY],

  hit(w, tool, pos) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (isOpen(b)) {
      // The thing is used up in its folds. It is a tickle too.
      const shot = w.s.shots.find((x) => x.pos === pos); if (shot) shot.pos = [pos[0], pos[1], -99];
      tickle(w, THING);
      return "none";
    }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "land" ? 4 : 5; v.wrong = 1;
    return "wrong";
  },

  placed(w, pos) { offer(w, "land", pos); },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (isOpen(b)) { tickle(w, (power * STEP * (tool === "water" ? 1 : BURNS)) / STAGES[Math.min(2, b.stage)].tickle); return "none"; }
    if (b.act === "sign" || b.act === "lick") return "none"; // it wets the tongue
    v.react = tool === "fire" ? 3 : 6; v.wrong = 1;
    return "wrong";
  },

  // The wind takes it, and flying is lovely.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    b.v.locked = 0; b.v.wrong = 0; act(b, "out", 7.8); w.s.things = [];
  },
};

function rest(b: BossState, idle: number) { b.v.locked = 0; b.v.what = 0; act(b, "idle", idle); }

function sign(w: World, b: BossState, len: number) {
  act(b, "sign", len + w.tune.signMore);
  w.events.push({ e: "bossSign", what: "lick" });
}
/** The mark runs after a place. */
function aimAt(b: BossState, p: V3, fast: number) {
  const k = ease(fast, STEP), v = b.v;
  v.tx += (p[0] - b.pos[0] - v.tx) * k; v.ty += (p[1] - b.pos[1] - v.ty) * k; v.tz += (p[2] - b.pos[2] - v.tz) * k;
}
/** The tongue without a thing falls on the water, and sticks there. */
function sink(b: BossState) { b.v.ty += (WATER - b.v.ty) * ease(9, STEP); }

/** The tongue lands: on the thing, on the rocket, or on nothing. */
function slap(w: World, b: BossState, o: Own, bait: Thing | undefined) {
  const v = b.v, r = w.s.rocket.pos;
  o.down = true; o.licks--; o.first = false;
  if (!bait && Math.abs(b.pos[0] + v.tx - r[0]) < HIT_X && Math.abs(b.pos[1] + v.ty - r[1]) < HIT_Y) { o.full++; o.knows = false; hurt(w, "lick", "boss"); return; }
  if (o.wet >= 0.5) { lose(w); v.react = 6; v.wrong = 1; w.events.push({ e: "slip", pos: spot(b) }); return; }
  if (!bait && o.licks > 0) return;
  o.sticks = true;
  v.what = !bait ? 0 : bait.kind === "land" ? 1 : 2;
  lose(w); // the tongue has it now
}

/** Water or a thing on its inside. The laughing begins at once. */
function tickle(w: World, by: number) {
  const b = w.s.boss!, o = own(w);
  b.v.tickle = Math.min(1, b.v.tickle + by); o.dry = 0;
  if (b.act === "stuck") act(b, "tickled", 1.2);
}

/** Land or a glass ball in front of the rocket: it hangs there until the tongue comes. During an opening on the water it makes it a long one. */
function offer(w: World, kind: "land" | "ornament", pos: V3) {
  const b = w.s.boss!, o = own(w), v = b.v;
  if (o.done || b.act === "hurt" || b.act === "out") return;
  if (isOpen(b)) {
    if (v.what !== 0) { tickle(w, THING); return; }
    v.what = kind === "land" ? 1 : 2; o.open = Math.max(o.open, STAGES[Math.min(2, b.stage)].open - 1);
    if (b.act === "stuck") b.len = b.t + o.open;
    w.events.push({ e: "stick", what: v.what, pos: spot(b) });
    return;
  }
  lose(w);
  o.bait = addThing(w, kind, [pos[0], pos[1], HANGS], sizeOf(kind)).id; o.left = WAITS;
}
/** A glass ball that is thrown during the sign or on the tongue stays in front of the rocket like land. What hangs there too long drifts off. */
function hang(w: World) {
  const s = w.s, b = s.boss!, o = own(w);
  if (b.act === "sign" || (b.act === "lick" && !o.down) || (isOpen(b) && b.v.what === 0)) {
    const ball = s.shots.find((x) => x.mine && x.kind === "ornament" && x.pos[2] < HANGS + 0.4);
    if (ball) { s.shots = s.shots.filter((x) => x !== ball); offer(w, "ornament", ball.pos); }
  }
  const bait = baitOf(w); if (!bait) { o.bait = 0; return; }
  o.left -= STEP;
  if (o.left <= 0 && b.act !== "sign" && b.act !== "lick") lose(w);
}
function lose(w: World) { const bait = baitOf(w); if (bait) drop(w, bait); own(w).bait = 0; }

/** It laughs until something gives way: a rib, the cloth, and at last it turns inside out. */
function strike(b: BossState, o: Own) {
  b.stage++; o.done = b.stage >= 3; o.knows = false; o.tries = 0; o.licks = 0; o.wet = 0; b.v.tickle = 0; b.v.locked = 0;
  act(b, "hurt", HURT);
}
