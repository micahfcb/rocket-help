/** The recipes: how each material is thrown into the air. All bits come from fixed pools. */
import type { FxApi, Tier, V3 } from "../../contract.ts";
import { look } from "../shade.ts";
import { CELL } from "./maps.ts";
import { BALL, type Pool } from "./pool.ts";
import type { Solids } from "./solids.ts";
import { WaterTint } from "./wear.ts";

/** How much a tier draws: `many` scales counts, `flames` is cards for each fire, `soft` and `behind` are slots, `trail` are slots for the bits behind the engine. */
export const DETAIL: Record<Tier, { many: number; flames: number; soft: number; behind: number; trail: number }> = {
  low: { many: 0.42, flames: 2, soft: 150, behind: 36, trail: 48 },
  mid: { many: 0.7, flames: 3, soft: 260, behind: 64, trail: 56 },
  high: { many: 1, flames: 4, soft: 384, behind: 96, trail: 84 },
};

const CONFETTI: V3[] = [[0.9, 0.08, 0.1], [0.02, 0.32, 0.8], [0.95, 0.55, 0.03], [0.05, 0.5, 0.16], [0.75, 0.12, 0.5], [0.9, 0.86, 0.75]];

export class Emit {
  now = 0;
  many = 1;
  /** As `many`, but for steam. Steam is the sign that the water works, so weak devices keep most of it. */
  steamy = 1;
  /** Reduced motion: no flashes, half of the drifting bits. */
  calm = false;
  /** Colour of the dark smoke over a flame. */
  readonly smoke: V3 = [0.040, 0.040, 0.050];
  /** The look of the water that the rocket sprays. Water of the planet (geysers, fountains) never wears it. */
  readonly tint = new WaterTint();
  /** True while the bits come from the water of the rocket. */
  own = false;
  private seed = 1234567;
  /** Two directions along the surface of the last `frame` call. */
  private readonly t = [1, 0, 0];
  private readonly b = [0, 0, 1];
  constructor(readonly front: Pool, readonly behind: Pool, readonly solids: Solids) {}

  /** 0 to 1. Own numbers, so that a stepped clock gives the same picture each time. */
  rnd() { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return (s >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.rnd(); }
  /** A whole number of bits for a wished count, right on average. */
  count(n: number, part = this.many) { const k = n * part; return Math.floor(k) + (this.rnd() < k % 1 ? 1 : 0); }

  private frame(n: V3) {
    const flat = Math.abs(n[1]) < 0.9, ax = flat ? 0 : 1, ay = flat ? 1 : 0, t = this.t, b = this.b;
    t[0] = n[1] * 0 - n[2] * ay; t[1] = n[2] * ax - n[0] * 0; t[2] = n[0] * ay - n[1] * ax;
    const l = Math.hypot(t[0], t[1], t[2]) || 1; t[0] /= l; t[1] /= l; t[2] /= l;
    b[0] = n[1] * t[2] - n[2] * t[1]; b[1] = n[2] * t[0] - n[0] * t[2]; b[2] = n[0] * t[1] - n[1] * t[0];
  }
  /** Velocity: `out` along the surface in a random direction, `up` along the normal. Also moves the bit outward by `off` metres. */
  private throwBit(pool: Pool, n: V3, out: number, up: number, off = 0) {
    const a = this.rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), { t, b } = this, q = pool.bit;
    const x = t[0] * c + b[0] * s, y = t[1] * c + b[1] * s, z = t[2] * c + b[2] * s;
    q.vx = x * out + n[0] * up; q.vy = y * out + n[1] * up; q.vz = z * out + n[2] * up; q.x += x * off; q.y += y * off; q.z += z * off;
  }

