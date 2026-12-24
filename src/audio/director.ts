import type { AudioApi, Ev, LevelState, Look, Phase, Tool, V3 } from "../contract.ts";
import { Beds } from "./beds.ts";
import type { BossSound, Levels, PlaceSound } from "./kinds.ts";
import { Mixer } from "./mixer.ts";
import { celebration as pinkParty, climb, loss, title, win } from "./music/pieces.ts";
import { Player } from "./music/player.ts";
import { isLook, putOn } from "./looks.ts";
import { clamp01 } from "./scale.ts";
import { Voices, type Play, type Voice } from "./voices.ts";

const HIT: Partial<Record<Tool, string>> = { wheel: "wheelHit", star: "starHit", ornament: "ornamentHit", land: "landHit" };
const SHOOT: Partial<Record<Tool, string>> = { wheel: "wheelGo", star: "starGo", ornament: "ornamentGo", land: "landGo", fire: "flameGo" };
/** Wheel: it bounces. Star: it shoots up. Ornament: it rings, ding-dong. Land: it drops into the hand. */
const CAUGHT: Record<string, [string, number[], number]> = { wheel: ["mallet.72", [0, 2, 0, 2], 0.11], star: ["bell.86", [0, 2, 4, 7], 0.05], ornament: ["bell.74", [4, 2], 0.19], land: ["mallet.72", [3, 0], 0.13] };
const GET: Record<string, string> = { wheel: "getWheel", star: "getStar", ornament: "getOrnament", land: "getLand", icechunk: "getOrnament", shell: "getLand" };

/** Turns the events and the state of the game into sound and music. It knows any kind of sound clock, so tests can run it faster than time. */
export class Director {
  readonly mixer: Mixer;
  readonly voices: Voices;
  readonly player: Player;
  private readonly beds: Beds;
  place: PlaceSound | null = null;
  boss: BossSound | null = null;
  private chain = 0;
  private chainUntil = 0;
  private sign: Voice | null = null;
  private seen = 0;
  private flame = false;
  private inLevel = false;
  private readonly ctx: BaseAudioContext;

  constructor(ctx: BaseAudioContext, to?: AudioNode) {
    this.ctx = ctx;
    this.mixer = new Mixer(ctx, to);
    this.voices = new Voices(ctx, this.mixer);
    this.player = new Player(ctx, this.voices, this.mixer);
    this.beds = new Beds(this.voices, this.player);
  }

  /** Runs on a timer of its own, about 40 times per second. `ahead` is how far the music is planned. */
  tick(ahead?: number) {
    if (!this.inLevel && !this.player.wanted && this.voices.has("music")) this.player.change(title, "now", 0.2);
    this.player.tick(ahead);
    this.mixer.update();
    // Nobody updates the game: it is paused. The world holds its breath, and the music steps back.
    if (this.inLevel && this.ctx.currentTime - this.seen > 0.3) { this.voices.hush(); this.mixer.duck("music", 9, 0.2); }
  }

  update(s: LevelState | null, dt: number, levels?: Levels) {
    this.seen = this.ctx.currentTime;
    if (!s) {
      if (this.inLevel) { this.inLevel = false; this.voices.hush(); this.player.mood.rest = false; this.player.change(title, "bar", 0.3); }
      return;
    }
    if (!this.inLevel) { this.inLevel = true; this.music(s.phase); }
    const m = this.player.mood;
    m.heat = s.phase === "planet" ? Math.max(s.heat, clamp01((fullness(s) - 0.45) * 1.4)) : 0;
    m.fires = 0; for (const f of s.fires) if (f.size > 0) m.fires++;
    m.climb = s.climb; m.party = s.party; m.friends = s.friends?.shown ?? 0;
    m.stage = s.phase === "bossIntro" ? -1 : s.boss?.stage ?? 0;
    m.rest = s.phase === "gift" || s.phase === "won" || s.phase === "lost";
    const flame = s.jet.on && s.jet.kind === "fire";
    if (flame && !this.flame) this.say("flameGo", "action");
    this.flame = flame;
    this.beds.update(s, dt, this.place, this.boss, levels);
  }

