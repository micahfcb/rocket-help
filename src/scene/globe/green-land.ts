/** What stands in the garden besides houses and the wood of clover and fern: lanterns, tall ferns, clover at the walls, toadstools, stones, and where the puddles lie. */
import { Matrix4, Quaternion, Vector3, Vector4 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { overLake } from "../../sim/ground.ts";
import { POOLS } from "./green-paint.ts";
import { metres, pathsOf, randomFrom, step, toPath, type Props } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { Piece } from "./scenery.ts";
import { drawnPoint } from "./shape.ts";

/** Copies that sway, one draw call for each name. */
export type Swaying = { name: string; dirs: Dir[]; at: Matrix4[]; tall: number };
export type GreenLand = { pieces: Piece[]; casters: Caster[]; swaying: Swaying[] };
const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
/** Half of the present with its moss, and the room under the bow, in metres. */
export const GIFT_ROOM = 7.2;

/** Places along the ribbons that burn like fuses. Nothing may hide them. */
const fusesOf = (place: PlaceDef): Dir[] => place.fires.flatMap((f) => { if (f.way?.kind !== "fuse") return []; const { path } = f.way; return path.slice(1).flatMap((b, i) => { const a = path[i], n = Math.max(1, Math.round(metres(a, b) / 0.6)); return Array.from({ length: n + 1 }, (_, k): Dir => { const d = a.map((x, j) => x + ((b[j] - x) * k) / n), l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; }); }); });
const clear = (line: Dir[], d: Dir, room: number) => line.every((p) => metres(p, d) > room);

/** Longitude, latitude, radius in metres. The first ones lie in the first view, the rest is found on the far side. */
const WET: [number, number, number][] = [[1, -17, 1.2], [-14, -27, 0.75], [27, -28, 1.0], [2, -29, 0.8], [9, -13, 0.6], [32, -20, 0.75], [-26, -17, 0.6], [44, -8, 0.8]];
export function poolsOf(place: PlaceDef): Vector4[] {
  const out: Vector4[] = [], rnd = randomFrom(97), line = fusesOf(place), add = (d: Dir, r: number) => { if (!overLake(place, d, 0.03) && clear(line, d, r + 0.9) && place.houses.every((h) => metres(h.dir, d) > 1.5 + r)) out.push(new Vector4(d[0], d[1], d[2], r)); };
  for (const [lon, lat, r] of WET) add(degrees(lon, lat), r);
  for (let i = 0; i < 80 && out.length < POOLS; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * q, y, Math.sin(a) * q]; if (metres(d, place.opening.dir) > 13 && out.every((p) => metres([p.x, p.y, p.z], d) > 6)) add(d, 0.6 + rnd() * 0.6); }
  while (out.length < POOLS) out.push(new Vector4(0, 0, 0, 0)); return out;
}

