import type { PlaceDef } from "../contract.ts";
import { at, grove } from "./spots.ts";

/**
 * Planet 3. A huge animal sleeps curled around the village, and its back is the ridge. It lies on a circle of 50 degrees around at(0, 4).
 * Free ground inside: longitude -28 to 28, latitude -10 to 30. In the south a gap stays open. The head lies there, south-east, and the last fire burns in the belly.
 */
export const red: PlaceDef = {
  id: "red",
  boss: "unicorn",
  hue: "#c4523a",
  accent: "#39c6b8",
  bumps: [
    { dir: at(0, 4), angle: 0.42, height: 0.4, flat: 0.8 }, // the village terrace
    // Steps of sandstone on the far side, and one arch of rock in the south.
    { dir: at(140, 40), angle: 0.3, height: 4.2, flat: 0.5 }, { dir: at(118, 24), angle: 0.24, height: 2.8, flat: 0.5 },
    { dir: at(-142, 34), angle: 0.32, height: 3.6, flat: 0.45 }, { dir: at(-160, -30), angle: 0.34, height: 3, flat: 0.5 },
    { dir: at(120, -36), angle: 0.32, height: 2.6, flat: 0.4 }, { dir: at(-8, -72), angle: 0.26, height: 2.2, flat: 0.5 },
  ],
  lakes: [
    { dir: at(-30, -34), angle: 0.13 }, // the hot spring at the gap
    { dir: at(150, -8), angle: 0.16 }, // the terraces on the far side
  ],
  houses: [
    { dir: at(-10, 13), turn: 0.4, skin: 0 }, { dir: at(9, 15), turn: -0.5, skin: 1 }, { dir: at(19, 3), turn: -1.2, skin: 2 },
    { dir: at(-17, -1), turn: 1.2, skin: 1 }, { dir: at(1, 26), turn: 0.1, skin: 2 }, { dir: at(-176, 4), turn: 0.8, skin: 0 },
  ],
  kids: [
    { dir: at(4, 7) }, { dir: at(-4, 5) }, { dir: at(10, 6) }, { dir: at(-8, 21) }, { dir: at(1, -2) },
    { dir: at(9, -5) }, { dir: at(-20, 9) }, { dir: at(18, 13) }, { dir: at(177, -4) }, { dir: at(-21, -30) },
  ],
  trees: [
    { dir: at(-22, 18), scale: 0.9 }, { dir: at(23, -5), scale: 0.8 }, { dir: at(13, 24), scale: 0.85 }, { dir: at(-3, 14), scale: 0.7 },
    ...grove(6, -50, 6, 4, 1.1), ...grove(-46, -44, 7, 5, 1.2), ...grove(62, -52, 8, 5, 1.2),
    ...grove(98, 0, 7, 5, 1.2), ...grove(-98, 6, 8, 6, 1.25), ...grove(-110, -28, 7, 5, 1.1), ...grove(168, 26, 6, 5, 1.1),
    ...grove(-176, 60, 8, 5, 1), ...grove(-134, 4, 6, 4, 1.15), ...grove(100, 56, 7, 5, 1.1),
  ],
  fires: [
    { dir: at(0, -12), size: 5, way: { kind: "sway", to: at(7, -15) } }, // ahead on arrival. The breath pushes it to and fro: it shows the rule of this planet
    { dir: at(-25, -20), size: 4, way: { kind: "creep", to: at(-17, -11), speed: 0.18 } }, // behind the left shoulder: it creeps to the house
    { dir: at(168, 7), size: 1.8, way: { kind: "group", count: 4, spread: 2.4, again: 0 } }, // on the far side, beside the lonely house
  ],
  // The mouth stands open when the animal breathes in. The numbers are SLEEPER_AT in src/scene/cast/sleeper.ts.
  opening: { dir: at(39, -29), kind: "mouth", high: 2.3, gate: at(28.8, -37.6) },
  sleeper: { middle: [0, 0.07, 0.9975], ring: 0.87, nose: 2.42 },
  // A hull of ribs, lit amber. The fire is a comet that the animal swallowed.
  inside: { length: 32, caveR: 14, fires: [{ pos: [0, -5.5, -47], size: 5 }], pools: [[-7.5, -5.4, -42]] },
  arrive: { dir: at(-6, -27), heading: at(30, -10) }, // it looks at the sleeping head, with the first fire to the left of it,
  party: { dir: at(-12, -13), heading: at(-12, 77) },
};
