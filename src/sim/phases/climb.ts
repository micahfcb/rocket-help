/** The launch and the climb: steer across the path, collect, choose a side at the forks. */
import type { Fire, Found, Input, Thing, V3 } from "../../contract.ts";
import { CLIMB_X, CLIMB_Z, STEP } from "../../contract.ts";
import { clamp, clamp01, dist, ease, norm, toward } from "../math.ts";
import { fresh, met, miss, slower, type Patience } from "../patience.ts";
import { steerAcross, type Across } from "../steer.ts";
import { CARRIES, STREAM_LONG, STREAM_R, rideStreams } from "../streams.ts";
import { BESIDE, BOOST, CLIMB_GAIN, CLIMB_SPEED, EMBER, EMBER_AHEAD, EMBER_STAY, HOLD_R, LIFT_TIME, RING_BEST, RING_TIME, SHOT_SPEED, SPRINKLES_PER_BOOST } from "../tuning.ts";
import { addThing, carry, drop, fillHold, full, go, hurt, pump, spend, trigger, type PhaseRules, type World } from "../world.ts";
import { LAND_BIG, layout, planClimb, sizeOf, type Planned } from "./climb-plan.ts";

const LIFT_UP = 16; // metres per second, each second
/** Where the climb begins: the height after LIFT_TIME. */
const LIFT_HIGH = CLIMB_SPEED * (LIFT_TIME - CLIMB_SPEED / LIFT_UP / 2);
const VIEW = 120; // things exist from this far ahead
const MELT = 0.7; // seconds of flame until a chunk of ice opens
const FEATHER_STAY = 4;
/** The lamp flies this far ahead and its glass ball this far. The beam wanders for LAMP_TIME, and is back at the lamp after LAMP_BACK. Whoever flies under the ball (UNDER) gets it, and another one floats in for the lamp. */
const LAMP_AHEAD = 13, GLASS_AHEAD = 7, UNDER = 1.3, LAMP_TIME = 4.2, LAMP_BACK = 0.5;
/** The hungry shell flies this far ahead and snaps once in SNAP. The land floats in at the end of SNAP_TIME, and both stay a while. */
const SNAP_AHEAD = 10, SNAP = 1.1, SNAP_TIME = 4.4, SNAP_REST = 1.8;
const LUMP_STAY = 9;
/** The three balls of earth fly ahead for so long. The carrot begins to wiggle after SPROUT_WAIT, and pops after SPROUT_SHAKE more. Who is nearer to its side than UNDER_IT gets sprinkles too. */
const SPROUT_STAY = 5.4, SPROUT_WAIT = 0.8, SPROUT_SHAKE = 3.2, UNDER_IT = 2.4;
/** The row of race cars crosses the way so much farther ahead than its traffic light, this fast, and it is so wide on each side of the middle. */
const ROW_AHEAD = 3.5, ROW_SPEED = 6, ROW_WIDE = 10.4;
/** A buoy, or a floating traffic light, flies ahead for so long, or until this long after its light. This much water lights it. */
const BUOY_STAY = 8, LIT_STAY = 1.8, LIGHTS = 0.4;
const ICE_STAY = 7; // seconds that the first chunk of ice flies ahead
const FOUND: Record<string, true> = { wheel: true, star: true, ornament: true, land: true };

type Launch = { up: boolean; lift: number };
export const launch: PhaseRules = {
  enter(w) {
    w.s.launchRing = 0; w.s.launchBest = RING_BEST;
    w.own.launch = { up: true, lift: -1 } satisfies Launch;
    // The first things already float over the rocket while it waits.
    prepare(w, LIFT_HIGH); appear(w);
  },
  step(w, input) {
    const s = w.s, l = w.own.launch as Launch;
    if (l.lift < 0) {
      if (input.launch) {
        // The ring fills, and swings back slowly when nobody lets go.
        s.launchRing = clamp01(s.launchRing + (l.up ? STEP / RING_TIME : -STEP / (RING_TIME * 1.5)));
        if (s.launchRing === 1) l.up = false;
        if (s.launchRing === 0) l.up = true;
      } else if (s.launchRing > 0.02) {
        const good = clamp01(1 - Math.max(0, Math.abs(s.launchRing - RING_BEST) - 0.05) / 0.45);
        l.lift = 0;
        s.boost = good > 0.8 ? 3 : 0;
        w.events.push({ e: "launch", good });
      }
      return;
    }
    l.lift += STEP;
    s.rocket.speed = toward(s.rocket.speed, CLIMB_SPEED, STEP * LIFT_UP);
    s.rocket.pos = [0, s.rocket.pos[1] + s.rocket.speed * STEP, 0];
    appear(w);
    for (const t of s.things) meet(w, w.own.climb as Climb, t);
    if (l.lift >= LIFT_TIME) go(w, "climb");
  },
};

