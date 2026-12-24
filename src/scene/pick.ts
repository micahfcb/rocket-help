/** What lies under a finger: the way back from the screen into the space of the phase. No drawing here. */
import { Vector3, type PerspectiveCamera } from "three";
import type { LevelState, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { CAVE_FLOOR, caveZ, TUNNEL_R, tunnelCentre } from "../sim/cave.ts";
import { surfaceRadius, windowOf } from "../sim/ground.ts";
import type { SpaceName } from "./camera.ts";

/** Higher than every hill. */
const SKY = GLOBE_R + 8;
export function createPick() {
  const from = new Vector3(), way = new Vector3(), p = new Vector3(), up = new Vector3(), best = new Vector3(), side = new Vector3();
  const dir: V3 = [0, 0, 1], at = (t: number) => p.copy(from).addScaledVector(way, t);
  const over = (place: PlaceDef) => { const l = p.length(); dir[0] = p.x / l; dir[1] = p.y / l; dir[2] = p.z / l; return l - surfaceRadius(place, dir); };
  const ground = (place: PlaceDef, d: Vector3): V3 => { dir[0] = d.x; dir[1] = d.y; dir[2] = d.z; const r = surfaceRadius(place, dir); return [d.x * r, d.y * r, d.z * r]; };

  const onGlobe = (place: PlaceDef): V3 => {
    const near = Math.max(0, -from.dot(way)), low = at(near).length(), half = Math.sqrt(Math.max(0, SKY * SKY - low * low)), start = Math.max(0, near - half), end = near + half * 0.5; let hit = false;
    if (low < SKY && end > start) {
      let old = start, gap = 1e9; best.copy(p);
      for (let i = 0; i <= 56; i++) {
        const t = start + ((end - start) * i) / 56, h = over((at(t), place));
        if (h <= 0) { let a = old, b = t; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (over((at(m), place)) > 0) a = m; else b = m; } best.copy(at(b)); hit = true; break; }
        if (h < gap) { gap = h; best.copy(p); }
        old = t;
      }
    } else best.copy(at(near));
    if (hit) return ground(place, best.normalize());
    // In the sky: the edge of the planet below the finger. A finger that goes higher keeps the same place.
    const cap = Math.acos(Math.min(1, GLOBE_R / from.length())); up.copy(from).normalize(); best.normalize();
    const far = Math.max(cap, best.angleTo(up)); side.copy(best).addScaledVector(up, -best.dot(up)).normalize(); best.copy(up).multiplyScalar(Math.cos(far)).addScaledVector(side, Math.sin(far));
    return ground(place, best);
  };

  const inside = (place: PlaceDef): V3 => {
    const z0 = caveZ(place), R = place.inside.caveR;
    const free = () => (p.z > -place.inside.length + 1 ? Math.hypot(p.x - tunnelCentre(place, p.z)[0], p.y - tunnelCentre(place, p.z)[1]) < TUNNEL_R : p.y > CAVE_FLOOR) && (p.z > -place.inside.length + 1 || Math.hypot(p.x, p.y - CAVE_FLOOR, p.z - z0) < R);
    // From the first free place on the way to the first rock.
    let was = false, last = 0;
    for (let i = 0; i <= 90; i++) { const t = i * 0.5; at(t); const now = free(); if (was && !now) break; if (now) { was = true; last = t; } }
    at(last); return [p.x, p.y, p.z];
  };

  /** The point where the ray meets a plane across one axis, or null when it never does. */
  const plane = (axis: "y" | "z", value: number): V3 | null => { const d = way[axis]; if (Math.abs(d) < 1e-4) return null; const t = (value - from[axis]) / d; return t > 0 ? (at(t), [p.x, p.y, p.z]) : null; };

  return {
    /** `camera` is the calm eye, without shakes and kicks. */
    at(x: number, y: number, camera: PerspectiveCamera, space: SpaceName, state: LevelState | null, place: PlaceDef): V3 | null {
      from.setFromMatrixPosition(camera.matrixWorld); way.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(from).normalize();
      if (space === "globe") return onGlobe(place);
      if (space === "inside") return inside(place);
      return space === "boss" ? plane("z", 0) : plane("y", state?.rocket.pos[1] ?? 0);
    },
    /** The thing drawn nearest to a place on the screen, not farther than `reach` (a part of the height of the screen). A flame stands far in front of the ground that is behind it. */
    thing(x: number, y: number, reach: number, camera: PerspectiveCamera, space: SpaceName, state: LevelState, place: PlaceDef): V3 | null {
      let found: V3 | null = null, least = reach; const eye = from.setFromMatrixPosition(camera.matrixWorld);
      /** `rise`: metres over its foot, where its picture has its middle. `half`: half its height. */
      const look = (pos: V3, rise: number, half: number, n?: V3) => {
        p.set(...pos); if (space === "globe") { up.copy(p).normalize(); if (up.dot(side.copy(eye).sub(p).normalize()) < -0.12 && p.length() < GLOBE_R + 9) return; } else if (n) up.set(...n); else up.set(0, 1, 0);
        const size = half / (Math.max(1, p.distanceTo(eye)) * Math.tan((camera.fov * Math.PI) / 360) * 2);
        p.addScaledVector(up, rise).project(camera); if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) return;
        const d = Math.max(0, Math.hypot(((p.x * 0.5 + 0.5 - x) * camera.aspect), 0.5 - p.y * 0.5 - y) - size); if (d < least) { least = d; found = pos; }
      };
      for (const f of state.fires) if (f.size > 0.05) look(f.pos, f.adrift ? 0 : f.size * 0.45, f.size * 0.5, f.normal);
      if (space === "globe" && state.opening && state.opening.smoke > 0.05) { const face = place.opening.kind === "mouth"; look(state.opening.pos, face ? 1.4 : 0.3, face ? 3.4 : 1.8); } // the whole face of the animal is the door
      if (space === "globe" && state.search && state.phase === "planet" && !state.fires.some((f) => f.size > 0.02)) for (const h of place.opening.houses ?? []) look(windowOf(place, h).pos, 0.2, 1.5); // the search: every house is a door
      for (const t of state.things) if (t.kind !== "sprinkle") look(t.pos, 0, t.r);
      if (state.friends) { place.friends!.slice(0, state.friends.shown).forEach((d) => look(ground(place, up.set(...d)), 2.1, 0.5)); return found; } // the last party: the friend whose middle is nearest
      if (space === "globe") { if (state.phase === "presents") place.kids.forEach((k, i) => { if (!state.kidsGiven?.includes(i)) look(ground(place, up.set(...k.dir)), 0.5, 0.6); }); }
      return found;
    },
  };
}
