/** Measurements in the browser, on the decoded files and on recordings of the real sound code. `lab` in the console of sound.html. */
import type { LevelState, PlaceId } from "../../contract.ts";
import { egg } from "../bosses/egg.ts";
import { celebration, climb, loss, title, win } from "../music/pieces.ts";
import type { Mood, Score } from "../music/score.ts";
import { LEAP_SIGN, LEAP_TIME } from "../../sim/tuning.ts";
import { pink } from "../places/pink.ts";
import { band, high, type Sig } from "../synth/dsp.ts";
import { integrated, momentary, truePeak } from "../synth/loudness.ts";
import { allBanks, record, type Take } from "./record.ts";
import { SCENES } from "./scenes.ts";
import { setOf } from "./sets.ts";

const RATE = 48000, r1 = (x: number) => Math.round(x * 10) / 10;
const part = (x: Sig, a: number, b: number) => x.slice(Math.round(a * RATE), Math.round(b * RATE)) as Sig;
const top = (x: Sig) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };

/** These begin from nothing on purpose. */
const SWELLS = new Set(["whoosh", "sweep", "power", "rise", "uniIntro", "perchLand", "uniOut", "teethBite", "teethOut", "clockStuck", "clockIntro", "sailPass", "bootFree", "gloveSwing"]);
/** The decoded files: every take is there, starts at once and without a click, and every loop closes. */
export async function files(id: PlaceId = "pink") {
  const bad: string[] = []; let bytes = 0, count = 0, shift = "";
  for (const { bank, buffer, shift: s } of await allBanks(id)) {
    bytes += buffer.length * 4; shift += `${bank.file} ${(s * 1000).toFixed(1)} ms  `;
    const x = buffer.getChannelData(0), n = buffer.sampleRate;
    for (const [name, sound] of Object.entries(bank.sounds)) for (const [at, seconds] of sound.takes) {
      count++;
      const a = Math.round((at + s) * n), b = Math.round((at + s + seconds) * n), y = x.subarray(a, b);
      let p = 0; for (const v of y) p = Math.max(p, Math.abs(v));
      if (p < 0.2) bad.push(`${name}: almost silent (${p.toFixed(2)})`);
      if (sound.loop) {
        // The end must lead into the start: its error is smaller than the steps that the loop makes anyway.
        let most = 0; for (let i = 1; i < y.length; i++) most = Math.max(most, Math.abs(y[i] - y[i - 1]));
        const jump = Math.abs(x[b - 1] - x[a - 1]) / most;
        if (jump > 0.2) bad.push(`${name}: seam ${jump.toFixed(1)}`);
      } else {
        if (Math.abs(x[a]) > 0.25 * p) bad.push(`${name}: start ${(Math.abs(x[a]) / p).toFixed(2)}`);
        if (Math.abs(x[b - 1]) > 0.03 * p) bad.push(`${name}: end ${(Math.abs(x[b - 1]) / p).toFixed(2)}`);
        let first = 0; while (first < y.length && Math.abs(y[first]) < 0.02 * p) first++;
        if (first / n > 0.06 && !SWELLS.has(name)) bad.push(`${name}: starts ${((first / n) * 1000).toFixed(0)} ms late`);
      }
    }
  }
  return { sounds: count, megabytes: r1(bytes / 1e6), shift, bad };
}

/** The music that belongs to one planet. */
const own = (id: PlaceId): [string, Score, Partial<Mood>][] => {
  const { place, boss } = setOf(id), party = place.party ?? celebration;
  return [["planet", place.planet, { fires: 3, heat: 0.2 }], ["planet hot", place.planet, { fires: 3, heat: 1 }], ["planet, fire hides", place.planet, {}], ["inside", place.inside, { fires: 1 }], ["boss shows itself", boss.music, { stage: -1 }], ["boss stage 1", boss.music, { stage: 0 }], ["boss stage 2", boss.music, { stage: 1 }], ["boss stage 3", boss.music, { stage: 2 }], ["presents", party, {}], ["celebration", party, { party: 1 }], ["gift", party, { party: 1, rest: true }]];
};
const MUSIC: [string, Score, Partial<Mood>][] = [
  ["title", title, {}], ["climb start", climb, {}], ["climb full", climb, { climb: 0.8 }], ["planet", pink.planet, { fires: 3, heat: 0.2 }], ["planet hot", pink.planet, { fires: 3, heat: 1 }], ["planet, fire hides", pink.planet, {}],
  ["inside", pink.inside, { fires: 1 }], ["egg shows itself", egg.music, { stage: -1 }], ["egg stage 1", egg.music, { stage: 0 }], ["egg stage 2", egg.music, { stage: 1 }], ["egg stage 3", egg.music, { stage: 2 }],
  ["win", win, {}], ["loss", loss, {}], ["presents", celebration, {}], ["celebration", celebration, { party: 1 }], ["gift", celebration, { party: 1, rest: true }],
];
const gaps = (x: Sig) => { let longest = 0, run = 0; for (let i = 0; i < x.length; i += 480) { let p = 0; for (let k = i; k < Math.min(x.length, i + 480); k++) p = Math.max(p, Math.abs(x[k])); run = p < 0.0015 ? run + 0.01 : 0; longest = Math.max(longest, run); } return longest; };

