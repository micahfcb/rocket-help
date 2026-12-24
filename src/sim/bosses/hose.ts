/**
 * Boss 4: a garden hose in the form of an S that wants to be a dragon. It teaches: use an attack against its owner.
 *
 * A red dot looks for the rocket, then a thin line stands still, and then the beam comes. A glass ball in the thin line sends the beam
 * back into its own nozzle. It is dizzy and hangs down: now anything hits, and water into the nozzle is the best.
 * Two ways to get a ball into the line: shoot one while the line stands still, or stand so that the ball that floats before the hose is between.
 *
 * Stage 1: laser, and the very first one goes past the rocket. Stage 2: gunk, then laser. Stage 3: the spear and then a laser; after that two lasers, in turns.
 * So the spear comes in every fight. Its sign is long. It stands still early, and there is time to fly away. A spear that misses sticks in the ground.
 * Gunk takes no heart. It makes the rocket slow, until water runs or a ball of lake water touches it.
 * Water washes the ball out of the line again. A shot piece of land takes one beam. Everything else is a funny mistake.
 *
 * Acts: "intro" "idle" "aim" "laser" "gunk" "sting" "dizzy" (the opening) "hurt" "out". The numbers in `v` are metres from `boss.pos`:
 * ax, ay (end of the beam and of the gunk, on the plane of the rocket), tx, ty (the spear), mx, my (the nozzle),
 * and locked, back, gunk, swell (0 to 1: how full of water it is), stuck (1: the spear missed and sticks in the ground until the act ends), react, wrong.
 */
import type { BossState, Shot, Thing, V3 } from "../../contract.ts";
import { ARENA_X, STEP } from "../../contract.ts";
import { clamp, dist, ease, smooth } from "../math.ts";
import { arena, beaten } from "../phases/boss.ts";
import { LAND_BIG } from "../phases/climb-plan.ts";
import { addThing, drop, holds, hurt, type World } from "../world.ts";
import { act, type BossRules } from "./boss.ts";

const HOME: V3 = [0, -1.7, -9];
/** The nozzle while it aims, and while it hangs down. */
const HIGH: [number, number] = [0.1, 4.6], LOW: [number, number] = [0.07, 3.64];
/** The thin line stands still this long before the beam. */
export const LOCK = 1.2;
const LASER = 0.9, BURNS = 0.72, BEAM_R = 1.1;
/** The first beam of a fight lands this far beside the rocket: a look at what it does. */
const FIRST = 2;
/** A ball that comes when the beam already runs still turns it, in this first part. The beam is back at the nozzle after BACK. */
const TURNS = 0.1, BACK = 0.34;
const GUNK = 1.6, GUNK_FIX = 0.45, GUNK_OFF = 0.62, GUNK_HIT = 0.98, GUNK_R = 1.7;
/** Seconds of water until it is clean, and seconds until it falls off by itself. */
const WASH = 0.8, FALLS_OFF = 8;
/** With gunk on it, the rocket flies this much slower. */
const SLOW = 0.55;
const STING = 2.8, STING_FIX = 0.3, STING_HIT = 0.64, STING_R = 1.5;
/** Seconds of water, or of flame, into the open nozzle for one stage. */
const SWELL = 0.8, SCORCH = 1.4;
const SHAKE = 0.7, HURT = 1.9;
/** The ball that floats before the hose: its depth, and how far beside the line it still turns the beam and rolls into the line, and how far beside the line it rests before the player moves. */
const GLASS_Z = -3, GLASS_R = 1.05, GLASS_PULL = 1.8, ASIDE = 2.6;
const TIRED = 70;
/** Who holds no ball gets this much more time to fly behind the one that floats there. */
const TO_BALL = 0.5;
/** Seconds of the water button until the ball in the line is washed away. The last drops of an empty tank do it too. */
const SOAK = 0.7;

type Plan = "laser" | "gunk" | "sting";
const STAGES: { idle: number; aim: number; open: number; plans: Plan[][] }[] = [
  { idle: 1.6, aim: 3, open: 3.4, plans: [["laser"]] },
  { idle: 1.4, aim: 2.2, open: 3.2, plans: [["gunk", "laser"]] },
  { idle: 1.2, aim: 1.7, open: 3.2, plans: [["sting", "laser"], ["laser", "laser"]] },
];