export function greenLand(place: PlaceDef, props: Props): GreenLand {
  const pieces: Piece[] = [], casters: Caster[] = [], sets = new Map<string, Swaying>(), rnd = randomFrom(733), line = fusesOf(place), paths = pathsOf(place), gift = place.opening.dir, pools = poolsOf(place);
  const up = new Vector3(), front = new Vector3(), side = new Vector3(), q = new Quaternion(), base = new Matrix4(), size = new Vector3();
  const at = (dir: Dir, toward: Dir, big: number, sink: number) => { up.set(...dir); front.set(...toward).projectOnPlane(up).normalize(); side.crossVectors(up, front); q.setFromRotationMatrix(base.makeBasis(side, up, front)); return new Matrix4().compose(drawnPoint(place, dir, -sink), q, size.setScalar(big)); };
  const any = (d: Dir): Dir => { const s = step(d, 1, rnd() * 6.283); return [s[0] - d[0], s[1] - d[1], s[2] - d[2]]; };
  const shade = (dir: Dir, wide: number, high: number, kind = 3) => casters.push({ dir, kind, wide, high, dark: 0.85, turn: 0 });
  const put = (name: string, dir: Dir, toward: Dir, big: number, sink: number, wide = 0, high = 1) => { pieces.push({ name, at: at(dir, toward, big, sink) }); if (wide) shade(dir, wide, high); };
  const grow = (name: string, dir: Dir, big: number, tall: number, wide = 0) => { let s = sets.get(name); if (!s) sets.set(name, s = { name, dirs: [], at: [], tall: 0 }); s.dirs.push(dir); s.at.push(at(dir, any(dir), big, 0.06)); s.tall = Math.max(s.tall, tall * big); if (wide) shade(dir, wide * big, tall * big, 0); };
  const free = (d: Dir, room: number, path = 0.7) => clear(line, d, 1.25 + room) && !overLake(place, d, 0.04) && toPath(paths, d) > path + room * 0.5 && place.houses.every((h) => metres(h.dir, d) > 1.8 + room) && place.kids.every((k) => metres(k.dir, d) > 0.8 + room) && place.trees.every((t) => metres(t.dir, d) > 0.7 + room)
    && place.fires.every((f) => metres(f.dir, d) > 2.2 + room && (!f.way || !("to" in f.way) || metres(f.way.to, d) > 1.8 + room)) && metres(gift, d) > GIFT_ROOM + room && pools.every((p) => p.w <= 0 || metres([p.x, p.y, p.z], d) > p.w + room * 0.6);
  /** The nearest free ground to a wish. */
  const near = (lon: number, lat: number, room: number): Dir | null => { const w = degrees(lon, lat); for (let k = 0; k < 40; k++) { const d = step(w, Math.sqrt(k) * 0.45, k * 2.4); if (free(d, room)) return d; } return null; };

  // The present itself: a wide soft shadow.
  casters.push({ dir: gift, kind: 2, wide: 4.6, high: 7, dark: 0.85, turn: 0 });
  // Lanterns: at the foot of the present, in the village, and along the paths. The light hangs over the path.
  const lit: Dir[] = [], lantern = (d: Dir, toward: Dir, big: number) => { if (lit.every((l) => metres(l, d) > 2.6)) { lit.push(d); up.set(...d); const f = front.set(...toward).cross(up); /* its arm reaches to +x */ put("lantern0", d, [f.x, f.y, f.z], big, 0.05, 0.4, 0.8); } };
  for (const [lon, lat, big] of [[6, -17, 1.15], [-12, -11, 1.15], [25, -4, 1.2], [-27, -3, 1.1], [42, -12, 1.1], [-43, -20, 1.05]] as const) { const d = near(lon, lat, 0.1); if (d) { const e = step(d, 1, lon < 0 ? 0 : Math.PI); lantern(d, [e[0] - d[0], e[1] - d[1], e[2] - d[2]], big); } }
  for (const l of props.lamps) if (clear(line, l.dir, 1.2) && metres(l.dir, gift) > GIFT_ROOM && place.kids.every((k) => metres(k.dir, l.dir) > 1.9) && metres(l.dir, place.arrive.dir) > 4) lantern(l.dir, l.toward, 1);
  // Tall ferns stand around the present like a wood, outside of the bow.
  for (let k = 0; k < 13; k++) { const a = (k / 13) * 6.283 + rnd() * 0.3, d = step(gift, 13.6 + rnd() * 2.4, a); if (d[1] < 0.12 && Math.abs(d[0]) < 0.5) continue; if (free(d, 0.2)) grow("fern0", d, 1.5 + rnd() * 0.55, 1.7, 0.8); }
  for (const [lon, lat, big] of [[-46, 12, 1.7], [47, 10, 1.7], [-52, -2, 1.4], [55, -6, 1.45], [27, -26, 0.95], [-41, -17, 1.1], [-20, -29, 0.7]] as const) { const d = near(lon, lat, 0.2); if (d) grow("fern0", d, big, 1.7, 0.8); }
  // Ferns that still unroll, and clover at the walls and beside the paths.
  for (const [lon, lat, big] of [[-8, -26, 0.85], [15, -31, 0.8], [38, -22, 1], [-23, 3, 1.1], [27, 6, 1.1], [-34, -12, 0.9], [44, 2, 1.15]] as const) { const d = near(lon, lat, 0.1); if (d) grow("fernroll0", d, big, 1.8, 0.5); }
  for (const h of place.houses) for (let k = 0; k < 2; k++) { const d = step(h.dir, 2.3 + rnd() * 0.4, h.turn * 2 + 1.4 + k * 2.7 + rnd()); if (toPath(paths, d) > 0.9 && clear(line, d, 1.3) && place.kids.every((x) => metres(x.dir, d) > 1) && metres(d, gift) > GIFT_ROOM) grow("clover0", d, 0.42 + rnd() * 0.22, 2.6, 0.7); }
  for (let i = 0, n = 0; i < 160 && n < 34; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (!free(d, 0.5)) continue; const k = n++ % 4; if (k === 0) grow("fernroll0", d, 0.7 + rnd() * 0.5, 1.8, 0.5); else if (k === 1) grow("clover0", d, 0.35 + rnd() * 0.3, 2.6, 0.7); else if (k === 2) grow("fern0", d, 0.6 + rnd() * 0.6, 1.7, 0.8); else { put("toadstool0", d, any(d), 0.6 + rnd() * 0.6, 0.04, 0.5, 0.9); put("toadstool0", step(d, 0.75, a), any(d), 0.35 + rnd() * 0.2, 0.03); } }
  // Toadstools and mossy stones wait for their models: `createScenery` leaves out what is not loaded.
  for (const [lon, lat, big] of [[-37, -25, 1], [-24, -27, 0.55], [30, -35, 0.7], [51, -15, 1.2], [-40, 8, 1.3], [12, -10, 0.6]] as const) { const d = near(lon, lat, 0.1); if (d) put("toadstool0", d, any(d), big, 0.04, 0.5 * big, big); }
  for (const [name, lon, lat, big] of [["mossrock0", 13, -34, 0.65], ["mossrock1", -17, -35, 0.8], ["mossrock2", -2, -30, 0.7], ["mossrock1", 36, -28, 1.1], ["mossrock0", -46, -28, 1.2]] as const) { const d = near(lon, lat, 0.3); if (d) put(name, d, any(d), big, 0.1, 0.7 * big, 0.7 * big); }
  for (const l of place.lakes) for (let k = 0; k < 6; k++) { const a = 1 + k * 1.05 + rnd() * 0.5, d = step(l.dir, l.angle * GLOBE_R * (1.02 + rnd() * 0.1), a); if (toPath(paths, d) > 1.1) put(`mossrock${k % 3}`, d, any(d), 0.45 + rnd() * 0.5, 0.12, 0.6, 0.5); }
  return { pieces, casters, swaying: [...sets.values()] };
}
