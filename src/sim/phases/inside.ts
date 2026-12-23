/** The inside of a planet: a dark bending tunnel, then a cave with the hidden fire. */
import type { V3 } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { CAVE_FLOOR, CAVE_HOVER, TUNNEL_R, caveZ, tunnelCentre } from "../cave.ts";
import { GLOBE_FLY, createFlyer, fly, lean, type Flyer } from "../fly.ts";
import { clamp, dist, ease, len, norm, rotate, scale, smooth, tangent, turn } from "../math.ts";
import { easeOff, growFires, sprayFires, type Ground } from "../spray.ts";
import { steerAcross, type Across } from "../steer.ts";
import { BLOW_EVERY, BLOW_R, BLOW_SIGN, FIRE_MAX, REACH, burnRadius } from "../tuning.ts";
import { addThing, drop, go, hurt, type PhaseRules, type World } from "../world.ts";

const UP: V3 = [0, 1, 0];
const TUNNEL_SPEED = 11;
const EXIT_TIME = 1.9;

type Inside = { z: number; across: Across; f: Flyer; cave: boolean; blow: number };

export const inside: PhaseRules = {
  enter(w) {
    const s = w.s;
    s.things = []; s.heat = 0;
    s.fires = w.rules.def.inside.fires.map((f) => ({ id: w.nextId++, pos: f.pos, normal: UP, size: f.size, wet: 0, miss: 0, breath: 0 }));
    s.rocket.pos = [0, 0, 0]; s.rocket.nose = [0, 0, -1]; s.rocket.up = UP; s.rocket.view = [0, 0, -1];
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
    fly(o, input, UP, { ...GLOBE_FLY, speed: 9 * easeOff(w, ground) }, STEP);
    let x = r.pos[0] + o.vel[0] * STEP, z = r.pos[2] + o.vel[2] * STEP;
    // The wall: the rocket slides along it.
    const cz = caveZ(def), most = def.inside.caveR - 2, out = Math.hypot(x, z - cz);
    if (out > most) { x *= most / out; z = cz + ((z - cz) * most) / out; }
    r.pos = [x, r.pos[1] + (CAVE_FLOOR + CAVE_HOVER - r.pos[1]) * ease(3, STEP), z];
    r.nose = o.nose; r.up = UP; r.view = o.view; r.bank = o.bank; r.speed = len(o.vel);

    const pool = def.inside.pools.some((p) => Math.hypot(p[0] - x, p[2] - z) < 3);
    const { look } = sprayFires(w, input, ground, pool && !input.water);
    lean(o, UP, look, REACH, STEP);
    growFires(w);
    breathe(w, c);
    for (const f of s.fires) if (f.size > 0 && ground.see(f.pos).d < burnRadius(f.size)) burn(w, c, f.pos, "fire");
    if (s.fires.every((f) => f.size === 0)) { s.goals.saved = true; go(w, "exit"); }
  },
};

function tunnel(w: World, c: Inside, input: Parameters<PhaseRules["step"]>[1]) {
  const s = w.s, r = s.rocket, def = w.rules.def, most = TUNNEL_R - 1.3;
  steerAcross(c.across, input, 18, most, most);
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
  if (c.z <= -def.inside.length - 2) { c.cave = true; s.things = []; c.f = createFlyer([0, 0, -1]); c.f.vel = [0, 0, -TUNNEL_SPEED]; }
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
