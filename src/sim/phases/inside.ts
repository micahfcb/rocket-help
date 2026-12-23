/** The inside of a planet: a dark bending tunnel, then a cave with the hidden fire. */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, TUNNEL_R, caveZ, tunnelCentre } from "../cave.ts";
import { GLOBE_FLY, createFlyer, fly, flyToward, lean, type Flyer } from "../fly.ts";
import { clamp, dist, ease, len, norm, rotate, scale, smooth, tangent, turn } from "../math.ts";
import { easeOff, growFires, shrink, sprayFires, type Ground, type Touch } from "../spray.ts";
import { steerAcross, type Across } from "../steer.ts";
import { BLOW_EVERY, BLOW_R, BLOW_SIGN, FIRE_MAX, REACH, burnRadius } from "../tuning.ts";
import { addThing, drop, go, hurt, type PhaseRules, type World } from "../world.ts";
import { aimOf, keepOff } from "./orbit.ts";

const UP: V3 = [0, 1, 0];
const TUNNEL_SPEED = 11;
const EXIT_TIME = 1.9;

/** Flame has to land this near to the foot of a frozen waterfall. It melts in FALLS_TIME, and its flood takes FLOOD sizes off the fire. */
const FALLS_R = 2.4, FALLS_TIME = 2, FLOOD = 2, POOL_R = 3;

type Inside = { z: number; across: Across; f: Flyer; cave: boolean; blow: number };

