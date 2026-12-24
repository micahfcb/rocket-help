/**
 * What the water does on its way and where it lands: drops that leave the jet, splash on ground, wet marks that run
 * and dry, thin wisps and passing drops at the tips of a flame, and the last drips of an empty tank.
 * The steam at a wet root belongs to the fire, because the rules say there how well the water hits.
 */
import type { Jet, V3 } from "../../contract.ts";
import { MARK, type Decals } from "./decals.ts";
import type { Emit } from "./emit.ts";
import { tall, type Fires } from "./fires.ts";
import type { JetRibbon } from "./jet.ts";

const SPOTS = 10;
type Spot = { pos: V3; n: V3; size: number; wet: number; seed: number };

/** Below this pressure the jet breaks up into single drops. */
const DROPS = 0.2;

export class Water {
  /** Pressure as it is drawn and heard: with the small beat of a pump, and a stutter when it runs dry. */
  pressure = 0;
  /** Counts the drips of an empty tank. For the sound. */
  drips = 0;
  /** 0 to 1: how hard the water lands on ground. For the sound. */
  lands = 0;
  private spray = 0; private hit = 0; private pass = 0; private drip = 0; private ring = 0;
  /** Seconds until a wet spot is dry. */ dries = 7;
  private readonly spots: Spot[] = Array.from({ length: SPOTS }, () => ({ pos: [0, 0, 0], n: [0, 1, 0], size: 0, wet: 0, seed: 0 }));
  private readonly rings = Array.from({ length: 4 }, () => ({ pos: [0, 0, 0] as V3, n: [0, 1, 0] as V3, age: 9 }));
  private readonly p: V3 = [0, 0, 0];
  private readonly up: V3 = [0, 1, 0];
  private readonly above: V3 = [0, 1, 0];

  constructor(private readonly ribbon: JetRibbon, private readonly emit: Emit, private readonly decals: Decals, private readonly fires: Fires) {}

  update(jet: Jet | null, dt: number) {
    const { emit, ribbon } = this, now = emit.now, on = !!jet?.on && jet.kind === "water", full = on ? jet!.pressure : 0;
    // Near the end the pump catches air: the pressure stutters, then only drops fall.
    const air = Math.max(0, Math.min(1, (0.55 - full) / 0.45)), cough = air > 0 ? 0.5 + 0.5 * Math.sin(now * 23) * Math.sin(now * 13.7 + 1) : 1;
    const target = full < DROPS ? 0 : Math.min(1, full * (1 - air * 0.75 * (1 - cough)) * (0.97 + 0.03 * Math.sin(now * 40)) + 0.06);
    this.pressure = target; this.lands = 0;
    if (jet) { if (jet.kind === "water" || ribbon.flying) ribbon.remember(jet, target, now); }
    const line = ribbon.line, last = ribbon.parts * 4; emit.own = true;

    if (ribbon.flying) {
      // Drops leave the outer half of the jet and keep its speed.
      this.spray += dt * 62 * emit.many * (0.45 + 0.55 * this.pressure);
      while (this.spray > 1) {
        this.spray -= 1;
        const i = Math.floor(emit.range(0.22, 0.98) * ribbon.parts) * 4; if (line[i + 3] < 0.15) continue;
        const speed = 9, l = Math.hypot(line[i + 4] - line[i], line[i + 5] - line[i + 1], line[i + 6] - line[i + 2]) || 1, s = i / last, w = 0.12 + 0.35 * s, k = speed / l, j = 0.9 + s;
        emit.drop(line[i] + emit.range(-w, w), line[i + 1] + emit.range(-w, w), line[i + 2] + emit.range(-w, w), (line[i + 4] - line[i]) * k + emit.range(-j, j), (line[i + 5] - line[i + 1]) * k + emit.range(-j, j) + 0.6, (line[i + 6] - line[i + 2]) * k + emit.range(-j, j), emit.range(0.07, 0.15), emit.range(0.22, 0.5));
      }
    }
    // The end of the jet meets the ground.
    const power = ribbon.arrives;
    if (jet && power > 0.15 && ribbon.flying) {
      const p = this.p, n = jet.hit ?? this.up; p[0] = line[last]; p[1] = line[last + 1]; p[2] = line[last + 2];
      const fire = this.fires.near(p, 0.5), root = fire ? fire.wet : 0;
      if (jet.hit) {
        this.lands = power * (1 - root * 0.6);
        this.hit += dt * 15 * (root > 0.2 ? 0.55 : 1);
        while (this.hit > 1) { this.hit -= 1; emit.splash(p, n, 0.62 * power + 0.1, 1.5, 4); if (emit.rnd() < 0.35 * emit.many && root < 0.2) emit.mist(p, n, 0.9 + 0.5 * power, 0.32); }
        // Marks belong on ground, also on a steep hill (0.40 is the steepest of all planets). Water on a wall, a boss or something that flies leaves none.
        const u = this.above; emit.up(p, u); const ground = n[0] * u[0] + n[1] * u[1] + n[2] * u[2] > 0.35 && this.fires.grounded(p);
        if (ground) this.soak(p, n, dt * power);
        this.ring -= dt; if (ground && this.ring < 0) { this.ring = 0.26; const r = this.rings.reduce((a, b) => (b.age > a.age ? b : a)); r.age = 0; r.pos[0] = p[0]; r.pos[1] = p[1]; r.pos[2] = p[2]; r.n[0] = n[0]; r.n[1] = n[1]; r.n[2] = n[2]; }
      } else {
        // Nothing there: the jet opens into rain.
        this.hit += dt * 26 * emit.many; const i = last - 4, k = 9 / (Math.hypot(line[last] - line[i], line[last + 1] - line[i + 1], line[last + 2] - line[i + 2]) || 1);
        while (this.hit > 1) { this.hit -= 1; emit.drop(p[0], p[1], p[2], (line[last] - line[i]) * k + emit.range(-2, 2), (line[last + 1] - line[i + 1]) * k + emit.range(-2, 2), (line[last + 2] - line[i + 2]) * k + emit.range(-2, 2), emit.range(0.08, 0.17), emit.range(0.35, 0.7)); }
      }
    }
    if (ribbon.flying) this.passTips(dt);

    // Nearly empty: single drops, less and less. They fall soon.
    if (on && full < DROPS) {
      this.drip -= dt;
      if (this.drip <= 0) {
        const left = full / DROPS; this.drip = emit.range(0.16, 0.34) * (1 - 0.7 * left); this.drips++;
        const f = jet!.from, t = jet!.to, l = Math.hypot(t[0] - f[0], t[1] - f[1], t[2] - f[2]) || 1, v = emit.range(0.5, 1.5) * (1 + 3.2 * left) / l;
        const b = emit.front.start(8, f[0], f[1], f[2]); b.size = emit.range(0.17, 0.25); b.from = 0.6; b.life = 1.1; b.r = 0.55; b.g = 0.88; b.b = 1; b.opacity = 0.98; b.drag = 0.1; b.gravity = 8; b.stretch = -0.07; emit.tint.dress(b);
        b.vx = (t[0] - f[0]) * v; b.vy = (t[1] - f[1]) * v; b.vz = (t[2] - f[2]) * v; emit.front.add(now);
      }
    } else this.drip = 0.05;
    emit.own = false;

    for (const s of this.spots) {
      if (s.wet <= 0.01) continue;
      s.wet = Math.max(0, s.wet - dt / this.dries);
      this.decals.add(MARK.wet, s.pos[0], s.pos[1], s.pos[2], s.n[0], s.n[1], s.n[2], s.size, Math.min(1, s.wet * 1.8), 0, s.seed, now * 0.6);
    }
    for (const r of this.rings) { r.age += dt; const t = r.age / 0.5; if (t < 1) this.decals.add(MARK.ripple, r.pos[0], r.pos[1], r.pos[2], r.n[0], r.n[1], r.n[2], 0.25 + 0.95 * (1 - (1 - t) ** 3), 0.24 * (1 - t), 0.2 * (1 - t) + 0.05, r.age * 0.1 + 0.3); }
  }