type Own = {
  age: number; done: boolean; /** The next beam is the first of the fight. */ first: boolean;
  /** The trick has worked in this stage, and no beam has hit since: then no picture tells it. */ opened: boolean;
  /** Seconds of water on the ball in the line. */ soak: number;
  /** What is left of this turn, and how many turns there were. */
  todo: Plan[]; turn: number;
  /** Things by their id: the glass ball, the ball that was shot into the line, a piece of land, and lake water. 0: none. */
  glass: number; ball: number; shield: number; wash: number;
  swing: number; /** Where the glass ball is on its way, 0 to 1. */ path: number;
  /** Where it rests while the hose aims. */ rest: V3 | null;
};
const own = (w: World) => w.own.hose as Own;
const thing = (w: World, id: number): Thing | undefined => (id ? w.s.things.find((t) => t.id === id) : undefined);
const away = (w: World, id: number) => { const t = thing(w, id); if (t) drop(w, t); return 0; };

/** Where the thin line is at a depth `z`, in the space of the fight. */
export function lineAt(b: BossState, z: number): V3 {
  const k = (z - b.pos[2]) / -b.pos[2], x = b.pos[0] + b.v.mx, y = b.pos[1] + b.v.my;
  return [x + (b.pos[0] + b.v.ax - x) * k, y + (b.pos[1] + b.v.ay - y) * k, z];
}

