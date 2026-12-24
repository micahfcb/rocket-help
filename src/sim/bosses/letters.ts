/**
 * Boss 2: the letters B, O, S, S with two eyes and a nose on stalks, and two swords. It teaches: use one tool to open the way for another.
 *
 * It lifts one sword and slashes the half of the sky where the rocket is when its eyes lock on. Water in the eyes during the
 * sign makes them blink: then the sword misses and sticks in the ice. Now a ninja star cuts the stalk that stretches.
 *
 * Stage 1: one wet eye is enough. Stage 2: both should be wet, so the player sweeps. With only one wet eye the sword sticks too, but it is free again soon. Stage 3: the letters change places before
 * each slash, and once the eyes shut early by themselves: a fake.
 *
 * Water outside the sign opens a tiny umbrella. It stays open as long as water falls on it: so holding the button never works.
 * Flame dries the eyes. A shot piece of land takes one slash.
 *
 * Acts: "intro" "idle" "sign" "slash" "stuck" (the opening) "hurt" "shuffle" "out". The numbers in `v` are listed in run/plan/ice.md
 * and here: side, locked, eyeL, eyeR, shutL, shutR, lx, ly, rx, ry, cx, cy, fake, loose, order, was, umbrella, react, wrong.
 */
import type { BossState, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { dist, smooth, toward } from "../math.ts";
import { LAND_BIG } from "../phases/climb-plan.ts";
import { beaten } from "../phases/boss.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME: V3 = [0, 0.4, -9];
/** Which letter stands in each slot from left to right. 0 B, 1 O, 2 the first S, 3 the last S. */
export const ORDERS = [[0, 1, 2, 3], [2, 1, 0, 3], [0, 3, 2, 1], [1, 0, 2, 3], [3, 1, 2, 0], [2, 3, 0, 1]];
const slotX = (slot: number) => slot * 2 - 3;
export const letterX = (order: number, letter: number) => slotX(ORDERS[order].indexOf(letter));
const EYE_Y = 3.4, EYE_Z = 1.2, STALK_Y = 2.7;
const LOCK = 1.2; // seconds before the slash at which it chooses the side. Until then its eyes follow the rocket
/** Seconds in the act "slash" at which the blade hits, or goes into the ice. */
export const SLASH_HIT = 0.275;
/** After this long the letters are tired: one wet eye is enough in every stage. */
const TIRED = 60;
/** With only one wet eye where two are asked for, the opening is this part as long. */
const HALF = 0.6;
/** Seconds from the last shut eye to the slash. */
const QUICK = 0.4;
const SLASH = 0.55, SHUFFLE = 0.8, FAKE = 1.3;
/** The slash also reaches this far over the middle. */
const OVER = 1;
/** Seconds of water until an eye shuts, and until a wet one is dry. It stays shut for 70% of that: so who wets one eye in this sign can wet the other one in the next. */
const WET = 0.9, DRY = 12, DRY_LATER = 20;
const STAGES = [
  { idle: 0.7, sign: 2.1, open: 4, eyes: 1 },
  { idle: 0.7, sign: 2.3, open: 3.8, eyes: 2 },
  { idle: 0.4, sign: 2.3, open: 3.8, eyes: 2 },
];

type Own = { /** Seconds of the fight. */ age: number; faked: boolean; done: boolean; opened: boolean; dry: number; shield: number; /** How long the sword sticks, 0 to 1. */ blind: number };
const own = (w: World) => w.own.letters as Own;
/** Wet eyes until the sword sticks for the whole time. After a loss the letters are tired sooner, after two from the start. */
const needed = (w: World) => (own(w).age > TIRED / (w.s.setup.losses + 1) || w.s.setup.losses > 1 ? 1 : STAGES[Math.min(2, w.s.boss!.stage)].eyes);

export const letters: BossRules = {
  id: "letters",
  size: [4, 2.6],
  introTime: 5.4,
  outTime: 6,
  openAct: "stuck",
  by: "sword",
  wets: ["sign"],
  forget: (w) => { own(w).opened = false; },
  signActs: ["sign"],
  wet: true,

  start(w) {
    w.own.letters = { age: 0, faked: false, done: false, opened: false, dry: 1, shield: 0, blind: 0 } satisfies Own;
    const b: BossState = {
      id: "letters", pos: [0, -9, HOME[2]], nose: [0, 0, 1], act: "intro", t: 0, len: 1.2, stage: 0,
      v: { side: 0, locked: 0, eyeL: 0, eyeR: 0, shutL: 0, shutR: 0, lx: 0, ly: 0, rx: 0, ry: 0, cx: 0, cy: 0, fake: 0, loose: 0, order: 0, was: 0, umbrella: 0, react: 0, wrong: 0 },
    };
    stalks(b);
    return b;
  },

  // It comes up. Snow falls from an eyebrow into one eye while it lifts its sword: the sword misses, sticks, and a stalk stretches.
  intro(w, t) {
    const b = w.s.boss!;
    stalks(b);
    if (t < 1.2) { b.pos = [0, -9 + 9.4 * smooth(t / 1.2), HOME[2]]; return; }
    b.pos = HOME;
    if (t < 2.7) {
      if (b.act !== "sign") { act(b, "sign", 1.5); b.v.side = 1; b.v.locked = 1; w.events.push({ e: "bossSign", what: "slash" }); }
      if (t > 2) b.v.eyeL = Math.min(1, b.v.eyeL + STEP / 0.3);
      b.v.shutL = b.v.eyeL === 1 ? 1 : 0;
    } else if (t < 3.2) { if (b.act !== "slash") { act(b, "slash", 0.5); w.events.push({ e: "bossAttack", what: "slash" }); } }
    else if (t < 4.8) { if (b.act !== "stuck") { act(b, "stuck", 1.6); w.events.push({ e: "bossOpen" }); } }
    else if (b.act !== "idle") { act(b, "idle", 0.6); b.v.locked = b.v.side = b.v.eyeL = b.v.shutL = 0; }
  },

  begin(w) {
    const b = w.s.boss!;
    b.pos = HOME; b.v.side = b.v.locked = b.v.eyeL = b.v.eyeR = b.v.shutL = b.v.shutR = 0;
    act(b, "idle", 1.8); // time to look around
  },

  step(w) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = STAGES[Math.min(2, b.stage)], r = s.rocket;
    o.age += STEP; o.dry += STEP;
    v.wrong = Math.max(0, v.wrong - STEP / 1.4);
    if (o.dry > 0.15) v.umbrella = Math.max(0, v.umbrella - STEP / 0.5);
    eyes(b, o, s.setup.losses);
    // Until it has worked once in this stage, a picture tells what to do. Stage 2 needs both eyes: that is new.
    s.tip = b.act === "sign" && !o.opened ? "eyes" : null;

    switch (b.act) {
      case "idle":
        v.locked = 0; v.side = 0;
        if (b.t >= b.len) { if (b.stage === 2 && v.was === v.order) shuffle(w, b); else sign(w, b, o, st.sign); }
        break;
      case "shuffle":
        if (b.t >= b.len) sign(w, b, o, st.sign);
        break;
      case "sign": {
        const lock = v.fake ? b.len : Math.max(0.6, b.len - LOCK - w.tune.signMore);
        if (b.t < lock) v.side = r.pos[0] < 0 ? -1 : 1; else v.locked = 1;
        // Blind enough: it slashes at once, and nobody waits for the rest of the sign.
        if (!v.fake && b.len - b.t > QUICK && v.shutL + v.shutR >= needed(w)) { v.locked = 1; b.len = b.t + QUICK; }
        if (b.t < b.len) break;
        // The eyes open again, and the real sign begins.
        if (v.fake) { sign(w, b, o, st.sign); break; }
        o.blind = v.shutL + v.shutR >= needed(w) ? 1 : v.shutL + v.shutR > 0 ? HALF : 0;
        act(b, "slash", SLASH); w.events.push({ e: "bossAttack", what: "slash" });
        break;
      }
      case "slash": {
        if (b.t >= SLASH_HIT && b.t - STEP < SLASH_HIT && v.shutL + v.shutR === 0) slash(w, b, o);
        if (b.t < b.len) break;
        v.was = v.order;
        if (o.blind) { o.opened = o.blind === 1; act(b, "stuck", (st.open + w.tune.openMore) * o.blind); w.events.push({ e: "bossOpen" }); }
        else act(b, "idle", st.idle);
        break;
      }
      case "stuck":
        // After a loss the eyes stay wet: who has found the trick gets a second try at once.
        if (b.t >= b.len) { if (w.s.setup.losses < 1) v.eyeL = v.eyeR = 0; act(b, "idle", st.idle); }
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        act(b, "idle", st.idle);
        break;
    }
    stalks(b);
  },

  aims(w, tool) {
    const b = w.s.boss!, v = b.v, at = (x: number, y: number): V3 => [b.pos[0] + x, b.pos[1] + y, b.pos[2] + EYE_Z];
    if (tool === "shot") return b.act === "stuck" ? [at(v.cx, v.cy)] : [];
    return [at(v.lx, v.ly), at(v.rx, v.ry)];
  },

  hit(w, tool, pos) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    if (tool === "star") {
      if (b.act === "stuck" && Math.abs(pos[0] - b.pos[0] - v.cx) < 1.2) {
        b.stage++; o.opened = false; v.loose = b.stage; o.done = b.stage >= 3; o.faked = false;
        v.locked = v.side = v.eyeL = v.eyeR = 0;
        act(b, "hurt", 1.3);
        return "hurt";
      }
      return "wrong";
    }
    v.react = tool === "wheel" ? 1 : 2; v.wrong = 1;
    return "wrong";
  },

  spray(w, tool, power, at) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (tool === "fire") { v.react = 3; v.wrong = 1; v.eyeL = v.eyeR = 0; return "wrong"; }
    if (b.act === "hurt" || b.act === "stuck") return "none";
    o.dry = 0;
    const eye = (["eyeL", "eyeR"] as const).find((_, i) => dist(at, [b.pos[0] + (i ? v.rx : v.lx), b.pos[1] + (i ? v.ry : v.ly), b.pos[2] + EYE_Z]) < 0.1);
    if (b.act !== "sign" || v.fake || v.umbrella > 0.5) { v.umbrella = Math.min(1, v.umbrella + STEP / 0.25); return "wrong"; }
    if (eye) v[eye] = Math.min(1, v[eye] + (power * STEP) / WET);
    return "none";
  },

  // A shot piece of land floats in front of the rocket and takes the next slash on its side.
  placed(w, pos) {
    const o = own(w), old = w.s.things.find((t) => t.id === o.shield);
    if (old) drop(w, old);
    o.shield = addThing(w, "land", pos, 1.6, LAND_BIG).id;
  },

  // The letters tumble, line up as S-O-B-S, cry two fountains, and shuffle off arm in arm.
  out(w, t) {
    const b = w.s.boss!, v = b.v;
    if (b.act !== "out") { act(b, "out", 6); w.s.things = []; v.was = v.order; v.order = 1; v.loose = 3; v.umbrella = v.wrong = 0; v.eyeL = v.eyeR = v.shutL = v.shutR = 0; }
    b.pos = [t < 4 ? toward(b.pos[0], 0, STEP * 6) : b.pos[0] + STEP * 5.5 * smooth(t - 4), HOME[1], HOME[2]];
    stalks(b);
  },
};

