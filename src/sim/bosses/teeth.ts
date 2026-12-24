/**
 * Boss 5: a huge set of wind-up teeth that loves to bite. It teaches: wait for the right moment.
 *
 * It opens wide, and a wind pulls the rocket in. A mark shows where it will bite. The mark stands still, and then the jaws snap.
 * Whoever flew aside in time sees it hang open and pant (the act "gape"). A piece of land in the open mouth jams it. Now anything thrown at the
 * grey tooth pops it out, and water does it too. Three teeth, and it is beaten.
 * A bite that lands is food: it chews, is happy, and does not open. So nobody wins without flying aside.
 *
 * Stage 1: one bite, and the very first goes past. Stage 2: two bites. Stage 3: two fast bites, and it bites through a piece of land that comes too early.
 * In stage 1 and 2 land jams it during the sign too: the mouth is open, so it works.
 * Water into the open mouth: it gargles, and then a piece of land slips off. A wheel is chewing gum: slow for 3 seconds. Everything else is a funny mistake.
 *
 * Acts: "intro" "idle" "sign" "bite" "gape" (the opening) "jam" (the long one) "chew" "hurt" "out". The numbers in `v` are metres from `boss.pos`:
 * tx, ty (where it bites, on the plane of the rocket), locked, pull (0 to 1: the wind), bad (the grey tooth), gone (teeth that are out), react, wrong.
 */
