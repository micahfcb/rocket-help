/**
 * Race track: fires on cars that drive around and around. A car is too fast to put its fire out: water on a driving car does a part of its work only. A tap on a traffic light, or water on it, makes it red at once, and the next car stops there.
 * A red waits for the car: its ring stays full while a burning car comes, and runs down when the car stands. So nobody taps too early. Who was too late sees at once which light is the next one: it is just across the sand.
 *
 * The last fire hides in the pit garage. When the cars are safe, dark smoke comes out of its gate. The gate opens for whoever comes, and a tanker rolls out. The first red makes it slow, and the next one stops it.
 */
import type { Dir, Ev, Fire, Input, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import { put } from "./fires.ts";
import { byHand } from "./goal.ts";
import { flat } from "./ground.ts";
import { add, clamp01, cross, dist, ease, norm, rotate, smooth, tangent, toward, turn } from "./math.ts";
import { fresh, met, miss, slower, type Patience } from "./patience.ts";
import type { Ground, Spot, Touch } from "./spray.ts";
import { ahead, lightOf, nearRoad, onLap, roadAt } from "./track.ts";
import { go, type World } from "./world.ts";

/** The back of a car stands this high over the road. */
const BACK = 0.9;
/** Metres before the light at which a car stops, and between two cars. */
const LINE = 2.4, GAP = 4.6;
/** Metres for each second in a second: normal brakes, a full stop, and racing off. A car that would need more goes through. */
const BRAKES = 14, HARD = 34, STARTS = 9;
/** Seconds that a car stands at red, and the tanker. A burning car that is so many seconds away keeps the ring full. */
export const STANDS = 4, TANKER_STANDS = 6;
const COMES = 9;
/** The slow tanker needs up to 16 s from one light to the next. One tap has to be enough, also when it comes at once. */
const COMES_SLOW = 18;
/** Metres before a light: who stands nearer stands because of it. */
const QUEUE = 18;
/** Water does this part of its work on a car that drives. */
export const MOVING = 0.4;
/** The tanker: metres in a second, and after its first red. */
const TANKER = 6, SLOW = 3.5, TANKER_SIZE = 5;
/** So near to the garage the gate opens for the rocket. Whoever rests this near means it. */
const COMES_TO = 10, RESTS = 7;
/** Here the rocket waits, metres from the garage on the side of the road. It is on that side within this angle, and it sees the gate when its view is not farther off than SEES. It opens for whoever is THERE. */
const WAITS = 8.5, SIDE = 0.8, SEES = 0.35, THERE = 1.8;
/** The eye follows the view of the rules this softly: per second, and at most so many radians in a second (SOFT in src/scene/camera.ts). The gate waits until the player really sees it. */
const EYE = { turn: 3.2, most: 0.9 };
export function pitGate(def: PlaceDef): Dir {
  const up = norm(def.opening.dir), road = roadAt(def, nearRoad(def.track!, up).m).pos;
  return norm(rotate(up, norm(cross(up, tangent(norm(road), up))), WAITS / GLOBE_R));
}
/** The player wants to go to the garage: a tapped goal, or a finger that rests on it. */
export const wantsPit = (w: World, input: Input) => !!w.s.cars && hides(w.s) && (input.at ? flat(input.at, w.s.opening!.pos) < MEANS_IT : w.s.goal?.kind === "cave" && !byHand(input));
const MEANS_IT = 4;
/** The rocket is on the side of the gate. */
export const beforePit = (w: World) => { const up = norm(w.rules.def.opening.dir), r = norm(w.s.rocket.pos); return flat(r, up) < COMES_TO && Math.abs(turn(tangent(r, up), tangent(pitGate(w.rules.def), up), up)) < SIDE; };
/** Seconds: the gate goes up, and the lemonade falls. */
const GATE = 1.1, LEMON = 2.2;
/** Water that lands so near to a light means the light. */
export const LIGHT_R = 1.6;
/** The nose means a light that is so little beside it, in radians, and so near. */
const POINTS = 0.25, REACH_LIGHT = 10;
/** Seconds that the rocket needs for a metre, and how many seconds of a head start a car may have. */
const FLIES = 1 / 11;
/** A light that is near and in the picture is better than one that a car reaches a little earlier. */
const FAR = 1.5;
/** The view rests on the road so many metres before the light: the car that comes is in the picture early. */
const BEFORE_IT = 4;

type Car = NonNullable<World["s"]["cars"]>[number];
type Own = { /** A car stood at a red light, and none went through since. */ knows: boolean; /** The car that the player wants now, by the id of its fire. */ watch: number; /** The light that lets the tanker through slowly: it does not count twice. */ passes: number; gate: number; lemon: number; /** A car stands at this light now. */ stands: boolean[]; next: number; /** Where the eye looks, before the garage. */ eye: V3 | null; /** Seconds without anything that happens on the road. */ quiet: number; /** For whoever has let two cars go that stood, the next ones stand longer. */ pace: Patience };
const own = (w: World) => w.own.drive as Own;

export function startCars(w: World) {
  const def = w.rules.def;
  w.s.cars = def.fires.flatMap((f, i) => (f.way?.kind === "drive" ? [{ id: w.s.fires.find((x) => x.source === i)!.id, m: f.way.from, speed: f.way.speed, brake: 0 }] : []));
  w.s.signals = def.track!.lights.map(() => ({ red: 0, ask: false }));
  w.s.tanker = null;
  w.own.drive = { knows: false, watch: 0, passes: -1, gate: 0, lemon: 0, stands: def.track!.lights.map(() => false), next: -1, eye: null, quiet: 0, pace: fresh() } satisfies Own;
  for (const c of w.s.cars) seat(w, c);
}
/** The fire sits on the back of its car. */
function seat(w: World, c: { id: number; m: number }) {
  const f = w.s.fires.find((x) => x.id === c.id)!, { pos, dir } = roadAt(w.rules.def, c.m);
  f.pos = add(pos, dir, BACK); f.normal = dir;
}

/** Everything that drives and still burns. */
const burning = (w: World): (Car & { slow?: number })[] => [...w.s.cars!, ...(w.s.tanker ? [w.s.tanker] : [])].filter((c) => w.s.fires.some((f) => f.id === c.id && f.size > 0));
/** The light before a car, and the metres to its line. */
function nextLight(def: PlaceDef, m: number): { i: number; d: number } {
  return def.track!.lights.map((at, i) => ({ i, d: ahead(def.track!, m, at - LINE) })).sort((a, b) => a.d - b.d)[0];
}
/** How well water works on this fire: not much of it stays on a car that drives. */
export function drivePower(w: World, f: Fire) {
  const c = w.s.cars && [...w.s.cars, ...(w.s.tanker ? [w.s.tanker] : [])].find((x) => x.id === f.id);
  return c ? MOVING + (1 - MOVING) * c.brake : 1;
}

/** The fire is on a car that drives now: it passes under the rocket, and nobody is burnt by something that comes from behind. */
export const drives = (w: World, f: Fire) => !!w.s.cars && [...w.s.cars, ...(w.s.tanker ? [w.s.tanker] : [])].some((c) => c.id === f.id && c.brake < 1);

/** A light was tapped, or water is on it: red at once. Only one is red at a time. */
export function turnRed(w: World, i: number) {
  const s = w.s;
  if (s.signals![i].red > 0.9) return;
  s.signals!.forEach((x, n) => { if (n !== i && x.red > 0) turnGreen(w, n); });
  s.signals = s.signals!.map((x, n) => (n === i ? { ...x, red: 1 } : x));
  w.events.push({ e: "signalRed", signal: i, pos: lightOf(w.rules.def, i) });
}
function turnGreen(w: World, i: number) {
  w.s.signals = w.s.signals!.map((x, n) => (n === i ? { ...x, red: 0 } : x)); own(w).stands[i] = false;
  w.events.push({ e: "signalGreen", signal: i, pos: lightOf(w.rules.def, i) });
}
/** The rocket rises softly over a light, so that its belly stays clear of the hat and the raised glove: metres, all of it nearer than LIFTS to the light, and nothing from LIFT_FROM on. */
const LIFT = 0.45, LIFTS = 1.6, LIFT_FROM = 4.5;
export const overLight = (def: PlaceDef, dir: V3) => LIFT * smooth((LIFT_FROM - Math.min(...def.track!.lights.map((_, i) => flat(dir, lightOf(def, i))))) / (LIFT_FROM - LIFTS));
/** The light for a tap on the ground: under it, or on the road beside it. */
export function lightAt(def: PlaceDef, p: V3): number {
  const all = def.track!.lights.map((_, i) => ({ i, d: flat(p, lightOf(def, i)) })).sort((a, b) => a.d - b.d)[0];
  return all.d < LIGHT_R ? all.i : -1;
}

/** The place that water means now, apart from the fires: a light that the player points at, or the closed gate of the garage. */
export function driveSpot(w: World, input: Input, ground: Ground): Spot | null {
  const s = w.s, def = w.rules.def, spot = (i: number): Spot => ({ pos: lightOf(def, i), r: LIGHT_R, any: true, asked: true });
  if (hides(s)) return s.opening!.open < 1 ? { pos: s.opening!.pos, r: 2.4, any: true } : null;
  if (input.at) { const i = lightAt(def, input.at); if (i >= 0 && !s.fires.some((f) => f.size > 0 && dist(f.pos, input.at!) < LIGHT_R)) return spot(i); }
  else if (input.hold?.[0] || input.hold?.[1]) {
    // Who steers with the keys points with the nose.
    const n = def.track!.lights.map((_, i) => ({ i, ...ground.see(lightOf(def, i)) })).filter((x) => x.d < REACH_LIGHT && Math.abs(x.b) < POINTS).sort((a, b) => a.d - b.d)[0];
    if (n && !s.fires.some((f) => f.size > 0 && ground.see(f.pos).d < n.d + 1)) return spot(n.i);
  }
  return null;
}
/** The cars are safe, and the last fire is still in the garage. */
export const hides = (s: World["s"]) => !!s.cars && !s.tanker && s.fires.every((f) => f.size === 0);

/** One step of everything on the road. It runs after the water. */
export function stepCars(w: World, input: Input, touch: Touch) {
  const s = w.s, def = w.rules.def, o = own(w);
  if (touch?.tool === "water" && w.aimSpot) { const i = def.track!.lights.findIndex((_, n) => dist(lightOf(def, n), touch.at) < LIGHT_R); if (i >= 0) turnRed(w, i); }
  if (s.tanker || o.gate) tanker(w, o); else if (hides(s)) garage(w, o, input);
  const all = [...s.cars!, ...(s.tanker ? [s.tanker] : [])], after = all.map((c) => drive(w, o, c, all));
  s.cars = after.slice(0, s.cars!.length); if (s.tanker) s.tanker = after[after.length - 1] as NonNullable<World["s"]["tanker"]>;
  for (const c of after) seat(w, c);
  if (w.events.some((e) => e.e === "fireOut")) met(o.pace);
  lights(w, o);
  point(w, o);
  honk(w, o);
}

/** Nothing happened for a while: the driver who is nearest honks and waves. One whose car is safe throws confetti. When none is near, the slow tanker sounds its horn. It changes nothing in the rules. */
const QUIET = 6, HEARS = 17, BUSY = new Set<Ev["e"]>(["signalRed", "signalGreen", "brake", "fireSmaller", "fireOut", "gate", "tanker", "slowed", "goal", "honk"]);
function honk(w: World, o: Own) {
  const s = w.s, r = s.rocket.pos;
  o.quiet = w.events.some((e) => BUSY.has(e.e)) || (s.jet.on && s.jet.aimOn) ? 0 : o.quiet + STEP;
  if (o.quiet < QUIET) return;
  const near = s.cars!.map((c) => ({ c, f: s.fires.find((f) => f.id === c.id)! })).filter(({ f }) => dist(f.pos, r) < HEARS).sort((a, b) => dist(a.f.pos, r) - dist(b.f.pos, r))[0];
  if (near) { o.quiet = 0; w.events.push({ e: "honk", id: near.c.id, safe: near.f.size === 0, pos: near.f.pos }); return; }
  // The slow tanker needs up to 16 s to the next light. Its horn is so loud that it is heard everywhere: it still comes.
  const big = s.tanker, f = big && big.slow > 0 && big.brake < 1 ? s.fires.find((x) => x.id === big.id && x.size > 0) : undefined;
  if (f) { o.quiet = 0; w.events.push({ e: "honk", id: f.id, safe: false, pos: f.pos }); }
}

/** One car: it follows the road, stops at a red light and behind another car, and races off again. */
function drive<T extends Car & { slow?: number }>(w: World, o: Own, c: T, all: Car[]): T {
  const s = w.s, def = w.rules.def, k = def.track!, f = s.fires.find((x) => x.id === c.id)!, burns = f.size > 0, big = c.slow !== undefined, way = f.source !== undefined ? def.fires[f.source]?.way : undefined;
  const wants = big ? (c.slow! > 0 ? SLOW : TANKER) : way?.kind === "drive" ? way.speed : TANKER, next = nextLight(def, c.m), red = s.signals![next.i].red > 0;
  // The first red only makes the tanker slow.
  let slow = c.slow;
  if (big && red && slow === 0 && next.d < 9) { slow = 1; o.passes = next.i; w.events.push({ e: "slowed", pos: f.pos }); }
  // Safe cars stand at this light already, and it stands in the queue: that is its first red too.
  else if (big && red && slow === 0 && c.brake === 1 && next.d < QUEUE) { slow = 1; w.events.push({ e: "slowed", pos: f.pos }); }
  const free = big && o.passes === next.i;
  let room = red && !free ? next.d : Infinity;
  // Too near and too fast: it goes through, and nobody turns over.
  if (c.speed ** 2 / (2 * Math.max(0.05, room)) > HARD) room = Infinity;
  for (const x of all) if (x.id !== c.id) { const d = ahead(k, c.m, x.m); if (d < 40) room = Math.min(room, Math.max(0, d - GAP)); }
  let speed = Math.min(wants, c.speed + STARTS * STEP);
  if (room < Infinity) speed = Math.min(speed, room < 0.06 ? 0 : Math.sqrt(2 * BRAKES * room));
  speed = Math.max(speed, c.speed - HARD * STEP);
  const by = Math.min(speed * STEP, room), m = onLap(k, c.m + by), brake = speed < 0.4 ? 1 : toward(c.brake, clamp01(1 - speed / wants) * 0.9, STEP * 6);
  if (brake === 1 && c.brake < 1) { w.events.push({ e: "brake", id: c.id, pos: f.pos }); if (red && next.d < 1 && burns) { o.knows = true; o.watch = c.id; } }
  if (brake < 1 && c.brake === 1) w.events.push({ e: "drive", id: c.id, pos: f.pos });
  // Its line lies behind it now.
  if (by > next.d) {
    if (free) o.passes = -1;
    else if (burns && !red) { w.events.push({ e: "through", id: c.id, signal: next.i, pos: f.pos }); if (c.id === o.watch) o.knows = false; }
  }
  return { ...c, m, speed, brake, ...(big && { slow }) };
}

/** The light that has to stop this car next. The tanker rolls through its first red, so for it that is already the one after it. */
function stopsAt(w: World, o: Own, c: Car): { i: number; d: number } {
  const def = w.rules.def, n = nextLight(def, c.m);
  if (c.id !== w.s.tanker?.id || o.passes !== n.i) return n;
  const far = nextLight(def, onLap(def.track!, c.m + n.d + 0.1));
  return { i: far.i, d: n.d + 0.1 + far.d };
}
/** The rings run down. A burning car that comes keeps its ring full, and it gets the whole time when it stands. */
function lights(w: World, o: Own) {
  const s = w.s, def = w.rules.def;
  s.signals!.forEach((x, i) => {
    if (x.red === 0) return;
    const mine = burning(w).map((c) => ({ c, n: stopsAt(w, o, c) })).filter(({ n }) => n.i === i).sort((a, b) => a.n.d - b.n.d)[0], big = !!mine && mine.c.id === s.tanker?.id;
    // Behind another car the tanker stands too, but not always at this light.
    const slow = big && s.tanker!.slow > 0, stands = mine?.c.brake === 1 && !(big && (o.passes >= 0 || mine.n.d > QUEUE)), waits = mine && !stands && mine.n.d / Math.max(slow ? SLOW : 2, mine.c.speed) < (slow ? COMES_SLOW : COMES);
    if (stands && !o.stands[i]) { o.stands[i] = true; s.signals = s.signals!.map((y, n) => (n === i ? { ...y, red: 1 } : y)); return; }
    if (waits && !o.stands[i]) return;
    const red = Math.max(0, x.red - STEP / ((stands && big ? TANKER_STANDS : STANDS) * w.tune.growSlow * slower(o.pace)));
    if (red === 0 && stands) miss(o.pace, 2, 1);
    if (red === 0) turnGreen(w, i); else s.signals = s.signals!.map((y, n) => (n === i ? { ...y, red } : y));
  });
}

/** Which light comes next for the car that the player wants: the one that he sprays or taps, or else the one that he can meet first. */
function point(w: World, o: Own) {
  const s = w.s, def = w.rules.def, all = burning(w), chosen = all.find((c) => c.id === w.onFire || (s.goal?.kind === "fire" && s.goal.id === c.id));
  if (chosen) o.watch = chosen.id;
  if (!all.some((c) => c.id === o.watch)) {
    const wait = (c: Car) => { const n = nextLight(def, c.m), comes = n.d / Math.max(3, c.speed), flies = flat(s.rocket.pos, lightOf(def, n.i)) * FLIES; return Math.max(comes, flies) + FAR * flies + (comes < flies * 0.6 ? 8 : 0); };
    o.watch = [...all].sort((a, b) => wait(a) - wait(b))[0]?.id ?? 0;
  }
  const c = all.find((x) => x.id === o.watch), next = c ? stopsAt(w, o, c).i : -1, red = s.signals!.some((x) => x.red > 0);
  if (next !== o.next || s.signals!.some((x, i) => x.ask !== (i === next))) { o.next = next; s.signals = s.signals!.map((x, i) => ({ ...x, ask: i === next })); }
  s.tip = c && !o.knows && !red && c.brake < 1 ? "signal" : null;
}
/** What the view and the sprinkles show: the light to tap, or the car that stands there. */
export function roadGoal(w: World): { pos: V3; fire: boolean; look?: V3 } | null {
  const s = w.s, o = own(w), c = burning(w).find((x) => x.id === o.watch);
  if (!c) return null;
  return c.brake === 1 || (c.slow ?? 0) > 0 ? { pos: s.fires.find((f) => f.id === c.id)!.pos, fire: true } : { pos: lightOf(w.rules.def, o.next), fire: false, look: roadAt(w.rules.def, w.rules.def.track!.lights[o.next] - BEFORE_IT).pos };
}

/** Smoke comes out of the closed gate. It opens when the rocket is there, or when water knocks at it. */
function garage(w: World, o: Own, input: Input) {
  const s = w.s, op = s.opening!, d = flat(s.rocket.pos, op.pos), calm = !byHand(input) && !s.show;
  if (!s.goal && calm && d < RESTS) s.goal = { kind: "cave", pos: op.pos, t: 0 };
  const r = s.rocket, up = norm(r.pos), front = beforePit(w), knocks = w.aimSpot && s.jet.on, eye = tangent(o.eye ?? r.view ?? r.nose, up), left = turn(eye, r.view ?? r.nose, up);
  o.eye = rotate(eye, up, Math.sign(left) * Math.min(Math.abs(left) * ease(EYE.turn, STEP), EYE.most * STEP));
  const sees = Math.abs(turn(o.eye, tangent(norm(op.pos), up), up)) < SEES;
  // From behind the garage hides its own gate: first around it.
  if (knocks && !front && !s.goal && !byHand(input)) s.goal = { kind: "cave", pos: op.pos, t: 0 };
  if (front && ((wantsPit(w, input) && sees && flat(up, pitGate(w.rules.def)) < THERE) || knocks)) { o.gate = STEP; w.events.push({ e: "gate", pos: op.pos }); s.goal = null; }
}
/** The gate goes up, the tanker rolls out, and later its lid pops. */
function tanker(w: World, o: Own) {
  const s = w.s, op = s.opening!, def = w.rules.def;
  if (!s.tanker) {
    o.gate += STEP;
    if (o.gate < GATE) return;
    const { m } = nearRoad(def.track!, norm(op.pos)), f = put(w, def.opening.dir, TANKER_SIZE, def.fires.length, {});
    s.fires = [...s.fires, f]; s.tanker = { id: f.id, m, speed: 2, brake: 0, slow: 0 };
    o.watch = f.id; o.knows = false;
    w.events.push({ e: "tanker", pos: roadAt(def, m).pos });
    return;
  }
  const f = s.fires.find((x) => x.id === s.tanker!.id)!;
  if (f.size > 0) return;
  if (o.lemon === 0) { w.events.push({ e: "lemon", pos: f.pos }); s.goals.saved = true; }
  o.lemon += STEP;
  if (o.lemon >= LEMON) go(w, "exit");
}
/** 0 to 1: how far the gate is open. */
export const gateOpen = (w: World) => clamp01((w.s.tanker ? GATE : own(w).gate) / GATE);
