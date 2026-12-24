// The sounds of the ice, red, green, orange, honey, sea, autumn, farm, race and tree planets, heard from the real rules: what warns comes early, and what ear and eye share comes together.
import assert from "node:assert/strict";
import { test } from "node:test";
import { green as greenBank } from "../src/audio/banks/green.ts";
import { hose as hoseBank } from "../src/audio/banks/hose.ts";
import { ice as iceBank } from "../src/audio/banks/ice.ts";
import { letters as lettersBank } from "../src/audio/banks/letters.ts";
import { clock as clockBank } from "../src/audio/banks/clock.ts";
import { honey as honeyBank } from "../src/audio/banks/honey.ts";
import { tree as treeBank } from "../src/audio/banks/tree.ts";
import { glove as gloveBank } from "../src/audio/banks/glove.ts";
import * as gv from "../src/audio/bosses/glove.ts";
import { JOKES, playJoke, RED } from "../src/audio/jokes.ts";
import { calm } from "../src/audio/music/score.ts";
import { tree, turnOf } from "../src/audio/places/tree.ts";
import * as joke from "../src/scene/cast/friends-pose.ts";
import * as gloveAct from "../src/scene/cast/glove-pose.ts";
import { lidOf } from "../src/sim/lids.ts";
import { race as raceBank } from "../src/audio/banks/race.ts";
import { light as lightBank } from "../src/audio/banks/light.ts";
import * as lt from "../src/audio/bosses/light.ts";
import { DOPPLER, nearCar, nearLight, race } from "../src/audio/places/race.ts";
import * as lightAct from "../src/scene/cast/light-pose.ts";
import { roadAt } from "../src/sim/track.ts";
import { farm as farmBank } from "../src/audio/banks/farm.ts";
import { pot as potBank } from "../src/audio/banks/pot.ts";
import * as pt from "../src/audio/bosses/pot.ts";
import { farm, heard as heardDig, READY as DROWNS_AT } from "../src/audio/places/farm.ts";
import * as potAct from "../src/scene/cast/pot-pose.ts";
import { AIM as POT_AIM, fireFree, LANDS } from "../src/sim/bosses/pot.ts";
import { holePos } from "../src/sim/dig.ts";
import { autumn as autumnBank } from "../src/audio/banks/autumn.ts";
import { boot as bootBank } from "../src/audio/banks/boot.ts";
import * as bt from "../src/audio/bosses/boot.ts";
import { autumn, heard, PASS, SEES } from "../src/audio/places/autumn.ts";
import * as bootAct from "../src/scene/cast/boot-pose.ts";
import { AIM as BOOT_AIM, WIND } from "../src/sim/bosses/boot.ts";
import { millTop, pilePos } from "../src/sim/wind.ts";
import { sea as seaBank } from "../src/audio/banks/sea.ts";
import { umbrella as umbrellaBank } from "../src/audio/banks/umbrella.ts";
import * as umb from "../src/audio/bosses/umbrella.ts";
import { BREATH, INHALE, sea } from "../src/audio/places/sea.ts";
import * as umbAct from "../src/scene/cast/umbrella-pose.ts";
import { AIM as AIM_RULE, SLAP as SLAP_RULE } from "../src/sim/bosses/umbrella.ts";
import { orange as orangeBank } from "../src/audio/banks/orange.ts";
import { teeth as teethBank } from "../src/audio/banks/teeth.ts";
import { red as redBank } from "../src/audio/banks/red.ts";
import { unicorn as unicornBank } from "../src/audio/banks/unicorn.ts";
import { hose } from "../src/audio/bosses/hose.ts";
import { HIT_AT, letters, ROWS } from "../src/audio/bosses/letters.ts";
import { unicorn } from "../src/audio/bosses/unicorn.ts";
import type { Bank } from "../src/audio/bank.ts";
import type { BossSound, PlaceSound } from "../src/audio/kinds.ts";
import { green } from "../src/audio/places/green.ts";
import { clock, FAREWELL, READY, SHUTS, THUD, TICKS } from "../src/audio/bosses/clock.ts";
import { FAREWELL as FAREWELL_ACT, THUD as THUD_ACT, TICKS as TICKS_ACT } from "../src/scene/cast/clock-pose.ts";
import { READY as READY_RULE, SHUTS as SHUTS_RULE, THUD as THUD_RULE } from "../src/sim/bosses/clock.ts";
import { honey } from "../src/audio/places/honey.ts";
import { teeth } from "../src/audio/bosses/teeth.ts";
import { ice } from "../src/audio/places/ice.ts";
import { orange } from "../src/audio/places/orange.ts";
import { red } from "../src/audio/places/red.ts";
import { STEP, type Ev, type LevelState, type Phase, type PlaceId, type V3 } from "../src/contract.ts";
import { ORDERS, SLASH_HIT } from "../src/sim/bosses/letters.ts";
import { Beds } from "../src/audio/beds.ts";
import type { Player } from "../src/audio/music/player.ts";
import type { Voices } from "../src/audio/voices.ts";
import { sideOf, surface } from "../src/audio/scale.ts";
import { createLevel } from "../src/sim/level.ts";
import { createPlayer, type PlayerName } from "../src/sim/players/players.ts";
import { ear, type Hit } from "./help/ear.ts";
import { at, IDLE, press } from "./help/sim.ts";

