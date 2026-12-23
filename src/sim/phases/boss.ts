/** The frame of every boss fight: the rocket moves in the plane z = 0, shoots toward -z, and catches what drifts by. */
import type { Found, Input, Thing, V3 } from "../../contract.ts";
import { ARENA_X, ARENA_Y, STEP } from "../../contract.ts";
import { clamp, dist, ease, norm } from "../math.ts";
import { steerAcross, type Across } from "../steer.ts";
import { SHOT_SPEED } from "../tuning.ts";
import { addThing, carry, drop, go, holds, pump, spend, trigger, type PhaseRules, type World } from "../world.ts";
import { LAND_BIG, sizeOf } from "./climb-plan.ts";

const GAIN = 30; // metres per screen height
export const DRIFT_EVERY = 12;
const FIRST_DRIFT = 9; // who brought the wrong things waits
/** The rocket meets shots of its own on this line, in front of it. */
const LAND_Z = -2.5;
const OTHERS: Found[] = ["land", "star", "ornament", "wheel"];

export type Arena = { across: Across; drift: number; count: number; moving: Map<number, { vel: V3; age: number; y: number }>; talk: number };
export const arena = (w: World) => w.own.arena as Arena;

export const bossIntro: PhaseRules = {
  enter(w) {
    const s = w.s, r = s.rocket;
    s.things = []; s.fires = []; s.opening = null; s.shots = [];
    s.hearts = s.maxHearts; s.tank = 1; r.safe = 0;
    r.pos = [0, -1, 0]; r.up = [0, 1, 0]; r.nose = [0, 0, -1]; r.view = undefined;
    w.own.arena = { across: { x: 0, y: -1, vx: 0, vy: 0 }, drift: FIRST_DRIFT, count: 0, moving: new Map(), talk: 0 } satisfies Arena;
    s.boss = w.rules.boss.start(w);
  },
  step(w, input) {
    move(w, input);
    aim(w, input);
    w.s.boss!.t += STEP;
    w.rules.boss.intro(w, w.s.t);
    if (w.s.t >= w.rules.boss.introTime || (input.launch && w.s.t > 0.6)) go(w, "boss");
  },
};

export const boss: PhaseRules = {
  enter(w) { w.s.boss!.t = 1e9; }, // the reveal is over: the boss file starts its first act
  step(w, input) {
    const s = w.s, a = arena(w);
    move(w, input);
    a.talk = Math.max(0, a.talk - STEP);
    s.boss!.t += STEP;
    w.rules.boss.step(w, input);
    if (w.next) return;
    aim(w, input);
    fire(w, input);
    drift(w, a);
  },
};

export const bossOut: PhaseRules = {
  enter(w) { w.s.shots = []; w.s.rocket.safe = 0; w.s.boss!.t = 0; w.events.push({ e: "bossDone" }); },
  step(w, input) {
    move(w, input);
    w.s.boss!.t += STEP;
    w.rules.boss.out(w, w.s.t);
    if (w.s.t >= w.rules.boss.outTime || (input.launch && w.s.t > 1)) { w.s.boss = null; w.s.things = []; go(w, "presents"); }
  },
};
/** The boss file calls this when the last stage is done. */
export const beaten = (w: World) => go(w, "bossOut");

function move(w: World, input: Input) {
  const a = arena(w).across, r = w.s.rocket;
  steerAcross(a, input, GAIN, ARENA_X, ARENA_Y, 26);
  r.pos = [a.x, a.y, 0];
  // The nose leads into the turn, and looks a little at the boss.
  const b = w.s.boss!.pos;
  r.nose = norm([a.vx * 0.02 + clamp((b[0] - a.x) * 0.05, -0.25, 0.25), a.vy * 0.02 + clamp((b[1] - a.y) * 0.04, -0.2, 0.2), -1]);
  r.up = norm([0, 1, r.nose[1]]);
  r.bank += (clamp(a.vx / 16, -1, 1) - r.bank) * ease(9, STEP);
  r.speed = Math.hypot(a.vx, a.vy);
}

/** The light pull toward the boss: how far to the side it still helps. */
const PULL_X = 1.4, PULL_Y = 1.8;
function target(w: World): { to: V3; on: boolean } {
  const b = w.s.boss!, r = w.s.rocket, [hw, hh] = w.rules.boss.size;
  const dx = b.pos[0] - r.pos[0], dy = b.pos[1] - r.pos[1];
  const on = Math.abs(dx) < hw + PULL_X && Math.abs(dy) < hh + PULL_Y && b.pos[2] < -0.5;
  return on ? { to: b.pos, on } : { to: [r.pos[0] + clamp(dx, -1, 1), r.pos[1] + clamp(dy, -1, 1), -16], on };
}

