import type { Ev, LevelState, PlaceDef, SceneApi, Tool } from "../contract.ts";
import type { Bank } from "./bank.ts";
import type { Player } from "./music/player.ts";
import type { Score } from "./music/score.ts";
import type { Voices } from "./voices.ts";

/** How strong the drawn effects are. Null or missing: there is no picture yet, and the sound reads the state instead. */
export type Levels = ReturnType<NonNullable<SceneApi["levels"]>> | undefined;

/** Air that is always there, so that a place is known without music. */
export type Air = { sound: string; gain: number; rate: number; cut: number };

/** What only this place or this boss does, for example geysers, or a sword that sticks. It begins anew with every phase, and remembers what it needs between two frames. */
export type Live = {
  step(s: LevelState, dt: number, time: number): void;
  /** An event that has no sound of its own yet. True when it is answered. */
  event?(e: Ev, s: LevelState): boolean;
};
export type MakeLive = (voices: Voices, player: Player) => Live;

/** What a new place brings: one file in places/, and one line in index.ts. */
export type PlaceSound = {
  /** The layout, to know where the lakes are. */
  place: PlaceDef;
  /** The outside with its fires, and the hidden place. */
  planet: Score;
  inside: Score;
  /** The party in the clothes of this place. Without it: the one of the first planet. Its id is always "celebration". */
  party?: Score;
  live?: MakeLive;
  air: { planet: Air; inside: Air };
  drips?: number;
  /** Only when the place has sounds of its own. */
  bank?: Bank;
};

/** What a new boss brings: one file in bosses/, its recipes in synth/, and one line in index.ts. */
export type BossSound = {
  bank: Bank;
  music: Score;
  /** Its voice when it appears, after a silence. */
  intro: { sound: string; after: number };
  /** The danger sign. The same sound for the same danger, every time. Null: `live` gives the sign, for example when it counts. */
  sign(what: string): string | null;
  /** Seconds of the recorded signs, 1.9 without it. The game stretches them to the length of the act. */
  signLength?(what: string): number;
  attack(what: string): string;
  /** Seconds of the act for which the attack was recorded. With it, the game stretches the attack to the length of the act. */
  attackLength?: number;
  live?: MakeLive;
  /** It is open now. Without a sound, `live` does it. `again` repeats while it stays open. */
  open: { sound?: string; again?: string; every?: number };
  /** `stage` is 1, 2, 3: how many times it has been beaten now. */
  hit(stage: number): string[];
  /** The wrong tool. Null when the tool's own sound says enough. */
  wrong(tool: Tool, v: Record<string, number>): string | null;
  /** Its walk: one step per `stride` metres. */
  step?: { sound: string; stride: number };
  out: string;
  /** Little sounds of what is left of it. */
  after?: string;
};
