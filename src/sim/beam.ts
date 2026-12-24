/**
 * Sea planet: the light. The fires burn in the fog, and water does only a part of its work there. One tap on the lighthouse turns its beam
 * to the nearest fire, and the fog over it melts. Sprinkles lead there when it is far. When the rocket flies to another fire, the light comes along. The rocket stays where it is. When a fire is out, its light goes out, and the next one wants a new tap.
 * When nothing burns any more, the beam swings to the ferry by itself.
 */
import type { Fire, LevelState, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { flat } from "./ground.ts";
import { clamp01, dist, norm, scale } from "./math.ts";
import type { World } from "./world.ts";

/** The middle of the lamp on the lighthouse. */
export const lampOf = (def: PlaceDef): V3 => scale(def.sea!.light, GLOBE_R + def.sea!.high);
/** So near to the foot of the tower, a tap means the tower. */
export const TOWER_R = 2.6;
/** Seconds: the fog melts in the light, comes back without it, and the lamp stays on a fire that is out. */
const MELTS = 0.45, BACK = 3, AFTER = 1.2;
/** Water does this part of its work in thick fog. */
const IN_FOG = 0.4;
export const fogPower = (f: Fire) => 1 - (1 - IN_FOG) * (f.fog ?? 0);
/** Another tap within this time means: not this one, the next. */
const AGAIN = 6;
/** Without a light for this long, or this near (metres) to a fire that has none: the picture shows the lighthouse again. */
const LOST = 2, NEAR = 12;
/** So long with a dark lamp while something burns: nobody has understood the picture, and the lamp turns to the nearest fire by itself. */
const HELPS = 12;

type Light = { /** Somebody has used the light. */ knows: boolean; tapped: number; out: number; lost: number; /** The rocket stood at this fire when somebody turned the light away from it. */ left: number | null };
const own = (w: World) => w.own.beam as Light;

export function startBeam(w: World) {
  w.own.beam = { knows: false, tapped: -AGAIN, out: 0, lost: 0, left: null } satisfies Light;
  w.s.beam = { on: false, to: null, dir: w.rules.def.party!.dir };
  for (const f of w.s.fires) f.fog = 1;
}
const burning = (s: LevelState) => s.fires.filter((f) => f.size > 0);

const nearest = (s: LevelState, all: Fire[]) => all.reduce<Fire | null>((a, f) => (!a || dist(f.pos, s.rocket.pos) < dist(a.pos, s.rocket.pos) ? f : a), null);

/** The lighthouse was tapped. It always answers. */
export function tapLight(w: World) {
  const s = w.s, o = own(w), b = s.beam!, me = norm(s.rocket.pos), all = burning(s).sort((a, c) => flat(me, a.pos) - flat(me, c.pos)), at = all.findIndex((f) => b.on && f.source === b.to);
  o.knows = true; o.lost = 0;
  if (all.length) {
    const f = s.time - o.tapped < AGAIN || at === 0 ? all[(at + 1) % all.length] : all[0];
    s.beam = { on: true, to: f.source!, dir: norm(f.pos) }; o.out = 0;
    o.left = nearest(s, all)!.source!;
  }
  o.tapped = s.time;
  w.events.push({ e: "beam", pos: all.length ? s.fires.find((f) => f.source === s.beam!.to)!.pos : s.opening!.pos });
}

/** The fire that the rocket has come to, while the one in the light is far away. */
function chosen(s: LevelState, o: Light, all: Fire[]): Fire | null {
  const far = (f: Fire) => dist(f.pos, s.rocket.pos), lit = all.find((f) => f.source === s.beam!.to), near = nearest(s, all)!, left = all.find((f) => f.source === o.left);
  if (!left || far(left) > NEAR + 2) o.left = null;
  return lit && near !== lit && near.source !== o.left && far(near) < NEAR && far(lit) > NEAR + 4 ? near : null;
}

export function stepBeam(w: World) {
  const s = w.s, o = own(w), all = burning(s);
  // Whoever flies to another fire takes the light along: it never stays behind on the far side.
  const here = s.beam!.on && all.length > 1 ? chosen(s, o, all) : null;
  if (here && here.source !== s.beam!.to) { s.beam = { on: true, to: here.source!, dir: norm(here.pos) }; o.out = 0; w.events.push({ e: "beam", pos: here.pos }); }
  const b = s.beam!, lit = s.fires.find((f) => b.on && f.source === b.to);
  if (!all.length) {
    if (!b.on || b.to !== null) { s.beam = { on: true, to: null, dir: norm(s.opening!.pos) }; w.events.push({ e: "beam", pos: s.opening!.pos }); }
  } else if (lit) {
    o.out = lit.size > 0 ? 0 : o.out + STEP;
    s.beam = o.out > AFTER ? { ...b, on: false, to: null } : { ...b, dir: norm(lit.pos) };
  }
  for (const f of s.fires) {
    const was = f.fog!, on = s.beam!.on && f.source === s.beam!.to;
    f.fog = clamp01(was + (on ? -STEP / MELTS : f.size > 0 ? STEP / BACK : 0));
    if (on && was > 0 && f.fog === 0) w.events.push({ e: "fogGone", fire: f.source!, pos: f.pos });
  }
  if (all.length && !s.beam!.on && o.lost > HELPS) { const f = nearest(s, all)!; s.beam = { on: true, to: f.source!, dir: norm(f.pos) }; o.out = o.lost = 0; w.events.push({ e: "beam", pos: f.pos }); }
  // The lamp is dark, or the light is elsewhere. The picture of the lighthouse comes once more, and stays until somebody taps.
  const near = nearest(s, all), dark = !!near && near.fog! > 0.5 && dist(near.pos, s.rocket.pos) < NEAR;
  o.lost = dark || !s.beam!.on ? o.lost + STEP : 0;
  s.tip = all.length && ((!o.knows && !s.beam!.on) || o.lost > LOST) ? "beam" : null;
}
