import type { Ev, Fire, LevelState, Phase } from "../contract.ts";
import { Breaths } from "./breaths.ts";
import type { Air, BossSound, Levels, Live, MakeLive, PlaceSound } from "./kinds.ts";
import type { Player } from "./music/player.ts";
import { clamp01, far, mix, surface } from "./scale.ts";
import type { Voice, Voices } from "./voices.ts";

const FLYING: ReadonlySet<Phase> = new Set(["climb", "arrive", "planet", "enter", "inside", "exit", "bossIntro", "boss", "bossOut", "presents", "gift"]);
const HEARTS_COUNT: ReadonlySet<Phase> = new Set(["climb", "planet", "inside", "boss"]);
const IN_FIGHT: ReadonlySet<Phase> = new Set(["bossIntro", "boss", "bossOut"]);
const CALM_ACTS = new Set(["sign", "attack", "slash", "blow", "aim", "laser", "gunk", "sting", "bite"]);
const QUICK = 0.95; // sizes per second: water that hits the root well
/** A window, a wax lid, a sleeping ferry, a windmill, a glass house, a garage and balls of glass do not breathe like a cave: that would give the answer from far away. The places have their own sound for it. */
const HIDES = new Set(["window", "lid", "ferry", "mill", "greenhouse", "pit", "balls"]);
const SWALLOWS = 8; // glugs from empty to full

/** How a fire outside behaves. The hidden one has no way of its own. */
const wayIn = (s: LevelState, place: PlaceSound | null) => (f: Fire) => (s.phase === "planet" && f.source !== undefined && place?.place.fires[f.source]?.way?.kind) || "";

/**
 * Everything that sounds as long as something lasts: water, fires, engine, wind, and the small things that repeat.
 * It only reads the state and the strength of the drawn effects, so it is right after any jump in the game.
 */
export class Beds {
  private time = 0;
  /** The fire that is being put out: how far the work is, from 0 to 1. */
  private work = { id: -1, from: 1, p: 0 };
  private wasOn = false;
  private tank = 1;
  private nextGlug = 0;
  private nextDrip = 0;
  private nextSnap = 0;
  private nextSnore = 0;
  private nextPull = 0;
  private nextDrop = 2;
  private nextCheer = 0;
  private walked = 0;
  private bank = 0;
  private boss: [number, number] = [0, 0];
  private awake = new Set<number>();
  private side = new Map<number, number>();
  private lastWhoosh = 0;
  private counted = 0;
  /** What only this place and this boss do. */
  private live: { make: MakeLive; live: Live }[] = [];
  private drops = -1;
  /** How fast the wet fire shrinks, 0 to 1. */
  private speed = 0;
  private size = { id: -1, was: 0 };
  private nextGurgle = 0;
  private nextHeart = 0;
  private nextHot = 0;
  private hot: Voice | null = null;
  private snore: Voice | null = null;
  private readonly breaths: Breaths;
  private readonly voices: Voices;
  private readonly player: Player;

  constructor(voices: Voices, player: Player) { this.voices = voices; this.player = player; this.breaths = new Breaths(voices); }

  /** A new phase has a new space, so nothing from the old one may be compared with it. What still lasts is asked for again in the same frame, and the rest fades: a film may end early. */
  enter() { this.side.clear(); this.awake.clear(); this.counted = 0; this.work.id = -1; this.breaths.clear(); this.live = []; this.voices.hush(); }

  /** Events that only the place or the boss knows. */
  tell(e: Ev, s: LevelState): boolean { let heard = false; for (const l of this.live) if (l.live.event?.(e, s)) heard = true; return heard; }

  /** The tank is empty, or somebody presses the button of an empty tank: the pipe gurgles, and then it drips. */
  dry() {
    if (this.time < this.nextGurgle) return;
    this.voices.play("gurgle", { group: "action", rate: 0.97 + Math.random() * 0.08, gain: 1.2 });
    this.nextGurgle = this.time + 1.6;
  }
  /** After a hit, the calm reminder waits until the "ouch" is over. */
  hurt() { this.nextHeart = this.time + 1.8; }