type Row = { t: number; phase: Phase; act: string; b: number; len: number; v: Record<string, number>; geysers: number[]; breath: number; deck: number; mill: number; dug: boolean; shaking: number[]; left: number; fuse: boolean };
/** Plays a whole level, and hears it. */
const BANKS = { ice: [iceBank, lettersBank], red: [redBank, unicornBank], green: [greenBank, hoseBank], orange: [orangeBank, teethBank], honey: [honeyBank, clockBank], sea: [seaBank, umbrellaBank], autumn: [autumnBank, bootBank], farm: [farmBank, potBank], race: [raceBank, lightBank], tree: [treeBank, gloveBank] } as Record<string, Bank[]>;
function play(place: PlaceId, name: PlayerName, seed: number, here: PlaceSound, boss: BossSound, losses = 0, help = 0, seconds = 360) {
  const x = ear(...BANKS[place]), l = createLevel({ place, rocket: 5, powers: [], seed, losses, help }), p = createPlayer(name, seed), s = l.state;
  const events: { t: number; e: Ev; phase: Phase }[] = [], rows: Row[] = [], beds: Record<string, number>[] = [];
  while (x.clock.t < seconds && s.phase !== "won" && s.phase !== "lost") {
    if (s.phase === "gift" && s.t > 1) l.choose(s.offer![0]);
    const list = l.step(p(s)), t = x.clock.t;
    for (const e of list) events.push({ t, e, phase: s.phase });
    x.hear(s, list, here, boss);
    rows.push({ t, phase: s.phase, act: s.boss?.act ?? "", b: s.boss?.t ?? 0, len: s.boss?.len ?? 0, v: { ...s.boss?.v }, geysers: [...(s.geysers ?? [])], breath: s.breath ?? 0, deck: s.deck?.breath ?? 0, mill: s.mill?.turn ?? 0, dug: s.fires.some((f) => f.size > 0 && (f.under ?? 0) > 0.5), shaking: (s.holes ?? []).map((h) => h.open ? 0 : h.wiggle), fuse: !!s.ribbons?.some((q) => q.front && (s.fires.find((f) => f.source === q.fire && f.size > 0)?.wet ?? 1) <= 0.1), left: Math.min(1, ...s.shots.map((w) => w.left ?? 1)) });
    beds.push({ ...x.beds });
  }
  return { ...x, events, rows, beds, s, at: (e: Ev["e"]) => events.filter((y) => y.e.e === e) };
}
type Run = ReturnType<typeof play>;
const cache = new Map<string, Run>();
const runOf = (place: PlaceId, name: PlayerName, seed: number, losses = 0, help = 0) => { const k = place + name + seed + "/" + losses + "/" + help; if (!cache.has(k)) cache.set(k, place === "ice" ? play(place, name, seed, ice, letters) : place === "red" ? play(place, name, seed, red, unicorn) : place === "green" ? play(place, name, seed, green, hose, losses, help) : place === "orange" ? play(place, name, seed, orange, teeth, losses, help) : place === "honey" ? play(place, name, seed, honey, clock, losses, help) : place === "sea" ? play(place, name, seed, sea, umb.umbrella, losses, help) : place === "autumn" ? play(place, name, seed, autumn, bt.boot, losses, help) : place === "farm" ? play(place, name, seed, farm, pt.pot, losses, help) : place === "race" ? play(place, name, seed, race, lt.light, losses, help) : play(place, name, seed, tree, gv.glove, losses, help)); return cache.get(k)!; };
const iceRuns = () => [runOf("ice", "strong", 1), runOf("ice", "average", 2), runOf("ice", "planner", 3)], redRuns = () => [runOf("red", "strong", 1), runOf("red", "average", 2), runOf("red", "planner", 3)];
const greenRuns = () => [runOf("green", "strong", 4), runOf("green", "average", 3), runOf("green", "planner", 2)];
/** After losses, and with the most help: every sign is longer. */
const againRuns = () => [runOf("green", "average", 3, 1), runOf("green", "beginner", 1, 2), runOf("green", "average", 2, 3, -1)];
const orangeRuns = () => [runOf("orange", "strong", 1), runOf("orange", "average", 3), runOf("orange", "beginner", 2), runOf("orange", "average", 2, 1), runOf("orange", "beginner", 1, 2), runOf("orange", "average", 1, 3, -1)];
const honeyRuns = () => [runOf("honey", "strong", 1), runOf("honey", "average", 3), runOf("honey", "beginner", 2), runOf("honey", "average", 2, 1), runOf("honey", "beginner", 1, 2), runOf("honey", "average", 1, 3, -1)];
const seaRuns = () => [runOf("sea", "strong", 1), runOf("sea", "average", 3), runOf("sea", "beginner", 2), runOf("sea", "average", 2, 1), runOf("sea", "beginner", 3, 2), runOf("sea", "average", 1, 3, -1)];
const autumnRuns = () => [runOf("autumn", "strong", 1), runOf("autumn", "average", 3), runOf("autumn", "beginner", 2), runOf("autumn", "average", 2, 1), runOf("autumn", "beginner", 1, 2), runOf("autumn", "average", 1, 3, -1)];
const farmRuns = () => [runOf("farm", "strong", 1), runOf("farm", "average", 3), runOf("farm", "beginner", 2), runOf("farm", "average", 2, 1), runOf("farm", "beginner", 1, 2), runOf("farm", "average", 1, 3, -1)];
const raceRuns = () => [runOf("race", "strong", 1), runOf("race", "average", 3), runOf("race", "beginner", 2), runOf("race", "average", 2, 1), runOf("race", "beginner", 1, 2), runOf("race", "average", 1, 3, -1)];
const treeRuns = () => [runOf("tree", "strong", 1), runOf("tree", "average", 3), runOf("tree", "beginner", 2), runOf("tree", "average", 2, 1), runOf("tree", "beginner", 1, 2), runOf("tree", "average", 1, 3, -1)];
/** Moments when a number of the state goes over a line. */
const starts = (r: Run, f: (x: Row) => boolean) => r.rows.filter((x, i) => f(x) && i > 0 && !f(r.rows[i - 1])).map((x) => x.t);
const is = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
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
  const early: number[] = [];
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
    early.push(...burns.map((e) => e.t - Math.max(...notes.filter((h) => h.t < e.t - 0.1).map((h) => h.t))));
  }
  // All runs together: a fire that comes near between the two notes has only the second one.
  assert.ok(early.filter((x) => x > 0.25 && x < 0.65).length >= early.length * 0.8, `counts ${early.map((x) => x.toFixed(2))}`);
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
test("green: a fuse is heard as long as it runs, each layer has its own sound, and every beam that comes back rings", () => {
  const seen = { layer: 0, wet: 0, knot: 0, bent: 0, climb: 0 };
  for (const r of greenRuns()) {
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet" && x.fuse) assert.ok(r.beds[i].fuse >= 0.3, `fuse at ${x.t}`);
    for (const e of r.at("layer")) if (e.e.e === "layer") { seen.layer++; assert.ok(nearest(r.of(["layerRibbon", "layerPaper", "layerBox"][e.e.layer]), e.t) < 0.02); }
    for (const e of r.at("ribbonWet")) { seen.wet++; assert.ok(nearest(r.of("fuseWet"), e.t) < 0.02); }
    for (const e of r.at("knot")) { seen.knot++; assert.ok(nearest(r.of("flare"), e.t) < 0.02); }
    for (const e of r.at("bent")) { seen.bent++; if (e.phase === "climb") seen.climb++; assert.ok(r.of("bent").some((h) => Math.abs(h.t - e.t) < 0.02 && (h.group === "danger") === (e.phase !== "climb")), "in the fight the sign would make a reward quiet"); }
    assert.equal(r.of("hoseLock").filter((h) => h.group === "boss").length, r.at("bent").filter((e) => e.phase === "climb").length, "the lamp speaks before its beam comes back");
  }
  assert.ok(seen.layer >= 9 && seen.bent >= 9 && seen.climb === 3, JSON.stringify(seen));
});
test("hose: the tone starts when the line stands still, 1.2 s or more before each beam, and three signs are three sounds", () => {
  const whats = new Set<string>(); let beams = 0;
  for (const r of [...greenRuns(), ...againRuns()]) {
    for (const e of r.at("bossAttack")) if (e.e.e === "bossAttack") {
      whats.add(e.e.what);
      if (e.e.what === "laser" && e.phase === "boss") { beams++; const early = e.t - r.of("hoseLock").filter((h) => h.group === "danger" && h.t < e.t).at(-1)!.t; assert.ok(early >= 1.18 && early < 3, `${early} s`); }
    }
    for (const t of starts(r, (x) => x.act === "dizzy")) assert.ok(nearest(r.of("hoseDizzy"), t) < 0.02);
    for (const t of starts(r, (x) => x.act === "dizzy" && x.len - x.b <= 0.7)) assert.ok(nearest(r.of("hoseShake"), t) < 0.05);
  }
  assert.ok(beams > 5); assert.deepEqual([...whats].sort(), ["gunk", "laser", "sting"]);
  assert.equal(new Set([...whats].flatMap((w) => [hose.sign(w), hose.attack(w)])).size, 6);
  // The sound of gunk and spear is over when they strike, at 62 % of any length that the rules use.
  for (const [what, seconds, least] of [["gunk", 1, 1.6], ["sting", 1.5, 2.8]] as const) for (const len of [least, least + 0.2, least + 0.6]) {
    const rate = Math.max(0.68, Math.min(1.35, hose.signLength!(what) / len)); is(seconds / rate, 0.62 * len, 0.06, `${what} in ${len} s`);
  }
});
test("hose: a spear that missed is pulled twice and comes out with a plop, and one that hit is not", () => {
  let missed = 0;
  for (const r of [...greenRuns(), ...againRuns()]) for (const t of starts(r, (x) => x.act === "sting")) {
    const rows = r.rows.filter((x) => x.t >= t && x.t < t + 4 && x.act === "sting"), end = rows.at(-1)!.t, len = rows[0].len, stuck = rows.find((x) => x.v.stuck > 0), inside = (n: string) => r.of(n).filter((h) => h.t >= t && h.t <= end && h.group === "boss").map((h) => h.t - t);
    if (!stuck) { assert.deepEqual([inside("hoseRod"), inside("glug")], [[], []]); continue; }
    missed++; const pulls = inside("hoseRod"), plop = inside("glug");
    assert.equal(pulls.length, 2); assert.equal(plop.length, 1);
    assert.ok(stuck.t - t < pulls[0] && pulls[0] + 0.2 < pulls[1] && pulls[1] + 0.2 < plop[0] && plop[0] < len - 0.15, `${pulls} ${plop} of ${len}`);
  }
  assert.ok(missed >= 4, String(missed));
});
test("a bed ends with its reason", () => {
  for (const r of [...iceRuns(), ...redRuns(), ...greenRuns(), ...orangeRuns(), ...honeyRuns(), ...seaRuns(), ...autumnRuns(), ...farmRuns(), ...raceRuns(), ...treeRuns()]) for (const [i, x] of r.rows.entries()) {
    if (x.phase !== "planet" && x.phase !== "presents") assert.ok(!r.beds[i].geyserBoil && !r.beds[i].springs && !r.beds[i].fuse && !r.beds[i].lineKettle && !r.beds[i].lampHum && !r.beds[i].windowFire && !r.beds[i].windTone && !r.beds[i].smolder && !(x.phase !== "inside" && r.beds[i].digRun) && !r.beds[i].pitSmoke && !Object.keys(r.beds[i]).some((k) => /^car\d/.test(k) && r.beds[i][k]), `${x.phase} at ${x.t}`);
    if (x.phase !== "bossIntro" && x.phase !== "boss" && x.phase !== "bossOut") for (const k of ["sparkle", "hornSteam", "wheelHiss", "hoseFills", "teethWind", "teethPant", "chatter", "clockGears", "clockSteam", "clockBee", "umbWhirr", "soup", "potFire", "potHiss", "potKettle", "crossing"]) assert.ok(!r.beds[i][k], `${k} in ${x.phase} at ${x.t}`);
  }
});

