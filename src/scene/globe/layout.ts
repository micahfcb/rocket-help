/** Where paths run and where small plants and stones stand. Worked out from the place, the same on every device. */
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { backHeight, groundHeight, houseSpot, overLake } from "../../sim/ground.ts";
import { add, angle, cross, norm, scale } from "../../sim/math.ts";

export const randomFrom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Metres on the ground between two directions. */
export const metres = (a: Dir, b: Dir) => angle(a, b) * GLOBE_R;

/** A direction `m` metres from `d`, at the angle `a` around it. */
export function step(d: Dir, m: number, a: number): Dir {
  const e = norm(cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), n = cross(d, e);
  return norm(add(add(d, e, (Math.cos(a) * m) / GLOBE_R), n, (Math.sin(a) * m) / GLOBE_R));
}

/** Paths join every house to its nearest joined neighbour, and the village to the shore and the first meadow. */
export function pathsOf(place: PlaceDef): [Dir, Dir][] {
  const out: [Dir, Dir][] = [];
  if (!place.houses.length) return out;
  // The door side of each house, so that the path ends at the step.
  const doors = place.houses.map((h, i) => (place.homes ? norm(houseSpot(place, i, [0, 0, 2.1])) : h.dir)); // in a town the way runs before the houses
  const joined = [doors[0]], open = doors.slice(1);
  while (open.length) {
    let best = 1e9, from = joined[0], index = 0;
    for (const a of joined) open.forEach((b, i) => { const d = angle(a, b); if (d < best) { best = d; from = a; index = i; } });
    const next = open.splice(index, 1)[0]; out.push([from, next]); joined.push(next);
  }
  const lake = place.lakes[0];
  if (lake) {
    const near = [...joined].sort((a, b) => angle(a, lake.dir) - angle(b, lake.dir))[0];
    const share = Math.max(0, 1 - (lake.angle * 0.98) / angle(near, lake.dir));
    out.push([near, norm(add(scale(near, 1 - share), lake.dir, share))]);
  }
  return out.slice(0, place.homes ? 12 : 8);
}

