/** Scripted players. They see what the screen shows (the state), late and a little wrong, and answer only with an Input. */
import type { Fire, Found, Input, LevelState, Thing, V3 } from "../../contract.ts";
import { ARENA_X, ARENA_Y, STEP } from "../../contract.ts";
import { DEEP } from "../breath.ts";
import { inShaft } from "../cave.ts";
import { angle, dist, norm, rotate, scale } from "../math.ts";
import { LAND_BIG } from "../phases/climb-plan.ts";
import { placeRules } from "../places.ts";
import { targetsOf } from "../targets.ts";
import { createRnd, type Rnd } from "../rng.ts";
import { HOUSE_RISK } from "../tuning.ts";
import { raceFire, trickPot } from "./farm.ts";
import { stopCars, tapRow, trickLight } from "./race.ts";
import { betweenSails, tendPiles, trickBoot } from "./autumn.ts";
import { bearing, blank, createHand, dragTo, flyTo, letGo, type Hand } from "./finger.ts";
import { openPresent, trickHose } from "./green.ts";
import { findLid, trickClock } from "./honey.ts";
import { meltFalls, meltIce, trickLetters } from "./ice.ts";
import { THINKS, dreaming, noticed, type Mind } from "./mind.ts";
import { findWindow, trickTeeth } from "./orange.ts";
import { trickUnicorn } from "./red.ts";
import { lookForLight, trickUmbrella } from "./sea.ts";
import { fooled, tapBall, trickGlove } from "./tree.ts";
import { DIGGY, SKILLS, STRONG_WAITER, WAITER, WINDY, type Skill, type Skilled } from "./skills.ts";

export type Player = (s: LevelState) => Input;
export const LAZY = ["none", "masher", "tapper", "collector", "pulser", "poker"] as const;
export type PlayerName = (typeof LAZY)[number] | Skilled | "waiter" | "excited" | "excited long" | "strong waiter" | keyof typeof WINDY | keyof typeof DIGGY;
export const PLAYERS: PlayerName[] = [...LAZY, "slow", "sloppy", "beginner", "weak", "average", "strong", "shooter", "planner", "excited", "excited long"];

export function createPlayer(name: PlayerName, seed: number): Player {
  const rnd = createRnd(seed * 7919 + 13);
  switch (name) {
    case "none": return none();
    case "masher": return masher(rnd);
    case "tapper": return tapper(rnd);
    case "collector": return collector(rnd);
    case "pulser": return pulser(rnd);
    case "poker": return poker(rnd);
    case "excited": case "excited long": return excited(name === "excited", person(SKILLS.beginner, rnd), rnd);
    case "waiter": return person(WAITER, rnd);
    case "strong waiter": return person(STRONG_WAITER, rnd);
    case "slow": return oneFinger(SKILLS.slow.every, person(SKILLS.slow, rnd));
    default: return person(name in DIGGY ? DIGGY[name as keyof typeof DIGGY] : name in WINDY ? WINDY[name as keyof typeof WINDY] : SKILLS[name as Skilled], rnd);
  }
}
/** A finger that is not on the glass starts from nothing at the next touch. */
const lifted = (h: Hand, i: Input): Input => { if (!i.touch) letGo(h); return i; };

// ------------------------------------------------------------ lazy players

/** Starts the rocket, and then touches nothing. */
const none = (): Player => (s) => ({ ...blank(), launch: s.phase === "launch" && s.launchRing < 0.4 });