  /** The last heart: slow and soft. It keeps still while the boss gives a sign, because that is more urgent. */
  private lastHeart(s: LevelState) {
    if (s.hearts !== 1 || s.maxHearts < 2 || !HEARTS_COUNT.has(s.phase)) { this.nextHeart = Math.max(this.nextHeart, this.time + 0.6); return; }
    if (this.time < this.nextHeart || (s.boss && CALM_ACTS.has(s.boss.act))) return;
    this.voices.play("lastHeart", { group: "danger", gain: 1.5, note: this.player.step(0) >= 70 ? this.player.step(0) - 12 : this.player.step(0) });
    this.nextHeart = this.time + 3;
  }

  /** The last seconds before the planet is too hot: one round tone, again and again, from every 1.5 s to every 0.45 s. As soon as a fire is out it stops, also in the middle of the tone. */
  private tooHot(h: number) {
    if (h <= 0) { this.voices.stop(this.hot, 0.04); this.hot = null; this.nextHot = 0; return; }
    if (this.time < this.nextHot) return;
    this.hot = this.voices.play("tooHot", { group: "danger", note: this.player.step(4), gain: mix(0.85, 1.1, clamp01(h)) });
    this.voices.duck("music", 5, 0.3); this.voices.duck("action", 4, 0.25); this.voices.duck("world", 4, 0.25);
    this.nextHot = this.time + mix(1.5, 0.45, clamp01(h));
  }

  /** When nothing burns outside, the cave is the next goal. It breathes, and the ear finds it: louder when the nose points there. */
  private cave(s: LevelState, place: PlaceSound | null) {
    const o = s.opening, goal = !!o && !HIDES.has(place?.place.opening.kind ?? "") && s.phase === "planet" && !s.fires.some((f) => f.size > 0 && !f.adrift);
    let g = 0;
    if (goal) {
      const r = s.rocket, d = o.pos.map((v, i) => v - r.pos[i]), up = r.up, high = d[0] * up[0] + d[1] * up[1] + d[2] * up[2];
      const flat = d.map((v, i) => v - high * up[i]), l = Math.hypot(...flat) || 1, face = Math.max(0, (flat[0] * r.nose[0] + flat[1] * r.nose[1] + flat[2] * r.nose[2]) / l);
      g = mix(0.4, 1, face) * mix(0.5, 1, 1 - (far(o.pos, r.pos) - 6) / 26);
    }
    // In for 1.6 seconds, out for 2.4: slower than a sleeping person.
    const t = this.time % 4, breath = s.breath !== undefined ? Math.max(0, s.breath) : t < 1.6 ? Math.sin((t / 3.2) * Math.PI) ** 2 : Math.cos(((t - 1.6) / 4.8) * Math.PI) ** 2;
    this.voices.bed("fireBig", "world", g * (0.5 + 0.7 * breath), 0.5, 900, "caveRumble");
    this.voices.bed(place?.air.inside.sound ?? "wind", "world", g * (0.2 + 3.4 * breath), 0.55 + 0.25 * breath, 500 + 1300 * breath, "caveBreath");
  }

  /** A fire grew. */
  fed(s: LevelState, id: number, place: PlaceSound | null) { this.breaths.fed(s, id, wayIn(s, place)); }

  update(s: LevelState, dt: number, place: PlaceSound | null, boss: BossSound | null, levels?: Levels) {
    this.time += dt;
    this.water(s, dt, place, levels ?? null);
    this.tankSounds(s);
    this.fires(s);
    this.cave(s, place);
    this.lastHeart(s);
    this.tooHot(s.tooHot ?? 0);
    this.breaths.update(s, wayIn(s, place));
    this.rocket(s);
    this.air(s, place);
    const makes = [place?.live, IN_FIGHT.has(s.phase) ? boss?.live : undefined].filter((m) => m !== undefined);
    if (makes.length !== this.live.length || makes.some((m, i) => this.live[i].make !== m)) this.live = makes.map((make) => ({ make, live: make(this.voices, this.player) }));
    for (const l of this.live) l.live.step(s, dt, this.time);
    if (s.phase === "climb") this.passing(s);
    if (s.phase === "boss" && s.boss && boss) this.walk(s, boss);
    if ((s.phase === "gift" || s.phase === "won" || (s.phase === "presents" && s.party > 0.6)) && this.time > this.nextCheer) {
      if (this.nextCheer) this.voices.play("cheer", { group: "world", gain: 0.45, rate: 0.95 + Math.random() * 0.14, pan: Math.random() - 0.5 });
      this.nextCheer = this.time + 4 + Math.random() * 4;
    }
  }

