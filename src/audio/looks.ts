import type { Look } from "../contract.ts";
import type { Player } from "./music/player.ts";
import type { Voices } from "./voices.ts";

/**
 * A look is put on: half a second, bright. Water looks begin with a wet drop, trails with air, and then each one has its own little figure.
 * They are made of sounds that are there already, because the memory for red and green is full.
 */
type Part = [name: string, at: number, gain: number, rate?: number];
const glugs = (...list: [number, number][]): Part[] => list.map(([at, rate]) => ["glug", at, 1.1, rate]);
const wet: Part[] = [["drip", 0, 1.8, 1.1]], air: Part[] = [["whoosh", 0, 1.3, 1.9]];
const STYLE: Record<Look, { parts: Part[]; inst: "bell" | "mallet" | "pluck" | "sprinkle"; steps: number[]; gap: number; /** Makes all six equally loud. */ gain: number }> = {
  rainbow: { parts: wet, inst: "bell", steps: [0, 1, 2, 3, 4, 5, 7], gap: 0.055, gain: 0.84 }, // all colors, one after the other
  gold: { parts: [...wet, ["sleigh", 0.08, 1.2, 1.1]], inst: "bell", steps: [7, 9, 7, 9, 11], gap: 0.075, gain: 0.97 }, // it glitters
  candy: { parts: [...wet, ...glugs([0.1, 1], [0.24, 1.25])], inst: "mallet", steps: [0, 4, 2, 5, 4, 7], gap: 0.08, gain: 0.71 }, // round and round
  stars: { parts: air, inst: "bell", steps: [0, 4, 7, 11], gap: 0.1, gain: 1.2 }, // big steps, far up
  bubbles: { parts: [...air, ...glugs([0.06, 1], [0.17, 1.3], [0.27, 1.6], [0.36, 2])], inst: "pluck", steps: [2, 4, 7], gap: 0.13, gain: 0.83 },
  sprinkles: { parts: air, inst: "sprinkle", steps: [4, 7, 5, 9, 7, 11, 9], gap: 0.06, gain: 0.92 },
};
export const isLook = (x: string): x is Look => x in STYLE;

export function putOn(look: Look, v: Voices, player: Player) {
  const { parts, inst, steps, gap, gain: all } = STYLE[look];
  for (const [name, at, gain, rate = 1] of parts) v.play(name, { group: "screen", at: v.now + at, gain: gain * all, rate });
  for (const [i, n] of steps.entries()) {
    const note = player.step(n) + (inst === "bell" || inst === "sprinkle" ? 12 : 0);
    const name = inst === "bell" ? (note > 82 ? "bell.86" : "bell.74") : inst === "mallet" ? "mallet.72" : inst === "pluck" ? "pluck.70" : "sprinkle";
    v.play(name, { group: "screen", note, at: v.now + 0.05 + i * gap, gain: all * (inst === "sprinkle" ? 1.6 : 1) * (0.9 + 0.05 * i) });
  }
}
