import type { LevelState, PlaceDef, V3 } from "../contract.ts";
import { caveZ } from "../sim/cave.ts";
import { overSea } from "../sim/ground.ts";

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, k: number) => a + (b - a) * clamp01(k);
export const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export type Surface = "ground" | "water" | "hard" | null;
/** What the water falls on. The contract says only where, and the layout of the place knows the rest. */
export function surface(s: LevelState, place: PlaceDef | null): Surface {
  const { hit, to } = s.jet;
  if (!hit) return null;
  if (s.phase === "boss" || s.phase === "bossIntro") return "hard";
  if (s.phase === "inside") {
    const deck = place?.inside.deck; // around the ferry is the sea
    if (deck) return Math.hypot(to[0] / deck.half[0], (to[2] - caveZ(place)) / deck.half[1]) > 1 ? "water" : "hard";
    const falls = place?.inside.falls, pools = [...(place?.inside.pools ?? []), ...(falls && s.falls === 1 ? [falls.pos] : [])];
    return pools.some((p) => Math.hypot(p[0] - to[0], p[2] - to[2]) < 3) ? "water" : "hard"; // wet rock
  }
  if (s.phase === "climb") return "hard";
  const l = Math.hypot(to[0], to[1], to[2]) || 1;
  if (place?.sea) return overSea(place, [to[0] / l, to[1] / l, to[2] / l]) ? "water" : "ground";
  // A frozen lake is hard. An open hole in it comes later in the list, so the last one counts.
  let on: Surface = "ground";
  for (const k of place?.lakes ?? []) if ((to[0] * k.dir[0] + to[1] * k.dir[1] + to[2] * k.dir[2]) / l > Math.cos(k.angle * 0.95)) on = k.frozen ? "hard" : "water";
  return on;
}
