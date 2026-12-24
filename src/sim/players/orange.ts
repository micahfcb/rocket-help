/** How scripted people meet the tricks of the orange planet: the window that flickers, and the teeth. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { flat, windowGate, windowOf } from "../ground.ts";
import { norm } from "../math.ts";
import { placeRules } from "../places.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture beside a glowing button says. */
const PICTURE = 0.35;

/** Nothing burns outside: it looks at the windows that it can see, and flies to one. Who looks closely takes the one that flickers. */
export function findWindow(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, q = s.search!, def = placeRules(s.setup.place).def, closed = q.windows.map((_, n) => n).filter((n) => q.windows[n].open === 0 && !s.housesLost.includes(n)), sees = (n: number) => bearing(s, windowOf(def, n).pos).d / 16 < k.sees;
  if (q.windows[q.house].open > 0) return true;
  let to = m.window ?? -1;
  if (to < 0 || !closed.includes(to)) {
    const all = closed.filter(sees);
    if (!all.length || !noticed(m, s, `town${closed.length}`, k.plans ? 0 : 0.6)) return all.length > 0;
    // Half of the small children see the flicker, and the others take a house that is near.
    const good = all.includes(q.house) && rnd() < (k.plans ? 1 : 0.4 + k.lures * 0.6);
    to = m.window = good ? q.house : all.sort((a, b) => flat(norm(s.rocket.pos), windowGate(def, a)) - flat(norm(s.rocket.pos), windowGate(def, b)))[Math.floor(rnd() * Math.min(3, all.length))];
  }
  if (h.taps) { if (flyTo(h, s, i, windowOf(def, to).pos, 0) && q.at === null && !s.goal) i.tap = windowOf(def, to).pos; } else flyTo(h, s, i, windowGate(def, to).map((x) => x * 16) as [number, number, number], 0.4);
  return true;
}

/** Returns false in quiet moments. */
export function trickTeeth(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, v = b.v, r = s.rocket, land = s.slots.findIndex((q) => q?.kind === "land"), beat = Math.floor(s.time * 5) % 2 === 0;
  if (b.act === "sign") {
    if (b.t < 2 * STEP) m.trick = rnd() < k.wrong * 1.4; // who is not sure of the moment throws too early
    if (!noticed(m, s, "act")) return true;
    if (m.trick && land >= 0) i.slots[land] = beat;
    if (!m.dodge?.on) return true;
    if (v.locked) { if (!m.dodge.x) { const at = b.pos[0] + v.tx; m.dodge.x = at > 0 ? at - 4.4 : at + 4.4; } dragTo(h, s, i, m.dodge.x, r.pos[1], 30); }
    return true;
  }
  if (b.act === "bite") { if (m.dodge?.on && m.dodge.x) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); return true; }
  if (b.act === "gape") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses * 0.4 + k.lures + (s.tip === "jam" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12));
    if (!noticed(m, s, "act")) return true;
    if (!m.uses) { if (rnd() < k.waste * STEP * 3) i.water = true; return true; }
    if (land >= 0) { i.slots[land] = beat; letGo(h); return true; }
    const lies = s.things.find((t) => t.kind === "land" && t.pos[2] === 0);
    if (lies && noticed(m, s, `fetch${lies.id}`, -k.late / 2)) dragTo(h, s, i, lies.pos[0], lies.pos[1], 30);
    return true;
  }
  if (b.act === "jam") {
    if (!noticed(m, s, "act")) return true;
    const any = s.slots.findIndex((q) => q);
    if (any >= 0) i.slots[any] = beat; else i.water = true;
    return true;
  }
  return false;
}
