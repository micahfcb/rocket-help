import type { Dir, PlaceDef } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { add, cross, norm, rotate, scale, tangent } from "../sim/math.ts";
import { at, grove } from "./spots.ts";

/** Metres from a fire to its three giant carrots, and how far the outer two stand to the sides, in degrees. */
const AWAY = 9, FAN = 50;
/** Three fires, and the way on which each has its carrots, in degrees from north to the east. */
const FIRES: { dir: Dir; size: number; times: number; way: number }[] = [
  { dir: at(10, -10), size: 5, times: 1, way: 20 }, // in the first view, and its carrots behind it
  { dir: at(134, 4), size: 5, times: 2, way: 50 },
  { dir: at(-122, -8), size: 5, times: 2, way: -60 },
];
/** The place `metres` from `from`, on the way `degrees` from north to the east. */
const beside = (from: Dir, metres: number, degrees: number): Dir => {
  const north = tangent([0, 1, 0], from), east = cross(north, from), a = (degrees * Math.PI) / 180, way = add(scale(north, Math.cos(a)), east, Math.sin(a));
  return norm(rotate(from, norm(cross(from, way)), metres / GLOBE_R));
};

/** Planet 9. A vegetable garden at noon: tidy beds, black earth, giant carrots, and a greenhouse with a round roof. */
export const farm: PlaceDef = {
  id: "farm",
  boss: "pot",
  hue: "#6fae3d",
  accent: "#ef7a2d",
  bumps: [
    { dir: at(-32, 14), angle: 0.4, height: 1.2, flat: 0.5 }, // the hill of the greenhouse, left in the first view
    { dir: at(-70, 40), angle: 0.42, height: 2 }, { dir: at(80, 36), angle: 0.42, height: 2.2 },
    { dir: at(-84, -40), angle: 0.38, height: 1.8 }, { dir: at(84, -44), angle: 0.38, height: 2 }, { dir: at(178, -44), angle: 0.4, height: 2.2 },
  ],
  lakes: [{ dir: at(-31, -26), angle: 0.16 }, { dir: at(82, -8), angle: 0.17 }, { dir: at(-172, 4), angle: 0.17 }],
  houses: [
    { dir: at(27, -20), turn: -0.5, skin: 0 }, // beside the first fire, on the way to the village
    { dir: at(17, -39), turn: -0.4, skin: 1 }, { dir: at(-12, -42), turn: 0.15, skin: 2 }, { dir: at(-46, -8), turn: 0.6, skin: 0 }, { dir: at(2, -50), turn: -0.1, skin: 1 },
    { dir: at(116, -6), turn: -0.6, skin: 2 }, { dir: at(-138, -24), turn: 0.4, skin: 0 }, { dir: at(152, -26), turn: 0.2, skin: 1 },
  ],
  kids: [
    { dir: at(8, -31) }, { dir: at(2, -35) }, { dir: at(-10, -30) }, { dir: at(-14, -22) }, { dir: at(22, -30) },
    { dir: at(-34, -10) }, { dir: at(-8, -12) }, { dir: at(-16, 2) }, { dir: at(150, -14) }, { dir: at(48, -12) },
  ],
  // Corn and beans on poles. They stand around the beds, and leave the view free to the first fire, its carrots and the greenhouse.
  trees: [
    ...grove(-36, 39, 7, 5, 1.2), ...grove(8, 42, 8, 5, 1.25), ...grove(44, 26, 7, 4, 1.2), ...grove(42, -34, 7, 4, 1.15), ...grove(-38, -44, 7, 4, 1.15),
    ...grove(-58, 14, 9, 6, 1.2), ...grove(66, 14, 8, 6, 1.25), ...grove(62, -26, 9, 6, 1.2), ...grove(-64, -22, 9, 6, 1.2),
    ...grove(-24, 58, 12, 7, 1.3), ...grove(56, 48, 11, 7, 1.3), ...grove(104, 34, 11, 7, 1.3), ...grove(-94, 34, 10, 6, 1.3),
    ...grove(106, -30, 9, 6, 1.2), ...grove(-104, -34, 9, 6, 1.2), ...grove(168, 40, 11, 7, 1.3), ...grove(-176, -24, 8, 5, 1.2),
  ],
  fires: FIRES.map(({ dir, size, times }) => ({ dir, size, way: { kind: "dive", times } })),
  holes: FIRES.flatMap((f, fire) => [-FAN, 0, FAN].map((side) => ({ dir: beside(f.dir, AWAY, f.way + side), fire }))),
  // Its doors look at the gate, toward the village.
  opening: { dir: at(-32, 14), kind: "greenhouse", high: 1.6, gate: at(-19.9, -3.8) },
  // One big bright hall of glass. The heap lies at its far end, and the rocket stays before it.
  inside: { length: 36, caveR: 13, fires: [{ pos: [0, -3.9, -55], size: 5 }], pools: [[-7, -5.5, -48]], heap: { holes: [[-5.2, -4.5, -53.6], [0, -3.9, -55], [5.2, -4.5, -53.6]] } },
  arrive: { dir: at(0, -40), heading: at(0, 50) },
  party: { dir: at(0, -30), heading: at(0, 50) },
};
