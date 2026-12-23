/**
 * Makes the sound files. Run it at the desk after a change to a recipe:
 *   node src/audio/synth/build.ts [bank ...]
 * It writes public/audio/<bank>.webm (Opus), <bank>.m4a (AAC, for browsers without Opus) and src/audio/banks/<bank>.ts.
 * It needs ffmpeg. With RAW=<folder> it also writes each sound as a WAV file, to measure it.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { len, put, silence, SR, type Sig } from "./dsp.ts";
import { momentary } from "./loudness.ts";
import { BANKS, render } from "./all.ts";

/** Loops carry a bit of themselves before and after, so that a codec cannot spoil the seam. */
const GUARD = 0.05, GAP = 0.03;
/** A click at a known time. Browsers cut the start of a file differently, and the game measures from here. */
const MARK = 0.05;

const root = join(import.meta.dirname, "../../..");
const wanted = process.argv.slice(2);
for (const [bank, { rate, recipes }] of Object.entries(BANKS)) {
  if (wanted.length && !wanted.includes(bank)) continue;
  const parts: { at: number; x: Sig }[] = [], index: Record<string, unknown> = {};
  let t = 0.15;
  const seed = [...bank].reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
  for (const [i, c] of recipes.entries()) {
    const takes: [number, number][] = [];
    let loudest = -Infinity;
    const made = Array.from({ length: c.takes ?? 1 }, (_, k) => render(c, seed + i * 101, k));
    // All takes of one sound share the gain, so that their natural differences stay.
    const top = Math.max(...made.map((x) => x.reduce((p, v) => Math.max(p, Math.abs(v)), 0)));
    for (const [k, raw] of made.entries()) {
      const x = raw.map((v) => (v * 0.89) / top);
      loudest = Math.max(loudest, momentary(c.loop ? put(put(silence((2 * x.length) / SR), x), x, x.length / SR) : x));
      const g = c.loop ? len(GUARD) : 0, y = new Float32Array(x.length + 2 * g);
      for (let n = 0; n < y.length; n++) y[n] = x[(n - g + x.length * 4) % x.length];
      parts.push({ at: t, x: y });
      takes.push([+(t + g / SR).toFixed(5), +(x.length / SR).toFixed(5)]);
      t = Math.ceil((t + y.length / SR + GAP) * 1000) / 1000;
      if (process.env.RAW) wav(join(process.env.RAW, `${c.name}${made.length > 1 ? `-${k + 1}` : ""}.wav`), x);
    }
    index[c.name] = { takes, gain: +(10 ** ((c.lufs - loudest) / 20)).toFixed(4), ...(c.loop && { loop: true }), ...(c.note && { note: c.note }) };
  }
  const all = silence(t + 0.1);
  all[len(MARK)] = 0.9; all[len(MARK) + 1] = -0.9;
  for (const p of parts) put(all, p.x, p.at);
  const tmp = join(tmpdir(), `sound-${bank}-${process.pid}.wav`), out = join(root, "public/audio");
  mkdirSync(out, { recursive: true });
  wav(tmp, all);
  const ff = (...a: string[]) => execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-map_metadata", "-1", ...a]);
  ff("-c:a", "libopus", "-b:a", `${rate}k`, "-vbr", "constrained", "-compression_level", "10", "-application", "audio", "-frame_duration", "20", join(out, `${bank}.webm`));
  ff("-c:a", "aac_at", "-b:a", `${rate + 1}k`, "-ar", "24000", "-movflags", "+faststart", join(out, `${bank}.m4a`));
  rmSync(tmp);
  const lines = Object.entries(index).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n");
  writeFileSync(join(root, `src/audio/banks/${bank}.ts`), `// Written by src/audio/synth/build.ts. Do not edit.\nimport type { Bank } from "../bank.ts";\nexport const ${bank}: Bank = { file: "${bank}", mark: ${MARK}, seconds: ${t.toFixed(1)}, sounds: {\n${lines}\n} };\n`);
  console.log(bank, `${recipes.length} sounds`, `${t.toFixed(1)} s`, `opus ${(statSync(join(out, `${bank}.webm`)).size / 1000).toFixed(0)} kB`, `aac ${(statSync(join(out, `${bank}.m4a`)).size / 1000).toFixed(0)} kB`);
}

function wav(path: string, x: Sig) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  writeFileSync(path, b);
}
