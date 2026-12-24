/** The city of the orange planet around the houses of the rules: rows on the hills, stairs, bridges, stalls, lamps, washing lines, the clock tower, and the light that all of them throw on the street. */
import { Color, Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { groundHeight, overLake, windowOf } from "../../sim/ground.ts";
import { metres, pathsOf, randomFrom, step, toPath } from "./layout.ts";
import type { Caster, Glow } from "./paint.ts";
import type { Piece } from "./scenery.ts";
import { stand } from "./stand.ts";
import { drawnPoint } from "./shape.ts";

/** The clock tower stands on the hill behind the town. */
export const TOWER = { lon: 3, lat: 37, turn: 0 };
/** Paint of the walls: tangerine, apricot, terracotta, light orange, cream, plum. In the picture the walls are gray. */
export const TINTS = ["#f4742a", "#f8ab62", "#d4552c", "#fa9038", "#f6dfb8", "#9a5080"], linear = TINTS.map((t) => new Color(t));
/** Colours of cloth: washing and awnings. */
export const CLOTHS = ["#ffffff", "#ffd0a0", "#ffb070", "#ffc9a0", "#fff0c0"].map((t) => new Color(t));
/** Half width, chimney top and room of town0 to town3. */
const TOWN = [{ wide: 0.95, top: [0.52, 4.26, -0.22], bay: 0.03 }, { wide: 0.95, top: [-0.52, 3.62, -0.3], bay: 0 }, { wide: 1.55, top: [-1.12, 3.42, -0.3], bay: -0.66 }, { wide: 1.4, top: [0.86, 4.26, -0.22], bay: -0.62 }] as const;

const AWNING = new Color("#ffa63c");

export type Home = { dir: Dir; turn: number; skin: number; size: number; tint: number };
export type Line = { from: Vector3; to: Vector3 };
export type OrangeLand = { pieces: Piece[]; casters: Caster[]; glows: Glow[]; /** Tint of each house of the rules. */ tints: Color[]; /** Chimneys that smoke, in the world. */ steam: Vector3[]; /** Where lamps hang, in the world. */ lamps: Vector3[]; /** Washing lines that never burn. */ lines: Line[] };

const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
const Y = new Vector3(0, 1, 0), q = new Quaternion(), v = new Vector3();
/** The turn of a house whose front looks along `toward`. The same frame as `stand`. */
export function turnTo(dir: Dir, toward: Vector3): number { q.setFromUnitVectors(Y, v.set(...dir)); const x = new Vector3(1, 0, 0).applyQuaternion(q), z = new Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(toward.dot(x), toward.dot(z)); }
const frontAt = (dir: Dir, turn: number) => new Vector3(Math.sin(turn), 0, Math.cos(turn)).applyQuaternion(q.setFromUnitVectors(Y, v.set(...dir)));
const moved = (d: Dir, way: Vector3, m: number): Dir => new Vector3(...d).addScaledVector(way, m / GLOBE_R).normalize().toArray() as Dir;

let last: { place: PlaceDef; land: OrangeLand } | null = null;
export function orangeLand(place: PlaceDef): OrangeLand {
  if (last?.place === place) return last.land;
  const pieces: Piece[] = [], casters: Caster[] = [], glows: Glow[] = [], steam: Vector3[] = [], lamps: Vector3[] = [], lines: Line[] = [], rnd = randomFrom(517), paths = pathsOf(place), hill = degrees(TOWER.lon, TOWER.lat);
  const homes: Home[] = place.houses.map((h) => ({ dir: h.dir, turn: h.turn, skin: h.skin, size: 1, tint: -1 }));
  /** Before a window of the rules the rocket hovers and looks in. */
  const stage = place.houses.flatMap((h) => { const f = frontAt(h.dir, h.turn); return [1.6, 3, 4.4].map((m) => moved(h.dir, f, m)); });
  /** Over washing lines of the rules nothing may stand, or the flame flies through a roof. */
  const wires = place.fires.flatMap((f) => { if (f.way?.kind !== "roofs") return []; const list = f.way.houses; return list.slice(1).flatMap((b, i) => [0.3, 0.5, 0.7].map((t) => new Vector3(...place.houses[list[i]].dir).lerp(new Vector3(...place.houses[b].dir), t).normalize().toArray() as Dir)); });
  /** The eye comes in here. */
  const way = [-62, -52, -44, -36, -28].map((lat) => degrees(0, lat));
  const water = (d: Dir) => Math.min(...place.lakes.map((l) => metres(l.dir, d) - l.angle * GLOBE_R));
  const open = (d: Dir, room: number, path: number) => !overLake(place, d, 0.03) && water(d) > 0.7 + room && stage.every((s) => metres(s, d) > 1.1 + room) && wires.every((s) => metres(s, d) > 0.9 + room) && place.kids.every((k) => metres(k.dir, d) > 0.8 + room) && toPath(paths, d) > path;
  const far = (d: Dir, m: number) => homes.every((h) => metres(h.dir, d) > m);
  const paint = (h: Home) => { // Neighbours never have the same tint. Orange owns the city, cream and plum are rare.
    const near = homes.filter((o) => o !== h && o.tint >= 0 && metres(o.dir, h.dir) < 4.4).map((o) => o.tint), order = [0, 1, 2, 3, 0, 4, 1, 2, 3, 0, 1, 5]; let k = Math.floor(rnd() * order.length);
    for (let i = 0; i < order.length && near.includes(order[k]); i++) k = (k + 1) % order.length; h.tint = order[k];
  };
  homes.forEach(paint);
  const build = (dir: Dir, toward: Vector3 | number, size: number, skin = Math.floor(rnd() * 4)) => { const h: Home = { dir, turn: typeof toward === "number" ? toward : turnTo(dir, toward), skin, size, tint: -1 }; homes.push(h); paint(h); return h; };
  const south = (d: Dir) => new Vector3(0, -1, 0).addScaledVector(new Vector3(...d), d[1]).normalize();
  const away = (from: Dir, d: Dir) => new Vector3(d[0] - from[0], d[1] - from[1], d[2] - from[2]).projectOnPlane(new Vector3(...d)).normalize();
  const try1 = (d: Dir, toward: Vector3, size: number, apart: number, path = 1.5) => { if (!open(d, 0.7, path) || !far(d, apart) || steps.some((o) => metres(o, d) < 2.15) || way.some((w) => metres(w, d) < 3.6) || metres(hill, d) < 2.6) return false; build(d, toward, size); return true; };

  // Stairs up the hill. Their height follows the slope. The houses leave room for them.
  const steps: Dir[] = [];
  for (let i = 0; i < 30 && steps.length < 9; i++) {
    const d = step(hill, 4.9 + (i % 2) * 2.8, i * 2.4 + 0.6), out = away(hill, d), top = moved(d, out, -2.4), mid = moved(d, out, -1.2), rise = groundHeight(place, top) - groundHeight(place, d); if (rise < 0.35 || !open(d, 0.2, 0.7) || !open(top, 0.2, 0.7) || !far(d, 2.1) || !far(top, 2.1) || steps.some((o) => metres(o, mid) < 3.4)) continue; steps.push(mid);
    const at = stand(place, { dir: d, turn: turnTo(d, out), scale: 1 }, 0).clone().multiply(new Matrix4().makeScale(1, Math.min(1, (rise + 0.25) / 1.94), 1)); pieces.push({ name: "stairs", at, tint: linear[4], base: groundHeight(place, d) }); casters.push({ dir: mid, kind: 3, wide: 0.9, high: 0.5, dark: 0.5, turn: 0 });
  }

  // The hill of the clock tower: rings of houses, each one higher than the one before it. All look down to the town.
  for (const [r, n, size] of [[3.4, 6, 0.86], [6.2, 12, 0.94], [8.9, 17, 1]] as const) for (let i = 0; i < n; i++) { const d = step(hill, r + (rnd() - 0.5) * 0.35, (i / n) * 6.283 + r); try1(d, away(hill, d).lerp(south(d), d[2] > 0.1 ? 0.5 : 0).normalize(), size * (0.94 + rnd() * 0.12), 2.35, 1.2); }
  // The other hills: one tall house on top, and a ring.
  for (const b of place.bumps.slice(1)) { try1(b.dir, south(b.dir), 1.12, 2.4); for (const [r, n] of [[3, 6], [5.9, 12]] as const) for (let i = 0; i < n; i++) { const d = step(b.dir, r + (rnd() - 0.5) * 0.4, (i / n) * 6.283 + r); try1(d, away(b.dir, d), 0.9 + rnd() * 0.14, 2.4); } }
  // Quays: houses look at the water of the harbour.
  for (const l of place.lakes.slice(1)) for (let i = 0; i < 9; i++) { const d = step(l.dir, l.angle * GLOBE_R + 2.3, (i / 9) * 6.283); try1(d, away(l.dir, d).negate(), 0.95, 2.4); }
  // The rest of the city: blocks with a few open places between them.
  for (let i = 0; i < 2600 && homes.length < 150; i++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (Math.sin(d[0] * 5.1 + 1) + Math.sin(d[1] * 4.7) + Math.sin(d[2] * 5.3 + 2) > 1.25) continue;
    let best = 9, side = south(d); for (const h of homes) { const m = metres(h.dir, d); if (m < best) { best = m; side = frontAt(h.dir, h.turn); } }
    try1(d, side.projectOnPlane(new Vector3(...d)).normalize(), 0.88 + rnd() * 0.18, 2.55);
  }

  const local = (h: Home, x: number, up: number, z: number) => new Vector3(x, up, z).applyMatrix4(stand(place, { dir: h.dir, turn: h.turn, scale: h.size }, 0.08));
  homes.forEach((h, i) => {
    const t = TOWN[h.skin], front = frontAt(h.dir, h.turn), foot = moved(h.dir, front, 0.8 * h.size);
    if (i >= place.houses.length) { pieces.push({ name: `town${h.skin}`, at: stand(place, { dir: h.dir, turn: h.turn, scale: h.size }, 0.08).clone(), tint: linear[h.tint], base: groundHeight(place, h.dir) }); casters.push({ dir: h.dir, kind: 2, wide: t.wide * h.size, high: 4, dark: 0.92, turn: h.turn }); }
    else casters.push({ dir: h.dir, kind: 2, wide: t.wide, high: 4, dark: 0.5, turn: h.turn });
    // Two windows and a door lie as warm patches on the street.
    glows.push({ dir: foot, toward: front.toArray() as Dir, kind: 1, wide: t.wide * 2.1 * h.size, long: 3.4 * h.size, power: 0.7 + 0.25 * rnd(), seed: rnd() }, { dir: h.dir, toward: front.toArray() as Dir, kind: 0, wide: t.wide * 2 + 2.2, long: t.wide * 2 + 2.2, power: 0.05, seed: 0 });
    if (i < place.houses.length || rnd() < 0.4) steam.push(local(h, t.top[0], t.top[1] + 0.02, t.top[2]));
  });

  // The clock tower. Its hands turn, so it is not a part of the sewn city: see `clocktower` in orange-town.ts.
  casters.push({ dir: hill, kind: 2, wide: 1.2, high: 8, dark: 0.95, turn: 0 }); glows.push({ dir: moved(hill, south(hill), 1.4), toward: south(hill).toArray() as Dir, kind: 0, wide: 5, long: 5, power: 0.5, seed: 0 });

  // Bridges between neighbours, high over the street, and washing lines where no bridge is.
  const used = new Set<number>(); let bridges = 0;
  for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) {
    const a = homes[i], b = homes[j], long = metres(a.dir, b.dir); if (long < 2.7 || long > 6 || used.has(i) || used.has(j) || (i < place.houses.length) !== (j < place.houses.length)) continue;
    const row = new Vector3(...b.dir).sub(new Vector3(...a.dir)).normalize(), fa = frontAt(a.dir, a.turn), fb = frontAt(b.dir, b.turn); if (Math.abs(row.dot(fa)) > 0.3 || Math.abs(row.dot(fb)) > 0.3 || fa.dot(fb) < 0.6) continue;
    const mid = new Vector3(...a.dir).add(new Vector3(...b.dir)).normalize(), dir = mid.toArray() as Dir; if (homes.some((h, k) => k !== i && k !== j && metres(h.dir, dir) < 1.6) || (i < place.houses.length && wires.some((w) => metres(w, dir) < 1.4))) continue;
    const gap = long * ((GLOBE_R + 2.6) / GLOBE_R) - (TOWN[a.skin].wide * a.size + TOWN[b.skin].wide * b.size) * 0.94; if (gap < 1.1) continue;
    const high = 2.45 + (groundHeight(place, a.dir) + groundHeight(place, b.dir)) / 2;
    if ((i < place.houses.length || (bridges < 9 && rnd() < 0.5)) && gap < 4.4) {
      const front = fa.clone().projectOnPlane(mid).normalize(), side = new Vector3().crossVectors(mid, front); front.crossVectors(side, mid); used.add(i); used.add(j); bridges++;
      pieces.push({ name: "skybridge", at: new Matrix4().makeBasis(side.multiplyScalar(gap / 3.4 + 0.06), mid, front).setPosition(mid.clone().multiplyScalar(GLOBE_R + high)), tint: linear[4], base: high - 2.4 }); casters.push({ dir, kind: 3, wide: 0.8, high: 0.4, dark: 0.45, turn: 0 });
    } else if (lines.length < 22 && gap < 4) {
      const reach = (h: Home, to: Vector3) => new Vector3(...h.dir).multiplyScalar(GLOBE_R + groundHeight(place, h.dir) + 2.9 * h.size).addScaledVector(to, TOWN[h.skin].wide * h.size * 0.95); used.add(i); lines.push({ from: reach(a, row), to: reach(b, row.clone().negate()) });
    }
  }
  // Street lamps. The light hangs at both arms, 1.9 m high.
  const lit: Dir[] = [], lamp = (d: Dir, apart = 3.4) => { if (!open(d, -0.2, 0.55) || !far(d, 1.5) || lit.some((l) => metres(l, d) < apart)) return; lit.push(d); pieces.push({ name: "lamppost", at: stand(place, { dir: d, turn: rnd() * 3, scale: 1.05 }, 0.05).clone(), base: groundHeight(place, d) }); casters.push({ dir: d, kind: 3, wide: 0.25, high: 0.4, dark: 0.7, turn: 0 }); glows.push({ dir: d, toward: [0, 1, 0.01], kind: 0, wide: 7.4, long: 7.4, power: 1.1, seed: 0 }); lamps.push(drawnPoint(place, d, 2)); };
  const wish = (lon: number, lat: number) => { const w = degrees(lon, lat); for (let k = 0; k < 24; k++) { const d = step(w, Math.sqrt(k) * 0.3, k * 2.4), n = lit.length; lamp(d); if (lit.length > n) return; } };
  for (const [lon, lat] of [[-11, -24], [10, -25], [0, -13], [-30, -3], [31, -3], [0, 5], [-20, 22], [20, 22], [-32, -28], [33, -26], [-52, -14], [52, -10], [-12, -42], [13, -43], [165, -2], [-178, -5], [150, -6]] as const) wish(lon, lat);
  for (const l of place.lakes.slice(1)) for (let i = 0; i < 5; i++) lamp(step(l.dir, l.angle * GLOBE_R + 0.95, i * 1.257), 2.6);
  for (let i = 0; i < 500 && lit.length < 34; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y); lamp([Math.cos(a) * r, y, Math.sin(a) * r], 5.2); }

  // Market stalls around the basin and at the harbour, each with its small lamp.
  const stall = (lon: number, lat: number, look1: Dir) => { const w = degrees(lon, lat); for (let k = 0; k < 24; k++) { const d = step(w, Math.sqrt(k) * 0.35, k * 2.4); if (!open(d, 0.15, 0.9) || !far(d, 2.1) || lit.some((l) => metres(l, d) < 1.4)) continue; const front = away(d, look1).lengthSq() ? new Vector3(look1[0] - d[0], look1[1] - d[1], look1[2] - d[2]).projectOnPlane(new Vector3(...d)).normalize() : south(d); pieces.push({ name: "stall", at: stand(place, { dir: d, turn: turnTo(d, front), scale: 1.05 }, 0.05).clone(), tint: AWNING, base: groundHeight(place, d) }); casters.push({ dir: d, kind: 2, wide: 1, high: 1.4, dark: 0.8, turn: 0 }); glows.push({ dir: moved(d, front, 0.5), toward: front.toArray() as Dir, kind: 0, wide: 3.6, long: 3.6, power: 0.75, seed: 0 }); lit.push(d); return; } };
  const basin = place.lakes[0].dir, port = place.lakes[1]?.dir ?? basin; for (const [lon, lat] of [[-15, -34], [15, -33], [-24, -33], [24, -31]] as const) stall(lon, lat, basin); for (const [lon, lat] of [[142, -4], [120, 18], [116, -6]] as const) stall(lon, lat, port);

  last = { place, land: { pieces, casters, glows, tints: homes.slice(0, place.houses.length).map((h) => linear[h.tint]), steam, lamps, lines } }; return last.land;
}

