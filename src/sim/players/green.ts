/** How scripted people meet the tricks of the green planet: the layers of the present, and the hose. */
import type { Found, Input, LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { dist } from "../math.ts";
import { placeRules } from "../places.ts";
import { lineAt } from "../bosses/hose.ts";
import { bearing, dragTo, flyTo, letGo } from "./finger.ts";
import { noticed, type Mind } from "./mind.ts";

/** How surely it does what a picture beside a glowing button says. */
const PICTURE = 0.35;
type Try = "water" | "fire" | "slot";
const RIGHT: Try[] = ["fire", "water", "slot"];

/** Nothing burns outside: it flies to the present, and tries tools until the top layer gives way. */
export function openPresent(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h, rnd } = m, op = s.opening!, L = op.layers ?? [0, 0, 0], gate = placeRules(s.setup.place).def.opening.gate!;
  if (bearing(s, op.pos).d / 16 > k.sees || !noticed(m, s, "gift", k.plans ? 0 : 0.8)) return false;
  const on = L[2] > 0.1 ? 3 : L[1] > 0.38 ? 2 : L[0] > 0.02 ? 1 : 0;
  if (on === 3) { flyTo(h, s, i, op.pos, 0.3); return true; }
  // The thing that floats beside it: this is what the picture shows.
  const need: Found | null = on === 2 ? "wheel" : null, has = s.slots.findIndex((q) => q?.kind === need), lies = need && s.things.find((t) => t.kind === need);
  if (lies && has < 0 && noticed(m, s, `lies${on}`, 0.5)) { flyTo(h, s, i, lies.pos, 0); return true; }
  const there = flyTo(h, s, i, gate, 0.6);
  if (!there && dist(s.rocket.pos, op.pos) > 14) return true;
  if (!noticed(m, s, `layer${on}`)) return true;
  if (m.layer?.on !== on || m.layer.rest <= 0) { const sure = k.plans ? 1 : k.lures + PICTURE; m.layer = { on, tool: rnd() < sure ? RIGHT[on] : (["water", "fire", "slot"] as const)[Math.floor(rnd() * 3)], rest: 2.2 + k.late }; }
  const o = m.layer; o.rest -= STEP;
  if (o.tool === "slot") { const n = has >= 0 ? has : rnd() < 0.5 ? 0 : 1; if (Math.floor(s.time * 3) % 2 === 0) i.slots[n] = true; } else i[o.tool] = true;
  return true;
}

/** Returns false in quiet moments. */
export function trickHose(m: Mind, s: LevelState, i: Input): boolean {
  const { k, h } = m, b = s.boss!, v = b.v, r = s.rocket, ball = s.slots.findIndex((q) => q?.kind === "ornament"), glass = s.things.find((t) => t.kind === "ornament" && t.skin === 1);
  const aside = (x: number) => (x > 0 ? x - 4 : x + 4);
  if (r.gunk > 0.3 && b.act !== "dizzy" && noticed(m, s, "gunk") && (k.plans || k.lures > 0.3)) i.water = true;
  if (r.gunk === 0) m.seen.delete("gunk");
  if (b.act === "aim") {
    if (b.t < 2 * STEP) m.trick = m.rnd() < Math.min(1, k.lures + (s.tip === ("bend" as string) ? PICTURE : 0) + (b.stage > 0 ? 0.2 : 0) + m.signs * (k.learns ?? 0.12));
    if (!noticed(m, s, "act")) return true;
    if (m.trick && ball >= 0) {
      // Who is not sure of the time shoots too early.
      if (v.locked || s.tip === "bend" || (m.rnd() < k.wrong * STEP * 1.5)) i.slots[ball] = Math.floor(s.time * 5) % 2 === 0;
      if (!v.locked) letGo(h); return true;
    }
    if (m.trick && glass && !v.locked) {
      // It stands so that the glass ball is between: the line goes on from the nozzle through the ball.
      const z = (glass.pos[2] - b.pos[2]) / -b.pos[2], nx = b.pos[0] + v.mx, ny = b.pos[1] + v.my;
      dragTo(h, s, i, nx + (glass.pos[0] - nx) / z, ny + (glass.pos[1] - ny) / z, 30); return true;
    }
    // The line stands still: if the glass ball is in it, stay. If not, out of the line.
    const at = glass && lineAt(b, glass.pos[2]), covered = !!at && Math.hypot(glass.pos[0] - at[0], glass.pos[1] - at[1]) < 1;
    if (v.locked && m.dodge?.on && !(m.trick && covered)) { const at = lineAt(b, 0); if (!m.dodge.x) m.dodge.x = aside(at[0]); dragTo(h, s, i, m.dodge.x, r.pos[1], 30); }
    return true;
  }
  if (b.act === "laser") { if (m.dodge?.on && m.dodge.x && !v.back) dragTo(h, s, i, m.dodge.x, r.pos[1], 30); return true; }
  if (b.act === "sting" || b.act === "gunk") {
    // The spear follows until it stands still. Who saw it bend back is ready for that moment.
    if (b.t < 2 * STEP) m.seen.delete("still");
    if (!m.dodge?.on || !noticed(m, s, "act") || (b.act === "sting" && (!v.locked || !noticed(m, s, "still", -k.late / 2)))) return true;
    const x = b.pos[0] + (b.act === "sting" ? v.tx : v.ax); if (!m.dodge.x) m.dodge.x = aside(x);
    dragTo(h, s, i, m.dodge.x, r.pos[1], 30); return true;
  }
  if (b.act !== "dizzy") return false;
  if (!noticed(m, s, "act") || !m.uses) return true;
  letGo(h);
  if (s.tank > 0.15 || k.plans) i.water = true; else { const any = s.slots.findIndex((q) => q); if (any >= 0) i.slots[any] = Math.floor(s.time * 5) % 2 === 0; }
  return true;
}
