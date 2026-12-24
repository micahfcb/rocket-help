/** How scripted people meet the tricks of the race track: the traffic lights, and the big hand that says stop. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { dist } from "../math.ts";
import { BEFORE } from "../bosses/light.ts";
import { placeRules } from "../places.ts";
import { lightOf } from "../track.ts";
import { dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture says. */
const PICTURE = 0.35;
/** It thinks about the lights once in this time. */
const EVERY = 2.5;

/** It taps the light that comes next, or flies there and waits. True while it does that. */
export function stopCars(m: Mind, s: LevelState, i: Input): boolean {
  const { k, rnd, h } = m, def = placeRules(s.setup.place).def, n = s.signals!.findIndex((x) => x.ask), cars = [...s.cars!, ...(s.tanker ? [s.tanker] : [])].filter((c) => s.fires.some((f) => f.id === c.id && f.size > 0));
  // A car that stands is worth more than one that drives.
  const still = cars.filter((c) => c.brake === 1).map((c) => s.fires.find((f) => f.id === c.id)!).sort((a, b) => dist(a.pos, s.rocket.pos) - dist(b.pos, s.rocket.pos));
  if (still.length && !still.some((f) => f.id === m.fire) && noticed(m, s, `stands${still[0].id}`)) { m.fire = still[0].id; m.seen.delete(`stands${still[0].id}`); }
  // Two burning cars stand in a queue: nobody flies over the near one to the far one.
  else if (still.length > 1 && m.fire !== still[0].id && dist(still[0].pos, s.rocket.pos) < 10 && !still.some((f) => f.id === m.fire && dist(f.pos, s.rocket.pos) < 10)) m.fire = still[0].id;
  if (n < 0 || still.length) return false;
  const pos = lightOf(def, n);
  if (s.signals![n].red > 0) {
    // It waits beside the light, and does not run after the cars.
    if (!(m.trick ?? false)) return false;
    flyTo(h, s, i, pos, 4.5); return true;
  }
  if (!noticed(m, s, `ask${n}`) || s.time - (m.light ?? -EVERY) < EVERY) return false;
  m.light = s.time; m.trick = false;
  if (rnd() > (k.plans ? 1 : Math.min(1, k.lures * 0.7 + (s.tip === "signal" ? PICTURE : 0) + (m.carrots ?? 0) * 0.1))) return false;
  i.tap = pos; m.trick = true; m.carrots = (m.carrots ?? 0) + 1; m.seen.delete(`ask${n}`);
  return true;
}

/** On the climb: it taps a light over the row of cars, or it never thinks of that. */
export function tapRow(m: Mind, s: LevelState, i: Input): boolean {
  const all = s.things.filter((t) => t.kind === "signal" && !t.lit), t = all[Math.floor((m.row ??= m.rnd()) * all.length)];
  if (!t || !noticed(m, s, `row${all[0].id}`)) return false;
  m.seen.delete(`row${all[0].id}`);
  if (m.rnd() < (m.k.plans ? 1 : Math.min(1, m.k.lures * 0.7 + PICTURE) * 0.5)) { i.tap = t.pos; m.row = undefined; }
  return true;
}

/** Returns false in quiet moments. */
export function trickLight(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0;
  if (b.act === "yellow") {
    if (b.t < 2 * STEP) {
      const ball = s.slots.some((x) => x?.kind === "ornament");
      m.trick = ball && rnd() < Math.min(1, k.lures * 0.8 + (s.tip === "ball" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12) * 0.3);
      // Does it keep its hands off this time?
      m.lure = rnd() < Math.min(1, k.dodge + (s.tip === "off" ? PICTURE : 0.1) + m.signs * (k.learns ?? 0.12));
    }
    if (!noticed(m, s, "act")) return false;
    if (m.trick) { const n = s.slots.findIndex((x) => x?.kind === "ornament"); if (n >= 0) i.slots[n] = beat; letGo(h); return true; }
    if (m.lure) letGo(h);
    return true;
  }
  if (b.act === "red") {
    if (b.t < 2 * STEP) m.dodge = { sign: "red", on: rnd() < 0.5, x: rnd.range(-6, 6), y: 0 };
    if (m.lure) { letGo(h); return true; }
    // It forgets, and flies somewhere or sprays.
    if (m.dodge?.on) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); else if (b.t > 0.6) i.water = true;
    return true;
  }
  if (b.act === "green" || b.act === "dazed") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses + PICTURE) * (b.v.lie ? 0.8 : 1);
    if (!noticed(m, s, "act") || !m.uses) return true;
    if (b.act === "green" && Math.abs(r.pos[0]) > BEFORE - 0.8) { dragTo(h, s, i, 0, r.pos[1], 30); return true; }
    letGo(h);
    const n = s.right ?? -1;
    if (n >= 0) i.slots[n] = beat; else i.water = true;
    return true;
  }
  if (b.act === "mirror" || b.act === "hurt") { letGo(h); return true; }
  if (b.act === "idle" && rnd() < k.waste * STEP * 2) i.water = true;
  return false;
}
