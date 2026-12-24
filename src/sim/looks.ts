/**
 * The looks that the children give once every power is there: another water, or another trail behind the rocket. They only change the picture, never a rule.
 * Here: which gifts are offered, and what the rocket wears.
 */
import type { Gift, LevelSetup, Look, Power, TrailLook, WaterLook } from "../contract.ts";

export const WATERS: WaterLook[] = ["rainbow", "gold", "candy"];
export const TRAILS: TrailLook[] = ["stars", "bubbles", "sprinkles"];
export const LOOKS: Look[] = [...WATERS, ...TRAILS];
export type Wear = NonNullable<LevelSetup["wear"]>;

export const isLook = (g: unknown): g is Look => LOOKS.includes(g as Look);
const isWater = (l: Look): l is WaterLook => WATERS.includes(l as WaterLook);
export const wears = (wear: Wear, l: Look) => wear.water === l || wear.trail === l;
/** The rocket puts a look on. The other kind stays as it is. */
export const putOn = (wear: Wear, l: Look): Wear => (isWater(l) ? { ...wear, water: l } : { ...wear, trail: l });
/** A tap on the rocket page: on, or off when the rocket wears it. */
export function toggled(wear: Wear, l: Look): Wear {
  if (!wears(wear, l)) return putOn(wear, l);
  const { water, trail } = wear;
  return isWater(l) ? (trail ? { trail } : {}) : (water ? { water } : {});
}

/**
 * Two gifts, and each of them changes something: first the powers that are missing, in the order that the place likes. Then the looks that are missing,
 * then the looks that the rocket owns and does not wear. Of two looks one is a water and one a trail, if that is possible.
 */
export function offerFor(likes: Power[], setup: LevelSetup): [Gift, Gift] {
  const { powers, looks: owns = [], wear = {}, seed } = setup;
  // Another place or another try begins with another look.
  const shift = Math.abs(seed) % WATERS.length, from = <T,>(all: T[]) => all.map((_, i) => all[(i + shift) % all.length]);
  const all = [...from(WATERS), ...from(TRAILS)];
  const missing = all.filter((l) => !owns.includes(l)), rest = all.filter((l) => owns.includes(l) && !wears(wear, l));
  const queue: Gift[] = [...likes.filter((p) => !powers.includes(p)), ...missing, ...rest], first = queue[0], others = queue.slice(1);
  if (!isLook(first) || !isLook(others[0])) return [first, others[0]];
  // The second look comes from the missing ones as long as there are some.
  const next = (missing.length > 1 ? missing : rest).filter((l) => l !== first);
  return [first, next.find((l) => isWater(l) !== isWater(first)) ?? next[0]];
}