function sign(w: World, b: BossState, o: Own, len: number) {
  // Once in the last stage, the eyes shut early by themselves, and one of them peeks. The real sign comes right after it.
  const fake = b.stage === 2 && !o.faked && !b.v.fake;
  if (fake) o.faked = true;
  b.v.fake = fake ? 1 : 0; b.v.locked = 0;
  act(b, "sign", fake ? FAKE : len + w.tune.signMore);
  w.events.push({ e: "bossSign", what: fake ? "fake" : "slash" });
}

function shuffle(w: World, b: BossState) {
  b.v.was = b.v.order;
  b.v.order = (b.v.order + 1 + Math.floor(w.rnd() * (ORDERS.length - 1))) % ORDERS.length;
  act(b, "shuffle", SHUFFLE);
}

/** Wet eyes shut, and stay shut until they are dry again. */
function eyes(b: BossState, o: Own, losses: number) {
  const v = b.v;
  for (const [eye, shut] of [["eyeL", "shutL"], ["eyeR", "shutR"]] as const) {
    if (o.dry > 0.1 || v[eye] === 1) v[eye] = Math.max(0, v[eye] - STEP / (losses > 0 ? DRY_LATER : DRY));
    if (v[eye] > 0.97) v[shut] = 1; else if (v[eye] < 0.3) v[shut] = v.fake;
  }
}

