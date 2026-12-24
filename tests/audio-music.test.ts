// The scores and the player, on a fake sound clock: right notes, changes on the beat, silence where it is meant.
import assert from "node:assert/strict";
import { test } from "node:test";
import { egg as eggBank } from "../src/audio/banks/egg.ts";
import { game } from "../src/audio/banks/game.ts";
import { music } from "../src/audio/banks/music.ts";
import { green as greenBank } from "../src/audio/banks/green.ts";
import { hose as hoseBank } from "../src/audio/banks/hose.ts";
import { clock as clockBank } from "../src/audio/banks/clock.ts";
import { honey as honeyBank } from "../src/audio/banks/honey.ts";
import { orange as orangeBank } from "../src/audio/banks/orange.ts";
import { teeth as teethBank } from "../src/audio/banks/teeth.ts";
import { red as redBank } from "../src/audio/banks/red.ts";
import { unicorn as unicornBank } from "../src/audio/banks/unicorn.ts";
import { ice as iceBank } from "../src/audio/banks/ice.ts";
import { letters as lettersBank } from "../src/audio/banks/letters.ts";
import { egg } from "../src/audio/bosses/egg.ts";
import { letters } from "../src/audio/bosses/letters.ts";
import { unicorn } from "../src/audio/bosses/unicorn.ts";
import { ice } from "../src/audio/places/ice.ts";
import { hose } from "../src/audio/bosses/hose.ts";
import { clock } from "../src/audio/bosses/clock.ts";
import { honey } from "../src/audio/places/honey.ts";
import { teeth } from "../src/audio/bosses/teeth.ts";
import { green } from "../src/audio/places/green.ts";
import { tree as treeBank } from "../src/audio/banks/tree.ts";
import { glove as gloveBank } from "../src/audio/banks/glove.ts";
import { glove } from "../src/audio/bosses/glove.ts";
import { tree } from "../src/audio/places/tree.ts";
import { light as lightBank } from "../src/audio/banks/light.ts";
import { race as raceBank } from "../src/audio/banks/race.ts";
import { light } from "../src/audio/bosses/light.ts";
import { race } from "../src/audio/places/race.ts";
import { farm as farmBank } from "../src/audio/banks/farm.ts";
import { pot as potBank } from "../src/audio/banks/pot.ts";
import { pot } from "../src/audio/bosses/pot.ts";
import { farm } from "../src/audio/places/farm.ts";
import { autumn as autumnBank } from "../src/audio/banks/autumn.ts";
import { boot as bootBank } from "../src/audio/banks/boot.ts";
import { boot } from "../src/audio/bosses/boot.ts";
import { autumn } from "../src/audio/places/autumn.ts";
import { sea as seaBank } from "../src/audio/banks/sea.ts";
import { umbrella as umbrellaBank } from "../src/audio/banks/umbrella.ts";
import { umbrella } from "../src/audio/bosses/umbrella.ts";
import { sea } from "../src/audio/places/sea.ts";
import { orange } from "../src/audio/places/orange.ts";
import { red } from "../src/audio/places/red.ts";
import type { Mixer } from "../src/audio/mixer.ts";
import { celebration, climb, loss, title, win } from "../src/audio/music/pieces.ts";
import { Player } from "../src/audio/music/player.ts";
import type { Score } from "../src/audio/music/score.ts";
import type { Play, Voices } from "../src/audio/voices.ts";
import { pink } from "../src/audio/places/pink.ts";

const SCORES: Score[] = [title, climb, win, loss, celebration, pink.planet, pink.inside, egg.music, ice.planet, ice.inside, ice.party!, letters.music, red.planet, red.inside, red.party!, unicorn.music,
  green.planet, green.inside, green.party!, hose.music, orange.planet, orange.inside, orange.party!, teeth.music, honey.planet, honey.inside, honey.party!, clock.music, sea.planet, sea.inside, sea.party!, umbrella.music, autumn.planet, autumn.inside, autumn.party!, boot.music, farm.planet, farm.inside, farm.party!, pot.music, race.planet, race.inside, race.party!, light.music, tree.planet, tree.inside, tree.party!, glove.music];
const sounds = { ...game.sounds, ...music.sounds, ...eggBank.sounds, ...iceBank.sounds, ...lettersBank.sounds, ...redBank.sounds, ...unicornBank.sounds, ...greenBank.sounds, ...hoseBank.sounds, ...orangeBank.sounds, ...teethBank.sounds, ...honeyBank.sounds, ...clockBank.sounds, ...seaBank.sounds, ...umbrellaBank.sounds, ...autumnBank.sounds, ...bootBank.sounds, ...farmBank.sounds, ...potBank.sounds, ...raceBank.sounds, ...lightBank.sounds, ...treeBank.sounds, ...gloveBank.sounds };
type Hit = Play & { name: string };

