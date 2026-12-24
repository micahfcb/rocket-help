import type { PlaceDef } from "../contract.ts";
import { at } from "./spots.ts";

/** Planet 5. A small steep city at the blue hour. Fires jump from chimney to chimney over the washing lines, and the last one hides behind one of many lit windows. */
export const orange: PlaceDef = {
  id: "orange",
  boss: "teeth",
  hue: "#f07c3a",
  accent: "#2f6fd0",
  // The town stands on one soft hill. Hollows and hills behind it give the skyline.
  bumps: [
    { dir: at(0, 36), angle: 0.56, height: 4.6, flat: 0.22 }, { dir: at(84, 22), angle: 0.42, height: 2.6 },
    { dir: at(-88, 20), angle: 0.42, height: 3 }, { dir: at(118, -34), angle: 0.4, height: 2.4 }, { dir: at(-128, -30), angle: 0.42, height: 3 },
  ],
  lakes: [
    { dir: at(-1, -26), angle: 0.13 }, // the basin of the fountain on the market
    { dir: at(128, 6), angle: 0.17 }, // the harbour on the far side
  ],
  // Fronts with turn 0 look south, to the arriving rocket. Neighbours on a washing line stand 4.6 to 5.6 m apart.
  houses: [
    { dir: at(-29, 9), turn: 0.15, skin: 0 }, { dir: at(-10, 13), turn: 0.1, skin: 1 }, { dir: at(9, 13), turn: -0.1, skin: 2 }, { dir: at(28, 9), turn: -0.15, skin: 0 },
    { dir: at(-40, -11), turn: 0.25, skin: 2 }, { dir: at(-20, -12), turn: 0.2, skin: 3 }, { dir: at(20, -12), turn: -0.2, skin: 3 }, { dir: at(39, -9), turn: -0.25, skin: 1 },
    { dir: at(156, 4), turn: 0.3, skin: 1 }, { dir: at(173, 6), turn: 0, skin: 0 }, { dir: at(-169, 2), turn: -0.3, skin: 2 },
  ],
  kids: [
    { dir: at(-10, -18) }, { dir: at(-6, -14) }, { dir: at(8, -19) }, { dir: at(11, -22) }, { dir: at(-15, -23) },
    { dir: at(28, -21) }, { dir: at(3, -8) }, { dir: at(-28, -24) }, { dir: at(164, -6) }, { dir: at(-50, -8) },
  ],
  chalk: [{ dir: at(-11, -30), size: 0.95 }, { dir: at(11, -3), size: 0.75 }, { dir: at(170, -8), size: 1 }],
  trees: [], // a city of stone: the rest of its houses stand in src/scene/globe/orange-land.ts
  // Each begins in a chimney and jumps on over the washing lines. The line smokes first.
  fires: [
    { dir: at(9, 13), size: 5, way: { kind: "roofs", houses: [2, 1, 0], wait: 12 } }, // over the middle of the town, in the first view
    { dir: at(39, -9), size: 4, way: { kind: "roofs", houses: [7, 3], wait: 15 } }, // on the right, up the hill
    { dir: at(156, 4), size: 3, way: { kind: "roofs", houses: [8, 9, 10], wait: 12 } }, // the quarter at the harbour
  ],
  homes: { high: 1.6, skins: [
    { chimney: [0.52, 4.26, -0.22], bay: [0.03, 1.22, 0.81] }, { chimney: [-0.52, 3.62, -0.3], bay: [0, 1.06, 0.77] },
    { chimney: [-1.12, 3.42, -0.3], bay: [-0.66, 0.8, 0.66] }, { chimney: [0.86, 4.26, -0.22], bay: [-0.62, 1.42, 0.77] },
  ] },
  // The seed picks one of these houses. The rest of the town on this side is where the player looks first.
  opening: { dir: at(-10, 13), kind: "window", houses: [0, 1, 2, 3, 4, 5, 6, 7] },
  inside: { shaft: 27.5, length: 2, caveR: 13, fires: [{ pos: [0, -5.5, -17], size: 5 }], pools: [[-7, -5.4, -10]] },
  arrive: { dir: at(0, -40), heading: at(0, 50) },
  party: { dir: at(0, -30), heading: at(0, 50) },
};