type Motion = { base: V3; age: number; vel: V3; wait: number; gone: boolean; drip: number; /** Seconds beside a rocket with full slots, and where it floats then. */ beside: number; x: number; /** A chunk of ice that flies ahead: seconds left. */ stay: number; /** A buoy: what its fog hides. A thing that came out of the fog: it floats to the rocket. */ hides?: Found; comes?: boolean; /** It does not hurry. */ late?: boolean; /** So many times as long as usual it stays. */ slow?: number };
type Climb = { plan: Planned[]; start: number; length: number; across: Across; slow: number; move: Map<number, Motion>; embers: Map<number, { base: V3; near: number }>; /** For whoever has let two buoys or lights go, the next one stays longer. */ pace: Patience };

export const climb: PhaseRules = {
  enter(w) { if (!w.own.climb) prepare(w, w.s.rocket.pos[1]); },
  step(w, input) {
    const s = w.s, c = w.own.climb as Climb, r = s.rocket;
    const g = s.goal && s.goal.pos[1] < r.pos[1] - 0.5 && s.goal.kind !== "spot" ? (s.goal = null) : s.goal, ice = ((s.tip === "melt" && input.fire && !input.water) || ((s.tip === "wax" || s.tip === "beam" || s.tip === "signal" || s.tip === "mirror") && g?.kind !== "melt" && (input.fire || input.water) && !s.fires.some((f) => f.size > 0 && f.pos[1] > r.pos[1] && f.pos[1] < r.pos[1] + 15))) && !input.at ? chunkFor(s.things, r.pos) : null, carried = s.streams ? rideStreams(w, input) : null, to = input.at ?? ice?.pos ?? g?.pos ?? carried;
    steerAcross(c.across, input, CLIMB_GAIN, CLIMB_X, CLIMB_Z, 30, to ? [to[0], to[2]] : null);
    if (g?.kind === "spot" && g.t > 0.8) s.goal = null;
    s.boost = Math.max(0, (s.boost ?? 0) - STEP);
    c.slow = Math.max(0, c.slow - STEP);
    const want = CLIMB_SPEED * (s.boost > 0 ? 1 + BOOST : 1) * (c.slow > 0 ? 0.55 : 1) * (carried ? 1 + CARRIES : 1);
    r.speed += (want - r.speed) * ease(4, STEP);
    const y = r.pos[1] + r.speed * STEP;
    r.pos = [c.across.x, y, c.across.y];
    r.nose = norm([c.across.vx * 0.022, 1, c.across.vy * 0.022]);
    r.up = norm([0, -r.nose[2], 1]);
    r.bank += (clamp(c.across.vx / 16, -1, 1) - r.bank) * ease(9, STEP);
    s.climb = clamp01((y - c.start) / c.length);

    appear(w);
    embers(w, c);
    spray(w, c, input);
    shoot(w, input);
    for (const t of s.things) meet(w, c, t);
    warnOf(w, c);
    if (s.climb >= 1) { s.things = []; s.fires = []; s.streams = undefined; go(w, "arrive"); }
  },
};

function prepare(w: World, start: number) {
  const { beats, flip } = layout(w.rules, w.s.setup.losses), plan = planClimb(beats, w.rnd, flip);
  w.own.climb = { plan, start, length: w.tune.climbTime * CLIMB_SPEED, slow: 0, move: new Map(), embers: new Map(), across: { x: 0, y: 0, vx: 0, vy: 0 }, pace: fresh() } satisfies Climb;
}
/** The sleepy monster: the rocket must have this many seconds before it, also with a boost and in a stream of leaves. So near beside it the way leads into it, and so far it does not any more. */
const WAKES = 2.6, IN_WAY = 3.4, CLEAR = 4.6;
/** The monster wakes up and the picture says "Fly around it", as long as the rocket flies straight at it. This is stronger than every other picture. */
function warnOf(w: World, c: Climb) {
  const s = w.s, r = s.rocket, was = s.tip === "wake", fast = CLIMB_SPEED * (1 + BOOST) * (s.streams ? 1 + CARRIES : 1);
  const on = s.things.some((t) => { const dy = t.pos[1] - r.pos[1]; return t.kind === "monster" && !c.move.get(t.id)!.gone && dy > 0 && dy < fast * WAKES + t.r + 1 && Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]) < (was ? CLEAR : IN_WAY); });
  if (on) s.tip = "wake"; else if (was) s.tip = null;
}
/** Puts the planned things in the sky as the rocket comes near. */
function appear(w: World) {
  const c = w.own.climb as Climb;
  while (c.plan.length && c.plan[0].y + c.start < w.s.rocket.pos[1] + VIEW) {
    const p = c.plan.shift()!;
    if (p.ember) {
      const pos: V3 = [p.x, p.y + c.start, p.z], f: Fire = { id: w.nextId++, pos, normal: [0, 0.42, 0.908], size: EMBER, wet: 0, miss: 0, adrift: true, ...(p.rainbow && { rainbow: true }) };
      w.s.fires = [...w.s.fires, f]; c.embers.set(f.id, { base: pos, near: 0 });
      continue;
    }
    if (p.stream !== undefined) { w.s.streams = [...(w.s.streams ?? []), { id: w.nextId++, from: [p.x, p.y + c.start, 0], to: [p.stream, p.y + c.start + STREAM_LONG, 0], wide: STREAM_R, in: 0 }]; continue; }
    const t = addThing(w, p.kind, [p.x, p.y + c.start, p.z], p.r, p.skin);
    float(w, c, t);
    if (hasLamp(t)) t.lit = 0;
    if (p.stay) c.move.get(t.id)!.stay = p.kind === "waxlump" ? LUMP_STAY : hasLamp(p) || p.kind === "racecar" ? BUOY_STAY : p.kind === "sprout" ? SPROUT_STAY : ICE_STAY;
    if (p.hides) c.move.get(t.id)!.hides = p.hides;
    if (p.kind === "lamp" || (p.glass && p.kind === "ornament")) Object.assign(c.move.get(t.id)!, { stay: LAMP_TIME + LAMP_BACK, x: t.pos[0] } satisfies Partial<Motion>);
    if (p.kind === "snapper" || (p.glass && p.kind === "landbite")) c.move.get(t.id)!.stay = SNAP_TIME + SNAP_REST;
  }
}