export type Seat = { aside: number; away: number; high: number };
const seats = new Map<string, Seat>();
/** Where the eye looks at a window from, so that no roof stands between: metres to the right (or left, under 0) of the window, in front of it and over it. `hand`: the better side. */
export function seatBefore(place: PlaceDef, house: number, hand: number): Seat {
  const key = `${place.id} ${house} ${hand < 0}`, old = seats.get(key); if (old) return old;
  const w = windowOf(place, house), p = new Vector3(...w.pos), up = p.clone().normalize(), out = new Vector3(...w.out), right = up.clone().cross(out), eye = new Vector3(), at = new Vector3(), foot = new Vector3(), own = new Vector3(...place.houses[house].dir), to = new Vector3();
  const walls = orangeLand(place).casters.filter((c) => c.kind === 2 && own.dot(to.set(...c.dir)) > 0.55 && own.dot(to) < 0.9999).map((c) => ({ foot: new Vector3(...c.dir).multiplyScalar(GLOBE_R + groundHeight(place, c.dir)), up: new Vector3(...c.dir), wide: c.wide * 1.25 + 0.5, high: c.high + 0.5 }));
  let best: Seat = { aside: 3 * hand, away: 6.2, high: 1.4 }, least = 1e9;
  for (const side of [1, -1]) for (const aside of [3, 2.4, 3.6]) for (const away of [6.2, 5.4, 4.7]) for (const high of [1.4, 0.7, 2.3]) {
    let bad = (side < 0 ? 0.8 : 0) + Math.abs(aside - 3) * 0.5 + (6.2 - away) * 0.5 + Math.abs(high - 1.4) * 0.35; eye.copy(p).addScaledVector(out, away).addScaledVector(right, aside * side * hand).addScaledVector(up, high);
    for (const l of walls) for (let t = 0; t <= 0.85; t += 0.17) { at.copy(eye).lerp(p, t); to.copy(at).sub(l.foot); const h = to.dot(l.up), d = foot.copy(to).addScaledVector(l.up, -h).length(); if (h < l.high && d < l.wide + 0.4 * (1 - t)) bad += 3 + (l.wide - d); }
    if (bad < least) { least = bad; best = { aside: aside * side * hand, away, high }; }
  }
  seats.set(key, best); return best;
}
