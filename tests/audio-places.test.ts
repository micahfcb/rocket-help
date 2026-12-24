// The sounds of the ice and red planets, heard from the real rules: what warns comes early, and what ear and eye share comes together.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ice as iceBank } from "../src/audio/banks/ice.ts";
import { letters as lettersBank } from "../src/audio/banks/letters.ts";
import { red as redBank } from "../src/audio/banks/red.ts";
import { unicorn as unicornBank } from "../src/audio/banks/unicorn.ts";
import { HIT_AT, letters, ROWS } from "../src/audio/bosses/letters.ts";
import { unicorn } from "../src/audio/bosses/unicorn.ts";
import type { BossSound, PlaceSound } from "../src/audio/kinds.ts";
import { ice } from "../src/audio/places/ice.ts";
import { red } from "../src/audio/places/red.ts";
import { STEP, type Ev, type LevelState, type Phase, type PlaceId } from "../src/contract.ts";
import { ORDERS, SLASH_HIT } from "../src/sim/bosses/letters.ts";
import { createLevel } from "../src/sim/level.ts";
import { createPlayer, type PlayerName } from "../src/sim/players/players.ts";
import { ear, type Hit } from "./help/ear.ts";

type Row = { t: number; phase: Phase; act: string; b: number; len: number; v: Record<string, number>; geysers: number[]; breath: number; left: number };
/** Plays a whole level, and hears it. */
function play(place: PlaceId, name: PlayerName, seed: number, here: PlaceSound, boss: BossSound, seconds = 260) {
  const x = ear(iceBank, lettersBank, redBank, unicornBank), l = createLevel({ place, rocket: 5, powers: [], seed, losses: 0, help: 0 }), p = createPlayer(name, seed), s = l.state;
  const events: { t: number; e: Ev; phase: Phase }[] = [], rows: Row[] = [], beds: Record<string, number>[] = [];
  while (x.clock.t < seconds && s.phase !== "won" && s.phase !== "lost") {
    if (s.phase === "gift" && s.t > 1) l.choose(s.offer![0]);
    const list = l.step(p(s)), t = x.clock.t;
    for (const e of list) events.push({ t, e, phase: s.phase });
    x.hear(s, list, here, boss);
    rows.push({ t, phase: s.phase, act: s.boss?.act ?? "", b: s.boss?.t ?? 0, len: s.boss?.len ?? 0, v: { ...s.boss?.v }, geysers: [...(s.geysers ?? [])], breath: s.breath ?? 0, left: Math.min(1, ...s.shots.map((w) => w.left ?? 1)) });
    beds.push({ ...x.beds });
  }
  return { ...x, events, rows, beds, s, at: (e: Ev["e"]) => events.filter((y) => y.e.e === e) };
}
type Run = ReturnType<typeof play>;
const cache = new Map<string, Run>();
const runOf = (place: PlaceId, name: PlayerName, seed: number) => { const k = place + name + seed; if (!cache.has(k)) cache.set(k, place === "ice" ? play(place, name, seed, ice, letters) : play(place, name, seed, red, unicorn)); return cache.get(k)!; };
const iceRuns = () => [runOf("ice", "strong", 1), runOf("ice", "average", 2), runOf("ice", "planner", 3)], redRuns = () => [runOf("red", "strong", 1), runOf("red", "average", 2), runOf("red", "planner", 3)];
/** Moments when a number of the state goes over a line. */
const starts = (r: Run, f: (x: Row) => boolean) => r.rows.filter((x, i) => f(x) && i > 0 && !f(r.rows[i - 1])).map((x) => x.t);
const nearest = (hits: Hit[], t: number) => Math.min(...hits.map((h) => Math.abs(h.t - t)));

test("the copies of the rules in the sound of the letters are right", () => { assert.deepEqual(ROWS, ORDERS); assert.equal(HIT_AT, SLASH_HIT); });

test("letters: the glint comes well before every blade, and never without one", () => {
  let slashes = 0, shortest = 9;
  for (const r of iceRuns()) {
    const glints = r.of("swordGlint");
    for (const a of r.at("bossAttack")) if (a.e.e === "bossAttack" && a.e.what === "slash" && a.phase === "boss") {
      slashes++;
      const g = glints.filter((h) => h.t < a.t).at(-1)!, early = a.t + HIT_AT - g.t, blind = r.rows.find((x) => x.t === a.t)!.v;
      if (!(blind.shutL + blind.shutR)) shortest = Math.min(shortest, early);
      assert.ok(early < 3, `an old glint, ${early} s before the blade`);
    }
  }
  assert.ok(slashes > 5, `${slashes} slashes`); assert.ok(shortest >= 1.5, `glint only ${shortest} s before the blade`);
});
test("letters: eyes shut with a sound, a blind sword gets stuck, and the letters call their row", () => {
  let shut = 0, stuck = 0, calls = 0;
  for (const r of iceRuns()) {
    // The fake shuts its eyes for fun: that has its own sound.
    for (const t of [...starts(r, (x) => x.v.shutL === 1), ...starts(r, (x) => x.v.shutR === 1)]) { if (r.rows.find((x) => x.t === t)!.v.fake) continue; shut++; assert.ok(nearest(r.of("eyeShut"), t) < 0.02, `eye at ${t}`); }
    for (const t of starts(r, (x) => x.act === "stuck")) { stuck++; assert.ok(r.of("swordStuck").filter((h) => Math.abs(h.t - t) < 0.4).length === 1, `one stuck sword at ${t}`); }
    for (const t of starts(r, (x) => x.phase === "boss")) { calls++; assert.equal(r.hits.filter((h) => h.name.startsWith("honk") && Math.abs(h.t - t) < 0.02).length, 4); }
    for (const t of starts(r, (x) => x.act === "shuffle")) assert.equal(r.hits.filter((h) => h.name.startsWith("honk") && h.t > t && h.t < t + 0.8).length, 4);
  }
  assert.ok(shut > 4 && stuck > 3 && calls >= 2, `${shut} eyes, ${stuck} swords, ${calls} fights`);
});
test("ice: a geyser rumbles before it jumps, and ice cracks before it breaks", () => {
  let jumps = 0, thaws = 0, floods = 0;
  for (const r of iceRuns()) {
    for (const h of r.of("geyserJump")) { jumps++; const i = r.rows.findIndex((x) => x.t >= h.t); let k = i; while (k > 0 && r.beds[k - 1].geyserBoil > 0.01) k--; assert.ok(r.rows[i].t - r.rows[k].t > 0.7, "the rumble is too short"); }
    for (const e of r.at("thaw")) { thaws++; assert.ok(nearest(r.of("iceBreak"), e.t) < 0.02); assert.ok(r.of("iceTick").filter((h) => h.group === "action" && h.t < e.t && h.t > e.t - 8).length >= 3); }
    for (const e of r.at("flood")) { floods++; assert.ok(nearest(r.of("flood"), e.t) < 0.02); }
  }
  assert.ok(jumps > 0 && thaws >= 2 && floods > 0, `${jumps} jumps, ${thaws} thaws, ${floods} floods`);
});

