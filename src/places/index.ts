/** The descriptions of all places that are written. The rules of each one are in src/sim/places.ts. */
import type { PlaceDef, PlaceId } from "../contract.ts";
import { autumn } from "./autumn.ts";
import { farm } from "./farm.ts";
import { green } from "./green.ts";
import { honey } from "./honey.ts";
import { ice } from "./ice.ts";
import { orange } from "./orange.ts";
import { pink } from "./pink.ts";
import { race } from "./race.ts";
import { red } from "./red.ts";
import { sea } from "./sea.ts";
import { tree } from "./tree.ts";

const DEFS: Partial<Record<PlaceId, PlaceDef>> = { pink, ice, red, green, orange, honey, sea, autumn, farm, race, tree };
export function defOf(id: PlaceId): PlaceDef {
  const def = DEFS[id];
  if (!def) throw new Error(`The place "${id}" is not written`);
  return def;
}
