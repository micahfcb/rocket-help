/**
 * The planet fires. Follows each fire of the rules by its id, smooths its size, and gives it flames, smoke, embers,
 * steam when the root is wet, a last puff, and the wet patch that stays.
 */
import type { Fire, V3 } from "../../contract.ts";
import { MARK, type Decals } from "./decals.ts";
import type { Emit } from "./emit.ts";
import { PAINT, type Flames } from "./flames.ts";
import { CHIMNEY } from "../globe/burns.ts";

const MOST = 16;
/** Metres of flame for a size from 0 to 5. */
export const tall = (size: number) => (size <= 1 ? 0.8 * size : 0.8 + (size - 1) * 1.05);
/** Metres from the middle to the edge of the burning ground. */
export const wideOf = (size: number) => 0.34 * Math.min(size, 1) + 0.24 * Math.max(size - 1, 0);

class Burning {
  id = -1; pos: V3 = [0, 0, 0]; normal: V3 = [0, 1, 0];
  /** Size of the rules, and the drawn one, which follows softly. */
  want = 0; size = 0; wet = 0; miss = 0;
  /** 0 to 1 after it was fed or grew at once. */
  flare = 0;
  /** Seconds that the coals and the water stay after the end. */
  cool = 0; soak = 0;
  seed = 0; phase = 0; seen = false; first = true; rainbow = false;
  /** Draws in air: a sign that it will leap or light a neighbour. `threat`: fire will come to this place. `high`: metres over the ground, 99 for a fire that floats in space. */
  breath = 0; threat = 0; high = 0; beat = 0; when = 0;
  /** Way of the flight, smoothed. */
  fly: V3 = [0, 0, 0];
  /** 0 to 1: water worked in the last seconds, and the flame flinches from it right now. */
  tired = 0; flinch = 0;
  /** On a planet that breathes: height as a part of the usual one, and the way to the mouth along the ground. */
  stand = 1; to: V3 = [0, 0, 0];
  gulp = 0; steam = 0; smoke = 0; spark = 0; hiss = 0;
  /** Two directions along the ground, for the places of the flames. */
  t: V3 = [1, 0, 0]; b: V3 = [0, 0, 1];
}

/** Where the flames of one fire stand: turn, distance from the middle, height, width, all as parts of the whole. */
const PLACES = [
  { turn: 0, off: 0, high: 1, wide: 1 },
  { turn: 0.6, off: 0.62, high: 0.62, wide: 0.72 },
  { turn: 2.9, off: 0.66, high: 0.72, wide: 0.7 },
  { turn: 4.6, off: 0.7, high: 0.5, wide: 0.66 },
];

/** Under this breath a fire is as low as it gets. The rules call it a real breath in from -0.3 on (DEEP in src/sim/breath.ts), and there it is low already. */
const LOWEST = -0.42;
/** Height of a ducked fire as a part of the usual one, and how much wider it gets: the size must stay readable. */
const LOW = 0.45, BROAD = 0.42;

/** "Up" for the eye of the climb, which looks up the path from below. */
export const UPSCREEN: V3 = [0, 0.42, 0.908];

export class Fires {
  readonly list = Array.from({ length: MOST }, () => new Burning());
  perFire = 4;
  /** For the sound: 0 to 1. */
  hiss = 0; tips = 0;
  /** The fire in the belly burns on a comet: its middle is blue. */
  blue = false;
  private readonly top: V3 = [0, 0, 0];
  private readonly way: V3 = [0, 0, 0];
  /** The breath of the planet, -1 in to 1 out. `duck` 0 to 1: how low it holds the fires. `rush` 0 to 1: they shoot up again. */
  private breath = 0; private mouth: V3 | null = null; private duck = 0; private rush = 0;

  constructor(private readonly flames: Flames, private readonly decals: Decals, private readonly emit: Emit) {}

