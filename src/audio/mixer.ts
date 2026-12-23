/**
 * Groups of sounds, ducking and the master chain.
 * Everything runs through a gentle compressor and a ceiling. Danger skips the compressor,
 * so that a loud moment can never push a warning down.
 */
export const GROUPS = ["danger", "action", "reward", "boss", "screen", "music", "world"] as const;
export type Group = (typeof GROUPS)[number];

/** Level of each group against its recipes, in decibels. Tuned with the mix test, see sound.html. */
const TRIM: Record<Group, number> = { danger: 0, action: 0, reward: 0, boss: 0, screen: 0, music: -2, world: 0 };
const linear = (db: number) => 10 ** (db / 20);

export class Mixer {
  readonly out: Record<Group, GainNode>;
  private readonly effects: GainNode;
  private readonly tunes: GainNode;
  private readonly warn: GainNode;
  private readonly ducks = Object.fromEntries(GROUPS.map((g) => [g, [] as { level: number; until: number }[]])) as Record<Group, { level: number; until: number }[]>;
  private readonly now: Record<Group, number>;
  private readonly ctx: BaseAudioContext;

  constructor(ctx: BaseAudioContext, to: AudioNode = ctx.destination) {
    this.ctx = ctx;
    const node = (next: AudioNode, value = 1) => { const g = ctx.createGain(); g.gain.value = value; g.connect(next); return g; };
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 2, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.55 ? a : 0.55 + 0.27 * Math.tanh((a - 0.55) / 0.27));
    }
    ceiling.curve = curve;
    ceiling.connect(to);
    const half = node(ceiling, 0.5); // the curve covers -2 to 2
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -12; press.knee.value = 6; press.ratio.value = 4; press.attack.value = 0.004; press.release.value = 0.18;
    press.connect(node(half, 0.61)); // takes back the hidden gain of the compressor
    const sum = node(press), warn = node(half);
    this.effects = node(sum); this.tunes = node(sum);
    this.out = Object.fromEntries(GROUPS.map((g) => [g, node(g === "danger" ? warn : g === "music" ? this.tunes : this.effects, linear(TRIM[g]))])) as Record<Group, GainNode>;
    this.now = Object.fromEntries(GROUPS.map((g) => [g, 1])) as Record<Group, number>;
    this.warn = warn;
  }

  /** Lowers a group by `db` for `seconds`. Several at once do not add up: the deepest one counts. */
  duck(group: Group, db: number, seconds: number) {
    const list = this.ducks[group];
    if (list.length < 8) list.push({ level: linear(-db), until: this.ctx.currentTime + seconds });
  }
  /** Once per frame: down in about 40 ms, back in about 400 ms. */
  update() {
    const t = this.ctx.currentTime;
    for (const g of GROUPS) {
      const list = this.ducks[g];
      let goal = 1;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].until <= t) list.splice(i, 1); else goal = Math.min(goal, list[i].level);
      if (goal === this.now[g]) continue;
      this.out[g].gain.setTargetAtTime(goal * linear(TRIM[g]), t, goal < this.now[g] ? 0.014 : 0.14);
      this.now[g] = goal;
    }
  }
  setMusic(on: boolean) { this.tunes.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03); }
  setEffects(on: boolean) { for (const g of [this.effects, this.warn]) g.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03); }
}
