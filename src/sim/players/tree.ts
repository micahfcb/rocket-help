/** How scripted people meet the tricks of the pink tree: the flames in the mirrors, and the glove. */
import type { Fire, Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { HALF, onPlace, shows } from "../bosses/glove.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture says. */
const PICTURE = 0.35;

/**
 * Three flames, and it goes to one of them. Whoever looks closely sees which one smokes, and the others may take a picture for a fire.
 * `real` is the fire that it wants. Returns true while it is busy with a mirror.
 */
export function fooled(m: Mind, s: LevelState, i: Input, real: Fire): boolean {
  const { k, h, rnd } = m;
  if (m.glass !== undefined) {
    const q = s.mirrors![m.glass];
    if (q.rest > 0 || q.on < 0.2) { m.glass = undefined; return false; } // the glass is empty: so it was that one
    if (s.tank < 0.03) { m.glass = undefined; m.refill = true; return false; }
    const there = flyTo(h, s, i, q.pos, 5.8), at = bearing(s, q.pos);
    if (there || (at.d < 8.5 + k.wrong * 2 && Math.abs(at.off) < 0.5 + k.wrong)) i.water = true;
    return true;
  }
  if (m.judged === real.id * 10 + (s.hall?.turn ? 1 : 0)) return false;
  m.judged = real.id * 10 + (s.hall?.turn ? 1 : 0);
  const near = s.mirrors!.map((q, n) => ({ n, d: q.on > 0.5 ? bearing(s, q.pos).d : 99 })).filter((x) => x.d < 16);
  if (!near.length || rnd() < (k.plans ? 1 : Math.min(1, 0.35 + k.lures * 0.6 + (s.tip === "mirror" ? PICTURE * 0.6 : 0)))) return false;
  m.glass = near[Math.floor(rnd() * near.length)].n;
  return true;
}

/** On the climb: it taps the ball that smokes, or any other one. */
export function tapBall(m: Mind, s: LevelState, i: Input): boolean {
  const all = s.things.filter((t) => t.kind === "mirrorball" && !t.lit);
  if (!all.length || !noticed(m, s, `ball${all.length}${all[0].id}`)) return false;
  m.seen.delete(`ball${all.length}${all[0].id}`);
  if (m.rnd() > (m.k.plans ? 1 : 0.6)) return true;
  const right = all.find((t) => t.alert > 0.5), sure = m.k.plans || m.rnd() < 0.4 + m.k.lures * 0.6;
  i.tap = (right && sure ? right : all[Math.floor(m.rnd() * all.length)]).pos;
  return true;
}

/** Returns false in quiet moments. */
export function trickGlove(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0;
  if (b.act === "sign" || b.act === "signs") {
    if (b.t < 2 * STEP) {
      m.trick = rnd() < k.lures * 0.8 + (s.tip === "jam" ? PICTURE : 0);
      m.lure = rnd() < k.waste * 0.6; // it sprays while nothing is open
      if (b.act === "sign") m.dodge = { sign: "sign", on: rnd() < Math.min(1, k.dodge + (s.tip === "aside" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12) * 0.5), x: 0, y: 0 };
    }
    if (!noticed(m, s, "act")) return true;
    const now = shows(b), land = s.slots.findIndex((x) => x?.kind === "land");
    if (m.trick && now.sign === 3 && now.real && land >= 0) { i.slots[land] = beat; return true; }
    if (b.act === "signs") { letGo(h); return true; }
    if (m.lure) i.water = true;
    if (!m.dodge?.on) return true;
    // It waits until the place stands still. That is no news, because it has watched it.
    if (!m.dodge.x && (b.v.locked || b.v.sign === 3) && noticed(m, s, `still${m.signs}`, -k.late / 2)) m.dodge.x = away(b.pos[0], b.v, r.pos[0]);
    if (m.dodge.x) dragTo(h, s, i, m.dodge.x, r.pos[1], 30);
    return true;
  }
  if (b.act === "hit") { if (m.dodge?.on && m.dodge.x && onPlace(b, r.pos[0])) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); else letGo(h); return true; }
  if (b.act === "open") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses + (s.tip === "palm" ? PICTURE : 0));
    if (!noticed(m, s, "act") || !m.uses) return true;
    letGo(h);
    const n = s.right ?? -1;
    if (n >= 0) i.slots[n] = beat; else i.water = true;
    return true;
  }
  return false;
}
/** The free place: beside the hand, on the side with more room, or the other half. */
function away(middle: number, v: Record<string, number>, x: number): number {
  if (v.sign === 3) return middle - v.side * 3;
  const by = HALF[v.sign] + 1.8, at = middle + v.ax, side = x > at ? 1 : -1, to = at + side * by;
  return Math.abs(to) < 8.8 ? to : at - side * by;
}