test("orange: a washing line warns from the first smoke until the jump, water answers, and each window has its own voice", () => {
  const seen = { smoke: 0, jump: 0, wet: 0, found: 0, floors: 0 };
  for (const r of orangeRuns()) {
    for (const e of r.at("lineSmoke")) { seen.smoke++; assert.ok(nearest(r.of("lineSmoke"), e.t) < 0.02); }
    for (const e of r.at("lineJump")) if (e.e.e === "lineJump") { seen.jump++; const line = e.e.line, sign = r.at("lineSmoke").filter((x) => x.e.e === "lineSmoke" && x.e.line === line && x.t < e.t).at(-1)!; assert.ok(r.of("lineSmoke").filter((h) => h.t >= sign.t - 0.02 && h.t < e.t).length >= 3, "it calls three times"); }
    for (const e of r.at("lineWet")) { seen.wet++; assert.ok(nearest(r.of("lineWet"), e.t) < 0.02); }
    for (const e of r.at("who")) if (e.e.e === "who") { assert.ok(nearest(r.of("windowOpen"), e.t) < 0.02); if (e.e.who < 0) seen.found++; else assert.ok(r.of(["whoCat", "whoChild", "whoBaker"][e.e.who]).some((h) => Math.abs(h.t - e.t) < 0.02)); }
    // The house is not told from far away: no breath of a cave.
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet") assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath);
    const steps = r.of("toy.82").filter((h) => r.rows.find((x) => x.t >= h.t)?.phase === "inside" && !h.at).map((h) => h.note!);
    for (const h of r.of("toy.82").filter((h) => h.group === "action")) assert.equal(r.rows.find((x) => x.t >= h.t)!.phase, "planet", "it looks into windows only there");
    if (steps.length) { seen.floors++; assert.equal(steps.length, 8); assert.ok(steps.every((n, i) => i === 0 || n >= steps[i - 1])); }
  }
  assert.ok(seen.smoke > 2 && seen.found >= 5 && seen.floors >= 5, JSON.stringify(seen));
});
test("teeth: the lock before each bite, the clack in each length, silence when land stops the sign, and happy breath only while it is open", () => {
  let bites = 0, jams = 0;
  for (const r of orangeRuns()) {
    for (const e of r.at("bossAttack")) { bites++; const lock = r.of("teethLock").filter((h) => h.t < e.t).at(-1)!; assert.ok(e.t - lock.t >= 0.78 && e.t - lock.t < 2, `${e.t - lock.t}`); const len = r.rows.find((x) => x.t >= e.t && x.act === "bite")!.len; is(0.36 * len, 0.36 / (teeth.attackLength! / len), 0.001, "clack"); }
    for (const e of r.at("jam")) { jams++; assert.ok(nearest(r.of("teethJam"), e.t) < 0.02); }
    for (const [i, x] of r.rows.entries()) {
      assert.equal((r.beds[i].teethPant ?? 0) > 0, x.phase === "boss" && x.act === "gape" && x.len - x.b > 0.35, `${x.act} ${x.b}`);
      if (i && r.rows[i - 1].act === "sign" && x.act === "jam") assert.ok(r.quiet.some((q) => q.name === "teethSign" && Math.abs(q.t - x.t) < 0.02));
    }
    for (const t of starts(r, (x) => x.act === "jam" && x.phase === "boss" && x.len - x.b <= 0.3)) assert.ok(nearest(r.of("teethCrack"), t) < 0.05);
  }
  assert.ok(bites > 12 && jams > 12, `${bites} ${jams}`);
});

test("honey: lids, steam and sticky honey are heard at once, a drop that hits was announced a second before, and no breath tells the lid", () => {
  const seen = { lid: 0, right: 0, hot: 0, cold: 0, sticky: 0, boil: 0 };
  for (const r of honeyRuns()) {
    for (const e of r.at("lid")) if (e.e.e === "lid") { seen.lid++; assert.ok(nearest(r.of("lidPlopp"), e.t) < 0.02); if (e.e.who < 0) { seen.right++; assert.ok(nearest(r.of("lidSteam"), e.t) < 0.02); } else if (e.phase !== "climb") assert.ok(nearest(r.of("beeYawn"), e.t) < 0.02); }
    for (const e of r.at("steam")) if (e.e.e === "steam") { if (e.e.hot) { seen.hot++; assert.ok(nearest(r.of("lidSteam"), e.t) < 0.02); } else { seen.cold++; assert.ok(nearest(r.of("plop"), e.t) < 0.02); } }
    for (const e of r.at("sticky")) { seen.sticky++; assert.ok(nearest(r.of("sticky"), e.t) < 0.02); assert.ok(r.of("dropSign").some((h) => e.t - h.t > 0.85 && e.t - h.t < 1.4), `${r.of("dropSign").map((h) => (e.t - h.t).toFixed(2))}`); }
    for (const [i, x] of r.rows.entries()) { if (x.phase === "planet") assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath); if (r.beds[i].honeyBoil > 0.3 && x.phase === "planet") seen.boil++; }
  }
  assert.ok(seen.right >= 6 && seen.hot > 0 && seen.boil > 100, JSON.stringify(seen));
});
test("clock: three ticks with equal distances, the ring on the fourth beat, and then the foot, in every length. Nothing else ticks in between", () => {
  assert.deepEqual(TICKS, [...TICKS_ACT]); assert.equal(THUD, THUD_ACT); assert.equal(THUD, THUD_RULE); assert.equal(READY, READY_RULE); assert.equal(SHUTS, SHUTS_RULE);
  for (const k of ["bee", "land", "click", "snore"] as const) assert.equal(FAREWELL[k], FAREWELL_ACT[k]);
  let stomps = 0, gurgles = 0, films = 0; const lengths: number[] = [];
  for (const r of honeyRuns()) {
    for (const e of r.at("bossAttack")) {
      stomps++; const from = r.at("bossSign").filter((x) => x.t < e.t).at(-1)!.t, len = e.t - from, ticks = r.of("clockTick").filter((h) => h.t >= from && h.t < e.t).map((h) => h.t), ring = r.of("clockRing").filter((h) => h.t >= from && h.t < e.t);
      lengths.push(len); assert.equal(ticks.length, 3); assert.equal(ring.length, 1); is(ticks[1] - ticks[0], ticks[2] - ticks[1], 0.035, "beats"); is(ring[0].t - ticks[2], ticks[2] - ticks[1], 0.05 * len + 0.03, "the ring");
      assert.ok(!r.of("clockTock").some((h) => h.t > from + 0.02 && h.t < e.t && h.rate! <= 1), "a soft tock would disturb the count");
      const thud = e.t + THUD * 1.1; assert.ok(thud - ring[0].t < 0.95, "the ring lasts until the foot is there");
    }
    for (const e of r.at("gurgle")) { gurgles++; assert.ok(nearest(r.of("clockGurgle"), e.t) < 0.02); assert.ok(!r.of("clockRing").some((h) => h.t > e.t && h.t < e.t + 2.6)); }
    for (const e of r.at("slip")) assert.ok(nearest(r.of("clockSlip"), e.t) < 0.02);
    for (const [i, x] of r.rows.entries()) if (x.act !== "open") assert.ok(!r.beds[i].clockGears, x.act);
    // Who has lost before may skip the farewell with a tap. Then its sounds stay out too.
    const film = r.rows.filter((x) => x.phase === "bossOut"), long = film.length ? film.at(-1)!.b : 0, done = film[0]?.t ?? 0;
    assert.equal(r.of("clockClick").filter((h) => film.length && h.t > done && h.t < done + long + 0.1).length, long > FAREWELL.click ? 1 : 0); if (long > FAREWELL.snore + 2.1) { films++; assert.ok(r.of("clockSnore").length >= 2); }
  }
  assert.ok(stomps > 15 && gurgles > 0 && films > 1, `${stomps} ${gurgles} ${films}`);
});

test("sea: the lamp answers at once, the fog follows, and the ferry breathes before it sings", () => {
  const seen = { lamp: 0, gone: 0, breaths: 0, whale: 0, long: 0 };
  for (const r of seaRuns()) {
    for (const e of r.at("beam")) { seen.lamp++; assert.ok(nearest(r.of("lampTurn"), e.t) < 0.02); }
    for (const e of r.at("fogGone")) { seen.gone++; assert.ok(nearest(r.of("flare"), e.t) < 0.02); assert.ok(r.of("fogBreath").some((h) => e.t - h.t > 0.1 && e.t - h.t < 1)); }
    const breaths = starts(r, (x) => x.deck > 0 && x.phase === "inside"); seen.breaths += breaths.length;
    for (const t of breaths) { assert.ok(nearest(r.of("deckBreath"), t) < 0.05); is(r.rows.filter((x) => x.phase === "inside" && x.t >= t && x.t < t + 3 && x.deck > 0).length / 60, BREATH, 0.05, "breath"); }
    for (const e of r.at("whale")) { seen.whale++; assert.ok(nearest(r.of("whaleSong"), e.t) < 0.02); const f = r.at("fountain")[0]; if (f) { seen.long++; is(f.t - e.t, INHALE, 0.02, "fountain"); assert.ok(nearest(r.of("fountain"), f.t) < 0.02); } }
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet") assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath);
  }
  assert.ok(seen.lamp >= 12 && seen.gone >= 8 && seen.breaths >= 12 && seen.whale >= 6 && seen.long >= 3, JSON.stringify(seen));
});
test("umbrella: zip, lick, ting and tremble come in this order before every tongue, it laughs only while it is tickled, and the pop is where the eye sees it", () => {
  for (const x of [umbAct, { AIM: AIM_RULE, SLAP: SLAP_RULE }]) { assert.equal(umb.AIM, x.AIM); assert.equal(umb.SLAP, x.SLAP); }
  assert.equal(umb.POP, umbAct.POP); assert.equal(umb.RASPBERRY, umbAct.RASPBERRY); for (const k of ["slip", "peek", "love"] as const) assert.equal(umb.FAREWELL[k], umbAct.FAREWELL[k]);
  const seen = { licks: 0, tickled: 0, hurt: 0, stuck: 0 };
  for (const r of seaRuns()) {
    for (const e of r.at("bossAttack")) {
      const from = r.at("bossSign").filter((x) => x.t < e.t).at(-1)!.t, len = e.t - from, part = (n: string) => { const h = r.of(n).filter((x) => x.t >= from && x.t < e.t); assert.equal(h.length, 1, n); assert.equal(h[0].group, "danger"); return (h[0].t - from) / len; };
      seen.licks++; for (const [n, at] of [["umbZip", umb.ZIP], ["umbLick", umb.LICKS[0]], ["umbLock", umb.AIM], ["umbTremble", umb.TREMBLE]] as const) is(part(n), at, 0.03, n);
      assert.ok(e.t + umb.SLAP * 1.3 - r.of("umbLock").filter((h) => h.t < e.t).at(-1)!.t > 0.85, "time to fly aside after the ting");
    }
    for (const e of r.at("stick")) { seen.stuck++; assert.ok(nearest(r.of("umbStick"), e.t) < 0.02); }
    for (const t of starts(r, (x) => x.act === "tickled")) { seen.tickled++; assert.ok(nearest(r.of("umbGiggle"), t) < 0.05); }
    for (const [k, t] of starts(r, (x) => x.act === "hurt").entries()) { seen.hurt++; assert.ok(nearest(r.of(["umbPing", "umbRip", "umbWhoomp"][k]), t + umb.POP) < 0.05); }
    for (const h of r.of("umbPull")) assert.equal(r.rows.find((x) => x.t >= h.t)!.act, "stuck");
  }
  assert.ok(seen.licks > 15 && seen.hurt >= 15 && seen.tickled >= 15, JSON.stringify(seen));
});