const hasLamp = (t: { kind: Thing["kind"] }) => t.kind === "buoy" || t.kind === "signal" || t.kind === "mirrorball";
/** So fast the smoke of the real ball comes: it can be seen from the first moment. */
const SMOKES = 0.4;
const float = (_w: World, c: Climb, t: Thing, vel: V3 = [0, 0, 0], wait = 0) =>
  c.move.set(t.id, { base: t.pos, age: 0, vel, wait, gone: false, drip: 0, beside: 0, x: 0, stay: 0 });

/** The burning lump waits until the rocket is near, flies ahead for a while, and leaves. */
function embers(w: World, c: Climb) {
  const s = w.s, r = s.rocket;
  for (const f of s.fires) {
    const m = c.embers.get(f.id)!, dy = m.base[1] - r.pos[1];
    f.wet = toward(f.wet, 0, STEP * 4);
    if (f.size > 0 && dy < EMBER_AHEAD + 1) {
      m.near += STEP;
      const up = m.near < EMBER_STAY ? r.speed + (EMBER_AHEAD - dy) * 1.5 : 34;
      m.base = [m.base[0], m.base[1] + up * STEP, m.base[2]];
    }
    f.pos = [m.base[0] + Math.sin(m.near * 1.1) * 0.8, m.base[1], m.base[2]];
  }
  if (s.fires.some((f) => f.pos[1] < r.pos[1] - 14 || f.pos[1] > r.pos[1] + VIEW + 20)) s.fires = s.fires.filter((f) => f.pos[1] > r.pos[1] - 14 && f.pos[1] < r.pos[1] + VIEW + 20);
}

