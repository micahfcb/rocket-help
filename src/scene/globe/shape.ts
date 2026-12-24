/** The ground mesh of a planet: a cube blown up to a ball, so that all its triangles have about one size. */
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { backHeight, groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { driftHeight } from "./drifts.ts";
import { offRoad } from "./race-dunes.ts";
import { add, clamp01, cross, norm, scale } from "../../sim/math.ts";

/** Toward the sun at a place on a globe. The same formula as `sunAt` in shade.ts. */
export const sunOver = (axis: Dir, rise: number, d: Dir): Dir => norm(add(cross(axis, d), d, rise));

const FACES: [Dir, Dir, Dir][] = [ // middle, right, up
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const mixed = (kk: number) => (hash(i, j, kk) * (1 - u) + hash(i + 1, j, kk) * u) * (1 - v) + (hash(i, j + 1, kk) * (1 - u) + hash(i + 1, j + 1, kk) * u) * v;
  return mixed(k) * (1 - w) + mixed(k + 1) * w;
}

/** Fine relief that only the picture has. Small enough that nothing seems to float. */
const relief = (d: Dir) => (noise3(d[0] * 9 + 20, d[1] * 9 + 20, d[2] * 9 + 20) - 0.5) * 0.2 + (noise3(d[0] * 22 + 50, d[1] * 22 + 50, d[2] * 22 + 50) - 0.5) * 0.09;
/** Ice is flat, and so is the ground along a road. */
const rough = (place: PlaceDef, d: Dir) => { let k = offRoad(place, d); for (const l of place.lakes) if (l.frozen) k = Math.min(k, clamp01((Math.acos(Math.min(1, d[0] * l.dir[0] + d[1] * l.dir[1] + d[2] * l.dir[2])) / l.angle - 0.98) / 0.12)); return k; };
const landRadius = (place: PlaceDef, d: Dir) => GLOBE_R + groundHeight(place, d) + (relief(d) + driftHeight(place, d)) * rough(place, d);
/** On the sea planet everything stands on the water where there is no land. */
export const drawnRadius = (place: PlaceDef, d: Dir) => (place.sea ? Math.max(landRadius(place, d), GLOBE_R + LAKE_LEVEL) : landRadius(place, d));
export const drawnPoint = (place: PlaceDef, d: Dir, lift = 0) => new Vector3(...scale(d, drawnRadius(place, d) + lift));

/**
 * One geometry per cube face, so that hidden sides can be skipped.
 * aInfo: x sunlight that hills let through, y sky light in hollows, z metres over the water, w height.
 */
export function globeFaces(place: PlaceDef, cuts: number, axis: Dir, rise: number): BufferGeometry[] {
  return FACES.map(([mid, right, up]) => {
    const n = cuts + 1, position = new Float32Array(n * n * 3), normal = new Float32Array(n * n * 3), info = new Float32Array(n * n * 4), uv = new Float32Array(n * n * 2);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, a = Math.tan(((x / cuts) * 2 - 1) * Math.PI / 4), b = Math.tan(((y / cuts) * 2 - 1) * Math.PI / 4);
      const d = norm(add(add(mid, right, a), up, b)), r = drawnRadius(place, d), p = scale(d, r);
      p.forEach((v, k) => { position[i * 3 + k] = v; });
      const e = 0.012, t = norm(cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), s = cross(d, t);
      const dt = norm(add(d, t, e)), ds = norm(add(d, s, e)), rt = drawnRadius(place, dt), rs = drawnRadius(place, ds);
      const N = norm(cross(add(scale(dt, rt), p, -1), add(scale(ds, rs), p, -1)));
      N.forEach((v, k) => { normal[i * 3 + k] = v; });
      // Walk toward the sun and look for a hill in the way.
      const sun = sunOver(axis, rise, d); let light = 1;
      for (let m = 0.6; m < 9; m *= 1.45) {
        const q = add(p, sun, m), l = Math.hypot(...q), under = scale(q, 1 / l), over = l - GLOBE_R - (backHeight(place, under) || groundHeight(place, under) + driftHeight(place, under)); // the animal of the red planet, or the land
        light = Math.min(light, clamp01(0.5 + (over / m) * 6));
      }
      // Compare with the ground around: hollows get less sky.
      let around = 0;
      for (let k = 0; k < 6; k++) { const by = norm(add(add(d, t, 0.12 * Math.cos(k * 1.047)), s, 0.12 * Math.sin(k * 1.047))); around += (groundHeight(place, by) + 0.35 * backHeight(place, by)) / 6; }
      info[i * 4] = light; info[i * 4 + 1] = clamp01(1 - (around - groundHeight(place, d)) * 0.7);
      const land = place.sea ? landRadius(place, d) : r; info[i * 4 + 2] = land - GLOBE_R - LAKE_LEVEL; info[i * 4 + 3] = r - GLOBE_R;
      uv[i * 2] = x / cuts; uv[i * 2 + 1] = y / cuts;
    }
    const index = new Uint16Array(cuts * cuts * 6);
    for (let y = 0, k = 0; y < cuts; y++) for (let x = 0; x < cuts; x++) {
      const a = y * n + x, b = a + 1, c = a + n, d = c + 1;
      index.set((x + y) % 2 ? [a, b, c, b, d, c] : [a, b, d, a, d, c], k); k += 6;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3));
    g.setAttribute("aInfo", new BufferAttribute(info, 4)); g.setAttribute("uv", new BufferAttribute(uv, 2));
    g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere();
    return g;
  });
}