/** Metres to the middle of the nearest path. */
export function toPath(paths: [Dir, Dir][], d: Dir): number {
  let best = 1e9;
  for (const [a, b] of paths) {
    const ab = add(b, a, -1), ad = add(d, a, -1);
    const t = Math.min(1, Math.max(0, (ab[0] * ad[0] + ab[1] * ad[1] + ab[2] * ad[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
    best = Math.min(best, metres(norm(add(a, ab, t)), d));
  }
  return best;
}

export type Spot = { dir: Dir; scale: number; turn: number; tint: number };

export type Scatter = { tufts: Spot[]; flowers: Spot[]; bushes: Spot[]; rocks: Spot[] };

/** Small things gather at trees, house walls, path edges and shores. The open meadow stays calm. */
export function scatter(place: PlaceDef, amount: number): Scatter {
  const rnd = randomFrom(place.id.length * 977 + 5), paths = pathsOf(place);
  const out: Scatter = { tufts: [], flowers: [], bushes: [], rocks: [] };
  const slope = (d: Dir) => Math.abs(groundHeight(place, step(d, 0.5, 0)) - groundHeight(place, step(d, -0.5, 0)))
    + Math.abs(groundHeight(place, step(d, 0.5, 1.57)) - groundHeight(place, step(d, -0.5, 1.57)));
  const free = (d: Dir, room: number, path = 0.75) => !overLake(place, d)
    && toPath(paths, d) > path + room * 0.5
    && place.houses.every((h) => metres(h.dir, d) > 1.35 + room)
    && place.fires.every((f) => metres(f.dir, d) > 1.7 + room)
    && place.kids.every((k) => metres(k.dir, d) > 0.35 + room)
    && metres(place.opening.dir, d) > 2.4 + room;
  const spot = (dir: Dir, scale: number): Spot => ({ dir, scale, turn: rnd() * 6.283, tint: rnd() });
  const around = (list: Spot[], mid: Dir, count: number, near: number, far: number, size: number, room: number) => {
    for (let i = 0; i < count; i++) {
      const d = step(mid, near + (far - near) * rnd() ** 1.6, rnd() * 6.283);
      if (free(d, room)) list.push(spot(d, size * (0.7 + rnd() * 0.6)));
    }
  };
  const n = (x: number) => Math.round(x * amount), dry = !!place.sleeper; // in the desert grow no reeds and few flowers, and its stones are in red-land.ts

  for (const t of place.trees) {
    around(out.tufts, t.dir, n(16), 0.3, 1.9 * t.scale + 0.5, 1, 0);
    if (rnd() < 0.5) around(out.bushes, t.dir, 2, 0.9, 1.7, 0.8, 0.3);
    if (rnd() < 0.3) around(out.rocks, t.dir, 2, 0.8, 1.6, 0.7, 0.2);
  }
  for (const h of place.houses) {
    around(out.bushes, h.dir, 4, 1.75, 2.2, 0.72, 0.1);
    around(out.flowers, h.dir, n(26), 1.6, 2.5, 1, 0);
    around(out.tufts, h.dir, n(26), 1.5, 2.7, 0.8, 0);
  }
  for (const [a, b] of paths) {
    const long = metres(a, b);
    for (let i = 0; i < n(long * 9); i++) {
      const d = step(norm(add(scale(a, 1), add(b, a, -1), rnd())), 0.6 + rnd() ** 2 * 0.9, rnd() * 6.283);
      if (free(d, 0, 0.55)) (rnd() < 0.22 ? out.flowers : out.tufts).push(spot(d, 0.7 + rnd() * 0.4));
    }
    for (let i = 0; i < long * 0.9; i++) {
      const d = step(norm(add(a, add(b, a, -1), rnd())), 0.8, rnd() * 6.283);
      if (free(d, 0.05, 0.6)) out.rocks.push(spot(d, 0.2 + rnd() * 0.2));
    }
  }
  if (!dry) for (const l of place.lakes) {
    const r = l.angle * GLOBE_R;
    for (let i = 0; i < n(r * 34); i++) {
      // Reeds in three groups, not in a ring.
      const a = Math.floor(rnd() * 3) * 2.1 + rnd() * rnd() * 1.3 + r, d = step(l.dir, r * (1.0 + rnd() * 0.16), a);
      if (free(d, 0)) out.tufts.push(spot(d, 1.5 + rnd() * 0.5));
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.floor(rnd() * 3) * 2.1 + 1 + rnd() * 0.6 + r, d = step(l.dir, r * (0.99 + rnd() * 0.12), a);
      if (toPath(paths, d) > 1) out.rocks.push(spot(d, 0.35 + rnd() ** 3 * 0.9));
    }
  }
  // Flower meadows: a few clear islands, one of them always in sight.
  for (let m = 0; m < 26; m++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - y * y), mid: Dir = [Math.cos(a) * q, y, Math.sin(a) * q];
    if (overLake(place, mid) || slope(mid) > 1.2) continue;
    around(out.flowers, mid, n(26), 0, 1.7, 1, 0); around(out.tufts, mid, n(30), 0, 2.4, 0.9, 0);
  }
  // Loose grass, thin.
  for (let i = 0; i < n(700); i++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * q, y, Math.sin(a) * q];
    if (free(d, 0)) out.tufts.push(spot(d, 0.6 + rnd() * 0.5));
  }
  // Stones gather where the ground is steep.
  for (const b of place.bumps) if (b.height > 1.5) for (let i = 0; i < b.height * 5; i++) {
    const d = step(b.dir, b.angle * GLOBE_R * (0.3 + rnd() * 0.65), rnd() * 6.283);
    if (free(d, 0.2) && slope(d) > 0.5) out.rocks.push(spot(d, 0.35 + rnd() ** 3 * 1.3));
  }
  if (dry) { out.rocks = []; const bare = (s: Spot) => backHeight(place, s.dir) <= 0; out.tufts = out.tufts.filter((s, i) => i % 3 === 0 && bare(s)); out.flowers = out.flowers.filter((s, i) => i % 7 === 0 && bare(s)); out.bushes = []; }
  return out;
}

/** A thing with a front: it stands at `dir` and looks along `toward`. */
export type Prop = { dir: Dir; toward: Dir };
export type Props = { lamps: Prop[]; fences: Prop[]; wells: Prop[] };

/** Lamps beside the paths, short fences behind the houses, one well in the middle of the village. */
export function propsOf(place: PlaceDef): Props {
  const paths = pathsOf(place), out: Props = { lamps: [], fences: [], wells: [] };
  const flat = (d: Dir, v: Dir): Dir => norm(add(v, d, -(v[0] * d[0] + v[1] * d[1] + v[2] * d[2])));
  const free = (d: Dir, house: number, room: number) => !overLake(place, d) && place.houses.every((h) => metres(h.dir, d) > house) && place.fires.every((f) => metres(f.dir, d) > 3)
    && place.kids.every((k) => metres(k.dir, d) > 0.8) && place.trees.every((t) => metres(t.dir, d) > 0.7) && out.wells.every((w) => metres(w.dir, d) > 1.6) && toPath(paths, d) > room;
  const middle = norm(place.houses.slice(0, 4).reduce<Dir>((a, h) => add(a, h.dir), [0, 0, 0]));
  search: for (let m = 0; m < 5 && place.houses.length > 2; m += 0.4) for (let a = 0; a < 6.28; a += 0.5) {
    const d = step(middle, m, a); if (free(d, 2.3, 1.15)) { out.wells.push({ dir: d, toward: flat(d, add(middle, d, -1)[0] ? add(middle, d, -1) : [0, 1, 0.1]) }); break search; }
  }
  for (const [i, [a, b]] of paths.entries()) {
    const long = metres(a, b), many = Math.max(1, Math.round(long / 4.2)), ahead = add(b, a, -1);
    for (let k = 0; k < many && out.lamps.length < 9; k++) {
      const mid = norm(add(a, ahead, (k + 0.5) / many)), side = norm(cross(mid, ahead)), way = (i + k) % 2 ? 1 : -1;
      for (const w of [way, -way]) { const d = norm(add(mid, side, (w * 0.95) / GLOBE_R)); if (free(d, 1.7, 0.6) && out.lamps.every((l) => metres(l.dir, d) > 2.4)) { out.lamps.push({ dir: d, toward: flat(d, scale(side, -w)) }); break; } }
    }
  }
  for (const h of place.houses) {
    // The longest arc around the house without a path gets the fence.
    const open = Array.from({ length: 12 }, (_, i) => free(step(h.dir, 2.15, i * 0.5236), 1.7, 1));
    let best = 0, from = 0; for (let i = 0; i < 12; i++) { let n = 0; while (n < 12 && open[(i + n) % 12]) n++; if (n > best) { best = n; from = i; } }
    for (let n = 0; n < Math.min(best, 4); n++) { const d = step(h.dir, 2.15, (from + n) * 0.5236); out.fences.push({ dir: d, toward: flat(d, add(d, h.dir, -1)) }); }
  }
  return out;
}
