import { ice } from "../../places/ice.ts";
import { letters } from "../bosses/letters.ts";
import { ice as underIce } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 2: one tool opens the way for another. Flame for ice, water for eyes, and then the star. */
export const iceRules: PlaceRules = {
  def: ice,
  boss: letters,
  needs: "star",
  growEvery: 24,
  hiding: underIce,
  // Also for a small child, and a little harder than pink.
  gentle: { hearts: 5, tank: 5, sign: 0.6, open: 1.2, heat: 1.5, sparks: true, lookBack: true },
  offers: ["reach", "heart", "split", "tank", "magnet", "slot"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 10, x: 0, to: -3.5 }, { at: 2.6, put: "icechunk", x: 3.2, stay: true },
    { at: 4.2, put: "star", x: -3.5 },
    // The first clue: a plant with stalks, right after the first star. The star cuts one, and sprinkles fall out.
    { at: 6.6, put: "plant", x: -1.5 }, { at: 5.6, trail: 5, x: -3, to: -4.5 },
    { at: 9, put: "block", x: 4.4 }, { at: 9.4, trail: 7, x: -3.5, to: 2 },
    // Fork 1: a chunk of ice that flame opens, or a race car.
    { at: 12.2, put: "icechunk", x: 0 }, { at: 13.8, rock: true, x: 0, z: 1.4 },
    { at: 12, trail: 6, x: 3.2, to: 5 }, { at: 14, put: "ornament", x: 4.8 },
    { at: 12.6, put: "racecar", x: -4.6 },
    { at: 17.4, put: "block", x: 2.4, skin: 1 }, { at: 18.4, put: "icechunk", x: -3.4 },
    { at: 19.4, trail: 6, x: 3, to: 1.5 }, { at: 20.8, put: "star", x: 1.5 },
    { at: 22.6, put: "plant", x: 2.2 }, { at: 23, trail: 6, x: 0, to: -2.5 },
    { at: 24.8, put: "block", x: -4.6, skin: 2 }, { at: 25.4, put: "land", x: -2 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 27.6, rock: true, x: 0.3 }, { at: 29.2, put: "icechunk", x: -0.3 },
    { at: 27.4, trail: 8, x: -3, to: -5 }, { at: 29.6, trail: 6, x: -5, to: -3 },
    { at: 25.4, put: "monster", x: 4.6 }, { at: 26.2, put: "wheel", x: 4.6 }, { at: 30, trail: 5, x: 4.4, to: 2.5 },
    { at: 33, put: "icechunk", x: 3 }, { at: 33.6, put: "block", x: -1.4, skin: 3 },
    { at: 34.4, trail: 8, x: -3.4, to: 2 },
    { at: 36.4, put: "icechunk", x: -2.8 }, { at: 36.8, trail: 9, x: 3, to: -1 }, { at: 38.6, trail: 5, x: -1, to: 0 }, { at: 38.4, rock: true, x: 4.2 },
  ],
  side: -1, moves: [17.6, 15, 19.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: -2.5 },
    { at: 2.6, put: "star", x: -2.5 },
    { at: 4.8, put: "plant", x: -1 }, { at: 5.6, trail: 6, x: -2.5, to: 2.5 },
    { at: 7.6, put: "block", x: 4.4 },
    { at: 9, put: "icechunk", x: 0 }, { at: 10.4, rock: true, x: 0, z: 1.2 },
    { at: 9, put: "racecar", x: -4.4 }, { at: 9.4, put: "land", x: 4.8 }, { at: 11.4, trail: 6, x: 4.8, to: 2.5 },
    { at: 14.6, put: "star", x: 1.5 },
    { at: 16.6, put: "icechunk", x: -0.2 }, { at: 17.6, put: "monster", x: -4.6 }, { at: 18.4, put: "ornament", x: -4.6 },
    { at: 16.4, trail: 8, x: 3, to: 4.6 },
    { at: 20.4, trail: 8, x: 2, to: -2 }, { at: 21.6, put: "icechunk", x: 3 }, { at: 22.4, trail: 9, x: -2, to: 0 }, { at: 24.4, rock: true, x: -3.8 },
  ],
};
