import type { PlaceDef } from "../contract.ts";
import { at, grove } from "./spots.ts";

/** Planet 6. Late golden sun through amber. A hill of cells stands behind a village of straw hives, and one of its eight wax lids is hot. */
export const honey: PlaceDef = {
  id: "honey",
  boss: "clock",
  hue: "#e8a02c",
  accent: "#6a4fc4",
  // The hill stands on flat ground: 10 m around it stay calm, and so does the open space before it.
  bumps: [
    { dir: at(84, 28), angle: 0.42, height: 3 }, { dir: at(-88, 24), angle: 0.42, height: 3.2 },
    { dir: at(126, -32), angle: 0.4, height: 2.4 }, { dir: at(-134, -26), angle: 0.42, height: 3 },
    { dir: at(178, 42), angle: 0.4, height: 2.2, flat: 0.3 }, { dir: at(40, -64), angle: 0.32, height: 1.6 },
  ],
  // Drops of dew, 3.8 m wide. Here the tank fills at once.
  lakes: [{ dir: at(-39, -30), angle: 0.12 }, { dir: at(35, -26), angle: 0.12 }, { dir: at(142, -4), angle: 0.12 }, { dir: at(-118, 2), angle: 0.12 }],
  honey: [{ dir: at(62, -8), angle: 0.2 }, { dir: at(-68, -14), angle: 0.22 }, { dir: at(-164, 8), angle: 0.17 }],
  houses: [
    { dir: at(-19, -19), turn: 0.7, skin: 1 }, { dir: at(15, -25), turn: -0.6, skin: 0 }, { dir: at(14, -40), turn: -0.5, skin: 2 },
    { dir: at(-14, -39), turn: 0.5, skin: 0 }, { dir: at(-36, -12), turn: 1.2, skin: 1 }, { dir: at(170, 0), turn: 0.4, skin: 2 }, // a lonely one on the far side
  ],
  kids: [
    { dir: at(-9, -25) }, { dir: at(-7, -29) }, { dir: at(6, -24) }, { dir: at(7, -31) }, { dir: at(-21, -27) },
    { dir: at(25, -30) }, { dir: at(-2, -35) }, { dir: at(41, -18) }, { dir: at(164, -6) }, { dir: at(-52, -20) },
  ],
  // Flowers like lamps, in groups.
  trees: [
    { dir: at(-26, -14), scale: 0.85 }, { dir: at(26, -15), scale: 0.8 }, { dir: at(-27, -34), scale: 0.8 }, { dir: at(30, -40), scale: 0.85 },
    ...grove(54, -34, 7, 5, 1.2), ...grove(-60, -40, 7, 5, 1.2), ...grove(64, 14, 6, 5, 1.25), ...grove(-66, 8, 6, 5, 1.25),
    ...grove(0, -62, 8, 6, 1.1), ...grove(104, 4, 7, 5, 1.2), ...grove(-104, -14, 6, 5, 1.3), ...grove(-148, 20, 7, 5, 1.15),
    ...grove(120, 44, 7, 5, 1.2), ...grove(-120, 52, 7, 5, 1.15), ...grove(172, -34, 8, 6, 1.2), ...grove(-94, -46, 7, 5, 1.1),
  ],
  fires: [
    { dir: at(50, 6), size: 5 }, // on the wax beside the honey lake on the right, in the first view: big and calm
    { dir: at(-43, 7), size: 3, way: { kind: "creep", to: at(-41, -6), speed: 0.09 } }, // it creeps to the hive on the left: go there first
    { dir: at(147, 14), size: 1.8, way: { kind: "group", count: 3, spread: 2.3, again: 0 } }, // far side, near the lonely hive
  ],
  // `gate`: from here all eight lids are in the picture.
  opening: { dir: at(0, 26), kind: "lid", gate: at(0, -17) },
  comb: { mid: [0, -0.6, 0], r: 5.46, wall: 6.4, lids: [[-62, 21], [-31, 20], [0, 21], [31, 20], [62, 21], [-42, 49], [0, 50], [42, 49]] },
  inside: { length: 34, caveR: 14, fires: [{ pos: [0, -5.5, -49], size: 5 }], pools: [[7.5, -5.4, -44]], rain: { high: 11, every: 3.4 } },
  arrive: { dir: at(3, -42), heading: at(6, 50) },
  party: { dir: at(0, -32), heading: at(0, 50) },
};
