/** Who plays. Numbers describe a person, never a rule of the game. */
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
};
export const SKILLS = {
  beginner: { late: 0.8, wrong: 0.3, hand: 1.3, dodge: 0.5, stubborn: 1.4, waste: 0.35, uses: 0.6, sees: 1.1, dreams: 0.22, plans: false, lures: 0.2 },
  weak: { late: 0.65, wrong: 0.24, hand: 1.5, dodge: 0.6, stubborn: 1, waste: 0.25, uses: 0.7, sees: 1.2, dreams: 0.14, plans: false, lures: 0.35 },
  average: { late: 0.45, wrong: 0.15, hand: 2, dodge: 0.8, stubborn: 0.6, waste: 0.1, uses: 0.85, sees: 1.4, dreams: 0.07, plans: false, lures: 0.6 },
  strong: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.95, stubborn: 0.3, waste: 0, uses: 0.95, sees: 1.6, dreams: 0, plans: false, lures: 0.9 },
  shooter: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.9, stubborn: 0.6, waste: 0.5, uses: 0.9, sees: 1.6, dreams: 0, plans: false, lures: 0 },
  planner: { late: 0.28, wrong: 0.07, hand: 2.6, dodge: 0.95, stubborn: 0.1, waste: 0, uses: 0.98, sees: 2, dreams: 0, plans: true, lures: 1 },
} satisfies Record<string, Skill>;
export type Skilled = keyof typeof SKILLS;
