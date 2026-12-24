/**
 * Pink tree, the last fire: inside a mirror ball. It is the phase "inside" without a tunnel, and nothing can hurt here.
 * Three flames along the wall. One is real: it stands before the wall, smokes, and throws a warm light on the floor. Two are pictures in the glass (mirrors.ts).
 * At half size the ball turns once, and all three change places. Water works all the time, and a held button stays on the real one.
 * At the end the ball opens like a flower, and the rocket flies up along the tree.
 */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, caveZ } from "../cave.ts";
import { clamp01, ease, mix, norm, smooth, tangent } from "../math.ts";
import { MIRROR_HIGH, freshMirrors, mirrorsOutside, stepMirrors } from "../mirrors.ts";
import type { Touch } from "../spray.ts";
import { go, type World } from "../world.ts";

/** The rocket begins this far behind the middle: all three flames are in the picture. */
const START = 5;
/** Whoever does nothing for so many seconds floats back there, this fast, in metres per second. So all three are in the picture again. */
const RESTS = 0.8, BACK = 5;
/** Seconds that the ball turns. */
const TURN = 2.5;
/** A picture that goes the long way around the room is dark on the way. */
const DARK = [0.12, 0.88];
/** The end, in seconds: the ball opens, and the rocket flies on. */
const OPENS = 0.5, OPEN_TIME = 1.2, RISES = 1.4, LEAVES = 3.4;

type Own = { /** The place of the real fire, and of the two pictures. */ at: [number, number, number]; t: number; /** Not yet, now, done. */ act: 0 | 1 | 2; by: 1 | -1; /** Seconds that nobody does anything. */ idle: number };
const own = (w: World) => w.own.ball as Own;

/** The place at angle `a` along the wall, in radians, and the angle of a place. */
const onWall = (w: World, a: number, y: number): V3 => { const p = w.rules.def.inside.hall!.places[1], z = caveZ(w.rules.def), r = z - p[2]; return [Math.sin(a) * r, y, z - Math.cos(a) * r]; };
const angleOf = (w: World, i: number) => { const p = w.rules.def.inside.hall!.places[i], z = caveZ(w.rules.def); return Math.atan2(p[0], z - p[2]); };

export function enterBall(w: World) {
  const s = w.s, real = Math.floor(w.rnd() * 3), others = [0, 1, 2].filter((i) => i !== real) as [number, number];
  s.rocket.pos = [0, CAVE_FLOOR + CAVE_HOVER, caveZ(w.rules.def) + START];
  w.own.ball = { at: [real, ...others], t: 0, act: 0, by: 1, idle: 0 } satisfies Own;
  s.fires[0].pos = onWall(w, angleOf(w, real), CAVE_FLOOR);
  s.mirrors = others.map((i) => ({ pos: onWall(w, angleOf(w, i), CAVE_FLOOR + MIRROR_HIGH), wash: 0, rest: 0, on: 1 }));
  w.own.mirrors = undefined;
  s.hall = { turn: 0, open: 0 };
}
/** Nobody steers: the view comes round to the middle of the three, and the rocket floats back to where it began. */
export function faceBall(w: World, view: V3): V3 {
  const m = w.rules.def.inside.hall!.places[1], o = own(w), r = w.s.rocket.pos, z = caveZ(w.rules.def) + START, far = Math.hypot(r[0], z - r[2]);
  o.idle += STEP;
  if (o.idle > RESTS && far > 0.05) { const k = Math.min(1, (Math.min(BACK, far * 2) * STEP) / far); w.s.rocket.pos = [r[0] * (1 - k), r[1], r[2] + (z - r[2]) * k]; }
  return norm(mix(view, norm([m[0] - r[0], 0, m[2] - r[2]]), ease(4, STEP)));
}

export const stopIdle = (w: World) => { own(w).idle = 0; };

/** Runs after the water. True when the real fire is out. */
export function stepBall(w: World, touch: Touch): boolean {
  const s = w.s, o = own(w), f = s.fires[0];
  if (o.act === 0 && f.size > 0 && f.size <= w.rules.def.inside.fires[0].size / 2) {
    // All go one place on. The one that falls off the end goes around the back of the room, and that is never the real one.
    o.act = 1; o.t = 0; o.by = o.at[0] === 0 ? 1 : o.at[0] === 2 ? -1 : w.rnd() < 0.5 ? 1 : -1;
    freshMirrors(w); w.events.push({ e: "turn", pos: f.pos });
  }
  stepMirrors(w, touch);
  if (o.act === 1) {
    o.t += STEP;
    const p = clamp01(o.t / TURN), k = smooth(p), way = (i: number) => {
      const to = i + o.by, a = angleOf(w, i), b = to < 0 ? angleOf(w, 2) - 2 * Math.PI : to > 2 ? angleOf(w, 0) + 2 * Math.PI : angleOf(w, to);
      return { a: a + (b - a) * k, far: to < 0 || to > 2 };
    };
    f.pos = onWall(w, way(o.at[0]).a, CAVE_FLOOR);
    s.mirrors = s.mirrors!.map((m, i) => { const { a, far } = way(o.at[i + 1]); return { ...m, pos: onWall(w, a, CAVE_FLOOR + MIRROR_HIGH), on: far && p > DARK[0] && p < DARK[1] ? 0 : m.on }; });
    s.hall = { turn: p < 1 ? p : 0, open: 0 };
    if (p === 1) { o.act = 2; o.at = o.at.map((i) => (i + o.by + 3) % 3) as Own["at"]; }
  }
  return f.size === 0;
}

/** All tiles light up, the ball opens, and up it goes. */
export function leaveBall(w: World) {
  const s = w.s, r = s.rocket, t = s.t;
  s.hall = { turn: 0, open: smooth((t - OPENS) / OPEN_TIME) };
  s.mirrors = s.mirrors!.map((m) => ({ ...m, on: Math.max(0, m.on - STEP * 2) }));
  if (t > OPENS && t - STEP <= OPENS) w.events.push({ e: "flower", pos: [0, CAVE_FLOOR, caveZ(w.rules.def)] });
  const up = Math.max(0, t - RISES), k = smooth(up / 0.7), view = r.view!;
  r.nose = norm([r.nose[0] * (1 - k), 0.02 + k, r.nose[2] * (1 - k) - 0.02]); r.up = tangent([-view[0], 0.001, -view[2]], r.nose);
  r.speed = 1 + 14 * up * up; r.pos = [r.pos[0], r.pos[1] + (up > 0 ? r.speed * STEP : 0), r.pos[2]]; r.bank *= 0.95;
  if (t >= LEAVES) { s.mirrors = mirrorsOutside(w).map((m) => ({ ...m, on: 0 })); go(w, "bossIntro"); }
}