/** Holds every button and drifts. */
function masher(rnd: Rnd): Player {
  const a = rnd.range(0, 6), b = rnd.range(0.6, 1.4);
  return (s) => {
    const i = blank(), t = s.time;
    i.launch = s.phase === "launch" ? s.launchRing < 0.7 : Math.floor(t * 4) % 2 === 0;
    i.water = true; i.fire = true; i.touch = true;
    i.dx = Math.cos(t * b + a) * 0.5 * STEP; i.dy = Math.sin(t * b * 0.7 + a) * 0.5 * STEP;
    const on = Math.floor(t * 3) % 2 === 0;
    i.slots = [on, on, on];
    return i;
  };
}
/** Taps everything steadily and stays where it is. */
function tapper(rnd: Rnd): Player {
  const beat = rnd.range(2, 4);
  return (s) => {
    const i = blank(), on = Math.floor(s.time * beat) % 2 === 0;
    i.launch = s.phase === "launch" ? s.launchRing < 0.7 : on;
    i.water = on; i.slots = [on, !on, on];
    return i;
  };
}
/** Flies to everything that it can collect and to every fire, taps, and never dodges. */
function collector(rnd: Rnd): Player {
  const h = createHand(2, 0.12, rnd);
  return (s) => {
    const i = blank(), on = Math.floor(s.time * 3) % 2 === 0;
    i.launch = s.phase === "launch" ? s.launchRing < 0.7 : false;
    i.water = on; i.slots = [on, !on, on];
    if (s.phase === "climb") {
      const t = wanted(s, () => 1);
      if (t) dragTo(h, s, i, t.pos[0], t.pos[2], 25); else letGo(h);
    } else if (s.phase === "planet" || s.phase === "inside") {
      const f = s.fires.filter((x) => x.size > 0).sort((a, b) => dist(a.pos, s.rocket.pos) - dist(b.pos, s.rocket.pos))[0];
      const to = f?.pos ?? s.opening?.pos;
      if (to) flyTo(h, s, i, to, f ? 5.5 : 0.5);
    } else if (s.phase === "boss") {
      const t = s.things.find((x) => x.skin !== LAND_BIG);
      if (t) dragTo(h, s, i, t.pos[0], t.pos[1], 30); else letGo(h);
    } else if (s.phase === "presents") { if (s.friends) i.launch = s.friends.ready; else givePresents(h, s, i, false); }
    return lifted(h, i);
  };
}

/** Where a finger lands that hits the picture anywhere, as the pointer of the game would tell it. A thing under it gets the touch: that is luck, and no choice. */
function anywhere(s: LevelState, rnd: Rnd): V3 {
  const r = s.rocket, x = rnd.range(-1, 1), y = rnd.range(-1, 1);
  let at: V3;
  if (s.phase === "climb") at = [x * 8, r.pos[1], y * 5];
  else if (s.phase === "planet" || s.phase === "presents" || s.phase === "inside") {
    const flat = s.phase === "inside", up: V3 = flat ? [0, 1, 0] : norm(r.pos), way = rotate(r.view ?? r.nose, up, x * 0.8), d = 2 + 7 * (y + 1);
    at = flat ? [r.pos[0] + way[0] * d, 0, r.pos[2] + way[2] * d] : scale(norm([0, 1, 2].map((k) => up[k] * Math.cos(d / 16) + way[k] * Math.sin(d / 16)) as V3), 16);
  } else at = [x * ARENA_X * 1.1, y * ARENA_Y * 1.1, 0];
  const near = targetsOf(s).map((t) => ({ t, d: dist(t.pos, at) })).sort((a, b) => a.d - b.d)[0];
  return near && near.d < 2 ? near.t.pos : at;
}
/** Two thumbs that never look: one lets the water run and stops it again, the other taps any place and any weapon. */
function pulser(rnd: Rnd): Player {
  const fast = rnd.range(0.2, 0.6); let water = false, turn = 0, next = 0;
  return (s) => {
    const i = blank();
    if (s.phase === "launch") { i.launch = s.launchRing < 0.7; return i; }
    if (s.time >= turn) { water = !water; turn = s.time + (water ? rnd.range(1, 4) : rnd.range(0.5, 2)); }
    i.water = water;
    if (s.time >= next) { next = s.time + fast + rnd.range(0, 0.4); i.launch = true; if (rnd() < 0.5) i.tap = anywhere(s, rnd); else i.slots[Math.floor(rnd() * s.slots.length)] = true; }
    return i;
  };
}
/** One finger that taps anywhere, buttons too, and sometimes stays for a moment. */
function poker(rnd: Rnd): Player {
  let next = 0, until = 0, what = 0, at: V3 = [0, 0, 0];
  return (s) => {
    const i = blank();
    if (s.phase === "launch") { i.launch = s.launchRing < 0.7; return i; }
    if (s.time >= next) { what = rnd(); at = anywhere(s, rnd); until = s.time + (rnd() < 0.4 ? 0.8 : 0.09); next = Math.max(until, s.time) + rnd.range(0.1, 0.35); i.launch = true; if (what < 0.88 && until - s.time < 0.1) i.tap = at; }
    if (s.time >= until) return i;
    if (what < 0.88) { if (until - s.time > 0.1 || i.tap === undefined) { i.touch = true; i.at = at; } } else if (what < 0.92) i.water = true; else if (what < 0.94) i.fire = true; else i.slots[Math.floor((what - 0.94) / 0.06 * s.slots.length)] = true;
    return i;
  };
}

