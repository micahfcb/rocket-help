/** How scripted people meet the tricks of the sea: the light, and the umbrella. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { lampOf } from "../beam.ts";
import { HIT_X } from "../bosses/umbrella.ts";
import { norm } from "../math.ts";
import { placeRules } from "../places.ts";
import { bearing, dragTo, letGo } from "./finger.ts";
import { THINKS, noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture says. */
const PICTURE = 0.35;
/** It thinks about the light once in this time, and sees the tower itself from this far (metres along the ground). */
const EVERY = 3, SEES = 22;

/** It taps the lighthouse, or its sign at the edge. True in the step of the tap. */
export function lookForLight(m: Mind, s: LevelState, i: Input): boolean {
  const { k, rnd } = m, lamp = lampOf(placeRules(s.setup.place).def), near = s.fires.filter((f) => f.size > 0).sort((a, b) => bearing(s, a.pos).d - bearing(s, b.pos).d)[0];
  if (!near || near.fog! < 0.5 || (s.beam!.on && s.beam!.to === near.source) || (s.tip !== "beam" && bearing(s, lamp).d > SEES)) return false;
  if (!noticed(m, s, `dark${near.id}`) || s.time - (m.light ?? -EVERY) < EVERY) return false;
  m.light = s.time;
  if (rnd() > (k.plans ? 1 : Math.min(1, k.lures * 0.7 + (s.tip === "beam" ? PICTURE : 0)))) return false;
  i.tap = norm(lamp).map((x) => x * Math.hypot(...lamp)) as typeof lamp;
  return true;
}

/** Returns false in quiet moments. */
export function trickUmbrella(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0, thing = s.slots.findIndex((q) => q?.kind === "ornament" || q?.kind === "land");
  if (b.act === "sign") {
    if (b.t < 2 * STEP) {
      m.trick = thing >= 0 && rnd() < Math.min(1, k.lures * 0.8 + (s.tip === "stick" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12) * 0.3);
      m.dodge = { sign: "sign", on: rnd() < Math.min(1, k.dodge + (s.tip ? PICTURE * 0.7 : 0)), x: 0, y: 0 };
    }
    if (!noticed(m, s, "act")) return true;
    if (m.trick) { if (!s.things.some((t) => t.pos[2] < -2 && t.pos[2] > -3)) i.slots[thing] = beat; return true; }
    if (rnd() < k.waste * STEP * 0.6) i.slots[0] = true;
    if (!m.dodge?.on || !b.v.locked || !noticed(m, s, `still${m.signs}`, -k.late / 2)) return true;
    const at = b.pos[0] + b.v.tx;
    if (!m.dodge.x) m.dodge.x = at > 0 ? at - HIT_X - 1.8 : at + HIT_X + 1.8;
    dragTo(h, s, i, m.dodge.x, r.pos[1], 30);
    return true;
  }
  if (b.act === "lick") {
    if (b.t < 2 * STEP) m.trick = rnd() < Math.min(1, k.uses + PICTURE);
    if (m.dodge?.on && m.dodge.x) dragTo(h, s, i, m.dodge.x, r.pos[1], 30);
    return true;
  }
  if (b.act === "stuck" || b.act === "tickled") {
    if (!noticed(m, s, "act") && b.act === "stuck") return true;
    letGo(h);
    if (!m.trick && noticed(m, s, `again${m.signs}`, THINKS)) { m.seen.delete(`again${m.signs}`); m.trick = rnd() < Math.min(1, k.uses + PICTURE); }
    if (m.trick) i.water = true;
    return true;
  }
  if (b.act === "idle" || b.act === "shield") { if (rnd() < k.waste * STEP * 4) i.water = true; }
  return false;
}
