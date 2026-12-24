/** How scripted people meet the tricks of the vegetable planet: the carrot that wiggles, and the fire under the pot. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { ringsOf } from "../bosses/pot.ts";
import { holesOf } from "../dig.ts";
import { norm, dist, tangent } from "../math.ts";
import { placeRules } from "../places.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { THINKS, noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture says. */
const PICTURE = 0.35;

/** Races the fire to the carrot, or chases the hump with water, or only looks. True while it does that. */
export function raceFire(m: Mind, s: LevelState, i: Input): boolean {
  const { k, rnd, h } = m, def = placeRules(s.setup.place).def, r = s.rocket, inside = s.phase === "inside";
  const runs = inside ? s.holes!.findIndex((x) => x.wiggle > 0) : (s.digs!.map((d) => ({ to: d.to, d: dist(s.fires.find((f) => f.id === d.id)!.pos, r.pos) })).filter((d) => d.d < 16).sort((a, b) => a.d - b.d)[0]?.to ?? -1);
  if (runs < 0) {
    // The fire looks out somewhere else now: the slow finger has to find it again.
    if (inside && k.every && m.hole !== undefined) { m.fire = -1; for (const f of s.fires) m.seen.delete(`fire${f.id}`); }
    m.hole = undefined; return false;
  }
  const key = inside ? `run${s.heap!.at}` : `run${runs}`, wiggles = s.holes![runs].wiggle > 0;
  if (m.hole !== runs) { m.hole = runs; for (const x of [key, "wiggle"]) m.seen.delete(x); m.trick = null; }
  if (!noticed(m, s, key, -k.late / 2)) return true;
  // The hump, as long as no carrot wiggles, or for somebody who has not seen it.
  if (m.trick === null && wiggles && noticed(m, s, "wiggle", -k.late * 0.3)) m.trick = (k.guess ?? (rnd() < Math.min(1, k.lures + (s.tip === "hole" ? PICTURE : 0.1) + (m.carrots ?? 0) * 0.15) ? "races" : "chases")) === "races";
  if (!m.trick) {
    if (inside) { if (k.waste > 0.2) i.water = true; return true; }
    i.water = !k.plans && s.tank > 0; letGo(h); return true;
  }
  const pos = holesOf({ s, def })[runs];
  if (s.goal?.kind !== "hole" || s.goal.id !== runs) { i.tap = pos; m.carrots = (m.carrots ?? 0) + 1; return true; }
  const near = inside ? true : flyTo(h, { ...s, goal: null }, { ...i }, pos, 7) || bearing(s, pos).d < 9;
  // Water before the rocket looks there is lost.
  const nose = inside ? Math.abs(Math.atan2(pos[0] - r.pos[0], -(pos[2] - r.pos[2])) - Math.atan2(r.nose[0], -r.nose[2])) < 0.5 : tangent(norm(pos), norm(r.pos)).reduce((a, x, n) => a + x * r.nose[n], 0) > 0.6;
  if (near && nose && s.holes![runs].wet < 0.95) i.water = true;
  letGo(h);
  return true;
}

/** Returns false in quiet moments. */
export function trickPot(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0;
  if (b.act === "sign" || b.act === "toss") {
    if (b.act === "sign" && b.t < 2 * STEP) {
      m.dodge = { sign: "sign", on: rnd() < Math.min(1, k.dodge + (s.tip ? PICTURE * 0.7 : 0)), x: 0, y: 0 };
      m.trick = rnd() < Math.min(1, k.lures * 0.8 + PICTURE + m.signs * (k.learns ?? 0.12) * 0.5); m.seen.delete("free");
      m.lure = rnd() < k.waste * 0.5; // holds the water too early
    }
    if (b.act === "sign" && m.lure && b.t > b.len * 0.3) i.water = true;
    if (b.act === "toss" && m.trick && !b.v.cover && noticed(m, s, "free", -k.late / 2)) i.water = true;
    if (!m.dodge?.on || !(b.v.locked || b.act === "toss") || !noticed(m, s, `still${m.signs}`, -k.late / 2)) return true;
    if (!m.dodge.x) {
      // To the nearest place between two rings, or beside them.
      const rings = [...ringsOf(b)].sort((a, c) => a - c), free = [rings[0] - 2.4, (rings[0] + rings[1]) / 2, (rings[1] + rings[2]) / 2, rings[2] + 2.4].filter((x) => Math.abs(x) < 8.8);
      m.dodge.x = (free.sort((a, c) => Math.abs(a - r.pos[0]) - Math.abs(c - r.pos[0]))[0] ?? 0) + rnd.range(-1, 1) * k.wrong * 1.6;
    }
    if (Math.abs(m.dodge.x - r.pos[0]) > 0.4) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); else letGo(h);
    return true;
  }
  if (b.act === "idle" && b.v.after > 0 && !m.trick && noticed(m, s, `again${m.signs}`, THINKS)) { m.seen.delete(`again${m.signs}`); m.trick = rnd() < Math.min(1, k.lures * 0.8 + PICTURE); }
  if (b.act === "idle") { if (m.trick && b.v.after > 0) i.water = true; else if (rnd() < k.waste * STEP * 2) i.water = true; return i.water; }
  if (b.act === "open") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses + PICTURE);
    if (!noticed(m, s, "act") || !m.uses) return true;
    letGo(h);
    const n = s.right ?? -1;
    if (n >= 0) i.slots[n] = beat; else i.water = true;
    return true;
  }
  if (b.act === "cold" || b.act === "hurt") { letGo(h); return true; }
  return false;
}