const SMALL = new Set(["wheel", "star", "ornament", "land", "sprinkle"]);
/** The best thing ahead that the rocket can still reach. */
function wanted(s: LevelState, worth: (t: Thing) => number): Thing | null {
  let best: Thing | null = null, most = 0;
  for (const t of s.things) {
    const dy = t.pos[1] - s.rocket.pos[1];
    if (!SMALL.has(t.kind) || t.skin === LAND_BIG && t.kind === "land" || dy < 1 || dy > 34) continue;
    const side = Math.hypot(t.pos[0] - s.rocket.pos[0], t.pos[2] - s.rocket.pos[2]);
    if (side / 12 > dy / 14) continue;
    const v = (worth(t) * (t.kind === "sprinkle" ? 1 : 5)) / (4 + dy + side);
    if (v > most) { most = v; best = t; }
  }
  return best;
}

// ------------------------------------------------------------ people

/** One finger that never steers: `every` seconds lie between a tap or a new press and the next one. A tap somewhere else lets go of the button. */
function oneFinger(every: number, wants: Player): Player {
  let last = -every, water = false, fire = false;
  return (s) => {
    const i = wants(s), free = s.time - last >= every - 1e-6;
    i.touch = false; i.at = undefined;
    if (s.phase === "launch") return i;
    const slot = i.slots.some((x) => x), act = !!i.tap || slot || i.launch;
    if (act && !free) { i.tap = undefined; i.slots = [false, false, false]; i.launch = false; }
    if (act && free) { last = s.time; i.water = i.fire = false; }
    else if ((i.water && !water) || (i.fire && !fire)) { if (free) last = s.time; else i.water = i.fire = false; }
    water = i.water; fire = i.fire;
    return i;
  };
}

/**
 * A child who gets excited in a fight: at the start, and once more in each stage, it presses everything for 6 to 10 s. Then it keeps still for 2 to 3 s, looks, and goes on like the beginner.
 * With `looks` it stops 1 s after the picture that says slow down (`state.wild`). Without it, it presses on to the end.
 */
function excited(looks: boolean, plays: Player, rnd: Rnd): Player {
  let stage = -1, next = Infinity, until = 0, still = 0, saw = 0, tap = 0;
  return (s) => {
    if (s.phase !== "boss") return plays(s);
    const start = () => { until = s.time + rnd.range(6, 10); still = 0; saw = 0; next = Infinity; };
    if (s.boss!.stage !== stage) { if (stage < 0) start(); stage = s.boss!.stage; next = s.time + rnd.range(until > s.time ? 12 : 3, 18); }
    if (s.time >= next && s.time >= still) start();
    if (s.time < until) {
      if (s.wild) saw += STEP;
      if (!looks || saw < 1) {
        const i = blank(); i.water = s.time % 3 < 2;
        if (s.time >= tap) { tap = s.time + rnd.range(0.2, 0.5); if (rnd() < 0.5) i.tap = anywhere(s, rnd); else i.slots[Math.floor(rnd() * s.slots.length)] = true; }
        return i;
      }
      until = s.time;
    }
    if (until && !still) still = s.time + rnd.range(2, 3);
    return s.time < still ? blank() : plays(s);
  };
}

function person(k: Skill, rnd: Rnd): Player {
  const m: Mind = {
    k, rnd, h: createHand(k.hand, k.wrong, rnd, k.taps), seen: new Map(), dream: 0, fire: -1, refill: false, empty: 0, wander: 0, heading: 0,
    dodge: null, signs: 0, uses: true, act: "", lure: false, pick: true, trick: null, ice: null,
  };
  const release = 0.92 + rnd.range(-1, 1) * k.wrong * 0.9;
  return (s) => {
    const i = blank();
    switch (s.phase) {
      case "launch": i.launch = s.time > 0.6 + k.late && s.launchRing < Math.min(0.99, release) && (s.launchRing > 0 || s.t < 9); break;
      case "climb": climb(m, s, i); break;
      case "planet": case "inside": fight(m, s, i); break;
      case "boss": boss(m, s, i); break;
      case "presents": if (s.friends) i.launch = s.friends.ready && noticed(m, s, "map", 1); else if (!dreaming(m)) givePresents(m.h, s, i, k.plans, k.sees); break;
      // Films: only somebody who has seen them presses the button.
      default: i.launch = s.setup.losses > 0 && s.t > 0.8 + k.late && Math.floor(s.t * 4) % 2 === 0;
    }
    return lifted(m.h, i);
  };
}

