/** The windmill: its round cap turns to the side from which the next wind will come, and four cloth sails turn before it. Also the kite on its string, and the mist between the trunks. */
import { Color, Group, Matrix4, Mesh, Quaternion, Vector3, type Object3D, type ShaderMaterial } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { has, many, thing } from "../kit.ts";
import { seaHero } from "../hero-hole.ts";
import { look } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { createLeaves } from "./autumn-leaves.ts";
import { createPiles } from "./autumn-piles.ts";
import { createShafts } from "./autumn-shafts.ts";
import { AUTUMN_SHAPES, woodPaint } from "./autumn-props.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { followWind, millAt, windAt, windNow, windOf } from "./autumn-wind.ts";
import type { Ferry } from "./sea-ferry.ts";
import { box, sewBits } from "./sea-props.ts";
import { drawnPoint } from "./shape.ts";

const Z = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1);
/** Swings like something heavy: slow to start, and it goes a little too far. */
const heavy = (k: number) => k * k * (3 - 2 * k) - 0.05 * k * Math.sin(Math.min(1, k) * Math.PI * 2);

export function createMill(place: PlaceDef, tier: Tier): Ferry {
  const group = new Group(), arrow = createArrow(), { up, cap: at } = millAt(place), def = windOf(place), glow = at.clone().addScaledVector(up, 1.4), foot = at.clone().addScaledVector(up, 3.4), leaves = createLeaves(place, tier), piles = createPiles(place, tier === "low"), shafts = createShafts(place, tier); group.name = "mill"; group.add(leaves.group, piles.group, shafts);
  const part = (name: string, times: Matrix4[]): { root: Object3D; own: Mesh | null } => {
    if (has(name)) { if (times.length < 2) return { root: thing(name), own: null }; const root = new Group(); for (const m of many(name, times.length)) { times.forEach((t, i) => m.setMatrixAt(i, t)); m.frustumCulled = false; root.add(m); } return { root, own: null }; }
    const own = sewBits(times.map((t) => ({ bits: AUTUMN_SHAPES[name](), at: t }))); return { root: own, own };
  };
  const cap = part("mill-cap", [new Matrix4()]), sails = part("mill-sail", [0, 1, 2, 3].map((i) => new Matrix4().makeRotationZ((i * Math.PI) / 2))); if (sails.own) sails.own.material = woodPaint();
  // The kite: it stands over a child, on the side to which the wind blows.
  const kid = place.kids[7] ?? place.kids[0], kite = new Group(), string = sewBits([{ bits: [...(has("kite") ? [] : AUTUMN_SHAPES.kite()), { shape: box(0.02, 0.02, 1, 0, 0, 0).translate(0, 0, 0.5).scale(1, 1, 5.4).rotateX(0.93), color: "#e8dcc0", glow: 0.2 }], at: new Matrix4() }]); string.material = woodPaint(); kite.add(string); if (has("kite")) kite.add(thing("kite"));
  for (const o of [cap.root, sails.root, kite]) { o.matrixAutoUpdate = false; o.traverse((x) => { x.frustumCulled = false; }); group.add(o); }
  const a = new Vector3(), b = new Vector3(), side = new Vector3(), front = new Vector3(), q = new Quaternion(), m = new Matrix4(), hold = drawnPoint(place, kid.dir, 1.1), over = hold.clone().normalize(); let turn = 0.35, hot = 0;
  const mistWas = [look.uMistColor.value.clone(), look.uMistMoon.value.clone()], cool = new Color(0.120, 0.240, 0.245), warm = new Color(0.62, 0.34, 0.17);
  return {
    group, arrow: arrow.mesh, glow,
    update(o, call, eye, calm, rocket) { hot += ((o ? o.smoke : 0) - hot) * 0.12; arrow.update(foot, up, eye, call, calm, rocket); },
    follow(state: LevelState, dt: number) {
      followWind(place, state, dt); leaves.update(state); piles.update(state); const w = windNow(state), t = look.uTime.value;
      // The sails look into the wind, so the arrow on the cap points the way that it blows.
      windAt(def.axes[w?.to ?? 0], up, a); windAt(def.axes[w?.next ?? 0], up, b); let angle = a.angleTo(b); if (side.crossVectors(a, b).dot(up) < 0) angle = -angle; const k = w?.cap ?? 0;
      front.copy(a).applyAxisAngle(up, angle * heavy(k) + (k > 0 && k < 1 ? Math.sin(t * 31) * 0.012 : Math.sin(t * 0.7) * 0.02)).negate(); side.crossVectors(up, front);
      cap.root.matrix.makeBasis(side, up, front).setPosition(at); cap.root.matrixWorldNeedsUpdate = true;
      turn -= dt * (0.75 + 0.25 * Math.sin(t * 0.6)); sails.root.matrix.copy(cap.root.matrix).multiply(m.makeTranslation(0, LAND_AT.axle, LAND_AT.front + 0.12)).multiply(m.makeRotationAxis(Z, turn)); sails.root.matrixWorldNeedsUpdate = true;
      { windAt(w?.axis ?? def.axes[0], over, front); front.addScaledVector(side.crossVectors(over, front), 0.22 * Math.sin(t * 0.8)).normalize(); a.copy(hold).addScaledVector(front, 3.25 + 0.2 * Math.sin(t * 1.3)).addScaledVector(over, 4.3 + 0.35 * Math.sin(t * 1.1)); front.negate(); side.crossVectors(over, front); kite.matrix.compose(a, q.setFromRotationMatrix(m.makeBasis(side, over, front)), ONE); kite.matrixWorldNeedsUpdate = true; }
      // Thin mist lies between the trunks: cool in the shade, gold toward the sun.
      look.uMistColor.value.copy(cool); look.uMistMoon.value.copy(warm); look.uMist.value.set(0.24, 1.0, GLOBE_R + 0.1, 1 - 0.7 * Math.min(1, state.party * 1.3)); const p = state.rocket.pos; seaHero.value.set(p[0], p[1], p[2], state.phase === "planet" || state.phase === "presents" ? 1 : 0);
    },
    lamps(want) { if (hot > 0.05) want(-70, glow, 3.4 * hot * (0.88 + 0.12 * Math.sin(look.uTime.value * 11)), true); },
    dispose() { seaHero.value.w = 0; look.uMist.value.w = 0; look.uMistColor.value.copy(mistWas[0]); look.uMistMoon.value.copy(mistWas[1]); arrow.dispose(); shafts.geometry.dispose(); (shafts.material as ShaderMaterial).dispose(); leaves.dispose(); piles.dispose(); cap.own?.geometry.dispose(); sails.own?.geometry.dispose(); string.geometry.dispose(); },
  };
}
