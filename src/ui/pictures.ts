import type { BossId, Found, PlaceId, Power, RocketId } from "../contract.ts";
import { has, img } from "./img.ts";

export const planet = (id: PlaceId, state: "dark" | "burning" | "saved"): string =>
  img(has(`${id}-${state}`) ? `${id}-${state}` : `${id}-dark`);

export const rocketPicture = (n: RocketId): string => img(has(`rocket${n}`) ? `rocket${n}` : "rocket5");
export const bossPicture = (id: BossId): string => img(`boss-${id}`);
export const hasBoss = (id: BossId): boolean => has(`boss-${id}`);

/** What to try after a loss, in order. An action is a picture of the rocket doing it, made with the game's own scene. */
export type Action = "spray" | "lake" | "bonk" | "throw" | "give";
export type Try = Found | "water" | Action;
export const isAction = (t: Try): t is Action => t === "spray" || t === "lake" || t === "bonk" || t === "throw" || t === "give";
export const TRY: Partial<Record<BossId, Try[]>> & { heat: Try[]; dry: Try[] } = {
  egg: ["bonk", "throw"],
  letters: ["water", "star"],
  unicorn: ["water"],
  ess: ["ornament"],
  teeth: ["land"],
  heat: ["spray"],
  dry: ["lake", "spray"],
};

export const POWER_WORDS: Record<Power, string> = {
  tank: "More water", reach: "Longer spray", heart: "One more heart", slot: "Carry three", split: "Wide spray", magnet: "Pull things in",
};
