/** How scripted people meet the winged unicorn: water against the wheel of fire, and then water on the horn. */
import type { Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { dragTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture beside a glowing button says. */
const PICTURE = 0.35;
/** And after it has worked once. */
const KNOWS = 0.2;

/** Returns false in quiet moments. */
export function trickUnicorn(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h } = m, b = s.boss!, v = b.v, r = s.rocket;
  if (b.act === "sign" && b.t < 2 * STEP) {
    // Who is not sure of the time sprays too early, and may have an empty tank when the fire comes.
    m.lure = s.tip === "meet" && m.rnd() < k.wrong * 1.4;
  }
  if (b.act === "perch") {
    if (noticed(m, s, "act") && m.uses) { i.water = true; letGo(h); }
    return true;
  }
  const wheel = s.shots.filter((x) => x.kind === "rainbow" && x.pos[2] < 0).sort((a, c) => c.pos[2] - a.pos[2])[0];
  if (wheel && !(k.plans && wheel.fake)) {
    if (!noticed(m, s, `wheel${wheel.id}`)) return true;
    // It decides once for each wheel. The button glows, and who has put one out knows what to do.
    if (m.fire !== wheel.id) { m.fire = wheel.id; m.trick = m.rnd() < Math.min(1, k.lures + (s.wants === "water" ? PICTURE : 0) + (s.boss!.v.wet > 0 || b.stage > 0 ? KNOWS : 0) + m.signs * (k.learns ?? 0.12)); }
    if (m.trick) { i.water = true; return true; }
    if (m.dodge?.on && Math.hypot(wheel.pos[0] - r.pos[0], wheel.pos[1] - r.pos[1]) < 4) dragTo(h, s, i, v.tx > 0 ? v.tx - 4.5 : v.tx + 4.5, r.pos[1], 30);
    return true;
  }
  if (b.act === "sign") { if (m.lure && noticed(m, s, "act")) i.water = true; return true; }
  return b.act === "blow";
}
