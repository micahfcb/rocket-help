/**
 * The register of places. `PLACES` holds all that are written: the rules, the balance table and the tests can play them.
 * `OPEN` holds the published ones: only they can be reached on the map. See README.md.
 */
import type { Found, PlaceDef, PlaceId, Power } from "../contract.ts";
import type { BossRules } from "./bosses/boss.ts";
import type { Beat } from "./phases/climb-plan.ts";
import type { HideRules } from "./hiding.ts";
import type { Gentle } from "./tuning.ts";
import { autumnRules } from "./places/autumn.ts";
import { farmRules } from "./places/farm.ts";
import { greenRules } from "./places/green.ts";
import { honeyRules } from "./places/honey.ts";
import { iceRules } from "./places/ice.ts";
import { orangeRules } from "./places/orange.ts";
import { pinkRules } from "./places/pink.ts";
import { raceRules } from "./places/race.ts";
import { redRules } from "./places/red.ts";
import { seaRules } from "./places/sea.ts";
import { treeRules } from "./places/tree.ts";

export type PlaceRules = {
  def: PlaceDef;
  boss: BossRules;
  /** The best found answer to the boss. It is on the easy path of every climb, and drifts through the fight. */
  needs: Found;
  /** What floats on the climb, by time. `again` is the short one after a loss. */
  climb: Beat[];
  again: Beat[];
  /** The side of the sleepy monster on the first try: 1 right, -1 left. It changes from planet to planet and with each try, and the whole climb is mirrored with it. */
  side: 1 | -1;
  /** Where the monster waits on the short climbs after a loss, by time, one after the other. The thing that it guards moves along. */
  moves: number[];
  /** Seconds until a fire grows by one size. */
  growEvery: number;
  hiding: HideRules;
  /** More hearts, water and time than the normal numbers in tuning.ts. */
  gentle?: Gentle;
  /** Powers in the order in which this place likes to offer them. The first two that the player does not have. */
  offers: Power[];
};

/** Order on the map. A place that is not finished keeps its stop there, but stays dark. */
export const ORDER: PlaceId[] = ["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"];

const PLACES: Partial<Record<PlaceId, PlaceRules>> = {
  pink: pinkRules,
  ice: iceRules,
  red: redRules,
  green: greenRules,
  orange: orangeRules,
  honey: honeyRules,
  sea: seaRules,
  autumn: autumnRules,
  farm: farmRules,
  race: raceRules,
  tree: treeRules,
};

/** Published. To publish a place, add it here when its picture and its sound are ready too. */
const OPEN = new Set<PlaceId>(["pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree"]);

export const finished = (): PlaceId[] => ORDER.filter((id) => OPEN.has(id) && PLACES[id]);
/** All places that have rules, also the ones that are not published. */
export const written = (): PlaceId[] => ORDER.filter((id) => PLACES[id]);
/** Opens a written place that is not published. Only the development server calls it (App.tsx, ?place=). */
export function openForTests(id: PlaceId) { if (PLACES[id]) OPEN.add(id); }
export function placeRules(id: PlaceId): PlaceRules {
  const p = PLACES[id];
  if (!p) throw new Error(`The place "${id}" is not finished`);
  return p;
}
