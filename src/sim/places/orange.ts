import { orange } from "../../places/orange.ts";
import { teeth } from "../bosses/teeth.ts";
import type { PlaceRules } from "../places.ts";
import { windows } from "../search.ts";

/** Planet 5: wait for the right moment. */
export const orangeRules: PlaceRules = {
  def: orange,
  boss: teeth,
  needs: "land",
  growEvery: 24,
  hiding: windows,
  gentle: { hearts: 5, tank: 5, sign: 0.5, open: 1.1, heat: 2, sparks: true, lookBack: true },
  offers: ["heart", "slot", "reach", "tank", "magnet", "split"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 9, x: 0, to: -3.2 }, { at: 2.2, put: "apple", x: 3.6 }, { at: 2.9, rock: true, x: 4.8 },
    { at: 4.2, put: "land", x: -3.2 }, { at: 5, put: "landbite", x: 4.4 },
    { at: 5.6, trail: 7, x: -3, to: 0 },
    // The clue: a piece of land jams a hungry shell.
    { at: 6.4, snap: true, x: 3.4 },
    { at: 12.4, put: "wheel", x: -3.8 }, { at: 11.8, trail: 6, x: -0.5, to: -3.8 }, { at: 13, put: "apple", x: 5 },
    // Fork 1: a star between rocks, or a race car.
    { at: 14.6, rock: true, x: 0 }, { at: 16, rock: true, x: 0, z: 1.4 },
    { at: 14.4, trail: 6, x: -3.4, to: -5 }, { at: 16.2, put: "star", x: -4.8 }, { at: 15, put: "racecar", x: 4.6 },
    { at: 19.6, trail: 7, x: 2, to: 0 }, { at: 21.4, put: "land", x: 0 }, { at: 23, put: "landbite", x: 4.6 }, { at: 24.8, rock: true, x: -3.6 }, { at: 25.4, put: "ornament", x: 3.4 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 28, rock: true, x: 0.3 }, { at: 29.6, rock: true, x: -0.2, z: -1 },
    { at: 27.8, trail: 8, x: -3, to: -5 }, { at: 30, trail: 6, x: -5, to: -3 }, { at: 29, put: "apple", x: -5.6 },
    { at: 22.2, put: "monster", x: -4.6 }, { at: 23, put: "wheel", x: -4.6 }, { at: 30.4, trail: 5, x: 4.4, to: 2.5 },
    { at: 33.2, rock: true, x: 3.2 }, { at: 33.8, put: "land", x: -2 }, { at: 34.6, trail: 8, x: -3, to: 2 },
    { at: 36.6, rock: true, x: -3.4 }, { at: 37, trail: 9, x: 3, to: 0 }, { at: 38.6, rock: true, x: 4.4 },
  ],
  side: 1, moves: [17.4, 19.2],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: 2.6 }, { at: 2.6, put: "land", x: 2.6 },
    { at: 4.4, trail: 6, x: 2.4, to: 0 }, { at: 4.6, snap: true, x: 3.4 },
    { at: 10, rock: true, x: 0 }, { at: 11.2, rock: true, x: 0, z: 1.2 },
    { at: 10, put: "racecar", x: -4.4 }, { at: 10.4, put: "star", x: 4.8 }, { at: 11.9, trail: 6, x: 4.8, to: 2.5 },
    { at: 14.6, put: "land", x: 1.4 }, { at: 15.4, put: "apple", x: -5 },
    { at: 16.6, rock: true, x: -0.2 }, { at: 17.4, put: "monster", x: -4.6 }, { at: 18.2, put: "wheel", x: -4.6 },
    { at: 16.4, trail: 8, x: 3, to: 4.6 },
    { at: 20.4, trail: 8, x: 2, to: -2 }, { at: 21.6, rock: true, x: 3 }, { at: 22.4, trail: 9, x: -2, to: 0 }, { at: 24.4, rock: true, x: -3.8 },
  ],
};