import type { BossState, Thing, V3 } from "../../contract.ts";
import { ARENA_X, STEP } from "../../contract.ts";
import { clamp, ease, mix, smooth, toward } from "../math.ts";
import { arena, beaten } from "../phases/boss.ts";
import { addThing, drop, holds, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME: V3 = [0, 0.6, -7];
/** The grey tooth of each stage, by its number in the picture (upper row 0 to 9, lower row 10 to 19), and where it is while the mouth is jammed. */
export const BAD = [3, 16, 5], TOOTH: V3[] = [[-1.3, 1.25, 1], [1.3, -1.25, 1], [0.45, 1.25, 1]];
/** The mark stands still this long before the bite. */
export const LOCK = 0.8;
/** The jaws meet at this part of the bite. Whoever is this near to the mark is food. */
export const CLACK = 0.36, BITE_X = 2.6, BITE_Y = 2;
/** The first bite of a fight goes this far beside the rocket. */
const FIRST = 3.6;
/** Metres per second that the wind pulls the rocket at its strongest. */
const PULL = 1.5;
/** After this many bites that landed, it is full (after a loss: after one): the next one goes beside the rocket, and then it hangs open. So nobody waits for ever. */
const FULL = 2;
const BITE = 1, BITE_FAST = 0.8, FED = 1.6, CHEW = 3, HURT = 2;
/** The mouth begins to close, and the stone breaks, this long before the end. */
const SHUTS = 0.35, CRACKS = 0.3;
/** Seconds of water or flame on the grey tooth until it is out. */
const WASHED = 1.1, BURNT = 1.7;
/** Seconds of water in the open mouth until a piece of land slips off. */
const SLIPS = 0.35;
const STONE_SPEED = 26, TIRED = 75;

const STAGES = [
  { idle: 2, sign: 2.4, bites: 1, gape: 2.4, jam: 4 },
  { idle: 1.6, sign: 2.1, bites: 2, gape: 2.2, jam: 3.8 },
  { idle: 1.3, sign: 1.8, bites: 2, gape: 2, jam: 3.6 },
];

type Own = {
  age: number; sway: number; done: boolean; first: boolean; /** Bites that are left in this turn. */ bites: number; /** The last bite was food. */ fed: boolean; bit: boolean; /** Bites that landed since it hung open the last time. */ full: number;
  /** Land has jammed it in this stage: then no picture tells it. */ knows: boolean;
  /** 0 to 1: water in its mouth. */ wet: number; /** 0 to 1: how loose the grey tooth is by water or flame. */ loose: number;
  /** The piece of land that flies into the mouth, by its id, or 0. */ stone: number; /** It has land between the teeth and bites through it. */ food: boolean;
};
const own = (w: World) => w.own.teeth as Own;
const thing = (w: World, id: number): Thing | undefined => (id ? w.s.things.find((t) => t.id === id) : undefined);

/** The mouth is wide open: something can fly in. */
const wide = (b: BossState) => (b.act === "gape" && b.t < b.len - SHUTS) || (b.act === "sign" && b.t > 0.4);
const jammed = (b: BossState) => b.act === "jam" && b.t < b.len - CRACKS;
const tooth = (b: BossState): V3 => { const t = TOOTH[Math.min(2, b.stage)]; return [b.pos[0] + t[0], b.pos[1] + t[1], b.pos[2] + t[2]]; };

export const teeth: BossRules = {
  id: "teeth",
  size: [3.2, 2.4],
  introTime: 7.4,
  outTime: 9,
  openAct: "gape",
  by: "bite",
  jamAct: "jam",
  forget: (w) => { own(w).knows = false; },
  signActs: ["sign"],

  start(w) {
    w.own.teeth = { age: 0, sway: 0, done: false, first: true, bites: 0, fed: false, bit: false, full: 0, knows: false, wet: 0, loose: 0, stone: 0, food: false } satisfies Own;
    return { id: "teeth", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.4, stage: 0, v: { tx: 0, ty: 0, locked: 0, pull: 0, bad: BAD[0], gone: 0, react: 0, wrong: 0 } };
  },

  // It wants to bite. A piece of land drifts into its mouth, and it cannot close it any more.
  intro(w, t) {
    const b = w.s.boss!, o = own(w), v = b.v;
    if (t < 2.4) return;
    if (t < 4.6) {
      if (b.act !== "sign") { act(b, "sign", 2.6); v.tx = 3.6; v.ty = -1; o.stone = addThing(w, "land", [8.5, 3.2, -1], 1).id; w.events.push({ e: "bossSign", what: "bite" }); }
      v.pull = smooth(b.t / 0.8);
      const stone = thing(w, o.stone); if (stone) { const k = smooth(b.t / 2.2); stone.pos = mix([8.5, 3.2, -1], [b.pos[0], b.pos[1], b.pos[2] + 1], k); }
      return;
    }
    if (t < 6.6) { if (b.act !== "jam") { v.pull = 0; eat(w, o); act(b, "jam", 2); w.events.push({ e: "jam", pos: mouth(b) }, { e: "bossOpen" }); } return; }
    if (b.act !== "idle") act(b, "idle", 1);
  },

  begin(w) { const b = w.s.boss!, o = own(w); eat(w, o); rest(b); act(b, "idle", 1.6); },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), r = s.rocket, st = STAGES[Math.min(2, b.stage)];
    o.age += STEP;
    v.wrong = Math.max(0, v.wrong - STEP / 1.7);
    // Who holds the water button makes the mouth slippery, also with the last drops of an empty tank. So holding everything never wins.
    if (input.water && (b.act === "sign" || b.act === "bite" || b.act === "gape")) { o.wet = Math.min(1, o.wet + STEP / SLIPS / 2); if (wide(b)) { v.react = 6; v.wrong = Math.max(v.wrong, 0.7); } }
    else o.wet = Math.max(0, o.wet - STEP * 0.8);
    fly(w, o, b);
    s.tip = jammed(b) ? "tooth" : wide(b) && holds(w, "land") && (!o.knows || s.setup.losses > 0) && (b.act === "gape" || b.stage < 2) ? "jam" : null;

    switch (b.act) {
      case "idle": {
        // It hops a little to and fro. Who has no land gets some soon.
        o.sway += STEP; b.pos = [toward(b.pos[0], 2 * Math.sin(o.sway * 0.7), 1.6 * STEP), HOME[1], HOME[2]];
        if (!holds(w, "land")) arena(w).drift = Math.min(arena(w).drift, 0.6);
        if (b.t < b.len) break;
        o.bites = st.bites; sign(w, b, o, st.sign);
        break;
      }
      case "sign": {
        const left = b.len - b.t, lock = LOCK + w.tune.signMore * 0.5;
        v.pull = smooth(b.t / 0.8) * (o.age > TIRED ? 0.4 : 1);
        if (left > lock) {
          const k = ease(7, STEP), x = r.pos[0] + (o.first || o.full >= (w.s.setup.losses ? 1 : FULL) ? (r.pos[0] > 0 ? -FIRST : FIRST) : 0);
          v.tx += (x - b.pos[0] - v.tx) * k; v.ty += (r.pos[1] - b.pos[1] - v.ty) * k;
        } else v.locked = 1;
        pull(w, b, v.pull);
        if (left > 0) break;
        act(b, "bite", b.stage === 2 ? BITE_FAST : BITE); o.bit = false; w.events.push({ e: "bossAttack", what: "bite" });
        break;
      }
      case "bite":
        v.pull = Math.max(0, v.pull - STEP * 4);
        if (!o.bit && b.t >= b.len * CLACK) {
          o.bit = true;
          const near = Math.abs(b.pos[0] + v.tx - r.pos[0]) < BITE_X && Math.abs(b.pos[1] + v.ty - r.pos[1]) < BITE_Y;
          // Bitten through: two halves and crumbs, and it goes on.
          if (o.food) { o.food = false; v.react = 4; v.wrong = 1; w.events.push({ e: "bump", pos: mouth(b) }); }
          if (near) { o.fed = true; o.full++; hurt(w, "bite", "boss"); }
        }
        if (b.t < b.len) break;
        o.first = false; o.bites--; v.locked = 0;
        if (o.bites > 0) { o.fed = false; sign(w, b, o, Math.max(1.6, st.sign - 0.6)); }
        else if (o.fed) { o.fed = false; rest(b); act(b, "chew", FED); }
        else { act(b, "gape", st.gape + w.tune.openMore); o.full = 0; w.events.push({ e: "bossOpen" }); }
        break;
      case "gape": case "jam": case "chew":
        if (b.t < b.len) break;
        // It was jammed, and nobody pulled the tooth: then the picture comes again.
        if (b.act === "jam") o.knows = false;
        rest(b); act(b, "idle", st.idle);
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        v.bad = BAD[Math.min(2, b.stage)]; rest(b); act(b, "idle", st.idle * 0.6);
        break;
    }
  },

  aims(w) { const b = w.s.boss!; return [jammed(b) ? tooth(b) : mouth(b)]; },

  hit(w, tool) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (jammed(b)) { pop(w, b); return "hurt"; }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : 5; v.wrong = 1;
    // Gum. It cannot stop, and it forgets the bite.
    if (tool === "wheel" && (b.act === "idle" || b.act === "gape" || b.act === "sign")) { rest(b); act(b, "chew", CHEW); }
    return "wrong";
  },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (jammed(b)) {
      o.loose += (power * STEP) / (tool === "water" ? WASHED : BURNT);
      if (o.loose < 1) return "none";
      pop(w, b);
      return "hurt";
    }
    if (tool === "water") {
      return wide(b) ? "wrong" : "none";
    }
    v.react = 3; v.wrong = 1;
    return "wrong";
  },

  // It finds the mouth from everywhere: the player chooses the moment, and not the place.
  placed(w, pos) { const o = own(w); eat(w, o); o.stone = addThing(w, "land", pos, 1).id; },

  // The children come with a toothbrush as large as a tree. It has never felt so good.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    act(b, "out", 9); w.s.things = []; rest(b); b.v.wrong = 0;
  },
};