/** Every state of the music for itself. */
export async function tunes(id: PlaceId = "pink") {
  const rows = [];
  for (const [name, score, mood] of id === "pink" ? MUSIC : own(id)) {
    const s = score.once ? 4 : 24;
    const t = await record(null, s, (d, at) => { if (at === 0) { Object.assign(d.player.mood, mood); d.player.change(score, "now"); } }, true, id);
    const x = part(t.mix, 0.1, s), body = score.once ? part(x, 0, 2.4) : x;
    rows.push({ name, lufs: r1(integrated(x)), peak: r1(truePeak(x)), loss: r1(integrated(x) - integrated(high(high(x, 350), 350))), silence: r1(gaps(body)), voices: t.voices });
  }
  return rows;
}
/** Small scenes. */
export async function moments(names = Object.keys(SCENES).filter((n) => !n.includes("level"))) {
  const rows = [];
  for (const n of names) {
    const s = SCENES[n](), t = await record(s, s.seconds);
    rows.push({ name: n, lufs: r1(integrated(t.mix)), momentary: r1(momentary(t.mix)), peak: r1(truePeak(t.mix)), voices: t.voices, worst: r1(t.worst), usual: r1(t.usual) });
  }
  return rows;
}

/** Each danger sign against everything else at the same time, in the band where the sign is strongest. */
function signs(t: Take) {
  const rows: { at: number; what: string; hz: number; over: number }[] = [];
  const bed = t.music.map((v, i) => v + t.rest[i]) as Sig;
  for (const { t: at, e } of t.events) {
    if (e.e !== "bossSign") continue;
    const a = part(t.danger, at + 0.05, at + 0.85), b = part(bed, at + 0.05, at + 0.85);
    const all = [500, 800, 1250, 2000, 3150].map((hz) => { const p = (x: Sig) => { const y = band(x, hz, 1.6); let s = 0; for (const v of y) s += v * v; return 10 * Math.log10(s / y.length + 1e-12); }; return { hz, own: p(a), over: p(a) - p(b) }; });
    const best = all.reduce((x, y) => (y.own > x.own ? y : x));
    rows.push({ at: r1(at), what: e.what, hz: best.hz, over: r1(best.over) });
  }
  return rows;
}
const PHASES = ["launch", "climb", "arrive", "planet", "enter", "inside", "exit", "bossIntro", "boss", "bossOut", "presents", "gift", "won", "lost"];
let last: Take | null = null;
/** The busiest moment, or a whole level: loudness of each part, peaks, silence, the signs, and the cost of the code. */
export async function session(name = "whole level, by a scripted player", seconds?: number) {
  const s = SCENES[name](), len = seconds ?? s.seconds, t = (last = await record(s, len)), state: LevelState = s.state;
  const cuts = [{ phase: state.phase as string, at: 0 }, ...t.events.flatMap(({ t: at, e }) => (e.e === "phase" ? [{ phase: e.phase as string, at }] : []))];
  if (cuts.length > 1) cuts[0].phase = "launch";
  const parts = cuts.map((c, i) => ({ ...c, end: cuts[i + 1]?.at ?? len })).filter((c) => c.end - c.at > 0.5 && PHASES.includes(c.phase))
    .map((c) => { const x = part(t.mix, c.at, c.end); return { phase: c.phase, from: r1(c.at), seconds: r1(c.end - c.at), lufs: r1(integrated(x)), loudest: r1(momentary(x)), music: r1(integrated(part(t.music, c.at, c.end))), silence: r1(gaps(x)) }; });
  const small = high(high(t.mix, 350), 350);
  return { lufs: r1(integrated(t.mix)), peak: r1(truePeak(t.mix)), samplePeak: r1(20 * Math.log10(top(t.mix))), loss: r1(integrated(t.mix) - integrated(small)), voices: t.voices, worst: r1(t.worst), usual: r1(t.usual), parts, signs: signs(t) };
}