  /**
   * Four parts that the ear can tell apart: the jet itself, what it lands on, the steam at a root, and thin spits on the tips.
   * How strong they are comes from the picture, so eye and ear agree: the jet stutters, flies, and lands at the same time in both.
   * Which fire it is, and what the water lands on, only the state knows.
   */
  private water(s: LevelState, dt: number, place: PlaceSound | null, l: NonNullable<Levels> | null) {
    const v = this.voices, j = s.jet, on = j.on && j.kind === "water", p = l ? clamp01(l.jet) : on ? clamp01(j.pressure) : 0, dry = on && (l ? j.pressure < 0.12 : j.pressure < 0.2);
    if (on && !this.wasOn && !dry) v.play("jetStart", { group: "action", rate: 0.95 + Math.random() * 0.1 });
    if (!on && this.wasOn && this.tank > 0.02) v.play("jetStop", { group: "action", rate: 0.95 + Math.random() * 0.1 });
    if (on && !this.wasOn && s.tank < 0.03) this.dry();
    this.wasOn = on;

    let root: Fire | null = null, miss = 0;
    for (const f of s.fires) { if (f.wet > (root?.wet ?? 0.05)) root = f; miss = Math.max(miss, f.miss); }
    if (l) miss = clamp01(l.tips);
    const wet = l ? clamp01(l.hiss) : on && root ? clamp01(root.wet) : 0;
    // The hiss tells how well it works: a thin fizz when the fire hardly shrinks, a full roar when it shrinks fast.
    if (root && this.size.id === root.id) this.speed = mix(this.speed, clamp01((this.size.was - root.size) / Math.max(dt, 0.001) / QUICK), 1 - Math.exp(-9 * dt)); else this.speed *= Math.exp(-9 * dt);
    this.size.id = root?.id ?? -1; this.size.was = root?.size ?? 0;
    const hiss = wet * mix(0.4, 1.1, this.speed);
    if (root && on) {
      if (this.work.id !== root.id) this.work = { id: root.id, from: Math.max(1, root.size), p: 0 };
      this.work.p = clamp01(1 - root.size / this.work.from);
    } else if (!on || !miss) this.work.id = -1;
    const k = this.work.p, land = (l ? l.splash > 0.01 : on && !dry && !miss) ? surface(s, place?.place ?? null) : null;

    // Pressure opens the sound: a weak jet is dull and low, a strong one is wide.
    // It steps back for what it lands on, because that is the news. On the tips it hits nothing, and sounds like it.
    v.bed("jet", "action", dry && !l ? 0 : p ** 1.2 * (wet > 0.05 ? mix(0.9, 0.6, wet) : miss > 0.05 ? mix(0.9, 0.42, miss) : land ? 0.72 : 0.9), 0.78 + 0.27 * p, 900 + 9500 * p * p);
    // The root. It gets brighter, higher and stronger as the fire gives in, and at last the steam sings.
    v.bed("rootHiss", "action", hiss * mix(1.15, 1.8, k), mix(0.86, 1.2, k), mix(3800, 14000, k) * mix(0.6, 1, this.speed));
    v.bed("rootBody", "action", hiss * mix(0.95, 0.65, k), mix(0.8, 1.35, k));
    const goal = this.player.tone(84) - 72;
    v.bed("kettle", "action", wet * clamp01((k - 0.12) * 1.5) * 1.1, 2 ** ((goal - 12 * (1 - k)) / 12));
    v.bed("tips", "action", on || l ? miss * (1 - wet) * 1.7 : 0);
    const g = (l ? clamp01(l.splash) * (1 - miss) : p) * (1 - wet) * 1.55;
    v.bed("onGround", "action", land === "ground" ? g : 0);
    v.bed("onWater", "action", land === "water" ? g : 0);
    v.bed("onHard", "action", land === "hard" ? g : 0);
    v.bed("flame", "action", l ? clamp01(l.flame) : j.on && j.kind === "fire" ? 1 : 0, 0.97 + 0.05 * Math.sin(this.time * 3));

    if (l) {
      // One sound for each drop that falls. The first number only says where the count stands.
      if (this.drops >= 0 && l.drips > this.drops) v.play("drip", { group: "action", rate: 0.92 + Math.random() * 0.16 });
      this.drops = l.drips; this.nextDrip = this.time + 0.4;
      return;
    }
    this.drops = -1;
    if (dry && this.time > this.nextDrip) {
      v.play("drip", { group: "action", rate: 0.92 + Math.random() * 0.16 });
      this.nextDrip = this.time + 0.42 + Math.random() * 0.25;
    } else if (!dry) this.nextDrip = this.time + 1.7; // first the pipe coughs
  }