/** One situation that the players rarely reach, heard from the real rules. */
const SOUND = { honey: [honey, clock], orange: [orange, teeth], sea: [sea, umb.umbrella], autumn: [autumn, bt.boot], farm: [farm, pt.pot], race: [race, lt.light], tree: [tree, gv.glove] } as const;
function scene(from: "climb" | "arrive" | "inside" | "boss", id: keyof typeof SOUND = "honey") {
  const g = at(from, { place: id }), x = ear(...BANKS[id]), step = g.level.step.bind(g.level), events: { t: number; e: Ev }[] = [];
  g.level.step = (input) => { const list = step(input); for (const e of list) events.push({ t: x.clock.t, e }); x.hear(g.s, list, ...SOUND[id]); return list; };
  return { ...g, ...x, events, when: (e: Ev["e"]) => events.filter((y) => y.e.e === e).map((y) => y.t) };
}
test("orange: the three calls of a washing line spread over its whole warning, however long it is, and the last one stands clearly before the jump", () => {
  const g = scene("arrive", "orange"), lengths: number[] = [];
  g.run(150, () => { g.s.rocket.safe = 99; return IDLE; }, () => g.when("lineJump").length > 3);
  for (const line of g.s.lines!.keys()) {
    const at = (k: "lineSmoke" | "lineJump") => g.events.find((x) => x.e.e === k && x.e.line === line)?.t, from = at("lineSmoke"), to = at("lineJump");
    if (from === undefined || to === undefined) continue;
    // Calls of another line may lie in between: only its own ones are looked for, at their part of this warning.
    const long = to - from, calls = [0, 0.4, 0.72].map((k) => g.of("lineSmoke").find((h) => Math.abs(h.t - from - k * long) < 0.05)); lengths.push(long);
    assert.ok(calls.every((h) => h), `${long}: ${g.of("lineSmoke").map((h) => (h.t - from).toFixed(2))}`);
    assert.ok(to - calls[2]!.t > 1.2, `${to - calls[2]!.t} s before the jump`); assert.ok(calls[0]!.rate! < calls[1]!.rate! && calls[1]!.rate! < calls[2]!.rate!);
  }
  assert.ok(lengths.length > 1 && Math.max(...lengths) > Math.min(...lengths) + 1, `a long and a short warning: ${lengths}`);
});
test("honey rain: who stays hears each drop that hits a second before, in the danger group", () => {
  const g = scene("inside"); g.run(60, () => { for (const f of g.s.fires) f.breath = 0; g.s.rocket.safe = 99; return IDLE; });
  const hits = g.when("sticky"); assert.ok(hits.length > 1, `${hits.length}`);
  for (const t of hits) { assert.ok(nearest(g.of("sticky"), t) < 0.02); const signs = g.of("dropSign").filter((h) => h.group === "danger" && t - h.t > 0.85 && t - h.t < 1.5); assert.ok(signs.length, `${g.of("dropSign").map((h) => (t - h.t).toFixed(2) + h.group)}`); }
});
test("sea: every buoy rings at the moment when it is lit", () => {
  const g = scene("climb", "sea"), dark = () => g.s.things.find((t) => t.kind === "buoy" && t.lit! < 1 && t.pos[1] > g.s.rocket.pos[1] && t.pos[1] < g.s.rocket.pos[1] + 14);
  g.run(45, () => { g.s.rocket.safe = 99; const b = dark(); return b ? press({ tap: b.pos }) : IDLE; }, () => g.s.phase !== "climb");
  const lit = g.when("beam"), bells = g.of("buoyBell").filter((h) => h.group === "reward"); assert.ok(lit.length >= 2, `${lit.length}`); assert.equal(bells.length, lit.length); for (const t of lit) assert.ok(nearest(bells, t) < 0.02);
});
test("umbrella: a wet tongue slips, and that is heard at once", () => {
  const g = scene("boss", "sea"), b = g.s.boss!, o = g.w.own.umbrella as { first: boolean };
  o.first = false; g.run(20, () => { g.s.tank = 1; g.s.rocket.safe = 99; g.s.things = []; return b.v.locked || b.act === "lick" ? press({ water: true, touch: true, at: [b.pos[0] + b.v.tx > 0 ? -7 : 7, 0, 0] as V3 }) : IDLE; }, () => g.when("slip").length > 0);
  assert.equal(g.when("slip").length, 1); assert.ok(nearest(g.of("umbSlip"), g.when("slip")[0]) < 0.02);
});
test("sea: a fire in the fog is dull, and in the light it is clear. The sea sounds like water, and the island like ground", () => {
  const g = at("arrive", { place: "sea" }), cuts: Record<string, number> = {}, voices = { now: 0, play: () => null, stop() {}, hush() {}, duck() {}, quiet() {}, bed: (n: string, _g: string, level: number, _r: number, cut: number, key = n) => { if (level > 0.01) cuts[key] = cut; } };
  const all = new Beds(voices as unknown as Voices, { tone: () => 72, step: () => 60, key: 0 } as unknown as Player), hear = () => { delete cuts.fireBig; all.update(g.s, STEP, sea, null); return cuts.fireBig; };
  g.run(8, IDLE, () => g.s.phase === "planet"); for (const f of g.s.fires) f.fog = 1; assert.ok(hear() < 600); for (const f of g.s.fires) f.fog = 0; assert.ok(hear() > 12000);
  const place = sea.place, on = (dir: readonly number[]) => { const k = 26 / Math.hypot(...dir); g.s.jet.hit = [0, 1, 0]; g.s.jet.to = dir.map((x) => x * k) as V3; return surface(g.s, place); };
  assert.equal(on(place.bumps![2].dir), "ground"); assert.equal(on(place.sea!.ferry.dir), "water");
});
test("clock: water under the foot makes it slip, and that is heard at once", () => {
  const g = scene("boss"), o = g.w.own.clock as { first: boolean; stomps: number; gurgled?: boolean }, b = g.s.boss!;
  o.first = false; o.stomps = 1; b.act = "idle"; b.t = 9; g.run(0.05); assert.equal(b.act, "sign"); o.gurgled = true;
  g.run(6, () => { g.s.tank = 1; g.s.things = []; return press({ water: true, ...(b.v.locked || b.act === "stomp" ? { touch: true, at: [b.pos[0] + b.v.tx > 0 ? -4 : 4, 0, 0] as V3 } : {}) }); }, () => b.act === "idle" || b.act === "open");
  assert.equal(g.when("slip").length, 1); assert.ok(nearest(g.of("clockSlip"), g.when("slip")[0]) < 0.02);
});

