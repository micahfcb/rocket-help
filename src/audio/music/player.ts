import type { Mixer } from "../mixer.ts";
import type { Voices } from "../voices.ts";
import { at, calm, chord, near, type Bar, type Chord, type Mood, type Note, type Score } from "./score.ts";

export type When = "now" | "beat" | "bar" | "end";
type Piece = {
  score: Score;
  out: GainNode;
  key: number;
  beatTime: number;
  beat: number;
  bar: Bar;
  phraseBar: number;
  phrase: number;
  /** Phrases played so far. */
  nth: number;
  notes: { layer: number; list: Note[] }[];
  /** Layers that play now. They join on a beat and leave at a bar. */
  on: number[];
};

/** Semitones of a scale without wrong notes, for everything that is collected or tapped. */
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], LADDER_MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];

/** Plays scores on the clock of the sound output. A slow picture cannot disturb it. */
export class Player {
  readonly mood: Mood = calm();
  /** Silence is a part of the music. This is the piece that plays, or null. */
  playing: string | null = null;
  private piece: Piece | null = null;
  private next: { score: Score | null; at: number; gap: number } | null = null;
  private readonly ctx: BaseAudioContext;
  private readonly voices: Voices;
  private readonly mixer: Mixer;
  private readonly random: () => number;
  private chordNow: Chord = chord("C");
  private keyNow = 0;
  private minorNow = false;

  constructor(ctx: BaseAudioContext, voices: Voices, mixer: Mixer, random: () => number = Math.random) {
    this.ctx = ctx; this.voices = voices; this.mixer = mixer; this.random = random;
  }

  /** The name of the piece that plays or that waits for its beat. */
  get wanted(): string | null { return this.next ? this.next.score?.id ?? null : this.piece?.score.id ?? null; }

  /** Changes to another piece, or to silence with null. `gap` is a silence in seconds before it starts. */
  change(score: Score | null, when: When = "bar", gap = 0) {
    const t = this.ctx.currentTime, p = this.piece;
    let at = t + 0.03;
    if (p && when !== "now") {
      const beat = 60 / this.tempo(p.score);
      at = p.beatTime; // the next beat that is not planned yet
      if (when === "bar") at += ((4 - (p.beat % 4)) % 4) * beat;
      if (when === "end") at += ((4 - (p.beat % 4)) % 4) * beat + (p.bar.phrase.bars - p.phraseBar - (p.beat % 4 ? 1 : 0)) * 4 * beat;
    }
    if (p && at <= t) at = t + 0.03;
    this.next = { score, at, gap };
  }

  private tempo(s: Score) { return typeof s.bpm === "number" ? s.bpm : s.bpm(this.mood); }

  private start(score: Score, at: number) {
    const out = this.ctx.createGain();
    out.connect(this.mixer.out.music);
    const p: Piece = {
      score, out, key: 0, beatTime: at, beat: 0, phraseBar: 0, phrase: -1, nth: 0, notes: [], on: score.layers.map(() => 0),
      bar: { chords: [], phrase: score.phrases[0], n: 0, count: 0, mood: this.mood, random: this.random },
    };
    this.piece = p; this.playing = score.id;
    this.newPhrase(p);
  }

  private newPhrase(p: Piece) {
    const s = p.score;
    if (s.opening && p.nth < s.opening.length) p.phrase = s.opening[p.nth];
    else if (s.phrases.length > 1) { // any but the one that just played
      const n = Math.floor(this.random() * (s.phrases.length - 1));
      p.phrase = n >= p.phrase && p.phrase >= 0 ? n + 1 : n;
    } else p.phrase = 0;
    p.nth++;
    p.bar.phrase = s.phrases[p.phrase]; p.phraseBar = 0;
    p.key = typeof s.key === "number" ? s.key : s.key(this.mood);
  }

  private newBar(p: Piece) {
    const names = p.bar.phrase.chords[p.phraseBar % p.bar.phrase.chords.length].split(" ");
    p.bar.n = p.phraseBar;
    p.bar.chords = names.map((n, i) => ({ beat: (i * 4) / names.length, len: 4 / names.length, chord: chord(n) }));
    p.notes = p.score.layers.map((l, layer) => ({ layer, list: l.play(p.bar) }));
    p.on = p.score.layers.map((l) => (l.on ? l.on(this.mood) : 1));
  }