function aim(w: World, input: Input) {
  const s = w.s, r = s.rocket, power = pump(w, input, false), { to, on } = target(w);
  const flame = input.fire && !input.water;
  s.jet = {
    on: input.water || flame, pressure: flame ? 1 : s.jet.pressure, kind: flame ? "fire" : "water",
    from: [r.pos[0] + r.nose[0] * 1.1, r.pos[1] + r.nose[1] * 1.1, -1.1], to, hit: on ? [0, 0, 1] : null, aim: to, aimOn: on,
  };
  const strength = flame ? 1 : power;
  if (!on || strength < 0.3 || s.phase !== "boss") return;
  const said = w.rules.boss.spray(w, flame ? "fire" : "water", strength), a = arena(w);
  if (said === "wash") w.events.push({ e: "wash" });
  if (said === "wrong" && a.talk === 0) { a.talk = 1.6; w.events.push({ e: "bossWrong", tool: flame ? "fire" : "water", pos: to }); }
}

function fire(w: World, input: Input) {
  const s = w.s, r = s.rocket, i = trigger(w, input), rules = w.rules.boss;
  if (i >= 0) {
    const kind = s.slots[i]!.kind, from: V3 = [r.pos[0], r.pos[1], -1.3], v = SHOT_SPEED[kind];
    spend(w, i);
    const to = kind === "land" ? ([r.pos[0], r.pos[1], -16] as V3) : target(w).to;
    const d = norm([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
    s.shots.push({ id: w.nextId++, kind, pos: from, vel: [d[0] * v, d[1] * v, d[2] * v], mine: true });
    w.events.push({ e: "shoot", tool: kind, pos: r.pos });
  }
  const [hw, hh] = rules.size, gone = new Set<number>();
  for (const b of s.shots) {
    b.pos = [b.pos[0] + b.vel[0] * STEP, b.pos[1] + b.vel[1] * STEP, b.pos[2] + b.vel[2] * STEP];
    if (!b.mine) continue; // the boss file moves and judges its own shots
    if (b.kind === "land" && b.pos[2] < LAND_Z) { gone.add(b.id); rules.placed?.(w, [b.pos[0], b.pos[1], LAND_Z]); continue; }
    const at = s.boss!.pos;
    if (Math.abs(b.pos[0] - at[0]) < hw + 0.7 && Math.abs(b.pos[1] - at[1]) < hh + 0.7 && Math.abs(b.pos[2] - at[2]) < 1.6) {
      const said = rules.hit(w, b.kind as Found, b.pos);
      if (said === "none") continue;
      gone.add(b.id);
      if (said === "hurt") w.events.push({ e: "bossHit", tool: b.kind as Found, stage: s.boss!.stage, pos: b.pos });
      else w.events.push({ e: "bossWrong", tool: b.kind as Found, pos: b.pos });
      if (w.next) break;
    }
    if (b.pos[2] < -40) gone.add(b.id);
  }
  if (gone.size) s.shots = s.shots.filter((b) => !gone.has(b.id));
}

/** The needed thing drifts by when the player has none. So a wrong choice costs time and never blocks the win. */
function drift(w: World, a: Arena) {
  const s = w.s, need = w.rules.needs;
  a.drift -= STEP;
  if (a.drift <= 0 && a.moving.size < 2) {
    a.drift = DRIFT_EVERY;
    const kind = holds(w, need) ? OTHERS[a.count++ % OTHERS.length] : need;
    const side = s.rocket.pos[0] > 0 ? -1 : 1, y = w.rnd.range(-2.5, 2.5);
    const t = addThing(w, kind, [side * (ARENA_X + 3), y, 0], sizeOf(kind));
    a.moving.set(t.id, { vel: [-side * 2.2, 0, 0], age: 0, y });
  }
  for (const t of s.things) {
    const m = a.moving.get(t.id);
    if (!m) continue;
    m.age += STEP;
    t.pos = [t.pos[0] + m.vel[0] * STEP, m.y + Math.sin(m.age * 1.3) * 0.7, t.pos[2] + m.vel[2] * STEP];
    if (Math.abs(t.pos[0]) > ARENA_X + 5) { forget(w, a, t); continue; }
    if (m.age < 0.6 || dist(t.pos, s.rocket.pos) > w.tune.pick + t.r * 0.7) continue;
    forget(w, a, t);
    w.events.push({ e: "pickup", kind: t.kind, pos: t.pos });
    const lost = carry(w, t.kind as Found);
    if (lost) {
      // It floats off to the nearer side while there is room, else to the other one. So it can always be caught again.
      const x = s.rocket.pos[0], near = x > 0 ? 1 : -1, side = Math.abs(x) + 5 < ARENA_X ? near : -near, o = addThing(w, lost, [s.rocket.pos[0] + side * 3, s.rocket.pos[1], 0], sizeOf(lost));
      a.moving.set(o.id, { vel: [side * 2.4, 0, 0], age: 0, y: s.rocket.pos[1] });
    }
  }
}
function forget(w: World, a: Arena, t: Thing) { drop(w, t); a.moving.delete(t.id); }

export const isBigLand = (t: Thing) => t.kind === "land" && t.skin === LAND_BIG;
