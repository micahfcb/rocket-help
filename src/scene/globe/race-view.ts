/** The eye on the way out of the race planet: it stands beside the looping, so that the whole ring and the rocket in it are seen, and looks after the rocket when it is thrown up. */
import { MathUtils, Vector3 } from "three";
import type { LevelState, PlaceDef, V3 } from "../../contract.ts";
import { ahead as ahead0, LOOP_R, laneAt, lightOf, roadAt } from "../../sim/track.ts";

/** Metres from the middle of the ring: beside it, behind it, over it. And how near the rocket is when the eye leaves it. */
const STAND = { aside: 12.5, behind: 9, over: 2.6, from: 26, there: 11, fov: 46 };
const up = new Vector3(), way = new Vector3(), side = new Vector3(), mid = new Vector3(), p = new Vector3(), v = new Vector3();
export function loopingView(place: PlaceDef, rocket: V3, want: { eye: Vector3; at: Vector3; up: Vector3; fov: number }): void {
  const lane = laneAt(place, place.track!.loop); up.set(...lane.dir); way.set(...lane.way); side.crossVectors(way, up); mid.set(...lane.pos).addScaledVector(up, LOOP_R); p.set(...rocket);
  const far = v.copy(p).sub(mid), high = far.dot(up), k = 1 - MathUtils.smoothstep(Math.hypot(far.dot(way), far.dot(side)), STAND.there, STAND.from), rise = MathUtils.smoothstep(high, 3, 12); if (k <= 0) return;
  // Higher than the ring the rocket is on its way to the stars: the eye goes back a little and looks up after it.
  want.eye.lerp(v.copy(mid).addScaledVector(side, STAND.aside).addScaledVector(way, -STAND.behind).addScaledVector(up, STAND.over), k); want.at.lerp(v.copy(mid).addScaledVector(up, 0.3).lerp(p, 0.16 + 0.55 * rise), k); want.up.lerp(up, k).normalize(); want.fov = MathUtils.lerp(want.fov, STAND.fov + 8 * rise, k);
}

/**
 * While a burning car brakes or stands at the light, rocket, car and fire stand side by side in the picture, and the lamp case hides neither. The rocket flies wherever the rules put it, often right before the car,
 * so the eye goes around the rocket and a little higher. It looks at some places that it could take, and goes softly to the best one.
 * `free` and `buttons`: how far things may stand to both sides of the middle, `low` and `high` below and above, all in half heights of the picture.
 */