  /** Water of the rocket lands near here now. */
  at(p: V3) { const { line, parts, flying } = this.ribbon, o = parts * 4; return flying && Math.hypot(line[o] - p[0], line[o + 1] - p[1], line[o + 2] - p[2]) < 2.5; }

  /** The water runs into the nearest wet mark, or starts a new one where the driest was. */
  private soak(p: V3, n: V3, amount: number) {
    let best: Spot | null = null, dry = this.spots[0];
    for (const s of this.spots) { if (s.wet > 0.01 && Math.hypot(s.pos[0] - p[0], s.pos[1] - p[1], s.pos[2] - p[2]) < 0.75) best = s; if (s.wet < dry.wet) dry = s; }
    if (!best) { best = dry; best.pos[0] = p[0]; best.pos[1] = p[1]; best.pos[2] = p[2]; best.n[0] = n[0]; best.n[1] = n[1]; best.n[2] = n[2]; best.size = 0.55; best.wet = 0.02; best.seed = this.emit.rnd(); }
    best.wet = Math.min(1, best.wet + amount * 3); best.size = Math.min(1.9, best.size + amount * 0.9);
  }

  /** Water that crosses only the tips of a fire: drops fly on, thin wisps, nothing else. */
  private passTips(dt: number) {
    const { emit, ribbon } = this, line = ribbon.line;
    for (const f of this.fires.list) {
      if (f.size < 0.1 || f.miss < 0.1) continue;
      // The part of the jet that is nearest to the upper half of the flame.
      const h = tall(f.size) * f.stand * 0.7, x = f.pos[0] + f.normal[0] * h, y = f.pos[1] + f.normal[1] * h, z = f.pos[2] + f.normal[2] * h; let at = 0, d = 1e9;
      for (let i = 0; i < ribbon.parts; i++) { const o = i * 4, l = Math.hypot(line[o] - x, line[o + 1] - y, line[o + 2] - z); if (l < d) { d = l; at = o; } }
      if (d > 3) continue;
      this.pass += dt * (6 + 26 * f.miss) * emit.many;
      while (this.pass > 1) {
        this.pass -= 1; const p = this.p; p[0] = line[at]; p[1] = line[at + 1]; p[2] = line[at + 2];
        const l = Math.hypot(line[at + 4] - p[0], line[at + 5] - p[1], line[at + 6] - p[2]) || 1, k = 8.5 / l;
        if (emit.rnd() < 0.22) emit.wisp(p, f.normal, f.miss);
        else emit.drop(p[0] + emit.range(-0.25, 0.25), p[1] + emit.range(-0.25, 0.25), p[2] + emit.range(-0.25, 0.25), (line[at + 4] - p[0]) * k + emit.range(-1.4, 1.4), (line[at + 5] - p[1]) * k + emit.range(-1, 2), (line[at + 6] - p[2]) * k + emit.range(-1.4, 1.4), emit.range(0.12, 0.22), emit.range(0.4, 0.75));
      }
    }
  }
  clear() { for (const s of this.spots) s.wet = 0; for (const r of this.rings) r.age = 9; this.ribbon.forget(); }
}
