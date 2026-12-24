/** Hears what the beds would play, without any sound: names, times, and the level of each loop. */
import assert from "node:assert/strict";
import type { Bank } from "../../src/audio/bank.ts";
import { Beds } from "../../src/audio/beds.ts";
import { game } from "../../src/audio/banks/game.ts";
import { music } from "../../src/audio/banks/music.ts";
import type { BossSound, PlaceSound } from "../../src/audio/kinds.ts";
import type { Player } from "../../src/audio/music/player.ts";
import type { Play, Voices } from "../../src/audio/voices.ts";
import { STEP, type Ev, type LevelState } from "../../src/contract.ts";

export type Hit = Play & { name: string; t: number; stopped?: number };
export function ear(...more: Bank[]) {
  const hits: Hit[] = [], beds: Record<string, number> = {}, quiet: { name: string; t: number }[] = [], pans: Record<string, number> = {}, tunes: { id: string | null; t: number }[] = [], clock = { t: 0 }, known = Object.assign({}, ...[game, music, ...more].map((b) => b.sounds));
  const voices = {
    get now() { return clock.t; },
    play(name: string, p: Play) { assert.ok(known[name], name); const h: Hit = { name, t: clock.t, ...p }; hits.push(h); return h; },
    hush() { for (const k of Object.keys(beds)) beds[k] = 0; }, duck() {}, quiet(name: string) { quiet.push({ name, t: clock.t }); },
    stop(h: Hit | null) { if (h) h.stopped ??= clock.t; },
    bed(name: string, _: string, gain: number, _rate = 1, _cut = 0, key = name, pan = 0) { assert.ok(known[name]?.loop, name); beds[key] = gain; pans[key] = pan; },
  };
  const all = new Beds(voices as unknown as Voices, { tone: () => 72, step: () => 60, key: 0, change: (x: { id: string } | null) => tunes.push({ id: x?.id ?? null, t: clock.t }) } as unknown as Player);
  /** One step of the game, in the order of the director: first the events, then the state. */
  const hear = (s: LevelState, events: Ev[], place: PlaceSound, boss: BossSound | null) => {
    for (const e of events) { if (e.e === "phase") all.enter(); else all.tell(e, s); }
    all.update(s, STEP, place, boss); clock.t += STEP;
  };
  return { hits, beds, pans, quiet, tunes, clock, all, hear, of: (name: string) => hits.filter((h) => h.name === name) };
}
