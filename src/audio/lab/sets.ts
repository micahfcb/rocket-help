import type { PlaceId } from "../../contract.ts";
import type { Bank } from "../bank.ts";
import { egg } from "../bosses/egg.ts";
import { hose } from "../bosses/hose.ts";
import { letters } from "../bosses/letters.ts";
import { teeth } from "../bosses/teeth.ts";
import { unicorn } from "../bosses/unicorn.ts";
import type { BossSound, PlaceSound } from "../kinds.ts";
import { green } from "../places/green.ts";
import { ice } from "../places/ice.ts";
import { orange } from "../places/orange.ts";
import { pink } from "../places/pink.ts";
import { red } from "../places/red.ts";

/** What the workbench can hear. Later planets are here before they are in the game: "gift" is the green one and "houses" the orange one. Their layout is not written yet, so they borrow one. */
export const SETS: Partial<Record<PlaceId, { place: PlaceSound; boss: BossSound }>> = { pink: { place: pink, boss: egg }, ice: { place: ice, boss: letters }, red: { place: red, boss: unicorn },
  gift: { place: { ...green, place: pink.place }, boss: hose }, houses: { place: { ...orange, place: pink.place }, boss: teeth } };
export const setOf = (id: PlaceId) => SETS[id]!;
export const banksOf = (id: PlaceId): Bank[] => [setOf(id).place.bank, setOf(id).boss.bank].filter((b) => b !== undefined);
