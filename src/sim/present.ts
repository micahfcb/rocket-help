/**
 * The giant present of the green planet hides the last fire under three layers. The top one gives way to its own tool at once:
 *
 *   ribbon  a star cuts it, or flame burns it
 *   paper   water makes it soft, and it falls
 *   box     a wheel breaks it
 *
 * Every other tool works too, only slowly, so nobody is ever stuck and a wrong tool costs time and nothing else. Water on ribbon and wood
 * does nothing, and then the picture shows the right tool (`state.tip`). Who has no star or no wheel finds one that floats beside the place.
 * The layers can be opened at any time. The rocket flies in when nothing burns outside.
 */
import type { Found, Tool, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import type { HideRules } from "./hiding.ts";
import { airRadius, surfacePoint } from "./ground.ts";
import { add, clamp01, cross, dist, norm, scale, tangent } from "./math.ts";
import { addThing, carry, drop, holds, type World } from "./world.ts";

/** Seconds of each opening: the same as GIFT_SECONDS in src/scene/cast/gift.ts. The next layer can be worked on after this part of it. */
const TIMES = [3.4, 3.6, 2.6], NEXT = 0.7;
/** How far a layer moves while a tool works on it: the wet paper sinks, the box shakes. */
const MOVES = [0.02, 0.38, 0.1];
/** Seconds of water or flame for each layer. 0: it does nothing. */
const WATER = [0, 1.6, 0], FLAME = [1.4, 4.5, 5];
/** What one shot does to each layer. */
const SHOT: Record<Found, [number, number, number]> = { star: [1, 0.4, 0.2], wheel: [0.25, 0.35, 1], ornament: [0.15, 0.2, 0.2], land: [0.15, 0.2, 0.35] };
/** The thing that floats beside the place, for each layer. */
const NEEDS: (Found | null)[] = ["star", null, "wheel"];
/** Metres from the middle: the front side, where the tools touch, and how close the rocket can come while the present is closed. */
const FRONT = 4.2, FRONT_HIGH = 2, WALL = 7.6, WALL_BOX = 6.6;
/** Tools touch the present within this many metres of the middle of its front. */
export const FRONT_R = 3.4;
const FLOAT_HIGH = 3.6;
const TIPS = ["ribbon", "paper", "box"] as const;
/** Metres from the place where the rocket works: to the right, and toward the present. */
const ASIDE = 4.6, CLOSER = 1.6;

type Gift = { on: number; work: number; plays: boolean; tool: number; age: number };
const own = (w: World) => w.own.gift as Gift;
const quiet = (w: World) => w.s.fires.every((f) => f.size === 0);

/** The middle of the front, 2 m over the moss. */
export function frontOf(w: World): V3 {
  const def = w.rules.def, mid = def.opening.dir, way = tangent(def.opening.gate!, mid), dir = norm(add(mid, way, Math.tan(FRONT / GLOBE_R)));
  return add(surfacePoint(def, dir), dir, FRONT_HIGH);
}
/** Where the tool floats. */
function beside(w: World): V3 {
  const { gate, dir: mid } = w.rules.def.opening, up = norm(gate!), way = tangent(mid, up);
  return norm(add(add(up, cross(way, up), ASIDE / GLOBE_R), way, CLOSER / GLOBE_R));
}
/** While it is closed, the present is a soft wall. */
export const wallOf = (w: World): { dir: V3; r: number } | null => { const o = own(w); return !o || o.on > 2 ? null : { dir: w.rules.def.opening.dir, r: o.on === 2 ? WALL_BOX : WALL }; };

/** A thing that was shot touches the front. True when it did something. */
export function hitLayer(w: World, tool: Found): boolean {
  const o = own(w);
  if (o.on > 2 || o.plays) return false;
  work(w, o, SHOT[tool][o.on], tool);
  return true;
}
function work(w: World, o: Gift, by: number, tool: Tool) {
  if (o.plays || o.on > 2 || by <= 0) return;
  o.work = clamp01(o.work + by);
  const L = w.s.opening!.layers!, now = [...L] as typeof L; now[o.on] = Math.max(now[o.on], o.work * MOVES[o.on]); w.s.opening!.layers = now;
  if (o.work < 1) return;
  o.plays = true; o.work = 0;
  w.events.push({ e: "layer", layer: o.on, tool, pos: frontOf(w) });
}

export const present: HideRules = {
  trailAfter: 5,
  start(w) {
    w.own.gift = { on: 0, work: 0, plays: false, tool: 0, age: 0 } satisfies Gift;
    return w.rules.def.opening.dir;
  },
  spot: (w) => (own(w).on > 2 ? null : { pos: frontOf(w), r: FRONT_R, any: true }),
  wall: wallOf,
  hit: hitLayer,
  smoke: (w) => (quiet(w) ? 0.55 : 0.3) + 0.15 * own(w).on,
  step(w, touch) {
    const s = w.s, o = own(w), op = s.opening!;
    op.layers ??= [0, 0, 0]; o.age += STEP;
    if (touch && !o.plays && o.on < 3 && dist(touch.at, frontOf(w)) < FRONT_R) {
      const time = (touch.tool === "water" ? WATER : FLAME)[o.on];
      if (time) work(w, o, (STEP * touch.power) / time, touch.tool);
    }
    // What gives way falls by itself. The next layer waits until most of it is over.
    const L = [...op.layers] as [number, number, number];
    for (let i = 0; i < 3; i++) if (i < o.on || (i === o.on && o.plays)) L[i] = Math.min(1, L[i] + STEP / TIMES[i]);
    op.layers = L;
    if (o.plays && L[o.on] >= (o.on === 2 ? 1 : NEXT)) { o.plays = false; o.on++; }
    offer(w, o);
    // The picture of the right tool, once nothing burns outside. The button works from everywhere: see `toOpen` in goal.ts.
    s.tip = o.on < 3 && !o.plays && quiet(w) ? TIPS[o.on] : null;
    return o.on > 2 ? (quiet(w) ? 1 : 0.9) : 0;
  },
};

/** The tool for the top layer floats beside the place where the rocket works. */
function offer(w: World, o: Gift) {
  const s = w.s, need = o.on < 3 && !o.plays ? NEEDS[o.on] : null, t = s.things.find((x) => x.id === o.tool);
  if (t && (t.kind !== need || holds(w, need as Found))) { drop(w, t); o.tool = 0; return; }
  if (!need || holds(w, need)) return;
  const dir = beside(w), high = airRadius(w.rules.def, dir) + FLOAT_HIGH + 0.35 * Math.sin(o.age * 1.6);
  if (!t) { o.tool = addThing(w, need, scale(dir, high), 0.9).id; return; }
  t.pos = scale(dir, high);
  if (dist(t.pos, s.rocket.pos) > w.tune.pick + 0.9) return;
  drop(w, t); o.tool = 0;
  w.events.push({ e: "pickup", kind: need, pos: t.pos });
  carry(w, need);
}
/** The layer that is on top now: 0 ribbon, 1 paper, 2 box, 3 open. */
export const onTop = (w: World) => own(w).on;
