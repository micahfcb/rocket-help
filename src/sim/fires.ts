/**
 * How the outside fires behave. Each asks for another plan, and the place says which fire has which way (`FireWay` in contract.ts):
 *
 *   (none)  stands still and grows. A big one takes a whole tank.
 *   creep   moves toward something that must not burn. Water holds it back.
 *   leap    at half size it draws breath and leaps once. A spark shows the landing place. No spark, no leap.
 *   sway    wanders to and fro with the breath of the planet. Water holds it.
 *   fuse    runs along a ribbon and leaves a small flame at every bow. Water on it, or on the ribbon before it, stops it.
 *   group   small flames that light each other again. A quick sweep with a full tank wins.
 *
 * The picture needs nothing new for them: they are entries in `state.fires` that move, grow, and end.
 */
import type { Dir, Fire, FireWay, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { groundNormal, surfacePoint, surfaceRadius } from "./ground.ts";
import { add, angle, cross, norm, rotate, scale, smooth, tangent } from "./math.ts";
import { AGAIN_SMALLER, FIRE_MAX, GROUP_MOST, LEAP_AT, LEAP_HIGH, LEAP_SIGN, LEAP_TIME, LEAP_WET, KNOT, KNOT_MOST, WETS, RELIGHT, SPARK } from "./tuning.ts";
import type { World } from "./world.ts";

export type Burn = {
  way?: FireWay;
  /** It never grows over this size. */
  most: number;
  /** In a leap: water and houses are out of its reach. */
  air: boolean;
  /** Only the mark of a landing place. It does not count as a fire of its own. */
  spark: boolean;
  act: "" | "sign" | "air" | "done";
  /** Seconds in the act, or since a neighbour began to light this flame again. */
  t: number;
  /** Size at the start of the level, and at the start of the sign. */
  first: number;
  held: number;
  from: Dir;
  mark: number;
};

/** The point at `metres` from `dir`, in the direction `turn` (radians). */
function beside(dir: Dir, metres: number, turn: number): Dir {
  const side = tangent([0.31, 0.95, 0.05], dir), way = rotate(side, dir, turn);
  return norm(rotate(dir, norm(cross(dir, way)), metres / GLOBE_R));
}

function put(w: World, dir: Dir, size: number, source: number, more: Partial<Burn>): Fire {
  const def = w.rules.def, f: Fire = { id: w.nextId++, pos: surfacePoint(def, dir), normal: groundNormal(def, dir), size, wet: 0, miss: 0, source };
  w.burns.set(f.id, { most: FIRE_MAX, air: false, spark: false, act: "", t: 0, first: size, held: 0, from: dir, mark: 0, ...more });
  return f;
}

export function lightFires(w: World) {
  const part = w.s.setup.losses ? AGAIN_SMALLER : 1, fuses = w.rules.def.fires.flatMap((f, fire) => (f.way?.kind === "fuse" ? [{ fire, burnt: 0, front: true, cut: null }] : []));
  w.burns.clear();
  if (fuses.length) w.s.ribbons = fuses;
  w.s.fires = w.rules.def.fires.flatMap((f, i) => {
    const size = Math.max(1, f.size * part), way = f.way;
    if (way?.kind !== "group") return [put(w, f.dir, size, i, { way })];
    return Array.from({ length: way.count }, (_, n) => put(w, beside(f.dir, way.spread, (n * 2 * Math.PI) / way.count), size, i, { way, most: Math.max(GROUP_MOST, size) }));
  });
}

export function stepFires(w: World) {
  for (const f of w.s.fires) {
    const b = w.burns.get(f.id);
    if (!b) continue; // a spark that just ended
    if (b.way?.kind === "group") f.breath = 0;
    if (b.way?.kind === "creep") creep(w, f, b.way.to, b.way.speed);
    if (b.way?.kind === "sway") sway(w, f, b, b.way.to);
    if (b.way?.kind === "leap") leap(w, f, b, b.way.to);
    if (b.way?.kind === "fuse") fuse(w, f, b, b.way.path, b.way.speed);
  }
  for (const f of w.s.fires) { const b = w.burns.get(f.id)!; if (b.way?.kind === "group") relight(w, f, b, b.way.again); }
}

function creep(w: World, f: Fire, to: Dir, speed: number) {
  if (f.size === 0 || f.wet > 0.1 || w.calm.has(f.id)) return;
  const def = w.rules.def, dir = norm(f.pos), left = angle(dir, to), by = (speed * STEP) / GLOBE_R / w.tune.growSlow;
  if (left < 0.01) return;
  const next = norm(rotate(dir, norm(cross(dir, to)), Math.min(left, by)));
  f.pos = surfacePoint(def, next); f.normal = groundNormal(def, next);
}

/** The breath pushes it to and fro. Water holds it. `b.t`: 0 at its own place, 1 at `to`. */
function sway(w: World, f: Fire, b: Burn, to: Dir) {
  if (f.size === 0 || f.wet > 0.1) return;
  const def = w.rules.def, want = smooth(0.5 + 0.5 * (w.s.breath ?? 0));
  b.t += Math.max(-STEP / 1.6, Math.min(STEP / 1.6, want - b.t));
  const dir = norm(rotate(b.from, norm(cross(b.from, to)), angle(b.from, to) * b.t));
  f.pos = surfacePoint(def, dir); f.normal = groundNormal(def, dir);
}

const lengths = (path: Dir[]) => path.slice(1).map((p, i) => angle(path[i], p) * GLOBE_R);
/** The place at `metres` along the ribbon. */
function onRibbon(path: Dir[], metres: number): Dir {
  const all = lengths(path); let i = 0;
  while (i < all.length - 1 && metres > all[i]) metres -= all[i++];
  return norm(rotate(path[i], norm(cross(path[i], path[i + 1])), Math.min(metres, all[i]) / GLOBE_R));
}
/** `b.t`: metres that it has run. `b.mark`: bows that it has passed. */
function fuse(w: World, f: Fire, b: Burn, path: Dir[], speed: number) {
  const r = w.s.ribbons!.find((x) => x.fire === f.source)!, all = lengths(path), whole = all.reduce((a, x) => a + x, 0), end = Math.min(whole, r.cut ?? whole), front = f.size > 0 && r.burnt < end - 0.01;
  if (front !== r.front) w.s.ribbons = w.s.ribbons!.map((x) => (x.fire === r.fire ? { ...x, front } : x));
  if (!front || f.wet > 0.1 || w.calm.has(f.id)) return;
  const def = w.rules.def;
  b.t = Math.min(end, b.t + (speed * STEP) / w.tune.growSlow);
  const dir = onRibbon(path, b.t);
  f.pos = surfacePoint(def, dir); f.normal = groundNormal(def, dir);
  w.s.ribbons = w.s.ribbons!.map((x) => (x.fire === r.fire ? { ...x, burnt: b.t } : x));
  const bow = all.slice(0, b.mark + 1).reduce((a, x) => a + x, 0);
  if (b.mark < path.length - 2 && b.t >= bow) {
    const knot = path[++b.mark], left = put(w, knot, KNOT, f.source!, { most: KNOT_MOST });
    w.s.fires = [...w.s.fires, left]; w.events.push({ e: "knot", source: f.source!, pos: left.pos });
  }
}
/** The fire of this ribbon still runs. Its small flames at the bows wait for it too. */
export const runs = (w: World, f: Fire) => !!w.s.ribbons?.some((x) => x.fire === f.source && x.front);
/** Water lands on a ribbon before the fire: it stops there. */
export function wetRibbon(w: World, at: V3) {
  for (const f of w.s.fires) {
    const b = w.burns.get(f.id);
    if (f.size === 0 || b?.way?.kind !== "fuse") continue;
    const path = b.way.path, whole = lengths(path).reduce((a, x) => a + x, 0), r = w.s.ribbons!.find((x) => x.fire === f.source)!;
    for (let m = b.t + 0.6; m < Math.min(r.cut ?? whole, whole) - 0.2; m += 0.4) {
      if (angle(norm(at), onRibbon(path, m)) * GLOBE_R > WETS) continue;
      w.s.ribbons = w.s.ribbons!.map((x) => (x === r ? { ...r, cut: m } : x)); w.events.push({ e: "ribbonWet", source: r.fire, pos: at });
      break;
    }
  }
}

function leap(w: World, f: Fire, b: Burn, to: Dir) {
  const s = w.s, def = w.rules.def;
  if (b.act === "" && f.size > 0 && f.size <= b.first * LEAP_AT) {
    b.act = "sign"; b.t = 0; b.held = f.size;
    const mark = put(w, to, SPARK, f.source!, { spark: true, most: SPARK });
    b.mark = mark.id; s.fires = [...s.fires, mark];
  }
  if (b.act !== "sign" && b.act !== "air") return;
  b.t += STEP;
  const mark = s.fires.find((x) => x.id === b.mark)!, away = () => { s.fires = s.fires.filter((x) => x !== mark); w.burns.delete(mark.id); };
  if (b.act === "sign") {
    // It draws in air and swells. Water goes on working, a little slower: who stays on it puts it out before it leaps.
    const k = smooth(b.t / LEAP_SIGN);
    if (f.size < b.held) f.size += (b.held - f.size) * (1 - LEAP_WET);
    b.held = f.size; f.breath = k; f.size += 0.5 * (k - smooth((b.t - STEP) / LEAP_SIGN)); b.held = f.size;
    if (mark.size === 0) { away(); b.act = "done"; f.breath = 0; return; }
    if (b.t >= LEAP_SIGN) { b.act = "air"; b.t = 0; b.air = true; f.breath = 0; f.wet = f.miss = 0; }
    return;
  }
  const k = Math.min(1, b.t / LEAP_TIME), dir = norm(rotate(b.from, norm(cross(b.from, to)), angle(b.from, to) * k));
  f.pos = add(scale(dir, surfaceRadius(def, dir)), dir, LEAP_HIGH * 4 * k * (1 - k)); f.normal = dir;
  if (k < 1) return;
  f.pos = surfacePoint(def, to); f.normal = groundNormal(def, to);
  b.act = "done"; b.air = false; away();
  w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
}

/** Water ended it while it drew breath: no leap, and no spark. */
export function endLeap(w: World, f: Fire) {
  const b = w.burns.get(f.id);
  if (b?.act !== "sign") return;
  b.act = "done"; w.burns.delete(b.mark);
  w.s.fires = w.s.fires.filter((x) => x.id !== b.mark);
}

/** A flame that is out glows on. A burning neighbour that nobody sprays draws breath and lights it again. */
function relight(w: World, f: Fire, b: Burn, again: number) {
  if (f.size > 0 || !again) { b.t = 0; return; }
  const by = w.s.fires.find((x) => x !== f && x.source === f.source && x.size > 0 && x.wet < 0.3);
  if (!by) return; // all are out, or water holds them back
  b.t += STEP;
  by.breath = Math.max(by.breath ?? 0, smooth((b.t - again + LEAP_SIGN) / LEAP_SIGN));
  if (b.t < again) return;
  b.t = 0; f.size = RELIGHT; by.breath = 0;
  w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
}