/** Moves one floating thing, and handles what happens when the rocket is near. */
function meet(w: World, c: Climb, t: Thing) {
  const s = w.s, r = s.rocket, m = c.move.get(t.id)!;
  m.age += STEP; m.wait -= STEP;
  const dy = t.pos[1] - r.pos[1];
  if (dy < -14 || Math.abs(t.pos[0]) > 16) { drop(w, t); c.move.delete(t.id); return; }

  if (t.kind === "racecar" && t.skin === 1) { row(w, c, t, m, dy); return; }
  if (t.kind === "racecar" && !m.gone) {
    // It starts when the rocket comes near, keeps ahead for a while, and loses sprinkles on the way.
    if (dy < 26) t.alert = Math.min(1, t.alert + STEP * 2);
    if (t.alert === 1) {
      m.drip += STEP;
      m.vel = [0, dy < 9 ? r.speed + 2 : r.speed * 0.95, 0];
      if (m.drip > 4.5) { m.gone = true; m.vel = [0, 34, 0]; }
      else if (Math.floor(m.drip / 0.3) !== Math.floor((m.drip - STEP) / 0.3)) float(w, c, addThing(w, "sprinkle", [t.pos[0], t.pos[1] - 2.5, t.pos[2]], sizeOf("sprinkle"), t.id % 6));
      const near = Math.abs(t.pos[0] - r.pos[0]) < 1.9 && Math.abs(t.pos[2] - r.pos[2]) < 2 && dy > 1;
      if (near && dy < 17) { if (!s.boost) w.events.push({ e: "pickup", kind: "racecar", pos: t.pos }); s.boost = Math.max(s.boost ?? 0, 0.5); }
    }
  }
  if (t.kind === "feather") {
    m.stay -= STEP; t.alert = clamp01((FEATHER_STAY - m.stay - 0.8) / 1.4);
    m.vel = m.stay > 0 ? [0, r.speed + (EMBER_AHEAD - dy) * 1.5, 0] : [Math.sign(m.base[0] || 1) * 4, 10, 0];
  } else if (t.kind === "lamp" || (t.kind === "ornament" && m.stay > 0)) {
    const ahead = t.kind === "lamp" ? LAMP_AHEAD : GLASS_AHEAD;
    if (dy < ahead + 1) { m.stay -= STEP; m.vel = [t.kind === "ornament" ? (m.x - m.base[0]) * 3 : 0, m.stay > 0 ? r.speed + (ahead - dy) * 1.5 : r.speed * 0.4, 0]; }
    if (t.kind === "lamp" && lamp(w, c, t, m)) return;
    if (t.kind === "ornament" && dy < ahead + 1 && Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]) < UNDER) letGo(w, c, t, m);
  } else if (t.kind === "snapper" || (t.kind === "landbite" && m.stay > 0)) {
    if (dy < SNAP_AHEAD + 1) { m.stay -= STEP; m.vel = [0, m.stay > 0 ? r.speed + (SNAP_AHEAD - dy) * 1.5 : r.speed + 12, 0]; }
    if (t.kind === "snapper") snap(w, c, t, m);
  } else if (t.kind === "sprout") { if (dy < EMBER_AHEAD + 1) sprout(w, c, t, m, dy);
  } else if (m.stay > 0 && dy < EMBER_AHEAD + 1) {
    if (hasLamp(t) && m.hides && t.kind !== "mirrorball") {
      if (!m.slow) m.stay *= m.slow = slower(c.pace);
      if (m.stay <= STEP) miss(c.pace);
    }
    m.stay -= STEP; s.tip = m.stay > 0 ? (t.kind === "waxlump" ? "wax" : !hasLamp(t) ? "melt" : t.kind === "mirrorball" ? (s.things.some((x) => x.kind === "mirrorball" && c.move.get(x.id)?.hides && x.lit! < 1) ? "mirror" : null) : t.lit! < 1 ? (t.kind === "buoy" ? "beam" : "signal") : null) : null;
    m.vel = m.stay > 0 ? [0, r.speed + (EMBER_AHEAD - dy) * 1.5, 0] : [Math.sign(m.base[0] || 1) * 5, 22, 0];
  }
  // The smoke of the real ball is there as soon as the ball is.
  if (t.kind === "mirrorball") t.alert = toward(t.alert, m.hides && t.lit! < 1 ? 1 : 0, STEP / SMOKES);
  if (hasLamp(t) && t.lit && t.lit < 1) t.lit = Math.max(0, t.lit - STEP * 0.5);
  if (t.kind === "parasol" && dy < 24) { t.alert = Math.min(1, t.alert + STEP / 1.2); m.vel = [Math.sign(m.base[0] || 1) * 1.6 * t.alert, 3 * t.alert, 0]; }
  if (t.kind === "puffball") {
    // It smells the rocket, breathes in, and sneezes itself away.
    if (dy < 24 && dy > 0 && !m.gone) t.alert = Math.min(1, t.alert + STEP / 1.4);
    if (t.alert === 1 && !m.gone) { m.gone = true; m.vel = [Math.sign(m.base[0] || 1) * 5, 9, 0]; w.events.push({ e: "puff", pos: t.pos }); }
    if (m.gone) { t.alert = Math.max(0, t.alert - STEP * 2); m.vel = [m.vel[0] * 0.985, m.vel[1] * 0.985, 0]; }
  }
  if (m.comes && !full(w, t.kind as Found)) m.vel = [(r.pos[0] - m.base[0]) * (m.late ? 0.8 : 2.5), m.age < 0.6 ? r.speed : r.speed * 0.55, (r.pos[2] - m.base[2]) * 2.5];
  if (t.kind === "waxlump" && t.steam) t.steam = Math.max(0, t.steam - STEP * 0.5);
  if (t.kind === "monster" && !m.gone) {
    const side = Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]);
    if (dy > 0 && dy < (s.tip === "wake" ? 70 : 26) && side < 4.2) t.alert = Math.min(1, t.alert + STEP / 1.5);
    else t.alert = Math.max(0, t.alert - STEP / 2);
  }
  m.base = [m.base[0] + m.vel[0] * STEP, m.base[1] + m.vel[1] * STEP, m.base[2] + m.vel[2] * STEP];
  const sway = t.kind === "sprinkle" ? 0.15 : t.kind === "racecar" && m.vel[1] ? 2 * Math.min(1, m.drip) : 0.45;
  t.pos = [m.base[0] + Math.sin(m.age * 0.9 + t.id) * sway, m.base[1], m.base[2] + Math.cos(m.age * 0.7 + t.id * 2) * sway * 0.6];

  const d = dist(t.pos, r.pos);
  if (m.wait > 0) return;
  if (t.kind === "sprinkle") {
    if (d < w.tune.pick) take(w, c, t);
  } else if (FOUND[t.kind] && (t.kind !== "land" || t.skin !== LAND_BIG)) {
    if (!full(w, t.kind as Found)) { if (d < w.tune.pick + t.r * 0.7) take(w, c, t); }
    else if (beside(w, m, t, dy, d)) take(w, c, t);
  } else if (t.kind === "monster") {
    if (d < t.r + 0.75 && !m.gone) {
      // The climb never takes the last heart.
      if (s.hearts > 1) hurt(w, "monster", "boss"); else w.events.push({ e: "bump", pos: t.pos });
      shoo(m, t, r.pos);
    }
  } else if (t.kind === "land" || t.kind === "icechunk" || t.kind === "waxlump") {
    if (d < t.r + 0.7) {
      w.events.push({ e: "bump", pos: t.pos });
      c.slow = 0.8;
      m.vel = [Math.sign(t.pos[0] - r.pos[0] || 1) * 5, 4, 0]; m.wait = 1.5;
    }
  }
}

