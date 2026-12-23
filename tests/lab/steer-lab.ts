/**
 * Compares ways to steer around the globe with one thumb: node tests/lab/steer-lab.ts
 * A scripted finger flies to fires that it sees late, a little wrong, and with a limited hand speed.
 */
import type { Input, V3 } from "../../src/contract.ts";
import { GLOBE_R, HOVER, STEP } from "../../src/contract.ts";
import { GLOBE_FLY, carry, createFlyer, fly, type Flyer } from "../../src/sim/fly.ts";
import { add, angle, clamp, cross, dot, ease, len, norm, rotate, scale, tangent, turn } from "../../src/sim/math.ts";
import { createRnd, type Rnd } from "../../src/sim/rng.ts";

const R = GLOBE_R + HOVER, UP_R = GLOBE_R;
type Scheme = { name: string; step(f: Flyer, i: Input, up: V3, near: number): void; finger(b: number, d: number, m: Memory, r: Rnd): [number, number, boolean] };
/** What the hand remembers: the finger's place, relative to the touch. */
type Memory = { x: number; y: number; down: boolean; lift: number };
const wantStick = (b: number, d: number, reach = 0.12): [number, number] => {
  // Slow down in time: a person eases off before the target.
  let p = clamp((d - 5.5) / 6, d < 4 ? -0.3 : 0, 1) * reach;
  // Near enough but looking elsewhere: a small push toward the target turns the nose.
  if (Math.abs(b) > 0.35 && Math.abs(p) < 0.03) p = 0.03;
  return [Math.sin(b) * Math.abs(p), Math.cos(b) * p];
};
const stick = (name: string, viewRate: number, speed = 15, slow = false): Scheme => ({
  name, step: (f, i, up, near) => fly(f, i, up, { ...GLOBE_FLY, viewRate, speed: slow ? speed * near : speed }, STEP),
  finger: (b, d) => { const [x, y] = wantStick(b, d); return [x, y, Math.hypot(x, y) > 0.015 || Math.abs(b) > 0.35]; },
});
const schemes: Scheme[] = [
  stick("stick, view turns 0.8", 0.8), stick("stick, view turns 1.35", 1.35), stick("stick, view turns 2.2", 2.2),
  stick("stick 1.35, slower near a fire", 1.35, 15, true), stick("stick 1.35, slower near, 18 m/s", 1.35, 18, true), stick("stick 2.0, slower near, 18 m/s", 2.0, 18, true),
  {
    name: "car: turn and throttle",
    step(f, i, up) {
      if (!i.touch) f.stick = [0, 0]; else { f.stick[0] = clamp(f.stick[0] + i.dx, -0.13, 0.13); f.stick[1] = clamp(f.stick[1] + i.dy, -0.13, 0.13); }
      f.view = norm(rotate(f.view, up, -2.2 * (f.stick[0] / 0.13) * STEP)); f.nose = f.view;
      const v = scale(f.view, 15 * (f.stick[1] / 0.13) * (f.stick[1] < 0 ? 0.5 : 1)), k = ease(i.touch ? 5.5 : 7, STEP);
      f.vel = add(scale(f.vel, 1 - k), v, k);
    },
    finger: (b, d) => [clamp(b * 1.1, -1, 1) * 0.12, clamp((d - 5.5) / 6, d < 4 ? -0.4 : 0, 1) * 0.12 * (Math.abs(b) > 1.2 ? 0.2 : 1), Math.abs(b) > 0.12 || Math.abs(d - 5.5) > 1],
  },
  {
    name: "drag: the finger pulls the ground",
    step(f, i, up) {
      const right = cross(f.view, up), v = add(scale(f.view, i.dy * 45 / STEP), right, i.dx * 45 / STEP), k = ease(9, STEP);
      f.vel = add(scale(f.vel, 1 - k), v, k);
      const s = len(f.vel);
      if (s > 26) f.vel = scale(f.vel, 26 / s);
      if (s > 1.5) { f.nose = norm(rotate(f.nose, up, turn(f.nose, f.vel, up) * ease(9, STEP))); f.view = norm(rotate(f.view, up, turn(f.view, f.vel, up) * ease(1.2, STEP))); }
    },
    // Strokes of half a screen, then lift and go back.
    finger(b, d, m) {
      if (m.lift > 0) { m.lift -= STEP; m.x = m.y = 0; return [0, 0, false]; }
      // Moves the ground by what is left within 0.6 s: a person slows down near the target.
      let p = clamp((d - 5.5) / 45, -0.1, 0.5) * (STEP / 0.6);
      if (Math.abs(b) > 0.35 && Math.abs(p) < 0.0009) p = 0.0009;
      const l = Math.hypot(m.x, m.y);
      if (Math.abs(d - 5.5) < 1 && Math.abs(b) < 0.3) return [m.x, m.y, false];
      if (l > 0.5) { m.lift = 0.22; return [m.x, m.y, false]; }
      return [m.x + Math.sin(b) * p, m.y + Math.cos(b) * p, true];
    },
  },
];

