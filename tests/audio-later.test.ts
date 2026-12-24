// The hose and the teeth before their rules exist: a script plays their acts with the times of the cast. And every planet has its own first bars.
import assert from "node:assert/strict";
import { test } from "node:test";
import { green as greenBank } from "../src/audio/banks/green.ts";
import { hose as hoseBank } from "../src/audio/banks/hose.ts";
import { orange as orangeBank } from "../src/audio/banks/orange.ts";
import { teeth as teethBank } from "../src/audio/banks/teeth.ts";
import { hose, SHOW as HOSE_SHOW } from "../src/audio/bosses/hose.ts";
import { teeth, SHOW as TEETH_SHOW } from "../src/audio/bosses/teeth.ts";
import type { BossSound } from "../src/audio/kinds.ts";
import { SETS } from "../src/audio/lab/sets.ts";
import { acts, HOSE, TEETH, type Act } from "../src/audio/lab/acts.ts";
import { calm, chord, type Bar, type Score } from "../src/audio/music/score.ts";
import type { BossId, Tool } from "../src/contract.ts";
import { STEP } from "../src/contract.ts";
import { SHOW as HOSE_ACT } from "../src/scene/cast/hose-pose.ts";
import { SHOW as TEETH_ACT } from "../src/scene/cast/teeth-pose.ts";
import { ear } from "./help/ear.ts";

function play(id: BossId, boss: BossSound, list: Act[]) {
  const x = ear(greenBank, hoseBank, orangeBank, teethBank), scene = acts(id, list), set = SETS[scene.state.setup.place]!.place, rows: { t: number; act: string; b: number; len: number; phase: string; beds: Record<string, number> }[] = [];
  while (x.clock.t < scene.seconds) {
    const ev = scene.step(x.clock.t), b = scene.state.boss!, t = x.clock.t;
    x.hear(scene.state, ev, set, boss);
    rows.push({ t, act: b.act, b: b.t, len: b.len, phase: scene.state.phase, beds: { ...x.beds } });
  }
  const starts = (act: string) => rows.filter((r, i) => r.act === act && (i === 0 || rows[i - 1].b > r.b || rows[i - 1].act !== act));
  const near = (name: string, t: number, by = STEP * 1.5) => assert.ok(x.of(name).some((h) => Math.abs((h.at ?? h.t) - t) < by), `${name} at ${t.toFixed(2)}, heard at ${x.of(name).map((h) => h.t.toFixed(2))}`);
  return { ...x, rows, starts, near };
}

test("the shows have the length of the picture", () => { assert.equal(HOSE_SHOW, HOSE_ACT); assert.equal(TEETH_SHOW, TEETH_ACT); });

test("hose: 1.2 s of warning before each beam, the opening begins and ends with a sound, four shows", () => {
  const x = play("hose", hose, HOSE), beams = x.starts("laser");
  assert.equal(x.of("hoseLock").length, beams.length);
  for (const b of beams) x.near("hoseLock", b.t - 1.2, 0.04);
  assert.equal(x.of("hoseBack").length, 2);
  for (const d of x.starts("dizzy")) { x.near("hoseDizzy", d.t); x.near("hoseShake", d.t + d.len - 0.7); }
  const from = x.starts("idle")[0].t;
  for (const [i, [at, name]] of ([[0.03, "hoseRoar"], [0.35, "hoseHmpf"], [0.45, "hoseScratch"], [0.8, "hoseHic"]] as const).entries()) x.near(name, from + i * HOSE_SHOW + at);
});
test("teeth: the lock before each bite, happy breath only while it is open, and the stone breaks with a sound", () => {
  const x = play("teeth", teeth, TEETH), bites = x.starts("bite");
  assert.equal(x.of("teethLock").length, bites.length);
  for (const b of bites) x.near("teethLock", b.t - 0.8, 0.04);
  for (const r of x.rows) { assert.equal(r.beds.teethPant > 0, r.act === "gape"); if (r.act !== "sign") assert.ok(!r.beds.teethWind); }
  for (const j of x.starts("jam")) x.near("teethCrack", j.t + j.len - 0.3);
  assert.equal(x.of("teethGargle").length, 1);
  assert.ok(x.of("keyTick").filter((h) => h.t > x.starts("sign")[0].t && h.t < bites[0].t).length > 12, "the key turns faster in the sign");
});
test("every sound that a boss names is in its bank", () => {
  for (const [b, whats] of [[hose, ["laser", "gunk", "sting"]], [teeth, ["bite"]]] as const) {
    const names = [b.intro.sound, b.out, b.after!, ...whats.flatMap((w) => [b.sign(w), b.attack(w)]), ...[1, 2, 3].flatMap((n) => b.hit(n)), ...(["wheel", "star", "ornament", "land", "fire", "water"] as Tool[]).map((w) => b.wrong(w, {})).filter((n) => n !== null)];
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
    for (const a of all) if (a.id === "green" || a.id === "orange" || kind === "boss") assert.ok([...a.inst].some((i) => all.every((b) => b === a || !b.inst.has(i))), `${kind} ${a.id} has no voice of its own`);
  }
});