/** The clue for the traffic lights: a row of race cars crosses the way, nose to tail. At red they brake, and the ones that are through leave a gap. */
function row(w: World, c: Climb, t: Thing, m: Motion, dy: number) {
  const s = w.s, near = dy < EMBER_AHEAD + ROW_AHEAD + 1, red = s.things.some((x) => x.kind === "signal" && x.lit === 1);
  if (near) m.stay -= STEP;
  if (red) t.alert = Math.min(1, t.alert + STEP * 3);
  const stops = red && m.base[0] < 0, x = m.stay > 0 ? toward(m.vel[0], stops ? 0 : red ? ROW_SPEED * 2 : ROW_SPEED, STEP * 14) : m.vel[0];
  m.vel = [x, !near ? 0 : m.stay > 0 ? s.rocket.speed + (EMBER_AHEAD + ROW_AHEAD - dy) * 1.5 : 26, 0];
  m.base = [m.base[0] + x * STEP, m.base[1] + m.vel[1] * STEP, m.base[2]];
  if (m.base[0] > ROW_WIDE && !red) m.base = [m.base[0] - 2 * ROW_WIDE, m.base[1], m.base[2]];
  t.pos = m.base;
}

/** The clue for the carrots: one of three wiggles, and it pops. Something good was under it. The two others stay shut. */
function sprout(w: World, c: Climb, t: Thing, m: Motion, dy: number) {
  const s = w.s, r = s.rocket, on = SPROUT_STAY - m.stay;
  m.stay -= STEP;
  m.vel = m.stay > 0 ? [0, r.speed + (EMBER_AHEAD - dy) * 1.5, 0] : [Math.sign(m.base[0] || 1) * 5, 16, 0];
  if (!m.hides || t.lit) return;
  if (t.alert === 0 && on > SPROUT_WAIT) w.events.push({ e: "wiggle", hole: -1, pos: t.pos });
  t.alert = clamp01((on - SPROUT_WAIT) / SPROUT_SHAKE);
  s.tip = t.alert > 0 && t.alert < 1 ? "sprout" : null;
  if (t.alert < 1) return;
  t.lit = 1; w.events.push({ e: "pop", hole: -1, pos: t.pos });
  const under = Math.abs(t.pos[0] - r.pos[0]) < UNDER_IT, gift = addThing(w, m.hides, [t.pos[0], t.pos[1] - 1.5, t.pos[2]], sizeOf(m.hides)); float(w, c, gift);
  Object.assign(c.move.get(gift.id)!, { comes: true, late: !under } satisfies Partial<Motion>);
  if (under) spill(w, c, t.pos, 7);
}

/** The buoy is lit, by a tap or by water: the fog around it melts, and what it hid floats to the rocket. Or the traffic light is red: the cars brake, and it comes through the gap. */
export function lightBuoy(w: World, id: number) {
  const c = w.own.climb as Climb, t = w.s.things.find((x) => x.id === id)!, m = c.move.get(id)!;
  t.lit = 1; w.events.push(t.kind === "buoy" ? { e: "beam", pos: t.pos } : { e: "signalRed", signal: -1, pos: t.pos });
  if (t.kind === "signal") spill(w, c, [t.pos[0] * 0.5, t.pos[1], t.pos[2]], 5);
  const kind = m.hides!; m.hides = undefined; m.stay = Math.min(m.stay, LIT_STAY); met(c.pace);
  const gift = addThing(w, kind, [t.pos[0], t.pos[1] - 1.5, t.pos[2]], sizeOf(kind)); float(w, c, gift); c.move.get(gift.id)!.comes = true;
}