test("autumn: the creak comes 5 s before each turn, a near pile calls twice before it burns, a far one stays quiet, and a wet one is safe", () => {
  const seen = { creak: 0, turn: 0, smoke: 0, farAway: 0, burn: 0, wet: 0, gust: 0, sails: 0 };
  for (const r of autumnRuns()) {
    for (const e of r.at("windSign")) { seen.creak++; const h = r.of("capCreak").filter((x) => x.group === "danger" && Math.abs(x.t - e.t) < 0.02); assert.equal(h.length, 1); }
    for (const e of r.at("windTurn")) { seen.turn++; assert.ok(nearest(r.of("windTurn"), e.t) < 0.02); assert.ok(r.of("capCreak").some((h) => h.group === "danger" && Math.abs(e.t - h.t - 5) < 0.1), "five seconds before"); }
    for (const e of r.at("pileSmoke")) { seen.smoke++; const h = r.of("pileSmoke").find((x) => Math.abs(x.t - e.t) < 0.02)!; if (h.group === "world") { seen.farAway++; assert.ok(h.gain! < 0.3, `${h.gain}`); } else assert.ok(h.gain! > 0.5); }
    for (const e of r.at("pileBurn")) if (e.e.e === "pileBurn") { seen.burn++; const pile = e.e.pile, from = r.at("pileSmoke").filter((x) => x.e.e === "pileSmoke" && x.e.pile === pile && x.t < e.t).at(-1)!.t; assert.ok(r.of("pileSmoke").filter((h) => h.t > from - 0.02 && h.t < e.t).length >= 2, "two calls"); assert.ok(r.of("pileSmoke").some((h) => h.t < e.t - 1.2 && h.t >= from - 0.02)); }
    for (const e of r.at("pileWet")) { seen.wet++; assert.ok(nearest(r.of("pileWet"), e.t) < 0.02); }
    for (const e of r.at("gust")) { seen.gust++; assert.ok(nearest(r.of("gust"), e.t) < 0.02); assert.ok(r.quiet.some((q) => q.name === "lastOut" && Math.abs(q.t - e.t) < 0.02)); }
    // The loudest point of a sail lies where the sail is before the fire.
    const gate = r.rows.filter((x, i) => i > 0 && x.phase === "inside" && r.rows[i - 1].phase === "inside" && Math.floor(x.mill / (Math.PI / 2)) !== Math.floor(r.rows[i - 1].mill / (Math.PI / 2))).map((x) => x.t);
    for (const h of r.of("sailPass")) { const top = h.t + PASS / h.rate!; if (r.rows.find((x) => x.t >= top)?.phase === "inside") { seen.sails++; assert.ok(Math.min(...gate.map((t) => Math.abs(t - top))) < 0.12, `${top}`); } }
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet") assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath);
  }
  assert.ok(seen.creak >= 6 && seen.turn >= 4 && seen.smoke >= 12 && seen.burn >= 2 && seen.wet >= 4 && seen.gust >= 6 && seen.sails >= 12, JSON.stringify(seen));
  assert.ok(heard(2) > 0.95 && heard(SEES) < 0.3 && heard(40) < 0.02);
});
test("boot: three breaths, each higher, and a held one before every sneeze, and nothing of it is left when the nose is wiped or plugged", () => {
  for (const k of ["HELD", "FALL", "GULP", "POP", "STAND", "TOOT", "BLOW"] as const) assert.equal(bt[k], bootAct[k], k);
  assert.deepEqual(bt.BREATHS, [...bootAct.BREATHS]); for (const k of ["blow", "free", "fly", "land", "mice"] as const) assert.equal(bt.FAREWELL[k], bootAct.FAREWELL[k]);
  const seen = { sneezes: 0, falls: 0, hurt: 0 };
  for (const r of autumnRuns()) {
    for (const e of r.at("bossAttack")) {
      const from = r.at("bossSign").filter((x) => x.t < e.t).at(-1)!.t, len = e.t - from, part = (n: string) => r.of(n).filter((h) => h.group === "danger" && h.t >= from - 0.02 && h.t < e.t), breaths = part("bootBreath");
      seen.sneezes++; assert.equal(breaths.length, 3); breaths.forEach((h, i) => { is((h.t - from) / len, bt.BREATHS[i], 0.03, "breath"); if (i) assert.ok(h.rate! > breaths[i - 1].rate! && h.gain! > breaths[i - 1].gain!); });
      assert.equal(part("bootHeld").length, 1); assert.ok(breaths[2].t - from < len * BOOT_AIM, "the third breath is heard before the place is chosen"); assert.ok(e.t + WIND[0] - breaths[2].t > 0.9, "time to fly aside after the third breath");
    }
    for (const t of starts(r, (x) => x.act === "back" && x.b > bt.FALL)) { seen.falls++; assert.ok(nearest(r.of("bootThud"), t) < 0.05); }
    for (const t of starts(r, (x) => x.act === "hurt")) { seen.hurt++; assert.ok(nearest(r.of("bootGulp"), t + bt.GULP) < 0.05); assert.ok(nearest(r.of("bootCork"), t + bt.POP) < 0.05); }
  }
  assert.ok(seen.sneezes >= 8 && seen.falls > 12 && seen.hurt > 10, JSON.stringify(seen));
});
test("autumn: whoever flies to the mill gets an answer, and the cap creaks, but not as a danger", () => {
  const g = scene("arrive", "autumn"), top = millTop(autumn.place);
  g.run(30, () => { g.s.rocket.safe = 99; return g.s.phase === "planet" ? press({ tap: top }) : IDLE; }, () => g.when("ask").length > 0); g.run(0.3);
  assert.equal(g.when("ask").length, 1); assert.ok(g.of("nylon.69").filter((h) => h.group === "reward" && h.t >= g.when("ask")[0] - 0.02).length >= 4); assert.ok(g.of("capCreak").length >= 1);
});
test("autumn climb: a stream lifts with rising notes, and a puffball sneezes like the boss, but small", () => {
  const g = scene("climb", "autumn"), free = () => g.s.streams?.find((x) => x.from[1] > g.s.rocket.pos[1] - 2);
  g.run(45, () => { g.s.rocket.safe = 99; const x = free(); return x ? press({ touch: true, at: x.from }) : IDLE; }, () => g.s.phase !== "climb");
  assert.ok(g.when("stream").length > 0 && g.when("puff").length > 0, `${g.when("stream").length} ${g.when("puff").length}`);
  for (const t of g.when("stream")) assert.ok(nearest(g.of("windTurn"), t) < 0.02);
  for (const t of g.when("puff")) { assert.ok(nearest(g.of("bootSneeze"), t) < 0.02); assert.ok(g.of("bootBreath").some((h) => h.group === "world" && t - h.t > 0.2 && t - h.t < 1.5), "it breathes in first"); }
});
test("boot: a tickled nose is wiped, and a thing in the nose plugs it. The danger stops at once", () => {
  const g = scene("boss", "autumn"), b = g.s.boss!;
  g.run(20, () => { g.s.tank = 1; g.s.rocket.safe = 99; return b.act === "sniff" && b.t > 0.6 ? press({ water: true }) : IDLE; }, () => g.when("wipe").length > 0); g.run(2);
  assert.equal(g.when("wipe").length, 1); assert.ok(g.quiet.some((q) => q.name === "bootBreath" && Math.abs(q.t - g.when("wipe")[0]) < 0.05)); assert.ok(g.of("bootToot").length > 0);
  g.run(25, () => { g.s.rocket.safe = 99; g.s.slots[0] ??= { kind: "star", uses: 1 } as never; return b.act === "sniff" && b.t > b.len * 0.7 ? press({ slots: [true, false, false] }) : IDLE; }, () => g.when("plug").length > 0); g.run(3);
  assert.equal(g.when("plug").length, 1); const t = g.when("plug")[0]; assert.ok(nearest(g.of("bootPlug"), t) < 0.02); assert.ok(g.of("bootBack").some((h) => h.t > t && h.t < t + 1.8), "the sneeze goes the wrong way");
});

