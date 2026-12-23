/**
 * The register of finished places. Only what is listed here can be reached: the map, the picture and the tests ask
 * `finished()`. To add a place, write its files and add one line. See README.md.
 */
import type { Found, PlaceDef, PlaceId, Power } from "../contract.ts";
import type { BossRules } from "./bosses/boss.ts";
import type { Beat } from "./phases/climb-plan.ts";
import type { HideRules } from "./hiding.ts";
import { pinkRules } from "./places/pink.ts";

export type PlaceRules = {
  def: PlaceDef;
  boss: BossRules;
  /** The best found answer to the boss. It is on the easy path of every climb, and drifts through the fight. */
  needs: Found;
  /** What floats on the climb, by time. `again` is the short one after a loss. */
  climb: Beat[];
  again: Beat[];
  /** Seconds until a fire grows by one size. */
  growEvery: number;
  hiding: HideRules;
  /** Powers in the order in which this place likes to offer them. The first two that the player does not have. */
  offers: Power[];
};

/** Order on the map. A place that is not finished keeps its stop there, but stays dark. */
export const ORDER: PlaceId[] = ["pink", "ice", "belly", "gift", "houses", "p6", "p7", "p8", "p9", "p10", "p11"];

const PLACES: Partial<Record<PlaceId, PlaceRules>> = {
  pink: pinkRules,
};

export const finished = (): PlaceId[] => ORDER.filter((id) => PLACES[id]);
export const isFinished = (id: PlaceId) => PLACES[id] !== undefined;
export function placeRules(id: PlaceId): PlaceRules {
  const p = PLACES[id];
  if (!p) throw new Error(`The place "${id}" is not finished`);
  return p;
}