/** The breath, the flight and the landing: each against the water, the fires and the music of the same moment. In dB, in its strongest band. */
export async function cues() {
  const go = 1 + LEAP_SIGN, down = go + LEAP_TIME, len = 3.6 + LEAP_SIGN;
  const alone = await record(SCENES["a fire leaps"](), len), full = await record(SCENES["a fire leaps, with water and music"](), len);
  const power = (x: Sig, hz: number) => { const y = band(x, hz, 1.6); let s = 0; for (const v of y) s += v * v; return 10 * Math.log10(s / y.length + 1e-12); };
  const over = (a: number, b: number) => Math.max(...[315, 500, 800, 1250, 2000, 3150].map((hz) => power(part(alone.mix, a, b), hz) - power(part(full.mix, 0.3, 0.95), hz)));
  const loud = (t: Take, a: number, b: number) => r1(momentary(part(t.mix, a, b)));
  return { quiet: loud(alone, 0.2, 0.9), breath: loud(alone, go - 0.9, go - 0.05), flight: loud(alone, go + 0.05, down - 0.05), landing: loud(alone, down, down + 0.65), overWater: { breath: r1(over(go - 0.9, go - 0.05)), flight: r1(over(go + 0.05, down - 0.05)), landing: r1(over(down, down + 0.65)) }, peak: r1(truePeak(full.mix)) };
}

/** What a moment adds to the same moment without it: loudness, and where its energy lies (Hz), so that "ouch" and "well done" can never be mixed up. */
export async function feels(quiet = "the fight alone", names = ["the rocket is hurt", "the boss is hurt"], from = 1, to = 2) {
  const less = part((await record(SCENES[quiet](), to + 0.2)).mix, from, to), rows = [];
  const energy = (x: Sig, hz: number) => { let s = 0; for (const v of band(x, hz, 1.6)) s += v * v; return s / x.length; };
  for (const name of names) {
    const x = part((await record(SCENES[name](), to + 0.2)).mix, from, to), hz = [250, 400, 630, 1000, 1600, 2500, 4000];
    const e = hz.map((h) => energy(x, h)), all = e.reduce((a, b) => a + b);
    rows.push({ name, lufs: r1(momentary(x)), without: r1(momentary(less)), centre: Math.round(Math.exp(hz.reduce((s, h, i) => s + (Math.log(h) * e[i]) / all, 0))), over: r1(Math.max(...hz.map((h, i) => 10 * Math.log10(e[i] / (energy(less, h) + 1e-12))))) });
  }
  return rows;
}

/** What the code costs in its worst frame, several times: one run says more about the computer than about the game. */
export async function cost(runs = 7, name = "whole level, by a scripted player", seconds?: number) {
  const rows = [];
  for (let i = 0; i < runs; i++) { const s = SCENES[name](), t = await record(s, seconds ?? s.seconds); rows.push({ worst: r1(t.worst), at: r1(t.worstAt), usual: r1(t.usual) }); }
  return { middle: rows.map((r) => r.worst).sort((a, b) => a - b)[Math.floor(runs / 2)], rows };
}

/**
 * How well the breath of the sleeping animal is heard: the same level twice, once with a silent animal. In dB, in the best band.
 * `count`: the two notes and the snort, from 0.4 s before the turn until the flames are low. `breath`: the breath in itself.
 */
export async function breath(name = "red: whole level", seconds = 95) {
  const loud = await record(SCENES[name](), seconds), quiet = await record(SCENES[name](), seconds, undefined, true, undefined, ["snoreIn", "snoreOut", "snort", "chimes", "mallet.72"]);
  const s = SCENES[name](), rows: { at: number; phase: string; count: number; breath: number }[] = [];
  const power = (x: Sig, hz: number) => { let n = 0; for (const v of band(x, hz, 1.6)) n += v * v; return 10 * Math.log10(n / x.length + 1e-12); };
  const over = (a: number, b: number) => r1(Math.max(...[315, 500, 800, 1250, 2000, 3150].map((hz) => power(part(loud.mix, a, b), hz) - power(part(quiet.mix, a, b), hz))));
  for (let i = 0; i / 60 < seconds - 2; i++) for (const e of s.step(i / 60)) if (e.e === "breath" && e.into) rows.push({ at: r1(i / 60), phase: s.state.phase, count: over(i / 60 - 0.4, i / 60 + 0.35), breath: over(i / 60 + 0.4, i / 60 + 1.6) });
  return rows;
}

/** Sends the last recording, or a scene, to a small server on the desk, to look at it with other tools. */
export async function send(url: string, name?: string) {
  const t = name ? await record(SCENES[name](), SCENES[name]().seconds) : last!;
  const pcm = Int16Array.from(t.mix, (v) => Math.max(-1, Math.min(1, v)) * 32767);
  await fetch(url, { method: "POST", body: pcm.buffer });
  return pcm.length;
}
