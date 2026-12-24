import { pink } from "../../places/pink.ts";
import { egg } from "../bosses/egg.ts";
import { cave } from "../hiding.ts";
import type { PlaceRules } from "../places.ts";

/** Planet 1: aim at the root, and lure. */
export const pinkRules: PlaceRules = {
  def: pink,
  boss: egg,
  needs: "wheel",
  growEvery: 25,
  hiding: cave,
  // The first planet is for somebody who has never played.
  gentle: { hearts: 5, tank: 6, sign: 0.7, open: 1.5, heat: 2, sparks: true, lookBack: true },
  offers: ["tank", "reach", "heart", "magnet", "split", "slot"],
  climb: [
    { at: -0.7, trail: 5, x: 0, to: 0 }, // over the launch pad
    { at: 1, trail: 11, x: 0, to: 3.5 }, { at: 2.4, rock: true, x: -3.6 },
    { at: 4.2, put: "wheel", x: 3.5 },
    { at: 5.4, trail: 6, x: 2.5, to: -3 },
    { at: 7.4, rock: true, x: 1.5 },
    { at: 8.4, put: "shell", x: -4.2 }, // eggshell with tyre tracks: the clue
    { at: 9.4, ember: true, x: -2.6 }, // the first fire: water puts it out in a moment
    { at: 9.4, trail: 6, x: -3, to: 1 },
    // Fork 1: ornaments on one side, a race car to follow on the other.
    { at: 12, rock: true, x: 0 }, { at: 13.6, rock: true, x: 0, z: 1.5 },
    { at: 11.8, trail: 5, x: -3.5, to: -5 }, { at: 13.2, put: "ornament", x: -5 }, { at: 14.8, trail: 5, x: -5, to: -3.5 },
    { at: 12.4, put: "racecar", x: 4.5 },
    { at: 18, put: "shell", x: -2.5, skin: 1 },
    { at: 19.4, put: "wheel", x: 2 },
    { at: 20.4, trail: 9, x: 2, to: 3.6 },
    { at: 23.4, rock: true, x: -3.5 }, { at: 23.8, put: "land", x: 3.8 },
    // Fork 2: left or right of the rocks. The sleepy monster in front of a ninja star waits at another height on each planet.
    { at: 26.6, rock: true, x: 0.2 }, { at: 28.4, rock: true, x: -0.2, z: -1 },
    { at: 26.4, trail: 9, x: -3, to: -5.2 }, { at: 28.8, trail: 6, x: -5.2, to: -3 },
    { at: 21.4, put: "monster", x: -4.6 }, { at: 22.2, put: "star", x: -4.6 }, { at: 29, trail: 5, x: 4.4, to: 2.5 },
    { at: 32.4, rock: true, x: 3.4 }, { at: 33.2, put: "shell", x: 0.5, skin: 2 },
    { at: 34, trail: 8, x: -3.4, to: 2 },
    { at: 36.2, rock: true, x: -2.4 }, { at: 36.6, trail: 9, x: 3, to: -1 }, { at: 38.6, trail: 5, x: -1, to: 0 }, { at: 38.4, rock: true, x: 4.2 },
  ],
  side: 1, moves: [16.2, 19.2, 14.8],
  again: [
    { at: -0.7, trail: 5, x: 0, to: 0 },
    { at: 0.8, trail: 7, x: 0, to: 2.5 },
    { at: 2.6, put: "wheel", x: 2.5 },
    { at: 4.6, rock: true, x: 0.5 },
    { at: 5.8, trail: 6, x: 2.5, to: -2.5 },
    { at: 7.4, put: "shell", x: -4.4 },
    { at: 9, rock: true, x: 0 }, { at: 10.4, rock: true, x: 0, z: 1.2 },
    { at: 9, put: "racecar", x: 4.4 }, { at: 9.4, put: "land", x: -4.8 }, { at: 11.4, trail: 6, x: -4.8, to: -2.5 },
    { at: 14.6, put: "wheel", x: -1.5 },
    { at: 16.6, rock: true, x: 0.2 }, { at: 16.2, put: "monster", x: 4.6 }, { at: 17, put: "star", x: 4.6 },
    { at: 16.4, trail: 8, x: -3, to: -4.6 },
    { at: 20.4, trail: 8, x: -2, to: 2 }, { at: 21.6, rock: true, x: -3 }, { at: 22.4, trail: 9, x: 2, to: 0 }, { at: 24.4, rock: true, x: 3.8 },
  ],
};
