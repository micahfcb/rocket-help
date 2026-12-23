/** Water (or fire) against fire, the same on the globe and in the cave. Only the root counts. */
import type { Fire, Input, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { clamp, clamp01, ease, mix, toward } from "./math.ts";
import { FIRE_MAX, GIVE_UP, LOOK_R, LOOK_SIDE, PULL_ALONG, PULL_SIDE, REACH, SPRAY_PER_SIZE, rootRadius } from "./tuning.ts";
import { pump, type World } from "./world.ts";

/** Where a fire is, seen from the rocket: distance along the ground, and the turn from the nose (left is positive). */
export type Seen = { d: number; b: number };
/** The ground under the jet, in the same terms. */
export type Ground = { see(p: V3): Seen; at(d: number, b: number): { pos: V3; normal: V3 } };

export type Touch = { tool: "water" | "fire"; at: V3; power: number } | null;

/** Aims, sprays, and changes the fires. `source` refills the tank at once. Returns where the tool touches, and the nearest fire while something runs. */
export function sprayFires(w: World, input: Input, ground: Ground, source: boolean): { touch: Touch; look: Seen | null } {
  const s = w.s;
  const power = pump(w, input, source);
  const near = REACH - PULL_ALONG, far = REACH * w.tune.reach + PULL_ALONG;

  // The light pull: the nearest root that the nose almost points at.
  let best: Fire | null = null, seen: Seen = { d: 0, b: 0 }, cost = Infinity;
  for (const f of s.fires) {
    if (f.size === 0 || w.burns.get(f.id)?.air) continue;
    const at = ground.see(f.pos);
    if (at.d > far + 1.5 || Math.abs(at.b) > PULL_SIDE + 0.35) continue;
    const c = at.d + Math.abs(at.b) * 6;
    if (c < cost) { cost = c; best = f; seen = at; }
  }
  const b = best ? clamp(seen.b, -PULL_SIDE, PULL_SIDE) : 0;
  const d = best ? clamp(seen.d, near, far) : REACH;
  let wet = 0, miss = 0;
  if (best) {
    const side = Math.abs(seen.d * Math.sin(seen.b - b)), along = seen.d - d, root = rootRadius(best.size) * w.tune.split;
    wet = clamp01((1 - Math.hypot(side, along) / root) * 1.6);
    // Too close: the water passes over the root, through the tips.
    if (along < 0 && wet < 0.3 && side < root * 1.3) miss = 1;
  }

  const water = input.water, flame = input.fire && !water;
  const strength = water ? power : flame ? 1 : 0;
  for (const f of s.fires) {
    const on = f === best && f.size > 0;
    f.wet = toward(f.wet, on && water ? wet * power : 0, STEP * 7);
    f.miss = toward(f.miss, on && water && power > 0.3 ? miss : 0, STEP * 5);
  }
  if (best && strength > 0 && wet > 0) {
    if (water) shrink(w, best, (wet * strength * STEP) / SPRAY_PER_SIZE);
    else feed(w, best, (wet * STEP) / SPRAY_PER_SIZE);
  }

  // While water runs, the nose looks for the nearest fire around it, also far to the side. So a small overshoot is no miss.
  let look: Seen | null = null;
  if (water || flame) for (const f of s.fires) {
    if (f.size === 0) continue;
    const at = ground.see(f.pos);
    if (at.d < (look?.d ?? LOOK_R) && Math.abs(at.b) < LOOK_SIDE) look = at;
  }

  const land = ground.at(d, b), r = s.rocket;
  const from: V3 = [r.pos[0] + r.nose[0] * 1.1, r.pos[1] + r.nose[1] * 1.1, r.pos[2] + r.nose[2] * 1.1];
  // The landing point follows with a little weight.
  const to = s.jet.on ? mix(s.jet.to, land.pos, ease(16, STEP)) : land.pos;
  const aim = mix(s.jet.aim ?? land.pos, land.pos, ease(18, STEP));
  s.jet = { on: water || flame, pressure: flame ? 1 : s.jet.pressure, from, to, hit: land.normal, kind: flame ? "fire" : "water", aim, aimOn: !!best && wet > 0.35 };
  return { touch: strength > 0.2 ? { tool: water ? "water" : "fire", at: land.pos, power: strength } : null, look };
}

const mostOf = (w: World, f: Fire) => w.burns.get(f.id)?.most ?? FIRE_MAX;

function shrink(w: World, f: Fire, by: number) {
  const was = f.size;
  f.size = Math.max(0, f.size - by);
  if (f.size < GIVE_UP) f.size = 0;
  if (f.size === 0) {
    f.breath = f.breath === undefined ? undefined : 0;
    w.events.push({ e: "fireOut", id: f.id, pos: f.pos, last: w.s.fires.every((o) => o.size === 0) });
  } else if (Math.ceil(f.size) < Math.ceil(was)) w.events.push({ e: "fireSmaller", id: f.id, pos: f.pos });
}

function feed(w: World, f: Fire, by: number) {
  const was = f.size;
  f.size = Math.min(mostOf(w, f), f.size + by);
  if (was < mostOf(w, f) && Math.floor(f.size * 2) > Math.floor(was * 2)) w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
}

/** Fires that nobody sprays grow. */
export function growFires(w: World) {
  const by = STEP / (w.rules.growEvery * w.tune.growSlow);
  for (const f of w.s.fires) if (f.size > 0 && f.wet < 0.05) f.size = Math.min(mostOf(w, f), f.size + by);
}

/** Near a fire the rocket slows down, most when it flies toward it. So it stops at a good distance and not in the flames. */
export function easeOff(w: World, ground: Ground): number {
  let k = 1;
  for (const f of w.s.fires) {
    if (f.size === 0) continue;
    const at = ground.see(f.pos);
    k = Math.min(k, Math.abs(at.b) < 1 ? clamp((at.d - 3.5) / 6.5, 0.3, 1) : at.d < 7 ? 0.6 : 1);
  }
  return k;
}
