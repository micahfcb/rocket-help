/** The climb as a list of beats. `at` is the time in seconds at normal speed, and a little below 0 is over the launch pad. x runs from -7 to 7 (some tries are mirrored, see `layout`), z from -4 to 4. */
import type { Found, ThingKind } from "../../contract.ts";
import { CLIMB_X, CLIMB_Z } from "../../contract.ts";
import { clamp } from "../math.ts";
import type { Rnd } from "../rng.ts";
import { CLIMB_SPEED } from "../tuning.ts";
import { STREAM_LONG, streamAt } from "../streams.ts";

/** Skins of `land`: a small piece to carry, and a big one that is in the way. */
export const LAND_PIECE = 0, LAND_BIG = 1;

export type Beat =
  /** One thing. */
  | { at: number; put: ThingKind; x: number; z?: number; skin?: number; /** Ice: it flies ahead for a while, so that there is time to try flame. */ stay?: true }
  /** A line of sprinkles that swings from `x` to `to`. It also shows the way. */
  | { at: number; trail: number; x: number; to: number; z?: number }
  /** A burning lump that flies ahead for a while. Water puts it out: the first fire of the level. */
  | { at: number; ember: true; x: number; z?: number; /** Rainbow fire: a feather stays. */ rainbow?: true }
  /** Green planet, the clue: a lamp flies ahead, and a glass ball on the other side. Its beam wanders over to the ball, comes back, and the lamp bursts. */
  | { at: number; lamp: true; x: number }
  /** Orange planet, the clue: a hungry shell flies ahead and snaps, until a piece of a street floats into it and jams it. Nobody can take this piece. */
  | { at: number; snap: true; x: number }
  /** Honey planet, the clue: two lumps of wax fly ahead side by side, the quiet one at `x` and the hot one on the other side. Flame opens them: a bee yawns, or a small flame comes out. */
  | { at: number; lumps: true; x: number }
  /** Sea planet: a buoy with a dark lamp in a bank of fog flies ahead. A tap on it, or water, lights it. The fog melts, and what it hid floats to the rocket. */
  | { at: number; buoy: true; x: number; hides: Found }
  /** Race track: a row of race cars crosses the way, with a traffic light at each place of `lights`. A tap on it, or water, makes it red. The cars brake, and what it `hides` floats to the rocket. */
  | { at: number; row: { x: number; hides: Found }[] }
  /** Autumn planet: a stream of leaves that carries the rocket from `x` to `to`. `brings` floats at its end, and sprinkles fly in it. */
  | { at: number; stream: true; x: number; to: number; brings: Found }
  /** Vegetable planet: three balls of earth with a carrot each fly ahead side by side. The one at `x` (-1 left, 0, 1 right) wiggles and pops, and `brings` comes out. */
  | { at: number; sprouts: true; x: number; brings: Found }
  /** Pink tree: balls of silver glass fly ahead side by side, `balls` of them. All show a flame. The one at place `x` (counted from the left, 0, 1, 2) is real: it smokes, and it `hides` something. A tap, water or flame opens a ball. */
  | { at: number; balls: 2 | 3; x: number; hides: Found }
  /** A big piece of land that is in the way. */
  | { at: number; rock: true; x: number; z?: number };

export type Planned = { y: number; kind: ThingKind; x: number; z: number; skin: number; r: number; /** Not a thing, but a fire that floats. */ ember?: true; rainbow?: true; stay?: true; /** What the fog around a buoy hides. */ hides?: Found; /** Not a thing, but a stream that ends at this x. */ stream?: number; /** The glass ball of a lamp: it can be taken only after the beam. The piece of a street for a shell: it cannot be taken. */ glass?: true };

const SIZE: Record<ThingKind, number> = {
  wheel: 0.9, star: 0.8, ornament: 0.9, land: 1, heart: 0.9, sprinkle: 0.3, present: 0.8, racecar: 1.3, monster: 1.9, icechunk: 1.4, block: 1.2, plant: 1.8, shell: 1.2, feather: 0.9, drop: 1, lamp: 1.1, apple: 0.7, landbite: 1.3, snapper: 1.6, waxlump: 1.5, honeydrop: 0.8, buoy: 1.2, signal: 1.3, parasol: 1.3, puffball: 1.2, sprout: 1.2, mirrorball: 1.2,
};
export const BIG_LAND_R = 2.1;
export const sizeOf = (kind: ThingKind, skin = 0) => (kind === "land" && skin === LAND_BIG ? BIG_LAND_R : SIZE[kind]);

/** Metres between two balls of earth. */
const SPROUT_X = 4.4;

/** Metres between two mirror balls, by their number. */
const BALL_X = { 2: 5.6, 3: 4.6 };

/** So many cars in a row that crosses the way, and metres between two of them. */
const ROW = 4, ROW_GAP = 5.2;