/** A mirror ball opens, by a tap, water or flame. In the real one is what it hid, and the others go away. In a wrong one are only sprinkles, and it goes dark. */
export function openBall(w: World, id: number) {
  const c = w.own.climb as Climb, s = w.s, t = s.things.find((x) => x.id === id)!, m = c.move.get(id)!, right = !!m.hides;
  t.lit = 1; w.events.push({ e: "ball", right, pos: t.pos });
  if (!right) { spill(w, c, t.pos, 3); return; }
  const kind = m.hides!; m.hides = undefined; s.tip = null;
  for (const x of s.things) if (x.kind === "mirrorball") { const n = c.move.get(x.id)!; if (Math.abs(x.pos[1] - t.pos[1]) < 3) n.stay = Math.min(n.stay, LIT_STAY); }
  const gift = addThing(w, kind, [t.pos[0], t.pos[1] - 1.5, t.pos[2]], sizeOf(kind)); float(w, c, gift); c.move.get(gift.id)!.comes = true;
}

/** Somebody wants the glass ball of the lamp: it comes down to the rocket. For the lamp another one floats in from the side. Just before the beam comes back it stays, and is free a moment later. */
function letGo(w: World, c: Climb, t: Thing, m: Motion) {
  const s = w.s, r = s.rocket, lamp = s.things.find((x) => x.kind === "lamp"), left = lamp ? c.move.get(lamp.id)!.stay : 0;
  if (lamp && left < LAMP_BACK + 1) return;
  m.stay = 0; m.vel = [0, r.speed * 0.4, 0];
  if (!lamp) return;
  const side = Math.sign(lamp.pos[0]) || 1, beyond = r.pos[0] * side < -1, to = beyond ? side * 0.6 : -side * 4.6;
  const ball = addThing(w, "ornament", [(beyond ? side : -side) * 14, t.pos[1], 0], t.r, 1); float(w, c, ball);
  Object.assign(c.move.get(ball.id)!, { stay: left, x: to } satisfies Partial<Motion>);
}

/** The clue for the hose: the beam of the lamp wanders over the sky to the glass ball, comes back, and the lamp bursts into sprinkles. True when it is gone. It hurts nobody. */
function lamp(w: World, c: Climb, t: Thing, m: Motion): boolean {
  const s = w.s, ball = s.things.find((x) => x.kind === "ornament" && c.move.get(x.id)?.stay && c.move.get(x.id)!.stay > 0), on = LAMP_TIME + LAMP_BACK - m.stay;
  if (on <= 0) return false;
  if (!ball || m.stay <= 0) {
    drop(w, t); c.move.delete(t.id);
    if (ball) letGo(w, c, ball, c.move.get(ball.id)!);
    w.events.push({ e: "cut", pos: t.pos }); spill(w, c, t.pos, 7);
    return true;
  }
  // From its own side over the middle, twice almost, and then to the ball.
  const side = Math.sign(t.pos[0]) || 1, k = clamp01(on / LAMP_TIME), was = t.aim, wide = Math.cos(k * Math.PI * 2.5) * (1 - k), low = ball.pos[1] - 1.5 * (1 - k);
  t.aim = k < 1 ? [ball.pos[0] + side * (3 + 2.2 * wide) * (1 - k ** 3), low, ball.pos[2]] : ball.pos;
  t.alert = clamp01(on / 0.4);
  if (k === 1 && was && m.stay > LAMP_BACK - STEP * 1.5) w.events.push({ e: "bent", pos: ball.pos });
  return false;
}

/** The clue for the teeth: the shell snaps at nothing. Then a piece of a street floats into it, and it cannot close any more. Sprinkles were inside. It hurts nobody. Nobody can take this piece, so it is no `land` and nothing points at it. */
function snap(w: World, c: Climb, t: Thing, m: Motion) {
  const s = w.s, on = SNAP_TIME + SNAP_REST - m.stay, stone = s.things.find((x) => x.kind === "landbite" && (c.move.get(x.id)?.stay ?? 0) > 0);
  if (on <= 0) { t.alert = 0.2; return; }
  if (!stone) { t.alert = 1; return; }
  const p = c.move.get(stone.id)!, k = clamp01((on - SNAP_TIME + 1.2) / 1.2), u = (on % SNAP) / SNAP;
  if (k > 0) p.base = [p.base[0] + (m.base[0] - p.base[0]) * k * k, p.base[1] + (m.base[1] - p.base[1]) * k * k, p.base[2] + (m.base[2] - p.base[2]) * k * k];
  // It opens slowly and shuts at once. For the land it opens wide.
  t.alert = on > SNAP_TIME - 0.6 ? Math.min(1, t.alert + STEP * 4) : u < 0.75 ? 0.1 + 0.9 * (u / 0.75) : Math.max(0, 1 - (u - 0.75) * 12);
  if (on >= SNAP_TIME && on - STEP < SNAP_TIME) {
    w.events.push({ e: "jam", pos: t.pos }); spill(w, c, [t.pos[0], t.pos[1] - 2, t.pos[2]], 7);
  }
}

