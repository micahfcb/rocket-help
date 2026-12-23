/** Every number of the rules that is not a place, a boss, or a shape. Times in seconds, lengths in metres. */
import type { LevelSetup, Tool } from "../contract.ts";
import { HEARTS } from "../contract.ts";

// ---- launch and climb
export const RING_TIME = 2; // from empty to full: "3, 2, 1"
export const RING_BEST = 0.92;
export const LIFT_TIME = 1.3; // from letting go to steering
export const CLIMB_SPEED = 14;
export const CLIMB_TIME = 40;
export const CLIMB_TIME_AGAIN = 25;
export const CLIMB_GAIN = 25; // metres per screen height: one stroke of the thumb crosses the path
export const BOOST = 0.55; // extra speed
export const SPRINKLES_PER_BOOST = 10;

// ---- water
export const TANK_TIME = 4;
export const REFILL_TIME = 3;
/** The pump needs this long after letting go. Quick taps never fill the tank. */
export const REFILL_WAIT = 0.35;
export const SPRAY_PER_SIZE = 0.8;
export const REACH = 6; // distance along the ground from the rocket to the landing point
export const PULL_ALONG = 1.9; // how far the light pull corrects the distance
export const PULL_SIDE = 0.42; // and the direction, in radians
export const LOOK_R = 10; // while water runs and nobody steers, the nose turns to a fire this near
export const LOOK_SIDE = 2.2; // and this far to the side, in radians

// ---- fire
export const FIRE_MAX = 5;
export const GROUP_MOST = 2; // the flames of a group stay small
export const LEAP_AT = 0.5; // of the size at the start
export const LEAP_SIGN = 1.9; // the sound of the breath is this long
export const LEAP_TIME = 0.75;
export const LEAP_HIGH = 3.4;
export const SPARK = 1;
export const RELIGHT = 0.6; // size of a flame that a neighbour lit again
export const GIVE_UP = 0.35; // a fire this small goes out: so one full tank is enough for the biggest one
export const rootRadius = (size: number) => 0.7 + 0.16 * size;
/** Closer than this, the flames touch the rocket. */
export const burnRadius = (size: number) => 1.3 + 0.14 * size;
export const HEAT_TIME = 20;
/** After a loss the outside fires start this much smaller: the way back is short. */
export const AGAIN_SMALLER = 1;
/** When nothing burns outside and the player still looks for the way in, sprinkles lead there after this time. */
export const TRAIL_AFTER = 3;
export const HOUSE_RISK = 4.6; // a fire this near to a house scorches it
export const HOUSE_TIME = 6.2; // at size 3. A bigger fire is faster
export const BLOW_R = 4.6; // a hidden fire blows a ring of flame this far
export const BLOW_EVERY = 5;
export const BLOW_SIGN = 1.9;

// ---- rocket
export const SAFE_TIME = 1.5;
export const PICK_R = 1.7;
export const SHOTS = 3;
export const SHOT_GAP = 0.45;
export const SHOT_SPEED: Record<Exclude<Tool, "water" | "fire">, number> = { wheel: 24, star: 42, ornament: 22, land: 16 };

// ---- presents
export const PRESENT_TIME = 30;
export const GIVE_R = 4.6;
export const PARTY_TIME = 3.5;

/** What the powers and the quiet help change. Help gives time and simpler patterns. It never removes the need to dodge. */
export type Tune = {
  maxHearts: number;
  tankTime: number;
  reach: number;
  slots: number;
  /** The root counts as this much wider. */
  split: number;
  pick: number;
  climbTime: number;
  /** Fires grow this much slower. */
  growSlow: number;
  /** Added to every sign and to every opening of a boss. */
  signMore: number;
  openMore: number;
};

export function tune(setup: LevelSetup): Tune {
  const has = (p: string) => setup.powers.includes(p as never);
  const kind = (setup.losses >= 2 ? 1 : 0) + (setup.help < 0 ? 0.6 : setup.help > 0 ? -0.5 : 0);
  return {
    maxHearts: HEARTS + (has("heart") ? 1 : 0),
    tankTime: TANK_TIME * (has("tank") ? 1.5 : 1),
    reach: has("reach") ? 1.4 : 1,
    slots: has("slot") ? 3 : 2,
    split: has("split") ? 1.6 : 1,
    pick: PICK_R * (has("magnet") ? 2.4 : 1),
    climbTime: setup.losses > 0 ? CLIMB_TIME_AGAIN : CLIMB_TIME,
    growSlow: 1 + 0.35 * Math.max(0, kind),
    signMore: 0.4 * kind,
    openMore: 1.5 * kind,
  };
}
