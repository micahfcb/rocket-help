/**
 * Boss 3: the winged unicorn, a vain star of the stage. It teaches: time the water.
 *
 * It breathes in, the horn lights from the bottom to the top, and then it blows a slow wheel of rainbow fire to the place where the
 * rocket is. Water puts the wheel out in the air, and the spray flies back onto the wings. Two such meetings (one after a loss) make the
 * wings heavy: it has to land on its perch. Now water on the horn puts out one band of light. So the water button alone wins this fight.
 *
 * Stage 1: one wheel. Stage 2: two, the second one to the new place of the rocket. Stage 3: it circles while it blows, and once the
 * wheel is a fake: only sparkles.
 *
 * It is vain: while water runs and no wheel flies, it hides behind its wings and waits (`v.hide`). So holding the button never works, and
 * whoever lets go sees the show go on.
 *
 * An answer is an answer to the wheel: water that ran already when the wheel left only makes it harmless. It counts after the button was let go and pressed again.
 *
 * Nothing else is a mistake that costs a heart. A half wet wheel hurts nobody. Who flies aside loses nothing, and wins nothing.
 * Found things help: ornament (it admires itself, a longer opening), land (blocks a wheel), star (spoils a sign). Flame dries the wings.
 *
 * The wheels are `state.shots` with kind "rainbow". Acts: "intro" "idle" "sign" "blow" "perch" (the opening) "hurt" "out".
 * `v`: side, locked, tx, ty (where the wheel goes), wet, hx, hy, bands, dim (how far the top band is out), fake, hide, react, wrong.
 */