const mouth = (b: BossState): V3 => [b.pos[0], b.pos[1], b.pos[2] + 1];
function rest(b: BossState) { b.v.locked = b.v.pull = 0; }
function eat(w: World, o: Own) { const t = thing(w, o.stone); if (t) drop(w, t); o.stone = 0; }

function sign(w: World, b: BossState, o: Own, len: number) {
  rest(b); o.food = false;
  act(b, "sign", len + w.tune.signMore);
  b.v.tx = clamp(w.s.rocket.pos[0] - b.pos[0], -4, 4); b.v.ty = w.s.rocket.pos[1] - b.pos[1];
  w.events.push({ e: "bossSign", what: "bite" });
}

/** The wind moves the rocket, and the place that the player steers to moves along. */
function pull(w: World, b: BossState, k: number) {
  const a = arena(w).across, by = PULL * k * STEP, x = toward(a.x, b.pos[0], by) - a.x, y = toward(a.y, b.pos[1], by * 0.5) - a.y;
  a.x += x; a.y += y;
  if (a.tx !== undefined) a.tx = clamp(a.tx + x, -ARENA_X, ARENA_X);
  if (a.ty !== undefined) a.ty += y;
}

/** The piece of land flies into the mouth, or it rings on closed teeth. */
function fly(w: World, o: Own, b: BossState) {
  const t = thing(w, o.stone);
  if (!t) { o.stone = 0; return; }
  const to = mouth(b), d = Math.hypot(to[0] - t.pos[0], to[1] - t.pos[1], to[2] - t.pos[2]), by = STONE_SPEED * STEP;
  if (d > by) { t.pos = mix(t.pos, to, by / d); return; }
  eat(w, o);
  if (jammed(b)) { pop(w, b); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos: to }); return; }
  if (!wide(b) || o.wet >= 0.5) {
    if (b.act === "hurt") return;
    b.v.react = 4; b.v.wrong = 1; w.events.push({ e: "bossWrong", tool: "land", pos: to });
    return;
  }
  if (b.act === "sign" && b.stage === 2) { o.food = true; return; }
  rest(b); o.loose = 0; o.knows = true;
  act(b, "jam", STAGES[Math.min(2, b.stage)].jam + w.tune.openMore);
  w.events.push({ e: "jam", pos: to }, { e: "bossOpen" });
}

/** The grey tooth jumps out. */
function pop(w: World, b: BossState) {
  const o = own(w);
  b.stage++; b.v.gone = b.stage; o.done = b.stage >= 3; o.loose = 0; o.knows = false;
  rest(b); act(b, "hurt", HURT);
}
