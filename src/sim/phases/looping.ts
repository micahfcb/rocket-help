/** The way out of the race track, in the space of the globe: down beside the road, through the looping, and up. */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { angle, cross, dist, mix, norm, rotate, scale, smooth, tangent } from "../math.ts";
import { laneAt, loopAt } from "../track.ts";
import { go, type World } from "../world.ts";

/** Metres of road before the looping, and how fast the rocket comes there: metres in a second, and the least and the most seconds. */
const RUN_UP = 7, FAST = 22, LEAST = 0.8, MOST = 2.2;
/** Seconds: the run-up, once around, and up after one quarter more. */
const RUN = 0.4, AROUND = 1.6, UP = 1.1;
type Way = { from: V3; to: V3; time: number; nose: V3; up: V3; in: boolean };

export function leaveTrack(w: World) {
  const s = w.s, r = s.rocket, def = w.rules.def, m = def.track!.loop, enter = loopAt(def, 0), was = r.pos;
  const o = (w.own.looping ??= start(w)) as Way, t = s.t - o.time;
  let pose: { pos: V3; nose: V3; up: V3 };
  if (t < 0) {
    // Around the planet, and down to the road.
    const k = smooth(s.t / o.time), a = norm(o.from), b = norm(o.to), far = angle(a, b), dir = far < 1e-3 ? b : norm(rotate(a, norm(cross(a, b)), far * k)), high = Math.hypot(...o.from) * (1 - k) + Math.hypot(...o.to) * k;
    pose = { pos: scale(dir, high), nose: norm(mix(far < 1e-3 ? o.nose : tangent(b, dir), laneAt(def, m - RUN_UP).way, k * k)), up: dir };
  } else if (t < RUN) { const k = t / RUN, at = laneAt(def, m - RUN_UP * (1 - k)); pose = { pos: mix(o.to, enter.pos, k), nose: at.way, up: at.dir }; }
  else pose = loopAt(def, Math.min(1.25, (t - RUN) / AROUND));
  s.looping = Math.max(0, Math.min(1, (t - RUN) / AROUND));
  if (t >= RUN && !o.in) { o.in = true; w.events.push({ e: "looping", pos: enter.pos }); }
  const thrown = t - RUN - AROUND * 1.25;
  if (thrown > 0) pose = { ...pose, pos: [0, 1, 2].map((i) => pose.pos[i] + pose.nose[i] * (thrown * 10 + 14 * thrown ** 2)) as V3 };
  const k = Math.min(1, s.t * 4); // softly out of the flight before it
  r.pos = pose.pos; r.nose = norm(mix(r.nose, pose.nose, k)); r.up = tangent(norm(mix(r.up, pose.up, k)), r.nose); r.view = tangent(r.view ?? r.nose, norm(r.pos)); r.bank *= 0.95;
  r.speed = dist(was, r.pos) / STEP;
  if (thrown >= UP) go(w, "bossIntro");
}
function start(w: World): Way {
  const r = w.s.rocket, def = w.rules.def, m = def.track!.loop, before = laneAt(def, m - RUN_UP), high = dist(loopAt(def, 0).pos, laneAt(def, m).pos), to = scale(before.dir, Math.hypot(...before.pos) + high);
  return { from: r.pos, to, time: Math.min(MOST, Math.max(LEAST, dist(r.pos, to) / FAST)), nose: r.nose, up: r.up, in: false };
}
