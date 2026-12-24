import type { PlaceDef } from "../contract.ts";
import { at } from "./spots.ts";

/** Planet 7. A whole ball of soft waves under a pale full moon. A red and cream lighthouse stands in the middle of small islands, and fog lies on the water. */
export const sea: PlaceDef = {
  id: "sea",
  boss: "umbrella",
  hue: "#7cc8f0",
  accent: "#d8402c",
  sea: { light: at(-15, 9), high: 8.35, ferry: { dir: at(19, 4), turn: 2.4 } },
  // The first entry is the bed of the sea: everywhere 1.1 m under the plain, 0.8 m under the water. The others are the islands.
  bumps: [
    { dir: at(0, 0), angle: 60, height: -1.1, flat: 0.9 },
    { dir: at(-15, 9), angle: 0.27, height: 2.2, flat: 0.3 }, // the lighthouse
    { dir: at(-31, -19), angle: 0.33, height: 1.6, flat: 0.62 }, { dir: at(40, -25), angle: 0.27, height: 1.55, flat: 0.5 },
    { dir: at(-68, 6), angle: 0.25, height: 1.6, flat: 0.4 }, { dir: at(78, -14), angle: 0.27, height: 1.6, flat: 0.45 },
    { dir: at(112, 18), angle: 0.27, height: 1.6, flat: 0.45 }, { dir: at(-112, -14), angle: 0.28, height: 1.65, flat: 0.45 },
    { dir: at(172, 10), angle: 0.28, height: 1.6, flat: 0.45 }, { dir: at(-152, 40), angle: 0.22, height: 1.7, flat: 0.4 },
    { dir: at(36, 52), angle: 0.22, height: 1.7, flat: 0.4 }, { dir: at(-58, -56), angle: 0.21, height: 1.6, flat: 0.35 }, { dir: at(140, -50), angle: 0.23, height: 1.6, flat: 0.4 },
  ],
  lakes: [],
  houses: [
    { dir: at(-35, -17), turn: 0.9, skin: 0 }, { dir: at(-29, -26), turn: 0.35, skin: 1 }, { dir: at(43, -23), turn: -0.75, skin: 2 },
    { dir: at(80, -11), turn: -0.9, skin: 0 }, { dir: at(-114, -11), turn: 1.4, skin: 1 }, { dir: at(174, 13), turn: 0.4, skin: 2 },
  ],
  kids: [
    { dir: at(-24, -22) }, { dir: at(-26, -16) }, { dir: at(35, -26) }, { dir: at(38, -21) }, { dir: at(73, -16) },
    { dir: at(-107, -17) }, { dir: at(168, 7) }, { dir: at(-64, 3) }, { dir: at(-12, -24) }, { dir: at(12, -20) }, // the last two float in rubber rings
  ],
  trees: [],
  fires: [
    { dir: at(-22, -13), size: 5 }, // on the beach of the first island, in the first view
    { dir: at(108, 14), size: 5 },
    { dir: at(178, -16), size: 4, way: { kind: "boat", to: at(148, -30), time: 10 } }, // on the boat between two islands
  ],
  opening: { dir: at(19, 4), kind: "ferry" },
  // The deck of the ferry. The middle is [0, -5.5, -46], and the bow lies toward -z. Its chimney is a blowhole, and all fires come out of it.
  inside: {
    length: 34, caveR: 14, fires: [{ pos: [0, -5.5, -50.4], size: 4 }], pools: [],
    deck: {
      half: [4.5, 8.5], hole: [0, -5.5, -50.4],
      waves: [
        [{ pos: [0.4, -5.5, -44], size: 4 }],
        [{ pos: [-2.6, -5.5, -47], size: 3 }, { pos: [2.7, -5.5, -42.5], size: 3 }],
        [{ pos: [2.8, -5.5, -46.5], size: 2.5 }, { pos: [-2.3, -5.5, -42], size: 2.5 }, { pos: [-1.4, -5.5, -47.8], size: 2.5 }],
      ],
    },
  },
  arrive: { dir: at(0, -40), heading: at(0, 50) },
  party: { dir: at(0, -30), heading: at(0, 50) },
};