function climb(m: Mind, s: LevelState, i: Input) {
  if (dreaming(m)) return;
  const { k, h } = m, r = s.rocket, needs = placeRules(s.setup.place).needs;
  // The burning lump: get in line, and hold water.
  const ember = s.fires.find((f) => f.size > 0 && f.pos[1] - r.pos[1] > 0 && f.pos[1] - r.pos[1] < 16);
  if (ember && noticed(m, s, `ember${ember.id}`)) { i.water = true; dragTo(h, s, i, ember.pos[0], ember.pos[2], 25); return; }
  // Something in the way comes first.
  for (const t of s.things) {
    if (t.kind !== "monster" && !(t.kind === "land" && t.skin === LAND_BIG)) continue;
    const dy = t.pos[1] - r.pos[1], dx = r.pos[0] - t.pos[0], dz = r.pos[2] - t.pos[2];
    if (dy < -1 || dy > 24 || Math.hypot(dx, dz) > t.r + 1.4) continue;
    if (!noticed(m, s, `rock${t.id}`)) continue;
    if (t.kind === "monster" && k.plans && dy < 13) { i.water = true; return; }
    const side = dx === 0 ? 1 : Math.sign(dx), x = t.pos[0] + side * (t.r + 1.8);
    dragTo(h, s, i, Math.abs(x) > 7 ? t.pos[0] - side * (t.r + 1.8) : x, r.pos[2], 25);
    return;
  }
  if (s.tip === "signal" && tapRow(m, s, i)) return;
  if (s.tip === "mirror" && tapBall(m, s, i)) return;
  const t = wanted(s, (x) => {
    if (!noticed(m, s, `see${x.id}`)) return 0;
    if (x.kind === "sprinkle") return 1;
    if (!k.plans) return 1.2;
    // The planner keeps the thing that the clue asks for, and adds land to lure with.
    if (x.kind === needs) return 4;
    const has = s.slots.filter((q) => q).map((q) => q!.kind);
    return has.includes(x.kind as Found) || has.length < s.slots.length ? (x.kind === "land" ? 2 : 0.6) : 0;
  });
  if (t) dragTo(h, s, i, t.pos[0], t.pos[2], 25); else letGo(h);
}