const WORK = { near: 13, turn: 1.15, turns: 11, lifts: [0, 1.6, 3.2, 5, 7], /** The higher places are only for a light that stands so many metres from the car, or everything would be small. There the eye also goes back so much for each metre up. */ apart: 9, back: 0.6, free: 0.84, buttons: 0.30, low: -0.70, high: 0.60, gap: 0.13, pace: 3.2, most: 0.95, hold: 0.7 };
type Look = { p: Vector3; u: Vector3; v: Vector3; s: Vector3; hand: number; buttons: number; aspect: number; view: { back: number; high: number; ahead: number; drop: number; side: number; fov: number } };
export function createWorkView() {
  const eye = new Vector3(), at = new Vector3(), ahead = new Vector3(), right = new Vector3(), rise = new Vector3(), q = new Vector3(), v1 = new Vector3(), s1 = new Vector3(), spots = Array.from({ length: 5 }, () => new Vector3()), lamp = new Vector3(), nose = new Vector3(), tail = new Vector3(), xy = Array.from({ length: 5 }, () => [0, 0, 0]), a = [0, 0, 0], b = [0, 0, 0], l = [0, 0, 0];
  let lampFar = false, /** Metres of the lift that also go back. */ away1 = 0, turn = 0, lift = 0, toTurn = 0, toLift = 0, much = 0, rest = 0;
  /** Of all burning cars the one that is worked on: it stands or brakes near the rocket, or water is on it, or it comes to a red light that is near. */
  const work = (st: LevelState, place: PlaceDef, p: Vector3) => {
    let best: { m: number; big: boolean } | null = null, least = WORK.near;
    for (const c of [...(st.cars ?? []), ...(st.tanker ? [st.tanker] : [])]) {
      const f = st.fires.find((x) => x.id === c.id); if (!f || f.size <= 0.02) continue; const d = Math.hypot(f.pos[0] - p.x, f.pos[1] - p.y, f.pos[2] - p.z), next = st.signals!.findIndex((x, i) => x.red > 0 && ahead1(place, c.m, i) < 11);
      if ((c.brake > 0.1 || (c as { slow?: number }).slow || next >= 0 || (st.jet.on && st.jet.aimOn)) && d < least) { least = d; best = { m: c.m, big: c === st.tanker }; }
    }
    return best;
  };
  const ahead1 = (place: PlaceDef, m: number, i: number) => ahead0(place.track!, m, place.track!.lights[i]);
  const on = (o: number[], p: Vector3, k: number) => { q.copy(p).sub(eye); const deep = Math.max(0.5, q.dot(ahead)); o[0] = q.dot(right) / deep / k; o[1] = q.dot(rise) / deep / k; o[2] = deep; };
  const over = (x: number, lo: number, hi: number) => Math.max(0, lo - x, x - hi);
  /** How bad the picture is from there: 0 is good. */
  const cost = (n: Look, t: number, up: number, red: boolean) => {
    const g = n.view, k = Math.tan((g.fov * Math.PI) / 360); v1.copy(n.v).applyAxisAngle(n.u, t); s1.crossVectors(v1, n.u);
    eye.copy(n.p).addScaledVector(v1, -g.back - (lampFar ? up * WORK.back : 0)).addScaledVector(n.u, g.high + up).addScaledVector(s1, g.side * 0.5 * n.hand); at.copy(n.p).addScaledVector(v1, g.ahead).addScaledVector(n.u, -g.drop).addScaledVector(s1, g.side * n.hand);
    ahead.copy(at).sub(eye).normalize(); right.crossVectors(ahead, n.u).normalize(); rise.crossVectors(right, ahead); on(a, nose, k); on(b, tail, k); on(l, lamp, k); spots.forEach((p, i) => on(xy[i], p, k));
    const dx = b[0] - a[0], dy = b[1] - a[1], long = dx * dx + dy * dy || 1, wide = 0.85 / a[2] / k, lo = -n.aspect * (n.buttons > 0 ? WORK.free : WORK.buttons), hi = n.aspect * (n.buttons > 0 ? WORK.buttons : WORK.free);
    const byRocket = (o: number[]) => { const j = MathUtils.clamp(((o[0] - a[0]) * dx + (o[1] - a[1]) * dy) / long, 0, 1); return Math.max(0, 1 - (Math.hypot(o[0] - a[0] - dx * j, o[1] - a[1] - dy * j) - wide) / WORK.gap); };
    let sum = 0.10 * Math.abs(t) + 0.05 * up + 0.12 * Math.abs(t - toTurn) + 0.05 * Math.abs(up - toLift);
    for (const o of xy) { sum += 1.0 * Math.min(1.6, byRocket(o)) + 5 * (over(o[0], lo, hi) + over(o[1], WORK.low, WORK.high)); if (red && l[2] < o[2]) sum += 1.0 * Math.min(1.5, Math.max(0, 1.2 - (Math.hypot(o[0] - l[0], o[1] - l[1]) - 1.0 / l[2] / k) / WORK.gap)); }
    if (red) sum += 1.2 * Math.min(1.5, byRocket(l)) + (lampFar ? 8 : 2.5) * (over(l[0], lo, hi) + over(l[1], -0.9, 0.86)); sum += 3 * (over(a[0], lo, hi) + over(b[0], lo, hi) + over(b[1], -0.86, 0.8));
    // The car belongs between the rocket and the buttons. On the other side it would have to pass behind the rocket when the rocket goes back.
    return sum + 0.25 * MathUtils.smoothstep(-(xy[1][0] + xy[2][0] - a[0] - b[0]) * Math.sign(n.buttons), -0.2, 0.2);
  };
  return (st: LevelState, place: PlaceDef, n: Look, want: { eye: Vector3; at: Vector3 }, dt: number) => {
    const c = st.phase === "planet" ? work(st, place, n.p) : null; rest = c ? WORK.hold : rest - dt;
    if (c) {
      const r = roadAt(place, c.m); up.set(...r.dir); way.set(...r.way); side.crossVectors(up, way); const big = c.big ? 1.5 : 1; p.set(...r.pos);
      // The front with the face, both sides, and the flame at its foot and its tip.
      spots[0].copy(p).addScaledVector(up, 0.6 * big).addScaledVector(way, 1.2 * big); spots[1].copy(p).addScaledVector(up, 0.6).addScaledVector(side, 0.6 * big); spots[2].copy(p).addScaledVector(up, 0.6).addScaledVector(side, -0.6 * big); spots[3].copy(p).addScaledVector(up, 1.1 * big).addScaledVector(way, -1.1 * big); spots[4].copy(p).addScaledVector(up, 2.0 * big).addScaledVector(way, -1.3 * big);
      const i = st.signals!.findIndex((x) => x.red > 0); if (i >= 0) lamp.set(...lightOf(place, i)); lampFar = i >= 0 && lamp.distanceTo(p) > WORK.apart; v.set(...st.rocket.nose); nose.copy(n.p).addScaledVector(v, 1.1); tail.copy(n.p).addScaledVector(v, -1.2);
      let least = cost(n, toTurn, toLift, i >= 0) - 0.12, bestT = toTurn, bestL = toLift; for (let j = 0; j < WORK.turns; j++) for (const h of WORK.lifts) { if (h > 3.2 && !lampFar) continue; const t = ((j / (WORK.turns - 1)) * 2 - 1) * WORK.turn, x = cost(n, t, h, i >= 0); if (x < least) { least = x; bestT = t; bestL = h; } } toTurn = bestT; toLift = bestL;
    } else if (rest <= 0) { toTurn = toLift = 0; lampFar = false; }
    const k = dt ? 1 - Math.exp(-WORK.pace * dt) : 1, step = dt ? WORK.most * dt : 9; turn += MathUtils.clamp((toTurn - turn) * k, -step, step); lift += (toLift - lift) * k; away1 += ((lampFar ? toLift : 0) - away1) * k; much = Math.abs(turn) + lift; if (st.phase !== "planet") turn = lift = away1 = 0; if (much < 1e-3) return;
    for (const o of [want.eye, want.at]) o.sub(n.p).applyAxisAngle(n.u, turn).add(n.p); v.copy(want.eye).sub(want.at).addScaledVector(n.u, -v.dot(n.u)).normalize(); want.eye.addScaledVector(n.u, lift).addScaledVector(v, away1 * WORK.back);
  };
}
