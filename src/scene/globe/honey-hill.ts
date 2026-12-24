/**
 * What moves at the hill of cells: eight lids, one of them hot, honey that drips, threads that hang longer and longer and break, and bees.
 * How the hot lid differs, all at once and each without words: it swells, it is darker and its cracks glow, honey drips from it four times as fast, and the bees keep away from it in a circle.
 * It has the same face to the rest of the globe as the other ways in (mouth.ts).
 */
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3, Vector4, type Material } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { changed, has, many } from "../kit.ts";
import { lidPlace, LIDS } from "../honey.ts";
import { look } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { hillAt } from "./stand.ts";
import { randomFrom } from "./layout.ts";
import type { Mouth } from "./mouth.ts";

/** Metres around the hot lid without a bee. */
const FEAR = 3.6;
/** So many bees stand around it. */
const RING = 5;
/** Around the hot lid the wax of the hill is scorched, with a little glow in the cracks. `at`: the place, and how strong. */
const scorched = (at: { value: Vector4 }): NonNullable<Parameters<typeof changed>[1]> => ({
  name: "scorched hill",
  change(s) {
    s.uniforms.uHotLid = at; s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform vec4 uHotLid;\nvoid main() {").replace("float straw = ", `vec4 burn = texture2D(uNoise, vW.xy * .17 + vW.z * .11); float char1 = uHotLid.w * smoothstep(2.9, 1.35, distance(vW, uHotLid.xyz) + (burn.r - .5) * 1.5); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .20, .16), char1);
      totalEmissiveRadiance += vec3(1.5, .34, .04) * char1 * char1 * smoothstep(.88, .98, 1. - abs(burn.g - .5) * 2.) * (.7 + .3 * sin(uTime * 3.)); float straw = `);
  },
});
const WAX = new Color("#ffffff"), SCORCHED = new Color("#8a4a30");

export type Hill = Mouth & { lamps(want: (key: number, at: Vector3, power: number, hot: boolean) => void): void; follow(state: LevelState, dt: number): void };

export function createHill(place: PlaceDef, tier: Tier): Hill {
  const group = new Group(), n = LIDS.length, hill = hillAt(place), rnd = randomFrom(77), gone = new Matrix4().makeScale(0, 0, 0), m = new Matrix4(), k = new Matrix4(), c = new Color(), sets: InstancedMesh[] = []; group.name = "hill";
  const p = new Vector3(), q = new Quaternion(), s = new Vector3(), q2 = new Quaternion(), up = new Vector3(), v = new Vector3(), side = new Vector3();
  const copies = (name: string, count: number, tinted = false) => { const list = has(name) ? many(name, count) : []; for (const x of list) { x.frustumCulled = false; group.add(x); sets.push(x); for (let i = 0; i < count; i++) { x.setMatrixAt(i, gone); if (tinted) x.setColorAt(i, WAX); } } return list; };
  const at = LIDS.map((_, i) => hill.clone().multiply(lidPlace(i))), out = at.map((a) => new Vector3().setFromMatrixColumn(a, 2)), heart = at.map((a, i) => new Vector3().setFromMatrixPosition(a).addScaledVector(out[i], 0.7)), hillUp = new Vector3().setFromMatrixColumn(hill, 1), hillTurn = new Quaternion().setFromRotationMatrix(hill), middle = new Vector3(0, -0.6, 0).applyMatrix4(hill);

  const heat = { value: new Vector4(0, 0, 0, 0) }, ball = copies("combhill", 1), char1: Material | null = ball.length ? changed("combhill", scorched(heat)) : null; for (const x of ball) { x.setMatrixAt(0, hill); if (char1) x.material = char1; }
  const shut = copies("lid", n, true), hot = copies("lidhot", 1, true), torn = copies("lidopen", n), yawns = copies("beeyawn", n);
  // Honey under the lower edge of a lid: two slow strings under a calm one, four fast ones under the hot one.
  const strings = at.flatMap((a, i) => [-0.42, 0.34].map((x, j) => ({ lid: i, foot: new Vector3(x, -0.86, 0.12).applyMatrix4(a), long: 0.42 + 0.34 * rnd() + 0.1 * j, wide: 0.72 + 0.3 * rnd(), beat: rnd() * 6 })));
  const slow = copies("drip", strings.length + 8), fast = copies("driphot", 6, true);
  // Threads between a comb and the ball: they get longer and thinner, and break.
  const threads = Array.from({ length: 4 }, (_, i) => ({ foot: new Vector3([-3.2, -1.1, 1.7, 3.4][i], [4.6, 5.3, 5.15, 4.4][i], [1.4, 2.2, 2.0, 1.2][i]).applyMatrix4(hill), long: 1.5 + rnd() * 0.8, cycle: 11 + rnd() * 6, from: rnd() * 12 }));

  const count = tier === "low" ? 9 : 14, bees = copies("beefly", count), flight = Array.from({ length: count }, (_, i) => ({ turn: (i / count) * 6.283, high: 0.25 + 0.75 * ((i * 0.618) % 1), far: 7.6 + 1.9 * rnd(), pace: (0.10 + 0.07 * rnd()) * (i % 3 ? 1 : -1), pos: new Vector3(), speed: new Vector3(), fresh: true }));
  const arrow = createArrow(), glow = heart[2].clone(); let lid = -1, tell = 0, flicker = 1, swell = 0;

  return {
    group, arrow: arrow.mesh, glow,
    update(opening, call, eye, calm, near) { if (lid >= 0 && opening && call > 0.01 && opening.open > 0) arrow.update(heart[lid], out[lid], eye, call, calm, near); else arrow.mesh.visible = false; },
    follow(state, dt) {
      const t = look.uTime.value, lids = state.lids, party = state.party > 0 || state.phase === "won" || state.phase === "gift"; lid = lids && !party ? lids.hot : -1; tell = lid >= 0 ? lids!.tell : 0;
      flicker = 0.82 + 0.18 * Math.sin(t * 7.1) * Math.sin(t * 4.3); if (lid >= 0) glow.copy(heart[lid]);
      const beat = 1 + 0.045 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 5.3), openHot = lid >= 0 ? lids!.all[lid].open : 0; swell += ((lid >= 0 ? 0.42 + 0.58 * tell : 0) - swell) * (1 - Math.exp(-3 * dt));
      if (lid >= 0) heat.value.set(...heart[lid].toArray(), swell * (0.75 + 0.25 * tell)); else heat.value.w = swell;
      for (let i = 0; i < n; i++) {
        const l = lids?.all[i], open = party && i === (lids?.hot ?? -1) ? 1 : l?.open ?? 0, soft = l?.soft ?? 0, pop = open > 0.5;
        for (const x of shut) { x.setMatrixAt(i, pop || i === lid ? gone : m.copy(at[i]).multiply(k.makeScale(1 + 0.04 * soft, 1 - 0.10 * soft, 1 + 1.1 * soft))); x.setColorAt(i, c.copy(WAX).lerp(SCORCHED, soft * 0.45)); }
        for (const x of torn) x.setMatrixAt(i, pop ? at[i] : gone);
        // Somebody lives behind a wrong lid: a bee comes up and yawns.
        const awake = l && l.who >= 0 && open > 0.02 ? Math.min(1, open) : 0; k.compose(p.set(0, 0.05 + 0.05 * Math.sin(t * 2.2), -0.75 + 1.05 * awake), q.setFromAxisAngle(v.set(1, 0, 0), -0.12 * Math.sin(t * 1.4)), s.setScalar(1.05)); for (const x of yawns) x.setMatrixAt(i, awake ? m.copy(at[i]).multiply(k) : gone);
      }
      for (const x of hot) { x.setMatrixAt(0, lid < 0 || openHot > 0.5 ? gone : m.copy(at[lid]).multiply(k.makeScale(1 + 0.05 * swell, 1 + 0.05 * swell, (0.25 + 0.95 * swell) * beat))); x.setColorAt(0, c.set("#a8543c").multiplyScalar(0.70 + 0.30 * swell * flicker)); }
      strings.forEach((d, i) => { const l = lids?.all[d.lid], none = d.lid === lid, long = d.long * (1 + 0.16 * Math.sin(t * 0.33 + d.beat)) * (1 + (l?.soft ?? 0) * 1.6); for (const x of slow) x.setMatrixAt(i, none ? gone : m.compose(d.foot, hillTurn, s.set(d.wide, long, d.wide))); });
      for (const x of fast) for (let i = 0; i < 6; i++) { if (lid < 0 || openHot > 0.5) { x.setMatrixAt(i, gone); continue; } const pull = (t * (0.55 + 0.4 * tell) + i * 0.27) % 1, long = (0.9 + 1.7 * swell) * (0.55 + 0.75 * pull * pull) * (i % 2 ? 0.80 : 1.1); x.setColorAt(i, c.setRGB(0.95, 0.42, 0.22)); p.set(-0.75 + i * 0.30, -0.80 + 0.12 * Math.abs(i - 2.5), 0.42 * swell + 0.16).applyMatrix4(at[lid]); x.setMatrixAt(i, m.compose(p, hillTurn, s.set(1.45, long, 1.45))); }
      threads.forEach((d, i) => {
        const a = ((t + d.from) % d.cycle) / d.cycle, grow = Math.min(1, a / 0.82), long = 0.25 + d.long * grow * grow, thin = 1.15 - 0.55 * grow, fell = a > 0.82 ? (a - 0.82) * d.cycle : 0;
        for (const x of slow) { x.setMatrixAt(strings.length + i, m.compose(d.foot, hillTurn, s.set(fell ? 1 : thin, fell ? Math.max(0.25, long - fell * 5) : long, fell ? 1 : thin))); const drop = fell * fell * 4.2; x.setMatrixAt(strings.length + 4 + i, fell && drop < 5 ? m.compose(p.copy(d.foot).addScaledVector(hillUp, -d.long * 0.8 - drop), hillTurn, s.set(0.95, 0.42, 0.95)) : gone); }
      });
      // Bees sail around the hill, sleepy and in small bows. Before the hot lid there is always a free circle.
      flight.forEach((b, i) => {
        const a = b.turn + t * b.pace, h = b.high * 5.4 + 1.2 + 0.5 * Math.sin(t * 0.5 + i * 2), r = b.far * Math.sqrt(Math.max(0.2, 1 - (h / 9.6) ** 2)); p.set(Math.sin(a) * r, h, Math.abs(Math.cos(a)) * r * 0.92 + 0.5).applyMatrix4(hill);
        if (lid >= 0) { v.copy(p).sub(heart[lid]); const d = v.length(), room = i < RING ? FEAR : FEAR + 2.6; side.copy(v).addScaledVector(out[lid], -v.dot(out[lid])); if (d < room) { if (side.lengthSq() < 0.01) side.set(0.3, 0.4, 0.2); p.copy(heart[lid]).addScaledVector(side.normalize(), Math.sqrt(Math.max(0, room * room - v.dot(out[lid]) ** 2))).addScaledVector(out[lid], v.dot(out[lid])); } }
        // Some hover around the hot lid, look at it, and dare not come nearer.
        const afraid = lid >= 0 && i < RING;
        if (afraid) { const l = out[lid], turn1 = -0.25 + (i / (RING - 1)) * 3.64 + 0.16 * Math.sin(t * 0.4), far = FEAR * (0.92 + 0.05 * Math.sin(t * 1.3 + i * 1.9)); side.crossVectors(hillUp, l).normalize(); up.crossVectors(l, side); p.copy(heart[lid]).addScaledVector(l, 0.5).addScaledVector(side, Math.cos(turn1) * far).addScaledVector(up, Math.sin(turn1) * far); }
        if (b.fresh || dt === 0) { if (b.fresh) { b.pos.copy(p); b.speed.set(0, 0, 0); } b.fresh = false; }
        v.copy(p).sub(b.pos).multiplyScalar(1 - Math.exp(-1.6 * dt)); b.pos.add(v); if (dt > 0) b.speed.lerp(v.divideScalar(dt), 1 - Math.exp(-3 * dt));
        // The nose points along the flight, and a slow bee looks a little to the outside.
        up.copy(b.pos).normalize(); v.copy(b.speed).addScaledVector(side.copy(b.pos).sub(middle).normalize(), 0.35); if (afraid) v.copy(heart[lid]).sub(b.pos); v.addScaledVector(up, -v.dot(up) * 0.7); if (v.lengthSq() < 1e-4) v.copy(side); v.normalize(); side.crossVectors(up, v).normalize(); up.crossVectors(v, side); q.setFromRotationMatrix(m.makeBasis(side, up, v)); q2.setFromAxisAngle(v.set(0, 0, 1), 0.16 * Math.sin(t * 1.1 + i)); q.multiply(q2);
        for (const x of bees) x.setMatrixAt(i, m.compose(p.copy(b.pos).addScaledVector(up, 0.14 * Math.sin(t * 1.9 + i * 1.7)), q, s.setScalar(1.05 + 0.25 * (i % 3) * 0.5)));
      });
      for (const x of sets) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }
    },
    lamps(want) { if (lid >= 0) want(-70, heart[lid], (0.7 + 2.0 * tell) * flicker, true); },
    dispose() { arrow.dispose(); char1?.dispose(); for (const x of sets) x.dispose(); },
  };
}