function trial(s: Scheme, seed: number, hand: { late: number; wrong: number; speed: number }) {
  const r = createRnd(seed);
  let up: V3 = [0, 0, 1];
  const f = createFlyer([0, 1, 0]);
  // A target 30 to 170 degrees away in any direction: anywhere on the globe.
  const goal = norm(rotate(rotate(up, [1, 0, 0], -r.range(0.5, 3)), up, r.range(-Math.PI, Math.PI)));
  const need = angle(up, goal) * UP_R - 5.5;
  const m: Memory = { x: 0, y: 0, down: false, lift: 0 };
  const seen: { b: number; d: number }[] = [];
  let time = 0, path = 0, held = 0, best = Infinity, over = 0, fixes = 0, last = 0, spin = 0, drift = 0;
  const bias = r.range(-1, 1) * hand.wrong;
  for (; time < 30; time += STEP) {
    const d = angle(up, goal) * UP_R, b = turn(tangent(goal, up), f.view, up);
    seen.push({ b, d });
    if (Math.floor(time * 4) !== Math.floor((time - STEP) * 4)) drift = r.range(-1, 1) * hand.wrong;
    const o = seen[Math.max(0, seen.length - 1 - Math.round(hand.late / STEP))];
    const input: Input = { dx: 0, dy: 0, water: false, fire: false, slots: [false, false, false], launch: false, touch: false };
    if (time > hand.late) {
      const [x, y, down] = s.finger(o.b + bias * 0.5 + drift, o.d, m, r);
      if (!down) { m.down = false; m.x = m.y = 0; }
      else {
        if (!m.down) { m.x = m.y = 0; m.down = true; }
        const dx = x - m.x, dy = y - m.y, l = Math.hypot(dx, dy), k = l > hand.speed * STEP ? (hand.speed * STEP) / l : 1;
        input.dx = dx * k; input.dy = dy * k; input.touch = true; m.x += dx * k; m.y += dy * k;
      }
    }
    const before = f.view; 
    const off0 = Math.abs(turn(f.nose, tangent(goal, up), up));
    s.step(f, input, up, off0 < 1 ? clamp((d - 3.5) / 6.5, 0.3, 1) : 1);
    spin += Math.abs(turn(before, f.view, up));
    const v = len(f.vel); path += v * STEP * (UP_R / R);
    if (v > 1e-4) { const axis = norm(cross(up, f.vel)); up = norm(rotate(up, axis, (v * STEP) / R)); }
    carry(f, up);
    // The light pull of the aim, the same for every scheme: near a target, the nose turns to it.
    const off = turn(f.nose, tangent(goal, up), up);
    if (angle(up, goal) * UP_R < 9 && Math.abs(off) < 0.8) f.nose = norm(rotate(f.nose, up, off * ease(4, STEP)));
    best = Math.min(best, d); over = Math.max(over, d < 20 ? d - best : 0);
    const side = Math.sign(input.dx) * (Math.abs(input.dx) > 0.0015 ? 1 : 0);
    if (side && last && side !== last) fixes++;
    if (side) last = side;
    const aim = Math.abs(turn(tangent(goal, up), f.nose, up));
    held = d > 3.4 && d < 7.8 && aim < 0.3 && v < 3 ? held + STEP : 0;
    if (held > 0.4) break;
  }
  return { time, over, fixes, extra: path / Math.max(1, need), spin: spin / Math.max(time, 1), fail: time >= 30 };
}
const hands = { "sharp hand": { late: 0.22, wrong: 0.08, speed: 2.5 }, "beginner": { late: 0.45, wrong: 0.3, speed: 1.4 } };
for (const [who, hand] of Object.entries(hands)) {
  console.log(`\n${who}: 300 flights to a fire anywhere on the globe\n${"scheme".padEnd(36)} time s   slowest 10%  overshoot m  corrections  path/needed  view turn rad/s  not found`);
  for (const s of schemes) {
    const all = Array.from({ length: 300 }, (_, i) => trial(s, i + 1, hand));
    const mean = (k: "time" | "over" | "fixes" | "extra" | "spin") => all.reduce((a, t) => a + t[k], 0) / all.length;
    const slow = all.map((t) => t.time).sort((a, b) => a - b)[270];
    console.log(s.name.padEnd(36), mean("time").toFixed(1).padStart(5), slow.toFixed(1).padStart(11), mean("over").toFixed(1).padStart(12), mean("fixes").toFixed(1).padStart(12), mean("extra").toFixed(2).padStart(12), mean("spin").toFixed(2).padStart(14), String(all.filter((t) => t.fail).length).padStart(12));
  }
}
