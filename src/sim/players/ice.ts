/** How scripted people meet the tricks of the ice planet: thin ice, the frozen waterfall, and the eyes of the letters. */
import type { Input, LevelState } from "../../contract.ts";
import { GLOBE_R, STEP } from "../../contract.ts";
import { dist } from "../math.ts";
import { placeRules } from "../places.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/**
 * Nothing burns outside. A light wanders under the ice, and bubbles gather at one place. Returns false while neither is in view.
 * Who does not know the trick flies to the light, tries water first about half the time, and learns from what happens.
 */
export function meltIce(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, op = s.opening!, seen = bearing(s, op.pos).d / GLOBE_R < k.sees || bearing(s, op.glow!).d / GLOBE_R < k.sees;
  if (!m.ice) {
    if (!seen || !noticed(m, s, "glow", k.plans ? 0 : 0.8)) return false;
    m.ice = k.plans ? { at: op.pos, tool: "fire", held: 0, rest: 0 } : { at: rnd() < 0.5 ? op.glow! : op.pos, tool: rnd() < 0.5 ? "water" : "fire", held: 0, rest: 0 };
  }
  const o = m.ice;
  if (o.rest > 0) { o.rest -= STEP; letGo(h); return true; }
  const there = flyTo(h, s, i, o.at, 5.8), at = bearing(s, o.at);
  // The mark on the ice says that a tool works from here.
  if (!there && !s.jet.aimOn && !(at.d < 7.4 + k.wrong * 3 && Math.abs(at.off) < 0.5 + k.wrong)) return true;
  i[o.tool] = true;
  o.held += STEP;
  // It looks at what happens. Nothing: it tries the other tool, or the place with the bubbles.
  if (o.held < 1.1 + k.late || (o.tool === "fire" && dist(o.at, op.pos) < 1.5)) return true;
  o.held = 0; o.rest = k.late + 0.4;
  if (o.tool === "water") o.tool = "fire"; else o.at = op.pos;
  return true;
}

/** In the cave: who knows or guesses it melts the waterfall first. */
export function meltFalls(m: Mind, s: LevelState, i: Input): boolean {
  const falls = placeRules(s.setup.place).def.inside.falls;
  if (!falls || s.falls === 1) return false;
  m.trick ??= m.rnd() < m.k.lures;
  if (!m.trick || !noticed(m, s, "falls", m.k.plans ? 0 : 0.6)) return false;
  const there = flyTo(m.h, s, i, falls.pos, 5.8), at = bearing(s, falls.pos);
  if (there || (at.d < 7.4 && Math.abs(at.off) < 0.5)) i.fire = true;
  return true;
}

/** The sign and the opening of the letters. Returns false in quiet moments. */
export function trickLetters(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h } = m, b = s.boss!, v = b.v, r = s.rocket;
  if (b.act === "sign") {
    if (b.t < 2 * STEP) m.trick = m.rnd() < Math.min(1, k.lures + (s.tip === "eyes" ? 0.35 : 0) + m.signs * (k.learns ?? 0.12));
    if (!noticed(m, s, "act")) return true;
    const enough = v.shutL + v.shutR >= (b.stage === 0 ? 1 : 2), left = b.len - b.t;
    if (k.plans && v.fake) { letGo(h); return true; }
    if (m.trick && !enough && (left > 0.45 + k.late * 0.5 || !m.dodge?.on)) {
      const open = [{ x: v.lx, shut: v.shutL }, { x: v.rx, shut: v.shutR }].filter((e) => !e.shut).sort((a, c) => Math.abs(b.pos[0] + a.x - r.pos[0]) - Math.abs(b.pos[0] + c.x - r.pos[0]))[0];
      if (!open) return true;
      const x = b.pos[0] + open.x;
      dragTo(h, s, i, x, r.pos[1], 30);
      i.water = Math.abs(x - r.pos[0]) < 1.6 + k.wrong;
      return true;
    }
    if (enough || !m.dodge?.on || !v.locked) return true;
    dragTo(h, s, i, -v.side * 3.4, r.pos[1], 30);
    return true;
  }
  if (b.act === "slash") { if (m.dodge?.on && r.pos[0] * v.side > -1.2) dragTo(h, s, i, -v.side * 3.4, r.pos[1], 30); return true; }
  if (b.act !== "stuck") return false;
  if (!noticed(m, s, "act") || !m.uses) return true;
  const x = b.pos[0] + v.cx, slot = s.slots.findIndex((q) => q?.kind === "star");
  // No star: one waits beside the rocket.
  const star = slot < 0 && s.things.find((t) => t.kind === "star");
  if (star && noticed(m, s, `fetch${star.id}`, -k.late / 2)) { dragTo(h, s, i, star.pos[0], star.pos[1], 30); return true; }
  dragTo(h, s, i, x, r.pos[1], 30);
  if (Math.abs(x - r.pos[0]) < 1.2 + k.wrong && Math.floor(s.time * 5) % 2 === 0) {
    if (slot >= 0) i.slots[slot] = true;
    else if (!k.plans && k.waste > 0) i.slots[m.rnd() < 0.5 ? 0 : 1] = true;
  }
  return true;
}
