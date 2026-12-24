/** Autumn planet, the climb: streams of leaves in the wind. Whoever flies into one is carried along to its end, a little faster, and something good floats there. Whoever steers is free at once. */
import type { Input, LevelState, V3 } from "../contract.ts";
import { STEP } from "../contract.ts";
import { byHand } from "./goal.ts";
import { clamp01, lerp, smooth, toward } from "./math.ts";
import type { World } from "./world.ts";

type Stream = NonNullable<LevelState["streams"]>[number];
/** Metres to all sides, and how long a stream is. */
export const STREAM_R = 2.4, STREAM_LONG = 58;
/** In the stream the rocket is this much faster. */
export const CARRIES = 0.3;
/** The picture comes when the first stream is this near, in metres. The rocket looks this far ahead in it. */
const SHOWS = 26, AHEAD = 2.5;

/** The middle of a stream at the height `y`: straight up, and in a soft S to the side. */
export function streamAt(st: Pick<Stream, "from" | "to">, y: number): V3 {
  const p = clamp01((y - st.from[1]) / (st.to[1] - st.from[1])), k = smooth(p), low = Math.sin(p * Math.PI * 2) * 0.9;
  return [lerp(st.from[0], st.to[0], k) + low, y, lerp(st.from[2], st.to[2], k) + Math.sin(p * Math.PI) * 0.8];
}
/** Moves the numbers of all streams. Returns the place to which the stream carries the rocket now, or null. */
export function rideStreams(w: World, input: Input): V3 | null {
  const s = w.s, r = s.rocket.pos; let to: V3 | null = null;
  if (!s.streams?.length) return null;
  const o = (w.own.streams ??= { knows: false }) as { knows: boolean };
  s.streams = s.streams.filter((x) => x.to[1] > r[1] - 14).map((x) => {
    const inside = r[1] >= x.from[1] && r[1] <= x.to[1], at = streamAt(x, r[1]), near = inside && Math.hypot(at[0] - r[0], at[2] - r[2]) < x.wide * (x.in > 0 ? 1.15 : 0.9);
    if (near && x.in === 0) { o.knows = true; w.events.push({ e: "stream", pos: r }); }
    if (near && !byHand(input) && !s.goal) to = streamAt(x, r[1] + AHEAD);
    const now = near ? Math.min(1, x.in + STEP / 0.3) : toward(x.in, 0, STEP / 0.3);
    return now === x.in ? x : { ...x, in: now };
  });
  const next = s.streams.find((x) => x.to[1] > r[1] + 10);
  if (!o.knows && next && next.from[1] - r[1] < SHOWS) s.tip = "stream"; else if (s.tip === "stream") s.tip = null;
  return to;
}