export const hose: BossRules = {
  id: "hose",
  size: [2, 4.4],
  introTime: 5.8,
  outTime: 8,
  water: true,
  bends: true,
  openAct: "dizzy",
  by: "laser",
  wets: ["dizzy", "gunk"],
  forget: (w) => { own(w).opened = false; },
  signActs: ["aim", "sting", "gunk"],

  start(w) {
    w.own.hose = { age: 0, done: false, first: true, opened: false, soak: 0, todo: [], turn: 0, glass: 0, ball: 0, shield: 0, wash: 0, swing: 0, path: 0.1, rest: null } satisfies Own;
    const b: BossState = {
      id: "hose", pos: HOME, nose: [0, 0, 1], act: "intro", t: 0, len: 2.2, stage: 0,
      v: { ax: 0, ay: 1.7, tx: 0, ty: 1.7, mx: HIGH[0], my: HIGH[1], locked: 0, back: 0, gunk: 0, swell: 0, stuck: 0, react: 0, wrong: 0 },
    };
    return b;
  },

  // It aims beside the rocket. A glass ball floats into the thin line, and the beam comes back.
  intro(w, t) {
    const b = w.s.boss!, o = own(w), v = b.v, side = 3.4;
    if (t < 2.2) return;
    if (t < 3.9) {
      if (b.act !== "aim") { act(b, "aim", 1.7); v.ax = side; v.ay = 1.4; w.events.push({ e: "bossSign", what: "laser" }); o.ball = addThing(w, "ornament", [6, 3, GLASS_Z], 0.9).id; }
      v.locked = b.t > 0.5 ? 1 : 0;
      const to = lineAt(b, GLASS_Z), k = smooth(b.t / 1.3), ball = thing(w, o.ball); if (ball) ball.pos = [to[0] + 4 * (1 - k), to[1] + 1.6 * (1 - k), GLASS_Z];
      return;
    }
    if (t < 3.9 + LASER * BACK) { if (b.act !== "laser") { act(b, "laser", LASER); v.back = 1; w.events.push({ e: "bossAttack", what: "laser" }, { e: "bent", pos: thing(w, o.ball)?.pos ?? b.pos }); } return; }
    if (t < 5.3) { if (b.act !== "dizzy") { act(b, "dizzy", 1.4); hang(b); o.ball = away(w, o.ball); w.events.push({ e: "bossOpen" }); } return; }
    if (b.act !== "idle") { act(b, "idle", 1); rise(b); }
  },

  begin(w) {
    const b = w.s.boss!, o = own(w);
    o.ball = away(w, o.ball); rise(b); v0(b); act(b, "idle", 1.8);
  },

  step(w, input) {
    const s = w.s, b = s.boss!, v = b.v, o = own(w), st = STAGES[Math.min(2, b.stage)], r = s.rocket, lock = LOCK + w.tune.signMore;
    o.age += STEP;
    v.wrong = Math.max(0, v.wrong - STEP / 1.8);
    // The picture of the trick is there from the first moment of the line, until one beam has come back in this stage. After a hit by the beam it comes again.
    s.tip = b.act === "aim" && (!o.opened || s.setup.losses > 0) && !thing(w, o.ball) && (holds(w, "ornament") || !!thing(w, o.glass)) ? "bend" : open(b) ? "nozzle" : null;
    gunk(w, o, input.water && !w.dry && s.tank > 0);
    glass(w, o, b);

    switch (b.act) {
      case "idle":
        if (b.t < b.len) break;
        if (!o.todo.length) { o.todo = [...st.plans[o.turn % st.plans.length]]; o.turn++; }
        begin(w, b, o, st.aim);
        break;
      case "gunk":
        if (b.t < b.len * GUNK_FIX) { v.ax = r.pos[0] - b.pos[0]; v.ay = r.pos[1] - b.pos[1]; }
        if (passed(b, GUNK_OFF)) w.events.push({ e: "bossAttack", what: "gunk" });
        if (passed(b, GUNK_HIT) && near(w, v.ax, v.ay, GUNK_R)) splat(w, o);
        if (b.t >= b.len) begin(w, b, o, st.aim);
        break;
      case "sting":
        if (b.t < b.len * STING_FIX) { v.tx = r.pos[0] - b.pos[0]; v.ty = r.pos[1] - b.pos[1]; } else v.locked = 1;
        if (passed(b, GUNK_OFF)) w.events.push({ e: "bossAttack", what: "sting" });
        if (passed(b, STING_HIT)) { if (near(w, v.tx, v.ty, STING_R)) hurt(w, "sting", "boss"); else v.stuck = 1; }
        if (b.t >= b.len) begin(w, b, o, st.aim);
        break;
      case "aim": {
        const left = b.len - b.t;
        if (left > lock) {
          // The dot swings around the rocket, and comes to rest on it.
          o.swing = clamp((left - lock) / Math.max(0.1, b.len - lock), 0, 1);
          const k = ease(9, STEP), x = r.pos[0] + (o.first ? (r.pos[0] > 0 ? -FIRST : FIRST) : 0) + 2.6 * o.swing * Math.sin(b.t * 5), y = r.pos[1] + 1.6 * o.swing * Math.cos(b.t * 4);
          v.ax += (x - b.pos[0] - v.ax) * k; v.ay += (y - b.pos[1] - v.ay) * k;
        } else v.locked = 1;
        catchBall(w, o, b);
        // Water washes the ball out of the line. Who lets go of the button in time keeps it.
        // Water that still cleans the rocket does not count.
        if (input.water && !(s.rocket.gunk > 0 && !w.dry && s.tank > 0)) {
          o.soak += STEP;
          if (o.soak > SOAK && o.ball) { w.events.push({ e: "bump", pos: thing(w, o.ball)!.pos }); o.ball = away(w, o.ball); }
        } else o.soak = Math.max(0, o.soak - STEP * 2);
        if (left > 0) break;
        act(b, "laser", LASER); w.events.push({ e: "bossAttack", what: "laser" }); o.first = false;
        if (inLine(w, o, b)) turnBack(w, b);
        break;
      }
      case "laser":
        if (!v.back && b.t < b.len * TURNS && o.soak < SOAK) { catchBall(w, o, b); if (inLine(w, o, b)) turnBack(w, b); }
        if (v.back) {
          if (b.t < b.len * BACK) break;
          o.ball = away(w, o.ball); o.todo = [];
          o.opened = true; hang(b); act(b, "dizzy", st.open + w.tune.openMore + SHAKE); w.events.push({ e: "bossOpen" });
          break;
        }
        if (b.t < b.len * BURNS) beam(w, o, b);
        if (b.t < b.len) break;
        o.ball = away(w, o.ball); v.locked = 0;
        if (o.todo.length) begin(w, b, o, st.aim); else act(b, "idle", st.idle);
        break;
      case "dizzy":
        if (b.t >= b.len) { rise(b); v0(b); act(b, "idle", st.idle); }
        break;
      case "hurt":
        if (b.t < b.len) break;
        if (o.done) { beaten(w); return; }
        rise(b); v0(b); act(b, "idle", 0.8);
        break;
    }
  },

  aims(w, tool) {
    const b = w.s.boss!, nozzle: V3 = [b.pos[0] + b.v.mx, b.pos[1] + b.v.my, b.pos[2] + 0.8];
    if (b.act === "dizzy") return [nozzle];
    // A ball flies along the thin line.
    return tool === "shot" && (b.act === "aim" || b.act === "laser") ? [nozzle] : [];
  },

  hit(w, tool) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (open(b)) { burst(w, b); return "hurt"; }
    v.react = tool === "wheel" ? 1 : tool === "ornament" ? 2 : tool === "star" ? 5 : 4; v.wrong = 1;
    return "wrong";
  },

  spray(w, tool, power) {
    const b = w.s.boss!, v = b.v;
    if (own(w).done || b.act === "hurt") return "none";
    if (open(b)) {
      v.swell = Math.min(1, v.swell + (power * STEP) / (tool === "water" ? SWELL : SCORCH));
      if (v.swell < 1) return "none";
      burst(w, b);
      return "hurt";
    }
    if (tool === "water" || b.act === "dizzy") return "none";
    v.react = 3; v.wrong = 1;
    return "wrong";
  },

  // A shot piece of land: into the open nozzle, or a shield for one beam.
  placed(w, pos) {
    const b = w.s.boss!, o = own(w);
    if (open(b)) { burst(w, b); w.events.push({ e: "bossHit", tool: "land", stage: b.stage, pos }); return; }
    away(w, o.shield);
    o.shield = addThing(w, "land", pos, 1.6, LAND_BIG).id;
  },

  // It gets a knot in itself, lets off steam, sinks down, and the children use it as a sprinkler.
  out(w) {
    const b = w.s.boss!;
    if (b.act === "out") return;
    act(b, "out", 8); w.s.things = []; w.s.rocket.gunk = 0; v0(b); b.v.wrong = 0;
  },
};

