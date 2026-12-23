// The recipes themselves, before any codec: no silence, no clicks, no seams, and enough above 350 Hz for a small speaker.
// TABLE=1 node --test tests/audio-sounds.test.ts prints the numbers of every sound.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BANKS, render } from "../src/audio/synth/all.ts";
import { high, peak, SR, type Sig } from "../src/audio/synth/dsp.ts";
import { momentary } from "../src/audio/synth/loudness.ts";

const twice = (x: Sig): Sig => { const o = new Float32Array(x.length * 2); o.set(x); o.set(x, x.length); return o; };
/** The biggest step between two samples near a place, against the usual big steps of the sound. */
function step(x: Sig, at: number): number {
  let here = 0, usual = 0, n = 0;
  for (let i = 1; i < x.length; i++) { const d = Math.abs(x[i] - x[i - 1]); usual += d * d; n++; if (Math.abs(i - at) <= 1) here = Math.max(here, d); }
  return here / Math.sqrt(usual / n);
}

for (const [bank, { recipes }] of Object.entries(BANKS)) test(`sounds of ${bank}`, () => {
  const names = new Set<string>(), bad: string[] = [], table: string[] = [];
  for (const [i, c] of recipes.entries()) {
    if (names.has(c.name)) bad.push(`${c.name}: twice`);
    names.add(c.name);
    const x = render(c, 5 + i * 101, 0), p = peak(x), y = c.loop ? twice(x) : x;
    const loud = momentary(y) - 20 * Math.log10(p), small = momentary(high(high(y, 350), 350)) - 20 * Math.log10(p), loss = loud - small;
    table.push(`${c.name.padEnd(14)} ${(x.length / SR).toFixed(2)} s  crest ${(-loud).toFixed(1).padStart(5)}  loss ${loss.toFixed(1).padStart(5)}`);
    if (!x.every(Number.isFinite)) bad.push(`${c.name}: not a number`);
    if (loud < -34) bad.push(`${c.name}: almost silent, ${loud.toFixed(1)}`);
    if (loss > 5) bad.push(`${c.name}: loses ${loss.toFixed(1)} dB on a small speaker`);
    if (c.loop) { const s = step(y, x.length); if (s > 6) bad.push(`${c.name}: seam ${s.toFixed(1)}`); }
    else {
      if (Math.abs(x[0]) > p * 0.02) bad.push(`${c.name}: starts with a jump`);
      if (Math.abs(x[x.length - 1]) > p * 0.003) bad.push(`${c.name}: ends with a jump`);
    }
  }
  if (process.env.TABLE) console.log(table.join("\n"));
  assert.deepEqual(bad, []);
});
