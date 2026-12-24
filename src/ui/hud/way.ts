import type { LevelState, V3 } from "../../contract.ts";
import { GLOBE_R } from "../../contract.ts";
import { add, angle, norm, tangent, turn } from "../../sim/math.ts";
import { isUnder } from "../../sim/dig.ts";
import { stands } from "./brief.ts";

/** Shows the way to the next thing to do when it is not in the picture: a fire, the cave, a present or a child without one. And to the lake when the tank is empty. */
export type Way = { kind: "flame" | "smoke" | "drop" | "gift" | "kid" | "wheel" | "house" | "line" | "light" | "pile" | "carrot" | "signal"; /** The thing itself, for a tap on the sign. */ target: V3; /** Where to steer, in radians: 0 is ahead, positive is to the right. */ bearing: number; /** The place itself, when it is in the picture. */ at?: [number, number] };
export type Edge = "top" | "right" | "bottom" | "left";

/** Seconds without a goal in view before the sign comes. The view turns to the cave by itself first. */
export const WAIT = { flame: 1, smoke: 2, drop: 0, gift: 1, kid: 0, wheel: .4, house: 1, line: 0, light: .5, pile: .5, /** The fire is there in some seconds. */ carrot: 0, signal: .5 };
/** A fire farther away than this, in metres: the rules turn the rocket and the view to it by themselves when nobody steers. The sign waits so long, and says where only when that does not help. */
const TURNS = 11, TURNING = 2.6;
/** The search for the burning window or the hot lid: the player looks alone. The sign shows the right one after this many seconds of the search, after so many without a tap, or after so many wrong ones. Who has lost here before gets it soon. */
const SEEK = 18, STILL = 10, WRONG = 2, AFTER_LOSS = 3, /** So long after a wrong window the fire has moved. */ MOVES = 1.8;
/** A new goal must be this much nearer, in metres, so that the sign does not jump between two fires. */
const STICK = 2.5;
/** Radians past a corner before the sign changes to the other edge. */
const CORNER = .14;

type Spot = { pos: V3; /** A little above the ground, where the eye looks for it. */ high: V3 };
type Goal = { key: number; spots: Spot[] };

const single = (pos: V3, key: number, up = 1): Goal => ({ key, spots: [{ pos, high: add(pos, norm(pos), up) }] });

/** Sea planet: this fire burns in the fog, and the light lies elsewhere. */
export const hidden = (s: LevelState, f: LevelState["fires"][number]): boolean => s.phase === "planet" && !!s.beam && !(s.beam.on && s.beam.to === f.source);

/** What is left to do: each fire, where one source is one fire, or the cave when all are out. After the boss the presents, and children while one is on board. */
function goals(s: LevelState, kids: V3[]): { kind: Way["kind"]; list: Goal[] } | null {
  if (s.phase === "presents") {
    if (s.party > 0) return null;
    const free = s.things.filter((t) => t.kind === "present").map((t) => single(t.pos, t.id, 0));
    return { kind: "gift", list: s.presents.held > 0 || !free.length ? kids.flatMap((k, i) => (s.kidsGiven?.includes(i) ? [] : [single(k, -1 - i)])) : free };
  }
  if (s.phase !== "planet") return null;
  // Nobody runs after a car that drives: only the one that stands at the red light counts.
  if (s.cars && s.part === "fires" || s.tanker) { const f = stands(s); return { kind: "flame", list: f ? [single(f.pos, f.id)] : [] }; }
  const list: Goal[] = [];
  for (const f of s.fires) {
    // In the fog a fire has no exact place. Only the light shows one. In the earth nobody sees it: the carrot shows where it goes.
    if (f.size <= .02 || hidden(s, f) || isUnder(f)) continue;
    const key = f.source ?? -1 - f.id, one = single(f.pos, key), same = list.find((g) => g.key === key);
    if (same) same.spots.push(...one.spots); else list.push(one);
  }
  if (list.length || !s.opening || s.fires.some((f) => f.size > .02)) return { kind: "flame", list };
  return { kind: "smoke", list: [single(s.opening.pos, 0, 0)] }; // the way in itself must be in view, not only the smoke over it
}

/** The picture tells what lies inside its frame. The far side of the globe must be left out here: the eye flies behind and above the rocket. */
export function inView(spot: V3, s: LevelState, project: (p: V3) => [number, number] | null): boolean {
  const at = project(spot);
  if (!at || at[0] < .02 || at[0] > .98 || at[1] < .02 || at[1] > .98) return false;
  const up = norm(s.rocket.pos), eye = add(add(s.rocket.pos, tangent(s.rocket.view ?? s.rocket.nose, up), -7.4), up, 6.7);
  const reach = (p: V3) => Math.acos(Math.min(1, GLOBE_R / Math.hypot(...p)));
  return angle(norm(eye), norm(spot)) < reach(eye) + reach(spot);
}