/** The eyes sit over the B and the first S, and glide along when the letters change places. The stalk that can be cut is next. */
function stalks(b: BossState) {
  const v = b.v, k = b.act === "shuffle" ? smooth(b.t / b.len) : b.act === "out" ? smooth(b.t / 1.5) : 1;
  const x = (letter: number) => { const a = letterX(v.was, letter), c = letterX(v.order, letter); return b.act === "shuffle" || b.act === "out" ? a + (c - a) * k : c; };
  v.lx = x(0); v.rx = x(2); v.ly = v.ry = EYE_Y;
  v.cx = x(b.stage === 0 ? 1 : b.stage === 1 ? 3 : 0); v.cy = STALK_Y;
}

function slash(w: World, b: BossState, o: Own) {
  const p = w.s.rocket.pos, side = b.v.side;
  if (p[0] * side < -OVER) return;
  const rock = w.s.things.find((t) => t.id === o.shield);
  if (rock && Math.abs(rock.pos[0] - p[0]) < rock.r + 0.8 && Math.abs(rock.pos[1] - p[1]) < rock.r + 1.2) {
    drop(w, rock); o.shield = 0;
    b.v.react = 4; b.v.wrong = 1;
    w.events.push({ e: "bump", pos: rock.pos });
    return;
  }
  hurt(w, "sword", "boss");
}
