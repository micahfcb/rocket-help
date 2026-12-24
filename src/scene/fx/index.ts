/**
 * Water, fire, steam and every other effect of the game, behind the FxApi of the contract.
 *
 * All parts are pooled: nothing is made while playing, and `prewarm` compiles and uploads everything.
 * There are at most eight draw calls. Effects own no lights: the scene lights the ground from the fires of the rules.
 */
import { Group, HalfFloatType, Vector3, WebGLRenderTarget, type Camera, type Mesh, type Scene, type WebGLRenderer } from "three";
import type { Fire, FxApi, Jet, LevelSetup, Opening, Shot, Tier, V3 } from "../../contract.ts";
import { breathUniforms } from "../globe/breath.ts";
import { look } from "../shade.ts";
import { Blobs } from "./blobs.ts";
import { Decals } from "./decals.ts";
import { DETAIL, Emit } from "./emit.ts";
import { Fires } from "./fires.ts";
import { Flames, PAINT } from "./flames.ts";
import { fxLook } from "./glsl.ts";
import { JetRibbon } from "./jet.ts";
import { CELL, flameMap, flowMap, spriteMap } from "./maps.ts";
import { Held, Pool, spriteMaterial } from "./pool.ts";
import { Solids } from "./solids.ts";
import { Water } from "./water.ts";
import { Trail } from "./wear.ts";

export type Fx = Omit<FxApi, "fires" | "smoke"> & {
  /** `call` 0 to 1: the opening glows and breathes. Below 0: only smoke, no glow. `nose`: the opening is a mouth, and its smoke comes out of these places. */
  smoke(opening: Opening | null, call?: number, nose?: readonly V3[] | null, /** Not a nose but a gap under a lid: soft puffs that roll out and climb. */ lid?: boolean): void;
  /** `threat` 0 to 1: fire will come to the place of entry i. `high`: metres over the ground. */
  fires(list: readonly Fire[], threat?: (i: number) => number, high?: (p: V3) => number): void;
  /** The looks of the rocket: `state.setup.wear`. Call in each frame, it changes only numbers. */
  wear(wear: LevelSetup["wear"]): void;
  /** Compiles every program and uploads every picture and buffer. Call behind the loading picture. */
  prewarm(renderer: WebGLRenderer): void;
  setTier(tier: Tier): void;
  /** Reduced motion: no flashes, fewer drifting bits. Starts with the setting of the device. */
  setCalm(on: boolean): void;
  /** Colour of the dark smoke over flames. Set it with each place. */
  setSmoke(color: V3): void;
  /** A puff in seven colours, with a small rainbow in it. */
  rainbow(pos: V3): void;
  /** The hidden fire burns blue in its middle. */
  setBlue(on: boolean): void;
  /** Wet spots dry at once. In the mirror ball the fire moves over the floor, and they would lie behind it as a black trail. */
  setDry(on: boolean): void;
  /** Optional: laser, gunk, rainbow fire. Other shots are models. */
  shots(list: readonly Shot[]): void;
  /** Optional: dust that rolls over the ground at the start. Call in each frame while the engine blows on the ground. */
  launchCloud(pos: V3, up: V3, power: number): void;
  /** Optional: streaks of air. `way` is the unit direction of the flight, `amount` 0 to 1. */
  streaks(way: V3, amount: number): void;
  /** Optional: dark smoke and sparks from a hurt rocket, `amount` 0 to 1. Call in each frame while it lasts. */
  ailing(pos: V3, amount: number): void;
  /** For the sound, 0 to 1, new in each frame. `drips` counts up with each drop of an empty tank. */
  levels: { jet: number; flame: number; hiss: number; tips: number; splash: number; drips: number };
  /** Removes everything that flies. Call when the space changes. */
  clear(): void;
  dispose(): void;
  /** For the viewer and the tests. */
  group: Group;
  alive(): { soft: number; dark: number; solid: number; flames: number };
};

