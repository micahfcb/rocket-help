/**
 * What moves in the orange city: washing lines that smoke before the fire jumps along them, bay windows with curtains, the people behind them, the burnt curtain of the hidden fire, and the hands of the clock.
 * It has the same face to the rest of the globe as the other ways in (mouth.ts): the way in is a window.
 */
import { AdditiveBlending, Color, Group, InstancedMesh, Matrix4, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier, type V3 } from "../../contract.ts";
import { groundHeight } from "../../sim/ground.ts";
import { has, many, thing } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { randomFrom } from "./layout.ts";
import type { Mouth } from "./mouth.ts";
import { CLOTHS, TOWER, type OrangeLand } from "./orange-land.ts";
import { createChimneySmoke } from "./orange-steam.ts";
import { stand } from "./plants.ts";

/** From the foot of the bay: the rod of the curtains, and where somebody stands. From notes/models.md. */
const ROD: V3 = [0.43, 0.99, 0.375], SEAT: V3 = [0, 0.1, 0.23], WALL = [0.95, 0.95, 1.55, 1.4];
const PEOPLE = ["cat", "bather", "baker"], HOT = new Color("#ff6a40"), WHITE = new Color("#ffffff");
export type Town = Mouth & { /** Light in the open window and behind the burnt curtain. */ lamps(want: (key: number, at: Vector3, power: number, hot: boolean) => void): void; follow(state: LevelState, dt: number): void };