  /** Each swallow is higher than the one before, like a bottle under a tap. So the ear knows how full the tank is. */
  private tankSounds(s: LevelState) {
    if (s.tank > this.tank && Math.floor(s.tank * SWALLOWS) > Math.floor(this.tank * SWALLOWS) && this.time > this.nextGlug && s.phase !== "bossIntro") {
      this.voices.play("glug", { group: "action", rate: 0.8 * 2 ** (s.tank * 1.1) });
      this.nextGlug = this.time + 0.09;
      if (s.tank >= 1) this.voices.play("full", { group: "action", note: this.player.tone(79), at: this.voices.now + 0.12 });
    }
    this.tank = s.tank;
  }

  private fires(s: LevelState) {
    let small = 0, big = 0, near = 0, fog = 0;
    for (const f of s.fires) {
      if (f.size <= 0) continue;
      const d = far(f.pos, s.rocket.pos), w = (1 - 0.92 * clamp01(f.under ?? 0)) / (1 + (d / 11) ** 2), b = clamp01((f.size - 1.5) / 2.5);
      small += w * (1 - b) * clamp01(f.size); big += w * b * (0.6 + 0.4 * (f.size / 5)); near += w * f.size / 5; fog += (w * f.size * (f.fog ?? 0)) / 5;
    }
    // Behind fog a fire is dull. In the light it is clear.
    const cut = near > 0 ? 16000 * (450 / 16000) ** (fog / near) : 16000;
    // On the red planet all flames stand tall when the animal breathes out, and duck when it breathes in.
    const tall = 1 + 0.35 * (s.breath ?? 0); small *= tall; big *= tall;
    this.voices.bed("fireSmall", "world", Math.min(1.2, small * 1.3), 1, cut);
    this.voices.bed("fireBig", "world", Math.min(1.25, big * 1.25), 0.94 + 0.06 * Math.min(1, near), cut);
    if (near > 0.05 && this.time > this.nextSnap) {
      this.voices.play("snap", { group: "world", gain: Math.min(1, near * 1.5) * (0.4 + 0.7 * Math.random()), rate: 0.75 + Math.random() * 0.6, pan: Math.random() - 0.5, ...(cut < 15000 && { cut: 2 * cut }) });
      this.nextSnap = this.time + 0.12 - Math.log(1 - Math.random()) * mix(0.9, 0.28, near);
    }
  }

  private rocket(s: LevelState) {
    const r = s.rocket, flying = FLYING.has(s.phase), v = clamp01(r.speed / 22), ring = s.phase === "launch" ? s.launchRing : 0;
    const up = s.phase === "climb" || s.phase === "launch" || s.phase === "exit" ? 1 : 0.55;
    // While the ring fills, the engine wakes up.
    this.voices.bed("engine", "world", ring > 0.02 && r.speed < 1 ? 0.3 + ring * 0.9 : flying ? (0.35 + 0.65 * v) * up : 0, ring > 0.02 && r.speed < 1 ? 0.6 + ring * 0.5 : 0.75 + 0.5 * v + (s.boost ? 0.15 : 0), 1200 + 5000 * v);
    if (s.phase === "launch" && r.speed < 1) {
      const n = ring <= 0.02 ? 0 : ring < 0.31 ? 1 : ring < 0.62 ? 2 : 3; // 3, 2, 1
      if (n > this.counted) { this.voices.play("count", { group: "reward", note: this.player.step([0, 1, 2][n - 1]) - 12 }); }
      this.counted = n;
    }
    // A short breath of the side thrusters at the start of each lean.
    if (flying && Math.abs(r.bank) > 0.35 && Math.sign(r.bank) !== this.bank) { this.voices.play("thruster", { group: "world", pan: -Math.sign(r.bank) * 0.5, rate: 0.9 + Math.random() * 0.2 }); this.bank = Math.sign(r.bank); }
    else if (Math.abs(r.bank) < 0.12) this.bank = 0;
  }