  private say(name: string, group: Play["group"], more: Partial<Play> = {}): Voice | null {
    return this.voices.play(name, { group, rate: 0.96 + Math.random() * 0.08, ...more });
  }
  private pan(s: LevelState, pos: V3): number {
    if (s.phase === "climb" || s.phase === "boss" || s.phase === "bossIntro") return (pos[0] - s.rocket.pos[0]) / 16;
    return 0; // on a globe the camera turns, so left and right are not known here
  }
  /** Pickups climb the scale while they come quickly, and start again after a pause. */
  private climbStep(max = 10): number {
    const t = this.ctx.currentTime;
    this.chain = t < this.chainUntil ? Math.min(max, this.chain + 1) : 0;
    this.chainUntil = t + 1.5;
    return this.player.step(this.chain);
  }

  /** Danger: the rest of the world steps back while the sign sounds. */
  private warn(name: string | null, seconds: number, more: Partial<Play> = {}): Voice | null {
    for (const g of ["music", "world", "action", "reward", "boss"] as const) this.mixer.duck(g, g === "music" ? 10 : g === "world" ? 10 : 9, seconds);
    this.mixer.update();
    return name ? this.voices.play(name, { group: "danger", ...more }) : null;
  }

  /** A line is spoken now: the music makes room for it. Call it again as long as the voice speaks. */
  talk() { this.mixer.duck("music", 6, 0.3); this.mixer.duck("world", 3, 0.3); }

  /** The player tapped a thing, and the rocket is on its way. */
  private target(thing: boolean) {
    this.voices.play("tap", { group: "screen", note: this.player.step(2) + 12, gain: thing ? 1.5 : 0.7 });
    if (thing) this.voices.play("mallet.72", { group: "screen", note: this.player.step(4) + 12, gain: 0.7, at: this.ctx.currentTime + 0.06 });
  }

