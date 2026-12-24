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

/** The burning lump on the climb: its size, and how far ahead and how long it stays near. 0.8 s of water put it out. */
export const EMBER = 2;
export const EMBER_AHEAD = 9;
export const EMBER_STAY = 6;

// ---- water
export const TANK_TIME = 4;
export const REFILL_TIME = 3;
/** Who holds the button on an empty tank also gets water again, only slower: it fills to HELD_FULL, and then sprays. */
export const REFILL_HELD = 7;
export const HELD_FULL = 0.4;
/** The pump needs this long after letting go. Quick taps never fill the tank. */
export const REFILL_WAIT = 0.35;
export const SPRAY_PER_SIZE = 0.8;
export const REACH = 6; // distance along the ground from the rocket to the landing point
export const PULL_ALONG = 3.4; // how far the pull corrects the distance
export const PULL_SIDE = 1.1; // and the direction, in radians: the water finds the nearest fire
export const LOOK_R = 12; // while nobody steers, the nose turns to a fire this near
export const LOOK_SIDE = 4; // to all sides
/** Who holds the water and steers nowhere glides to a fire this far away, when it is in the picture: this many radians beside the middle. */
export const SEE_R = 20;
export const SEE_SIDE = 0.8;
/** Water that touches any part of the flame works this well. The root gives 1. */
export const ANY_PART = 0.65;
/** A fire that got water does not grow or move again for this long. */
export const CALM_AFTER = 6;

// ---- fire
export const FIRE_MAX = 5;
export const GROUP_MOST = 2; // the flames of a group stay small
export const LEAP_AT = 0.5; // of the size at the start
export const LEAP_SIGN = 2.8; // it draws breath
export const LEAP_WET = 0.75; // water works this well meanwhile. Who stays on it puts it out before it leaps
export const LEAP_TIME = 1.3;
export const LEAP_HIGH = 3.4;
export const KNOT = 1.4, KNOT_MOST = 2; // the flame that a fire on a ribbon leaves at a bow
export const WETS = 1.3; // metres: water this near to a ribbon makes it wet
/** A washing line smokes this long before the fire jumps along it: the first one of each fire, and the ones after it. */
export const LINE_FIRST = 7, LINE_SIGN = 5;
export const LINE_JUMP = 1.1;
export const LINE_WETS = 1.7; // metres: water this near to a smoking line stops it
export const CHIMNEY = 0.4; // a chimney is made for fire: the house under it burns this much slower
export const SPARK = 1;
export const RELIGHT = 0.6; // size of a flame that a neighbour lit again
export const GIVE_UP = 0.35; // a fire this small goes out: so one full tank is enough for the biggest one
export const rootRadius = (size: number) => 0.7 + 0.16 * size;
/** Closer than this, the flames touch the rocket. */
export const burnRadius = (size: number) => 1.3 + 0.14 * size;
export const HEAT_TIME = 20;
/** So long before the end the screens warn. */
export const TOO_HOT = 15;
/** A fire that goes out cools the planet: this much of the heat stays. */
export const HEAT_KEPT = 0.35;
/** After a loss the outside fires start at this share of their size. */
export const AGAIN_SMALLER = 0.85;
/** When nothing burns outside and the player still looks for the way in, sprinkles lead there after this time. */
export const TRAIL_AFTER = 3;
export const HOUSE_RISK = 4.6; // a fire this near to a house scorches it
export const HOUSE_TIME = 18; // at size 3. A bigger fire is faster, a small one slower: the first house of the pink planet falls after about 20 s
export const BLOW_R = 4.6; // a hidden fire blows a ring of flame this far
export const BLOW_EVERY = 5;
export const BLOW_SIGN = 1.9;
/** At half size the hidden fire takes one deep breath and throws two small flames. This much water in it (seconds) makes it cough: then they are tiny. */
export const COUGH = 1;
export const SPLIT = 1.5, SPLIT_COUGH = 0.7; // their size
export const SPLIT_AWAY = 3.6;

// ---- rocket
export const SAFE_TIME = 1.5;
export const PICK_R = 2.2;
/** With full slots a found thing floats beside the rocket for a while. Who stays this near for this long swaps it in. */
export const HOLD_R = 2.4;
export const HOLD_TIME = 0.6;
export const BESIDE = 2.6;
export const SHOTS = 3;
export const SHOT_GAP = 0.45;
export const SHOT_SPEED: Record<Exclude<Tool, "water" | "fire">, number> = { wheel: 24, star: 42, ornament: 22, land: 16 };

// ---- presents
/** The party begins when nobody has found, given or tapped anything for this long. */
export const PRESENT_TIME = 60;
/** Who carries a present and does not steer for this long is flown to the next child. */
export const CARRY_AFTER = 1.2;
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
  /** The planet gets hot this much slower. */
  heatSlow: number;
};

/** How forgiving a place is. The first planets give more of everything. */
export type Gentle = { hearts?: number; tank?: number; sign?: number; open?: number; heat?: number; /** The two flames that the hidden fire throws never grow, go out at a touch of water, and go out with the big one. */ sparks?: boolean; /** In the cave the nose finds the fire from every place, also from the far wall, and the view never leaves it outside the picture. */ lookBack?: boolean };

export function tune(setup: LevelSetup, gentle: Gentle = {}): Tune {
  const has = (p: string) => setup.powers.includes(p as never);
  const kind = (setup.losses >= 2 ? 1 : 0) + (setup.help < 0 ? 0.6 : setup.help > 0 ? -0.5 : 0);
  return {
    maxHearts: (gentle.hearts ?? HEARTS) + (has("heart") ? 1 : 0),
    tankTime: (gentle.tank ?? TANK_TIME) * (has("tank") ? 1.5 : 1),
    reach: has("reach") ? 1.4 : 1,
    slots: has("slot") ? 3 : 2,
    split: has("split") ? 1.6 : 1,
    pick: PICK_R * (has("magnet") ? 2.4 : 1),
    climbTime: setup.losses > 0 ? CLIMB_TIME_AGAIN : CLIMB_TIME,
    growSlow: 1 + 0.35 * Math.max(0, kind),
    signMore: (gentle.sign ?? 0) + 0.4 * kind,
    openMore: (gentle.open ?? 0) + 1.5 * kind,
    heatSlow: gentle.heat ?? 1,
  };
}
