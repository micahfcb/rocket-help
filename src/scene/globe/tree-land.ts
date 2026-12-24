/** What stands on the last planet and never moves: rows of branches on the round crown, the top with its five balls, cradles of the mirrors. Also the shadows for the painter. Everything on the crown is measured from the top. */
import { Matrix4, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { LAKE_LEVEL } from "../../sim/ground.ts";
import { lidOf } from "../../sim/lids.ts";
import { crownRows, type Lying } from "../tree.ts";
import { metres, step } from "./layout.ts";
import type { Caster } from "./paint.ts";
import type { SeaPiece } from "./sea-props.ts";
import { drawnPoint } from "./shape.ts";
import { hillAt, stand } from "./stand.ts";

const vec = (d: Dir) => new Vector3(...d), dirOf = (v: Vector3) => v.clone().normalize().toArray() as Dir;
/** Radius of the glass in a mirror outside and of a ball at the top, and how high the middle of a mirror is over the ground. The rules have 1.2. */
/** The top is drawn larger than its model, or the five balls hide it: it is the skyline of the first view. */
export const TOP_WIDE = 1.16, TOP_HIGH = 1.62, STAR = 1.75;
export const GLASS_R = 1.2, BALL_R = 1.25, MIRROR_UP = 1.34;
/** First row and distance of two rows, metres from the top. The same numbers as in `crownRows`. */
export const FIRST_ROW = 3.4;
/** Size of a candle, as a part of its model. */
export const CANDLE = 0.62;

/** Up is away from the ball, the front looks to `toward`. */
function facing(place: PlaceDef, dir: Dir, toward: Vector3, sink = 0, size = 1): Matrix4 {
  const up = vec(dir), front = toward.clone().addScaledVector(up, -toward.dot(up)).normalize(), side = new Vector3().crossVectors(up, front);
  return new Matrix4().makeBasis(side, up, front).scale(new Vector3(size, size, size)).setPosition(drawnPoint(place, dir, -sink));
}
/** A ball at the top hangs in its belt, front away from the trunk. */
export function ballAt(place: PlaceDef, i: number): Matrix4 {
  const l = lidOf(place, i), up = vec(place.opening.dir), out = vec(l.out), front = out.addScaledVector(up, -out.dot(up)).normalize();
  return new Matrix4().makeBasis(new Vector3().crossVectors(up, front), up, front).setPosition(...l.pos);
}

export type Crown = { pieces: SeaPiece[]; casters: Caster[]; middles: Vector3[]; branches: (Lying & { dir: Dir })[]; /** Bowls of melted snow, middle of the water. */ bowls: { at: Matrix4; dir: Dir }[]; /** Candles and golden balls between the branches. */ bits: { kind: number; at: Matrix4; dir: Dir }[]; /** Strings of small lamps that wind around the tree: x, y, z of each. */ strings: number[] };
export function treeLand(place: PlaceDef, rich: number): Crown {
  const pieces: SeaPiece[] = [], casters: Caster[] = [], top = vec(place.opening.dir).normalize(), up = new Vector3(), away = new Vector3(), side = new Vector3(), tip = new Vector3(), foot = new Vector3();
  const cast = (dir: Dir, kind: number, wide: number, high: number, dark: number) => casters.push({ dir, kind, wide, high, dark, turn: 0 });
  const clear = [
    { dir: top, r: 2.6 }, ...place.comb!.lids.map((_, i) => ({ dir: vec(lidOf(place, i).pos).normalize(), r: -0.1 })), ...place.houses.map((h) => ({ dir: vec(h.dir), r: 0.9 })), ...(place.mirrors ?? []).map((m) => ({ dir: vec(m.dir), r: -0.1 })),
    ...place.fires.map((f) => ({ dir: vec(f.dir), r: f.size * 0.22 })), ...place.lakes.map((l) => ({ dir: vec(l.dir), r: l.angle * GLOBE_R - 0.3 })), ...place.kids.map((k) => ({ dir: vec(k.dir), r: -0.9 })),
    ...place.fires.flatMap((f) => (f.way?.kind === "fuse" ? f.way.path.map((d) => ({ dir: vec(d), r: -1.0 })) : f.way?.kind === "leap" ? [{ dir: vec(f.way.to), r: 0.8 }] : [])),
  ];
  // The rows of the cast lie on a smooth ball. Here each branch goes to the hill under it: its foot and its tip lie on the ground.
  const branches = crownRows(top, clear, GLOBE_R, rich).map(({ name, at }) => {
    foot.setFromMatrixPosition(at); const size = new Vector3().setFromMatrixColumn(at, 1).length(), u = dirOf(foot); away.setFromMatrixColumn(at, 2).normalize(); tip.copy(foot).addScaledVector(away, 3.9 * size); foot.copy(drawnPoint(place, u, -0.05)); tip.copy(drawnPoint(place, dirOf(tip), 0.03));
    away.subVectors(tip, foot).normalize(); up.copy(vec(u)).addScaledVector(away, -vec(u).dot(away)).normalize(); side.crossVectors(up, away); const heart = foot.clone().add(tip);
    return { name, dir: dirOf(heart), at: new Matrix4().makeBasis(side, up, away).scale(new Vector3(size, size, size)).setPosition(foot) };
  });
  for (const b of branches) cast(b.dir, 3, 1.25, 0.8, 0.55);
  pieces.push({ name: "top", at: hillAt(place).multiply(new Matrix4().makeTranslation(0, -0.1, 0)).scale(new Vector3(TOP_WIDE, TOP_HIGH, TOP_WIDE)) }); cast(place.opening.dir, 1, 4.6, 11, 0.9);
  const front = vec(place.opening.gate!);
  place.comb!.lids.forEach((_, i) => { const m = ballAt(place, i), d = dirOf(new Vector3().setFromMatrixPosition(m)); pieces.push({ name: "ball", at: m }, { name: "cap", at: m.clone().multiply(new Matrix4().makeTranslation(0, 1.18, 0)) }); cast(d, 3, 1.2, 1.6, 0.85); });
  (place.mirrors ?? []).forEach((m, i) => { pieces.push({ name: "mirror", at: facing(place, m.dir, vec(place.fires[m.fire].dir).applyAxisAngle(vec(m.dir), i * 0.8), 0.10) }); cast(m.dir, 3, 1.1, 2.0, 0.85); });
  // The question of this planet is which fire is real. So a candle is small, and it never stands near a fire, a mirror or the way of a fire.
  const burning = place.fires.flatMap((f) => [f.dir, ...(f.way?.kind === "fuse" ? f.way.path : f.way?.kind === "leap" ? [f.way.to] : [])]), calm = (d: Dir) => burning.every((f) => metres(f, d) > 6) && (place.mirrors ?? []).every((m) => metres(m.dir, d) > 5);
  const bits = place.trees.map((t, i) => ({ kind: i % 5 === 0 || i % 5 === 3 ? 1 : 0, dir: t.dir, at: stand(place, { dir: t.dir, scale: t.scale * (i % 5 === 0 || i % 5 === 3 ? 1 : CANDLE), turn: i * 2.4 }, 0.05).clone() })).filter((b) => (place.mirrors ?? []).every((m) => metres(m.dir, b.dir) > 2.4) && place.houses.every((h) => metres(h.dir, b.dir) > 2.2) && (b.kind || calm(b.dir)));
  // Candles stand in a loose row on both sides of the way to the five balls.
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const d = step(dirOf(front.clone().lerp(vec(place.arrive.dir), 0.05 + k * 0.2)), 4.4 + (k % 2) * 0.7, Math.PI / 2 - s * Math.PI / 2); if (place.kids.some((x) => metres(x.dir, d) < 1.3) || place.houses.some((h) => metres(h.dir, d) < 2.4) || !calm(d)) continue; bits.push({ kind: 0, dir: d, at: stand(place, { dir: d, scale: CANDLE, turn: k }, 0.05).clone() }); }
  for (const b of bits) cast(b.dir, 4, 0.3, b.kind ? 0.8 : 1.1, 0.6);
  // The bowls. The big blue drop on its hook stands behind the water for whoever comes from the start.
  const start = vec(place.arrive.dir), bowls = place.lakes.map((l) => { const at = facing(place, l.dir, start.clone().sub(vec(l.dir))); return { dir: l.dir, at: at.setPosition(vec(l.dir).multiplyScalar(GLOBE_R + LAKE_LEVEL)) }; }); for (const b of bowls) cast(b.dir, 3, 2.5, 0.5, 0.5);
  // The stump, on the other side of the globe. Its rope has lamps.
  const foot1 = dirOf(top.clone().negate()); pieces.push({ name: "trunk", at: facing(place, foot1, vec(place.fires[2].dir), 0.1) }); cast(foot1, 3, 2.3, 2.6, 0.9);
  // Strings of lamps go around the tree at the tips of each row, and up to the star.
  const strings: number[] = [], gap = rich < 1 ? 1.0 : 0.62, hill = hillAt(place), east = new Vector3().setFromMatrixColumn(hill, 0), south = new Vector3().setFromMatrixColumn(hill, 2), free = [...place.houses.map((h) => ({ dir: vec(h.dir), r: 2.0 })), ...place.lakes.map((l) => ({ dir: vec(l.dir), r: l.angle * GLOBE_R + 0.5 })), ...(place.mirrors ?? []).map((x) => ({ dir: vec(x.dir), r: 1.5 })), ...place.comb!.lids.map((_, i) => ({ dir: vec(lidOf(place, i).pos).normalize(), r: 1.2 }))];
  for (let far = 7.4; far < GLOBE_R * Math.PI - 3; far += 3.0) { const round = Math.sin(far / GLOBE_R) * GLOBE_R * 2 * Math.PI, n = Math.round(round / gap); for (let i = 0; i < n; i++) {
    const m = (i / n) * round, a = (far + 0.42 * Math.sin(m * 1.9 + far) + 0.2 * Math.sin(m * 0.7)) / GLOBE_R, b = (i / n) * Math.PI * 2, u = top.clone().multiplyScalar(Math.cos(a)).addScaledVector(south, Math.cos(b) * Math.sin(a)).addScaledVector(east, Math.sin(b) * Math.sin(a)); if (free.some((c) => u.angleTo(c.dir) * GLOBE_R < c.r)) continue;
    strings.push(...drawnPoint(place, dirOf(u), 0.50 + 0.22 * Math.sin(m * 3.8 + far * 2)).toArray());
  } }
  const turns = 6.5, count = rich < 1 ? 80 : 150; for (let i = 0; i < count; i++) { const k = Math.sqrt(i / count), h = (0.7 + 5.4 * (1 - (1 - k))) * TOP_HIGH, r = (4.5 * (1 - k) ** 1.25 + 0.22) * TOP_WIDE, b = (1 - (1 - k) ** 1.5) * turns * Math.PI * 2; strings.push(...new Vector3(Math.sin(b) * r, h, Math.cos(b) * r).applyMatrix4(hill).toArray()); }
  return { pieces, casters, branches, bits, bowls, strings, middles: [top, ...place.fires.map((f) => vec(f.dir))] };
}