export function createFx({ scene, camera, tier }: { scene: Scene; camera: Camera; tier: Tier }): Fx {
  const group = new Group(); group.name = "fx"; scene.add(group);
  const sprites = spriteMaterial(), behind = new Pool(DETAIL.high.behind + DETAIL.high.trail, sprites, 21), front = new Pool(DETAIL.high.soft, sprites, 24), held = new Held(32, sprites, 25);
  const flames = new Flames(72, 22), decals = new Decals(48, 20), solids = new Solids(96, 0), blobs = new Blobs(8, 0), ribbon = new JetRibbon(23);
  const emit = new Emit(front, behind, solids), fires = new Fires(flames, decals, emit), water = new Water(ribbon, emit, decals, fires);
  // Behind the flames and the jet: a trail never hides a fire.
  const trailing = new Trail(behind, emit);
  ribbon.warmth = fires.warmth;
  const meshes = [decals.mesh, behind.mesh, flames.mesh, ribbon.mesh, front.mesh, held.pool.mesh, solids.mesh, blobs.mesh]; group.add(...meshes);
  // The vertex shaders finish the colours, so they must know where the picture goes.
  const wide: Mesh["onBeforeRender"] = (renderer) => { fxLook.uWide.value = renderer.getRenderTarget() ? 1 : 0; }; for (const m of meshes) m.onBeforeRender = wide;

  const eye = new Vector3(), up: V3 = [0, 1, 0], v: V3 = [0, 0, 0];
  let detail = DETAIL[tier], jetNow: Jet | null = null, openingNow: Opening | null = null, shotsNow: readonly Shot[] = [];
  const engine = { on: false, pos: [0, 0, 0] as V3, back: [0, -1, 0] as V3, power: 0, shown: 0 }, launch = { pos: [0, 0, 0] as V3, up: [0, 1, 0] as V3, power: 0, due: 0 }, fly = { way: [0, 1, 0] as V3, amount: 0, due: 0 }, ill = { pos: [0, 0, 0] as V3, amount: 0, due: 0 };
  let column = 0, blaze = 0, balls = 0, sparks = 0, bow = 0, exhaust = 0, trail = 0;
  /** 0 to 1: the way in calls the player. `bare`: no warm foot at the column, because the way in has its own light. */
  let calls = 0, bare = false, nostrils: readonly V3[] | null = null, lidded = false, snort = 0;
  const thrower = { to: [0, 0, 0] as V3, on: 0 };
  const levels = { jet: 0, flame: 0, hiss: 0, tips: 0, splash: 0, drips: 0 };
  const copy = (to: V3, from: readonly number[]) => { to[0] = from[0]; to[1] = from[1]; to[2] = from[2]; };

  /** Rolling fire on the line of the jet: hot and narrow at the nose, wide and ragged at the end. It rises, where water falls. */
  const throwFire = (dt: number) => {
    const j = jetNow, on = !!j?.on && j.kind === "fire";
    if (on && thrower.on < 0.03) copy(thrower.to, j!.to);
    thrower.on += ((on ? 1 : 0) - thrower.on) * (1 - Math.exp(-(on ? 14 : 9) * dt)); levels.flame = thrower.on;
    if (!j || thrower.on < 0.04) return;
    const k = 1 - Math.exp(-11 * dt), t = thrower.to; for (let i = 0; i < 3; i++) t[i] += (j.to[i] - t[i]) * k;
    const f = j.from, dx = t[0] - f[0], dy = t[1] - f[1], dz = t[2] - f[2], l = Math.hypot(dx, dy, dz) || 1, x = flames.flame;
    emit.up(f, up); blaze += dt * 1.9; if (blaze > 1) blaze -= 1;
    // The hot core at the nozzle: two short pale flames.
    for (let i = 0; i < 2; i++) {
      const long = (i ? 0.5 : 0.8) * l * thrower.on;
      x.x = f[0]; x.y = f[1]; x.z = f[2]; x.ax = dx / l; x.ay = dy / l; x.az = dz / l; x.height = long; x.width = (i ? -0.9 : 1.5) * Math.min(1.2, 0.5 + l * 0.08);
      // The target of this moment against the smoothed one: the tips lag behind a turn. Hot air lifts them.
      for (let c = 0; c < 3; c++) v[c] = (t[c] - j.to[c]) * -0.2 + up[c] * 0.35; x.bx = v[0]; x.by = v[1]; x.bz = v[2];
      x.phase = (blaze + i * 0.31) % 1; x.seed = i * 0.27 + 0.1; x.wet = 0; x.flare = i ? 0.9 : 0.5; x.paint = PAINT.fire; x.opacity = Math.min(1, thrower.on * 1.6); x.foot = 0.16; x.head = 1.1; x.lift = 0.4; flames.add();
    }
    // The volume: balls of fire that leave the nose small and hot, roll, grow and tear. Some roll up from the target.
    balls += on ? dt * 30 * emit.steamy : 0;
    while (balls > 1) {
      balls -= 1;
      if (emit.rnd() < 0.72) emit.fireball(f, dx * 1.02, dy * 0.9, dz * 1.02, 1.9, emit.range(0.42, 0.58), 0.13);
      else { for (let c = 0; c < 3; c++) v[c] = t[c] + up[c] * 0.5; emit.fireball(v, dx * 0.12 + up[0] * 1.9, dy * 0.12 + up[1] * 1.9, dz * 0.12 + up[2] * 1.9, 1.9, emit.range(0.4, 0.6), 0.45); }
    }
    sparks += dt * 26 * emit.many * thrower.on;
    while (sparks > 1) { sparks -= 1; const s = emit.range(0.4, 1); v[0] = f[0] + dx * s; v[1] = f[1] + dy * s; v[2] = f[2] + dz * s; emit.ember(v, up, 1.6, 2.2, 0.3 * s, 0.09); }
    if (on) fires.feed(j.to, dt);
    const h = held.start(CELL.glow, f[0], f[1], f[2]); h.size = 0.9 * thrower.on; h.r = 3.2; h.g = 1.9; h.b = 0.7; h.opacity = 0.8; held.add(emit.now);
  };

  const burnEngine = (dt: number) => {
    engine.shown += ((engine.on ? engine.power : 0) - engine.shown) * (1 - Math.exp(-9 * dt)); engine.on = false;
    const p = engine.shown; if (p < 0.03) return;
    const { pos, back } = engine, x = flames.flame, beat = 1 + 0.08 * Math.sin(emit.now * 47) + 0.05 * Math.sin(emit.now * 31);
    for (let i = 0; i < 2; i++) {
      x.x = pos[0]; x.y = pos[1]; x.z = pos[2]; x.ax = back[0]; x.ay = back[1]; x.az = back[2]; x.bx = x.by = x.bz = 0;
      x.height = (i ? 0.95 : 1.75) * (0.45 + p * 0.85) * beat; x.width = (i ? 0.62 : 1.0) * (0.75 + 0.3 * p); x.phase = (emit.now * (1.7 + i * 0.6) + i * 0.4) % 1; x.seed = 0.3 + i * 0.4; x.wet = 0; x.flare = 0.3 * p; x.paint = i ? PAINT.engine : PAINT.fire; x.opacity = 1; x.foot = 1; x.head = 0.35; x.lift = 0.1 + i * 0.15; flames.add();
    }
    const h = held.start(CELL.glow, pos[0] + back[0] * 0.15, pos[1] + back[1] * 0.15, pos[2] + back[2] * 0.15); h.size = (1.3 + 0.8 * p) * beat; h.r = 2.4; h.g = 1.35; h.b = 0.7; h.opacity = 0.55; held.add(emit.now);
    // A few sparks and thin smoke at high power only.
    exhaust += dt * Math.max(0, p - 0.75) * 14 * emit.many;
    while (exhaust > 1) { exhaust -= 1; const s = 1.5 * p; v[0] = pos[0] + back[0] * s; v[1] = pos[1] + back[1] * s; v[2] = pos[2] + back[2] * s; emit.puff(v, back, 0.7, 0.4, 2, 0.6, 0.5, 0.2, 0.35); }
  };

  /** The animal has a fire in its belly: two thin streams out of its nose, forward and up, with a few sparks. They leave its face free. The open mouth glows. */
  const snore = (o: Opening, from: readonly V3[], dt: number) => {
    const n = o.normal; column += dt * 13 * Math.max(0, o.smoke - 0.12) * (0.5 + 0.5 * emit.many);
    while (column > 1) {
      column -= 1; const p = from[snort++ % from.length], b = front.start(CELL.puff + Math.floor(emit.rnd() * 5), p[0] + n[0] * 0.15, p[1] + n[1] * 0.15, p[2] + n[2] * 0.15), g = emit.range(0.8, 1.15), fast = emit.range(2.6, 4) * (0.5 + 0.5 * o.smoke);
      b.size = emit.range(1.3, 1.9); b.from = 0.16; b.life = emit.range(1.1, 1.7); b.angle = emit.range(-0.4, 0.4); b.spin = emit.range(-0.5, 0.5); b.r = 0.34 * g; b.g = 0.25 * g; b.b = 0.19 * g; b.opacity = 0.42; b.drag = 1.5; b.gravity = -1.5;
      b.vx = n[0] * fast + up[0] * 0.3; b.vy = n[1] * fast + up[1] * 0.3; b.vz = n[2] * fast + up[2] * 0.3; front.add(emit.now);
      if (emit.rnd() < 0.35 * emit.many) emit.ember(p, n, 0.4, 3, 0.1, 0.07);
    }
    const wide = o.open * o.open, beat = 0.85 + 0.15 * Math.sin(emit.now * 3.1); if (wide < 0.03) return;
    const h = held.start(CELL.glow, o.pos[0] - n[0], o.pos[1] - n[1], o.pos[2] - n[2]); h.size = 4 + 1.6 * calls; h.r = 1.7 * beat; h.g = 0.66 * beat; h.b = 0.10; h.opacity = 0.55 * wide; held.add(emit.now);
  };

  /** The giant present burns inside: smoke rolls out under its lid, lit from below, and climbs along the paper. */
  const seep = (o: Opening, from: readonly V3[], dt: number) => {
    const n = o.normal, k = 0.6 + 0.4 * o.smoke + 0.5 * calls; column += dt * 15 * o.smoke * (0.4 + 0.5 * emit.many);
    while (column > 1) {
      column -= 1; const p = from[Math.floor(emit.rnd() ** 1.5 * from.length)], g = emit.range(0.8, 1.2), b = behind.start(CELL.puff + Math.floor(emit.rnd() * 5), p[0] + emit.range(-0.35, 0.35), p[1] + emit.range(-0.2, 0.2), p[2] + emit.range(-0.35, 0.35));
      b.size = emit.range(1.7, 2.9) * k; b.from = 0.42; b.life = emit.range(2.2, 3.4); b.angle = emit.range(-0.6, 0.6); b.spin = emit.range(-0.3, 0.3); b.r = 0.30 * g; b.g = 0.275 * g; b.b = 0.28 * g; b.opacity = 0.62; b.drag = 0.9; b.gravity = -0.62;
      const out = emit.range(0.9, 1.7); b.vx = n[0] * out + up[0] * 0.25; b.vy = n[1] * out + up[1] * 0.25; b.vz = n[2] * out + up[2] * 0.25; behind.add(emit.now);
      if (emit.rnd() < 0.5 * emit.many) emit.ember(p, up, 0.5, 2.6, 0.5, 0.08);
    }
    const beat = 0.85 + 0.15 * Math.sin(emit.now * 3.1), p = from[0], h = held.start(CELL.glow, p[0] + n[0] * 0.5, p[1] + n[1] * 0.5, p[2] + n[2] * 0.5); h.size = 3.2 + 3 * calls; h.r = (1.3 + calls) * beat; h.g = (0.42 + 0.4 * calls) * beat; h.b = 0.06; h.opacity = 0.6 * o.smoke; held.add(emit.now);
  };

  /** A tall column of dark smoke with a warm foot. It says "look here" from the other side of the village. */
  const smokeColumn = (dt: number) => {
    const o = openingNow; if (!o || o.smoke <= 0.02) return;
    const n = o.normal, p = o.pos; emit.up(p, up);
    if (nostrils) { (lidded ? seep : snore)(o, nostrils, dt); return; }
    column += dt * 5 * o.smoke * (0.5 + 0.5 * emit.many);
    while (column > 1) {
      column -= 1;
      const b = behind.start(CELL.puff + Math.floor(emit.rnd() * 5), p[0] + n[0] * 0.4 + emit.range(-0.4, 0.4), p[1] + n[1] * 0.4 + emit.range(-0.4, 0.4), p[2] + n[2] * 0.4 + emit.range(-0.4, 0.4)), g = emit.range(0.8, 1.15);
      b.size = emit.range(3.6, 5.2) * (0.6 + 0.4 * o.smoke); b.from = 0.3; b.life = emit.range(3.6, 4.8); b.angle = emit.range(-0.4, 0.4); b.spin = emit.range(-0.25, 0.25); b.r = 0.16 * g; b.g = 0.135 * g; b.b = 0.15 * g; b.opacity = 0.92; b.drag = 0.32;
      // Out of the opening first, then straight up.
      b.gravity = -0.30; b.vx = n[0] * 0.8 + up[0] * 2.5; b.vy = n[1] * 0.8 + up[1] * 2.5; b.vz = n[2] * 0.8 + up[2] * 2.5; behind.add(emit.now);
      if (emit.rnd() < 0.7 * emit.many) emit.ember(p, up, 0.8, 3.4, 0.7, 0.09);
    }
    if (bare) return; const beat = 0.8 + 0.2 * Math.sin(emit.now * 3.1), h = held.start(CELL.glow, p[0] + n[0] * 0.3, p[1] + n[1] * 0.3, p[2] + n[2] * 0.3); h.size = 3.4 + calls * (3.4 + 1.6 * Math.sin(emit.now * 3.1)); h.r = (1.5 + 1.1 * calls) * beat; h.g = (0.42 + 0.5 * calls) * beat; h.b = 0.06; h.opacity = 0.75 * o.smoke; held.add(emit.now);
  };

  const flyShots = (dt: number) => {
    trail += dt * 24 * emit.many; const due = trail > 1; if (due) trail = 0;
    for (const s of shotsNow) {
      const l = Math.hypot(s.vel[0], s.vel[1], s.vel[2]) || 1, ax = s.vel[0] / l, ay = s.vel[1] / l, az = s.vel[2] / l, [x, y, z] = s.pos;
      if (s.kind === "laser") {
        for (let i = 0; i < 2; i++) { const h = held.start(CELL.beam, x, y, z); h.size = i ? 0.55 : 1.15; h.vx = ax; h.vy = ay; h.vz = az; h.stretch = i ? 4.6 : 1.9; h.drag = 0.01; h.r = i ? 5 : 3.6; h.g = i ? 4 : 0.16; h.b = i ? 3.6 : 0.2; h.opacity = i ? 0.95 : 0.8; held.add(emit.now); }
        const h = held.start(CELL.glow, x + ax * 1.1, y + ay * 1.1, z + az * 1.1); h.size = 1.5; h.r = 2; h.g = 0.12; h.b = 0.12; h.opacity = 0.6; held.add(emit.now);
        if (due) emit.ember(s.pos, [ax, ay, az], 0.6, 1, 0.1, 0.07);
      } else if (s.kind === "gunk") {
        blobs.add(x, y, z, 0.42, s.vel[0], s.vel[1], s.vel[2], (s.id * 0.618) % 1);
        if (due) { const b = front.start(CELL.drop, x - ax * 0.5, y - ay * 0.5, z - az * 0.5); b.size = emit.range(0.12, 0.24); b.from = 1; b.life = 0.7; b.r = 0.3; b.g = 0.72; b.b = 0.05; b.gravity = 6; b.stretch = -0.1; b.vx = ax * 2 + emit.range(-0.6, 0.6); b.vy = ay * 2 + emit.range(-0.6, 0.6); b.vz = az * 2; front.add(emit.now); }
      } else if (s.kind === "rainbow") {
        for (let i = 0; i < 4; i++) {
          const f = flames.flame, hue = (i * 0.24 + emit.now * 0.35) % 1, a = i * 1.57 + emit.now * 5, o = 0.20;
          f.x = x + ax * 0.5 + Math.cos(a) * o * ay + Math.sin(a) * o * az; f.y = y + ay * 0.5 + Math.cos(a) * o * -ax; f.z = z + az * 0.5 - Math.sin(a) * o * ax;
          f.ax = -ax; f.ay = -ay; f.az = -az; f.bx = f.by = f.bz = 0; f.height = 2.3 + 0.5 * Math.sin(a * 1.7); f.width = 1.1; f.phase = (emit.now * 1.6 + i * 0.27 + s.id * 0.13) % 1; f.seed = i * 0.3; f.wet = 0; f.flare = 0.2; f.paint = PAINT.rainbow + hue * 0.99; f.opacity = 1; f.foot = 0.5; f.head = 1.1; f.lift = 0.1 * i; flames.add();
        }
        const h = held.start(CELL.glow, x + ax * 0.35, y + ay * 0.35, z + az * 0.35); h.size = 1.3; h.r = h.g = h.b = 1.6; h.opacity = 0.9; held.add(emit.now);   // the bright ball at the front
        if (due) { const b = front.start(CELL.star, x, y, z); b.size = emit.range(0.12, 0.22); b.life = 0.5; b.glow = 0.9; b.spin = 4; const h = emit.rnd() * 6.28; b.r = 1.6 + 1.4 * Math.cos(h); b.g = 1.6 + 1.4 * Math.cos(h + 2.1); b.b = 1.6 + 1.4 * Math.cos(h + 4.2); b.vx = emit.range(-1, 1); b.vy = emit.range(-1, 1); b.vz = emit.range(-1, 1); front.add(emit.now); }
      }
    }
    shotsNow = [];
  };

  const moreAir = (dt: number) => {
    if (ill.amount > 0.01) {
      ill.due += dt * (7 + 26 * ill.amount) * emit.steamy; emit.up(ill.pos, up);
      while (ill.due > 1) {
        ill.due -= 1; const g = emit.range(0.07, 0.14), b = front.start(CELL.puff + Math.floor(emit.rnd() * 5), ill.pos[0] + emit.range(-0.2, 0.2), ill.pos[1] + emit.range(-0.2, 0.2), ill.pos[2] + emit.range(-0.2, 0.2));
        b.size = emit.range(0.7, 1.15) * (0.75 + 0.75 * ill.amount); b.from = 0.3; b.life = emit.range(0.8, 1.4); b.angle = emit.range(-0.4, 0.4); b.spin = emit.range(-0.8, 0.8); b.r = g * 1.1; b.g = g; b.b = g * 1.1; b.opacity = 0.85; b.drag = 1.2; b.gravity = -0.8;
        b.vx = up[0] * 1.2 + emit.range(-0.4, 0.4); b.vy = up[1] * 1.2 + emit.range(-0.4, 0.4); b.vz = up[2] * 1.2 + emit.range(-0.4, 0.4); front.add(emit.now);
        if (emit.rnd() < 0.25 + 0.5 * ill.amount) emit.ember(ill.pos, up, 2.4, 1.6, 0.2, 0.09);
      }
      ill.amount = 0;
    }
    if (launch.power > 0.02) {
      launch.due += dt * 26 * launch.power * emit.many;
      while (launch.due > 1) { launch.due -= 1; emit.puff(launch.pos, launch.up, emit.range(1.6, 2.6), 6.5, 0.9, 1.5, 0.72, 0.3); }
      launch.power = 0;
    }
    if (fly.amount > 0.02 && !emit.calm) {
      fly.due += dt * 34 * fly.amount * emit.many; const e = camera.matrixWorld.elements;
      while (fly.due > 1) {
        fly.due -= 1;
        const a = emit.rnd() * 6.283, r = emit.range(4.5, 9), d = emit.range(9, 20), c = Math.cos(a) * r, s = Math.sin(a) * r * 0.8, w = fly.way;
        const b = front.start(CELL.beam, eye.x - e[8] * d + e[0] * c + e[4] * s, eye.y - e[9] * d + e[1] * c + e[5] * s, eye.z - e[10] * d + e[2] * c + e[6] * s);
        b.size = 0.10; b.from = 1; b.life = 0.42; b.vx = -w[0] * 22; b.vy = -w[1] * 22; b.vz = -w[2] * 22; b.drag = 0.1; b.stretch = 0.9; b.glow = 0.9; b.r = 0.6; b.g = 0.8; b.b = 1.3; b.opacity = 0.45 * fly.amount; front.add(emit.now);
      }
      fly.amount = 0;
    }
    // A small rainbow stands in the steam when the sun shines from behind the camera. Only outside.
    bow -= dt;
    if (tierNow === "high" && look.uGlobe.value > 0.5 && bow < 0 && fires.hiss > 0.5) {
      const f = fires.list.find((q) => q.size > 0 && q.wet > 0.5);
      if (f) {
        const e = camera.matrixWorld.elements, A = look.uAxis.value, rise = look.uRise.value; emit.up(f.pos, up);
        // The same sun as in shade.ts: it runs around the axis of the globe.
        const sx = A.y * up[2] - A.z * up[1] + up[0] * rise, sy = A.z * up[0] - A.x * up[2] + up[1] * rise, sz = A.x * up[1] - A.y * up[0] + up[2] * rise;
        if ((sx * e[8] + sy * e[9] + sz * e[10]) / Math.hypot(sx, sy, sz) > 0.3) {
          bow = 1.5; const b = front.start(CELL.bow, f.pos[0] + up[0] * 1.7, f.pos[1] + up[1] * 1.7, f.pos[2] + up[2] * 1.7);
          b.size = 5.2; b.from = 0.9; b.life = 2.2; b.glow = 1; b.r = b.g = b.b = 0.6; b.opacity = 0.26; b.drag = 1; b.gravity = -0.05; front.add(emit.now);
        }
      }
    }
  };

  let tierNow = tier;
  const applyTier = () => { detail = DETAIL[tierNow]; emit.many = detail.many * (emit.calm ? 0.65 : 1); emit.steamy = Math.max(emit.many, 0.75); fires.perFire = detail.flames; front.setLimit(detail.soft); behind.setLimit(detail.behind, trailing.look ? detail.trail : 0); };
  const fx: Fx = {
    group, levels,
    fires(list, threat, high) { fires.take(list, threat, high); },
    jet(jet) { jetNow = jet; },
    smoke(opening, call = 0, nose = null, lid = false) { openingNow = opening; bare = call < 0; calls = Math.max(0, call); nostrils = nose; lidded = lid; },
    engine(pos, back, power) { engine.on = true; copy(engine.pos, pos); copy(engine.back, back); engine.power = Math.min(Math.max(power, 0), 1.6); },
    wear(wear) { emit.tint.use(wear?.water); if (trailing.look !== wear?.trail) { trailing.look = wear?.trail; applyTier(); } },
    shots(list) { shotsNow = list; },
    launchCloud(pos, n, power) { copy(launch.pos, pos); copy(launch.up, n); launch.power = power; },
    streaks(way, amount) { copy(fly.way, way); fly.amount = amount; },
    ailing(pos, amount) { copy(ill.pos, pos); ill.amount = amount; },
    burst(kind, pos, normal, power) { emit.own = water.at(pos); emit.burst(kind, pos, normal, power); emit.own = false; },
    update(dt) {
      emit.now += dt; fxLook.uNow.value = emit.now; camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld);
      flames.begin(); decals.begin(); held.begin(); blobs.begin();
      // Only the animal that sleeps outside breathes, and its smoke comes out of its nose. Other planets leave the old value in uBreath.
      const breathes = nostrils && !lidded && look.uGlobe.value > 0.5; fires.air(breathes ? breathUniforms.uBreath.value : 0, breathes ? nostrils![0] : null);
      fires.update(dt); water.update(jetNow, dt); ribbon.build(emit.now, eye);
      if (engine.on) trailing.update(engine.pos, engine.back, engine.power, dt);
      throwFire(dt); burnEngine(dt); smokeColumn(dt); flyShots(dt); moreAir(dt);
      if (ribbon.flying && water.pressure > 0.2 && jetNow) { const f = jetNow.from, h = held.start(CELL.glow, f[0], f[1], f[2]); h.size = 0.55 * water.pressure; h.glow = 0.7; h.r = 0.8; h.g = 1.15; h.b = 1.4; h.opacity = 0.7; held.add(emit.now); }
      flames.end(camera, eye); decals.end(); held.end(); blobs.end(); front.flush(); behind.flush(); solids.flush(emit.now);
      levels.jet = water.pressure; levels.hiss = fires.hiss; levels.tips = fires.tips; levels.splash = water.lands; levels.drips = water.drips;
      // No scene in a frame means no fire and no jet, so old ones never stay by accident.
      jetNow = null; openingNow = null;
    },
    prewarm(renderer) {
      for (const t of [flameMap, flowMap, spriteMap]) renderer.initTexture(t);
      const seen = meshes.map((m) => m.visible), before = renderer.getRenderTarget(), clear = renderer.autoClear; for (const m of meshes) m.visible = true;
      // Programs differ between the screen and a wide-range picture. Draw both once, in one pixel.
      const small = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
      renderer.autoClear = false; renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
      for (const target of [small, null]) { renderer.setRenderTarget(target); renderer.render(group, camera); }
      renderer.setScissorTest(false); renderer.autoClear = clear; renderer.setRenderTarget(before); small.dispose();
      meshes.forEach((m, i) => { m.visible = seen[i]; });
    },
    setTier(t) { tierNow = t; applyTier(); },
    rainbow(p) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283, h = (i / 14) * 6.283, b = front.start(CELL.puff + (i % 5), p[0] + Math.cos(a) * 0.4, p[1], p[2] + Math.sin(a) * 0.4);
        b.size = emit.range(1.0, 1.5); b.from = 0.3; b.life = emit.range(0.8, 1.2); b.spin = emit.range(-1, 1); b.r = 0.62 + 0.55 * Math.cos(h); b.g = 0.62 + 0.55 * Math.cos(h - 2.1); b.b = 0.62 + 0.55 * Math.cos(h - 4.2); b.opacity = 0.85; b.drag = 2.2; b.vx = Math.cos(a) * 4.4; b.vy = Math.sin(a * 2) * 1.2; b.vz = Math.sin(a) * 4.4; front.add(emit.now);
      }
      const b = front.start(CELL.bow, p[0], p[1], p[2]); b.size = 3.8; b.from = 0.5; b.life = 0.9; b.glow = 1; b.r = b.g = b.b = 1; b.opacity = 0.7; b.drag = 1; front.add(emit.now);
    },
    setBlue(on) { fires.blue = on; },
    setDry(on) { water.dries = on ? 0.35 : 7; },
    setSmoke(color) { copy(emit.smoke, color); },
    setCalm(on) { emit.calm = on; applyTier(); },
    clear() { front.clear(); behind.clear(); solids.clear(); fires.clear(); water.clear(); trailing.clear(); thrower.on = 0; engine.shown = 0; },
    alive: () => ({ soft: front.alive(emit.now), dark: behind.alive(emit.now), solid: solids.alive(emit.now), flames: flames.count }),
    dispose() { scene.remove(group); for (const p of [behind, front, held.pool, flames, decals, solids, blobs, ribbon]) p.dispose(); sprites.dispose(); },
  };
  fx.setCalm(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  return fx;
}
