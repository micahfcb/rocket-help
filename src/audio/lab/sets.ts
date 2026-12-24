import type { PlaceId } from "../../contract.ts";
import type { Bank } from "../bank.ts";
import { glove } from "../bosses/glove.ts";
import { light } from "../bosses/light.ts";
import { pot } from "../bosses/pot.ts";
import { boot } from "../bosses/boot.ts";
import { clock } from "../bosses/clock.ts";
import { egg } from "../bosses/egg.ts";
import { hose } from "../bosses/hose.ts";
import { letters } from "../bosses/letters.ts";
import { teeth } from "../bosses/teeth.ts";
import { umbrella } from "../bosses/umbrella.ts";
import { unicorn } from "../bosses/unicorn.ts";
import type { BossSound, PlaceSound } from "../kinds.ts";
import { farm } from "../places/farm.ts";
import { autumn } from "../places/autumn.ts";
import { green } from "../places/green.ts";
import { honey } from "../places/honey.ts";
import { ice } from "../places/ice.ts";
import { orange } from "../places/orange.ts";
import { pink } from "../places/pink.ts";
import { race } from "../places/race.ts";
import { red } from "../places/red.ts";
import { sea } from "../places/sea.ts";
import { tree } from "../places/tree.ts";

/** What the workbench can hear. */
export const SETS: Partial<Record<PlaceId, { place: PlaceSound; boss: BossSound }>> = { pink: { place: pink, boss: egg }, ice: { place: ice, boss: letters }, red: { place: red, boss: unicorn },
  green: { place: green, boss: hose }, orange: { place: orange, boss: teeth }, honey: { place: honey, boss: clock }, sea: { place: sea, boss: umbrella }, autumn: { place: autumn, boss: boot }, farm: { place: farm, boss: pot }, race: { place: race, boss: light }, tree: { place: tree, boss: glove } };
export const setOf = (id: PlaceId) => SETS[id]!;
export const banksOf = (id: PlaceId): Bank[] => [setOf(id).place.bank, setOf(id).boss.bank].filter((b) => b !== undefined);
