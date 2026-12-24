/** The inside of a planet: a dark bending tunnel, or a stairwell that goes up, and then a cave with the hidden fire. */
import type { Fire, V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { inPart } from "../breath.ts";
import { CAVE_FLOOR, CAVE_HOVER, SHAFT_X, SHAFT_Z, TUNNEL_R, caveZ, shaftOf, tunnelCentre } from "../cave.ts";
import { GLOBE_FLY, createFlyer, fly, flyToward, lean, type Flyer } from "../fly.ts";
import { clamp, dist, ease, len, norm, rotate, scale, smooth, tangent, turn } from "../math.ts";
import { easeOff, growFires, shrink, sprayFires, type Ground, type Touch } from "../spray.ts";
import { steerAcross, type Across } from "../steer.ts";
import { BLOW_EVERY, BLOW_R, BLOW_SIGN, COUGH, FIRE_MAX, REACH, SPLIT, SPLIT_AWAY, SPLIT_COUGH, burnRadius } from "../tuning.ts";
import { addThing, drop, go, hurt, type PhaseRules, type World } from "../world.ts";
import { warm } from "../wild.ts";
import { CAP_R, enterMill, leaveMill, pushMill, turnMill } from "./mill.ts";
import { byHand } from "../goal.ts";
import { leaveTrack } from "./looping.ts";
import { digSpot } from "../dig.ts";
import { enterBall, faceBall, leaveBall, stepBall, stopIdle } from "./ball.ts";
import { mirrorSpot } from "../mirrors.ts";
import { beforeHeap, enterHeap, faceHeap, leaveHeap, stepHeap } from "./heap.ts";
import { deckView, enterDeck, hot, leaveDeck, overWater, waves } from "./deck.ts";
import { SEA_DRAIN } from "./globe.ts";
import { aimOf, keepOff } from "./orbit.ts";

const UP: V3 = [0, 1, 0];
const TUNNEL_SPEED = 11, SHAFT_SPEED = 5.6;
const EXIT_TIME = 1.9;

/** Flame has to land this near to the foot of a frozen waterfall. It melts in FALLS_TIME, and its flood takes FLOOD sizes off the fire. */
const FALLS_R = 2.4, FALLS_TIME = 2, FLOOD = 2, POOL_R = 3;
/** Who sprays water has chosen the other way. The picture of flame on the waterfall waits this long after it. */
const WATER_REST = 3;

/** In the round room of the mirror ball the rocket stays before the flames: metres from its middle. */
const HALL_MOST = 7.4;

type Inside = { z: number; across: Across; f: Flyer; cave: boolean; blow: number; /** The deep breath at half size: not yet, now, done. */ deep: 0 | 1 | 2; wet: number; /** Red planet: water met this breath. */ met?: boolean; /** Seconds until the picture of the waterfall comes back after water. */ rest: number; /** Seconds until the next drop of honey, and how many there were. */ drop: number; drops: number };

export const inside: PhaseRules = {
  enter(w) {
    const s = w.s;
    s.things = []; s.heat = 0;
    s.fires = w.rules.def.inside.fires.map((f) => ({ id: w.nextId++, pos: f.pos, normal: UP, size: f.size, wet: 0, miss: 0, breath: 0, source: 0 }));
    s.rocket.pos = [0, 0, 0]; s.rocket.nose = [0, 0, -1]; s.rocket.up = UP; s.rocket.view = [0, 0, -1];
    s.falls = w.rules.def.inside.falls && 0;
    const def = w.rules.def, up = def.inside.shaft ? shaftOf(def) : null;
    if (up) {
      s.rocket.pos = [0, up.low + 2, up.z]; s.rocket.nose = UP; s.rocket.up = [0, 0, 1];
      // From landing to landing, always to the other side.
      for (let i = 0; i < 12; i++) addThing(w, "sprinkle", [2.6 * Math.sin(i * 0.95 + w.s.setup.seed), up.low + 6 + i * 1.75, up.z], 0.3, i % 6);
    }
    // Sprinkles wind along the tunnel, so that there is something to steer for.
    else for (let i = 0; i < 12; i++) {
      const z = -7 - i * 2.9, [x, y] = tunnelCentre(w.rules.def, z), a = i * 0.45 + w.s.setup.seed;
      addThing(w, "sprinkle", [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, z], 0.3, i % 6);
    }
    w.own.inside = { z: 0, across: { x: 0, y: 0, vx: 0, vy: 0 }, f: createFlyer([0, 0, -1]), cave: false, blow: 0, deep: 0, wet: 0, rest: 0, drop: 2.5, drops: 0 } satisfies Inside;
    if (def.inside.deck || def.inside.mill || def.inside.heap || def.inside.hall) { s.things = []; if (def.inside.hall) enterBall(w); else if (def.inside.deck) enterDeck(w); else if (def.inside.mill) enterMill(w); else enterHeap(w); (w.own.inside as Inside).cave = true; }
  },
  step(w, input) {
    const s = w.s, c = w.own.inside as Inside;
    if (!warm(w)) { s.heat = Math.max(0, s.heat - STEP / 8); s.tooHot = Math.max(0, (s.tooHot ?? 0) - STEP); }
    if (!c.cave) { if (w.rules.def.inside.shaft) shaft(w, c, input); else tunnel(w, c, input); return; }
    const o = c.f, def = w.rules.def, r = s.rocket;
    const ground: Ground = {
      see: (p) => { const to: V3 = [p[0] - r.pos[0], 0, p[2] - r.pos[2]]; return { d: len(to), b: turn(o.nose, norm(to), UP) }; },
      at: (d, b) => { const h = rotate(o.nose, UP, b); return { pos: [r.pos[0] + h[0] * d, CAVE_FLOOR, r.pos[2] + h[2] * d], normal: UP }; },
    };
    const spec = { ...GLOBE_FLY, speed: 9 * easeOff(w, ground) * (r.gunk > 0 ? STICKY : 1), right: w.rules.gentle?.lookBack }, to = aimOf(w, input), flat = (p: V3) => { const v: V3 = [p[0] - r.pos[0], 0, p[2] - r.pos[2]]; return { d: len(v), way: norm(v) }; };
    if (to) { const at = flat(to.pos), left = at.d - to.stop; flyToward(o, UP, left < 0 ? o.nose : at.way, left, spec, STEP); if (left < 0.6 && s.goal && s.goal.kind !== "melt" && (s.goal.kind === "spot" || s.tank > 0.98 && s.goal.kind === "lake")) s.goal = null; }
    else fly(o, input, UP, spec, STEP);
    if (def.inside.deck) o.view = deckView(o.view);
    o.vel = keepOff(w, o.vel, flat, UP);
    let x = r.pos[0] + o.vel[0] * STEP, z = r.pos[2] + o.vel[2] * STEP;
    // The wall: the rocket slides along it.
    const cz = caveZ(def), most = def.inside.hall ? HALL_MOST : def.inside.caveR - 2, out = Math.hypot(x, z - cz);
    if (out > most) { x *= most / out; z = cz + ((z - cz) * most) / out; }
    // The cap of the mill: the rocket slides around it.
    if (s.mill && out < CAP_R) { const k = CAP_R / Math.max(out, 0.01); x *= k; z = cz + (z - cz) * k; }
    if (s.heap) [x, z] = beforeHeap(w, x, z);
    r.pos = [x, r.pos[1] + (CAVE_FLOOR + CAVE_HOVER - r.pos[1]) * ease(3, STEP), z];
    r.nose = o.nose; r.up = UP; r.view = o.view; r.bank = o.bank; r.speed = len(o.vel);

    const pool = poolsOf(w).some((p) => Math.hypot(p[0] - x, p[2] - z) < POOL_R) || (!!def.inside.deck && overWater(w, x, z)), falls = def.inside.falls;
    // Here the rocket cannot fly right over the water. When the tank is full, it is there.
    if ((s.heap || s.hall) && pool && s.tank > 0.98 && s.goal?.kind === "lake") s.goal = null;
    if (def.inside.deck && pool) w.drain = SEA_DRAIN;
    if (s.mill) turnMill(w);
    const dug = s.heap ? digSpot(w, input, ground) : s.hall ? mirrorSpot(w, input, ground) : null;
    const { look, touch } = sprayFires(w, input, ground, pool && !input.water, falls && s.falls! < 1 ? { pos: falls.pos, r: FALLS_R } : dug);
    w.drain = 1;
    if (falls) { if (s.falls! < 1) melt(w, falls.pos, touch); c.rest = input.water ? WATER_REST : Math.max(0, c.rest - STEP); s.tip = s.falls! < 1 && (c.rest === 0 || input.fire) && !input.water ? "flood" : null; }
    // Who flew to the wall and lost sight of the fire is turned back to it.
    const left = w.rules.gentle?.lookBack && !look ? s.fires.filter((f) => f.size > 0).map((f) => ground.see(f.pos)).sort((a, b) => a.d - b.d)[0] : null;
    // On the deck the next fires come out of the chimney: between two waves the rocket turns to it.
    const next = def.inside.deck && !left ? ground.see(def.inside.deck.hole) : null;
    // Nobody does anything yet: all three flames stay in the picture, and nothing points at the real one.
    const three = s.hall && !input.water && !input.fire && !s.goal && !byHand(input) ? ground.see(def.inside.hall!.places[1]) : null;
    lean(o, UP, three ?? look ?? left ?? next, REACH, STEP, input.water || input.fire);
    if (def.inside.deck) o.view = deckView(o.view);
    if (s.heap && !byHand(input)) o.view = faceHeap(w, o.view);
    if (three) o.view = faceBall(w, o.view); else if (s.hall) stopIdle(w);
    if (s.mill) pushMill(w, input.water && s.jet.aimOn! && w.onFire === s.fires[0].id && !w.dry && s.tank > 0);
    if (def.inside.rain) rain(w, c, def.inside.rain, input.water && !w.dry && s.tank > 0);
    const small = s.fires.slice(def.inside.fires.length), was = small.map((f) => f.size);
    growFires(w);
    if (def.inside.deck) {
      // The last fire of a wave is not yet the last one.
      if (s.deck!.wave < s.deck!.waves - 1) for (const e of w.events) if (e.e === "fireOut") e.last = false;
      if (waves(w, (from) => burn(w, c, from, "breath"))) { s.goals.saved = true; go(w, "exit"); }
      for (const f of s.fires) if (f.size > 0 && hot(w, f) && ground.see(f.pos).d < burnRadius(f.size)) burn(w, c, f.pos, "fire");
      return;
    }
    if (s.heap) { if (stepHeap(w, touch, dug)) { s.goals.saved = true; go(w, "exit"); } return; }
    if (s.hall) { if (stepBall(w, touch)) { s.goals.saved = true; go(w, "exit"); } return; }
    breathe(w, c);
    if (w.rules.gentle?.sparks) sparks(w, small, was);
    for (const f of s.fires) if (f.size > 0 && ground.see(f.pos).d < burnRadius(f.size)) burn(w, c, f.pos, "fire");
    if (s.fires.every((f) => f.size === 0)) { s.goals.saved = true; go(w, "exit"); }
  },
};

function tunnel(w: World, c: Inside, input: Parameters<PhaseRules["step"]>[1]) {
  const s = w.s, r = s.rocket, def = w.rules.def, most = TUNNEL_R - 1.3;
  // The finger points at the wall ahead: the rocket flies on that side of the tunnel.
  const p = input.at, [px, py] = p ? tunnelCentre(def, Math.max(p[2], -def.inside.length)) : [0, 0];
  steerAcross(c.across, input, 18, most, most, 30, p ? [clamp((p[0] - px) * 0.8, -most, most), clamp((p[1] - py) * 0.8, -most, most)] : null);
  // Round, not square: slide along the wall.
  const out = Math.hypot(c.across.x, c.across.y);
  if (out > most) { c.across.x *= most / out; c.across.y *= most / out; }
  c.z = Math.max(c.z - TUNNEL_SPEED * STEP, -def.inside.length - 2);
  const [mx, my] = tunnelCentre(def, c.z), [ax, ay] = tunnelCentre(def, c.z - 2);
  r.pos = [mx + c.across.x, my + c.across.y, c.z];
  r.nose = norm([ax - mx + c.across.vx * 0.05, ay - my + c.across.vy * 0.05, -2]);
  r.up = norm([0, 1, r.nose[1]]); r.view = [0, 0, -1];
  r.speed = TUNNEL_SPEED; r.bank += (clamp(c.across.vx / 14, -1, 1) - r.bank) * ease(8, STEP);
  for (const t of s.things) if (dist(t.pos, r.pos) < w.tune.pick) {
    drop(w, t);
    s.sprinkles = (s.sprinkles ?? 0) + 1;
    w.events.push({ e: "pickup", kind: "sprinkle", pos: t.pos });
  }
  sprayFires(w, input, { see: () => ({ d: 1e3, b: 0 }), at: (d) => ({ pos: [r.pos[0] + r.nose[0] * d, r.pos[1] + r.nose[1] * d - 1, r.pos[2] - d], normal: UP }) }, false);
  if (c.z <= -def.inside.length - 2) { c.cave = true; s.things = []; s.goal = null; c.f = createFlyer([0, 0, -1]); c.f.vel = [0, 0, -TUNNEL_SPEED]; }
}

/** Up through the stairwell of a doll's house, floor by floor, into the attic. The finger moves the rocket to the side. */
function shaft(w: World, c: Inside, input: Parameters<PhaseRules["step"]>[1]) {
  const s = w.s, r = s.rocket, { z, low, high } = shaftOf(w.rules.def), p = input.at, a = c.across, top = high + CAVE_HOVER;
  steerAcross(a, input, 18, SHAFT_X, SHAFT_Z, 30, p ? [clamp(p[0], -SHAFT_X, SHAFT_X), 0] : null);
  c.z += SHAFT_SPEED * STEP;
  const y = low + 2 + c.z;
  r.pos = [a.x, Math.min(y, top), z - a.y];
  r.nose = norm([a.vx * 0.06, 1, 0]); r.up = [0, 0, 1]; r.view = [0, 0, -1];
  r.speed = SHAFT_SPEED; r.bank += (clamp(a.vx / 14, -1, 1) - r.bank) * ease(8, STEP);
  for (const t of s.things) if (dist(t.pos, r.pos) < w.tune.pick) { drop(w, t); s.sprinkles = (s.sprinkles ?? 0) + 1; w.events.push({ e: "pickup", kind: "sprinkle", pos: t.pos }); }
  sprayFires(w, input, { see: () => ({ d: 1e3, b: 0 }), at: (d) => ({ pos: [r.pos[0] + r.nose[0] * d, r.pos[1] + d, r.pos[2] - 1], normal: [0, -1, 0] }) }, false);
  if (y >= top) { c.cave = true; s.things = []; s.goal = null; c.f = createFlyer([0, 0, -1]); c.f.vel = [0, 0, -4]; r.up = UP; r.nose = [0, 0, -1]; }
}

/** Honey: a drop grows on the ceiling, lets go, and falls slowly to its mark. Every third one is meant for the place of the rocket. It costs time and never a heart. */
const HANGS = 1.6, FALLS = 4.5, HITS = 1.6, HITS_HIGH = 1.5, STICKY = 0.55, WASHED = 0.7, FALLS_OFF = 5;
function rain(w: World, c: Inside, { high, every }: { high: number; every: number }, water: boolean) {
  const s = w.s, r = s.rocket, def = w.rules.def;
  if (r.gunk > 0) { r.gunk = Math.max(0, r.gunk - STEP / (water ? WASHED : FALLS_OFF)); if (r.gunk === 0) w.events.push({ e: "wash" }); }
  c.drop -= STEP;
  if (c.drop <= 0) {
    c.drop = every;
    const a = w.rnd.range(-Math.PI, Math.PI), far = c.drops++ % 3 === 2 ? 0 : w.rnd.range(3, 6), cz = caveZ(def), most = def.inside.caveR - 2;
    let x = r.pos[0] + Math.cos(a) * far, z = r.pos[2] + Math.sin(a) * far; const out = Math.hypot(x, z - cz); if (out > most) { x *= most / out; z = cz + ((z - cz) * most) / out; }
    // Never into the fire: there it would only burn.
    if (s.fires.every((f) => f.size === 0 || Math.hypot(f.pos[0] - x, f.pos[2] - z) > 2.5)) addThing(w, "honeydrop", [x, CAVE_FLOOR + high, z], 0.8).aim = [x, CAVE_FLOOR, z];
  }
  for (const t of s.things) {
    if (t.kind !== "honeydrop") continue;
    if (t.alert < 1) { t.alert = Math.min(1, t.alert + STEP / HANGS); continue; }
    t.pos = [t.pos[0], t.pos[1] - FALLS * STEP, t.pos[2]];
    if (Math.abs(t.pos[1] - r.pos[1]) < HITS_HIGH && Math.hypot(t.pos[0] - r.pos[0], t.pos[2] - r.pos[2]) < HITS) { drop(w, t); r.gunk = 1; w.events.push({ e: "sticky", pos: t.pos }); }
    else if (t.pos[1] <= CAVE_FLOOR + 0.3) { drop(w, t); w.events.push({ e: "bump", pos: t.aim! }); }
  }
}

/** The melted waterfall stands as a pool at its foot. */
export const poolsOf = (w: World): V3[] => (w.s.falls === 1 ? [...w.rules.def.inside.pools, w.rules.def.inside.falls!.pos] : w.rules.def.inside.pools);

function melt(w: World, foot: V3, touch: Touch) {
  const s = w.s, on = touch?.tool === "fire" && dist(touch.at, foot) < FALLS_R;
  s.falls = on ? Math.min(1, s.falls! + STEP / FALLS_TIME) : Math.max(0, s.falls! - STEP / 12);
  if (s.falls < 1) return;
  w.events.push({ e: "flood", pos: foot });
  for (const f of s.fires) if (f.size > 0) shrink(w, f, FLOOD);
}

/**
 * The hidden fire fights back: it draws in air, then blows out a ring of flame. Water on its root stops that.
 * At half size it takes one deep breath and throws two small flames. Two good plans: spray through the breath, and it coughs and is
 * nearly out, but that empties the tank. Or fly off to the pool, and come back with a full tank for bigger flames.
 */
function breathe(w: World, c: Inside) {
  const big = w.rules.def.inside.fires.length, s = w.s;
  for (const f of w.s.fires.slice(0, big)) {
    if (c.deep === 0 && f.size > 0 && f.size <= w.rules.def.inside.fires[0].size / 2) { c.deep = 1; c.blow = 0; c.wet = 0; f.size = Math.max(f.size, SPLIT); }
    if (c.deep === 1) { deepBreath(w, c, f); continue; }
    if (f.size === 0) continue;
    if (f.wet > 0.3) { c.blow = 0; c.met = true; f.breath = Math.max(0, f.breath! - STEP * 3); continue; }
    if (s.breath === undefined) c.blow += STEP;
    else {
      // In the belly the fire breathes with the animal: it ducks with the breath in, and blows with the breath out.
      const p = inPart(w);
      if (p < 0) { c.met = false; c.blow = 0; } else c.blow = c.met ? 0 : BLOW_EVERY + p * BLOW_SIGN + STEP * 2;
    }
    f.breath = smooth((c.blow - BLOW_EVERY) / BLOW_SIGN);
    if (c.blow < BLOW_EVERY + BLOW_SIGN) continue;
    c.blow = 0; f.breath = 0;
    f.size = Math.min(FIRE_MAX, f.size + 0.5);
    w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
    if (Math.hypot(f.pos[0] - w.s.rocket.pos[0], f.pos[2] - w.s.rocket.pos[2]) < BLOW_R) burn(w, c, f.pos, "breath");
  }
}

function deepBreath(w: World, c: Inside, f: Fire) {
  c.blow += STEP;
  if (f.wet > 0.3) c.wet += STEP;
  f.breath = smooth(c.blow / BLOW_SIGN);
  f.size = Math.max(f.size, 0.6); // the air keeps it alive for this moment
  if (c.blow < BLOW_SIGN) return;
  const cough = c.wet >= COUGH;
  c.deep = 2; c.blow = 0; f.breath = 0;
  w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
  const r = w.s.rocket.pos, side = rotate(norm([r[0] - f.pos[0], 0, r[2] - f.pos[2]]), UP, Math.PI / 2);
  for (const k of [-1, 1]) w.s.fires = [...w.s.fires, { id: w.nextId++, pos: [f.pos[0] + side[0] * k * SPLIT_AWAY, CAVE_FLOOR, f.pos[2] + side[2] * k * SPLIT_AWAY], normal: UP, size: cough ? SPLIT_COUGH : SPLIT, wet: 0, miss: 0, source: f.source }];
  if (cough) shrink(w, f, 1); else if (Math.hypot(f.pos[0] - r[0], f.pos[2] - r[2]) < BLOW_R) burn(w, c, f.pos, "breath");
}

/** The forgiving kind: the thrown flames belong to the big one. */
function sparks(w: World, small: Fire[], was: number[]) {
  const s = w.s, big = s.fires.slice(0, s.fires.length - small.length).some((f) => f.size > 0);
  small.forEach((f, i) => {
    f.size = Math.min(f.size, was[i]);
    if (f.size === 0 || (big && f.wet < 0.05)) return;
    f.size = 0;
    w.events.push({ e: "fireOut", id: f.id, pos: f.pos, last: s.fires.every((x) => x.size === 0) });
  });
}

function burn(w: World, c: Inside, from: V3, by: string) {
  hurt(w, by, "heat");
  const p = w.s.rocket.pos;
  c.f.vel = scale(norm([p[0] - from[0], 0, p[2] - from[2]]), 9);
}

/** The fire is out, the cave grows light, and the rocket shoots up, up, up. Still in the space of the cave. */
export const exit: PhaseRules = {
  enter(w) { w.s.rocket.gunk = 0; w.s.things = w.s.things.filter((t) => t.kind !== "honeydrop"); w.s.opening = { ...w.s.opening!, smoke: 0, open: 1 }; },
  step(w, input) {
    if (w.s.cars) { leaveTrack(w); if (input.launch && w.s.t > 0.4) go(w, "bossIntro"); return; }
    if (w.s.deck || w.s.mill || w.s.heap || w.s.hall) { if (w.s.hall) leaveBall(w); else if (w.s.deck) leaveDeck(w); else if (w.s.mill) leaveMill(w); else leaveHeap(w); if (input.launch && w.s.t > 0.4) go(w, "bossIntro"); return; }
    const s = w.s, r = s.rocket, k = smooth(s.t / 1.1);
    r.nose = norm([r.nose[0] * (1 - k), 0.02 + k, r.nose[2] * (1 - k) - 0.02]);
    r.up = tangent(scale(r.view!, -1), r.nose);
    r.speed = 1 + 16 * Math.max(0, s.t - 0.7) ** 2;
    r.pos = [r.pos[0], r.pos[1] + r.speed * STEP, r.pos[2]];
    r.bank *= 0.95;
    if (s.t >= EXIT_TIME || (input.launch && s.t > 0.4)) go(w, "bossIntro");
  },
};
