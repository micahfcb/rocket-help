/**
 * The one owner of the view. Each phase has a pose. Between two phases of the same space the old offset melts away,
 * between two spaces there is a cut. Kicks and shakes are added last and never enter the smoothing.
 */
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { LevelState, Phase, PlaceDef } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { caveZ, tunnelCentre } from "../sim/cave.ts";

export type SpaceName = "climb" | "globe" | "inside" | "boss";
export const spaceOf = (phase: Phase, before: SpaceName): SpaceName => {
  switch (phase) {
    case "launch": case "climb": return "climb";
    case "arrive": case "planet": case "enter": case "presents": case "gift": case "won": return "globe";
    case "inside": case "exit": return "inside";
    case "bossIntro": case "boss": case "bossOut": return "boss";
    default: return before;
  }
};

type Pose = { eye: Vector3; at: Vector3; up: Vector3; fov: number };
const pose = (): Pose => ({ eye: new Vector3(), at: new Vector3(), up: new Vector3(0, 1, 0), fov: 45 });

/** Metres behind, above, ahead of the rocket that the view looks at, sideways, and the lens. Fitted on the hero picture. */
export const GLOBE_VIEW = { back: 7.4, high: 6.7, ahead: 3.4, drop: 2.5, side: 2.1, fov: 42 };

export type Eye = {
  camera: PerspectiveCamera;
  place(state: LevelState, place: PlaceDef, dt: number, calm: boolean): void;
  /** A short push. `along` metres toward the rocket, `shake` 0 to 1. */
  kick(along: number, shake: number): void;
  cut(): void;
};

