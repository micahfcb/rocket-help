import type { Rng, Sig } from "./dsp.ts";

/** How one sound is made at the desk. */
export type Recipe = {
  name: string;
  /** Near-identical versions, so that repeated sounds do not become mush. Default 1. */
  takes?: number;
  /** How loud it plays in the game, before live changes: momentary loudness in LUFS. The file itself is always full. */
  lufs: number;
  /** An endless sound. `make` returns exactly the loop. */
  loop?: boolean;
  /** The MIDI note it sounds at, for sounds that are tuned to the music. */
  note?: number;
  make(r: Rng, take: number): Sig;
};
