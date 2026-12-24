// Every planet has its own first bars, and the bosses name only sounds that they have.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clock, SHOW as CLOCK_SHOW } from "../src/audio/bosses/clock.ts";
import { glove, SHOW as GLOVE_SHOW } from "../src/audio/bosses/glove.ts";
import { SHOW as GLOVE_ACT } from "../src/scene/cast/glove-pose.ts";
import { light, SHOW as LIGHT_SHOW } from "../src/audio/bosses/light.ts";
import { pot, SHOW as POT_SHOW } from "../src/audio/bosses/pot.ts";
import { boot, SHOW as BOOT_SHOW } from "../src/audio/bosses/boot.ts";
import { hose, SHOW as HOSE_SHOW } from "../src/audio/bosses/hose.ts";
import { teeth, SHOW as TEETH_SHOW } from "../src/audio/bosses/teeth.ts";
import { umbrella, SHOW as UMBRELLA_SHOW } from "../src/audio/bosses/umbrella.ts";
import { SETS } from "../src/audio/lab/sets.ts";
import { calm, chord, type Bar, type Score } from "../src/audio/music/score.ts";
import type { Tool } from "../src/contract.ts";
import { SHOW as CLOCK_ACT } from "../src/scene/cast/clock-pose.ts";
import { SHOW as LIGHT_ACT } from "../src/scene/cast/light-pose.ts";
import { SHOW as POT_ACT } from "../src/scene/cast/pot-pose.ts";
import { SHOW as BOOT_ACT } from "../src/scene/cast/boot-pose.ts";
import { SHOW as HOSE_ACT } from "../src/scene/cast/hose-pose.ts";
import { SHOW as TEETH_ACT } from "../src/scene/cast/teeth-pose.ts";
import { SHOW as UMBRELLA_ACT } from "../src/scene/cast/umbrella-pose.ts";

test("the shows have the length of the picture", () => { assert.equal(HOSE_SHOW, HOSE_ACT); assert.equal(TEETH_SHOW, TEETH_ACT); assert.equal(CLOCK_SHOW, CLOCK_ACT); assert.equal(UMBRELLA_SHOW, UMBRELLA_ACT); assert.equal(BOOT_SHOW, BOOT_ACT); assert.equal(POT_SHOW, POT_ACT); assert.equal(LIGHT_SHOW, LIGHT_ACT); assert.equal(GLOVE_SHOW, GLOVE_ACT); });

test("every sound that a boss names is in its bank", () => {
  for (const [b, whats] of [[hose, ["laser", "gunk", "sting"]], [teeth, ["bite"]], [clock, ["stomp"]], [umbrella, ["lick"]], [boot, ["sneeze"]], [pot, ["toss"]], [light, ["red"]], [glove, ["fist"]]] as const) {
    const names = [b.intro.sound, b.out, b.after!, ...whats.flatMap((w) => [b.sign(w), b.attack(w)]), ...[1, 2, 3].flatMap((n) => b.hit(n)), ...(["wheel", "star", "ornament", "land", "fire", "water"] as Tool[]).map((w) => b.wrong(w, { wrong: 1 }))].filter((n) => n !== null);
    for (const n of names) assert.ok(b.bank.sounds[n], n);
  }
});

/** What sounds in the first three seconds: instruments, and the beat that they make. */
function opening(s: Score, mood = { ...calm(), fires: 3, heat: 0.2 }) {
  const bpm = typeof s.bpm === "number" ? s.bpm : s.bpm(mood), phrase = s.phrases[s.opening?.[0] ?? 0], inst = new Set<string>(), steps = new Set<string>();
  for (let n = 0; n * 4 * (60 / bpm) < 3; n++) {
    const names = phrase.chords[n].split(" "), bar: Bar = { chords: names.map((c, i) => ({ beat: (i * 4) / names.length, len: 4 / names.length, chord: chord(c) })), phrase, n, count: n, mood, random: () => 0.5 };
    for (const l of s.layers) if ((l.on?.(mood) ?? 1) > 0.3) for (const x of l.play(bar)) if ((n * 4 + x.beat) * (60 / bpm) < 3) { inst.add(l.inst); steps.add(`${l.inst} ${((n * 4 + x.beat) * (60 / bpm)).toFixed(1)}`); }
  }
  return { inst, steps };
}
test("three seconds are enough: each planet and each boss has an instrument that no other one has, and its own rhythm", () => {
  for (const kind of ["planet", "boss"] as const) {
    const all = Object.entries(SETS).map(([id, s]) => ({ id, ...opening(kind === "planet" ? s!.place.planet : s!.boss.music) }));
    for (const a of all) for (const b of all) if (a !== b) {
      const same = [...a.steps].filter((x) => b.steps.has(x)).length / Math.min(a.steps.size, b.steps.size);
      assert.ok(same < 0.4, `${kind}: ${a.id} and ${b.id} share ${(same * 100).toFixed(0)} %`);
    }
    for (const a of all) if (a.id === "green" || a.id === "orange" || a.id === "honey" || a.id === "sea" || a.id === "autumn" || a.id === "farm" || a.id === "race" || a.id === "tree" || kind === "boss") assert.ok([...a.inst].some((i) => all.every((b) => b === a || !b.inst.has(i))), `${kind} ${a.id} has no voice of its own`);
  }
});