function fight(m: Mind, s: LevelState, i: Input) {
  const { k, h } = m, r = s.rocket;
  const place = placeRules(s.setup.place).def;
  if (s.phase === "inside" && !place.inside.deck && !place.inside.heap && !place.inside.hall && (place.inside.shaft ? inShaft(place, r.pos) : r.pos[2] > -place.inside.length - 2.5)) return; // the tunnel leads by itself
  if (dreaming(m)) return;
  const burning = s.fires.filter((f) => f.size > 0);
  if (!burning.length) {
    if (!s.opening) return;
    if (s.search && s.phase === "planet") { if (!findWindow(m, s, i)) search(m, s, i); return; }
    if (s.lids && s.phase === "planet") { if (!findLid(m, s, i)) search(m, s, i); return; }
    if (s.opening.layers) { if (!openPresent(m, s, i)) search(m, s, i); return; }
    if (s.opening.glow && s.opening.open < 1) { if (!meltIce(m, s, i)) search(m, s, i); return; }
    // No fire outside. The smoke shows the way in, once it is over the horizon.
    const at = bearing(s, s.opening.pos);
    if (at.d / 16 < k.sees && noticed(m, s, "smoke", k.plans ? 0 : 0.8)) flyTo(h, s, i, s.opening.pos, 0.3);
    else search(m, s, i);
    return;
  }
  if (s.holes && raceFire(m, s, i)) return;
  if (s.cars && !m.refill && stopCars(m, s, i)) return;
  if (s.phase === "inside" && meltFalls(m, s, i)) return;
  if (s.beam && s.phase === "planet" && lookForLight(m, s, i)) return;
  if (s.piles && s.phase === "planet" && !m.refill && tendPiles(m, s, i)) return;
  // Refill: let go until it is full enough. The planner goes over a lake if one is near.
  if (s.tank === 0) m.empty += STEP; else m.empty = 0;
  if (m.empty > k.stubborn) m.refill = true;
  if (m.refill) {
    // The planner fills only what the next fire needs.
    const next = k.plans ? choose(m, s, burning) : undefined;
    if (s.tank >= (next ? Math.min(0.98, work(s, next) / 5 + 0.08) : 0.75)) m.refill = false;
    else { water(m, s, i, burning); return; }
  }
  let f = burning.find((x) => x.id === m.fire);
  if (!f) {
    f = choose(m, s, burning);
    if (!f) { search(m, s, i); return; }
    if (!noticed(m, s, `fire${f.id}`)) return;
    m.fire = f.id;
  }
  if (s.mirrors && fooled(m, s, i, f)) return;
  // The planner puts out the spark, and so the leap does not happen.
  if (k.plans) f = burning.find((x) => sparkOf(s, x) && noticed(m, s, `spark${x.id}`) && bearing(s, x.pos).d < 14) ?? f;
  // The planner arrives with a full tank.
  if (k.plans && s.tank < Math.min(1, work(s, f) / 5) - 0.1 && bearing(s, f.pos).d > (wayOf(s, f) === "group" ? 8 : 12) && s.phase === "planet") { m.refill = true; return; }
  const there = flyTo(h, s, i, f.pos, s.setup.powers.includes("reach") ? 7 : 5.8), at = bearing(s, f.pos);
  if (there || (at.d < 8.5 + k.wrong * 2 && Math.abs(at.off) < 0.5 + k.wrong)) i.water = (!k.waits || flamesDuck(m, s)) && (s.phase !== "inside" || !s.mill || f.id !== s.fires[0].id || betweenSails(m, s));
}
/** It sees or hears the breath, and answers half as late as to something new: the breath comes again and again. */
function flamesDuck(m: Mind, s: LevelState) {
  if (s.breath === undefined) return true;
  if (s.breath > DEEP) { m.seen.delete("duck"); return false; }
  return noticed(m, s, "duck", -m.k.late / 2);
}

const wayOf = (s: LevelState, f: Fire) => (f.source === undefined || s.phase !== "planet" ? undefined : placeRules(s.setup.place).def.fires[f.source]?.way?.kind);
/** The mark of a landing place: a small light beside a fire that draws breath. */
const sparkOf = (s: LevelState, f: Fire) => wayOf(s, f) === "leap" && f.breath === undefined && s.fires.some((x) => x.source === f.source && x.breath !== undefined && x !== f);
/** A house stands near, or in its way. */
const threatens = (s: LevelState, f: Fire) => wayOf(s, f) === "creep" && s.housesLost.length === 0
  || placeRules(s.setup.place).def.houses.some((h, i) => !s.housesLost.includes(i) && angle(h.dir, norm(f.pos)) * 16 < HOUSE_RISK);
/** What has to be put out in one go here. */
const work = (s: LevelState, f: Fire) => (wayOf(s, f) === "group" ? s.fires.filter((x) => x.source === f.source).reduce((a, x) => a + x.size, 0) : f.size);

function choose(m: Mind, s: LevelState, burning: LevelState["fires"]) {
  let best: LevelState["fires"][number] | undefined, cost = Infinity;
  for (const f of burning) {
    const at = bearing(s, f.pos);
    if (s.phase === "planet" && at.d / 16 > m.k.sees) continue;
    if (sparkOf(s, f)) continue; // a small light on the ground: only the planner knows what it means
    let c = at.d + Math.abs(at.b) * 3 + (m.k.plans ? 0 : m.rnd() * 6);
    if (m.k.plans && s.phase === "planet") {
      if (threatens(s, f)) c -= 30;
    }
    if (c < cost) { cost = c; best = f; }
  }
  return best;
}

