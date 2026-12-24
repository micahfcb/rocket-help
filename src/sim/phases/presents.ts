/** After the boss: collect presents, give them to the children, the planet celebrates, the children offer a power. */
import type { Gift, V3 } from "../../contract.ts";
import { GLOBE_R, HOVER, STEP } from "../../contract.ts";
import { byHand } from "../goal.ts";
import { airRadius, surfacePoint, surfaceRadius } from "../ground.ts";
import { offerFor } from "../looks.ts";
import { angle, clamp01, cross, dist, ease, norm, rotate, scale, smooth, tangent, toward, turn } from "../math.ts";
import { mirrorsOutside } from "../mirrors.ts";
import { CARRY_AFTER, GIVE_R, PARTY_TIME, PRESENT_TIME } from "../tuning.ts";
import { addThing, drop, go, pump, type PhaseRules, type World } from "../world.ts";
import { reached } from "./globe.ts";
import { along, createOrbit, gather, lead, moveOrbit, showOrbit, type Orbit } from "./orbit.ts";

const GIVE_GAP = 0.28;
/** Who has nothing to give and does not steer for this long is flown to the next present. */
const FETCH_AFTER = 2.5;
/** The half of the globe around the village, in radians, with a little room. And metres between two presents that are enough. */
const HOME_HALF = 1.45, ROOM = 7, APART = 3;
const LEAD_AFTER = 1.2, LEAD_FROM = 9; // seconds, metres
/** The last party of all: the friends come one after the other from FRIENDS on, one each FRIEND_EVERY, and after READY the button to the map is there. The party goes on until somebody presses it. */
const FRIENDS = 2.5, FRIEND_EVERY = 0.5, READY = 8;
/** Seconds of the flight home, and how high it goes over the hills. */
const HOME_TIME = 2.5, HOME_HIGH = 5;
type Party = { orbit: Orbit; from: { dir: V3; view: V3 } | null; wait: number; end: number; /** Seconds without a find or a gift, until sprinkles lead on. */ quiet: number; /** The same, also counting taps, until the party. */ lazy: number; /** Seconds without steering. */ free: number; /** The button to the map was up since it is there: a key that is held from before never ends the party. */ fresh: boolean; homes: Map<number, { dir: V3; age: number }> };

export const presents: PhaseRules = {
  enter(w) {
    const s = w.s, def = w.rules.def, p: Party = { orbit: createOrbit(w), from: null, wait: 0, end: -1, quiet: 0, lazy: 0, free: 0, fresh: false, homes: new Map() };
    w.own.party = p;
    s.things = []; s.fires = [];
    showOrbit(w, p.orbit);
    if (def.friends) { s.star = true; s.hall = undefined; s.mirrors = mirrorsOutside(w).map((m) => ({ ...m, on: 0 })); }
    // Near every child floats one present, a short way off. So the way to a present leads to a child. For a child on the far side it floats on the way there.
    def.kids.forEach((kid, i) => {
      const away = rotate(tangent(def.arrive.heading, kid.dir), kid.dir, w.rnd.range(-Math.PI, Math.PI));
      const by = norm(rotate(kid.dir, norm([kid.dir[1] * away[2] - kid.dir[2] * away[1], kid.dir[2] * away[0] - kid.dir[0] * away[2], kid.dir[0] * away[1] - kid.dir[1] * away[0]]), w.rnd.range(0.22, 0.42)));
      const dir = nearHome(w, besideHill(w, by), [...p.homes.values()].map((h) => h.dir)), t = addThing(w, "present", scale(dir, airRadius(def, dir) + HOVER * 0.9), 0.8, i % 6);
      p.homes.set(t.id, { dir, age: i });
    });
    s.presents = { held: 0, given: 0, total: def.kids.length };
  },
  step(w, input) {
    const s = w.s, p = w.own.party as Party, def = w.rules.def, o = p.orbit;
    if (p.end < 0) moveOrbit(w, o, input, 1); else flyHome(w, p);
    pump(w, input, true);
    reached(w, o);
    p.wait -= STEP; p.quiet += STEP; p.lazy += STEP;
    p.free = byHand(input) ? 0 : p.free + STEP;
    if (gather(w)) p.quiet = p.lazy = 0;
    if (input.tap) p.lazy = 0;
    for (const t of s.things) {
      if (t.kind !== "present") continue;
      const h = p.homes.get(t.id)!;
      h.age += STEP;
      t.pos = scale(h.dir, airRadius(def, h.dir) + HOVER * 0.9 + Math.sin(h.age * 1.4) * 0.35);
      if (dist(t.pos, s.rocket.pos) > w.tune.pick * 1.7 + t.r) continue;
      drop(w, t); p.homes.delete(t.id); p.quiet = p.lazy = 0;
      if (s.goal?.kind === "present" && s.goal.id === t.id) { s.goal = null; p.free = CARRY_AFTER; }
      s.presents = { ...s.presents, held: s.presents.held + 1 };
      w.events.push({ e: "pickup", kind: "present", pos: t.pos });
    }
    const given = s.kidsGiven!;
    if (s.presents.held > 0 && p.wait <= 0) {
      const kid = def.kids.findIndex((k, i) => !given.includes(i) && along(o.dir, k.dir) < GIVE_R);
      if (kid >= 0) {
        const pos = scale(def.kids[kid].dir, surfaceRadius(def, def.kids[kid].dir));
        s.kidsGiven = [...given, kid];
        s.presents = { held: s.presents.held - 1, given: s.presents.given + 1, total: s.presents.total };
        s.partyFrom = pos; p.wait = GIVE_GAP; p.quiet = p.lazy = 0;
        w.events.push({ e: "give", pos, left: s.presents.total - s.presents.given });
      }
    }
    if (p.end < 0) bring(w, p);
    if (p.end < 0 && p.quiet > LEAD_AFTER) { p.quiet = 0; guide(w, p); }
    if (p.end < 0 && (s.presents.given === s.presents.total || p.lazy > PRESENT_TIME)) {
      // The change sweeps over the globe from the last present.
      p.end = 0; s.things = []; s.give = null;
      s.goals.allPresents = s.presents.given === s.presents.total;
      if (!s.presents.given) s.partyFrom = scale(o.dir, GLOBE_R);
      w.events.push({ e: "party" });
    }
    if (p.end >= 0) {
      p.end += STEP;
      s.party = clamp01(p.end / PARTY_TIME);
      if (def.friends) {
        const was = s.friends ?? { shown: 0, joke: -1, ready: false }, shown = Math.min(def.friends.length, Math.max(0, Math.floor((p.end - FRIENDS) / FRIEND_EVERY) + 1));
        s.friends = { ...was, shown, ready: p.end >= READY };
        if (was.ready && input.launch && p.fresh) go(w, "gift");
        if (p.end >= READY && !input.launch) p.fresh = true;
      } else if (p.end > PARTY_TIME + 0.6) go(w, "gift");
    }
  },
};