test("farm: the ground rumbles only while a fire runs, the right carrot shakes all the time until it pops, and every end has its own sound", () => {
  const seen = { dive: 0, wiggle: 0, pop: 0, drown: 0, surface: 0, harvest: 0, doors: 0 };
  for (const r of farmRuns()) {
    for (const [i, x] of r.rows.entries()) if (x.phase === "planet" || x.phase === "inside") { assert.equal((r.beds[i].digRun ?? 0) > 0, x.dug, `rumble at ${x.t}`); assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath); }
    const both = [["dive", "diveGasp"], ["pop", "carrotPop"], ["drown", "drownJet"], ["harvest", "harvest"]] as const;
    for (const [ev, name] of both) for (const e of r.at(ev)) { seen[ev]++; assert.ok(nearest(r.of(name), e.t) < 0.02, name); }
    assert.equal(r.of("drownJet").length, r.at("drown").length, "the great reward is only for the trap");
    for (const e of r.at("surface")) { seen.surface++; assert.ok(nearest(r.of("yoohoo"), e.t + 0) < 0.02); }
    for (const e of r.at("wiggle")) if (e.e.e === "wiggle") {
      const shakes = r.of("carrotShake").filter((h) => h.t >= e.t - 0.02); seen.wiggle++; assert.ok(Math.abs(shakes[0].t - e.t) < 0.05, "at once");
      const hole = e.e.hole, end = r.at("pop").find((x) => x.e.e === "pop" && x.e.hole === hole && x.t > e.t && x.t < e.t + 9); if (!end) continue;
      const mine = shakes.filter((h) => h.t < end.t); for (const [i, h] of mine.entries()) if (i) assert.ok(h.t - mine[i - 1].t < 0.7); assert.ok(mine.length >= 4, `${mine.length} shakes`); assert.ok(mine.at(-1)!.rate! > mine[0].rate!, "higher and higher");
    }
    for (const h of r.of("carrotShake")) { const x = r.rows[Math.round(h.t * 60)]; assert.ok(x.phase === "climb" || x.shaking.some((w) => w > 0) || r.rows[Math.max(0, Math.round(h.t * 60) - 1)].shaking.some((w) => w > 0), `no carrot shakes at ${h.t}`); }
    seen.doors += r.of("glassDoors").length; assert.equal(r.of("glassDoors").length, r.rows.some((x) => x.phase === "enter") ? 1 : 0);
  }
  assert.ok(seen.dive >= 20 && seen.wiggle >= 20 && seen.pop >= 20 && seen.drown >= 6 && seen.surface >= 4 && seen.harvest >= 6, JSON.stringify(seen));
});
test("farm: left is left and right is right, and a full hole rings when it can drown the fire", () => {
  const g = scene("arrive", "farm"); g.run(8, IDLE, () => g.s.phase === "planet"); const r = g.s.rocket, u = r.pos.map((x) => x / Math.hypot(...r.pos)), f = r.view!;
  const right = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], there = (k: number, a: number) => r.pos.map((x, i) => x + k * right[i] + a * f[i]) as V3;
  assert.ok(sideOf(g.s, there(6, 6)) > 0.6); assert.ok(sideOf(g.s, there(-6, 6)) < -0.6); assert.ok(Math.abs(sideOf(g.s, there(0, 6))) < 0.05);
  assert.ok(heardDig(9) > 0.9 && heardDig(17) > 0.6 && heardDig(45) < 0.05);
  // Water in the nearest hole.
  const def = farm.place, hole = 1, pos = holePos(def, hole); let rang = -1;
  g.run(20, () => { r.safe = 99; g.s.tank = 1; return press({ tap: g.s.goal ? undefined : pos, water: true }); }, () => { if (rang < 0 && g.s.holes![hole].wet > DROWNS_AT) rang = g.clock.t; return rang >= 0 && g.clock.t > rang + 0.2; });
  assert.ok(rang > 0, "the hole is full"); assert.ok(g.of("bell.86").some((h) => Math.abs(h.t - rang) < 0.1)); assert.ok(g.of("glug").length > 0);
});
test("farm climb: the ball with the good thing shakes on its own side", () => {
  const g = scene("climb", "farm"), sides = new Map<number, number>();
  g.run(45, () => { g.s.rocket.safe = 99; for (const t of g.s.things) if (t.kind === "sprout" && t.alert > 0 && t.alert < 1) sides.set(g.clock.t, t.pos[0] - g.s.rocket.pos[0]); return IDLE; }, () => g.s.phase !== "climb");
  const shakes = g.of("carrotShake"); assert.ok(shakes.length >= 8, `${shakes.length}`); assert.ok(g.when("pop").length >= 2);
  let sure = 0; for (const h of shakes) { const x = [...sides].reduce((a, b) => (Math.abs(b[0] - h.t) < Math.abs(a[0] - h.t) ? b : a)); if (Math.abs(x[0] - h.t) < 0.1 && Math.abs(x[1]) > 1) { sure++; assert.equal(Math.sign(h.pan!), Math.sign(x[1])); } } assert.ok(sure >= 4, `${sure}`);
});
test("pot: ting comes when the rings stand still, three plops land where the eye sees them, its free fire is heard, and the soup boils only while it is open", () => {
  for (const k of ["LAUNCH", "DROP", "LIGHT", "SPLASH", "GULP", "BURP", "WHISTLE", "LOCK"] as const) assert.equal(pt[k], potAct[k], k); assert.equal(pt.CAP, potAct.CAP); assert.equal(pt.LOCK, POT_AIM);
  for (const k of ["hat", "come", "stir", "pour", "taste", "proud", "dance"] as const) assert.equal(pt.FAREWELL[k], potAct.FAREWELL[k]);
  for (const act of ["toss", "idle", "sign", "cold"]) for (const b of [0.1, 0.5]) for (const cover of [0, 1]) for (const after of [0, 1]) { const x = { act, t: b, v: { cover, after } } as never; assert.equal(pt.fireFree(x), fireFree(x)); }
  const seen = { tosses: 0, cold: 0, open: 0, hurt: 0, fire: 0 };
  for (const r of farmRuns()) {
    for (const t of starts(r, (x) => x.act === "toss" && x.phase === "boss")) { seen.tosses++; for (const at of LANDS) assert.ok(nearest(r.of("dumpling"), t + at) < 0.05); assert.ok(nearest(r.of("potClap"), t + pt.BACK) < 0.05); }
    for (const e of r.at("cold")) { seen.cold++; assert.ok(nearest(r.of("potCold"), e.t) < 0.02); assert.ok(nearest(r.of("potChatter"), e.t + 0.9) < 0.05); }
    for (const t of starts(r, (x) => x.act === "hurt")) { seen.hurt++; for (const [n, at] of [["potSplash", pt.SPLASH], ["potGulp", pt.GULP], ["potBurp", pt.BURP]] as const) assert.ok(nearest(r.of(n), t + at) < 0.05, n); }
    for (const [i, x] of r.rows.entries()) { if (x.act === "open" && x.b > 0.6 && x.b < x.len - 1.2 && x.phase === "boss") { seen.open++; assert.ok(r.beds[i].soup > 0); } else if (x.act !== "open") assert.ok(!r.beds[i].soup, x.act); if (r.beds[i].potFire > 0) { seen.fire++; assert.ok(x.act === "toss" || x.act === "idle"); } }
  }
  assert.ok(seen.tosses >= 12 && seen.cold >= 12 && seen.hurt >= 24 && seen.open > 100 && seen.fire > 500, JSON.stringify(seen));
});
test("pot: whoever holds the button while it squats hears it sit down on its fire", () => {
  const g = scene("boss", "farm"), b = g.s.boss!;
  g.run(20, () => { g.s.tank = 1; g.s.rocket.safe = 99; return press({ water: b.act === "sign" }); }, () => g.when("cover").length > 0); g.run(1);
  assert.equal(g.when("cover").length, 1); assert.ok(nearest(g.of("potSit"), g.when("cover")[0]) < 0.02); assert.equal(g.of("potCold").length, 0); assert.ok(!g.beds.potFire);
});

