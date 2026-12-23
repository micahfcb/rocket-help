/** What stands on the red planet besides houses and cactus trees: table mountains, arches, terraces of the hot springs, jars, and stones at the flanks of the animal. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { backHeight, overLake } from "../../sim/ground.ts";
import { norm } from "../../sim/math.ts";
import { frontOf } from "./drifts.ts";
import { metres, pathsOf, randomFrom, step, toPath } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { Piece } from "./scenery.ts";
import { drawnPoint } from "./shape.ts";

const up = new Vector3(), q = new Quaternion(), t = new Quaternion(), size = new Vector3(), side = new Vector3(), front = new Vector3(), base = new Matrix4(), Y = new Vector3(0, 1, 0);
const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
/** True where the animal lies. `room` in metres around it. */
export const underBack = (place: PlaceDef, d: Dir, room = 0) => backHeight(place, d) > 0 || (room > 0 && [0, 1, 2, 3, 4, 5].some((k) => backHeight(place, step(d, room, k * 1.047)) > 0));

export function redLand(place: PlaceDef): { pieces: Piece[]; casters: Caster[] } {
  const pieces: Piece[] = [], casters: Caster[] = [], rnd = randomFrom(311), paths = pathsOf(place);
  /** `toward` is the front (+z). `shade` is the half width of the shadow. */
  const put = (name: string, dir: Dir, toward: Dir, big: number | [number, number, number], sink = 0, lean = 0, shade = 0, high = 1) => {
    up.set(...dir); front.set(...toward).projectOnPlane(up).normalize(); side.crossVectors(up, front); q.setFromRotationMatrix(base.makeBasis(side, up, front)).multiply(t.setFromAxisAngle(size.set(1, 0, 0), lean));
    pieces.push({ name, at: new Matrix4().compose(drawnPoint(place, dir, -sink), q, typeof big === "number" ? size.setScalar(big) : size.set(...big)) });
    if (shade) casters.push({ dir, kind: high > 1.6 ? 2 : 3, wide: shade, high, dark: 0.9, turn: 0 });
  };
  const any = (d: Dir): Dir => { const s = step(d, 1, rnd() * 6.283); return [s[0] - d[0], s[1] - d[1], s[2] - d[2]]; };
  const free = (d: Dir, room: number) => !overLake(place, d, 0.04) && !underBack(place, d, room) && toPath(paths, d) > 0.6 + room && place.houses.every((h) => metres(h.dir, d) > 1.8 + room) && place.kids.every((k) => metres(k.dir, d) > 0.6 + room)
    && place.fires.every((f) => metres(f.dir, d) > 2.2 + room && (!f.way || !("to" in f.way) || metres(f.way.to, d) > 2 + room)) && place.trees.every((x) => metres(x.dir, d) > 0.6 + room) && metres(place.opening.dir, d) > 3 + room && (!place.opening.gate || metres(place.opening.gate, d) > 2.5 + room);
  // Table mountains stand on the high steps of the far side, tall ones in the middle.
  place.bumps.filter((b) => b.height > 2).forEach((b, i) => {
    const R = b.angle * GLOBE_R;
    if (free(b.dir, 0.4)) put(`mesa${i % 2}`, b.dir, any(b.dir), 1 + b.height * 0.1, 0.25, 0, 1.7, 3.4);
    for (let k = 0; k < 4; k++) { const d = step(b.dir, R * (0.5 + 0.35 * rnd()), k * 1.57 + rnd()); if (free(d, 1)) put(`mesa${(k + i) % 3}`, d, any(d), 0.5 + rnd() * 0.5, 0.65, 0, 1, 1.7); }
  });
  // An arch in the south, seen on arrival, and one on the far side.
  for (const [lon, lat, big] of [[-62, -22, 1.25], [150, 16, 1.2], [30, -66, 1]] as const) { let d = degrees(lon, lat); for (let k = 0; k < 40 && !free(d, 1.8); k++) d = step(degrees(lon, lat), Math.sqrt(k) * 0.9, k * 2.4); if (free(d, 1.8)) put("arch0", d, any(d), big, 0.35, 0, 1.6, 2.6); }
  // Terraces of the springs: basins one over the other, at the shore away from the paths.
  for (const l of place.lakes) for (const a of [2.6, 4.6]) { const d = step(l.dir, l.angle * GLOBE_R + 1.1, a); if (!underBack(place, d, 1) && toPath(paths, d) > 1.4) put("spring", d, [l.dir[0] - d[0], l.dir[1] - d[1], l.dir[2] - d[2]], 0.85, 0.1, 0, 1.2, 0.8); }
  // Jars beside the doors.
  for (const h of place.houses) { const f = frontOf(h.dir, h.turn), o = norm([h.dir[0] + (f[0] * 1.75) / GLOBE_R, h.dir[1] + (f[1] * 1.75) / GLOBE_R, h.dir[2] + (f[2] * 1.75) / GLOBE_R]); for (const [m, a, big] of [[0.95, 0.4, 0.9], [1.2, 0.8, 0.65]] as const) { const d = step(o, m, a + h.turn * 2); if (place.kids.every((k) => metres(k.dir, d) > 0.8) && metres(h.dir, d) > 1.55) put("jar", d, any(d), big, 0.02, 0, 0.3, 0.6); } }
  // Small round cactus at the walls and in the open.
  for (const h of place.houses) for (let k = 0; k < 2; k++) { const d = step(h.dir, 2 + rnd() * 0.5, h.turn * 2 + 2 + k * 2.6 + rnd()); if (!underBack(place, d, 0.6) && toPath(paths, d) > 0.8 && place.kids.every((x) => metres(x.dir, d) > 0.8) && place.trees.every((x) => metres(x.dir, d) > 1)) put("cactus1", d, any(d), 0.45 + rnd() * 0.3, 0.05, 0, 0.35, 0.8); }
  for (let i = 0, n = 0; i < 90 && n < 12; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (!free(d, 0.4)) continue; n++; for (let k = 0; k < 3; k++) put("cactus1", step(d, k * 0.45, k * 2.2 + a), any(d), 0.3 + rnd() * 0.45, 0.05, 0, 0.3, 0.7); }
  // Broken stone in the open desert.
  for (let i = 0, n = 0; i < 160 && n < 26; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), d: Dir = [Math.cos(a) * r, y, Math.sin(a) * r]; if (!free(d, 0.7)) continue; n++; put(rnd() < 0.6 ? "mesa2" : "mesa0", d, any(d), [0.2 + rnd() * 0.2, 0.16 + rnd() * 0.22, 0.2 + rnd() * 0.2], 0.05, (rnd() - 0.5) * 0.4, 0.55, 0.6); }
  up.copy(Y); return { pieces, casters };
}
