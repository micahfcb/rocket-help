import { farm } from "../../places/farm.ts";
import { pot } from "../bosses/pot.ts";
import { greenhouse } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 9: guess where the fire comes out, and be there first. */
export const farmRules: PlaceRules = {
  def: farm,
  boss: pot,
  needs: "wheel",
  growEvery: 24,
  hiding: greenhouse,
  gentle: { hearts: 5, tank: 5, sign: 0.4, open: 0.3, heat: 2.6, sparks: true, lookBack: true },
  offers: ["reach", "tank", "split", "slot", "heart", "magnet"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 1, trail: 8, x: 0, to: -2.8 }, { at: 2.4, put: "wheel", x: -3 }, { at: 2.9, rock: true, x: 4.8 },
    // The clue: the carrot that wiggles pops out.
    { at: 5, sprouts: true, x: 1, brings: "star" },
    { at: 11.4, trail: 6, x: 3, to: 0 }, { at: 12.6, put: "wheel", x: -3 }, { at: 12.8, rock: true, x: 4.4 },
    // Fork 1: a glass ball between rocks, or a race car.
    { at: 15.4, rock: true, x: 0 }, { at: 16.8, rock: true, x: 0, z: 1.4 },
    { at: 15.2, trail: 6, x: -3.4, to: -5 }, { at: 17, put: "ornament", x: -4.8 }, { at: 15.8, put: "racecar", x: 4.6 },
    { at: 20.4, sprouts: true, x: -1, brings: "land" },
    { at: 26.4, trail: 5, x: -2.8, to: 0 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a wheel waits at another height on each planet.
    { at: 28.4, rock: true, x: 0.3 }, { at: 30, rock: true, x: -0.2, z: -1 },
    { at: 28.2, trail: 8, x: -3, to: -5 }, { at: 30.4, trail: 5, x: -5, to: -3 }, { at: 28.6, put: "monster", x: 4.6 }, { at: 29.4, put: "land", x: 4.6 },
    { at: 32, sprouts: true, x: 0, brings: "star" }, { at: 33.4, rock: true, x: -5.8 },
    { at: 38, trail: 8, x: 2.4, to: 0 },
  ],
  side: 1, moves: [20.6, 21.6],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 6, x: 0, to: 2.4 }, { at: 2.6, put: "wheel", x: 2.4 },
    { at: 4, sprouts: true, x: -1, brings: "land" },
    { at: 10.4, rock: true, x: 0 }, { at: 11.6, rock: true, x: 0, z: 1.2 },
    { at: 10.4, put: "racecar", x: 4.4 }, { at: 10.8, put: "wheel", x: -4.8 }, { at: 12.3, trail: 6, x: -4.8, to: -2.5 },
    { at: 14.4, sprouts: true, x: 1, brings: "star" },
    { at: 20.6, put: "monster", x: -4.6 }, { at: 21.4, put: "ornament", x: -4.6 }, { at: 20.4, rock: true, x: 0 },
    { at: 21.8, trail: 8, x: 2.4, to: -1 }, { at: 23.6, trail: 6, x: -1, to: 0 },
  ],
};