  event(e: Ev, s: LevelState) {
    const p = this.player, mix = this.mixer, told = this.beds.tell(e, s);
    switch (e.e) {
      case "phase": this.beds.enter(); this.music(e.phase); break;
      case "launch":
        this.say("launch", "action", { rate: 0.95 + 0.07 * e.good, gain: 0.8 + 0.2 * e.good });
        if (e.good > 0.8) for (const [i, n] of [2, 4, 5].entries()) this.voices.play("bell.74", { group: "reward", note: p.step(n) + 12, gain: 1.3, at: this.ctx.currentTime + 0.12 + i * 0.08 });
        p.change(climb, "now", 0.9);
        break;
      case "pickup": {
        const pan = this.pan(s, e.pos);
        if (e.kind === "sprinkle") { this.voices.play("sprinkle", { group: "reward", note: this.climbStep() + 12, pan }); break; }
        if (e.kind === "present") { this.voices.play("present", { group: "reward", note: this.climbStep(6) }); break; }
        if (e.kind === "racecar") { this.say("carPush", "action"); mix.duck("music", 4, 0.9); break; }
        // Each weapon has its own material and its own little tune, so that the ear knows what is in the hand.
        this.say(GET[e.kind] ?? "getOrnament", "reward", { pan, gain: 1.7 });
        const [inst, steps, gap] = CAUGHT[e.kind] ?? CAUGHT.ornament;
        for (const [i, up] of steps.entries()) this.voices.play(inst, { group: "reward", note: p.step(up) + (inst === "mallet.72" ? 0 : 12), gain: 0.9, at: this.ctx.currentTime + 0.05 + i * gap });
        break;
      }
      case "swap": this.say("swap", "screen"); break;
      case "shoot": { const n = SHOOT[e.tool]; if (n && e.tool !== "fire") this.say(n, "action"); break; }
      case "empty": this.beds.dry(); break;
      case "refill": if (e.full) this.say("jetStop", "action", { gain: 0.8 }); break; // a dip into the lake. The swallows follow the tank
      case "fireSmaller": {
        const f = s.fires.find((x) => x.id === e.id), left = Math.ceil(f?.size ?? 1);
        this.say("puff", "action", { rate: 1.22 - left * 0.06 });
        this.voices.play("mallet.72", { group: "reward", note: p.step(5 - left), gain: 0.8 });
        break;
      }
      case "fireOut": this.fireOut(e.last, s); break;
      case "fireFed": this.beds.fed(s, e.id, this.place); break;
      case "houseLost": this.say("houseLost", "world"); mix.duck("music", 5, 1.2); break;
      case "bossSign": {
        const len = s.boss?.len || 1.9;
        // The breath of the sign ends exactly when the attack starts.
        this.voices.stop(this.sign);
        this.sign = this.boss ? this.warn(this.boss.sign(e.what), // null: the boss gives its sign itself, and the rest still steps back
          len + 0.1, { rate: Math.max(0.68, Math.min(1.35, (this.boss.signLength?.(e.what) ?? 1.9) / len)) }) : null;
        break;
      }
      case "bossAttack":
        this.voices.stop(this.sign, 0.05); this.sign = null;
        if (this.boss) this.warn(this.boss.attack(e.what), 0.6, this.boss.attackLength ? { rate: this.boss.attackLength / (s.boss?.len || 1) } : {});
        break;
      case "bossOpen":
        if (this.boss?.open.sound) this.say(this.boss.open.sound, "boss", { rate: 1 });
        if (s.phase === "bossIntro" && this.boss) p.change(this.boss.music, "now", 1.4);
        break;
      case "bossHit": {
        const pan = this.pan(s, e.pos), t = this.ctx.currentTime;
        // Water that hits speaks for itself.
        if (e.tool !== "water" && e.tool !== "fire") this.say(HIT[e.tool] ?? "wheelHit", "action", { pan, gain: 1.2 });
        for (const [i, n] of (this.boss?.hit(e.stage) ?? []).entries()) this.say(n, "boss", { at: t + 0.05 + i * 0.28, pan, rate: 1, gain: 1.35 });
        mix.duck("music", 12, 0.9); // the reward for the plan: everybody listens to the crack
        // The opposite of "ouch": bright, and it climbs. Every mark that the boss loses climbs higher.
        for (const [i, n] of [0, 2, 4, 5, 7].entries()) this.voices.play(i < 3 ? "bell.74" : "bell.86", { group: "reward", note: p.step(n + e.stage - 1) + 12, gain: 1.8, at: t + 0.1 + i * 0.075 });
        break;
      }
      case "bossWrong": { const n = this.boss?.wrong(e.tool, s.boss?.v ?? {}); if (n) this.say(n, "boss", { pan: this.pan(s, e.pos) }); break; }
      case "bossDone": {
        const t = this.ctx.currentTime;
        if (this.boss) this.voices.play(this.boss.out, { group: "boss", at: t + 0.5 });
        p.change(win, "now", 3.1); // the fight stops at once, and the shell has the stage
        break;
      }
      case "bump": if (!told) this.say("bump", "action", { pan: this.pan(s, e.pos) }); break;
      case "hurt": { // A camera flash is a joke that costs a heart. So the click comes first, and the "ouch" is smaller.
        const flash = e.by === "flash"; this.voices.play("hurt", { group: "danger", ...(flash && { at: this.ctx.currentTime + 0.2, gain: 0.55, rate: 1.2 }) });
        for (const g of ["music", "world", "boss", "action"] as const) mix.duck(g, g === "music" ? 14 : 8, 0.5); this.beds.hurt(); break;
      }
      case "goal": this.target(e.kind !== "spot"); break; // plain ground answers too, but softer
      case "heal": for (const [i, n] of [0, 4, 7].entries()) this.voices.play("bell.74", { group: "reward", note: p.step(n) + 12, gain: 1.1, at: this.ctx.currentTime + i * 0.12 }); this.say("getStar", "reward", { gain: 1.2 }); break;
      case "wash": this.say("wash", "action"); break;
      case "give": this.voices.play("give", { group: "reward", rate: 0.93 + Math.random() * 0.16 }); if (this.boss?.after && Math.random() < 0.4) this.voices.play(this.boss.after, { group: "world", at: this.ctx.currentTime + 0.9 }); break;
      case "party": {
        const t = this.ctx.currentTime;
        // One breath of silence in the music, and the light runs over the planet.
        mix.duck("music", 16, 2.0);
        this.voices.play("sweep", { group: "reward", rate: 2 ** (p.key / 12), rank: 5 });
        this.voices.play("cheer", { group: "reward", at: t + 1.9, gain: 1.1 });
        this.voices.play("cheer", { group: "reward", at: t + 2.35, gain: 0.9, rate: 1.09, pan: 0.4 });
        break;
      }
      case "power":
        if (isLook(e.power)) { putOn(e.power, this.voices, p); this.voices.play("cheer", { group: "reward", at: this.ctx.currentTime + 0.65, gain: 0.9 }); mix.duck("music", 7, 1.3); break; } // no new power, so not the great chord
        this.voices.play("power", { group: "reward", rate: 2 ** (p.key / 12) }); this.voices.play("cheer", { group: "reward", at: this.ctx.currentTime + 1, gain: 0.9 }); mix.duck("music", 7, 1.3); break;
      case "thaw": case "flood": case "cut": case "meet": case "breath":
        if (!told && e.e === "cut") this.say("getOrnament", "reward", { gain: 1.2 });
        break;
      case "won": break; // the power already sings, and the celebration goes on
      case "lost": break; // the phase "lost" brings the falling tune
    }
  }

