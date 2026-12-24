import type { Fire, LevelState } from "../contract.ts";
import { BLOW_SIGN, LEAP_SIGN, LEAP_TIME } from "../sim/tuning.ts";
import { clamp01, far } from "./scale.ts";
import type { Voice, Voices } from "./voices.ts";

const LONG = 1.9, FLIGHT = 0.7; // seconds of the recorded breath and flight. They are stretched to the times of the rules
const RELIT = 0.7; // a flame of a group that was just lit again is smaller than this

type Breath = { voice: Voice | null; last: number; seen: number };

/**
 * The fires that announce something: a hidden one blows, a leaping one leaps, a flame of a group lights its neighbour.
 * The sound climbs for exactly as long as the danger grows, and it stops in the moment in which water stops the danger.
 */
export class Breaths {
  private readonly all = new Map<string, Breath>();
  private readonly flying = new Set<number>();
  private frame = 0;
  private nextWhoomp = 0;
  private readonly voices: Voices;

  constructor(voices: Voices) { this.voices = voices; }

  clear() { for (const b of this.all.values()) this.voices.stop(b.voice, 0.15); this.all.clear(); this.flying.clear(); }

  update(s: LevelState, wayOf: (f: Fire) => string) {
    this.frame++;
    for (const f of s.fires) {
      if (f.breath === undefined) continue;
      const way = wayOf(f);
      if (way === "dive") continue; // it is scared, and announces nothing. The vegetable planet has its own sound for it
      if (way !== "group") { this.follow(`f${f.id}`, f.breath, way === "leap" ? near(s, f) : 1, way ? LEAP_SIGN : BLOW_SIGN, () => this.leaps(s, f, way)); continue; }
      // The flames of a group take turns to breathe. For the ear it is one breath.
      if (s.fires.find((x) => x.source === f.source && x.breath !== undefined) !== f) continue;
      let most = f;
      for (const x of s.fires) if (x.source === f.source && (x.breath ?? 0) > (most.breath ?? 0)) most = x;
      this.follow(`g${f.source}`, most.breath ?? 0, 0.6 * near(s, most), LEAP_SIGN);
    }
    for (const [key, b] of this.all) if (b.seen !== this.frame) { this.voices.stop(b.voice, 0.15); this.all.delete(key); }
  }

  private follow(key: string, now: number, gain: number, seconds: number, ends?: () => void) {
    let b = this.all.get(key);
    if (!b) this.all.set(key, (b = { voice: null, last: 0, seen: 0 }));
    b.seen = this.frame;
    if (now < b.last - 0.001) {
      if (now === 0 && b.last > 0.9) ends?.();
      this.voices.stop(b.voice, 0.15); b.voice = null;
    } else if (now > b.last && now > 0.004 && !b.voice) {
      // A breath that is already on its way starts in the middle, so that its top is still the moment of the danger.
      const skip = LONG * (0.5 - Math.sin(Math.asin(1 - 2 * clamp01(now)) / 3));
      if (skip < LONG - 0.15) b.voice = this.voices.play("fireBreath", { group: "danger", gain, rate: LONG / seconds, skip: skip > 0.1 ? skip : 0 });
    }
    b.last = now;
  }

  /** The breath is over. With its spark still burning, the fire takes off: the sound of the flight is as long as the flight. */
  private leaps(s: LevelState, f: Fire, way: string) {
    if (way !== "leap" || f.size <= 0 || !s.fires.some((x) => x !== f && x.source === f.source && x.size > 0)) return;
    this.flying.add(f.id);
    this.voices.play("whoosh", { group: "action", gain: 3 * near(s, f), rate: FLIGHT / LEAP_TIME });
  }

  /** A fire grew. The ear hears why: it landed, a neighbour lit it again, or somebody fed it. */
  fed(s: LevelState, id: number, wayOf: (f: Fire) => string) {
    const f = s.fires.find((x) => x.id === id), rate = 0.96 + Math.random() * 0.08;
    if (f && this.flying.delete(id)) {
      const gain = near(s, f);
      this.voices.play("flare", { group: "action", gain, rate });
      this.voices.play("landHit", { group: "action", gain: 0.5 * gain, rate: 0.85 });
    } else if (f && f.size < RELIT && wayOf(f) === "group") this.voices.play("flare", { group: "action", gain: 0.55 * near(s, f), rate: 1.35 * rate });
    else if (s.jet.on && s.jet.kind === "fire") {
      // The player did this. A deep answer, and not a second one while the first still blooms.
      if (this.voices.now >= this.nextWhoomp) { this.voices.play("whoomp", { group: "action", rate }); this.nextWhoomp = this.voices.now + 0.7; }
    } else this.voices.play("flare", { group: "action", rate });
  }
}

/** Full beside the rocket, and about a fifth behind the planet. */
const near = (s: LevelState, f: Fire) => clamp01(1.4 / (1 + (far(f.pos, s.rocket.pos) / 14) ** 2));