test("race: red and green are two different words, only the newest one is said, and the ring ticks quicker while it runs down", () => {
  const seen = { red: 0, green: 0, kept: 0, ticks: 0 };
  for (const r of raceRuns()) {
    for (const e of r.at("signalRed")) { seen.red++; const h = r.of("signalRed").find((x) => Math.abs(x.t - e.t) < 0.02); assert.ok(h && h.group === "danger" && h.gain! >= 0.8, `red at ${e.t}`); }
    assert.equal(r.of("signalRed").length, r.at("signalRed").length);
    for (const e of r.at("signalGreen")) { const other = r.at("signalRed").some((x) => Math.abs(x.t - e.t) < 0.01), heard = nearest(r.of("signalGreen"), e.t) < 0.02; if (other) { seen.kept++; assert.ok(!heard, "two words at once"); } else { seen.green++; assert.ok(heard, `green at ${e.t}`); } }
    seen.ticks += r.of("signalTick").length; assert.ok(r.of("signalTick").every((h) => h.group === "action"));
  }
  assert.ok(seen.red >= 30 && seen.green >= 15 && seen.ticks > 100, JSON.stringify(seen));
});
test("race: a car is heard before it is here, higher when it comes and lower when it goes, and from its own side", () => {
  assert.ok(nearCar(5) > 0.9 && nearCar(35) < 0.06 && nearLight(12) > 0.9);
  const g = scene("arrive", "race"); g.run(8, IDLE, () => g.s.phase === "planet");
  const rates: { comes: number; rate: number }[] = [], beds: Record<string, [number, number, number, number]> = {}, voices = { now: 0, play: () => null, stop() {}, hush() {}, duck() {}, quiet() {}, bed: (n: string, _g: string, level: number, rate: number, _c: number, key = n, pan = 0) => { beds[key] = [level, rate, pan, 0]; } };
  const all = new Beds(voices as unknown as Voices, { tone: () => 72, step: () => 60, key: 0, change() {} } as unknown as Player), was = new Map<number, number>(); let sides = 0, loud = 0;
  const beside = roadAt(race.place, race.place.track!.lights[0] - 8).pos; let asked = false; // it waits beside the road, away from the light
  g.run(45, () => { const first = !asked; asked = true; return first ? press({ tap: beside }) : IDLE; }, () => {
    g.s.rocket.safe = 99; all.update(g.s, STEP, race, null);
    for (const c of g.s.cars!) { const f = g.s.fires.find((x) => x.id === c.id)!, d = Math.hypot(...f.pos.map((x, i) => x - g.s.rocket.pos[i])), [level, rate, pan] = beds[`car${c.id}`], side = sideOf(g.s, f.pos); if (was.has(c.id) && c.brake === 0 && c.speed > 5) rates.push({ comes: (was.get(c.id)! - d) / STEP, rate: rate / (1 + 0.05 * (c.id % 3)) }); was.set(c.id, d); if (Math.abs(side) > 0.3) { sides++; assert.equal(Math.sign(pan), Math.sign(side)); } if (d < 8) { loud++; assert.ok(level > 0.55); } if (d > 40) assert.ok(level < 0.1); }
    return false;
  });
  const mean = (f: (x: { comes: number; rate: number }) => boolean) => { const l = rates.filter(f); assert.ok(l.length > 20); return l.reduce((n, x) => n + x.rate, 0) / l.length; };
  assert.ok(mean((x) => x.comes > 3) > mean((x) => x.comes < -3) + 5 * DOPPLER, "it comes higher than it goes"); assert.ok(sides > 100 && loud > 10, `${sides} ${loud}`);
});
test("race: brakes, a friendly miss, a saved car that honks, the garage, the tanker with its two reds, and the lemonade", () => {
  const seen = { brake: 0, by: 0, saved: 0, smoke: 0, loop: 0 };
  for (const r of raceRuns()) {
    for (const e of r.at("brake")) if (nearest(r.of("carBrake"), e.t) < 0.02 || nearest(r.of("truckHiss"), e.t) < 0.02) seen.brake++;
    for (const e of r.at("through")) if (nearest(r.of("carBy"), e.t) < 0.02) seen.by++;
    for (const e of r.at("fireOut")) if (e.phase === "planet" && e.t < r.at("gate")[0].t) { seen.saved++; assert.ok(r.of("carHonk").filter((h) => h.group === "reward" && h.t === e.t).length === 2 || r.of("carHonk").filter((h) => h.group === "reward" && Math.abs(h.t - e.t) < 0.02).length === 2); }
    for (const [ev, name] of [["gate", "pitGate"], ["tanker", "truckHorn"], ["slowed", "truckHiss"], ["lemon", "lemon"]] as const) { assert.equal(r.at(ev).length, 1, ev); assert.ok(nearest(r.of(name), r.at(ev)[0].t) < 0.02, name); }
    for (const e of r.at("looping")) { seen.loop++; assert.ok(nearest(r.of("loopRise"), e.t) < 0.02); }
    assert.deepEqual(r.tunes.filter((x) => x.t < r.at("lemon")[0].t + 0.05).map((x) => x.id), ["inside", null], "the tanker brings its own music, and the lemonade ends it");
    // The garage puffs only while the hidden fire waits in it, and it is no cave.
    const gate = r.at("gate")[0].t; for (const [i, x] of r.rows.entries()) { assert.ok(!r.beds[i].caveRumble && !r.beds[i].caveBreath); if (r.beds[i].pitSmoke > 0) { seen.smoke++; assert.ok(x.phase === "planet" && x.t <= gate + 0.02); } }
    assert.equal(r.of("lastOut").length, 0);
  }
  assert.ok(seen.brake >= 30 && seen.by >= 20 && seen.saved === 18 && seen.smoke > 600 && seen.loop >= 4, JSON.stringify(seen));
});
test("race climb: the floating light says red, and the whole row brakes once", () => {
  const g = scene("climb", "race"), lamp = () => g.s.things.find((t) => t.kind === "signal" && !t.lit && Math.abs(t.pos[1] - g.s.rocket.pos[1]) < 14);
  g.run(45, () => { g.s.rocket.safe = 99; const t = lamp(); return t ? press({ tap: t.pos }) : IDLE; }, () => g.s.phase !== "climb");
  assert.ok(g.when("signalRed").length >= 1); for (const t of g.when("signalRed")) assert.ok(nearest(g.of("signalRed"), t) < 0.02);
  assert.ok(g.of("carBrake").length >= 1 && g.of("carBrake").length <= g.when("signalRed").length, `${g.of("carBrake").length}`);
});
test("light: yellow, red and green sound with their acts, and in red everybody holds the breath", () => {
  assert.equal(lt.SHOT, lightAct.SHOT); assert.deepEqual(lt.HICS, [...lightAct.HICS]); for (const k of ["kids", "see", "yellow", "car", "stop", "green", "there", "proud"] as const) assert.equal(lt.CROSS[k], lightAct.CROSS[k], k);
  const seen = { green: 0, dazed: 0, mirror: 0, hics: 0 };
  for (const r of raceRuns()) {
    for (const t of starts(r, (x) => x.act === "green")) { seen.green++; assert.ok(nearest(r.of("lightGo"), t + 0.05) < 0.03); assert.ok(r.of("bell.86").some((h) => Math.abs(h.t - t - 0.05) < 0.03), "now!"); }
    for (const t of starts(r, (x) => x.act === "red")) assert.ok(!r.hits.some((h) => (h.group === "boss" || h.group === "danger") && h.t > t + 0.02 && h.t < t + 0.8 && h.name !== "hurt" && h.name !== "lightPhoto"), `somebody talks in red at ${t}`);
    for (const e of r.at("mirror")) { seen.mirror++; assert.ok(nearest(r.of("lightMirror"), e.t) < 0.02); }
    for (const t of starts(r, (x) => x.act === "dazed")) { seen.dazed++; assert.ok(nearest(r.of("lightDizzy"), t + 0.15) < 0.03); }
    for (const t of starts(r, (x) => x.act === "hurt")) for (const at of lt.HICS) { seen.hics++; assert.ok(nearest(r.of("lightHic"), t + at) < 0.03); }
  }
  assert.ok(seen.green >= 10 && seen.dazed >= 10 && seen.mirror >= 10 && seen.hics >= 60, JSON.stringify(seen));
});
test("light: whoever moves in red gets a photo, and no green", () => {
  const g = scene("boss", "race"), b = g.s.boss!, ducks: { group: string; db: number; act: string }[] = [];
  g.run(20, () => { g.s.tank = 1; return press({ water: b.act === "red" && b.t > 1 }); }, () => g.when("caught").length > 0); g.run(0.3);
  assert.equal(g.when("caught").length, 1); assert.ok(nearest(g.of("lightPhoto"), g.when("caught")[0]) < 0.02); assert.equal(g.of("lightGo").filter((h) => h.t > g.when("caught")[0]).length, 0);
  // The breath is held to the end of the act: the music asks for silence again and again.
  const live = lt.light.live!({ now: 0, play: () => null, bed() {}, stop() {}, quiet() {}, duck: (group: string, db: number) => ducks.push({ group, db, act: b.act }) } as unknown as Voices, { step: () => 60, tone: () => 72, key: 0, change() {} } as unknown as Player);
  Object.assign(b, { act: "red", t: 0, len: 2.6 }); for (let i = 0; i < 150; i++) { b.t = i * STEP; live.step(g.s, STEP, i * STEP); }
  assert.ok(ducks.filter((d) => d.group === "music" && d.db >= 30).length >= 15);
});

