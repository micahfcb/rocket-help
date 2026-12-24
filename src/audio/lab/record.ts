import type { Ev, LevelState, PlaceId } from "../../contract.ts";
import { STEP } from "../../contract.ts";
import { load, type Loaded } from "../bank.ts";
import { game } from "../banks/game.ts";
import { music } from "../banks/music.ts";
import { Director } from "../director.ts";
import { Drawn } from "./drawn.ts";
import type { Scene } from "./scenes.ts";
import { banksOf, setOf } from "./sets.ts";

const banks = new Map<string, Promise<Loaded>>();
/** The sounds that the game holds in memory on this planet. */
export const allBanks = (id: PlaceId = "pink") => Promise.all([game, music, ...banksOf(id)].map((b) => { let l = banks.get(b.file); if (!l) banks.set(b.file, (l = load(b))); return l; }));

export type Take = {
  /** Mono: the whole mix, and the groups before the master chain. */
  mix: Float32Array<ArrayBuffer>; music: Float32Array<ArrayBuffer>; danger: Float32Array<ArrayBuffer>; rest: Float32Array<ArrayBuffer>;
  events: { t: number; e: Ev }[];
  /** Milliseconds of work per frame, and the most voices at once. */
  worst: number; usual: number; voices: number;
  /** The moment of the worst frame. */
  worstAt: number;
};
export type Drive = (d: Director, t: number) => void;

/** Runs a scene through the same code as the game, faster than time. */
export async function record(scene: Scene | null, seconds: number, drive?: Drive, drawn = true, id: PlaceId = scene?.state.setup.place ?? "pink", /** Sounds of the group "boss" that stay out. */ mute: string[] = []): Promise<Take> {
  const picture = drawn ? new Drawn() : null;
  const rate = 48000, ctx = new OfflineAudioContext(4, Math.ceil(seconds * rate), rate), out = ctx.createChannelMerger(4);
  out.connect(ctx.destination);
  const mono = (n: number) => { const g = ctx.createGain(); g.channelCount = 1; g.channelCountMode = "explicit"; g.connect(out, 0, n); return g; };
  const d = new Director(ctx, mono(0));
  for (const b of await allBanks(id)) d.voices.add(b);
  if (mute.length) {
    const { play, bed } = d.voices;
    d.voices.play = (n, p) => (mute.includes(n) && p.group === "boss" ? null : play.call(d.voices, n, p));
    d.voices.bed = (n, g, k, r, c, key = n, pan) => bed.call(d.voices, n, g, mute.includes(key) && g === "boss" ? 0 : k, r, c, key, pan);
  }
  d.place = setOf(id).place; d.boss = setOf(id).boss;
  const rest = mono(3);
  for (const [g, n] of Object.entries(d.mixer.out)) n.connect(g === "music" ? mono(1) : g === "danger" ? mono(2) : rest);
  if (scene?.quiet) d.mixer.setMusic(false);
  const events: Take["events"] = [], cost: number[] = [], state: LevelState | null = scene?.state ?? null;
  // The same dice in every run, so that two takes can be compared.
  const real = Math.random; let seed = 12345;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let worst = 0, worstAt = 0;
  const frame = (t: number) => {
    const list = scene && t < scene.seconds ? scene.step(t) : [];
    Math.random = dice;
    const start = performance.now();
    for (const e of list) { events.push({ t, e }); d.event(e, state!); }
    if (scene) d.update(state, STEP, picture?.step(state!));
    drive?.(d, t);
    d.tick(0.1);
    const ms = performance.now() - start; cost.push(ms);
    if (ms > worst) { worst = ms; worstAt = t; }
    Math.random = real;
    d.voices.count();
  };
  if (scene) d.event({ e: "phase", phase: state!.phase }, state!);
  for (let i = 0; ; i++) {
    const t = i * STEP;
    if (t >= seconds - 0.01) break;
    if (i === 0) frame(0); else void ctx.suspend(t).then(() => { frame(t); void ctx.resume(); });
  }
  const b = await ctx.startRendering();
  cost.sort((a, c) => a - c);
  const ch = (n: number) => b.getChannelData(n) as Float32Array<ArrayBuffer>;
  return { mix: ch(0), music: ch(1), danger: ch(2), rest: ch(3), events, worst, worstAt, usual: cost[Math.floor(cost.length * 0.99)], voices: d.voices.most };
}
