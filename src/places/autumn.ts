import type { Dir, PlaceDef } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { cross, norm, rotate } from "../sim/math.ts";
import { at, grove } from "./spots.ts";

/** Three winds. In the middle of the front and of the back they blow a third of a turn apart, and nowhere near a fire two of them blow the same way. */
const AXES: Dir[] = [[0, 1, 0], [0.866, -0.5, 0], [-0.866, -0.5, 0]];
/** Metres from a fire to its piles of leaves. */
const AWAY = 5.5;
const FIRES: PlaceDef["fires"] = [
  { dir: at(8, -8), size: 5 }, // in the first view, between the windmill and the village
  { dir: at(136, 12), size: 5 },
  { dir: at(-128, -8), size: 5 },
];
/** Where the wind lands what it carries away from a fire: along a great circle, in the direction that it has there. */
const downwind = (from: Dir, axis: Dir): Dir => norm(rotate(from, norm(cross(from, cross(axis, from))), AWAY / GLOBE_R));

/** Planet 8. A wood of tall thin trees in red, copper and gold. Leaves fly in the wind, always, and a large windmill shows where it blows next. */
export const autumn: PlaceDef = {
  id: "autumn",
  boss: "boot",
  hue: "#e0813a",
  accent: "#7c3f9e",
  bumps: [
    { dir: at(-15, 15), angle: 0.4, height: 1.8, flat: 0.35 }, // the hill of the windmill, left of the middle in the first view
    { dir: at(-62, 40), angle: 0.42, height: 2.4 }, { dir: at(72, 34), angle: 0.44, height: 2.8 },
    { dir: at(-92, -34), angle: 0.4, height: 2.2 }, { dir: at(84, -42), angle: 0.4, height: 2.4 }, { dir: at(178, -40), angle: 0.42, height: 2.6 },
  ],
  lakes: [{ dir: at(-29, -28), angle: 0.16 }, { dir: at(76, -8), angle: 0.17 }, { dir: at(178, 14), angle: 0.17 }],
  houses: [
    { dir: at(3, 21), turn: -0.15, skin: 0 }, // beside a pile, at the foot of the hill
    { dir: at(17, -39), turn: -0.4, skin: 1 }, { dir: at(-12, -42), turn: 0.15, skin: 2 }, { dir: at(-38, -8), turn: 0.5, skin: 0 }, { dir: at(2, -50), turn: -0.1, skin: 1 },
    { dir: at(114, -10), turn: -0.6, skin: 2 }, { dir: at(-160, 24), turn: 0.4, skin: 0 }, { dir: at(152, -22), turn: 0.2, skin: 1 },
  ],
  kids: [
    { dir: at(8, -31) }, { dir: at(2, -35) }, { dir: at(-10, -30) }, { dir: at(-13, -24) }, { dir: at(20, -30) },
    { dir: at(-30, -14) }, { dir: at(24, -18) }, { dir: at(-10, -14) }, { dir: at(160, -14) }, { dir: at(44, 4) },
  ],
  // Tall and thin. They stand around the clearings, and leave the view free from the arrival to the mill, and to the first fire with its piles.
  trees: [
    ...grove(36, 10, 6, 4, 1.35), ...grove(-34, 26, 7, 4, 1.35), ...grove(12, 32, 7, 4, 1.4), ...grove(38, -34, 7, 3, 1.25), ...grove(-36, -38, 6, 3, 1.2),
    ...grove(-46, 12, 9, 7, 1.35), ...grove(56, 18, 11, 9, 1.4), ...grove(56, -24, 9, 7, 1.3), ...grove(-58, -24, 10, 8, 1.3),
    ...grove(20, 40, 12, 8, 1.4), ...grove(-30, 42, 11, 7, 1.4), ...grove(96, 26, 11, 8, 1.4), ...grove(-94, 22, 12, 8, 1.4),
    ...grove(100, -28, 8, 5, 1.3), ...grove(-88, -30, 10, 6, 1.35), ...grove(178, 42, 12, 8, 1.4), ...grove(-172, -22, 9, 6, 1.3),
  ],
  fires: FIRES,
  wind: { axes: AXES, first: 24, every: 15, sign: 5, mill: { dir: at(-15, 15), turn: 0.15, high: 9.5 } },
  piles: FIRES.flatMap((f, fire) => AXES.map((axis, way) => ({ dir: downwind(f.dir, axis), fire, way }))),
  opening: { dir: at(-15, 15), kind: "mill" },
  // The round gallery high on the mill. Its middle is [0, -5.5, -47], and the cap stands there with the fire on top.
  inside: { length: 36, caveR: 13, fires: [{ pos: [0, -1.9, -47], size: 4 }], pools: [[-7.4, -5.4, -42.5]], mill: { hub: 2.2, front: 2.6, long: 3.4 } },
  arrive: { dir: at(-9, -41), heading: at(-2, 50) },
  party: { dir: at(0, -30), heading: at(0, 50) },
};
