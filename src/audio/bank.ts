/** Sound files. One file holds many sounds, and its index (banks/*.ts) says where each one lies. */
import { asset } from "../asset.ts";

export type Sound = {
  /** Start and length in seconds, for each near-identical version. */
  takes: [number, number][];
  /** Brings the full-level recording to its place in the mix. */
  gain: number;
  loop?: boolean;
  /** MIDI note of the recording, for sounds that follow the key of the music. */
  note?: number;
};
export type Bank = { file: string; mark: number; seconds: number; sounds: Record<string, Sound> };
export type Loaded = { bank: Bank; buffer: AudioBuffer; shift: number };

/** Samples per second in memory. Two thirds of the usual rate keeps everything under 16 kHz and saves a third of the memory. */
const RATE = 32000;

async function read(url: string): Promise<AudioBuffer> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  // An offline context decodes before the first tap, and away from the drawing thread.
  return new OfflineAudioContext(1, 1, RATE).decodeAudioData(await answer.arrayBuffer());
}

/** Opus first. AAC for browsers that cannot read it. */
export async function load(bank: Bank): Promise<Loaded> {
  const url = (type: string) => new URL(asset(`audio/${bank.file}.${type}`), document.baseURI).href;
  const buffer = await read(url("webm")).catch(() => read(url("m4a")));
  // Codecs add a little silence in front, and each browser cuts it differently. The click shows by how much.
  const head = buffer.getChannelData(0).subarray(0, Math.round((bank.mark + 0.09) * RATE));
  let at = 0;
  for (let i = 1; i < head.length; i++) if (Math.abs(head[i]) > Math.abs(head[at])) at = i;
  const shift = at / RATE - bank.mark;
  close(buffer.getChannelData(0), bank, shift);
  return { bank, buffer, shift };
}

/** A codec leaves a small step where a loop meets itself. The last 10 ms glide into what lies just before the loop. */
function close(x: Float32Array, bank: Bank, shift: number) {
  const n = 320;
  for (const { loop, takes } of Object.values(bank.sounds)) if (loop) for (const [at, seconds] of takes) {
    const a = Math.round((at + shift) * RATE), b = Math.round((at + shift + seconds) * RATE);
    for (let i = 1; i <= n; i++) x[b - n - 1 + i] += (x[a - n - 1 + i] - x[b - n - 1 + i]) * (i / n);
  }
}
