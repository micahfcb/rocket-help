/**
 * The orange planet hides the last fire behind one of many lit windows. Its curtain is burnt, moves and flickers. The other windows are quiet.
 *
 * Nothing burns outside: a tap on a house flies the rocket before its window. It looks in for a moment, and the window opens. Somebody funny looks out,
 * or the fire is there, and the rocket flies in. Whoever hovers before a window finds the same. A wrong guess costs nothing but the way: the fire moves on
 * to a house near by, at most WRONG times. Then it stays where it is. An open window stays open, so the choice gets smaller with every guess.
 */
import type { V3 } from "../contract.ts";
import { GLOBE_R, STEP } from "../contract.ts";
import type { HideRules } from "./hiding.ts";
import { flat, windowGate, windowOf } from "./ground.ts";
import { clamp01, norm, scale } from "./math.ts";
import type { World } from "./world.ts";

/** Seconds that the rocket looks in, and that a window takes to open. */
const LOOK = 0.7, OPENS = 0.5;
/** Metres from the place before a window at which the rocket looks in. */
const NEAR = 2;
const WRONG = 2;
/** The fire moves on this long after the wrong window has opened: time to see who is there. */
const MOVES = 1.1;
/** Lower than this the rocket flies while it looks in, so that it sees the window and not the roof. */
export const LOOK_LOW = 1.5;
/** A tap this near to the middle of a house means its window. */
export const HOUSE_NEAR = 2.6;

type Own = { opened: number[]; wrong: number; /** Seconds until the fire moves on, or -1. */ moves: number };
const own = (w: World) => w.own.search as Own;
const quiet = (w: World) => w.s.fires.every((f) => f.size === 0);

/** The house that a tap or a finger on the ground means now, or -1. */
export function houseAt(w: World, at: V3): number {
  const s = w.s;
  if (!s.search || s.phase !== "planet" || !quiet(w)) return -1;
  let best = -1, least = HOUSE_NEAR;
  w.rules.def.houses.forEach((h, i) => { const d = flat(at, h.dir); if (d < least && !shut(w, i)) { least = d; best = i; } });
  return best;
}
/** Nothing to look for here: the window is open already, or the house has burnt. */
export const shut = (w: World, house: number) => own(w).opened.includes(house) || w.s.housesLost.includes(house);
/** Where the rocket goes for a house. */
export const before = (w: World, house: number): V3 => scale(windowGate(w.rules.def, house), GLOBE_R);

export const windows: HideRules = {
  trailAfter: 9,
  start(w) {
    const def = w.rules.def, all = def.opening.houses!, house = all[Math.floor(w.rnd() * all.length)], from = Math.floor(w.rnd() * 3);
    w.own.search = { opened: [], wrong: 0, moves: -1 } satisfies Own;
    w.s.search = { house, at: null, look: 0, windows: def.houses.map((_, i) => ({ who: (i + from) % 3, open: 0 })) };
    return norm(windowOf(def, house).pos);
  },
  place(w) { const { pos, out } = windowOf(w.rules.def, w.s.search!.house); return { pos, normal: out }; },
  gate: (w) => windowGate(w.rules.def, w.s.search!.house),
  /** The view goes to the town and not to the window: finding it is the game. */
  view: (w) => scale(w.rules.def.party!.dir, GLOBE_R + 2),
  smoke: () => 0.35,
  step(w) {
    const s = w.s, q = s.search!, o = own(w), def = w.rules.def, calm = quiet(w), r = norm(s.rocket.pos);
    if (o.moves >= 0 && (o.moves -= STEP) < 0) move(w, r);
    if (s.housesLost.includes(q.house) && !o.opened.includes(q.house)) move(w, r);
    let at: number | null = null, least = NEAR;
    if (calm && (s.rocket.speed < 5 || s.goal?.kind === "house")) def.houses.forEach((_, i) => { const d = flat(r, windowGate(def, i)); if (d < least && !shut(w, i)) { least = d; at = i; } });
    const now = s.search!;
    s.search = { ...now, at, look: at === null ? 0 : clamp01((at === now.at ? now.look : 0) + STEP / LOOK), windows: now.windows.map((x, i) => (o.opened.includes(i) && x.open < 1 ? { ...x, open: Math.min(1, x.open + STEP / OPENS) } : x)) };
    if (at !== null && s.search.look === 1) open(w, at);
    s.tip = calm && s.search.at === null && !o.opened.includes(s.search.house) ? "window" : null;
    return o.opened.includes(s.search.house) ? s.search.windows[s.search.house].open : 0;
  },
};

function open(w: World, house: number) {
  const s = w.s, q = s.search!, o = own(w), here = house === q.house && o.moves < 0;
  o.opened.push(house); s.search = { ...q, at: here ? house : null, look: here ? 1 : 0 };
  if (s.goal?.kind === "house") s.goal = null;
  w.events.push({ e: "who", house, who: here ? -1 : q.windows[house].who, pos: windowOf(w.rules.def, house).pos });
  if (!here && o.wrong++ < WRONG) o.moves = MOVES;
}

/** The fire goes to one of the two nearest houses that nobody has opened. */
function move(w: World, r: V3) {
  const s = w.s, q = s.search!, def = w.rules.def, free = def.opening.houses!.filter((i) => i !== q.house && !shut(w, i)).sort((a, b) => flat(r, def.houses[a].dir) - flat(r, def.houses[b].dir)).slice(0, 2);
  if (!free.length) return;
  const to = free[Math.floor(w.rnd() * free.length)], { pos, out } = windowOf(def, to);
  w.events.push({ e: "wander", from: q.house, to, pos });
  s.search = { ...q, house: to }; s.opening = { ...s.opening!, pos, normal: out };
}