export function createTown(place: PlaceDef, land: OrangeLand, tier: Tier): Town {
  const group = new Group(), n = place.houses.length, gone = new Matrix4().makeScale(0, 0, 0), m = new Matrix4(), k = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(), Z = new Vector3(0, 0, 1), c = new Color(), sets: InstancedMesh[] = []; group.name = "town";
  const copies = (name: string, count: number) => { const list = has(name) ? many(name, count) : []; for (const x of list) { x.frustumCulled = false; group.add(x); sets.push(x); for (let i = 0; i < count; i++) { x.setMatrixAt(i, gone); x.setColorAt(i, WHITE); } } return list; };

  // Bays, one on each house of the rules.
  const foot = place.houses.map((h) => { const b = place.homes!.skins[h.skin].bay; return stand(place, { ...h, scale: 1 }, 0.08).clone().multiply(new Matrix4().makeTranslation(...b)); });
  const bays = copies("bay", n), cloth = [copies("curtainL", n), copies("curtainR", n)], burnt = [copies("burnedL", 1), copies("burnedR", 1)]; for (const b of bays) foot.forEach((f, i) => { b.setMatrixAt(i, f); b.setColorAt(i, land.tints[i]); });
  const people = PEOPLE.map((name) => { const o = has(name) ? thing(name) : new Object3D(); o.matrixAutoUpdate = false; o.visible = false; group.add(o); return o; });
  const open = new Float32Array(n), speed = new Float32Array(n), heart = foot.map((f) => new Vector3(0, 0.55, 0.9).applyMatrix4(f)), rod = foot.map((f) => [new Vector3(-0.4, 1.02, 0.42).applyMatrix4(f), new Vector3(0.4, 1.02, 0.42).applyMatrix4(f)]);

  // Washing lines: the ones of the rules first, then those that never burn.
  const wires = place.fires.flatMap((f, fire) => (f.way?.kind === "roofs" ? f.way.houses.slice(1).map((to, i) => ({ fire, from: (f.way as { houses: number[] }).houses[i], to })) : []));
  const end = (h: number, to: Vector3) => { const d = place.houses[h].dir; return new Vector3(...d).multiplyScalar(GLOBE_R + groundHeight(place, d) + 3.0).addScaledVector(to, WALL[place.houses[h].skin] * 0.92); };
  const held = wires.map((w) => { const way = new Vector3(...place.houses[w.to].dir).sub(new Vector3(...place.houses[w.from].dir)).normalize(); return { from: end(w.from, way), to: end(w.to, way.clone().negate()) }; }), lines = [...held, ...land.lines], rnd = randomFrom(5), wash = copies("washline", lines.length);
  /** `sag` lets it hang from its first house only. */
  const hang = (l: { from: Vector3; to: Vector3 }, drop: number, sway: number) => { const x = p.copy(l.to).sub(l.from), long = x.length(); up.copy(l.from).add(l.to).normalize(); x.normalize(); const z = s.crossVectors(x, up).normalize(), y = new Vector3().crossVectors(z, x); m.makeBasis(x.clone().multiplyScalar(long / 3), y.multiplyScalar(1 + drop * 0.35), z).multiply(k.makeRotationX(sway)); return m.setPosition(new Vector3().copy(l.from).add(l.to).multiplyScalar(0.5)); };
  lines.forEach((l, i) => { for (const w of wash) { w.setMatrixAt(i, hang(l, 0, 0)); w.setColorAt(i, CLOTHS[Math.floor(rnd() * CLOTHS.length)]); } }); const plain = wash[0] ? wires.map((_, i) => { const t = new Color(); wash[0].getColorAt(i, t); return t; }) : [];

  const smoke = createChimneySmoke(land.steam.slice(0, tier === "low" ? 34 : 60), [...wires.map(() => ({ size: 0.62, dark: 1, puffs: tier === "low" ? 18 : 28 })), { size: 0.30, dark: 0.85, puffs: 6 }], tier); group.add(smoke.mesh);

  // The clock tower. Its hands go to midnight while the planet burns, and round and round for joy at the party.
  const tower = has("clocktower") ? thing("clocktower") : null, hour = tower?.getObjectByName("hour"), minute = tower?.getObjectByName("minute");
  if (tower) { const a = (TOWER.lon * Math.PI) / 180, b = (TOWER.lat * Math.PI) / 180; stand(place, { dir: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], turn: TOWER.turn, scale: 1.12 }, 0.15).decompose(tower.position, tower.quaternion, tower.scale); group.add(tower); }

  const HALOS = 9;
  // A hot halo behind each fire on a roof. Windows are calm and pale: what moves and glares is fire.
  const halo = new InstancedMesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: look, transparent: true, depthWrite: false,
    vertexShader: `${SHADE} varying vec2 vQ; varying vec3 vW; varying float vK; void main() { vec4 w = instanceMatrix[3]; vW = w.xyz; vK = instanceMatrix[0].x; vQ = position.xy; vec4 v = viewMatrix * vec4(w.xyz, 1.); v.xy += position.xy * (1.0 + vK * .95); v.z -= .6; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT\n${SHADE} varying vec2 vQ; varying vec3 vW; varying float vK; void main() { float r = length(vQ), ray = texture2D(uNoise, vec2(atan(vQ.y, vQ.x) * .32, uTime * .11)).r, k = (exp(-r * r * 9.) * .62 + exp(-r * r * 3.2) * .30 * (.6 + .8 * ray)) * (1. - smoothstep(.7, 1., r)) * min(1., vK * .6) * (.88 + .12 * sin(uTime * 13. + vW.x)); gl_FragColor = vec4(shadeGrade(mix(vec3(.95, .20, .03), vec3(1.6, .62, .10), exp(-r * r * 10.))), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), HALOS);
  halo.frustumCulled = false; halo.renderOrder = 14; halo.name = "halo"; group.add(halo);

  const glows = wires.map(() => new Vector3()), heat = wires.map(() => 0), arrow = createArrow(); let fireAt = -1, glow = 0;
  const flicker = (t: number) => { const a = t * 9, i = Math.floor(a), f = a - i, r = (x: number) => { const y = Math.sin(x * 127.1) * 43758.5453; return y - Math.floor(y); }; return 0.75 + 0.25 * (r(i) + (r(i + 1) - r(i)) * f * f * (3 - 2 * f)) * 2 - 0.25; };
  return {
    group, arrow: arrow.mesh, glow: heart[place.opening.houses?.[0] ?? 0].clone(),
    update() {},
    follow(state, dt) {
      const t = look.uTime.value, search = state.search, shown = [-1, -1, -1], inside = state.phase === "won" || state.phase === "gift" || state.party > 0; fireAt = search && !inside ? search.house : -1; glow = fireAt >= 0 ? flicker(t) : 0;
      const pull = (side: number, i: number, wide: number, swing: number) => m.copy(foot[i]).multiply(k.compose(p.set((side ? 1 : -1) * ROD[0], ROD[1], ROD[2]), q.setFromAxisAngle(Z, swing), s.set(wide, 1, 1)));
      for (let i = 0; i < n; i++) {
        const w = search?.windows[i], want = Math.min(1, w?.open ?? 0); // a small bounce when they fly open
        speed[i] += ((want - open[i]) * 190 - speed[i] * 15) * Math.min(dt, 0.04); open[i] = Math.max(-0.05, open[i] + speed[i] * Math.min(dt, 0.04)); if (want > 0.5 && w && i !== fireAt) shown[w.who] = i; // nobody looks out of the room that burns
        const still = 1 - 0.76 * open[i], hot = i === fireAt; for (const side of [0, 1]) for (const x of cloth[side]) x.setMatrixAt(i, hot ? gone : pull(side, i, still, 0.008 * Math.sin(t * 0.7 + i * 2)));
      }
      for (const side of [0, 1]) for (const x of burnt[side]) {
        x.visible = fireAt >= 0; if (fireAt < 0) continue; const wide = (side ? 0.9 : 0.74) + 0.05 * Math.sin((side ? 1.7 : 2.3) * t), away = 1 - 0.7 * Math.min(1, state.phase === "enter" ? state.t * 1.6 : 0);
        x.setMatrixAt(0, pull(side, fireAt, wide * away, (side ? 1 : -1) * 0.05 * Math.sin(3.1 * t))); x.setColorAt(0, c.copy(HOT).multiplyScalar(glow * 1.25)); x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true;
      }
      for (const side of cloth) for (const x of side) x.instanceMatrix.needsUpdate = true;
      people.forEach((o, who) => { const i = shown[who]; o.visible = i >= 0; if (i < 0) return; const rise = open[i], wag = Math.sin(t * 7) * 0.09 * rise; o.matrix.copy(foot[i]).multiply(k.compose(p.set(SEAT[0] + Math.sin(t * 2.1) * 0.03, SEAT[1] - 0.6 * (1 - rise), SEAT[2] + 0.05 * rise), q.setFromAxisAngle(Z, wag), s.set(1, 1 + 0.06 * Math.sin(t * 7 + 1) * rise, 1))); o.matrixWorldNeedsUpdate = true; });
      // The line smokes and gets brown from the first house on. A wet one hangs down, a burnt one is gone.
      halo.count = 0; wires.forEach((w, i) => {
        const l = state.lines?.find((x) => x.from === w.from && x.to === w.to), hot = l && !l.wet && !l.burnt ? l.smoke : 0, a = held[i].from, b = held[i].to;
        smoke.vents[i].set(a, up.copy(a).lerp(b, 0.25 + 0.75 * hot), hot > 0.02 ? 0.55 + 0.45 * hot : 0, 0.70 + 0.95 * hot);
        if (hot > 0.02 && halo.count < HALOS) { const beat = (0.55 + 0.75 * hot) * (0.85 + 0.15 * Math.sin(t * 11 + i)); up.copy(a).lerp(b, 0.12 + 0.5 * hot); glows[i].copy(up); halo.setMatrixAt(halo.count++, m.makeScale(beat, beat, beat).setPosition(up)); } heat[i] = hot;
        for (const x of wash) { x.setMatrixAt(i, l?.burnt ? gone : hang(held[i], l?.wet ? 1 : 0, 0.10 * Math.sin(t * 1.3 + i * 2) + hot * 0.22 * Math.sin(t * 9 + i))); x.setColorAt(i, c.copy(plain[i]).lerp(HOT, hot * 0.5).multiplyScalar(1 - 0.72 * hot)); }
      });
      for (const x of wash) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; }
      for (const f of state.fires) if (f.size > 0.05 && halo.count < HALOS) halo.setMatrixAt(halo.count++, m.makeScale(f.size, f.size, f.size).setPosition(f.pos[0] + f.normal[0] * f.size * 0.42, f.pos[1] + f.normal[1] * f.size * 0.42, f.pos[2] + f.normal[2] * f.size * 0.42)); halo.instanceMatrix.needsUpdate = true;
      const v = smoke.vents[wires.length]; if (fireAt >= 0) { const wide = Math.max(0, open[fireAt]); v.set(rod[fireAt][0], rod[fireAt][1], 0.8 + 0.2 * wide, 0.30 + 0.45 * wide); } else v.set(up, up, 0); smoke.flush();
      if (hour && minute) { const run = state.party > 0 ? t * 1.6 : 0.9 + state.time * 0.02; minute.rotation.z = -run * 2; hour.rotation.z = -run / 6 - 5.7; }
    },
    lamps(want) { if (fireAt >= 0) want(-70, heart[fireAt], 1.9 * glow * (1 + 1.4 * Math.max(0, open[fireAt])), true); for (let i = 0; i < wires.length; i++) if (heat[i] > 0.02) want(-60 - i, glows[i], 1.8 * heat[i], true); for (let i = 0; i < n; i++) if (open[i] > 0.05 && i !== fireAt) want(-80 - i, heart[i], 1.5 * open[i], false); },
    dispose() { arrow.dispose(); smoke.dispose(); halo.geometry.dispose(); (halo.material as ShaderMaterial).dispose(); halo.dispose(); for (const x of sets) x.dispose(); },
  };
}