  take(list: readonly Fire[], threat?: (i: number) => number, high?: (p: V3) => number) {
    for (const f of this.list) f.seen = false;
    this.height = high ?? null;
    for (let i = 0; i < list.length; i++) {
      const f = list[i], coming = threat?.(i) ?? 0;
      let slot = this.list.find((s) => s.id === f.id) ?? null;
      if (!slot) {
        if (f.size <= 0.02 && coming <= 0) continue;
        // The slot that has been cold for longest.
        for (const s of this.list) if (s.size <= 0.02 && (!slot || s.cool + s.soak < slot.cool + slot.soak)) slot = s;
        if (!slot) continue;
        slot.fly[0] = slot.fly[1] = slot.fly[2] = 0; slot.id = f.id; slot.first = true; slot.cool = slot.soak = slot.flare = 0; slot.size = 0; slot.seed = (f.id * 0.618034) % 1; slot.phase = slot.seed * 0.97;
      }
      slot.seen = true; slot.want = Math.max(f.size, 0); slot.wet = f.wet; slot.miss = f.miss; slot.breath = f.breath ?? 0; slot.threat = coming; slot.rainbow = !!f.rainbow; slot.high = high?.(f.pos) ?? 0;
      const n = slot.high > 50 ? UPSCREEN : f.normal; // in space it burns up the screen, so that all of the flame is seen
      const air = slot.high > 0.3 && slot.high < 50; if (air && !slot.first) for (let k = 0; k < 3; k++) slot.fly[k] += (f.pos[k] - slot.pos[k]) * 0.5;
      if (slot.pos[0] !== f.pos[0] || slot.pos[1] !== f.pos[1] || slot.pos[2] !== f.pos[2] || slot.first) {
        slot.pos[0] = f.pos[0]; slot.pos[1] = f.pos[1]; slot.pos[2] = f.pos[2]; slot.normal[0] = n[0]; slot.normal[1] = n[1]; slot.normal[2] = n[2];
        const flat = Math.abs(n[1]) < 0.9, x = flat ? -n[2] : 0, y = flat ? 0 : n[2], z = flat ? n[0] : -n[1], l = Math.hypot(x, y, z) || 1, t = slot.t, b = slot.b;
        t[0] = x / l; t[1] = y / l; t[2] = z / l; b[0] = n[1] * t[2] - n[2] * t[1]; b[1] = n[2] * t[0] - n[0] * t[2]; b[2] = n[0] * t[1] - n[1] * t[0];
      }
    }
    for (const f of this.list) if (!f.seen) { f.want = 0; f.wet = 0; f.miss = 0; f.breath = 0; f.threat = 0; if (f.high !== CHIMNEY) f.high = 0; }
  }

  /** The planet breathes through `mouth`. Fires on the ground follow it. */
  air(breath: number, mouth: V3 | null) { this.breath = mouth ? breath : 0; this.mouth = mouth; }
  private breathe(dt: number) {
    const k = Math.min(1, Math.max(0, this.breath / LOWEST)), duck = k * k * (3 - 2 * k), up = this.duck - duck; this.duck = duck;
    this.rush = this.mouth ? Math.min(1, this.rush * Math.exp(-2.6 * dt) + Math.max(0, up) * 1.4) : 0;
  }
  private toMouth(f: Burning) {
    const m = this.mouth, t = f.to, p = f.pos, n = f.normal; if (!m) { t[0] = t[1] = t[2] = 0; return; }
    const x = m[0] - p[0], y = m[1] - p[1], z = m[2] - p[2], d = x * n[0] + y * n[1] + z * n[2], a = x - n[0] * d, b = y - n[1] * d, c = z - n[2] * d, l = Math.hypot(a, b, c) || 1; t[0] = a / l; t[1] = b / l; t[2] = c / l;
  }

  private height: ((p: V3) => number) | null = null;
  /** This place is ground, and not a roof or a chimney. */
  grounded(p: V3) { const h = this.height ? this.height(p) : 0; return h < 1.5 && h !== CHIMNEY; }