test("the copies of the rules in the sound of the glove and of the party are right", () => {
  assert.deepEqual(gv.STRIKE, [...gloveAct.STRIKE]); for (const real of [0, 1]) assert.equal(gv.secondAt(real), gloveAct.secondAt(real));
  for (const k of Object.keys(gv.FIVE) as (keyof typeof gv.FIVE)[]) assert.equal(gv.FIVE[k], gloveAct.FIVE[k], k);
  assert.deepEqual(RED, { from: joke.RED.from, to: joke.RED.to });
  for (const [i, j] of JOKES.entries()) { const real = Object.entries(joke.JOKES)[i]; assert.equal(real[0], j.id); assert.equal(real[1].len, j.len); assert.equal(real[1].hit, j.hit); }
});
test("tree: the real ball trembles from its own side, the pictures are silent, and a wrong ball laughs", () => {
  const seen = { signs: 0, right: 0, wrong: 0, rings: 0, washed: 0, drops: 0 };
  for (const r of treeRuns()) {
    const signs = r.at("sign"), found = r.at("lid").find((e) => e.e.e === "lid" && e.e.who < 0);
    if (signs.length) { const i = r.rows.findIndex((x) => x.t > signs[0].t + 0.1); assert.ok(r.beds[i].glassFire > 0, "the first sign has no sound"); seen.signs++; }
    for (const e of r.at("lid")) if (e.e.e === "lid") { const laughs = r.of("glassLaugh").some((h) => Math.abs(h.t - e.t) < 0.02); if (e.e.who < 0) { seen.right++; assert.ok(!laughs && nearest(r.of("glassHiss"), e.t) < 0.02); } else { seen.wrong++; assert.ok(laughs); } }
    if (found) for (const [i, x] of r.rows.entries()) if (x.phase === "planet" && x.t > found.t + 0.05) assert.ok(!r.beds[i].glassFire, "it is still trembling");
    for (const e of r.at("mirrorRing")) { seen.rings++; assert.ok(nearest(r.of("glassRing"), e.t) < 0.02); }
    for (const e of r.at("mirrorWet")) { seen.washed++; assert.ok(nearest(r.of("glassWet"), e.t) < 0.02); }
    seen.drops += r.of("snowDrop").length;
    assert.equal(r.at("flower").length, r.of("flower").filter((h) => h.group === "reward").length);
    for (const b of r.beds) assert.ok(!b.caveRumble && !b.caveBreath);
  }
  assert.ok(seen.signs === 6 && seen.right === 6 && seen.rings + seen.washed >= 6, JSON.stringify(seen));
  // The players never open a wrong one. A child does.
  const x = ear(treeBank, gloveBank), s = runOf("tree", "strong", 1).s; x.hear(s, [], tree, null); x.hear(s, [{ e: "lid", lid: 1, who: 2, pos: [0, 14, 0] } as Ev, { e: "ball", right: false, pos: [0, 14, 0] } as Ev], tree, null);
  assert.equal(x.of("glassLaugh").length, 2); assert.equal(x.of("glassRing").length, 2); assert.equal(x.of("glassHiss").length, 0);
});
test("tree: with closed eyes one can point to the ball that trembles", () => {
  const g = scene("arrive", "tree"); g.run(8, IDLE, () => g.s.phase === "planet");
  const q = g.s.lids!; q.signs = 3; let sides = 0;
  for (let i = 0; i < 5; i++) if (i !== q.hot) assert.ok(Math.hypot(...lidOf(tree.place, i).pos.map((x, k) => x - lidOf(tree.place, q.hot).pos[k])) > 1);
  for (const x of [-6, 6]) {
    const pans: number[] = [], p = lidOf(tree.place, q.hot).pos, s = { ...g.s, rocket: { ...g.s.rocket, pos: [p[0] + x, p[1], p[2]] as V3 } };
    const live = tree.live!({ now: 0, play: () => null, stop() {}, hush() {}, duck() {}, quiet() {}, bed: (n: string, _g: string, level: number, _r: number, _c: number, _k: string, pan: number) => { if (n === "glassFire" && level > 0.4) pans.push(pan); } } as unknown as Voices, { step: () => 60, tone: () => 72, key: 0, change() {} } as unknown as Player);
    live.step(s, STEP, 9); assert.equal(pans.length, 1); if (Math.abs(sideOf(s, p)) > 0.1) { sides++; assert.equal(Math.sign(pans[0]), Math.sign(sideOf(s, p))); }
  }
  assert.ok(sides > 0);
});
test("glove: each sign has its own call, again and again, and the true one of two comes with a bell", () => {
  const seen = { signs: 0, two: 0, stuck: 0, open: 0, hits: 0 };
  for (const r of treeRuns()) {
    for (const t of starts(r, (x) => x.act === "sign")) {
      const row = r.rows.find((x) => x.t === t)!, own = gv.SIGNS[row.v.sign], end = t + row.len;
      const calls = r.hits.filter((h) => gv.SIGNS.includes(h.name) && h.name && h.t >= t && h.t < end - 0.1); if (r.rows.find((x) => x.t > end - 0.15)?.act !== "sign") continue;
      seen.signs++; assert.ok(calls.length >= 2, `${own} calls ${calls.length} times`); assert.ok(calls.every((h) => h.name === own && h.group === "danger"));
    }
    for (const t of starts(r, (x) => x.act === "signs")) {
      const all = r.rows.filter((x) => x.t >= t && x.t < t + x.len && x.act === "signs"), v = all.at(-1)!.v; if (all.at(-1)!.b < all[0].len - 0.1) continue;
      seen.two++; const dings = r.of("gloveDing").filter((h) => h.t >= t && h.t <= all.at(-1)!.t); assert.equal(dings.length, 1, "one bell");
      const real = gv.SIGNS[v.real > 0.5 ? v.b : v.a], calls = r.hits.filter((h) => gv.SIGNS.includes(h.name) && h.t >= t && h.t <= all.at(-1)!.t);
      for (const h of calls) assert.equal(h.name === real, (h.gain ?? 1) > 0.6, "the false one is quiet");
    }
    for (const e of r.at("stuck")) { seen.stuck++; assert.ok(nearest(r.of("gloveStuck"), e.t) < 0.02); }
    for (const t of starts(r, (x) => x.act === "open")) { seen.open++; assert.ok(r.of("bell.86").some((h) => Math.abs(h.t - t - 0.07) < 0.05), "now!"); }
    seen.hits += r.of("gloveFist").length + r.of("gloveFlat").length + r.of("gloveSnip").length;
  }
  assert.ok(seen.signs >= 12 && seen.two >= 4 && seen.open >= 12 && seen.hits >= 8, JSON.stringify(seen));
});
test("the high five: nobody speaks before it, and then it is there on its frame, once", () => {
  let slaps = 0, stars = 0;
  for (const r of treeRuns()) {
    for (const e of r.at("slap")) {
      slaps++; assert.equal(r.of("highFive").length, 1); assert.ok(nearest(r.of("highFive"), e.t) < 0.02);
      assert.ok(!r.hits.some((h) => (h.group === "danger" || h.group === "boss") && h.t > e.t - 1.1 && h.t < e.t - 0.02), "somebody speaks in the silence");
    }
    for (const e of r.at("starOn")) { stars++; assert.ok(r.of("bell.86").some((h) => h.t < e.t && h.t > e.t - 0.3)); assert.ok(r.tunes.some((x) => x.id === "win" && Math.abs(x.t - e.t) < 0.02)); }
  }
  assert.ok(slaps >= 3 && stars >= 3, `${slaps} ${stars}`);
});
test("party: each friend says hello once when it arrives, and nobody else in between", () => {
  for (const r of treeRuns()) {
    const from = r.at("party")[0].t, names = ["reed.55", "honk.60", "diva.70", "hosehorn.58", "ivory.82", "bassoon.48", "organ.72", "kazoo.70", "wah.70", "beep.76", "strum.52"];
    const first = names.map((n) => r.of(n).filter((h) => h.group === "reward" && h.t > from)); for (const [i, h] of first.entries()) assert.equal(h.length, 2, names[i]);
    for (let i = 1; i < 11; i++) is(first[i][0].t - first[i - 1][0].t, 0.5, 0.05, names[i]);
  }
});
test("party: a joke plays once however often one taps, and at red everybody holds the breath", () => {
  let names: string[] = []; const ducks: { group: string; db: number; now: number }[] = [], v = { now: 0, play: (n: string) => { names.push(n); return null; }, stop() {}, hush() {}, quiet() {}, bed() {}, duck: (group: string, db: number) => ducks.push({ group, db, now: v.now }) };
  const player = { step: (n: number) => 72 + n, tone: (m: number) => m, key: 2, change() {} } as unknown as Player, l = tree.live!(v as unknown as Voices, player), s = runOf("tree", "strong", 1).s, pos: V3 = [0, 14, 0];
  const go = (sec: number, tap: number[]) => { for (let i = 0; i * STEP < sec; i++) { for (const f of tap) if (i % 20 === 0) l.event!({ e: "friend", friend: f, pos } as Ev, s); l.step(s, STEP, v.now); v.now += STEP; } };
  go(3, [5]); assert.equal(names.filter((n) => n === "clockRing").length, 2); go(2, []); names = [];
  go(0.7, [9]); names = []; go(1.5, [0, 3, 9]); assert.deepEqual(names, [], "somebody moves at red"); go(1, []); assert.ok((names as string[]).includes("lightGo"));
  assert.ok(ducks.filter((d) => d.group === "music" && d.db >= 50).length >= 14);
  // Every joke has its sound at its best moment.
  for (const [i, j] of JOKES.entries()) { const at: number[] = []; for (let t = 0; t < j.len; t += STEP) playJoke(i as 0, t, t + STEP, { ...v, play: () => { at.push(t); return null; } } as unknown as Voices, player, 0); assert.ok(Math.min(...at.map((t) => Math.abs(t - j.hit))) < 0.2, `${j.id} is silent at ${j.hit}`); assert.ok(Math.max(...at) < j.len); }
});
test("party: all play when the last friend is there, and then the band changes with every block, so it does not tire", () => {
  const m = { ...calm(), party: 1, friends: 4 }; turnOf(0, 12, m); m.friends = 11;
  const at = (bar: number) => Array.from({ length: 11 }, (_, i) => i).filter((i) => turnOf(i, bar, m)).join();
  assert.equal(at(14).split(",").length, 11);
  const blocks = Array.from({ length: 17 }, (_, i) => at(32 + 8 * i)), few = blocks.filter((b) => b.split(",").length < 11);
  assert.ok(few.every((b) => b.split(",").length === 5)); assert.ok(new Set(few).size >= 9, `${new Set(few).size} bands`); for (let i = 1; i < blocks.length; i++) assert.notEqual(blocks[i], blocks[i - 1]);
  for (let i = 0; i < 11; i++) assert.ok(few.some((b) => b.split(",").includes(`${i}`)), `friend ${i} never plays again`);
});

test("race: the horn of the tanker says that it still comes. It is never the long horn of the garage, and never an alarm", () => {
  let tanker = 0, all = 0;
  for (const r of raceRuns()) for (const e of r.at("honk")) if (e.e.e === "honk") {
    all++; const id = e.e.id, now = r.hits.filter((h) => Math.abs(h.t - e.t) < 0.02), horns = now.filter((h) => h.name === "truckHorn" && h.cut !== 750), big = r.s.tanker?.id === id && e.t > r.at("tanker")[0].t;
    if (!big) { assert.equal(horns.length, 0); assert.ok(now.some((h) => h.name === "carHonk")); continue; }
    tanker++; assert.equal(horns.length, 2); assert.ok(horns.every((h) => h.group === "action" && h.length! < 0.5 && (h.gain ?? 1) >= 0.7)); assert.ok(horns[1].rate! > horns[0].rate!, "it goes up");
  }
  for (const r of raceRuns()) assert.equal(r.of("truckHorn").filter((h) => h.group === "danger").length, 1);
  assert.ok(tanker >= 3 && all > tanker, `${tanker} of ${all}`);
});
test("tree climb: the puffball and the buoy, guests from other planets, are not silent", () => {
  const x = ear(treeBank, gloveBank), g = scene("climb", "tree"); x.hear(g.s, [], tree, null); x.hear(g.s, [{ e: "puff", pos: g.s.rocket.pos } as Ev], tree, null); x.hear(g.s, [{ e: "beam", pos: g.s.rocket.pos } as Ev], tree, null);
  assert.equal(x.of("bootSneeze").length, 1); assert.equal(x.of("carol.76").length, 4);
});