/** No present floats over something large that the rocket flies around: nobody could reach it there. */
function besideHill(w: World, dir: V3): V3 {
  const hill = w.rules.hiding.hill?.(w), least = hill ? hill.r + 0.8 : 0;
  return hill && along(dir, hill.dir) < least ? norm(rotate(hill.dir, norm(cross(hill.dir, tangent(dir, hill.dir))), least / GLOBE_R)) : dir;
}

/** All presents float on the half of the globe where the village is. One from the far side comes to the edge of it, on its own side. And no two float in one place. */
function nearHome(w: World, dir: V3, others: V3[]): V3 {
  const def = w.rules.def, home = norm((def.party ?? def.arrive).dir);
  const side = norm(cross(home, dir)), room = (d: V3) => Math.min(ROOM, ...others.map((o) => along(o, d)));
  if (angle(home, dir) <= HOME_HALF && room(dir) >= APART) return dir;
  let best = dir, most = -1;
  // The nearest free place to where it was.
  for (const turned of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) for (const out of [0, 0.22, 0.44]) {
    const d = besideHill(w, norm(rotate(rotate(home, side, Math.min(HOME_HALF, angle(home, dir)) - out), home, turned))), free = room(d);
    if (angle(home, d) <= Math.PI / 2 && free > most + 0.01) { most = free; best = d; }
  }
  return best;
}

/** The planet is saved: the rocket flies home by itself and hovers over the village, so that everybody sees who is glad. */
function flyHome(w: World, p: Party) {
  const o = p.orbit, to = w.rules.def.party ?? w.rules.def.arrive, goal = norm(to.dir);
  if (!p.from) { p.from = { dir: o.dir, view: o.f.view }; w.s.goal = null; }
  const far = angle(p.from.dir, goal), t = Math.min(1, p.end / HOME_TIME), k = smooth(t), was = o.dir;
  o.dir = far < 1e-3 ? goal : norm(rotate(p.from.dir, norm(cross(p.from.dir, tangent(goal, p.from.dir))), far * k));
  // First along the way, then it turns to the village.
  const way = tangent(goal, o.dir), home = tangent(to.heading, o.dir), view = tangent(p.from.view, o.dir);
  o.f.view = norm(rotate(view, o.dir, turn(view, home, o.dir) * k));
  const nose = rotate(home, o.dir, 0.5), fly = t < 1 && far * GLOBE_R > 3 ? way : nose;
  o.f.nose = norm(rotate(o.f.nose, o.dir, turn(tangent(o.f.nose, o.dir), t < 0.8 ? fly : nose, o.dir) * ease(6, STEP)));
  o.f.vel = scale(way, (angle(was, o.dir) * GLOBE_R) / STEP); o.f.bank *= 0.95;
  const high = surfaceRadius(w.rules.def, o.dir) + HOVER + HOME_HIGH * Math.sin(Math.PI * k) * Math.min(1, (far * GLOBE_R) / 12);
  o.height += (high - o.height) * ease(8, STEP);
  showOrbit(w, o);
}

