/** What stands on the ice planet besides houses and firs: ridges of broken ice, crystals, drifts behind everything that stops the wind, lamps, sledges, geysers, and lost things in the snow. */
import { Matrix4, Quaternion, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { groundNormal, onIce, overLake } from "../../sim/ground.ts";
import { cross, norm } from "../../sim/math.ts";
import { metres, pathsOf, randomFrom, step, toPath, type Props } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { Piece } from "./scenery.ts";
import { drawnPoint } from "./shape.ts";
import { squareOf } from "./square.ts";

/** The way of the wind, as in `WIND` of ice-paint.ts. */
export const windAt = (u: Dir): Dir => { const k = u[0] / (1.02 + u[1]); return norm([1 - k * u[0], -k * (u[1] + 1), -k * u[2]]); };
const Y = new Vector3(0, 1, 0), up = new Vector3(), q = new Quaternion(), t = new Quaternion(), size = new Vector3(), side = new Vector3(), front = new Vector3(), base = new Matrix4();
const degrees = (lon: number, lat: number): Dir => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };

/** `light`: for slow devices, only half of the plates. */
export function iceLand(place: PlaceDef, props: Props, light = false): { pieces: Piece[]; casters: Caster[]; geysers: Matrix4[]; sledges: Matrix4[] } {
  const pieces: Piece[] = [], casters: Caster[] = [], rnd = randomFrom(207), paths = pathsOf(place); let plates = 0;
  /** `toward` is the front (+z). `lean` tips it to its front, `roll` to its side. */
  const put = (name: string, dir: Dir, toward: Dir, big: number | [number, number, number], sink = 0, lean = 0, roll = 0, shade = 0, high = 1.2) => {
    if (light && name.startsWith("slab") && plates++ % 2) return;
    up.set(...dir); front.set(...toward).projectOnPlane(up).normalize(); side.crossVectors(up, front); q.setFromRotationMatrix(base.makeBasis(side, up, front)).multiply(t.setFromAxisAngle(size.set(1, 0, 0), lean)).multiply(t.setFromAxisAngle(size.set(0, 0, 1), roll));
    const s = typeof big === "number" ? size.setScalar(big) : size.set(...big); pieces.push({ name, at: new Matrix4().compose(drawnPoint(place, dir, -sink), q, s) });
    if (shade) casters.push({ dir, kind: high > 1.5 ? 1 : 3, wide: shade, high, dark: 0.85, turn: 0 });
  };
  const free = (d: Dir, room: number) => !overLake(place, d, 0.05) && toPath(paths, d) > 0.5 + room && place.houses.every((h) => metres(h.dir, d) > 1.7 + room) && place.fires.every((f) => metres(f.dir, d) > 2.2 + room && (!f.way || !("to" in f.way) || metres(f.way.to, d) > 2 + room))
    && place.kids.every((k) => metres(k.dir, d) > 0.5 + room) && (place.geysers ?? []).every((g) => metres(g.dir, d) > 1.6 + room) && props.lamps.every((l) => metres(l.dir, d) > 0.5 + room);
  const any = (d: Dir): Dir => { const a = rnd() * 6.283, s = step(d, 1, a); return [s[0] - d[0], s[1] - d[1], s[2] - d[2]]; };

  // Ridges: plates that the ice pushed up, all of one ridge leaning the same way, the largest along the crest.
  place.bumps.filter((b) => b.height > 2).forEach((b, i) => {
    const R = b.angle * GLOBE_R, way = windAt(b.dir), a0 = i * 1.1 + 0.4;
    // Every plate is turned, tipped and stretched in another way, so that nobody sees the same one twice.
    for (let k = 0; k < 5; k++) {
      const d = step(b.dir, R * 0.17 * Math.abs(k - 2) * (0.8 + rnd() * 0.5), a0 + (k > 2 ? Math.PI : 0) + (rnd() - 0.5) * 0.5), tall = 1.35 + (b.height / 5) * (1.15 - 0.22 * Math.abs(k - 2)) + rnd() * 0.3;
      const a = (k % 2 ? Math.PI : 0) + (rnd() - 0.5) * 1.1, across = new Vector3(...d).cross(size.set(...way)), w = new Vector3(...way).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
      put("slab1", d, [w.x, w.y, w.z], [tall * (0.62 + rnd() * 0.3), tall * (1 + rnd() * 0.22), tall * (1 + rnd() * 0.5)], 0.45, -0.05 - rnd() * 0.16, (rnd() - 0.5) * 0.9, 1.3, 2.6);
      if (k !== 2) put(`crystal${k % 2}`, step(d, 0.7 + rnd() * 0.4, rnd() * 6.283), [w.x, w.y, w.z], tall * (0.62 + rnd() * 0.3), 0.3, 0.1 + rnd() * 0.25, (rnd() - 0.5) * 0.8);
    }
    for (let k = 0; k < 6; k++) { const d = step(b.dir, R * (0.45 + 0.45 * rnd()), rnd() * 6.283); if (!free(d, 0.4)) continue; const n = groundNormal(place, d); put(k % 3 ? "slab0" : "slab1", d, n[0] || n[2] ? [n[0] - d[0], n[1] - d[1], n[2] - d[2]] : way, 0.8 + rnd() * 0.9, 0.2, 0.05 + rnd() * 0.15, (rnd() - 0.5) * 0.25, 0.9, 1.2); }
    for (let k = 0; k < 4; k++) { const d = step(b.dir, R * (0.8 + 0.35 * rnd()), rnd() * 6.283); if (free(d, 0.5) && !onIce(place, d)) put(`crystal${k % 3}`, d, any(d), 0.7 + rnd() * 0.8, 0.05, 0, 0, 0.6, 1.3); }
  });
  for (const l of place.lakes) {
    const R = l.angle * GLOBE_R;
    if (l.frozen) for (let g = 0; g < 7; g++) {
      // Along the shore the sheet broke in some places and pushed plates onto the land.
      const a = g * 0.9 + rnd() * 0.5, n = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) { const d = step(l.dir, R + 0.15 + rnd() * 1.1, a + (k - n / 2) * 0.10); if (free(d, 0.3)) put(k % 2 ? "slab2" : "slab0", d, [l.dir[0] - d[0], l.dir[1] - d[1], l.dir[2] - d[2]], 0.55 + rnd() * 0.7, 0.12, 0.05 + rnd() * 0.12, (rnd() - 0.5) * 0.22, 0.7, 0.9); }
    } else for (let k = 0; k < 5; k++) { const d = step(l.dir, R + 0.45 + rnd() * 0.3, k * 1.27 + 0.5); if (toPath(paths, d) > 0.4) put("slab2", d, [l.dir[0] - d[0], l.dir[1] - d[1], l.dir[2] - d[2]], 0.38 + rnd() * 0.25, 0.05, 0.1, 0, 0.4, 0.5); }
  }
  for (const l of props.lamps) put("icelamp", l.dir, l.toward, 1.05, 0.03);
  // Sledges: at doors, and beside the children at the lake.
  const sledge = (d: Dir, toward: Dir) => { put("sledge", d, [toward[0] - d[0], toward[1] - d[1], toward[2] - d[2]], 0.95, 0.02); casters.push({ dir: d, kind: 3, wide: 0.75, high: 0.5, dark: 0.75, turn: 0 }); };
  // Two loaded sledges stand in the last picture.
  const square = squareOf(place); sledge(square.at(-2.8, 3.5), square.at(-1.6, 4.6)); sledge(square.at(0.8, 4.9), square.at(-0.4, 5.3));
  const nearest = (from: Dir, m: number): Dir | null => { for (let k = 0; k < 24; k++) { const d = step(from, m + (k % 4) * 0.35, 0.7 + k * 2.4); if (free(d, 0.35) && casters.every((c) => metres(c.dir, d) > c.wide * 0.8 + 0.9)) return d; } return null; };
  [[place.houses[0].dir, 2.4], [place.kids[1].dir, 1.3], [place.kids[4].dir, 1.4], [place.kids[6].dir, 1.4], [place.houses[2].dir, 2.4], [place.kids[7].dir, 1.4]].forEach(([d, m], i) => { const s = nearest(d as Dir, m as number); if (s) sledge(s, step(s, 1, i * 1.9 + 0.5)); });
  // Things to remember on the far side: a crown of giant crystals, a wall of ice with a gate, letter blocks lost in the snow.
  const crown = degrees(-172, -16); for (let k = 0; k < 7; k++) put(`crystal${k % 2}`, step(crown, k ? 1.7 : 0, k * 1.047), any(crown), k ? 1.5 + (k % 3) * 0.35 : 3.1, 0.15, k ? 0.1 : 0, 0, k ? 0.8 : 1.4, k ? 2 : 5);
  const gate = degrees(100, -40); for (const [x, big, roll] of [[-1.9, 2.5, -0.42], [1.9, 2.6, 0.42], [-3.1, 1.7, 0.2], [3.2, 1.6, -0.25]] as const) put("slab1", step(gate, Math.abs(x), x < 0 ? Math.PI : 0), windAt(gate), big, 0.4, 0, roll, 1.3, 3);
  const lost = degrees(-40, -50); ["block0", "block1", "block2", "block3"].forEach((b, k) => put(b, step(lost, 1.15 * k, 0.3 + 0.1 * k), degrees(-40, 30), 1.15, -0.28 + 0.1 * (k % 2), 0.25 - 0.2 * k, 0.3 * (k % 2 ? 1 : -1), 0.7, 1));
  const tower = degrees(58, -22); for (let k = 0; k < 5; k++) put(`crystal${(k + 1) % 3}`, step(tower, k ? 0.9 + 0.3 * k : 0, k * 1.9), any(tower), k ? 1.1 : 2.3, 0.1, 0, 0, 0.8, k ? 1.4 : 3.6);
  const geysers = (place.geysers ?? []).map((g) => { put("geyser", g.dir, windAt(g.dir), 1.15, 0.06, 0, 0, 1.2, 0.8); return pieces[pieces.length - 1].at; });
  return { pieces, casters, geysers, sledges: pieces.filter((p) => p.name === "sledge").map((p) => p.at) };
}
