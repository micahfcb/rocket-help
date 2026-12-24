import type { Loaded, Sound } from "./bank.ts";
import type { Group, Mixer } from "./mixer.ts";

/** Never more than this at once, voices that are fading out included. A new sound pushes a weaker one aside from SOFT on. */
const HARD = 24, SOFT = 21;
const COPIES = 3;
/** Who gives way first when all voices are busy. */
const RANK: Record<Group, number> = { danger: 6, action: 4, reward: 3, boss: 3, screen: 2, music: 1, world: 1 };

export type Play = {
  group: Group;
  /** Time on the sound clock. Default: now. */
  at?: number;
  gain?: number;
  rate?: number;
  /** MIDI note, for sounds that know their own. */
  note?: number;
  /** Left -1 to right 1. Small, because a hand can cover one speaker. */
  pan?: number;
  /** Darker: cuts everything above this frequency. */
  cut?: number;
  /** Stops after this many seconds. Endless sounds need it, unless they are kept with `loop`. */
  length?: number;
  fadeIn?: number;
  fadeOut?: number;
  rank?: number;
  take?: number;
  /** Begins this many seconds later in the recording. */
  skip?: number;
  /** Another way out than the group, used by the music. */
  to?: AudioNode;
};
export type Voice = { name: string; rank: number; start: number; end: number; gain: GainNode; source: AudioBufferSourceNode; group: Group };
type Bed = { sound: string; voice: Voice; filter: BiquadFilterNode; gain: number; rate: number; cut: number; idle: number; panner: StereoPannerNode | null; pan: number };
/** Never quite to one side: a tablet may lie with one loudspeaker on a blanket. */
const side = (pan: number) => Math.max(-0.6, Math.min(0.6, pan));
const pannerAt = (ctx: BaseAudioContext, pan: number) => { const s = ctx.createStereoPanner(); s.pan.value = side(pan); return s; };

export class Voices {
  readonly list: Voice[] = [];
  /** The most voices that ever sounded together. For the tests. */
  most = 0;
  private readonly banks = new Map<string, Loaded>();
  private readonly turn = new Map<string, number>();
  private readonly beds = new Map<string, Bed>();
  private readonly ctx: BaseAudioContext;
  private readonly mixer: Mixer;

  constructor(ctx: BaseAudioContext, mixer: Mixer) { this.ctx = ctx; this.mixer = mixer; }

  get now() { return this.ctx.currentTime; }
  add(bank: Loaded) { this.banks.set(bank.bank.file, bank); }
  drop(file: string) { this.banks.delete(file); }
  has(file: string) { return this.banks.has(file); }

  find(name: string): { sound: Sound; from: Loaded } | null {
    for (const from of this.banks.values()) { const sound = from.bank.sounds[name]; if (sound) return { sound, from }; }
    return null;
  }

  /** The recorded notes of an instrument. */
  zones(inst: string): number[] {
    const out: number[] = [];
    for (const { bank } of this.banks.values()) for (const k of Object.keys(bank.sounds)) if (k.startsWith(`${inst}.`)) out.push(Number(k.slice(inst.length + 1)));
    return out;
  }