/** All slots are full: the thing floats beside the rocket for a while. Who flies to it and stays a moment swaps it in. Nobody does that by accident. */
function beside(w: World, m: Motion, t: Thing, dy: number, d: number): boolean {
  const s = w.s, r = s.rocket, off = t.pos[0] - r.pos[0];
  if (m.beside === 0) {
    if (dy > 9 || dy < 0 || Math.abs(off) > 6) return false;
    // It makes room, except for somebody who has asked for it.
    const asked = s.goal?.kind === "thing" && s.goal.id === t.id, side = Math.abs(r.pos[0]) > CLIMB_X - 3.6 ? -Math.sign(r.pos[0]) : Math.sign(off) || 1;
    m.x = asked || Math.abs(off) > 3.4 ? m.base[0] : r.pos[0] + side * 3.6;
  }
  m.beside += STEP;
  const stays = m.beside < BESIDE;
  m.vel = stays ? [(m.x - m.base[0]) * 5, r.speed + (r.pos[1] + 1.2 - m.base[1]) * 3, 0] : [0, 0, 0];
  return fillHold(t, stays && d < HOLD_R);
}

function shoo(m: Motion, t: Thing, from: V3) {
  m.gone = true; t.alert = 1;
  m.vel = [Math.sign(t.pos[0] - from[0] || t.pos[0] || 1) * 7, 9, 0];
}

function take(w: World, c: Climb, t: Thing) {
  const s = w.s;
  drop(w, t); c.move.delete(t.id);
  w.events.push({ e: "pickup", kind: t.kind, pos: t.pos });
  if (t.kind === "sprinkle") {
    s.sprinkles = (s.sprinkles ?? 0) + 1;
    if (s.sprinkles % SPRINKLES_PER_BOOST === 0) s.boost = Math.max(s.boost ?? 0, 2);
    return;
  }
  const lost = carry(w, t.kind as Found);
  // The old thing floats off to the side. It was a choice, and it cannot be caught again.
  if (lost) float(w, c, addThing(w, lost, [s.rocket.pos[0] + (s.rocket.pos[0] > 0 ? -2.5 : 2.5), s.rocket.pos[1] + 1, s.rocket.pos[2]], sizeOf(lost)), [s.rocket.pos[0] > 0 ? -9 : 9, 16, 0], 99);
}

function spray(w: World, c: Climb, input: Input) {
  const s = w.s, r = s.rocket, power = pump(w, input, false);
  const from: V3 = [r.pos[0], r.pos[1] + 1.1, r.pos[2]];
  let to: V3 = [r.pos[0] + r.nose[0] * 14, r.pos[1] + 13, r.pos[2] + r.nose[2] * 14];
  let aimed: Thing | null = null;
  const ember = s.fires.find((f) => { const dy = f.pos[1] - r.pos[1]; return f.size > 0 && dy > 0 && dy < 15 && Math.hypot(f.pos[0] - r.pos[0], f.pos[2] - r.pos[2]) < 4.2; });
  for (const t of s.things) {
    const dy = t.pos[1] - r.pos[1];
    if (t.kind === "monster" && dy > 0 && dy < 14 && Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]) < 3.4) aimed = t;
  }
  // Flame opens a chunk of ice. Water does nothing to it.
  const flame = input.fire && !input.water;
  if ((flame || (input.water && !ember)) && !aimed) aimed = s.things.find((t) => ((flame ? t.kind === "icechunk" || t.kind === "waxlump" : t.kind === "waxlump") || (hasLamp(t) && t.lit! < 1)) && t.pos[1] - r.pos[1] > 0 && t.pos[1] - r.pos[1] < 15 && Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]) < 3.4) ?? null;
  if (aimed) to = aimed.pos; else if (ember) to = ember.pos;
  s.jet = { on: input.water || input.fire, pressure: input.water ? s.jet.pressure : input.fire ? 1 : s.jet.pressure, from, to, hit: aimed || ember ? [0, -1, 0] : null, kind: input.water || !input.fire ? "water" : "fire", aim: to, aimOn: !!aimed || !!ember };
  if (ember && !aimed && power > 0.3) quench(w, c, ember, power);
  if (aimed && hasLamp(aimed)) { if (flame || power > 0.3) { aimed.lit = Math.min(1, aimed.lit! + STEP / LIGHTS); if (aimed.lit === 1) { if (aimed.kind === "mirrorball") openBall(w, aimed.id); else lightBuoy(w, aimed.id); } } }
  else if (aimed?.kind === "waxlump" && !flame) { if (aimed.skin === 1 && power > 0.3) aimed.steam = Math.min(1, (aimed.steam ?? 0) + STEP * 3); }
  else if (aimed?.kind === "icechunk" || aimed?.kind === "waxlump") {
    aimed.alert = Math.min(1, aimed.alert + STEP / MELT);
    if (aimed.alert === 1) open(w, c, aimed);
  } else if (aimed && (power > 0.3 || (input.fire && !input.water))) {
    const m = c.move.get(aimed.id)!;
    // A wet monster sneezes and drifts off. The star behind it is free.
    if (!m.gone) { shoo(m, aimed, r.pos); w.events.push({ e: "bump", pos: aimed.pos }); }
  }
}