/** The hidden fire that is looked for now: how many wrong places are open, and whether everybody can see it already. */
function hunt(s: LevelState): { wrong: number; known: boolean } | null {
  if (s.phase !== "planet" || !s.opening) return null;
  if (s.search) return s.tip === "window" ? { wrong: s.search.windows.filter((w) => w.open > 0).length, known: false } : null;
  if (s.lids) return s.tip === "lid" || s.tip === "test" || s.tip === "wax" ? { wrong: s.lids.all.filter((l, i) => i !== s.lids!.hot && l.open > 0).length, known: s.lids.all[s.lids.hot].wet === 1 } : null;
  return null;
}

export function createWay() {
  let lost = 0, kind: Way["kind"] = "flame", held: number | null = null, sought = 0, told = false, wrong = 0, calm = 0;
  return {
    /** The right window or lid has its sign: the hand may tap on it. */
    get told() { return told; },
    /** Null while nothing must be shown. `lakes` only while the tank is empty: then water comes first. `kids` are the places of all children. */
    step(s: LevelState, dt: number, project: (p: V3) => [number, number] | null, lakes: V3[] | null = null, kids: V3[] = [], /** The middle of a washing line that smokes in view. */ line: V3 | null = null, /** The windows or lids that nobody has opened. */ places: V3[] = [], /** Where the fire is, when `state.opening` does not say it. */ hot: V3 | null = null, /** What comes before every fire: the lighthouse from the lamp down to its foot, the windmill, the pile of leaves that is in danger, the carrot that wiggles, or the next traffic light. `at`: where a tap on the sign goes, when that is another place. `now`: without a pause. */ first: { kind: "light" | "pile" | "carrot" | "signal"; spots: V3[]; at?: V3; now?: boolean } | null = null): Way | null {
      const seek = hunt(s), hides = !!s.search || !!s.lids;
      if (!hides || s.phase !== "planet") { sought = wrong = calm = 0; told = false; }
      if (line) { kind = "line"; lost = 0; held = null; return { kind, target: line, bearing: 0, at: project(line)! }; }
      if (s.phase === "presents" && s.give && s.party <= 0) {
        // A present is on board. The child that gets it is marked at once, and stays marked until it has it.
        kind = "kid"; lost = 0; held = null;
        const target = s.give.pos, head = add(target, norm(target), 1.7), seen = inView(head, s, project);
        const up = norm(s.rocket.pos), heading = tangent(s.rocket.view ?? s.rocket.nose, up);
        return { kind, target, bearing: -turn(heading, tangent(target, up), up), ...(seen ? { at: project(head)! } : {}) };
      }
      // The box of the giant present needs a wheel, and one floats beside it: it is marked until somebody has it.
      const wheel = s.phase === "planet" && s.tip === "box" && s.goal?.kind !== "thing" && !s.slots.some((x) => x?.kind === "wheel") ? s.things.find((t) => t.kind === "wheel") : undefined;
      if (wheel) {
        lost = kind === "wheel" ? lost + dt : 0; kind = "wheel"; held = null;
        if (lost < WAIT.wheel) return null;
        const seen = inView(wheel.pos, s, project);
        return { kind, target: wheel.pos, bearing: -turn(tangent(s.rocket.view ?? s.rocket.nose, norm(s.rocket.pos)), tangent(wheel.pos, norm(s.rocket.pos)), norm(s.rocket.pos)), ...(seen ? { at: project(add(wheel.pos, norm(wheel.pos), wheel.r))! } : {}) };
      }
      // It is dark: the lighthouse comes before every fire. In view, the hand taps it.
      // The wind turns, or leaves begin to smoke: the same for the windmill and for the pile.
      if (s.phase === "planet" && first?.spots.length && (!s.goal || s.goal.kind === "spot" || ((first.kind === "carrot" || first.kind === "signal") && s.goal.kind === "fire"))) { // the fire that was tapped is in the earth now
        const { spots } = first;
        if (spots.some((p) => inView(p, s, project))) { lost = 0; kind = first.kind; return null; }
        lost = kind === first.kind ? lost + dt : 0; kind = first.kind; held = null;
        return lost < (first.now ? 0 : WAIT[kind]) ? null : { kind, target: first.at ?? spots[0]!, bearing: -turn(tangent(s.rocket.view ?? s.rocket.nose, norm(s.rocket.pos)), tangent(spots[0]!, norm(s.rocket.pos)), norm(s.rocket.pos)) };
      }
      // The rocket is on its way already.
      if (s.goal && s.goal.kind !== "spot") { lost = 0; held = null; return null; }
      // On a deck or in a cave the ground is flat.
      const flat = s.phase === "inside", up: V3 = flat ? [0, 1, 0] : norm(s.rocket.pos), far = (p: V3) => (flat ? Math.hypot(p[0] - s.rocket.pos[0], p[2] - s.rocket.pos[2]) : angle(up, norm(p)) * GLOBE_R);
      const heading = tangent(s.rocket.view ?? s.rocket.nose, up), bearing = (p: V3) => -turn(heading, tangent(flat ? add(p, s.rocket.pos, -1) : p, up), up);
      if (lakes?.length) {
        kind = "drop"; lost = 0; held = null;
        const target = lakes.reduce((a, b) => (far(b) < far(a) ? b : a)), seen = inView(target, s, project);
        return { kind, target, bearing: bearing(target), ...(seen ? { at: project(target)! } : {}) };
      }
      if (seek) {
        sought += dt;
        const target = hot ?? s.opening!.pos, seen = inView(target, s, project);
        // Somebody looks out, and behind a window the fire then moves on: until then no sign.
        if (seek.wrong !== wrong) { wrong = seek.wrong; calm = MOVES; }
        if ((calm -= dt) > 0) { lost = 0; return null; }
        told ||= seek.known || wrong >= WRONG || sought > (s.setup.losses > 0 ? AFTER_LOSS : SEEK) || (s.idle ?? 0) > STILL;
        // For a moment the picture shows the town, and the rocket is somewhere else.
        if (s.show) { lost = 0; return null; }
        if (told) { kind = "smoke"; held = null; return { kind, target, bearing: bearing(target), ...(seen ? { at: project(target)! } : {}) }; }
        // Until then it shows the way to the houses or the hill, and only when none of them is in view.
        if (!places.length || places.some((w) => inView(w, s, project))) { lost = 0; return null; }
        lost = kind === "house" ? lost + dt : 0; kind = "house"; held = null;
        if (lost < WAIT.house) return null;
        // A tap on the sign flies to the front of the hill: from there all lids are in the picture.
        const near = s.lids ? s.opening!.pos : places.reduce((a, b) => (far(b) < far(a) ? b : a));
        return { kind, target: near, bearing: bearing(near) };
      }
      if (hides && kind === "house") kind = "smoke";
      const left = goals(s, kids);
      if (hides && left?.kind === "smoke") { lost = 0; held = null; return null; }
      if (!left?.list.length || left.kind !== kind || left.list.some((g) => g.spots.some((p) => inView(p.high, s, project)))) {
        lost = 0; held = null; kind = left?.kind ?? "flame";
        return null;
      }
      lost += dt;
      if (lost < WAIT[kind] || (kind === "flame" && !s.cars && lost < TURNING && left.list.every((g) => g.spots.every((p) => far(p.pos) > TURNS)))) return null;
      let target: V3 = up, key = 0, least = Infinity;
      for (const g of left.list) for (const p of g.spots) {
        const d = far(p.pos) - (g.key === held ? STICK : 0);
        if (d < least) { least = d; key = g.key; target = p.pos; }
      }
      held = key;
      return { kind, target, bearing: bearing(target) };
    },
  };
}

