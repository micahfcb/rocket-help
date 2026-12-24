/** How scripted people meet the tricks of the autumn planet: the wind and the piles, the sails of the mill, and the nose of the boot. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { inWind } from "../bosses/boot.ts";
import { placeRules } from "../places.ts";
import { dangerAt, millTop, pilePos } from "../wind.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture says. */
const PICTURE = 0.35;
/** It thinks about the piles of a fire from this near, in metres, and gives up a pile after so many seconds. */
const NEAR = 15, GIVES_UP = 6;

/** It sprays the pile in danger, or, when it does not read the wind, all of them. It goes to the mill when the picture says so. True while it does that. */
export function tendPiles(m: Mind, s: LevelState, i: Input): boolean {
  const { k, rnd, h } = m, def = placeRules(s.setup.place).def, top = millTop(def), reads = k.wind ?? "reads";
  if (s.tip === "mill" && noticed(m, s, `mill${s.wind!.to}`) && !m.seen.has("asked")) { m.seen.set("asked", s.time); if (rnd() < k.lures * 0.4 + PICTURE && s.goal?.kind !== "mill") { i.tap = top; return true; } }
  if (s.goal?.kind === "mill") { letGo(h); return true; }
  const big = s.fires.slice(0, def.fires.length).filter((f) => f.size > 0).sort((a, b) => bearing(s, a.pos).d - bearing(s, b.pos).d)[0];
  if (!big || reads === "never" || bearing(s, big.pos).d > NEAR) { m.pile = undefined; return false; }
  if (!m.pile) {
    const all = def.piles!.map((_, n) => n).filter((n) => def.piles![n].fire === big.source && !s.piles![n].burnt && s.piles![n].wet < 1);
    if (reads === "all") { if (!all.length || !noticed(m, s, `all${big.id}`)) return false; m.pile = { at: all.sort((a, b) => bearing(s, pilePos(def, a)).d - bearing(s, pilePos(def, b)).d)[0], since: s.time }; }
    else {
      const n = dangerAt(s, def, big.source!), key = `wind${s.wind!.to}-${n}-${s.tip === "pile"}`;
      if (n < 0 || !noticed(m, s, key) || m.seen.has(`${key}!`)) return false;
      m.seen.set(`${key}!`, s.time);
      if (rnd() > (k.wind === "reads" ? 1 : Math.min(1, k.lures * 0.7 + (s.tip === "pile" ? PICTURE : 0)))) return false;
      m.pile = { at: n, since: s.time };
    }
  }
  const { at, since } = m.pile, p = s.piles![at], pos = pilePos(def, at);
  if (p.wet === 1 || p.burnt || s.time - since > GIVES_UP || s.tank === 0) { m.pile = undefined; return false; }
  if (s.goal?.kind !== "pile" || s.goal.id !== at) { if (noticed(m, s, `tap${at}-${Math.floor((s.time - since) / 1.5)}`, -k.late)) i.tap = pos; return true; }
  if (flyTo(h, { ...s, goal: null }, { ...i }, pos, 8) || bearing(s, pos).d < 9) i.water = true;
  letGo(h);
  return true;
}

/** On the mill: who has understood the sails waits for the gap. Everybody else holds the button. */
export function betweenSails(m: Mind, s: LevelState): boolean {
  m.trick ??= m.rnd() < Math.min(1, m.k.lures * 0.8 + PICTURE);
  if (!m.trick || s.goal) return true;
  if (s.mill!.gap < 0.5) { m.seen.delete("gap"); return false; }
  // The sails come again and again, so it expects the gap.
  return noticed(m, s, "gap", -m.k.late * 0.75);
}

/** Returns false in quiet moments. */
export function trickBoot(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, b = s.boss!, r = s.rocket, beat = Math.floor(s.time * 5) % 2 === 0, thing = s.slots.findIndex((q) => q?.kind === "star" || q?.kind === "ornament");
  if (b.act === "sniff" || b.act === "sneeze") {
    if (b.act === "sniff" && b.t < 2 * STEP) {
      m.trick = thing >= 0 && rnd() < Math.min(1, k.lures * 0.8 + (s.tip === "nose" ? PICTURE : 0) + m.signs * (k.learns ?? 0.12) * 0.3);
      m.dodge = { sign: "sniff", on: rnd() < Math.min(1, k.dodge + (s.tip ? PICTURE * 0.7 : 0)), x: 0, y: 0 };
    }
    if (!noticed(m, s, "act") && b.act === "sniff") return true;
    if (m.trick && b.act === "sniff") { i.slots[thing] = beat; return true; }
    if (rnd() < k.waste * STEP * 0.6) i.slots[0] = true;
    if (!m.dodge?.on || !(b.v.locked || b.act === "sneeze") || !noticed(m, s, `still${m.signs}`, -k.late / 2)) return true;
    // Out of the wind, to the side with more room.
    if (!m.dodge.x) { const side = r.pos[0] > (b.v.tx * 4) / 3 ? 1 : -1, there = r.pos[0] + side * 3.8; m.dodge.x = Math.abs(there) > 8.6 ? r.pos[0] - side * 5 : there; }
    if (inWind(b, r.pos) > -0.5 || Math.abs(m.dodge.x - r.pos[0]) > 1) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); else letGo(h);
    return true;
  }
  if (b.act === "back") {
    if (b.t < 2 * STEP) m.uses = rnd() < Math.min(1, k.uses + PICTURE);
    if (!noticed(m, s, "act") || !m.uses) return true;
    letGo(h);
    const n = s.right ?? -1;
    if (n >= 0) i.slots[n] = beat; else i.water = true;
    return true;
  }
  if (b.act === "plug" || b.act === "hurt" || b.act === "hanky") { letGo(h); return true; }
  if (b.act === "idle") { if (rnd() < k.waste * STEP * 4) i.water = true; }
  return false;
}