import type { BossState, Shot, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { clamp, clamp01, dist, ease, toward } from "../math.ts";
import { LAND_BIG, sizeOf } from "../phases/climb-plan.ts";
import { slower } from "../patience.ts";
import { arena, beaten } from "../phases/boss.ts";
import { addThing, drop, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME: V3 = [0, 1.1, -9];
const PERCH_Y = 0.82, HORN_Y = 2.35;
/** Where the wheel leaves the mouth, from `boss.pos`. */
const MOUTH: V3 = [0, 0.4, 1.8];
const LOCK = 1.1;
/** Seconds in the act "blow" at which the first wheel leaves the mouth, the time between two wheels, and the time before the second one at which its place is chosen. */
const FIRST = 0.15, EACH = 1.1, AGAIN = 0.45;
/** Seconds that a wheel needs to the rocket. */
export const FLIGHT = 2.2;
/** Seconds of water until a wheel is out, and until a band of the horn is out. */
export const MEET = 0.8, BAND = 1.2;
/** With less than this left, a wheel hurts nobody. */
const HARMLESS = 0.4;
const HIT_R = 1.7;
/** The last part of the perch: it shakes itself dry. */
export const SHAKE = 0.95;
const ADMIRE = 2;
/** The reveal: where the small wheel flies to, and at which part of its way the ball of water meets it. */
const DEMO = [5.5, 1.5], DEMO_AT = 0.55;
/** After the last drop, this long until it dares to go on. */
const COME_OUT = 0.6;
/** After this long, one meeting is enough in every stage. */
const TIRED = 75;
const STAGES = [
  { idle: 0.6, sign: 2.6, waves: 1, open: 3 },
  { idle: 0.6, sign: 2.3, waves: 2, open: 3 },
  { idle: 0.5, sign: 2.2, waves: 2, open: 3 },
];

type Wave = { from: V3; t: number; len: number };
type Own = { age: number; sent: number; faked: boolean; met: boolean; done: boolean; hit: boolean; admired: boolean; shield: number; /** The water has run since before this wheel left. */ stale: boolean; waves: Map<number, Wave> };
const own = (w: World) => w.own.unicorn as Own;
const wheels = (w: World) => w.s.shots.filter((b) => b.kind === "rainbow");
/** After a loss it blows one wheel at a time. After two, the wheels are slower, and also for whoever has missed them. */
const wavesOf = (w: World) => (w.s.boss!.v.fake || w.s.setup.losses > 0 ? 1 : STAGES[Math.min(2, w.s.boss!.stage)].waves);
const flightOf = (w: World) => (w.s.setup.losses > 1 ? FLIGHT + 0.6 : FLIGHT) * slower(arena(w).signs);
const easy = (w: World) => w.s.setup.losses > 0 || own(w).age > TIRED;

export const unicorn: BossRules = {
  id: "unicorn",
  size: [2, 2.3],
  introTime: 5.6,
  outTime: 7.6,
  openAct: "perch",
  by: "rainbow",
  wets: ["sign", "blow"],
  forget: (w) => { own(w).met = own(w).hit = false; },
  signActs: ["sign"],
  water: true,

  start(w) {
    w.own.unicorn = { age: 0, sent: 0, faked: false, met: false, done: false, hit: false, admired: false, shield: 0, stale: false, waves: new Map() } satisfies Own;
    return {
      id: "unicorn", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 1.8, stage: 0,
      v: { side: 0, locked: 0, tx: 0, ty: 0, wet: 0, hx: 0, hy: HORN_Y, bands: 3, dim: 0, fake: 0, hide: 0, react: 0, wrong: 0 },
    };
  },

  // The curtain of wings opens. It blows a small wheel beside the rocket. A ball of water falls into it: the fire is out, and the wings are wet.
  intro(w, t) {
    const b = w.s.boss!;
    if (t > 1.8 && b.act === "intro") { act(b, "sign", 1.1); b.v.side = 1; b.v.locked = 1; b.v.tx = DEMO[0]; b.v.ty = DEMO[1]; w.events.push({ e: "bossSign", what: "wave" }); }
    if (t > 2.9 && b.act === "sign") { act(b, "blow", 1.7); blow(w, b); addThing(w, "drop", [0, 9, 0], sizeOf("drop")); }
    if (t > 4.6 && b.act === "blow") act(b, "idle", 1);
    fly(w, b);
    const ball = w.s.things.find((x) => x.kind === "drop"), wheel = wheels(w)[0];
    if (!ball || !wheel) return;
    // It falls so that it meets the wheel on the way.
    const f = own(w).waves.get(wheel.id)!, left = f.len * DEMO_AT - f.t;
    ball.pos = [wheel.pos[0], wheel.pos[1] + 7 * Math.max(0, left / (f.len * DEMO_AT)), wheel.pos[2] + 0.4];
    if (left > 0) return;
    drop(w, ball); w.s.shots = w.s.shots.filter((x) => x !== wheel); own(w).waves.delete(wheel.id);
    b.v.wet = 0.5;
    w.events.push({ e: "meet", pos: wheel.pos });
  },

  begin(w) {
    const b = w.s.boss!;
    w.s.shots = []; own(w).waves.clear();
    b.v.side = b.v.locked = b.v.wet = 0; w.s.things = [];
    act(b, "idle", 1.6); // time to look around
  },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = STAGES[Math.min(2, b.stage)];
    o.age += STEP;
    if (!input.water) o.stale = false;
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    fly(w, b);
    if (w.next) return;
    hover(b, o);
    if (v.wet >= 1 && b.act !== "perch" && b.act !== "hurt") land(w, b, o, st.open);
    // Until it has worked once, a picture tells what to do.
    s.tip = b.act === "perch" ? (o.hit ? null : "horn") : !o.met && !v.fake && (b.act === "sign" || wheels(w).length) ? "meet" : null;

    switch (b.act) {
      case "idle":
        v.locked = v.side = 0;
        if (input.water && !wheels(w).length) { v.hide = Math.min(1, v.hide + STEP / 0.3); b.len = Math.max(b.len, b.t + COME_OUT); }
        else v.hide = Math.max(0, v.hide - STEP / 0.4);
        if (b.t >= b.len) sign(w, b, o, st.sign);
        break;
      case "sign":
        if (b.t < b.len - LOCK) choose(w, b); else v.locked = 1;
        if (b.t >= b.len) { o.sent = 0; act(b, "blow", wavesOf(w) === 1 ? 1.7 : EACH * wavesOf(w)); }
        break;
      case "blow": {
        const waves = wavesOf(w), at = FIRST + o.sent * EACH;
        if (o.sent > 0 && o.sent < waves) { if (b.t < at - AGAIN) choose(w, b); }
        if (o.sent < waves && b.t >= at) { o.sent++; if (o.sent === 1) o.stale = input.water; blow(w, b); }
        if (b.t >= b.len) { act(b, "idle", v.fake ? 0.4 : st.idle); v.fake = 0; }
        break;
      }
      case "perch":
        v.wet = clamp01((b.len - b.t) / SHAKE);
        if (b.t >= b.len) { v.wet = 0; act(b, "idle", st.idle); }
        break;
      case "hurt":
        v.wet = Math.max(0, v.wet - STEP / 0.6);
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        v.wet = 0;
        act(b, "idle", st.idle);
        break;
    }
  },

  /** Water finds the nearest wheel by itself, and on the perch the horn. */
  aims(w, tool) {
    const b = w.s.boss!;
    if (tool === "shot") return b.act === "perch" ? [b.pos] : [];
    if (b.act === "perch") return [[b.pos[0] + b.v.hx, b.pos[1] + b.v.hy, b.pos[2]]];
    const near = wheels(w).sort((a, c) => c.pos[2] - a.pos[2])[0];
    return near ? [near.pos] : [];
  },

  hit(w, tool) {
    const b = w.s.boss!, v = b.v, o = own(w);
    if (o.done || b.act === "hurt") return "none";
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "star" ? 5 : 4; v.wrong = 1;
    // It admires itself in the glass ball, and forgets to shake the water off.
    if (tool === "ornament" && b.act === "perch" && !o.admired) { o.admired = true; b.len += ADMIRE; }
    // A feather is gone! It has to calm down first.
    if (tool === "star" && b.act === "sign") { v.locked = v.side = v.fake = 0; act(b, "idle", 1.8); }
    return "wrong";
  },

  spray(w, tool, power, at) {
    const b = w.s.boss!, v = b.v, o = own(w), wheel = wheels(w).find((x) => dist(x.pos, at) < 0.1);
    if (tool === "fire") {
      if (wheel || b.act === "hurt") return "none";
      v.react = 3; v.wrong = 1;
      if (b.act === "perch") b.len = Math.max(b.t + SHAKE * 0.5, b.len - STEP); else v.wet = Math.max(0, v.wet - STEP / 2);
      return "wrong";
    }
    if (wheel) {
      const left = wheel.left! - (power * STEP) / MEET;
      if (o.stale && left < HARMLESS) { wheel.left = Math.min(wheel.left!, HARMLESS - 0.01); v.react = 4; v.wrong = 1; return "wrong"; }
      wheel.left = Math.max(0, left);
      if (wheel.left > 0) return "none";
      w.s.shots = w.s.shots.filter((x) => x !== wheel); o.waves.delete(wheel.id);
      if (wheel.fake) return "none";
      o.met = true;
      v.wet = easy(w) ? 1 : Math.min(1, v.wet + 0.5);
      w.events.push({ e: "meet", pos: wheel.pos });
      return "none";
    }
    if (b.act !== "perch") return b.act === "idle" ? "wrong" : "none";
    v.dim = Math.min(1, v.dim + (power * STEP) / BAND);
    if (v.dim < 1) return "none";
    b.stage++; v.dim = 0; v.bands = 3 - b.stage; o.hit = true; o.faked = false; o.done = b.stage >= 3;
    act(b, "hurt", 1.4);
    return "hurt";
  },

  // A shot piece of land floats in front of the rocket and takes the next wheel.
  placed(w, pos) {
    const o = own(w), old = w.s.things.find((t) => t.id === o.shield);
    if (old) drop(w, old);
    o.shield = addThing(w, "land", pos, 1.6, LAND_BIG).id;
  },

  // It stands still: the model walks away over its rainbow by itself.
  out(w) {
    const b = w.s.boss!, v = b.v;
    if (b.act === "out") return;
    act(b, "out", 7.6);
    w.s.things = []; v.wet = v.wrong = v.locked = v.side = v.fake = v.dim = 0; v.bands = 0;
    b.pos = [b.pos[0], PERCH_Y, HOME[2]];
  },
};

/** It looks at the rocket, and chooses its place. */
function choose(w: World, b: BossState) {
  const [x, y] = w.s.rocket.pos, v = b.v;
  v.tx = x; v.ty = y; v.side = Math.abs(x) < 2 ? 0 : Math.sign(x);
}

function sign(w: World, b: BossState, o: Own, len: number) {
  const fake = b.stage === 2 && !o.faked;
  if (fake) o.faked = true;
  b.v.fake = fake ? 1 : 0; b.v.locked = b.v.hide = 0;
  act(b, "sign", len + w.tune.signMore);
  w.events.push({ e: "bossSign", what: fake ? "fake" : "wave" });
}

function land(w: World, b: BossState, o: Own, open: number) {
  b.v.locked = b.v.side = b.v.fake = b.v.hide = 0; o.admired = false;
  // A wheel that still flies turns into sparkles: nothing hurts while it sits on the perch.
  for (const x of wheels(w)) x.fake = true;
  act(b, "perch", open + SHAKE + w.tune.openMore);
  w.events.push({ e: "bossOpen" });
}

function blow(w: World, b: BossState) {
  const v = b.v, id = w.nextId++, len = flightOf(w), from: V3 = [b.pos[0] + MOUTH[0], b.pos[1] + MOUTH[1], b.pos[2] + MOUTH[2]], to: V3 = [v.tx, v.ty, 0];
  const vel: V3 = [(to[0] - from[0]) / len, (to[1] - from[1]) / len, -from[2] / len];
  w.s.shots.push({ id, kind: "rainbow", pos: from, vel, mine: false, r: 0.6, left: 1, fake: v.fake === 1 } satisfies Shot);
  own(w).waves.set(id, { from, t: 0, len });
  w.events.push({ e: "bossAttack", what: v.fake ? "fake" : "wave" });
}

/** The wheels fly, grow, and reach the line of the rocket. */
function fly(w: World, b: BossState) {
  const s = w.s, o = own(w), gone = new Set<number>(), p = s.rocket.pos;
  for (const x of wheels(w)) {
    const f = o.waves.get(x.id)!, was = f.t;
    f.t += STEP;
    x.pos = [f.from[0] + x.vel[0] * f.t, f.from[1] + x.vel[1] * f.t, f.from[2] + x.vel[2] * f.t];
    x.r = 0.6 + 0.9 * clamp01(f.t / 0.7);
    if (f.t > f.len + 0.6) { gone.add(x.id); continue; }
    if (x.fake || was >= f.len || s.phase !== "boss") continue;
    const rock = s.things.find((t) => t.id === o.shield);
    if (rock && x.pos[2] > rock.pos[2] - 0.6 && Math.abs(rock.pos[0] - x.pos[0]) < rock.r + 0.9 && Math.abs(rock.pos[1] - x.pos[1]) < rock.r + 1.2) {
      drop(w, rock); o.shield = 0; gone.add(x.id);
      b.v.react = 4; b.v.wrong = 1;
      w.events.push({ e: "bump", pos: rock.pos });
      continue;
    }
    if (f.t < f.len || x.left! < HARMLESS || Math.hypot(p[0] - x.pos[0], p[1] - x.pos[1]) > HIT_R) continue;
    gone.add(x.id);
    hurt(w, "rainbow", "boss");
  }
  if (gone.size) { s.shots = s.shots.filter((x) => !gone.has(x.id)); for (const id of gone) o.waves.delete(id); }
}

/** It drifts a little to the sides. In the last stage it circles while it blows. Heavy wings pull it down onto the perch. */
function hover(b: BossState, o: Own) {
  if (b.act === "perch" || b.act === "hurt") {
    b.pos = [b.act === "hurt" ? toward(b.pos[0], 0, STEP * 3) : b.pos[0], toward(b.pos[1], PERCH_Y, STEP * 12), HOME[2]];
    return;
  }
  const wide = b.stage === 2 ? 4 : 1.6, a = o.age * (b.stage === 2 ? 1.1 : 0.6), k = ease(3, STEP);
  const x = Math.sin(a) * wide, y = HOME[1] + (b.stage === 2 ? Math.cos(a) * 0.9 : Math.sin(a * 2.3) * 0.25);
  b.pos = [b.pos[0] + clamp(x - b.pos[0], -4, 4) * k, b.pos[1] + (y - b.pos[1]) * k, HOME[2]];
}