export const inside: PhaseRules = {
  enter(w) {
    const s = w.s;
    s.things = []; s.heat = 0;
    s.fires = w.rules.def.inside.fires.map((f) => ({ id: w.nextId++, pos: f.pos, normal: UP, size: f.size, wet: 0, miss: 0, breath: 0 }));
    s.rocket.pos = [0, 0, 0]; s.rocket.nose = [0, 0, -1]; s.rocket.up = UP; s.rocket.view = [0, 0, -1];
    s.falls = w.rules.def.inside.falls && 0;
    // Sprinkles wind along the tunnel, so that there is something to steer for.
    for (let i = 0; i < 12; i++) {
      const z = -7 - i * 2.9, [x, y] = tunnelCentre(w.rules.def, z), a = i * 0.45 + w.s.setup.seed;
      addThing(w, "sprinkle", [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, z], 0.3, i % 6);
    }
    w.own.inside = { z: 0, across: { x: 0, y: 0, vx: 0, vy: 0 }, f: createFlyer([0, 0, -1]), cave: false, blow: 0 } satisfies Inside;
  },
  step(w, input) {
    const s = w.s, c = w.own.inside as Inside;
    if (!c.cave) { tunnel(w, c, input); return; }
    const o = c.f, def = w.rules.def, r = s.rocket;
    const ground: Ground = {
      see: (p) => { const to: V3 = [p[0] - r.pos[0], 0, p[2] - r.pos[2]]; return { d: len(to), b: turn(o.nose, norm(to), UP) }; },
      at: (d, b) => { const h = rotate(o.nose, UP, b); return { pos: [r.pos[0] + h[0] * d, CAVE_FLOOR, r.pos[2] + h[2] * d], normal: UP }; },
    };
    const spec = { ...GLOBE_FLY, speed: 9 * easeOff(w, ground) }, to = aimOf(w, input), flat = (p: V3) => { const v: V3 = [p[0] - r.pos[0], 0, p[2] - r.pos[2]]; return { d: len(v), way: norm(v) }; };
    if (to) { const at = flat(to.pos), left = at.d - to.stop; flyToward(o, UP, left < 0 ? o.nose : at.way, left, spec, STEP); if (left < 0.6 && s.goal && (s.goal.kind === "spot" || s.tank > 0.98 && s.goal.kind === "lake")) s.goal = null; }
    else fly(o, input, UP, spec, STEP);
    o.vel = keepOff(w, o.vel, flat, UP);
    let x = r.pos[0] + o.vel[0] * STEP, z = r.pos[2] + o.vel[2] * STEP;
    // The wall: the rocket slides along it.
    const cz = caveZ(def), most = def.inside.caveR - 2, out = Math.hypot(x, z - cz);
    if (out > most) { x *= most / out; z = cz + ((z - cz) * most) / out; }
    r.pos = [x, r.pos[1] + (CAVE_FLOOR + CAVE_HOVER - r.pos[1]) * ease(3, STEP), z];
    r.nose = o.nose; r.up = UP; r.view = o.view; r.bank = o.bank; r.speed = len(o.vel);

    const pool = poolsOf(w).some((p) => Math.hypot(p[0] - x, p[2] - z) < POOL_R), falls = def.inside.falls;
    const { look, touch } = sprayFires(w, input, ground, pool && !input.water, falls && s.falls! < 1 ? { pos: falls.pos, r: FALLS_R } : null);
    if (falls && s.falls! < 1) melt(w, falls.pos, touch);
    lean(o, UP, look, REACH, STEP, input.water || input.fire);
    growFires(w);
    breathe(w, c);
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

/** The melted waterfall stands as a pool at its foot. */
export const poolsOf = (w: World): V3[] => (w.s.falls === 1 ? [...w.rules.def.inside.pools, w.rules.def.inside.falls!.pos] : w.rules.def.inside.pools);

function melt(w: World, foot: V3, touch: Touch) {
  const s = w.s, on = touch?.tool === "fire" && dist(touch.at, foot) < FALLS_R;
  s.falls = on ? Math.min(1, s.falls! + STEP / FALLS_TIME) : Math.max(0, s.falls! - STEP / 12);
  if (s.falls < 1) return;
  w.events.push({ e: "flood", pos: foot });
  for (const f of s.fires) if (f.size > 0) shrink(w, f, FLOOD);
}

/** The hidden fire fights back: it draws in air, then blows out a ring of flame. Water on its root stops that. */
function breathe(w: World, c: Inside) {
  for (const f of w.s.fires) {
    if (f.size === 0) continue;
    if (f.wet > 0.3) { c.blow = 0; f.breath = Math.max(0, f.breath! - STEP * 3); continue; }
    c.blow += STEP;
    f.breath = smooth((c.blow - BLOW_EVERY) / BLOW_SIGN);
    if (c.blow < BLOW_EVERY + BLOW_SIGN) continue;
    c.blow = 0; f.breath = 0;
    f.size = Math.min(FIRE_MAX, f.size + 0.5);
    w.events.push({ e: "fireFed", id: f.id, pos: f.pos });
    if (Math.hypot(f.pos[0] - w.s.rocket.pos[0], f.pos[2] - w.s.rocket.pos[2]) < BLOW_R) burn(w, c, f.pos, "breath");
  }
}

function burn(w: World, c: Inside, from: V3, by: string) {
  hurt(w, by, "heat");
  const p = w.s.rocket.pos;
  c.f.vel = scale(norm([p[0] - from[0], 0, p[2] - from[2]]), 9);
}

/** The fire is out, the cave grows light, and the rocket shoots up, up, up. Still in the space of the cave. */
export const exit: PhaseRules = {
  enter(w) { w.s.opening = { ...w.s.opening!, smoke: 0, open: 1 }; },
  step(w, input) {
    const s = w.s, r = s.rocket, k = smooth(s.t / 1.1);
    r.nose = norm([r.nose[0] * (1 - k), 0.02 + k, r.nose[2] * (1 - k) - 0.02]);
    r.up = tangent(scale(r.view!, -1), r.nose);
    r.speed = 1 + 16 * Math.max(0, s.t - 0.7) ** 2;
    r.pos = [r.pos[0], r.pos[1] + r.speed * STEP, r.pos[2]];
    r.bank *= 0.95;
    if (s.t >= EXIT_TIME || (input.launch && s.t > 0.4)) go(w, "bossIntro");
  },
};