function stage() {
  const hits: Hit[] = [];
  const param = { value: 1, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  const ctx = { currentTime: 0, createGain: () => ({ gain: param, connect() {} }) };
  const voices = {
    play: (name: string, p: Play) => { assert.ok(sounds[name], `no sound ${name}`); hits.push({ name, ...p }); return null; },
    find: (name: string) => (sounds[name] ? { sound: sounds[name], from: null } : null),
    zones: (inst: string) => Object.keys(sounds).filter((k) => k.startsWith(`${inst}.`)).map((k) => Number(k.slice(inst.length + 1))),
  };
  let seed = 7;
  const player = new Player(ctx as unknown as BaseAudioContext, voices as unknown as Voices, { out: {} } as unknown as Mixer, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const run = (until: number) => { while (ctx.currentTime < until) { player.tick(0.1); ctx.currentTime += 0.025; } };
  return { hits, player, ctx, run };
}

test("tunes fill their phrases, and every instrument exists", () => {
  for (const s of SCORES) {
    for (const p of s.phrases) for (const [name, notes] of Object.entries(p.tunes ?? {})) for (const n of notes) {
      assert.ok(n.beat + n.len <= p.bars * 4 + 0.01, `${s.id}: ${name} ends at ${n.beat + n.len}`);
    }
    for (const l of s.layers) assert.ok(sounds[l.inst] || Object.keys(sounds).some((k) => k.startsWith(`${l.inst}.`)), `${s.id}: ${l.inst}`);
    for (const n of s.opening ?? []) assert.ok(s.phrases[n], `${s.id}: opening`);
  }
});

test("no note is stretched further than its instrument can bear", () => {
  const far = new Set<string>();
  for (const s of SCORES) for (const mood of [{ fires: 3, heat: 1, climb: 1, stage: 2, party: 1 }, { fires: 0, heat: 0, stage: -1, party: 0 }]) {
    const { hits, player, run } = stage();
    Object.assign(player.mood, mood);
    player.change(s, "now"); run(60);
    for (const h of hits) if (h.note !== undefined && Math.abs(h.note - sounds[h.name].note!) > 12) far.add(`${s.id}: ${h.name} plays ${h.note}`);
  }
  assert.deepEqual([...far], []);
});

test("a piece never repeats one phrase for ever", () => {
  for (const s of SCORES) if (!s.once) {
    const { player, hits, run } = stage();
    Object.assign(player.mood, { fires: 3, heat: 0.8, climb: 1, stage: 1, party: 1 });
    player.change(s, "now"); run(80);
    const bar = (4 * 60) / (typeof s.bpm === "number" ? s.bpm : s.bpm(player.mood)), seen = new Set<string>();
    for (let b = 0; b < 16; b++) seen.add(hits.filter((h) => h.note !== undefined && Math.floor((h.at! + 0.03) / (4 * bar)) === b).map((h) => `${h.name}${h.note}`).join());
    assert.ok(seen.size >= 4, `${s.id}: only ${seen.size} different phrases`);
  }
});

test("a change waits for the bar, and a gap is silent", () => {
  const { player, hits, ctx, run } = stage();
  player.change(climb, "now"); run(3.2);
  const bar = (4 * 60) / 124;
  player.change(celebration, "bar", 0.5);
  run(8);
  const first = hits.find((h) => h.name.startsWith("sleigh"))!.at!, start = 0.03;
  const bars = (first - 0.5 - start) / bar;
  assert.ok(Math.abs(bars - Math.round(bars)) < 0.02, `the new piece starts at bar ${bars}`);
  const old = hits.filter((h) => h.at! < first - 0.05).map((h) => h.at!);
  assert.ok(first - Math.max(...old) >= 0.45, "the gap has notes in it");
  assert.equal(player.playing, "celebration");
  player.change(null, "now"); run(ctx.currentTime + 0.3);
  const n = hits.length; run(ctx.currentTime + 2);
  assert.equal(hits.length, n);
  assert.equal(player.playing, null);
});

test("layers follow the mood: heat brings drums, the hiding fire takes them away", () => {
  const count = (heat: number, fires: number) => {
    const { player, hits, run } = stage(); Object.assign(player.mood, { heat, fires }); player.change(pink.planet, "now"); run(20);
    return { taiko: hits.filter((h) => h.name === "taiko").length, all: hits.length };
  };
  assert.equal(count(0.1, 3).taiko, 0);
  assert.ok(count(0.9, 3).taiko > 10);
  assert.ok(count(0, 0).all < count(0.1, 3).all / 2);
});

test("a stop of the page does not replay lost notes", () => {
  const { player, hits, ctx, run } = stage();
  player.change(climb, "now"); run(2);
  const n = hits.length; ctx.currentTime += 5; player.tick(0.1);
  assert.ok(hits.length - n < 25, `${hits.length - n} notes at once`);
});

test("tuned sounds stay in the key", () => {
  const { player, run } = stage();
  player.change(climb, "now"); run(3);
  for (let i = 0; i < 9; i++) assert.ok([2, 4, 6, 9, 11].includes(player.step(i) % 12), `step ${i}`);
  assert.ok(player.step(1) > player.step(0));
});