/** The edge of the picture on the side of the goal. `now` keeps its place a little past the corner. */
export function edgeFor(bearing: number, now: Edge | null): Edge {
  const a = Math.abs(bearing), stay = (e: Edge) => (now === e ? CORNER : now ? -CORNER : 0);
  if (a < .7 + stay("top")) return "top";
  if (a > 2.35 - stay("bottom")) return "bottom";
  return bearing > 0 ? "right" : "left";
}

/** What must stay clear, in pixels of the stage: the sign never lies on hearts, pause, buttons, or under the steering hand. */
export type Free = {
  /** The stage without the unsafe borders. */
  l: number; t: number; r: number; b: number;
  /** Half the size of the sign. */
  half: number;
  /** Lower right corner of the hearts, lower left corner of pause, and the upper inner corner of the buttons. */
  status: [number, number]; pause: [number, number]; controls: [number, number];
  /** The row of the level at the top: left, right, and its lower edge. */
  row: [number, number, number];
  leftHand: boolean;
};

const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));

/** The highest place for a sign at x: the row of the level stays clear. */
export const roof = (x: number, f: Free) => (x + f.half > f.row[0] && x - f.half < f.row[1] ? Math.max(f.t, f.row[2]) : f.t);

/** The middle of the sign: at the edge, on the line from the middle of the picture toward the goal, pushed out of everything that must stay clear. */
export function placeSign(edge: Edge, bearing: number, f: Free): [number, number] {
  const cx = (f.l + f.r) / 2, cy = (f.t + f.b) / 2, w = f.r - f.l, h = f.b - f.t, k = f.half;
  // Under the row of the level, never on it.
  const under = (x: number): [number, number] => [x, roof(x, f) + k];
  if (edge === "top") {
    return under(within(cx + Math.tan(bearing) * h / 2, f.status[0] + k, f.pause[0] - k));
  }
  if (edge === "bottom") {
    const hand = w * .3, x = cx - Math.tan(bearing) * h / 2;
    return [f.leftHand ? within(x, f.controls[0] + k, f.r - hand - k) : within(x, f.l + hand + k, f.controls[0] - k), f.b - k];
  }
  const right = edge === "right", corner = right ? f.pause : f.status, buttons = right !== f.leftHand;
  const lo = corner[1] + k, hi = (buttons ? f.controls[1] : f.t + h * .74) - k;
  // A low phone has no room between the corner and the buttons. There the sign stands beside the corner.
  if (lo > hi) return under(corner[0] + (right ? -k : k));
  return [right ? f.r - k : f.l + k, within(cy - w / 2 / Math.tan(Math.abs(bearing)), lo, hi)];
}