/** Waits for the tank, or uses what refills it at once. */
function water(m: Mind, s: LevelState, i: Input, burning: LevelState["fires"]) {
  const def = placeRules(s.setup.place).def;
  if (m.k.plans) {
    if (s.phase === "inside") {
      const pool = s.falls === 1 ? def.inside.falls!.pos : def.inside.pools[0];
      if (pool) flyTo(m.h, s, i, pool, 0.5); else letGo(m.h);
      return;
    }
    const lake = [...def.lakes.filter((l) => !l.frozen), ...(def.geysers ?? []).filter((g, n) => s.geysers![n] > 0 && bearing(s, scale(g.dir, 16)).d < 8)].map((l) => ({ p: scale(l.dir, 16), d: bearing(s, scale(l.dir, 16)).d })).sort((a, b) => a.d - b.d)[0];
    if (lake && lake.d < 17 && !burning.some((f) => bearing(s, f.pos).d < 9)) { flyTo(m.h, s, i, lake.p, 0.5); return; }
    // No water near: it flies on while the tank fills.
    const next = choose(m, s, burning);
    if (next) flyTo(m.h, s, i, next.pos, 6);
    return;
  }
  letGo(m.h);
}

/** Sprinkles that lead somewhere are followed. */
const trailOf = (s: LevelState) => s.things.filter((t) => t.kind === "sprinkle").sort((a, b) => dist(a.pos, s.rocket.pos) - dist(b.pos, s.rocket.pos))[0];

/** Nobody stops at every sprinkle of a trail: the hand goes to the last one in the picture. */
const trailEnd = (s: LevelState) => { const near = trailOf(s), all = near && s.things.filter((t) => t.kind === "sprinkle" && Math.abs(bearing(s, t.pos).off) < 1 && bearing(s, t.pos).d < 13); return all?.sort((a, b) => dist(b.pos, s.rocket.pos) - dist(a.pos, s.rocket.pos))[0] ?? near; };

/** Nothing in view: fly on, and look around. */
function search(m: Mind, s: LevelState, i: Input) {
  const trail = trailEnd(s);
  if (trail) { flyTo(m.h, s, i, trail.pos, 0.2); return; }
  m.wander -= STEP;
  if (m.wander <= 0) { m.wander = m.rnd.range(1.5, 3); m.heading = m.rnd.range(-0.7, 0.7); }
  const up = norm(s.rocket.pos), way = rotate(s.rocket.view!, up, m.heading);
  flyTo(m.h, s, i, scale(norm([up[0] + way[0], up[1] + way[1], up[2] + way[2]]), 16), 0);
}

