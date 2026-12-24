/**
 * Who plays. Numbers describe a person, never a rule of the game.
 * The beginner and the sloppy finger were made slower after a real small child had played: the first ones were too good.
 */
export type Skill = {
  /** Seconds until it reacts to something new. */
  late: number;
  /** Aim error: radians, and metres x 2.5. */
  wrong: number;
  /** Finger speed, screen heights per second. */
  hand: number;
  /** Share of the signs that it answers with a dodge. */
  dodge: number;
  /** Keeps holding water this long after the tank is empty. */
  stubborn: number;
  /** Useless weapon shots per second in a boss fight, and the share of openings in which it shoots at all. */
  waste: number;
  uses: number;
  /** How far around the globe it notices smoke, in radians. */
  sees: number;
  /** Pauses to look around, as a share of the time. */
  dreams: number;
  /** Uses the ideas of the game: houses first, lakes, water for the monster, the clue, luring, short ways. */
  plans: boolean;
  /** Knows by itself that the horns must meet a rock. Others see it only after the first times. */
  lures: number;
  /** How fast it learns that: this much more of the signs after each sign. 0.12 when it is not given. */
  learns?: number;
  /** Only taps things and lets go. */
  taps?: boolean;
  /** Seconds between two things that its one finger does: a tap, or a new press on a button. And a fire that has moved is something new for it. */
  every?: number;
  /** Red planet: lets go of the water while the animal breathes out, and sprays when the flames duck. */
  waits?: boolean;
  /** Autumn planet: it reads the wind and sprays the one pile in danger, sprays all piles of a fire, or cares only for fires. Without it: it reads the wind when it notices it. */
  wind?: "reads" | "all" | "never";
  /** Vegetable planet: it races to the carrot that wiggles, or it chases the hump with water. Without it: as it notices it. */
  guess?: "races" | "chases";
};
export const SKILLS = {
  beginner: { late: 1, wrong: 0.3, hand: 1.2, dodge: 0.4, stubborn: 1.4, waste: 0.35, uses: 0.5, sees: 1.1, dreams: 0.28, plans: false, lures: 0.1, learns: 0.05 },
  // One finger, aims beside things, lets go often: a small child with a mouse.
  sloppy: { late: 1, wrong: 0.35, hand: 1, dodge: 0.35, stubborn: 1.6, waste: 0.3, uses: 0.5, sees: 1.1, dreams: 0.3, plans: false, lures: 0.1, learns: 0.05, taps: true },
  // Slower still: it looks for more than a second, does one thing at a time, never steers, and flies only by tapping.
  slow: { late: 1.2, wrong: 0.35, hand: 1, dodge: 0.35, stubborn: 1.6, waste: 0.3, uses: 0.5, sees: 1.1, dreams: 0.3, plans: false, lures: 0.1, learns: 0.05, taps: true, every: 1.6 },
  weak: { late: 0.65, wrong: 0.24, hand: 1.5, dodge: 0.6, stubborn: 1, waste: 0.25, uses: 0.7, sees: 1.2, dreams: 0.14, plans: false, lures: 0.35, learns: 0.08 },
  average: { late: 0.45, wrong: 0.15, hand: 2, dodge: 0.8, stubborn: 0.6, waste: 0.1, uses: 0.85, sees: 1.4, dreams: 0.07, plans: false, lures: 0.6 },
  strong: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.95, stubborn: 0.3, waste: 0, uses: 0.95, sees: 1.6, dreams: 0, plans: false, lures: 0.9 },
  shooter: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.9, stubborn: 0.6, waste: 0.5, uses: 0.9, sees: 1.6, dreams: 0, plans: false, lures: 0 },
  planner: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.95, stubborn: 0.1, waste: 0, uses: 0.98, sees: 2, dreams: 0, plans: true, lures: 1 },
} satisfies Record<string, Skill>;
/** The same beginner, and the same strong player, who have understood one thing: spray when the flames duck. Only for the red planet. */
export const WAITER: Skill = { ...SKILLS.beginner, waits: true }, STRONG_WAITER: Skill = { ...SKILLS.strong, waits: true };
/** Autumn planet: the same people, and each one always does the same about the piles. */
export const WINDY = Object.fromEntries((["beginner", "average"] as const).flatMap((n) => (["reads", "all", "never"] as const).map((wind) => [`${n} ${wind}`, { ...SKILLS[n], wind }]))) as Record<`${"beginner" | "average"} ${"reads" | "all" | "never"}`, Skill>;
/** Vegetable planet: the same people, who always race, or always only hold the water. */
export const DIGGY = Object.fromEntries((["beginner", "average"] as const).flatMap((n) => (["races", "chases"] as const).map((guess) => [`${n} ${guess}`, { ...SKILLS[n], guess }]))) as Record<`${"beginner" | "average"} ${"races" | "chases"}`, Skill>;
export type Skilled = keyof typeof SKILLS;