  /** White, fast, boiling. The sign that the water works. */
  steam(p: V3, n: V3, power: number, spread = 0.4) {
    this.frame(n);
    const b = this.front.start(CELL.puff + Math.floor(this.rnd() * 5), p[0] + n[0] * 0.25, p[1] + n[1] * 0.25, p[2] + n[2] * 0.25);
    b.size = this.range(1.0, 1.7) * (0.55 + 0.6 * power); b.from = 0.26; b.life = this.range(0.75, 1.25) * (0.75 + 0.35 * power); b.angle = this.range(-0.35, 0.35); b.spin = this.range(-0.5, 0.5);
    b.r = 0.95; b.g = 0.98; b.b = 1; b.opacity = 0.92; b.drag = 1.7; b.gravity = -1.6;
    this.throwBit(this.front, n, this.range(0.3, 1.9) * (0.5 + power * 0.6), this.range(2.4, 5.2) * (0.6 + 0.5 * power), this.rnd() * spread);
    this.front.add(this.now);
  }
  /** A spark that runs over the ground to the middle of a fire. */
  gulp(p: V3, n: V3, reach: number, t: V3, b: V3) {
    const a = this.rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), x = t[0] * c + b[0] * s, y = t[1] * c + b[1] * s, z = t[2] * c + b[2] * s, h = this.range(0.15, 0.7), q = this.front.start(CELL.glow, p[0] + x * reach + n[0] * h, p[1] + y * reach + n[1] * h, p[2] + z * reach + n[2] * h);
    q.size = this.range(0.1, 0.2); q.from = 1; q.life = 0.45; q.vx = -x * reach * 2.1; q.vy = -y * reach * 2.1; q.vz = -z * reach * 2.1; q.glow = 1; q.r = 3.2; q.g = 1.3; q.b = 0.3; q.stretch = 0.12;
    this.front.add(this.now);
  }
  /** Thin and small: the water only touched the tips. */
  wisp(p: V3, n: V3, power: number) {
    this.frame(n);
    const b = this.front.start(CELL.wisp + Math.floor(this.rnd() * 2), p[0], p[1], p[2]);
    b.size = this.range(0.55, 0.9) * (0.7 + 0.4 * power); b.from = 0.5; b.life = this.range(0.6, 0.95); b.angle = this.range(-0.3, 0.3); b.opacity = 0.68; b.drag = 1.6; b.gravity = -0.8;
    this.throwBit(this.front, n, this.range(0, 0.5), this.range(1, 1.8), this.rnd() * 0.25); this.front.add(this.now);
  }
  /** Dark smoke over a flame, drawn behind the flames. `heavy` 0 to 1. */
  soot(p: V3, n: V3, size: number, heavy: number, speed = 1) {
    this.frame(n);
    const b = this.behind.start(CELL.puff + Math.floor(this.rnd() * 5), p[0], p[1], p[2]), k = this.range(0.75, 1.1);
    b.size = size * this.range(0.9, 1.45); b.from = 0.38; b.life = this.range(1.7, 2.5); b.angle = this.range(-0.35, 0.35); b.spin = this.range(-0.35, 0.35);
    b.r = this.smoke[0] * k; b.g = this.smoke[1] * k; b.b = this.smoke[2] * k; b.opacity = 0.62 + 0.35 * heavy; b.drag = 0.7; b.gravity = -0.35;
    this.throwBit(this.behind, n, this.range(0, 0.4), this.range(1.5, 2.4) * speed, this.rnd() * size * 0.2); this.behind.add(this.now);
  }
  ember(p: V3, n: V3, out: number, up: number, off: number, size = 0.075) {
    this.frame(n);
    const b = this.front.start(CELL.ember, p[0], p[1], p[2]);
    b.size = size * this.range(0.6, 1.3); b.from = 1.3; b.life = this.range(0.7, 1.5); b.glow = 1; b.r = 5; b.g = this.range(1, 1.9); b.b = 0.15; b.drag = 0.8; b.gravity = -0.9; b.stretch = 0.22;
    this.throwBit(this.front, n, this.range(0, out), this.range(0.5, 1) * up, this.rnd() * off); this.front.add(this.now);
  }
  /** A rolling ball of fire from p. It covers the way (dx, dy, dz) in its life, fast first, and hot air lifts it. */
  fireball(p: V3, dx: number, dy: number, dz: number, size: number, life: number, from: number) {
    const b = this.front.start(CELL.puff + Math.floor(this.rnd() * 5), p[0], p[1], p[2]), drag = 1.4 / life, k = drag / (1 - Math.exp(-1.4)), side = 0.10 * Math.hypot(dx, dy, dz);
    b.size = size * this.range(0.8, 1.2); b.from = from; b.life = life; b.angle = this.rnd() * 6.28; b.spin = this.range(-5, 5); b.glow = BALL; b.drag = drag; b.gravity = -4;
    b.vx = (dx + this.range(-side, side)) * k; b.vy = (dy + this.range(-side, side)) * k; b.vz = (dz + this.range(-side, side)) * k; this.front.add(this.now);
  }
  /** One drop of water with a given speed. */
  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) {
    const b = this.front.start(this.rnd() < 0.25 ? CELL.drops : CELL.drop, x, y, z);
    b.size = b.cell === CELL.drops ? size * 2.6 : size; b.from = 1; b.life = life; b.r = 0.5; b.g = 0.85; b.b = 1; b.opacity = 0.95; b.drag = 0.25; b.gravity = 9; b.stretch = -0.10; this.tint.dress(b);
    b.vx = vx; b.vy = vy; b.vz = vz; this.front.add(this.now);
  }
  /** Water that hits something: torn sheets, then drops. */
  splash(p: V3, n: V3, power: number, sheets: number, drops: number) {
    this.frame(n);
    for (let i = this.count(sheets); i > 0; i--) {
      const b = this.front.start(CELL.sheet + (this.rnd() < 0.5 ? 0 : 1), p[0] + n[0] * 0.12, p[1] + n[1] * 0.12, p[2] + n[2] * 0.12);
      b.size = this.range(0.6, 1.05) * (0.6 + 0.5 * power); b.from = 0.35; b.life = this.range(0.24, 0.4); b.r = 0.62; b.g = 0.88; b.b = 1; b.opacity = 0.82; b.drag = 2.2; b.gravity = 7; b.stretch = 0.09; if (this.own) this.tint.dress(b, 0.6);
      this.throwBit(this.front, n, this.range(1.6, 3.2) * power, this.range(2, 4) * (0.5 + 0.5 * power), 0.12); this.front.add(this.now);
    }
    for (let i = this.count(drops); i > 0; i--) {
      const b = this.front.start(this.rnd() < 0.3 ? CELL.drops : CELL.drop, p[0] + n[0] * 0.15, p[1] + n[1] * 0.15, p[2] + n[2] * 0.15);
      b.size = b.cell === CELL.drops ? this.range(0.25, 0.45) : this.range(0.07, 0.17); b.from = 1; b.life = this.range(0.35, 0.7); b.r = 0.55; b.g = 0.86; b.b = 1; b.opacity = 0.95; b.drag = 0.4; b.gravity = 11; b.stretch = -0.09; if (this.own) this.tint.dress(b);
      this.throwBit(this.front, n, this.range(0.8, 3.6) * (0.5 + 0.5 * power), this.range(2, 5.2) * (0.55 + 0.5 * power), 0.1); this.front.add(this.now);
    }
  }
  mist(p: V3, n: V3, size: number, opacity: number) {
    this.frame(n);
    const b = this.front.start(CELL.puff + Math.floor(this.rnd() * 5), p[0] + n[0] * 0.2, p[1] + n[1] * 0.2, p[2] + n[2] * 0.2);
    b.size = size; b.from = 0.35; b.life = this.range(0.4, 0.7); b.angle = this.rnd() * 6; b.r = 0.75; b.g = 0.92; b.b = 1; b.opacity = opacity; b.drag = 2.6; b.gravity = 1;
    this.throwBit(this.front, n, this.range(0.6, 2), this.range(0.6, 1.8), 0.15); this.front.add(this.now);
  }
  private flashed = -1;
  /** A sharp light for one or two frames. Never with reduced motion. Large ones at most twice a second. */
  flash(p: V3, size: number, r: number, g: number, bl: number, life = 0.07) {
    if (this.calm) return;
    if (size > 1) { if (this.now - this.flashed < 0.5) return; this.flashed = this.now; }
    const b = this.front.start(CELL.flash, p[0], p[1], p[2]); b.size = size; b.from = 0.7; b.life = life; b.angle = this.rnd() * 6; b.glow = 1; b.r = r; b.g = g; b.b = bl; this.front.add(this.now);
  }
  /** A ring that faces the camera. */
  ring(p: V3, size: number, life: number, r: number, g: number, bl: number, opacity: number) {
    const b = this.front.start(CELL.ring, p[0], p[1], p[2]); b.size = size; b.from = 0.12; b.life = life; b.glow = 0.8; b.r = r; b.g = g; b.b = bl; b.opacity = opacity; b.angle = this.rnd() * 6; this.front.add(this.now);
  }
  /** One puff of something light: launch dust, a small "poof". */
  puff(p: V3, n: V3, size: number, out: number, up: number, life: number, grey: number, warm = 0, opacity = 0.92) {
    this.frame(n);
    const b = this.front.start(CELL.puff + Math.floor(this.rnd() * 5), p[0], p[1], p[2]);
    b.size = size * this.range(0.75, 1.2); b.from = 0.35; b.life = life * this.range(0.75, 1.2); b.angle = this.range(-0.4, 0.4); b.spin = this.range(-0.6, 0.6);
    b.r = grey * (1 + warm * 0.5); b.g = grey; b.b = grey * (1 - warm * 0.25); b.opacity = opacity; b.drag = 3; b.gravity = -0.25;
    this.throwBit(this.front, n, out * this.range(0.5, 1.1), up * this.range(0.4, 1.1), 0.1); this.front.add(this.now);
  }
  private piece(p: V3, n: V3, out: number, up: number) {
    this.frame(n);
    const a = this.rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), { t, b } = this, q = this.solids.piece;
    q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = (t[0] * c + b[0] * s) * out + n[0] * up; q.vy = (t[1] * c + b[1] * s) * out + n[1] * up; q.vz = (t[2] * c + b[2] * s) * out + n[2] * up;
    q.seed = this.rnd() * 0.98; return q;
  }

  burst(kind: Parameters<FxApi["burst"]>[0], p: V3, n: V3, power: number) {
    const k = Math.max(0.2, power);
    switch (kind) {
      case "steam":
        this.flash(p, 1.1 * k, 1.4, 1.6, 1.8);
        for (let i = this.count(11 * k); i > 0; i--) this.steam(p, n, k, 0.6 * k);
        this.splash(p, n, k * 0.8, 0, 8);
        break;
      case "splash":
        this.splash(p, n, k, 7 * k, 14 * k); this.mist(p, n, 1.2 * k, 0.4);
        break;
      case "sparks": {
        this.flash(p, 1.5 * k, 5, 3.2, 1.2);
        for (let i = this.count(18 * k) + 5; i > 0; i--) {
          this.frame(n);
          const b = this.front.start(CELL.ember, p[0], p[1], p[2]); b.size = this.range(0.06, 0.12); b.from = 1.4; b.life = this.range(0.25, 0.6); b.glow = 1; b.r = 6; b.g = this.range(2, 4.2); b.b = 0.7; b.drag = 1.8; b.gravity = 9; b.stretch = 0.42;
          this.throwBit(this.front, n, this.range(1, 7) * k, this.range(1, 7) * k); this.front.add(this.now);
        }
        break;
      }
      case "shell":
        this.flash(p, 1.8 * k, 3, 2.7, 2);
        for (let i = Math.round(16 * k * (0.6 + 0.4 * this.many)); i > 0; i--) {
          const q = this.piece(p, n, this.range(0.6, 5) * k, this.range(1.5, 6) * k), shade = this.range(0.85, 1);
          q.life = this.range(1.1, 1.9); q.size = this.range(0.14, 0.52) * (0.7 + 0.4 * k); q.long = this.range(0.75, 1.35); q.bend = this.range(0.9, 1.4); q.r = 0.82 * shade; q.g = 0.72 * shade; q.b = 0.58 * shade; q.drag = 0.35; q.gravity = 9; this.solids.add(this.now);
        }
        for (let i = this.count(6 * k); i > 0; i--) this.puff(p, n, 0.9 * k, 3 * k, 1, 0.6, 0.75, 0.2, 0.7);
        break;
      case "confetti":
        for (let i = Math.round(34 * k * (0.5 + 0.5 * this.many)); i > 0; i--) {
          const q = this.piece(p, n, this.range(0.4, 4) * k, this.range(3, 8.5) * k), c = CONFETTI[Math.floor(this.rnd() * CONFETTI.length)];
          q.life = this.range(2, 3.4); q.size = this.range(0.12, 0.2); q.long = this.range(0.5, 1.8); q.bend = 0; q.r = c[0]; q.g = c[1]; q.b = c[2]; q.drag = 2.2; q.gravity = 2.0; this.solids.add(this.now);
        }
        break;
      case "snow":
        for (let i = this.count(16 * k); i > 0; i--) {
          this.frame(n);
          const b = this.front.start(this.rnd() < 0.3 ? CELL.flake : CELL.glow, p[0], p[1], p[2]); b.size = b.cell === CELL.flake ? this.range(0.16, 0.3) : this.range(0.1, 0.2); b.from = 1; b.life = this.range(2, 3.5); b.angle = this.rnd() * 6; b.spin = this.range(-1, 1); b.glow = 0.25; b.r = b.g = 1.1; b.b = 1.2; b.drag = 2.4; b.gravity = 0.9;
          this.throwBit(this.front, n, this.range(0.5, 4) * k, this.range(0, 4) * k, 1.2 * k); this.front.add(this.now);
        }
        break;
      case "seeds": // the party in the desert: glowing seeds that rise like small lanterns
        for (let i = this.count(12 * k); i > 0; i--) {
          this.frame(n);
          const big = this.rnd() < 0.35, b = this.front.start(CELL.ember, p[0], p[1], p[2]), w = this.range(0.7, 1); b.size = big ? this.range(0.55, 0.8) : this.range(0.22, 0.34); b.from = 0.7; b.life = this.range(3.4, 5.2); b.angle = 0; b.spin = 0; b.glow = 1; b.r = (big ? 3.2 : 5) * w; b.g = (big ? 1.05 : 2.5) * w; b.b = 0.22 * w; b.drag = 1.1; b.gravity = this.range(-0.75, -0.35);
          this.throwBit(this.front, n, this.range(0.6, 4) * k, this.range(0.2, 1.4) * k, 1.4 * k); this.front.add(this.now);
        }
        break;
      case "poof":
        for (let i = this.count(9 * k) + 2; i > 0; i--) this.puff(p, n, 1.0 * k, 4.2 * k, this.range(-1.5, 2.5), 0.62, 0.9);
        this.ring(p, 2.6 * k, 0.24, 1.2, 1.2, 1.3, 0.5);
        break;
      case "stars":
        this.ring(p, 2.4 * k, 0.28, 2, 1.5, 0.5, 0.6);
        for (let i = Math.round(5 + 4 * k * this.many); i > 0; i--) {
          this.frame(n);
          const b = this.front.start(CELL.star, p[0], p[1], p[2]); b.size = this.range(0.26, 0.5) * (0.8 + 0.3 * k); b.from = 0.5; b.life = this.range(0.55, 0.95); b.angle = this.range(-0.6, 0.6); b.spin = this.range(-3, 3); b.glow = 0.55; b.r = 2.1; b.g = 1.25; b.b = 0.16; b.drag = 3.2; b.gravity = 2.4;
          this.throwBit(this.front, n, this.range(2, 6) * k, this.range(1, 6) * k); this.front.add(this.now);
        }
        break;
      case "bump": // it does not hurt: a round cream puff and a few small stars, no flash, no spark, nothing red
        for (let i = this.count(7 * k, this.steamy); i > 0; i--) this.puff(p, n, 1.2 * k, 2.6 * k, this.range(-0.8, 1.6), 0.65, 1.2, 0.45, 0.9);
        for (let i = 4; i > 0; i--) {
          this.frame(n);
          const b = this.front.start(CELL.sweet, p[0], p[1], p[2]); b.size = this.range(0.36, 0.5); b.from = 0.6; b.life = this.range(0.7, 0.95); b.angle = this.range(-0.5, 0.5); b.spin = this.range(-2, 2); b.glow = 0.8; b.r = 1.1; b.g = 0.95; b.b = 0.45; b.drag = 3; b.gravity = 1.5;
          this.throwBit(this.front, n, this.range(3, 4.6) * k, this.range(1, 3) * k); this.front.add(this.now);
        }
        break;
      case "shock":
        this.ring(p, 5.2 * k, 0.32, 1.5, 1.3, 1.1, 0.75);
        break;
    }
  }

  /** Away from the ground at a place: from the middle of the globe, or +y. */
  up(p: V3, out: V3) {
    if (look.uGlobe.value < 0.5) { out[0] = 0; out[1] = 1; out[2] = 0; return out; }
    const l = Math.hypot(p[0], p[1], p[2]) || 1; out[0] = p[0] / l; out[1] = p[1] / l; out[2] = p[2] / l; return out;
  }
}