  private fireOut(last: boolean, s: LevelState) {
    const p = this.player, t = this.ctx.currentTime;
    // "last" is the last one here. The planet is saved only when none hides inside, and that one gets the great breath.
    const saved = last && (s.phase === "inside" || !s.opening);
    if (saved) {
      p.change(null, "now");
      for (const g of ["world", "action"] as const) this.mixer.duck(g, 8, 1.2);
      this.voices.play("lastOut", { group: "reward", rate: 2 ** (p.key / 12), rank: 5 });
      return;
    }
    this.say("fireOut", "reward");
    // The whole planet cools a little: one soft breath of fresh air, and it sinks.
    if (s.phase === "planet" && s.heat > 0.12) this.voices.play("wind", { group: "reward", at: t + 0.35, rate: 1.25, gain: 1.6, cut: 3200, length: 0.55, fadeIn: 0.25, fadeOut: 0.75 });
    this.mixer.duck("music", 5, 0.7);
    for (const [i, n] of [0, 2, 3, 5].entries()) this.voices.play("mallet.72", { group: "reward", note: p.step(n), gain: 0.95, at: t + 0.1 + i * 0.09 });
    this.voices.play("bell.86", { group: "reward", note: p.tone(p.step(8)), gain: 0.9, at: t + 0.46 });
  }

  /** Which music belongs to which part of a level. Null is silence, and it is meant. */
  private music(phase: Phase) {
    const p = this.player, place = this.place, celebration = place?.party ?? pinkParty;
    switch (phase) {
      case "launch": p.change(null, "beat"); break; // only the engine and the count
      case "climb": if (p.wanted !== "climb") p.change(climb, "beat"); break;
      case "planet": if (place && p.wanted !== "planet") p.change(place.planet, "bar"); break;
      case "enter": p.change(null, "beat"); break; // the dark is quiet first
      case "inside": if (place && p.wanted !== "inside") p.change(place.inside, "now", 1.2); break;
      case "exit": case "bossIntro":
        if (p.wanted) p.change(null, "now");
        if (phase === "bossIntro" && this.boss) this.voices.play(this.boss.intro.sound, { group: "boss", at: this.ctx.currentTime + this.boss.intro.after });
        break;
      case "boss": if (this.boss && p.wanted !== this.boss.music.id) p.change(this.boss.music, "now"); break;
      case "presents": if (p.wanted === "win") p.change(celebration, "end"); else if (p.wanted !== "celebration") p.change(celebration, "now", 0.4); break;
      case "gift": case "won": if (p.wanted !== "celebration") p.change(celebration, "bar"); break;
      case "lost": p.change(loss, "now", 0.55); break; // a short silence, then the tune falls down the stairs
      case "arrive": case "bossOut": break;
    }
  }

  /** `sound` may also be the name of a look that the player puts on. */
  ui(sound: Parameters<AudioApi["ui"]>[0] | Look) {
    const p = this.player;
    if (isLook(sound)) { putOn(sound, this.voices, p); return; }
    switch (sound) {
      case "tap": this.voices.play("tap", { group: "screen", note: p.tone(84) }); break;
      case "back": this.voices.play("back", { group: "screen", note: p.tone(79) }); break;
      case "choose": this.voices.play("choose", { group: "screen", rate: 2 ** (p.key / 12) }); break;
      case "blocked": this.voices.play("blocked", { group: "screen" }); break;
      case "open": this.voices.play("open", { group: "screen" }); this.mixer.duck("music", 5, 1.2); break;
    }
  }
}

/** How big the fires are together, 0 to 1. */
function fullness(s: LevelState): number {
  let sum = 0;
  for (const f of s.fires) sum += f.size;
  return s.fires.length ? sum / s.fires.length / 5 : 0;
}