/** The seconds in which something in the nozzle counts: not while it already shakes its head. */
const open = (b: BossState) => b.act === "dizzy" && b.t < b.len - SHAKE;
/** True in the one step in which the act passes this part of its length. */
const passed = (b: BossState, part: number) => b.t >= b.len * part && b.t - STEP < b.len * part;
const near = (w: World, x: number, y: number, r: number) => { const b = w.s.boss!, p = w.s.rocket.pos; return Math.hypot(b.pos[0] + x - p[0], b.pos[1] + y - p[1]) < r; };
function v0(b: BossState) { b.v.locked = b.v.back = b.v.swell = b.v.stuck = 0; }
function hang(b: BossState) { b.v.mx = LOW[0]; b.v.my = LOW[1]; b.v.swell = 0; }
function rise(b: BossState) { b.v.mx = HIGH[0]; b.v.my = HIGH[1]; }

/** Starts the next attack of this turn. */
function begin(w: World, b: BossState, o: Own, aimTime: number) {
  const next = o.todo.shift() ?? "laser"; v0(b); rise(b); o.soak = 0;
  act(b, next === "laser" ? "aim" : next, next === "laser" ? aimTime + w.tune.signMore + (holds(w, "ornament") ? 0 : TO_BALL) : (next === "gunk" ? GUNK : STING) + w.tune.signMore * 0.5);
  w.events.push({ e: "bossSign", what: next });
}

function burst(w: World, b: BossState) {
  const o = own(w);
  b.stage++; b.v.swell = 1; o.opened = false; o.done = b.stage >= 3; o.todo = []; o.turn = 0;
  o.glass = away(w, o.glass);
  act(b, "hurt", HURT);
}

/** A ball that was shot comes near the thin line, at any time while the hose aims: the line holds it, and it waits there for the beam. */
function catchBall(w: World, o: Own, b: BossState) {
  const s = w.s;
  if (o.ball) { const t = thing(w, o.ball); if (t) t.pos = lineAt(b, t.pos[2]); return; }
  for (const x of s.shots) {
    if (!x.mine || x.kind !== "ornament" || x.pos[2] < b.pos[2] + 1.2) continue;
    // It is drawn to the line, also from the side: the player only has to send it.
    const to = lineAt(b, x.pos[2] + x.vel[2] * STEP), k = ease(10, STEP);
    x.pos = [x.pos[0] + (to[0] - x.pos[0]) * k, x.pos[1] + (to[1] - x.pos[1]) * k, x.pos[2]];
    if (dist(x.pos, lineAt(b, x.pos[2])) > 0.8) continue;
    o.ball = addThing(w, "ornament", lineAt(b, clamp(x.pos[2], -6.5, -2.6)), 0.9).id;
    s.shots = s.shots.filter((q: Shot) => q !== x);
    return;
  }
}
function inLine(w: World, o: Own, b: BossState) {
  if (thing(w, o.ball)) return true;
  const g = thing(w, o.glass), to = lineAt(b, GLASS_Z);
  return !!g && Math.hypot(g.pos[0] - to[0], g.pos[1] - to[1]) < GLASS_R;
}
function turnBack(w: World, b: BossState) { b.v.back = 1; const t = thing(w, own(w).ball) ?? thing(w, own(w).glass); w.events.push({ e: "bent", pos: t?.pos ?? w.s.rocket.pos }); }