/** Water on the burning lump. Sprinkles are the thanks. */
function quench(w: World, c: Climb, f: Fire, power: number) {
  const was = f.size;
  f.size = Math.max(0, f.size - (power * STEP * EMBER) / 0.8); f.wet = 1;
  if (f.size === 0) { w.events.push({ e: "fireOut", id: f.id, pos: f.pos, last: false }); spill(w, c, f.pos, 8); if (f.rainbow) feather(w, c, f.pos); }
  else if (Math.ceil(f.size) < Math.ceil(was)) w.events.push({ e: "fireSmaller", id: f.id, pos: f.pos });
}

/** The clue: a dark feather flies ahead for a while and turns white, because it is wet. */
function feather(w: World, c: Climb, at: V3) {
  const t = addThing(w, "feather", at, sizeOf("feather"));
  float(w, c, t); c.move.get(t.id)!.stay = FEATHER_STAY;
}

/** The chunk of ice that the held flame means, or the lump of wax: the one that steams, or else the nearest. */
const chunkFor = (things: Thing[], r: V3) => things.filter((t) => (t.kind === "icechunk" || t.kind === "waxlump" || (hasLamp(t) && t.lit! < 1)) && t.pos[1] > r[1]).sort((a, b) => (b.steam ? 1 : 0) - (a.steam ? 1 : 0) || (a.kind === "waxlump" || a.kind === "mirrorball" ? Math.abs(a.pos[0] - r[0]) - Math.abs(b.pos[0] - r[0]) : 0))[0];
/** Sprinkles were inside. */
function open(w: World, c: Climb, t: Thing) {
  if (c.move.get(t.id)!.stay > 0) w.s.tip = null;
  drop(w, t); c.move.delete(t.id);
  if (t.kind === "waxlump") {
    const hot = t.skin === 1;
    w.events.push({ e: "lid", lid: -1, who: hot ? -1 : 0, pos: t.pos });
    if (hot) { const f: Fire = { id: w.nextId++, pos: t.pos, normal: [0, 0.42, 0.908], size: EMBER * 0.75, wet: 0, miss: 0, adrift: true }; w.s.fires = [...w.s.fires, f]; c.embers.set(f.id, { base: t.pos, near: 0 }); return; }
  } else w.events.push({ e: "cut", pos: t.pos });
  spill(w, c, t.pos, 6);
}
function spill(w: World, c: Climb, at: V3, count: number) {
  for (let n = 0; n < count; n++) float(w, c, addThing(w, "sprinkle", [at[0] + Math.cos(n * 1.26), at[1] + n * 0.8, at[2] + Math.sin(n * 1.26)], sizeOf("sprinkle"), n % 6), [0, 5, 0]);
}

function shoot(w: World, input: Input) {
  const s = w.s, r = s.rocket, i = trigger(w, input);
  if (i >= 0) {
    const kind = s.slots[i]!.kind;
    spend(w, i);
    const v = SHOT_SPEED[kind] + r.speed;
    s.shots.push({ id: w.nextId++, kind, pos: [r.pos[0], r.pos[1] + 1.4, r.pos[2]], vel: [r.nose[0] * v, v, r.nose[2] * v], mine: true });
    w.events.push({ e: "shoot", tool: kind, pos: r.pos });
  }
  const c = w.own.climb as Climb;
  for (const b of s.shots) {
    b.pos = [b.pos[0] + b.vel[0] * STEP, b.pos[1] + b.vel[1] * STEP, b.pos[2] + b.vel[2] * STEP];
    for (const t of s.things) {
      if (t.kind !== "monster" && t.kind !== "icechunk" && t.kind !== "waxlump" && !(t.kind === "plant" && t.alert < 1) && !(t.kind === "land" && t.skin === LAND_BIG)) continue;
      if (dist(t.pos, b.pos) > t.r + 0.9) continue;
      b.vel = [0, -1e4, 0]; // gone in this step
      w.events.push({ e: "bump", pos: t.pos });
      if (t.kind === "plant") {
        // A star goes through a stalk, and the sprinkles of its blossom fall out. Other things only shake it.
        if (b.kind === "star") { t.alert = 1; w.events.push({ e: "cut", pos: t.pos }); spill(w, c, t.pos, 7); }
      } else if (t.kind === "monster") shoo(c.move.get(t.id)!, t, r.pos);
      else if (t.kind === "waxlump") { t.alert = Math.min(1, t.alert + (b.kind === "wheel" ? 1 : 0.5)); if (t.alert === 1) open(w, c, t); }
      else if (b.kind === "wheel") {
        // The wheel cracks hard things. Sprinkles were inside.
        drop(w, t); c.move.delete(t.id);
        spill(w, c, t.pos, 5);
      }
      break;
    }
  }
  s.shots = s.shots.filter((b) => b.vel[1] > 0 && b.pos[1] < r.pos[1] + 70);
}