export function createEye(): Eye {
  const camera = new PerspectiveCamera(45, 1.6, 0.3, 400);
  const want = pose(), last = pose(), gap = pose();
  const p = new Vector3(), u = new Vector3(), v = new Vector3(), s = new Vector3(), tilt = new Matrix4(), q = new Quaternion();
  const q3 = new Vector3(), lead = new Vector3(), before = new Vector3(), speed = new Vector3();
  let phase: Phase | null = null, space: SpaceName = "climb", blend = 0, push = 0, shake = 0, wide = 0, fresh = true, clock = 0;

  const aim = (st: LevelState, place: PlaceDef) => {
    const r = st.rocket; p.set(...r.pos); want.up.set(0, 1, 0);
    if (space === "climb") {
      // Below and behind, looking up the path. The burning planet is the goal in the upper part.
      want.eye.set(p.x * 0.74, p.y - 7.2, p.z * 0.6 + 5.4); want.at.set(p.x * 0.84, p.y + 5.4, p.z * 0.6 - 0.4);
      want.fov = 56;
      if (st.phase === "launch") { want.eye.set(p.x + 2.9, Math.max(p.y - 1.5, -0.55), p.z + 6.2); want.at.set(p.x - 0.35, p.y + 0.75, p.z); want.fov = 52; }
    } else if (space === "globe") {
      u.copy(p).normalize(); v.set(...(r.view ?? r.nose)); v.addScaledVector(u, -v.dot(u)).normalize(); s.crossVectors(v, u);
      const g = GLOBE_VIEW, more = st.phase === "arrive" ? 1 + 0.5 * Math.max(0, 1 - st.t / 2.2) ** 2 : 1;
      want.eye.copy(p).addScaledVector(v, -g.back * more).addScaledVector(u, g.high * more).addScaledVector(s, g.side * 0.5);
      want.at.copy(p).addScaledVector(v, g.ahead).addScaledVector(u, -g.drop).addScaledVector(s, g.side);
      want.up.copy(u); want.fov = g.fov;
      if (st.phase === "arrive") {
        // Coming in from space: the eye is behind the rocket on the line to the planet, then swings into the flight over the ground.
        const k = MathUtils.smoothstep(p.length(), GLOBE_R + 7, GLOBE_R + 26);
        want.eye.lerp(q3.copy(p).addScaledVector(u, 7.5).addScaledVector(v, -4.2).addScaledVector(s, 1.6), k); want.at.lerp(q3.copy(p).multiplyScalar(0.55).addScaledVector(v, 3), k); want.up.lerp(v, k).normalize(); want.fov += 8 * k;
      } else if (st.phase === "gift" || st.phase === "won") {
        // A slow turn around the hero, with more of the planet in the picture.
        const a = 0.35 + st.t * 0.05, c = Math.cos(a), d = Math.sin(a);
        want.eye.copy(p).addScaledVector(v, -c * 10).addScaledVector(s, d * 10).addScaledVector(u, 7.2); want.at.copy(p).addScaledVector(u, -3.2).addScaledVector(v, 1.5);
      }
    } else if (space === "inside") {
      v.set(...(r.view ?? r.nose)).setY(0).normalize(); s.set(-v.z, 0, v.x);
      const cave = p.z < -place.inside.length + 2;
      want.eye.copy(p).addScaledVector(v, cave ? -8 : -6.6); want.eye.y += cave ? 4.4 : 1.5;
      want.at.copy(p).addScaledVector(v, cave ? 4 : 7); want.at.y -= cave ? 0.8 : 0.3; want.fov = cave ? 50 : 56;
      if (cave) { want.eye.addScaledVector(s, 1.5); want.at.addScaledVector(s, 1.9); } // the jet stays in sight beside the rocket
      if (!cave) {
        // In the tunnel the eye keeps to its middle, so that no wall comes between.
        const [ax, ay] = tunnelCentre(place, p.z), [ex, ey] = tunnelCentre(place, want.eye.z), [tx, ty] = tunnelCentre(place, want.at.z);
        want.eye.x = ex + (p.x - ax) * 0.55; want.eye.y = ey + (p.y - ay) * 0.55 + 1.4; want.at.x = tx * 0.6 + p.x * 0.4; want.at.y = ty * 0.6 + p.y * 0.4;
      }
      // Never outside the rock.
      if (cave) { const z = caveZ(place), far = place.inside.caveR - 1.6; q.identity(); s.set(want.eye.x, 0, want.eye.z - z); if (want.eye.z < -place.inside.length && s.length() > far) { s.setLength(far); want.eye.x = s.x; want.eye.z = z + s.z; } }
    } else {
      want.eye.set(p.x * 0.62, p.y * 0.5 + 2.1, 10.6); want.at.set(p.x * 0.34, p.y * 0.3 + 0.9, -9); want.fov = 47;
    }
  };

  return {
    camera,
    kick(along, k) { push = Math.max(push, along); shake = Math.max(shake, k); },
    cut() { fresh = true; },
    place(st, place, dt, calm) {
      clock += dt;
      if (st.phase !== phase) {
        const next = spaceOf(st.phase, space);
        if (next !== space || !phase) fresh = true; else blend = 1;
        space = next; phase = st.phase;
      }
      aim(st, place);
      if (fresh) { blend = 0; lead.set(0, 0, 0); before.copy(p); last.eye.copy(want.eye); last.at.copy(want.at); last.up.copy(want.up); last.fov = want.fov; fresh = false; }
      if (blend === 1) { gap.eye.copy(last.eye).sub(want.eye); gap.at.copy(last.at).sub(want.at); gap.up.copy(last.up).sub(want.up); gap.fov = last.fov - want.fov; }
      if (blend > 0) {
        blend = Math.max(0, blend - dt / 1.1); const k = blend * blend * (3 - 2 * blend);
        want.eye.addScaledVector(gap.eye, k); want.at.addScaledVector(gap.at, k); want.up.addScaledVector(gap.up, k).normalize(); want.fov += gap.fov * k;
      }
      // Look ahead: a part of the smoothed speed, across the view only.
      if (dt > 0) speed.copy(p).sub(before).divideScalar(dt); before.copy(p);
      if (space === "climb") speed.y = 0;
      speed.clampLength(0, 14); lead.lerp(speed, 1 - Math.exp(-3 * dt));
      if (space !== "globe") { want.at.addScaledVector(lead, 0.12); want.eye.addScaledVector(lead, 0.03); } // on the globe the rules turn the view, and the eye adds no delay
      last.eye.copy(want.eye); last.at.copy(want.at); last.up.copy(want.up); last.fov = want.fov;

      push *= Math.exp(-9 * dt); shake *= Math.exp(-7 * dt);
      const fast = calm ? 0 : MathUtils.clamp((st.rocket.speed - 15) / 10, 0, 1); wide += (fast - wide) * (1 - Math.exp(-2.5 * dt));
      camera.position.copy(want.eye); camera.up.copy(want.up);
      if (!calm && push > 0.001) camera.position.lerp(want.at, Math.min(0.25, push * 0.08));
      camera.lookAt(want.at);
      if (!calm && shake > 0.002) camera.quaternion.multiply(q.setFromRotationMatrix(tilt.makeRotationFromEuler(camera.rotation.clone().set(Math.sin(clock * 71) * 0.012 * shake, Math.sin(clock * 83 + 1) * 0.012 * shake, 0))));
      // A wider lens at speed, and at least 72 degrees across on narrow windows.
      const fov = want.fov + wide * 6, across = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * camera.aspect) * (180 / Math.PI);
      camera.fov = across > 90 ? 2 * Math.atan(Math.tan(Math.PI / 4) / camera.aspect) * (180 / Math.PI) : fov;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
  };
}
