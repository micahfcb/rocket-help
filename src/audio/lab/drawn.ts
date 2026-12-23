import type { LevelState } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import type { Levels } from "../kinds.ts";
import { clamp01, far } from "../scale.ts";

const FAST = 26; // metres per second of the water, about

/** Stands in for the picture: the numbers that SceneApi.levels() gives, by the same rules as src/scene/fx, without a screen. */
export class Drawn {
  readonly now: NonNullable<Levels> = { jet: 0, flame: 0, hiss: 0, tips: 0, splash: 0, drips: 0 };
  private time = 0;
  private drip = 0.05;
  private readonly past: number[] = [];

  step(s: LevelState): NonNullable<Levels> {
    const l = this.now, j = s.jet, on = j.on && j.kind === "water", full = on ? j.pressure : 0, t = (this.time += STEP);
    const air = clamp01((0.55 - full) / 0.45), cough = 0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 13.7 + 1);
    l.jet = full < 0.07 ? 0 : Math.min(1, full * (1 - air * 0.75 * (1 - cough)) * (0.97 + 0.03 * Math.sin(t * 40)) + 0.06);
    l.hiss = l.tips = 0;
    for (const f of s.fires) if (f.size > 0) { l.hiss = Math.max(l.hiss, f.wet); l.tips = Math.max(l.tips, f.miss); }
    // Water needs its time in the air, so it lands later than it starts.
    this.past.unshift(l.jet); if (this.past.length > 60) this.past.pop();
    const power = this.past[Math.round(far(j.from, j.to) / FAST / STEP)] ?? 0;
    l.splash = j.hit && power > 0.15 ? power * (1 - 0.6 * l.hiss) : 0;
    l.flame += ((j.on && j.kind === "fire" ? 1 : 0) - l.flame) * (1 - Math.exp(-(j.on ? 14 : 9) * STEP));
    if (on && full < 0.12) { this.drip -= STEP; if (this.drip <= 0) { this.drip = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(t * 91)); l.drips++; } } else this.drip = 0.05;
    return l;
  }
}