function givePresents(h: Hand, s: LevelState, i: Input, plans: boolean, sees = 1.2) {
  const def = placeRules(s.setup.place).def, given = s.kidsGiven ?? [];
  const goals: { p: V3; c: number }[] = [];
  for (const t of s.things) if (t.kind === "present") { const at = bearing(s, t.pos); if (at.d / 16 < sees) goals.push({ p: t.pos, c: at.d + Math.abs(at.b) * 2 }); }
  if (s.presents.held > 0) def.kids.forEach((kid, n) => {
    if (given.includes(n)) return;
    const p = scale(kid.dir, 16), at = bearing(s, p);
    if (at.d / 16 < sees) goals.push({ p, c: at.d + Math.abs(at.b) * 2 - (plans ? 2 : 0) });
  });
  goals.sort((a, b) => a.c - b.c);
  if (goals[0]) flyTo(h, s, i, goals[0].p, 0.4);
  else if (trailOf(s)) flyTo(h, s, i, trailOf(s).pos, 0.2);
  else flyTo(h, s, i, scale(norm(add2(norm(s.rocket.pos), s.rocket.view!)), 16), 0);
}
const add2 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function boss(m: Mind, s: LevelState, i: Input) {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, rules = placeRules(s.setup.place), need = rules.needs;
  if (b.act !== m.act) {
    m.act = b.act; m.seen.delete("act");
    if (rules.boss.signActs.includes(b.act)) { m.dodge = { sign: b.act, on: rnd() < k.dodge, x: 0, y: 0 }; m.signs++; }
    if (b.act === rules.boss.openAct) m.uses = rnd() < k.uses;
    if (b.act === "idle") { m.lure = rnd() < Math.min(1, k.lures + (s.tip === "hide" ? 0.35 : 0) + m.signs * (k.learns ?? 0.12)); m.pick = rnd() < 0.5 + k.uses * 0.5; }
  }
  // Whoever has not tried anything in the first seconds of a long opening thinks again, and so does whoever sees the two pictures of the rescue.
  if (b.act === rules.boss.openAct && !m.uses && b.t >= THINKS && b.t % THINKS < STEP) m.uses = rnd() < k.uses + (s.stuck ? 0.35 : 0);
  if (rules.boss.id === "letters" && trickLetters(m, s, i)) return;
  if (rules.boss.id === "unicorn" && trickUnicorn(m, s, i)) return;
  if (rules.boss.id === "hose" && trickHose(m, s, i)) return;
  if (rules.boss.id === "teeth" && trickTeeth(m, s, i)) return;
  if (rules.boss.id === "umbrella" && trickUmbrella(m, s, i)) return;
  if (rules.boss.id === "pot" && trickPot(m, s, i)) return;
  if (rules.boss.id === "light" && trickLight(m, s, i)) return;
  if (rules.boss.id === "boot" && trickBoot(m, s, i)) return;
  if (rules.boss.id === "glove" && trickGlove(m, s, i)) return;
  if (rules.boss.id === "clock" && trickClock(m, s, i)) return;
  const sees = noticed(m, s, "act"), slot = s.slots.findIndex((x) => x?.kind === need);

  if (k.waste > 0 && b.act !== rules.boss.openAct && rnd() < k.waste * STEP) i.slots[rnd() < 0.5 ? 0 : 1] = true;

  // The rock in front shakes: out from behind it.
  const shaking = s.things.find((t) => t.warn && Math.abs(t.pos[0] - r.pos[0]) < t.r + 1);
  if (shaking && k.dodge > 0 && noticed(m, s, `warn${m.signs}`)) { dragTo(h, s, i, shaking.pos[0] + (shaking.pos[0] > 0 ? -4.4 : 4.4), r.pos[1], 30); return; }

  if (rules.boss.signActs.includes(b.act) || b.act === "attack") {
    if (!m.dodge?.on || !sees || (rules.boss.id === "egg" && !b.v.locked && b.act !== "attack")) return;
    // Away from the chosen place, to the side with more room.
    if (!m.dodge.x) m.dodge.x = b.v.tx > 0 ? b.v.tx - 5 : b.v.tx + 5;
    dragTo(h, s, i, m.dodge.x, r.pos[1], 30);
    return;
  }
  if (b.act === rules.boss.openAct) {
    if (!sees || !m.uses) return;
    // Nothing that works: one waits beside the rocket.
    const lies = slot < 0 && s.things.find((t) => t.kind === need);
    if (lies && noticed(m, s, `fetch${lies.id}`, -k.late / 2)) { dragTo(h, s, i, lies.pos[0], lies.pos[1], 30); return; }
    dragTo(h, s, i, b.pos[0], b.pos[1] - 0.5, 30);
    if (b.v.hard > 0) { i.water = true; return; }
    const off = Math.hypot(b.pos[0] - r.pos[0], (b.pos[1] - r.pos[1]) * 0.7);
    if (off < 2.4 + k.wrong * 2 && Math.floor(s.time * 5) % 2 === 0) {
      if (slot >= 0) i.slots[slot] = true;
      else if (!k.plans && k.waste > 0) i.slots[rnd() < 0.5 ? 0 : 1] = true; // tries what it has
    }
    return;
  }
  // Quiet moments: catch what drifts by, and stand where the charge should go.
  const thing = s.things.find((t) => !(t.kind === "land" && t.skin === LAND_BIG) && t.kind !== "drop" && !(t.kind === "ornament" && t.skin === 1) && (t.kind === need ? slot < 0 || !k.plans : !k.plans));
  if (thing && m.pick && Math.abs(thing.pos[0]) < 9.5 && noticed(m, s, `drift${thing.id}`)) { dragTo(h, s, i, thing.pos[0], thing.pos[1], 30); return; }
  if (rules.boss.id === "egg" && m.lure) {
    const rock = s.things.filter((t) => t.kind === "land" && t.skin === LAND_BIG).sort((a, c) => Math.abs(a.pos[0] - r.pos[0]) - Math.abs(c.pos[0] - r.pos[0]))[0];
    if (rock) dragTo(h, s, i, rock.pos[0], rock.pos[1] + 1, 30);
    const piece = s.slots.findIndex((x) => x?.kind === "land");
    if (k.plans && piece >= 0 && !rock && b.act === "idle") i.slots[piece] = true;
    return;
  }
  letGo(h);
}