type Laid = { side: 1 | -1; moves: number[]; climb: Beat[]; again: Beat[] };
/** The climb of this try. After each loss the monster waits on the other side and at another height, so that no try looks like the one before. */
export function layout(rules: Laid, losses: number): { beats: Beat[]; flip: 1 | -1 } {
  type Put = Extract<Beat, { put: ThingKind }>;
  const isMonster = (b: Beat) => "put" in b && b.put === "monster", beats = losses > 0 ? rules.again : rules.climb, m = beats.find(isMonster) as Put;
  const side = losses % 2 ? -rules.side : rules.side, flip = side * m.x > 0 ? 1 : -1;
  const by = losses ? rules.moves[(losses - 1) % rules.moves.length] - m.at : 0, lane = Math.sign(m.x);
  // What it guards is right behind it, on the same side. Sprinkles show the quiet way past it.
  const moved = beats.map((b) => (isMonster(b) || ("put" in b && b.x === m.x && b.at > m.at && b.at < m.at + 1) ? { ...b, at: b.at + by } : b));
  return { flip, beats: [...moved, { at: m.at + by - 1.7, trail: 8, x: -lane, to: -lane * 3.6 }, { at: m.at + by - 0.1, trail: 6, x: -lane * 3.6, to: -lane * 2.4 }] };
}

/** Turns the beats into things. `flip` -1 mirrors the whole climb, and the seed moves everything a little. */
export function planClimb(beats: Beat[], rnd: Rnd, flip: 1 | -1 = 1): Planned[] {
  const out: Planned[] = [];
  const put = (at: number, kind: ThingKind, x: number, z: number, skin = 0, loose = 0.7) => out.push({
    y: at * CLIMB_SPEED, kind, skin, r: sizeOf(kind, skin),
    x: clamp(flip * x + rnd.range(-loose, loose), -CLIMB_X, CLIMB_X), z: clamp(z + rnd.range(-loose, loose), -CLIMB_Z, CLIMB_Z),
  });
  for (const b of beats) {
    if ("trail" in b) {
      for (let i = 0; i < b.trail; i++) {
        const p = b.trail > 1 ? i / (b.trail - 1) : 0;
        put(b.at + i * 0.2, "sprinkle", b.x + (b.to - b.x) * (0.5 - 0.5 * Math.cos(p * Math.PI)), (b.z ?? 0) + Math.sin(p * Math.PI) * 1.2, i % 6, 0.15);
      }
    } else if ("ember" in b) { put(b.at, "land", b.x, b.z ?? 0, 0, 0.3); out[out.length - 1].ember = true; if (b.rainbow) out[out.length - 1].rainbow = true; }
    else if ("lamp" in b) { put(b.at, "lamp", b.x, 0, 0, 0); put(b.at + 0.01, "ornament", -b.x * 0.55, 0, 1, 0); out[out.length - 1].glass = true; }
    else if ("snap" in b) { put(b.at, "snapper", b.x, 0, 0, 0); put(b.at + 0.01, "landbite", -b.x * 0.9, 0, 0, 0); out[out.length - 1].glass = true; }
    else if ("lumps" in b) for (const skin of [0, 1]) { put(b.at + skin * 0.01, "waxlump", skin ? -b.x : b.x, 0, skin, 0.2); out[out.length - 1].stay = true; }
    else if ("buoy" in b) { put(b.at, "buoy", b.x, 0, 0, 0.3); Object.assign(out[out.length - 1], { stay: true, hides: b.hides } satisfies Partial<Planned>); }
    else if ("row" in b) {
      for (const l of b.row) { put(b.at, "signal", l.x, 0, 0, 0.3); Object.assign(out[out.length - 1], { stay: true, hides: l.hides } satisfies Partial<Planned>); }
      for (let i = 0; i < ROW; i++) out.push({ y: b.at * CLIMB_SPEED + 3.5, kind: "racecar", x: (i - (ROW - 1) / 2) * ROW_GAP, z: 0, skin: 1, r: sizeOf("racecar"), stay: true });
    } else if ("sprouts" in b) for (const side of [-1, 0, 1]) { put(b.at + (side + 1) * 0.01, "sprout", side * SPROUT_X, 0, side + 1, 0); Object.assign(out[out.length - 1], { stay: true, ...(side === b.x && { hides: b.brings }) } satisfies Partial<Planned>); }
    else if ("balls" in b) for (let i = 0; i < b.balls; i++) { put(b.at + i * 0.01, "mirrorball", (i - (b.balls - 1) / 2) * BALL_X[b.balls], 0, i, 0); Object.assign(out[out.length - 1], { stay: true, ...(i === b.x && { hides: b.hides }) } satisfies Partial<Planned>); }
    else if ("stream" in b) {
      const y = b.at * CLIMB_SPEED, x = flip * b.x, to = flip * b.to, way = { from: [x, 0, 0] as [number, number, number], to: [to, STREAM_LONG, 0] as [number, number, number] };
      out.push({ y, kind: "sprinkle", x, z: 0, skin: 0, r: 0, stream: to });
      for (let i = 0; i < 6; i++) { const p = streamAt(way, STREAM_LONG * (0.2 + i * 0.13)); out.push({ y: y + p[1], kind: "sprinkle", x: p[0], z: p[2], skin: i, r: sizeOf("sprinkle") }); }
      out.push({ y: y + STREAM_LONG + 3, kind: b.brings, x: to, z: 0, skin: 0, r: sizeOf(b.brings) });
    } else if ("rock" in b) put(b.at, "land", b.x, b.z ?? 0, LAND_BIG);
    else { put(b.at, b.put, b.x, b.z ?? 0, b.skin ?? 0); if (b.stay) out[out.length - 1].stay = true; }
  }
  return out.sort((a, b) => a.y - b.y);
}
