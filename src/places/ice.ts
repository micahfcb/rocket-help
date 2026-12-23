import type { PlaceDef } from "../contract.ts";
import { at, grove } from "./spots.ts";

/** Planet 2. A village at the shore of a wide frozen lake, ridges of broken ice around it. The last fire burns under the lake. */
export const ice: PlaceDef = {
  id: "ice",
  boss: "letters",
  hue: "#8fd3ee",
  accent: "#ff7a2a",
  bumps: [
    // Two ridges of slabs: narrow, high, and in rows. They frame the lake.
    { dir: at(82, 46), angle: 0.26, height: 4.2 }, { dir: at(98, 34), angle: 0.24, height: 5.4 }, { dir: at(112, 20), angle: 0.22, height: 3.6 },
    { dir: at(-74, 50), angle: 0.24, height: 3.8 }, { dir: at(-88, 38), angle: 0.26, height: 5 }, { dir: at(-98, 24), angle: 0.2, height: 3.2 },
    { dir: at(178, 38), angle: 0.3, height: 4.6 }, { dir: at(164, -26), angle: 0.34, height: 3 },
    { dir: at(-60, -34), angle: 0.4, height: 2.2 }, { dir: at(38, -40), angle: 0.36, height: 2.6 },
    { dir: at(2, 14), angle: 0.4, height: 0.4, flat: 0.7 }, // the village terrace
  ],
  lakes: [
    { dir: at(8, 60), angle: 0.62, frozen: true },
    { dir: at(-16, 37), angle: 0.12 }, // the fishing hole: the only open water
  ],
  geysers: [{ dir: at(84, 4) }, { dir: at(-128, 28) }],
  houses: [
    { dir: at(-8, 17), turn: 0.3, skin: 0 }, { dir: at(8, 19), turn: -0.4, skin: 3 },
    { dir: at(24, 15), turn: 1.1, skin: 1 }, { dir: at(-2, 5), turn: 2.8, skin: 2 },
    { dir: at(15, 3), turn: 3.3, skin: 3 }, { dir: at(-118, 4), turn: 0.6, skin: 1 },
  ],
  kids: [
    { dir: at(1, 12) }, { dir: at(5, 11) }, { dir: at(-4, 11) }, { dir: at(16, 10) }, { dir: at(-15, 29) },
    { dir: at(-19, 30) }, { dir: at(38, 30) }, { dir: at(-112, 0) }, { dir: at(140, 8) }, { dir: at(8, -4) },
  ],
  trees: [
    ...grove(-22, 6, 5, 5, 1.2), ...grove(33, 2, 6, 6, 1.25), ...grove(2, -16, 8, 7, 1.3), ...grove(-46, -4, 6, 5, 1.1),
    ...grove(62, 22, 5, 5, 1.2), ...grove(-62, 22, 6, 5, 1.25), ...grove(102, -8, 7, 5, 1.15), ...grove(-104, -14, 7, 6, 1.3),
    ...grove(150, 34, 6, 5, 1.1), ...grove(-168, 6, 8, 6, 1.25), ...grove(124, -34, 8, 6, 1.2), ...grove(-150, -40, 9, 6, 1.1),
    { dir: at(-13, 22), scale: 0.8 }, { dir: at(30, 20), scale: 0.9 }, { dir: at(-124, 10), scale: 0.9 },
  ],
  fires: [
    { dir: at(-37, 13), size: 1.4, way: { kind: "group", count: 3, spread: 2.6, again: 0 } }, // the wood piles, beside the village: sweep them
    { dir: at(54, 16), size: 3, way: { kind: "creep", to: at(35, 15), speed: 0.2 } }, // it creeps to the cabins
    { dir: at(-151, 8), size: 4, way: { kind: "leap", to: at(-131, 6) } }, // on the far side: it leaps to the lonely cabin
  ],
  opening: { dir: at(8, 60), kind: "ice" },
  thin: [at(-28, 62), at(44, 60), at(10, 76), at(12, 44)],
  // A hall of clear ice. The frozen waterfall hangs beside the fire.
  inside: { length: 34, caveR: 14, fires: [{ pos: [-1, -5.5, -49], size: 5 }], pools: [], falls: { pos: [7.5, -5.5, -54] } },
  arrive: { dir: at(-3, -3), heading: at(-3, 87) },
  party: { dir: at(-14, -10), heading: at(-14, 80) }, // beside the village, clear of the children
};
