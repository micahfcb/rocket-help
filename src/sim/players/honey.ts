/** How scripted people meet the tricks of the honey planet: the lid that differs, and the alarm clock. */
import type { Input, LevelState, V3 } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { STOMP_X } from "../bosses/clock.ts";
import { lidGate, lidOf } from "../lids.ts";
import { placeRules } from "../places.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture beside a glowing button says. */
const PICTURE = 0.35;

/** Nothing burns outside: it looks at the hill, and flies to a lid. Who looks closely takes the one that differs. Returns false while the hill is not in view. */
export function findLid(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, q = s.lids!, def = placeRules(s.setup.place).def;
  if (bearing(s, s.opening!.pos).d / GLOBE_R > k.sees) return false;
  if (q.all[q.hot].soft === 1) { flyTo(h, s, i, lidGate(def, q.hot).map((x) => x * GLOBE_R) as V3, 0.4); return true; }
  const left = q.all.map((_, n) => n).filter((n) => q.all[n].soft < 1 && (q.all[n].wet < 1 || n === q.hot));
  let to = m.window ?? -1;
  if (to < 0 || !left.includes(to)) {
    letGo(h);
    if (!noticed(m, s, `hill${left.length}`, k.plans ? 0 : 0.6)) return true;
    // It steams: everybody sees that. Before, some see the difference and the others take any lid.
    const sure = q.all[q.hot].wet === 1 || rnd() < (k.plans ? 1 : (0.25 + k.lures * 0.75) * (0.4 + q.tell));
    to = m.window = sure ? q.hot : left[Math.floor(rnd() * left.length)];
    m.trick = q.all[to].wet < 1 && rnd() < (k.plans ? 0 : 0.25 + (q.all.some((x) => x.soft === 1) ? PICTURE : 0)); // water first
    if (h.taps) i.tap = lidOf(def, to).pos;
    return true;
  }
  if (s.lids!.at !== to) {
    const gate = lidGate(def, to).map((x) => x * GLOBE_R) as V3;
    if (h.taps) { if (!s.goal && noticed(m, s, `tap${to}${Math.floor(s.time / 2)}`)) i.tap = lidOf(def, to).pos; }
    // Two lids lie one over the other: the finger is on the one that it means.
    else if (bearing(s, gate).d < 4) { i.touch = true; i.at = lidOf(def, to).pos; }
    else flyTo(h, s, i, gate, 0.4);
    return true;
  }
  letGo(h);
  if (!noticed(m, s, `lid${to}`)) return true;
  if (m.trick && q.all[to].wet < 1) i.water = true; else i.fire = true;
  return true;
}

/** Returns false in quiet moments. */
export function trickClock(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0;
  if (b.act === "sign") {
    if (b.t < 2 * STEP) { m.trick = rnd() < k.lures * 0.4; m.dodge = { sign: "sign", on: rnd() < Math.min(1, k.dodge + (s.tip === "aside" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12) * 0.5), x: 0, y: 0 }; }
    if (!noticed(m, s, "act")) return true;
    const at = b.pos[0] + b.v.tx;
    if (m.trick && !b.v.locked) { i.water = true; return true; }
    if (!m.dodge?.on || !b.v.locked) { if (rnd() < k.waste * STEP * 2) i.slots[0] = true; return true; }
    // The shadow stands still: it sees that half as late as something new, because the ticks have told it before.
    if (!noticed(m, s, `still${m.signs}`, -k.late / 2)) return true;
    if (!m.dodge.x) m.dodge.x = at > 0 ? at - STOMP_X - 1.8 : at + STOMP_X + 1.8;
    dragTo(h, s, i, m.dodge.x, r.pos[1], 30);
    return true;
  }
  if (b.act === "stomp") { if (m.dodge?.on && m.dodge.x) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); return true; }
  if (b.act === "open") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses + (s.tip === "door" ? PICTURE : 0));
    if (!noticed(m, s, "act") || !m.uses) return true;
    letGo(h);
    const any = s.slots.findIndex((q) => q);
    if (any >= 0) i.slots[any] = beat; else i.water = true;
    return true;
  }
  return false;
}
