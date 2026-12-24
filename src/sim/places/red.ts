import { red } from "../../places/red.ts";
import { unicorn } from "../bosses/unicorn.ts";
import { mouth } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 3: time the water. For fires that duck, for a mouth that opens, and for a wave of fire. */
export const redRules: PlaceRules = {
  def: red,
  boss: unicorn,
  needs: "ornament",
  growEvery: 24,
  hiding: mouth,
  gentle: { hearts: 4, tank: 5, sign: 0.7, open: 1, heat: 2, sparks: true, lookBack: true },
  offers: ["split", "tank", "slot", "heart", "reach", "magnet"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 9, x: 0, to: 3.4 }, { at: 2.6, rock: true, x: -3.4 },
    { at: 4.2, put: "ornament", x: 3.4 },
    // The clue: rainbow fire. Water puts it out, and a dark feather turns white where it gets wet.
    { at: 6.6, ember: true, rainbow: true, x: -1.5 }, { at: 5.6, trail: 7, x: 3, to: -1.5 },
    { at: 10.6, rock: true, x: 4.2 }, { at: 11.4, put: "land", x: -3.8 }, { at: 11, trail: 6, x: -1, to: -3.8 },
    // Fork 1: a star between rocks, or a race car.
    { at: 14.6, rock: true, x: 0 }, { at: 16, rock: true, x: 0, z: 1.4 },
    { at: 14.4, trail: 6, x: -3.4, to: -5 }, { at: 16.2, put: "star", x: -4.8 }, { at: 15, put: "racecar", x: 4.6 },
    { at: 19.6, put: "ornament", x: 1.4 }, { at: 20.6, trail: 6, x: 1.5, to: -2 },
    // The clue once more.
    { at: 22.4, ember: true, rainbow: true, x: 2.4 }, { at: 24.8, rock: true, x: -3.6 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 28, rock: true, x: 0.3 }, { at: 29.6, rock: true, x: -0.2, z: -1 },
    { at: 27.8, trail: 8, x: -3, to: -5 }, { at: 30, trail: 6, x: -5, to: -3 },
    { at: 19.4, put: "monster", x: -4.6 }, { at: 20.2, put: "wheel", x: -4.6 }, { at: 30.4, trail: 5, x: 4.4, to: 2.5 },
    { at: 33.2, rock: true, x: 3.2 }, { at: 33.8, put: "land", x: -2 }, { at: 34.6, trail: 8, x: -3, to: 2 },
    { at: 36.6, rock: true, x: -3.4 }, { at: 37, trail: 9, x: 3, to: 0 }, { at: 38.6, rock: true, x: 4.4 },
  ],
  side: 1, moves: [18.6, 15.2, 17],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: 2.6 }, { at: 2.6, put: "ornament", x: 2.6 },
    { at: 4.8, ember: true, rainbow: true, x: -1.2 }, { at: 5.4, trail: 6, x: 2.4, to: -1.5 },
    { at: 9, rock: true, x: 0 }, { at: 10.4, rock: true, x: 0, z: 1.2 },
    { at: 9, put: "racecar", x: -4.4 }, { at: 9.4, put: "land", x: 4.8 }, { at: 11.4, trail: 6, x: 4.8, to: 2.5 },
    { at: 14.6, put: "ornament", x: 1.4 },
    { at: 16.6, rock: true, x: -0.2 }, { at: 18.6, put: "monster", x: -4.6 }, { at: 19.4, put: "star", x: -4.6 },
    { at: 16.4, trail: 8, x: 3, to: 4.6 },
    { at: 20.4, trail: 8, x: 2, to: -2 }, { at: 21.6, rock: true, x: 3 }, { at: 22.4, trail: 9, x: -2, to: 0 }, { at: 24.4, rock: true, x: -3.8 },
  ],
};