  /** Fire was sprayed on this place. */
  feed(p: V3, dt: number) { for (const f of this.list) if (f.size > 0.1 && Math.hypot(f.pos[0] - p[0], f.pos[1] - p[1], f.pos[2] - p[2]) < 1 + wideOf(f.size)) f.flare = Math.min(1, f.flare + dt * 7); }
  /** The burning fire next to a place, or null. */
  near(p: V3, reach: number): Burning | null {
    let best: Burning | null = null, d = reach;
    for (const f of this.list) { if (f.size < 0.05) continue; const l = Math.hypot(f.pos[0] - p[0], f.pos[1] - p[1], f.pos[2] - p[2]) - wideOf(f.size); if (l < d) { d = l; best = f; } }
    return best;
  }
  /** 0 to 1: how much firelight falls on a place. */
  warmth = (x: number, y: number, z: number) => {
    let sum = 0;
    for (const f of this.list) if (f.size > 0.05) { const h = f.size * 0.45, dx = f.pos[0] + f.normal[0] * h - x, dy = f.pos[1] + f.normal[1] * h - y, dz = f.pos[2] + f.normal[2] * h - z; sum += (f.size * 1.6) / (1.5 + dx * dx + dy * dy + dz * dz); }
    return Math.min(sum, 1);
  };

  private end(f: Burning) {
    const { emit } = this, n = f.normal, p = f.pos;
    f.cool = 1; f.soak = 1; f.first = true;
    for (let i = emit.count(8, emit.steamy) + 3; i > 0; i--) emit.steam(p, n, 1.05, 0.7);
    for (let i = 0; i < 3; i++) emit.soot(this.above(p, n, 0.5 + i * 0.5), n, 1.5, 0.55, 1.2);
    for (let i = emit.count(10); i > 0; i--) emit.ember(p, n, 1.6, 4.5, 0.5);
    emit.ring(this.above(p, n, 0.6), 3.6, 0.34, 1.0, 1.2, 1.4, 0.32);
  }