/** The beam goes along the line. A piece of land in it takes it all. */
function beam(w: World, o: Own, b: BossState) {
  const rock = thing(w, o.shield), p = w.s.rocket.pos;
  if (rock) {
    const to = lineAt(b, rock.pos[2]);
    if (Math.hypot(rock.pos[0] - to[0], rock.pos[1] - to[1]) < rock.r + 0.5) {
      o.shield = away(w, o.shield); b.v.react = 4; b.v.wrong = 1; b.t = Math.max(b.t, b.len * BURNS);
      w.events.push({ e: "bump", pos: rock.pos });
      return;
    }
  }
  if (Math.hypot(b.pos[0] + b.v.ax - p[0], b.pos[1] + b.v.ay - p[1]) < BEAM_R) { o.opened = false; hurt(w, "laser", "boss"); }
}

/** Until the trick has worked in this stage, a glass ball floats to and fro before the hose. Later only for somebody who has no ball, or who needs it. */
function glass(w: World, o: Own, b: BossState) {
  const want = !o.done && b.act !== "hurt" && b.act !== "dizzy" && (b.stage === 0 || w.s.setup.losses > 0 || o.age > TIRED || !holds(w, "ornament") || (o.glass > 0 && b.act !== "idle"));
  if (!want) { if (b.act !== "laser") o.glass = away(w, o.glass); return; }
  const g = thing(w, o.glass) ?? addThing(w, "ornament", [ARENA_X, 1, GLASS_Z], 0.9, 1);
  o.glass = g.id;
  if (b.act !== "aim" && b.act !== "laser") {
    o.path = (o.path + STEP / 14) % 1;
    const a = o.path * Math.PI * 2, k = ease(3, STEP), to: V3 = [4.4 * Math.cos(a), 0.9 + 0.9 * Math.sin(a * 2), GLASS_Z];
    g.pos = [g.pos[0] + (to[0] - g.pos[0]) * k, g.pos[1] + (to[1] - g.pos[1]) * k, GLASS_Z]; o.rest = null;
    return;
  }
  // It rests while the hose aims, a little beside the rocket. So the player moves, and not the ball.
  if (!o.rest) {
    const x = b.pos[0] + b.v.mx + (w.s.rocket.pos[0] - b.pos[0] - b.v.mx) * ((GLASS_Z - b.pos[2]) / -b.pos[2]), off = g.pos[0] - x, side = Math.abs(x) > 2.6 ? -Math.sign(x) : Math.sign(off) || 1;
    o.rest = [Math.abs(off) > ASIDE && Math.abs(g.pos[0]) < 4.4 ? g.pos[0] : x + side * ASIDE, clamp(g.pos[1], 0.2, 1.6), GLASS_Z];
  }
  // Near enough: when the line stands still, the ball rolls into it.
  const line = lineAt(b, GLASS_Z);
  if (b.v.locked && Math.hypot(g.pos[0] - line[0], g.pos[1] - line[1]) < GLASS_PULL) o.rest = line;
  const k = ease(7, STEP); g.pos = [g.pos[0] + (o.rest[0] - g.pos[0]) * k, g.pos[1] + ((o.soak > SOAK ? -3.6 : o.rest[1]) - g.pos[1]) * k, GLASS_Z]; // wet, it sinks
}

/** Gunk is on the rocket: slow, but not hurt. A ball of lake water comes from the nearer side. */
function splat(w: World, o: Own) {
  const s = w.s; s.rocket.gunk = 1;
  if (!thing(w, o.wash)) { const side = s.rocket.pos[0] > 0 ? 1 : -1; o.wash = addThing(w, "drop", [side * (ARENA_X + 2), clamp(s.rocket.pos[1], -3, 3), 0], 1).id; }
}
function gunk(w: World, o: Own, water: boolean) {
  const s = w.s, r = s.rocket, a = arena(w).across, t = thing(w, o.wash);
  if (t) {
    t.pos = [t.pos[0] - Math.sign(t.pos[0] - r.pos[0] || 1) * 2.6 * STEP, t.pos[1] + (r.pos[1] - t.pos[1]) * ease(0.6, STEP), 0];
    if (dist(t.pos, r.pos) < w.tune.pick) { if (r.gunk > 0) { r.gunk = 0; w.events.push({ e: "wash" }); } o.wash = away(w, o.wash); }
    else if (r.gunk === 0) o.wash = away(w, o.wash);
  }
  if (r.gunk > 0) {
    a.x -= a.vx * STEP * SLOW * smooth(r.gunk * 2); a.y -= a.vy * STEP * SLOW * smooth(r.gunk * 2);
    r.gunk = Math.max(0, r.gunk - STEP / (water ? WASH : FALLS_OFF));
    if (r.gunk === 0) w.events.push({ e: "wash" });
  }
  s.boss!.v.gunk = r.gunk;
}
