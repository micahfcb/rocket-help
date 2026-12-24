/** Water (or fire) against fire, the same on the globe and in the cave. Only the root counts. */
import type { Fire, Input, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { isUnder } from "./dig.ts";
import { endLeap } from "./fires.ts";
import { SPLASH_R, deep, feltBreath, waterPower } from "./breath.ts";
import { byHand, fireAt, toOpen } from "./goal.ts";
import { clamp, clamp01, dist, ease, mix, scale, toward, turn } from "./math.ts";
import { ANY_PART, CALM_AFTER, FIRE_MAX, GIVE_UP, HEAT_KEPT, LOOK_R, LOOK_SIDE, SEE_R, SEE_SIDE, PULL_ALONG, PULL_SIDE, REACH, SPRAY_PER_SIZE, rootRadius } from "./tuning.ts";
import { pump, type World } from "./world.ts";
import { fogPower } from "./beam.ts";
import { drivePower } from "./drive.ts";
import { gapPower } from "./phases/mill.ts";
import { heapPower } from "./phases/heap.ts";

/** Where a fire is, seen from the rocket: distance along the ground, and the turn from the nose (left is positive). */
export type Seen = { d: number; b: number };
/** The ground under the jet, in the same terms. */
export type Ground = { see(p: V3): Seen; at(d: number, b: number): { pos: V3; normal: V3 } };

/** Something else that flame works on: thin ice, a frozen waterfall. The light pull helps there too. */
export type Spot = { pos: V3; r: number; /** Water works there too, and it stands up: the jet ends at `pos` and not on the ground. */ any?: boolean; /** The player points at it: it comes before every fire. */ asked?: boolean };
/** While flame runs, the nose looks for a spot this near. */
const SPOT_LOOK = 7;

export type Touch = { tool: "water" | "fire"; at: V3; power: number } | null;

/** Aims, sprays, and changes the fires. `source` refills the tank at once. Returns where the tool touches, and the nearest fire while something runs. */
export function sprayFires(w: World, input: Input, ground: Ground, source: boolean, spot: Spot | null = null): { touch: Touch; look: Seen | null } {
  const s = w.s;
  const power = pump(w, input, source);
  const near = REACH - PULL_ALONG, far = REACH * w.tune.reach + PULL_ALONG;

  // The light pull: the nearest root that the nose almost points at.
  const asked = s.goal?.kind === "fire" ? s.goal.id! : (input.at && fireAt(s, input.at)?.id) || -1; // the one that the player tapped, or points at, comes first
  // Water without steering stays on one fire until it is out. It never goes to and fro between two.
  const free = !s.goal && !byHand(input), kept = !input.water ? 0 : asked > 0 ? asked : w.onFire && s.fires.some((f) => f.id === w.onFire && f.size > 0) ? w.onFire : free ? nextFire(w, ground) : 0;
  const only = free && kept > 0;
  let best: Fire | null = null, seen: Seen = { d: 0, b: 0 }, cost = Infinity;
  const ice = toOpen(w, input);
  for (const f of ice ? [] : s.fires) {
    if (f.size === 0 || w.burns.get(f.id)?.air || isUnder(f) || (only && f.id !== kept)) continue;
    const at = ground.see(f.pos);
    if (at.d > far + 1.5 || Math.abs(at.b) > PULL_SIDE + 0.35) continue;
    const c = at.d + Math.abs(at.b) * 6 - (f.id === asked ? 8 : f.id === kept ? 3 : 0);
    if (c < cost) { cost = c; best = f; seen = at; }
  }
  w.onFire = !input.water ? 0 : only ? kept : best?.id ?? kept;
  let onSpot = false;
  const wants = !!spot?.asked || s.goal?.kind === "melt" || (!!spot?.any && (s.goal?.kind === "cave" || s.goal?.kind === "lid"));
  if (spot && (!input.water || (spot.any && (!kept || wants)))) {
    const at = ground.see(spot.pos);
    if (at.d < far + 1.5 && Math.abs(at.b) < PULL_SIDE + 0.35 && at.d + Math.abs(at.b) * 6 - (wants ? 8 : 0) < cost) { best = null; seen = at; onSpot = true; }
  }
  const pull = best || onSpot, b = pull ? clamp(seen.b, -PULL_SIDE, PULL_SIDE) : 0;
  const d = pull ? clamp(seen.d, near, far) : REACH;
  if (onSpot) onSpot = Math.hypot(seen.d * Math.sin(seen.b - b), seen.d - d) < spot!.r;
  let wet = 0;
  if (best) {
    const side = Math.abs(seen.d * Math.sin(seen.b - b)), along = seen.d - d, root = rootRadius(best.size) * w.tune.split;
    wet = clamp01((1 - Math.hypot(side, along) / root) * 1.6);
    // Any part of the flame counts. The root is only faster.
    if (side < root + 1.2 && Math.abs(along) < root + 2.2) wet = Math.max(wet, ANY_PART);
  }

  const water = input.water, flame = input.fire && !water;
  const strength = water ? power : flame ? 1 : 0;
  for (const f of s.fires) {
    const on = f === best && f.size > 0;
    f.wet = toward(f.wet, on && water ? wet * power * (onCap(w, f) ? gapPower(w) : 1) : 0, STEP * 7);
    f.miss = toward(f.miss, 0, STEP * 5);
  }
  if (best && strength > 0 && wet > 0) {
    if (water) w.calm.set(best.id, CALM_AFTER);
    if (water) {
      const by = (wet * strength * STEP * waterPower(w) * fogPower(best) * drivePower(w, best) * heapPower(w) * (onCap(w, best) ? gapPower(w) : 1)) / SPRAY_PER_SIZE, pos = best.pos;
      shrink(w, best, by);
      // The flames duck: one splash runs over all that stand close together.
      if (deep(w)) for (const f of s.fires) if (f !== best && f.size > 0 && dist(f.pos, pos) < SPLASH_R) { shrink(w, f, by); f.wet = Math.max(f.wet, wet * power); w.calm.set(f.id, CALM_AFTER); }
      feltBreath(w);
    }
    else feed(w, best, (wet * STEP) / SPRAY_PER_SIZE);
  }

  // While nobody steers, the nose looks for the nearest fire around it.
  let look: Seen | null = ice && ground.see(ice);
  for (const f of ice ? [] : s.fires) {
    if (f.size === 0) continue;
    const at = ground.see(f.pos);
    if ((f.id === asked && at.d < LOOK_R) || (only && f.id === kept)) { look = at; break; }
    if (at.d < (look?.d ?? LOOK_R) && Math.abs(at.b) < LOOK_SIDE) look = at;
  }

  // With nothing left that burns, the nose finds the thin ice by itself.
  if (spot && !ice && (flame || wants || s.tip === "melt" || (spot.any && !look))) { const at = ground.see(spot.pos); if (at.d < (wants ? LOOK_R : Math.min(look?.d ?? SPOT_LOOK, SPOT_LOOK)) && Math.abs(at.b) < LOOK_SIDE) look = at; }

  // A fire on a roof is hit there, and not on the ground under it.
  const land = onSpot && spot!.any ? { pos: spot!.pos, normal: scale(s.rocket.nose, -1) } : best && (best.roof !== undefined || onCap(w, best)) && wet > 0.2 ? { pos: best.pos, normal: best.normal } : ground.at(d, b), r = s.rocket;
  const from: V3 = [r.pos[0] + r.nose[0] * 1.1, r.pos[1] + r.nose[1] * 1.1, r.pos[2] + r.nose[2] * 1.1];
  // The landing point follows with a little weight.
  const to = s.jet.on ? mix(s.jet.to, land.pos, ease(16, STEP)) : land.pos;
  const aim = mix(s.jet.aim ?? land.pos, land.pos, ease(18, STEP));
  s.jet = { on: water || flame, pressure: flame ? 1 : s.jet.pressure, from, to, hit: land.normal, kind: flame ? "fire" : "water", aim, aimOn: onSpot || (!!best && wet > 0.35) };
  w.aimSpot = onSpot;
  return { touch: strength > 0.2 ? { tool: water ? "water" : "fire", at: land.pos, power: strength } : null, look };
}

/** The fire that is the least trouble to reach: near, and before the nose. Farther away only one that the player sees: the rocket glides there. */
function nextFire(w: World, ground: Ground): number {
  const view = w.s.rocket.view ?? w.s.rocket.nose, turned = turn(w.s.rocket.nose, view, w.s.rocket.up);
  let best = 0, cost = Infinity;
  for (const f of w.s.fires) {
    if (f.size === 0 || w.burns.get(f.id)?.air || isUnder(f)) continue;
    const at = ground.see(f.pos), c = at.d + Math.abs(at.b) * 2;
    if (c < cost && (at.d < LOOK_R || (at.d < SEE_R && Math.abs(at.b - turned) < SEE_SIDE))) { cost = c; best = f.id; }
  }
  return best;
}

/** The fire on the cap of the windmill, high over the gallery. */
const onCap = (w: World, f: Fire) => w.s.phase === "inside" && !!w.rules.def.inside.mill && f === w.s.fires[0];

const mostOf = (w: World, f: Fire) => w.burns.get(f.id)?.most ?? FIRE_MAX;

export function shrink(w: World, f: Fire, by: number) {
  const was = f.size;
  f.size = Math.max(0, f.size - by);
  if (f.size < GIVE_UP) f.size = 0;
  if (f.size === 0) {
    endLeap(w, f);
    f.breath = f.breath === undefined ? undefined : 0;
    if (!w.burns.get(f.id)?.spark && !w.s.wild) w.s.heat *= HEAT_KEPT;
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
  for (const [id, left] of w.calm) if (left > STEP) w.calm.set(id, left - STEP); else w.calm.delete(id);
  for (const f of w.s.fires) if (f.size > 0 && f.wet < 0.05 && !w.calm.has(f.id)) f.size = Math.min(mostOf(w, f), f.size + by);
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