/** Which child gets the present: the tapped one, else the nearest without one. Who does not steer is flown there, and with empty hands to the next present. */
function bring(w: World, p: Party) {
  const s = w.s, kids = w.rules.def.kids, given = s.kidsGiven!, far = (i: number) => along(p.orbit.dir, kids[i].dir);
  if (s.presents.held === 0) {
    s.give = null;
    // There is nothing to give: the way goes on to a present. A tapped child shows its own one.
    const asked = s.goal?.kind === "kid" ? kids[s.goal.id!].dir : null;
    if (asked) s.goal = null;
    if (!s.goal && (asked || p.free >= FETCH_AFTER)) {
      const near = s.things.filter((t) => t.kind === "present").sort((a, b) => along(asked ?? p.orbit.dir, norm(a.pos)) - along(asked ?? p.orbit.dir, norm(b.pos)))[0];
      if (near) s.goal = { kind: "present", pos: near.pos, id: near.id, t: 0 };
    }
    return;
  }
  let kid = s.goal?.kind === "kid" ? s.goal.id! : s.give && !given.includes(s.give.kid) ? s.give.kid : -1;
  // The mark stays with a child until another one is clearly nearer. So it never flickers.
  if (s.goal?.kind !== "kid") kids.forEach((_, i) => { if (!given.includes(i) && (kid < 0 || far(i) < far(kid) - (i === kid ? 0 : 2))) kid = i; });
  if (kid < 0 || given.includes(kid)) { s.give = null; return; }
  if (s.give?.kid !== kid) s.give = { kid, pos: surfacePoint(w.rules.def, kids[kid].dir) };
  if (!s.goal && p.free >= CARRY_AFTER) s.goal = { kind: "kid", pos: s.give!.pos, id: kid, t: 0 };
}

/** Sprinkles lead to what is next: a child when there is something to give, else a present. The far side is dark and wide. */
function guide(w: World, p: Party) {
  const { held } = w.s.presents, given = w.s.kidsGiven!;
  const goals = held ? w.rules.def.kids.filter((_, i) => !given.includes(i)).map((k) => k.dir) : [...p.homes.values()].map((h) => h.dir);
  const near = goals.sort((a, b) => along(p.orbit.dir, a) - along(p.orbit.dir, b))[0];
  if (near && along(p.orbit.dir, near) > LEAD_FROM) lead(w, p.orbit, near);
}

/** Two gifts of the children: see looks.ts. */
export const offer = (w: World): [Gift, Gift] => offerFor(w.rules.offers, w.s.setup);

export const gift: PhaseRules = {
  enter(w) { w.s.offer = offer(w); w.s.party = 1; },
  step(w) { hover(w); },
};
export const won: PhaseRules = { step: hover };
function hover(w: World) {
  const p = w.own.party as Party | undefined;
  if (p?.from) flyHome(w, p);
  else if (p) moveOrbit(w, p.orbit, { dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false }, 1);
}

/** A short funny tumble. The screens show what hit the rocket, and start the level again. */
export const lost: PhaseRules = {
  enter(w) { w.own.tumble = { up: w.s.rocket.up, pos: w.s.rocket.pos }; },
  step(w) {
    const r = w.s.rocket, t = w.own.tumble as { up: V3; pos: V3 }, k = Math.min(1, w.s.t / 2);
    const axis = norm([r.up[1] * r.nose[2] - r.up[2] * r.nose[1], r.up[2] * r.nose[0] - r.up[0] * r.nose[2], r.up[0] * r.nose[1] - r.up[1] * r.nose[0]]);
    const spin = 9 * (1 - k) * STEP;
    r.nose = norm(rotate(r.nose, axis, spin)); r.up = norm(rotate(r.up, axis, spin));
    const h = Math.sin(k * Math.PI) * 2.2, off = w.s.boss ? k * 4 : 0; // in a boss fight: toward the camera, clear of the boss
    r.pos = [t.pos[0] + t.up[0] * h, t.pos[1] + t.up[1] * h, t.pos[2] + t.up[2] * h + off];
    r.speed = toward(r.speed, 0, STEP * 10); r.bank = 0;
  },
};