  /** Call it often. It plans everything until `ahead` seconds from now. */
  tick(ahead = 0.16) {
    const t = this.ctx.currentTime;
    for (let guard = 0; guard < 16; guard++) {
      const p = this.piece, limit = t + ahead;
      if (this.next && this.next.at <= limit && (!p || p.beatTime >= this.next.at - 1e-4 || this.next.at <= t + 0.04)) {
        const { score, at, gap } = this.next;
        this.next = null;
        if (p) { // a short breath instead of a cut
          p.out.gain.setValueAtTime(1, at); p.out.gain.setTargetAtTime(0, at, score || gap ? 0.09 : 0.25);
        }
        this.piece = null; this.playing = null;
        if (score) this.start(score, at + gap);
        continue;
      }
      if (!p || p.beatTime > limit) return;
      if (p.beatTime < t - 0.3) p.beatTime = t + 0.02; // the page stood still: go on, and do not chase the lost notes
      this.playBeat(p);
    }
  }

  private playBeat(p: Piece) {
    const s = p.score, inBar = p.beat % 4, beat = 60 / this.tempo(s);
    if (inBar === 0) this.newBar(p);
    else s.layers.forEach((l, i) => { if (l.on) p.on[i] = Math.max(p.on[i], l.on(this.mood)); });
    this.chordNow = at(p.bar, inBar); this.keyNow = p.key; this.minorNow = s.minor;
    for (const { layer, list } of p.notes) {
      const l = s.layers[layer], on = p.on[layer];
      if (on < 0.02) continue;
      for (const n of list) {
        if (n.beat < inBar || n.beat >= inBar + 1) continue;
        const human = l.drum ? 0.004 : 0.009, when = p.beatTime + (n.beat - inBar) * beat + (this.random() - 0.5) * human + human / 2;
        this.note(l.inst, l.drum ? null : n.midi + p.key, when, n.len * beat, l.gain * on * n.vel * (0.94 + 0.12 * this.random()), l.lead ? 2 : 1, p.out);
      }
    }
    p.beatTime += beat; p.beat++;
    if (p.beat % 4 === 0) {
      p.phraseBar++; p.bar.count++;
      if (p.phraseBar >= p.bar.phrase.bars) {
        if (s.once) { this.piece = null; this.playing = null; } else this.newPhrase(p);
      }
    }
  }

  private readonly zones = new Map<string, number[]>();
  private note(inst: string, midi: number | null, at: number, length: number, gain: number, rank: number, to: AudioNode) {
    if (midi === null) { this.voices.play(inst, { group: "music", at, gain, rank, to }); return; }
    let z = this.zones.get(inst);
    if (!z) {
      z = this.voices.zones(inst);
      if (!z.length) return; // its bank is not here yet
      this.zones.set(inst, z);
    }
    let best = z[0];
    for (const n of z) if (Math.abs(n - midi) < Math.abs(best - midi)) best = n;
    const name = `${inst}.${best}`, endless = this.voices.find(name)?.sound.loop;
    this.voices.play(name, { group: "music", at: endless ? Math.max(this.ctx.currentTime, at - 0.04) : at, note: midi, gain, rank, to, length: endless ? length : length + 0.05, fadeIn: endless ? 0.12 : 0, fadeOut: endless ? 0.3 : 0.14 });
  }

  // ---------------------------------------------------------- the key, for everything else

  /** A note of the present key, counted in steps without wrong notes, from the C above middle C. */
  step(n: number): number {
    const l = this.minorNow ? LADDER_MINOR : LADDER, k = Math.max(0, Math.min(l.length - 1, n));
    return 72 + ((this.keyNow + 5) % 12) - 5 + l[k];
  }
  /** A note of the chord that sounds now, near a height. */
  tone(midi: number): number { return near(this.chordNow, midi - this.keyNow) + this.keyNow; }
  /** How far sounds that carry a whole C major chord must move. */
  get key(): number { return ((this.keyNow + 5) % 12) - 5; }
  /** The beat, for things that want to happen on it. */
  get nextBeat(): number { return this.piece?.beatTime ?? this.ctx.currentTime; }
}