  update(dt: number) {
    const { emit, flames, decals } = this, now = emit.now; this.hiss = 0; this.tips = 0; this.breathe(dt);
    for (const f of this.list) {
      if (f.id < 0) continue;
      const before = f.size;
      if (f.want > f.size + 0.25 && !f.first) f.flare = Math.min(1, f.flare + dt * 5);
      f.size = f.first && f.want > 0 ? f.want : f.size + (f.want - f.size) * (1 - Math.exp(-7 * dt));
      if (f.want <= 0 && f.size < 0.28) f.size = 0;
      if (f.want > 0) f.first = false;
      f.flare *= Math.exp(-2.2 * dt);
      // Water takes a bite: the flame ducks, and stays red and thin for the seconds in which it does not grow.
      if (f.want < f.size - 0.012 && f.size > 0) { f.tired = 1; f.flinch = Math.min(1, f.flinch + dt * 9); }
      f.tired = Math.max(0, f.tired - dt / 6); f.flinch *= Math.exp(-5 * dt);
      const cold = f.tired * Math.min(1, 0.22 + 0.78 * Math.max(0, (2.6 - f.size) / 1.9));
      if (before > 0 && f.size === 0) this.end(f);
      const p = f.pos, n = f.normal;

      if (f.size > 0) {
        // The planet breathes in: the fire lies low, broad and dark red, and all of it is pulled to the mouth. Breathes out: it shoots up.
        const duck = f.high < 0.3 ? this.duck : 0, rush = f.high < 0.3 ? this.rush : 0, blown = 0.9 * duck - 0.16 * Math.max(0, this.breath);
        f.stand = f.high < 0.3 ? (1 - (1 - LOW) * duck) * (1 + 0.14 * Math.max(0, this.breath) + 0.24 * rush) : 1; this.toMouth(f);
        const air = f.high > 0.3 && f.high < 50, pant = f.breath * (0.55 + 0.45 * Math.sin(f.beat)), jitter = 1 + f.wet * 0.10 * Math.sin(now * 37 + f.seed * 30), H = tall(f.size) * f.stand * (1 + 0.30 * f.flare + 0.5 * pant) * (1 - 0.20 * f.wet * (1 - f.breath)) * (1 - 0.24 * f.flinch * (0.75 + 0.25 * Math.sin(now * 43 + f.seed * 9))) * jitter, R = wideOf(f.size) * (1 + 0.15 * f.flare + 0.22 * pant + 0.2 * f.wet) * (1 + BROAD * duck), W = (0.55 + R * 2.1) * 1.32;
        f.beat += dt * (6 + 9 * f.breath);
        // Small fires flicker faster than large ones.
        f.phase += dt * (0.62 / Math.sqrt(0.55 + H * 0.32)) * (1 + 0.5 * f.wet + 0.35 * f.flare); if (f.phase > 1) f.phase -= 1;
        const k = Math.min(this.perFire, f.size < 0.8 ? 2 : PLACES.length);
        for (let i = 0; i < k; i++) {
          const q = PLACES[i], a = q.turn + f.seed * 6.283, c = Math.cos(a) * q.off * R, s = Math.sin(a) * q.off * R, x = flames.flame;
          x.x = p[0] + f.t[0] * c + f.b[0] * s; x.y = p[1] + f.t[1] * c + f.b[1] * s; x.z = p[2] + f.t[2] * c + f.b[2] * s;
          // The outer flames lean inward a little: the middle draws the air.
          const lean = i ? -0.10 : 0; let ax = n[0] + (f.t[0] * Math.cos(a) + f.b[0] * Math.sin(a)) * lean, ay = n[1] + (f.t[1] * Math.cos(a) + f.b[1] * Math.sin(a)) * lean, az = n[2] + (f.t[2] * Math.cos(a) + f.b[2] * Math.sin(a)) * lean;
          if (air) { const v = Math.hypot(f.fly[0], f.fly[1], f.fly[2]) || 1; ax = ax * 0.35 - f.fly[0] / v; ay = ay * 0.35 - f.fly[1] / v; az = az * 0.35 - f.fly[2] / v; } // a comet: the tail points back
          const l = Math.hypot(ax, ay, az) || 1; x.ax = ax / l; x.ay = ay / l; x.az = az / l;
          const blow = H * 0.10 * Math.sin(now * (1.3 + i * 0.37) + f.seed * 20 + i * 2);
          const pull = H * blown; x.bx = f.t[0] * blow + f.to[0] * pull; x.by = f.t[1] * blow + f.to[1] * pull; x.bz = f.t[2] * blow + f.to[2] * pull;
          x.height = H * q.high * (1 + 0.10 * Math.sin(now * (2.3 + i) + f.seed * 40 + i)); x.width = W * q.wide * ((i + (f.seed > 0.5 ? 1 : 0)) % 2 ? -1 : 1);
          x.phase = (f.phase + i * 0.29) % 1; x.seed = (f.seed + i * 0.37) % 1; x.wet = f.wet * (1 - f.breath); x.flare = Math.min(1, f.flare + 0.75 * pant + 0.6 * rush) * (1 - duck); x.paint = f.rainbow ? PAINT.rainbow + ((i * 0.31 + now * 0.22 + f.seed) % 1) * 0.99 : (this.blue && i % 2 === 0 ? PAINT.engine : PAINT.fire) + 0.45 * Math.max(cold, duck); x.opacity = 1 - 0.3 * cold * Math.max(0, Math.sin(now * 23 + i * 2 + f.seed * 40)); x.foot = 1; x.head = 1; x.lift = 0.25 + R * 0.7;
          flames.add();
        }
        if (f.high < 0.3) decals.add(MARK.bed, p[0], p[1], p[2], n[0], n[1], n[2], 0.45 + R * 1.45, (0.75 + 0.5 * f.flare + 0.6 * pant) * (1 - 0.55 * duck) * (1 - 0.6 * f.wet), 1, f.seed);
        if (f.wet > 0.02) f.soak = Math.min(1, f.soak + dt * f.wet * 1.5);

        if (air) { f.soak = 0; f.wet = 0; for (let i = emit.count(3); i > 0; i--) emit.ember(p, n, 1.4, 1.2, R, 0.1); }
        // It draws in air: sparks run to it over the ground.
        if (f.breath > 0.03) { f.gulp += dt * 16 * f.breath * emit.many; while (f.gulp > 1) { f.gulp -= 1; emit.gulp(p, n, 1.4 + R + f.breath, f.t, f.b); } }
        // Dark smoke from the tips.
        f.smoke += dt * (1.4 + f.size * 0.55) * emit.many * (1 - 0.5 * f.wet);
        if (f.smoke > 1) { f.smoke -= 1; emit.soot(this.above(p, n, H * 0.72), this.pulled(f, duck * 0.8), 0.6 + f.size * 0.34, 0.3 + f.size * 0.13); }
        f.spark += dt * (1.2 + f.size * 1.3 + f.flare * 14 + duck * 15 + rush * 12) * emit.many;
        while (f.spark > 1) { f.spark -= 1; emit.ember(this.above(p, n, H * emit.range(0.15, 0.6) * (1 - 0.6 * duck)), this.pulled(f, duck), 0.8 - 0.4 * duck, 1.6 + H * 0.5 + 2.4 * duck, R, 0.05 + f.size * 0.012 + 0.035 * duck); }

        // Water at the root: the fire hisses and boils away. First a hard burst, then a steady column.
        if (f.wet > 0.12) {
          if (f.hiss <= 0) { for (let i = emit.count(5, emit.steamy) + 1; i > 0; i--) emit.steam(p, n, 0.7, 0.5 + R); emit.flash(this.above(p, n, 0.3), 1.5, 1.5, 1.7, 1.9); }
          f.hiss = 0.35; f.steam += dt * (3 + 6 * f.wet) * emit.steamy * (1 - 0.75 * f.breath); // the swelling flame must be seen
          while (f.steam > 1) { f.steam -= 1; emit.steam(p, n, 0.25 + 0.25 * f.wet, 0.8 + R * 1.7); }
        } else f.hiss -= dt;
        this.hiss = Math.max(this.hiss, f.wet); this.tips = Math.max(this.tips, f.miss);
      } else {
        // The coals glow on, then the wet patch dries.
        if (f.cool > 0 && emit.rnd() < dt * 5 * f.cool * emit.many) emit.wisp(this.above(p, n, 0.2), n, 1);
        f.cool = Math.max(0, f.cool - dt / 5); f.soak = Math.max(0, f.soak - dt / 14);
      }
      if (f.threat > 0.01) { f.when += dt * (0.7 + 1.3 * f.threat); decals.add(MARK.threat, p[0], p[1], p[2], n[0], n[1], n[2], 1.9, Math.min(1, f.threat * 1.2) * (0.85 + 0.15 * Math.sin(f.when * 6.283)), f.threat, f.seed, f.when); }
      if (f.soak > 0.02 && f.high < 0.3) decals.add(MARK.wet, p[0], p[1], p[2], n[0], n[1], n[2], 0.8 + wideOf(Math.max(f.size, 2.2)) * 1.35, Math.min(1, f.soak * 1.6), f.size > 0 ? 0.8 : f.cool, f.seed, now * 0.25);
      if (f.size === 0 && f.soak <= 0 && f.cool <= 0 && f.threat <= 0 && !f.seen) f.id = -1;
    }
  }
  /** The way up, bent down to the ground toward the mouth by `k`. Valid until the next call. */
  private pulled(f: Burning, k: number) { if (k <= 0) return f.normal; const w = this.way; let l = 0; for (let i = 0; i < 3; i++) { w[i] = f.normal[i] * (1 - 0.96 * k) + f.to[i] * k; l += w[i] * w[i]; } l = Math.sqrt(l); w[0] /= l; w[1] /= l; w[2] /= l; return w; }
  /** The place `h` metres above the root. Valid until the next call. */
  private above(p: V3, n: V3, h: number) { const t = this.top; t[0] = p[0] + n[0] * h; t[1] = p[1] + n[1] * h; t[2] = p[2] + n[2] * h; return t; }
  clear() { this.duck = this.rush = 0; for (const f of this.list) { f.id = -1; f.size = f.want = f.cool = f.soak = 0; f.first = true; } }
}
