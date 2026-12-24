/**
 * The looks that the rocket wears: colours for the water, and bits that stay behind the flame of the engine.
 * Colours and shapes come from src/looks.ts. Without a look nothing here does anything.
 */
import { Color, Vector3 } from "three";
import type { LevelSetup, V3 } from "../../contract.ts";
import { TRAIL_LOOKS, WATER_LOOKS, type LookStyle } from "../../looks.ts";
import { look as light } from "../shade.ts";
import type { Emit } from "./emit.ts";
import { CELL } from "./maps.ts";
import type { Bit, Pool } from "./pool.ts";

const linear = (s: LookStyle) => s.colors.map((c) => { const { r, g, b } = new Color(c); return [r, g, b] as const; });
const WATERS = Object.fromEntries(Object.entries(WATER_LOOKS).map(([k, s]) => [k, linear(s)])), TRAILS = Object.fromEntries(Object.entries(TRAIL_LOOKS).map(([k, s]) => [k, linear(s)]));

/** For the shader of the jet. `uDress`: 0 plain, 1 bands, 2 glitter, 3 swirl. */
export const DRESS = { uDress: { value: 0 }, uTints: { value: Array.from({ length: 6 }, () => new Vector3()) } };
const PAINTS = { bands: 1, glitter: 2, swirl: 3 } as const;

export type Wear = NonNullable<LevelSetup["wear"]>;

/** Colours the bits of water. It counts and never asks for a random number, so plain water stays as it was. */
export class WaterTint {
  look: Wear["water"];
  private turn = 0;
  use(look: Wear["water"]) {
    if (look === this.look) return;
    this.look = look; DRESS.uDress.value = look ? PAINTS[WATER_LOOKS[look].paint!] : 0;
    if (look) DRESS.uTints.value.forEach((v, i) => { const c = WATERS[look][i % WATERS[look].length]; v.set(c[0], c[1], c[2]); });
  }
  /** `part` 0 to 1: how much of the colour. Sheets keep more white than drops. */
  dress(b: Bit, part = 1) {
    const look = this.look; if (!look) return;
    const all = WATERS[look], i = this.turn++;
    if (look === "gold") {
      if (i % 5 > 1) return; // most of it is clear water, the rest sparkles
      const c = all[i % all.length], k = 1 + 1.5 * part; b.r = c[0] * k; b.g = c[1] * k; b.b = c[2] * k; b.glow = 0.75; if (b.cell === CELL.drop && i % 5 === 0) { b.cell = CELL.star; b.size *= 1.7; b.stretch = 0; b.spin = 5; b.angle = i; } return;
    }
    const c = all[i % all.length]; b.r += (c[0] * 1.15 - b.r) * part; b.g += (c[1] * 1.15 - b.g) * part; b.b += (c[2] * 1.15 - b.b) * part; b.glow = 0.6 * part; b.size *= 1.15; // a little own light and size: colours must show at night too
  }
}

/** Bits in one second when the rocket hovers, and how many more at full speed. Sprinkles are a fine shower: small, so that nobody takes them for the sprinkles to collect. */
const RATE = { stars: 15, bubbles: 9, sprinkles: 25 } as const, FAST = 0.85;
/** `from`: metres behind the engine where the bits begin. `wide`: how far beside it. `keep`: part of the speed of the rocket that they keep. In space the flame reaches to the edge of the screen, so there they start beside it and stay longer. */
const OVER_GROUND = { from: 0.95, wide: 0.26, keep: 0.62 }, IN_SPACE = { from: 0.45, wide: 0.42, keep: 0.86 };

export class Trail {
  look: Wear["trail"];
  private readonly at: V3 = [0, 0, 0];
  private readonly vel: V3 = [0, 0, 0];
  private known = false; private due = 0; private turn = 0;

  constructor(private readonly pool: Pool, private readonly emit: Emit) {}

  /** The engine ran in this frame. The bits keep a part of the speed of the rocket, so that they stay behind it and do not shoot at the camera. */
  update(pos: V3, back: V3, power: number, dt: number) {
    const { at, vel } = this, d = Math.hypot(pos[0] - at[0], pos[1] - at[1], pos[2] - at[2]);
    if (!this.known || d > 6 || dt <= 0) { for (let i = 0; i < 3; i++) { at[i] = pos[i]; vel[i] = 0; } this.known = true; if (dt <= 0) return; }
    const k = 1 - Math.exp(-10 * dt); for (let i = 0; i < 3; i++) vel[i] += ((pos[i] - at[i]) / dt - vel[i]) * k;
    const look = this.look;
    if (look) {
      const speed = Math.hypot(vel[0], vel[1], vel[2]); this.due += dt * RATE[look] * (1 + FAST * Math.min(1, speed / 9)) * Math.max(0.75, this.emit.many) * Math.min(1, power * 2);
      const n = Math.floor(this.due); this.due -= n; for (let i = 0; i < n; i++) this.bit(pos, back, (i + 0.5) / n, dt);
    }
    for (let i = 0; i < 3; i++) at[i] = pos[i];
  }

  private bit(pos: V3, back: V3, late: number, dt: number) {
    // Over ground the bits float away level and a little up, or they would vanish in the grass. In space they sink, away from the rocket and from what is ahead. There the camera is far, so they are larger.
    const u = this.emit.up(pos, this.high), ball = light.uGlobe.value > 0.5, dip = back[0] * u[0] + back[1] * u[1] + back[2] * u[2], lift = ball ? 0.45 - dip : -1 - dip;
    const { pool, emit, vel } = this, look = this.look!, all = TRAILS[look], c = all[this.turn++ % all.length], { from, wide: w, keep } = ball ? OVER_GROUND : IN_SPACE;
    const x = pos[0] + back[0] * from - vel[0] * dt * late + emit.range(-w, w), y = pos[1] + back[1] * from - vel[1] * dt * late + emit.range(-w, w), z = pos[2] + back[2] * from - vel[2] * dt * late + emit.range(-w, w);
    const b = pool.start(look === "stars" ? CELL.sweet : look === "bubbles" ? CELL.bubble : CELL.stick, x, y, z), out = emit.range(1.2, 3), j = 0.9;
    b.vx = vel[0] * keep + (back[0] + u[0] * lift) * out + emit.range(-j, j); b.vy = vel[1] * keep + (back[1] + u[1] * lift) * out + emit.range(-j, j); b.vz = vel[2] * keep + (back[2] + u[2] * lift) * out + emit.range(-j, j); b.drag = 0.9;
    b.angle = emit.rnd() * 6.283; b.life = emit.range(1.0, 1.6); b.r = c[0]; b.g = c[1]; b.b = c[2];
    if (look === "stars") { b.size = emit.range(0.26, 0.5); b.from = 0.7; b.spin = emit.range(-3, 3); b.glow = 0.7; b.gravity = 0.3; }
    else if (look === "sprinkles") { b.size = emit.range(0.17, 0.27); b.from = 1; b.spin = emit.range(-5, 5); b.glow = 0.4; b.gravity = 0.8; }
    else { b.size = emit.range(0.26, 0.58); b.from = 0.45; b.angle = 0; b.glow = 0.7; b.r *= b.r; b.g *= b.g; b.b *= b.b; b.gravity = -0.5; } // it stands upright, so that the window shines at the top
    if (!ball) b.size *= 1.25;
    pool.addExtra(emit.now);
  }
  private readonly high: V3 = [0, 1, 0];
  clear() { this.known = false; this.due = 0; }
}