test("red: the snore follows the breath, and each turn has a mark", () => {
  for (const r of redRuns()) {
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet" || x.phase === "inside") {
      const { snoreIn = 0, snoreOut = 0 } = r.beds[i];
      if (x.breath > 0.3) assert.ok(snoreOut > 0.15 && snoreIn === 0, `out at ${x.t}`);
      if (x.breath < -0.3) assert.ok(snoreIn > 0.15 && snoreOut === 0, `in at ${x.t}`);
    }
    const turns = r.at("breath").filter((e) => e.e.e === "breath" && e.e.into && (e.phase === "planet" || e.phase === "inside"));
    assert.ok(turns.length > 3); for (const e of turns) assert.ok(nearest(r.of("snort"), e.t) < 0.02, `turn at ${e.t}`);
    // A count of two notes comes before the flames duck, so that the ear is earlier than the eye.
    const notes = r.of("mallet.72").filter((h) => h.group === "boss"), burns = turns.filter((e) => e.phase === "planet" && nearest(notes, e.t) < 0.02);
    assert.ok(burns.length > 0, "no count at all");
    const early = burns.map((e) => e.t - Math.max(...notes.filter((h) => h.t < e.t - 0.1).map((h) => h.t)));
    assert.ok(early.filter((x) => x > 0.25 && x < 0.65).length >= burns.length * 0.8, `counts ${early.map((x) => x.toFixed(2))}`);
  }
});
test("red: rainbow lumps puff, the mouth opens with a yawn, one sneeze, and the snore ends when it wakes up", () => {
  let lumps = 0;
  for (const r of redRuns()) {
    for (const e of r.at("fireOut")) if (e.phase === "climb") { lumps++; assert.ok(nearest(r.of("rainbowPuff"), e.t) < 0.02, `lump at ${e.t}`); }
    assert.ok(r.of("yawn").length >= 2, "the mouth, and waking up"); assert.equal(r.of("yawn").filter((h) => h.group === "reward").length, 1);
    assert.equal(r.of("sneeze").length, 1);
    const woke = r.of("yawn").find((h) => h.group === "reward")!.t; for (const [i, x] of r.rows.entries()) if (x.t > woke) assert.ok(!r.beds[i].snoreIn && !r.beds[i].snoreOut);
    for (const t of starts(r, (x) => x.v.hide > 0.1)) assert.ok(nearest(r.of("wingsClose"), t) < 0.02);
  }
  assert.ok(lumps > 0);
});
test("unicorn: wheels burn until they are here or out, steam puffs, and the wings warn before they shake", () => {
  let blows = 0, meets = 0, perches = 0;
  for (const r of redRuns()) {
    for (const e of r.at("bossAttack")) if (e.e.e === "bossAttack" && e.e.what === "wave") { blows++; const i = r.rows.findIndex((x) => x.t === e.t); assert.ok(r.beds.slice(i, i + 30).some((b) => b.rainbowFire > 0.05), `no fire at ${e.t}`); }
    for (const e of r.at("meet")) { meets++; assert.ok(nearest(r.of("rainbowPuff"), e.t) < 0.02); }
    for (const x of r.rows) if (x.act === "perch" && x.len - x.b <= 0.95 && x.len - x.b > 0.95 - STEP) { perches++; assert.ok(nearest(r.of("wingShake"), x.t) < 0.05); }
  }
  assert.ok(blows > 5 && meets > 0, `${blows} blows, ${meets} meets, ${perches} shakes`);
});
test("a bed ends with its reason", () => {
  for (const r of [...iceRuns(), ...redRuns()]) for (const [i, x] of r.rows.entries()) {
    if (x.phase !== "planet" && x.phase !== "presents") assert.ok(!r.beds[i].geyserBoil && !r.beds[i].springs, `${x.phase} at ${x.t}`);
    if (x.phase !== "bossIntro" && x.phase !== "boss" && x.phase !== "bossOut") for (const k of ["sparkle", "hornSteam", "wheelHiss"]) assert.ok(!r.beds[i][k], `${k} in ${x.phase} at ${x.t}`);
  }
});