  private clean(t: number) {
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].end <= t) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
  }
  private forget(v: Voice) { const i = this.list.indexOf(v); if (i >= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); } }
  private cutOff(v: Voice, t: number, seconds = 0.02) {
    const at = Math.max(t, v.start);
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, seconds / 4);
    v.source.stop(at + seconds);
    v.end = Math.min(v.end, at + seconds);
  }
  /** Many voices that are almost over still count: the first one to end does so at once. */
  private brim(t: number) {
    if (this.list.length < HARD) return;
    const v = this.list.reduce((a, b) => (b.end < a.end ? b : a));
    this.cutOff(v, t, 0.004); this.forget(v);
  }
  /** Makes room. False when everything that sounds is more important. */
  private room(rank: number, name: string, t: number, copiesLimit = COPIES): boolean {
    this.clean(t);
    let same: Voice | null = null, copies = 0, weak: Voice | null = null, busy = 0;
    for (const v of this.list) {
      if (v.end - t < 0.03) continue; // almost over, or already pushed aside
      busy++;
      if (v.name === name) { copies++; if (!same || v.start < same.start) same = v; }
      if (v.rank <= rank && (!weak || v.rank < weak.rank || (v.rank === weak.rank && v.end < weak.end))) weak = v;
    }
    if (copies >= copiesLimit && same) { this.cutOff(same, t); this.brim(t); return true; }
    if (busy < SOFT) { this.brim(t); return true; }
    // At the hard limit a weaker sound must end at once. Without one, the new sound stays out.
    const full = this.list.length >= HARD;
    if (!weak || (full && weak.rank === rank)) return false;
    this.cutOff(weak, t, full ? 0.004 : 0.02);
    if (full) this.forget(weak);
    return true;
  }

  /** Starts a sound. Null when it is not loaded, or when everything that sounds is more important. */
  play(name: string, p: Play): Voice | null {
    const hit = this.find(name);
    if (!hit) return null;
    const { sound, from } = hit, ctx = this.ctx, t = Math.max(ctx.currentTime, p.at ?? 0), rank = p.rank ?? RANK[p.group];
    if (!this.room(rank, name, ctx.currentTime, p.to ? Infinity : COPIES)) return null; // a chord may use one instrument many times
    const n = p.take ?? ((this.turn.get(name) ?? Math.floor(Math.random() * sound.takes.length)) + 1) % sound.takes.length;
    this.turn.set(name, n);
    const skip = p.skip ?? 0, [start, whole] = sound.takes[n], seconds = whole - skip, offset = start + skip + from.shift;
    const rate = (p.rate ?? 1) * (p.note !== undefined && sound.note !== undefined ? 2 ** ((p.note - sound.note) / 12) : 1);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = from.buffer; source.playbackRate.value = rate;
    let tail: AudioNode = source;
    if (p.cut) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = p.cut; f.Q.value = 0.5; tail = tail.connect(f); }
    tail = tail.connect(gain);
    if (p.pan) { const s = pannerAt(ctx, p.pan); tail = tail.connect(s); }
    tail.connect(p.to ?? this.mixer.out[p.group]);
    const level = sound.gain * (p.gain ?? 1), natural = seconds / rate;
    const length = sound.loop ? p.length ?? 1 : Math.min(p.length ?? natural, natural);
    const fadeIn = p.fadeIn ?? (skip ? 0.04 : 0), fadeOut = p.fadeOut ?? 0;
    if (fadeIn) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + fadeIn); } else gain.gain.setValueAtTime(level, t);
    let end = t + length;
    if (sound.loop) { source.loop = true; source.loopStart = offset; source.loopEnd = offset + seconds; source.start(t, offset + Math.random() * seconds); }
    else source.start(t, offset, seconds);
    if (sound.loop || length < natural) {
      const out = Math.max(0.02, fadeOut);
      gain.gain.setValueAtTime(level, t + Math.max(fadeIn, length)); gain.gain.linearRampToValueAtTime(0, t + Math.max(fadeIn, length) + out);
      end = t + Math.max(fadeIn, length) + out;
      source.stop(end);
    }
    const voice: Voice = { name, rank, start: t, end, gain, source, group: p.group };
    this.list.push(voice);
    return voice;
  }
  /** Everything in a group steps back for a moment, so that something else is heard. */
  duck(group: Group, db: number, seconds: number) { this.mixer.duck(group, db, seconds); }
  /** Ends one sound early, softly. */
  stop(v: Voice | null, seconds = 0.08) { if (v && v.end > this.ctx.currentTime) this.cutOff(v, this.ctx.currentTime, seconds); }

  /** Ends every sound with this name early. */
  quiet(name: string, seconds: number) { for (const v of [...this.list]) if (v.name === name) this.stop(v, seconds); }

  /**
   * An endless sound that follows the game. Call it in every frame with the level that it should have now.
   * It starts when it is needed, and gives its voice back after a moment at zero.
   * With `pan` from its first call on it can move from side to side.
   */
  bed(name: string, group: Group, gain: number, rate = 1, cut = 16000, key = name, pan?: number) {
    const t = this.ctx.currentTime;
    let b = this.beds.get(key);
    if (b && b.voice.end < Infinity) { this.beds.delete(key); b = undefined; } // a danger sign took its voice
    if (!b) {
      if (gain < 0.01) return;
      const hit = this.find(name);
      if (!hit || !this.room(5, name, t)) return;
      const { sound, from } = hit, [start, seconds] = sound.takes[0], offset = start + from.shift;
      const source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      source.buffer = from.buffer; source.loop = true; source.loopStart = offset; source.loopEnd = offset + seconds; source.playbackRate.value = rate;
      filter.type = "lowpass"; filter.Q.value = 0.5; filter.frequency.value = cut;
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(gain * sound.gain, t, 0.025);
      source.connect(filter).connect(g);
      const panner = pan === undefined ? null : pannerAt(this.ctx, pan);
      (panner ? g.connect(panner) : g).connect(this.mixer.out[group]);
      source.start(t, offset + Math.random() * seconds);
      const voice: Voice = { name: key, rank: 5, start: t, end: Infinity, gain: g, source, group };
      this.list.push(voice);
      this.beds.set(key, { sound: name, voice, filter, gain, rate, cut, idle: 0, panner, pan: pan ?? 0 });
      return;
    }
    // Only real changes reach the sound engine: a new order in every frame would cost more than the sound.
    if (Math.abs(gain - b.gain) > 0.015 * Math.max(0.2, b.gain) || (gain === 0 && b.gain !== 0)) {
      b.voice.gain.gain.setTargetAtTime(gain * (this.find(name)?.sound.gain ?? 0), t, gain > b.gain ? 0.03 : 0.06); b.gain = gain;
    }
    if (Math.abs(rate - b.rate) > 0.004) { b.voice.source.playbackRate.setTargetAtTime(rate, t, 0.05); b.rate = rate; }
    if (Math.abs(cut - b.cut) > 0.02 * b.cut) { b.filter.frequency.setTargetAtTime(cut, t, 0.05); b.cut = cut; }
    if (b.panner && pan !== undefined && Math.abs(pan - b.pan) > 0.02) { b.panner.pan.setTargetAtTime(side(pan), t, 0.06); b.pan = pan; }
    if (gain > 0.005) b.idle = 0;
    else if (!b.idle) b.idle = t + 0.4;
    else if (t > b.idle) { this.cutOff(b.voice, t); this.beds.delete(key); }
  }
  /** Fades every bed that nobody asks for any more: after a pause, or between two phases. */
  hush() { for (const [key, b] of this.beds) this.bed(b.sound, b.voice.group, 0, b.rate, b.cut, key); }

  count(): number {
    const t = this.ctx.currentTime;
    this.clean(t);
    let n = 0;
    for (const v of this.list) if (v.start <= t) n++;
    this.most = Math.max(this.most, n);
    return n;
  }
}
