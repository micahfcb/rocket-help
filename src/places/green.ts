import type { PlaceDef } from "../contract.ts";
import { at, grove } from "./spots.ts";

/** Planet 4. A giant's garden after a party. One present, as large as a hill, sits half sunk in the moss, and the village lives before it in teapots and gourds. */
export const green: PlaceDef = {
  id: "green",
  boss: "hose",
  hue: "#5f9e58",
  accent: "#d8342c",
  // The present is made for ground without a bump: 10 m around it stay flat, and so do the lid and the knot behind it.
  bumps: [
    { dir: at(88, 26), angle: 0.42, height: 3.2 }, { dir: at(-92, 22), angle: 0.42, height: 2.8 }, // two soft hills, left and right behind the horizon
    { dir: at(128, -30), angle: 0.4, height: 2.6 }, { dir: at(-138, -28), angle: 0.42, height: 3.4 },
    { dir: at(176, 40), angle: 0.4, height: 2.4, flat: 0.3 }, { dir: at(36, -62), angle: 0.32, height: 1.8 },
  ],
  lakes: [
    { dir: at(-40, -27), angle: 0.14 }, // rain in a saucer, beside the village
    { dir: at(136, 0), angle: 0.17 }, // the pond on the far side
  ],
  houses: [
    { dir: at(-17, -17), turn: 0.7, skin: 1 }, { dir: at(17, -19), turn: -0.6, skin: 0 }, { dir: at(31, -11), turn: -1.1, skin: 2 },
    { dir: at(-31, -9), turn: 1.2, skin: 0 }, { dir: at(-25, -37), turn: 0.6, skin: 1 }, { dir: at(173, 2), turn: 0.4, skin: 2 }, // a lonely one on the far side
  ],
  kids: [
    { dir: at(-9, -21) }, { dir: at(-7, -25) }, { dir: at(8, -23) }, { dir: at(11, -26) }, { dir: at(-22, -23) },
    { dir: at(24, -21) }, { dir: at(-4, -31) }, { dir: at(38, -17) }, { dir: at(168, -5) }, { dir: at(-52, -18) },
  ],
  trees: [
    { dir: at(-24, -12), scale: 0.75 }, { dir: at(24, -13), scale: 0.7 }, { dir: at(-13, -29), scale: 0.8 }, { dir: at(17, -31), scale: 0.85 },
    ...grove(50, -30, 7, 5, 1.2), ...grove(-62, -36, 7, 5, 1.2), ...grove(62, 2, 6, 5, 1.25), ...grove(-66, 4, 6, 5, 1.25),
    ...grove(0, -58, 8, 6, 1.1), ...grove(104, 4, 7, 5, 1.2), ...grove(-112, -6, 8, 6, 1.3), ...grove(-148, 14, 7, 5, 1.15),
    ...grove(120, 44, 7, 5, 1.2), ...grove(-120, 52, 7, 5, 1.15), ...grove(172, -34, 8, 6, 1.2), ...grove(-94, -44, 7, 5, 1.1),
  ],
  // Fire runs along ribbons like along a fuse, and leaves a small flame at every bow. Water anywhere before it stops it there.
  fires: [
    { dir: at(41, 3), size: 5, way: { kind: "fuse", path: [at(41, 3), at(39, -5), at(36, -9)], speed: 0.2 } }, // to the gourd on the right, in the first view
    { dir: at(-48, -2), size: 4, way: { kind: "fuse", path: [at(-48, -2), at(-42, -9), at(-36, -11)], speed: 0.16 } }, // behind the left shoulder, to the teapot
    { dir: at(150, 26), size: 3, way: { kind: "fuse", path: [at(150, 26), at(158, 17), at(166, 13), at(171, 7)], speed: 0.22 } }, // far side: the long one, with two bows
  ],
  // `gate` is where the rocket works on the layers. When the box is open, the way in is the round gate in its middle.
  opening: { dir: at(0, 24), kind: "present", gate: at(0, -12) },
  inside: { length: 36, caveR: 14, fires: [{ pos: [0, -5.5, -51], size: 5 }], pools: [[7.5, -5.4, -46]] },
  arrive: { dir: at(4, -37), heading: at(10, 50) },
  party: { dir: at(0, -34), heading: at(0, 50) },
};
