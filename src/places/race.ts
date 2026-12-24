import type { PlaceDef } from "../contract.ts";
import { flat } from "../sim/ground.ts";
import { laneDir, metresAt, nearRoad, roadDir } from "../sim/track.ts";
import { at, grove } from "./spots.ts";

const SHAPE = { swing: 30, round: 0.1, turn: -30 };
/** The three lights stand at the tops of the northern bends. */
const LIGHTS = [1, 5, 9].map((n) => metresAt(SHAPE, n / 12));
/** Metres from the middle of the road without plants. */
const CLEAR = 2.8;
/** The looping stands beside the road, and the rocket comes along there. */
const LOOP = 4, RUN_UP = [-10, -8, -6, -4, -2, 0, 2, 4].map((m) => laneDir(SHAPE, LOOP + m));
/** Each car comes to another light first. The first one is slow, and it comes into the first view from the left at once. */
const CARS = [
  { size: 3, speed: 4, from: LIGHTS[0] - 18 },
  { size: 5, speed: 8, from: LIGHTS[1] - 30 },
  { size: 5, speed: 8, from: LIGHTS[2] - 34 },
];

/** Planet 10. A race track in the desert at noon: a road in three big bends, a looping, flags, pit garages, and three traffic lights. */
export const race: PlaceDef = {
  id: "race",
  boss: "light",
  hue: "#e9b04a",
  accent: "#d8432f",
  // Table rocks between the bends, and a soft dune under the garage.
  bumps: [
    { dir: at(60, 40), angle: 0.34, height: 2.4, flat: 0.5 }, { dir: at(180, 38), angle: 0.36, height: 2.6, flat: 0.5 }, { dir: at(-60, 42), angle: 0.32, height: 2.2, flat: 0.5 },
    { dir: at(20, 76), angle: 0.3, height: 1.4 }, { dir: at(118, -46), angle: 0.34, height: 2, flat: 0.4 }, { dir: at(-122, -48), angle: 0.34, height: 2, flat: 0.4 },
  ],
  // A pond with a pump inside each northern bend: the tank fills near every light.
  lakes: [{ dir: at(10, 10), angle: 0.15 }, { dir: at(120, 10), angle: 0.17 }, { dir: at(-120, 10), angle: 0.17 }],
  track: { ...SHAPE, width: 2.6, high: 3.2, lights: LIGHTS, bridge: metresAt(SHAPE, 7 / 12), loop: LOOP },
  // The village looks to the north, to the pond and the first light: there the children stand, and from there the last picture sees it.
  houses: [
    { dir: at(-28, -31), turn: 2.35, skin: 0 }, { dir: at(17, -39), turn: -2.75, skin: 1 }, { dir: at(-26, -42), turn: 2.65, skin: 0 }, { dir: at(30, -40), turn: -2.55, skin: 0 }, { dir: at(2, -52), turn: 3.1, skin: 1 },
    { dir: at(104, -8), turn: -0.5, skin: 1 }, { dir: at(-136, -8), turn: 0.4, skin: 0 }, { dir: at(158, 16), turn: 0.2, skin: 1 },
  ],
  kids: [
    { dir: at(8, -31) }, { dir: at(2, -35) }, { dir: at(-8, -38) }, { dir: at(-10, -16) }, { dir: at(20, -28) },
    { dir: at(-24, -26) }, { dir: at(-6, -14) }, { dir: at(10, -8) }, { dir: at(134, -4) }, { dir: at(-104, -6) },
  ],
  // Cactus and stacks of tyres. The road, the lights and the first view stay free.
  trees: [
    ...grove(-40, 26, 7, 4, 1.1), ...grove(28, 46, 6, 4, 1.1), ...grove(-46, -12, 6, 3, 1), ...grove(40, -40, 7, 4, 1.1), ...grove(-48, -44, 7, 4, 1.1),
    ...grove(0, 52, 9, 4, 1.2), ...grove(84, 30, 7, 4, 1.15), ...grove(92, -30, 7, 4, 1.1), ...grove(150, 30, 7, 4, 1.15), ...grove(150, -20, 7, 4, 1.1),
    ...grove(-88, 28, 7, 4, 1.15), ...grove(-94, -30, 7, 4, 1.1), ...grove(-150, 30, 7, 4, 1.15), ...grove(-152, -20, 7, 4, 1.1), ...grove(180, 0, 7, 4, 1.15), ...grove(60, 6, 7, 4, 1.1), ...grove(-60, 4, 7, 4, 1.1),
  ].filter((t) => nearRoad(SHAPE, t.dir).d > CLEAR && RUN_UP.every((d) => flat(d, t.dir) > CLEAR)),
  fires: CARS.map(({ size, speed, from }) => ({ dir: roadDir(SHAPE, from), size, way: { kind: "drive", from, speed } })),
  // The gate of the great pit garage looks to the road.
  opening: { dir: at(45, 16), kind: "pit", high: 1.4 },
  // There is no inside: the last fire is on the tanker.
  inside: { length: 24, caveR: 10, fires: [{ pos: [0, -3.9, -36], size: 5 }], pools: [] },
  arrive: { dir: at(4, -22), heading: at(-18, 50) },
  party: { dir: at(0, -30), heading: at(0, 50) },
};