  private air(s: LevelState, place: PlaceSound | null) {
    const v = clamp01(s.rocket.speed / 20), lean = Math.abs(s.rocket.bank);
    const a: Air | null = !place || s.phase === "lost" || s.phase === "won" ? null : s.phase === "inside" || s.phase === "enter" ? place.air.inside : s.phase === "launch" || s.phase === "climb" || s.phase === "boss" || s.phase === "bossIntro" || s.phase === "bossOut" ? { sound: "wind", gain: 0.45, rate: 1, cut: 2400 } : place.air.planet;
    if (a) this.voices.bed(a.sound, "world", a.gain * (0.6 + 0.9 * v + 0.5 * lean), a.rate * (0.9 + 0.35 * v), a.cut * (1 + v + lean), "air");
    else this.voices.bed("wind", "world", 0, 1, 1000, "air");
    if (s.phase === "inside" && place?.drips && this.time > this.nextDrop) {
      this.voices.play("drip", { group: "world", gain: 0.3 + Math.random() * 0.4, rate: 0.7 + Math.random() * 0.5, pan: Math.random() * 1.2 - 0.6 });
      this.nextDrop = this.time + place.drips * (0.4 + 1.2 * Math.random());
    }
  }

  /** The climb: things rush past, and the monster snores until somebody comes too close. */
  private passing(s: LevelState) {
    const r = s.rocket.pos;
    // The rules say when to fly around it. That is for the next one above.
    let next = -1, least = 80;
    if (s.tip === "wake") for (const t of s.things) if (t.kind === "monster" && t.pos[1] - r[1] > 0 && t.pos[1] - r[1] < least) { least = t.pos[1] - r[1]; next = t.id; }
    for (const t of s.things) {
      const dy = t.pos[1] - r[1], was = this.side.get(t.id), dx = t.pos[0] - r[0];
      if (dy < 20 && dy > -4) this.side.set(t.id, dy);
      if (was !== undefined && was > 0 && dy <= 0 && t.kind !== "sprinkle" && this.time > this.lastWhoosh + 0.2) {
        const near = 1 - clamp01((Math.abs(dx) - 1) / 9);
        if (near > 0.1) this.voices.play("whoosh", { group: "world", gain: 0.35 + 0.75 * near, pan: dx / 9, rate: (0.75 + 0.35 * Math.random()) / Math.sqrt(Math.max(0.7, t.r)) });
        this.lastWhoosh = this.time;
      }
      if (t.kind !== "monster" || dy < -2 || (dy > 30 && t.id !== next)) continue;
      if ((t.alert > 0.3 || t.id === next) && !this.awake.has(t.id)) {
        this.awake.add(t.id);
        this.voices.stop(this.snore, 0.05); this.snore = null;
        this.voices.play("wake", { group: "danger", pan: dx / 12 }); this.voices.duck("music", 7, 1.3); this.voices.duck("world", 5, 1.3); this.voices.duck("reward", 5, 1.3);
      } else if (t.alert < 0.1 && !this.awake.has(t.id) && t.id !== next && this.time > this.nextSnore) {
        this.snore = this.voices.play("snore", { group: "boss", gain: mix(1, 0.3, dy / 30), pan: dx / 12 });
        this.nextSnore = this.time + 2.9;
      }
    }
  }

  private walk(s: LevelState, boss: BossSound) {
    const b = s.boss!, moved = Math.hypot(b.pos[0] - this.boss[0], b.pos[1] - this.boss[1]);
    this.boss = [b.pos[0], b.pos[1]];
    if (boss.step && (b.act === "idle" || b.act === "back") && moved < 2) {
      this.walked += moved;
      if (this.walked > boss.step.stride) { this.walked = 0; this.voices.play(boss.step.sound, { group: "boss", gain: 0.85 + Math.random() * 0.2, rate: (0.94 + Math.random() * 0.1) * (1 + 0.04 * b.stage), pan: b.pos[0] / 16 }); }
    }
    if (b.act === "open" && boss.open.again) {
      if (b.t < 0.2) this.nextPull = this.time + 1.2;
      else if (this.time > this.nextPull) { this.voices.play(boss.open.again, { group: "boss", pan: b.pos[0] / 16, rate: 0.94 + Math.random() * 0.12 }); this.nextPull = this.time + (boss.open.every ?? 1.2); }
    }
  }
}
