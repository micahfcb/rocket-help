/**
 * The one owner of the view. Each phase has a pose. Between two phases of the same space the old offset melts away,
 * between two spaces there is a cut. Kicks and shakes are added last and never enter the smoothing.
 */
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { LevelState, Phase, PlaceDef, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { CAVE_FLOOR, caveZ, inShaft, shaftOf, tunnelCentre } from "../sim/cave.ts";
import { windowOf } from "../sim/ground.ts";
import { LID_R, lidOf } from "../sim/lids.ts";
import { sleeperPoint } from "./cast/sleeper.ts";
import { roofEnds, roofHalf } from "./cave/roof.ts";
import { seatBefore } from "./globe/orange-land.ts";
import { createWorkView, loopingView } from "./globe/race-view.ts";
import { styleOf } from "./styles.ts";

export type SpaceName = "climb" | "globe" | "inside" | "boss";
export const spaceOf = (phase: Phase, before: SpaceName, /** The race planet has no inside: the way out through the looping is on the globe. */ outside = false): SpaceName => {
  if (outside && phase === "exit") return "globe";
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

/** The short film of the cave: seconds to go there, to rest and to come back. */
const FILM = { go: 1, rest: 1.6, back: 0.9 };
/** The hall with the frozen waterfall. First the eye looks at it for `look` seconds, then it turns only as far as it must to keep waterfall and fire beside the buttons: the free part of the picture from the middle, to the empty side and to the side of the buttons. `tunnel`: so far from its middle, in metres, the eye may stand while it is still there. */
const PAIR = { look: 1.2, fov: 47, free: 0.86, buttons: 0.34, rocket: 0.74, most: 0.6, tunnel: 2.6 };
/** The eye follows the rocket softly, so that what lies under a resting finger stays there: how fast, per second, for the place and for the turn, and the largest turn in radians per second. */
const SOFT = { place: 5, turn: 3.2, most: 0.9 };

/** The front of the giant present in the picture: how far it may stand toward the empty side and toward the buttons, how fast the eye swings there, in radians per second, and how far around at most. */
const FACE = { free: 0.55, buttons: -0.1, pace: 0.8, goal: 2.4, work: 0.6 };
/** The work on a lid. Where rocket and lid may stand in the picture, -1 to 1, on the side without the buttons (`free`), on their side (`buttons`), below and above. Above the rocket are the hearts. */
const LID = { rocket: { free: 0.84, buttons: 0.3, low: -0.78, high: 0.52 }, lid: { free: 0.62, buttons: 0.5, low: -0.4, high: 0.56 }, pace: 5, wider: 12 };

/**
 * The deck of the ferry. The eye always stands on the side of the stern and looks toward the chimney, turned with the rocket by `turn` radians at most. It goes back only as far as it must, so that the rocket
 * and every fire stay in the free part of the picture, -1 to 1: `free` on the side without the buttons, `buttons` on their side, `low` over the lower edge, `high` under the hearts.
 */
const DECK = { turn: 0.5, down: 0.47, fov: 50, free: 0.86, buttons: 0.36, low: -0.66, high: 0.56, near: 9.4, pace: 4, swing: 2.4 };

/** The last party: metres behind, over and beside the rocket (which hovers at 4.5 m), the middle of the dance floor before it, how high the eye looks there, and the lens. */
export const FEAST = { back: 4.9, high: 9.8, side: 1, far: 8.4, at: 1.9, fov: 39 };
/** Spraying on the pink tree: so far the foot of the flame stands beside the rocket (as a part of the distance), how fast the eye goes around, radians per second, and how far at most. */
const PEEL = { gap: 0.2, pace: 0.9, most: 0.7 };
/**
 * The same on the planets where the rocket hid the foot of the flame in more than one of ten moments. Here it begins only when the foot is really hidden, for `wait` seconds: closer than `wide` beside the rocket and `tall` over or under it.
 * While a finger steers the eye never goes around. It goes back when the rocket hovers again, or flies somewhere by itself.
 */
const PEEK = { on: new Set(["pink", "ice", "red", "green", "honey", "autumn", "farm"]), wait: 0.2, wide: 0.1, tall: 0.24, /** A short pause of the water does not count. */ pause: 0.8, back: 1.5, /** Faster than this, in metres a second, without a goal: a finger steers. A rocket that only sprays drifts slower. */ steers: 2.6 };

export type Eye = {
  camera: PerspectiveCamera;
  /** The same view without kicks and shakes, for the finger. */
  still: PerspectiveCamera;
  place(state: LevelState, place: PlaceDef, dt: number, calm: boolean): void;
  /** A short push. `along` metres toward the rocket, `shake` 0 to 1. */
  kick(along: number, shake: number): void;
  cut(): void;
  /** On the globe: flies over the ground to a place, rests there, and comes back to the rocket. */
  show(pos: V3, normal: V3, place: PlaceDef): void;
  /** The side of the buttons. The boss fight stands in the free part beside them. */
  setSide(side: "left" | "right"): void;
};

/** The half size of the picture in the boss fight: the whole arena, in metres where the rocket flies. The buttons take the outer part of one side, so the middle of the view moves by SHIFT of half the width. */
/** The eye in the palm of the glove, how far below or over it the middle of the rocket stays in the picture (metres), and the heights of the camera: lowest, usual, highest. */
const PALM = { y: -0.7, z: -6.2, gap: 1.7, over: 2.2, low: 0.2, high: 6.6, top: 12.5 };
const BOSS = { wide: 12.5, high: 7.2, fov: 26, shift: 0.3 };

const q0 = new Vector3();
/** The middle of the houses that stand together, seen from the side of the sun. The last picture is taken there. */
export function villageOf(place: PlaceDef): { up: Vector3; way: Vector3 } {
  if (place.sea) { const up = new Vector3(...place.sea.light).add(q0.set(...place.sea.ferry.dir)).add(q0.set(...(place.party ?? place.arrive).dir).multiplyScalar(1.3)).normalize(); return { up, way: new Vector3(0, 1, 0).projectOnPlane(up).normalize() }; } // lighthouse and whale, with the children in their rings before them
  const dirs = place.houses.map((h) => new Vector3(...h.dir)), near = (a: Vector3) => dirs.filter((b) => a.angleTo(b) * GLOBE_R < 7.5), group = dirs.map(near).sort((a, b) => b.length - a.length)[0] ?? [new Vector3(...place.arrive.dir)];
  const up = group.reduce((sum, d) => sum.add(d), new Vector3()).normalize();
  return { up, way: new Vector3(0, 1, 0).projectOnPlane(up).normalize() };
}

export function createEye(): Eye {
  const camera = new PerspectiveCamera(45, 1.6, 0.3, 400);
  const still = new PerspectiveCamera();
  const want = pose(), last = pose(), gap = pose();
  const p = new Vector3(), u = new Vector3(), v = new Vector3(), s = new Vector3(), tilt = new Matrix4(), q = new Quaternion();
  const out1 = new Vector3(), q3 = new Vector3(), lead = new Vector3(), before = new Vector3(), speed = new Vector3();
  let phase: Phase | null = null, space: SpaceName = "climb", blend = 0, push = 0, shake = 0, wide = 0, fresh = true, clock = 0, buttons = 1, shift = 0, home: { of: PlaceDef; up: Vector3; way: Vector3; head: Vector3 | null } | null = null;

  const feastEye = new Vector3(), feastAt = new Vector3(), feastUp = new Vector3(), feastOn = new Vector3();
  /** The last party: all eleven friends in two rows, the star over them, and the rocket below them. */
  const feastView = (place: PlaceDef, sway: number) => {
    const a = FEAST.far / GLOBE_R; feastUp.set(...place.party!.dir).normalize(); feastOn.set(...place.party!.heading).addScaledVector(feastUp, -feastUp.dot(feastOn)); feastOn.normalize();
    feastAt.copy(feastUp).multiplyScalar(Math.cos(a)).addScaledVector(feastOn, Math.sin(a)).multiplyScalar(GLOBE_R + FEAST.at);
    feastEye.copy(feastUp).multiplyScalar(GLOBE_R + 4.5 + FEAST.high).addScaledVector(feastOn, -FEAST.back).addScaledVector(feastUp.cross(feastOn).negate(), FEAST.side + sway * 0.8);
  };
  let round = 0, swing = 0, peel = 0, /** Seconds that the foot is hidden, the side to which the eye goes, and how fast it goes now. */ hidden = 0, aroundTo = 0, around = 0, /** Seconds without water on a fire. */ dry = 9, /** Where that fire is. */ footAt = new Vector3(), feast = 0, lift = 3.4, over1 = false; const workView = createWorkView();
  const near = new Vector3(), way = new Vector3(), film = { t: 99, up: new Vector3(), stand: new Vector3() }, turned = new Quaternion(), u0 = new Vector3(), side1 = new Vector3(); let gustFrom: number | null = null, climbing = 0, follows = false, hand = 1, entered = -1, aside = 0, closer = 0, risen = 0, dip = 0, peek = 0, peeked = 0, zoom = 0, turnX = 0, turnY = 0, lens = 0;
  /** The player goes for the giant present: the eye swings around the rocket until the front, where the tools work, stands in the free part of the picture. Then it swings back. */
  const front = (st: LevelState, place: PlaceDef, dt: number) => {
    const near1 = st.phase === "planet" && (st.opening?.layers?.[2] ?? 0) < 0.15, goes = near1 && st.goal?.kind === "cave", works = near1 && !goes && st.jet.on && (st.tip === "ribbon" || st.tip === "paper" || st.tip === "box"), most = goes ? FACE.goal : FACE.work; let want1 = 0;
    u0.set(...place.opening.dir).normalize(); side1.set(...place.opening.gate!).addScaledVector(u0, -u0.dot(side1)).normalize(); q3.copy(u0).addScaledVector(side1, Math.tan(4.2 / GLOBE_R)).normalize().multiplyScalar(GLOBE_R + 2);
    if ((goes || works) && q3.distanceTo(p) < 17) {
      // Where the front stands in the picture now: -1 left edge, 1 right edge.
      v.applyAxisAngle(u, -round); s.crossVectors(v, u); const g = GLOBE_VIEW, ahead = side1.copy(v).multiplyScalar(g.ahead + g.back).addScaledVector(s, g.side * 0.5 * hand).addScaledVector(u, -g.drop - g.high).normalize(), right = u0.crossVectors(ahead, u).normalize();
      q3.sub(p).addScaledVector(v, g.back).addScaledVector(u, -g.high).addScaledVector(s, -g.side * 0.5 * hand); const deep = q3.dot(ahead), x = q3.dot(right) / Math.max(deep, 3) / (Math.tan((g.fov * Math.PI) / 360) * camera.aspect), lo = hand > 0 ? -FACE.free : -FACE.buttons, hi = hand > 0 ? FACE.buttons : FACE.free;
      want1 = MathUtils.clamp((x - MathUtils.clamp(x, lo, hi)) * 2.2, -FACE.pace, FACE.pace); if (Math.abs(round) >= most && Math.sign(want1) === Math.sign(round)) want1 = 0; v.applyAxisAngle(u, round);
    } else want1 = MathUtils.clamp(-round * 1.6, -FACE.pace, FACE.pace);
    swing += (want1 - swing) * (1 - Math.exp(-5 * dt)); round += swing * dt; if (!goes && !works && Math.abs(round) < 1e-3 && Math.abs(swing) < 1e-3) round = swing = 0;
    if (st.phase !== "planet" && st.phase !== "enter") round = swing = 0; if (round) v.applyAxisAngle(u, -round);
  };
  /** The place and the way that the eye believes in: behind those of the rocket by a small time. */
  const follow = (dt: number) => {
    u.copy(p).normalize();
    if (!follows || near.distanceTo(p) > 9) { near.copy(p); way.copy(v); follows = true; return; }
    u0.copy(near).normalize(); near.lerp(p, 1 - Math.exp(-SOFT.place * dt)); near.setLength(near.length() + (p.length() - near.length()) * 0.2);
    // Carried over the round ground, then turned toward the way of the rules.
    way.applyQuaternion(turned.setFromUnitVectors(u0, side1.copy(near).normalize())); way.addScaledVector(side1, -way.dot(side1)).normalize();
    s.copy(v).addScaledVector(side1, -v.dot(side1)).normalize(); const gapOf = way.angleTo(s); if (gapOf < 1e-4) return;
    const step = Math.min(gapOf * (1 - Math.exp(-SOFT.turn * dt)), SOFT.most * dt), sign = Math.sign(side1.dot(u0.crossVectors(way, s))) || 1; way.applyQuaternion(turned.setFromAxisAngle(side1, step * sign));
  };

  /** Before a window: the eye comes down beside the rocket and looks in with it. `near1` 0 to 1: on through the window. */
  const before1 = (place: PlaceDef, house: number, k: number, near1: number, open = 0) => {
    const w = windowOf(place, house); u0.set(...w.pos); q3.copy(u0).normalize(); out1.set(...w.out).addScaledVector(q3, -q3.dot(out1.set(...w.out))).normalize(); side1.crossVectors(q3, out1); // to the right of someone who looks in
    const seat = seatBefore(place, house, buttons), away = MathUtils.lerp(seat.away, 1.5, near1), aside1 = seat.aside * (1 - near1);
    want.eye.lerp(s.copy(u0).addScaledVector(out1, away).addScaledVector(side1, aside1).addScaledVector(q3, MathUtils.lerp(seat.high, 0.15, near1)), k); want.at.lerp(s.copy(u0).addScaledVector(side1, (0.62 - 0.3 * open) * (1 - near1) * hand).addScaledVector(q3, 0.25 * (1 - near1)).addScaledVector(out1, -near1), k);
    want.up.lerp(q3, k).normalize(); want.fov = MathUtils.lerp(want.fov, MathUtils.lerp(40 - 9 * open, 56, near1), k);
  };

  /** Turns the eye only as far as it must, so that the whole rocket and the lid before it stay in the free part of the picture. */
  const holdLid = (st: LevelState, place: PlaceDef, dt: number, much: number) => {
    const r = st.rocket, now = st.lids!.at ?? (st.goal?.kind === "lid" ? st.goal.id! : -1), half = Math.tan((want.fov * Math.PI) / 360), wideOf = half * camera.aspect;
    s.copy(want.at).sub(want.eye).normalize(); side1.crossVectors(s, want.up).normalize(); u0.crossVectors(side1, s);
    let x0 = -9, x1 = 9, y0 = -9, y1 = 9;
    /** One place in the picture, and how much of the picture is around it. */
    const hold = (box: typeof LID.lid, around: number) => {
      q3.sub(want.eye); const deep = Math.max(2, q3.dot(s)), x = q3.dot(side1) / deep / wideOf, y = q3.dot(u0) / deep / half, a = around / deep / wideOf, b = around / deep / half, left = buttons > 0 ? box.free : box.buttons, right = buttons > 0 ? box.buttons : box.free;
      x0 = Math.max(x0, x + a - right); x1 = Math.min(x1, x - a + left); y0 = Math.max(y0, y + b - box.high); y1 = Math.min(y1, y - b - box.low);
    };
    out1.set(...r.nose); q3.set(...r.pos).addScaledVector(out1, 1.1); hold(LID.rocket, 0.3); q3.set(...r.pos).addScaledVector(out1, -1.1); hold(LID.rocket, 0.7);
    if (now >= 0) { q3.set(...lidOf(place, now).pos); hold(LID.lid, LID_R * 0.6); }
    const pick = (lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : MathUtils.clamp(0, lo, hi)), k = dt ? 1 - Math.exp(-LID.pace * dt) : 1;
    turnX += (Math.atan(pick(x0, x1) * wideOf) * much - turnX) * k; turnY += (Math.atan(pick(y0, y1) * half) * much - turnY) * k; lens += (MathUtils.clamp(Math.max(x0 - x1, y0 - y1) * 30, 0, LID.wider) * much - lens) * k;
    const far = want.at.distanceTo(want.eye); want.at.copy(want.eye).addScaledVector(s.applyAxisAngle(u0, -turnX).applyAxisAngle(side1, turnY), far); want.fov += lens;
  };

  /** Where the eye stands on the deck, in metres from the middle of the deck along the view of `deckTurn`: to the right, up and ahead. */
  const seat = new Vector3(); let deckTurn = 0;
  const holdDeck = (st: LevelState, place: PlaceDef, dt: number) => {
    const n = st.rocket.view ?? st.rocket.nose, to = MathUtils.clamp(Math.atan2(n[0], -n[2]), -DECK.turn, DECK.turn); deckTurn += (to - deckTurn) * (fresh ? 1 : 1 - Math.exp(-DECK.swing * dt));
    const half = Math.tan((DECK.fov * Math.PI) / 360), wide = half * camera.aspect, left = -(buttons > 0 ? DECK.free : DECK.buttons), right = buttons > 0 ? DECK.buttons : DECK.free, cos = Math.cos(DECK.down), sin = Math.sin(DECK.down);
    v.set(Math.sin(deckTurn), 0, -Math.cos(deckTurn)); s.set(-v.z, 0, v.x); u.copy(v).multiplyScalar(sin).setY(cos); q3.copy(v).multiplyScalar(cos).setY(-sin);
    // Each place gives four limits for the eye: it must see the place between the left and the right edge, and between the lower and the upper one.
    const mid = caveZ(place); let x0 = -1e9, x1 = 1e9, y0 = -1e9, y1 = 1e9;
    const hold = (x: number, y: number, z: number, around: number) => {
      u0.set(x, y, z - mid); const a = u0.dot(s), b = u0.dot(u), c = u0.dot(q3);
      x0 = Math.max(x0, a + around - right * wide * c); x1 = Math.min(x1, a - around - left * wide * c); y0 = Math.max(y0, b + around - DECK.high * half * c); y1 = Math.min(y1, b - around - DECK.low * half * c);
    };
    hold(p.x, p.y, p.z, 1.5); let burning = false; for (const f of st.fires) if (f.size > 0.02) { burning = true; hold(f.pos[0], f.pos[1] + 0.3, f.pos[2], 0.35 + 0.2 * f.size); hold(f.pos[0], f.pos[1] + 0.62 * f.size, f.pos[2], 0.2 * f.size); }
    const hole = place.inside.deck?.hole; if (hole && !burning) hold(hole[0], hole[1] + 2.4, hole[2], 0.8); // here the next fires come out
    const ahead = Math.min(u0.copy(p).setZ(p.z - mid).dot(q3) - DECK.near, (x1 - x0) / ((right - left) * wide), (y1 - y0) / ((DECK.high - DECK.low) * half));
    // Inside these limits the rocket keeps to the middle of the free part.
    const deep = u0.dot(q3) - ahead, inside = (lo: number, hi: number, x: number) => (lo > hi ? (lo + hi) / 2 : MathUtils.clamp(x, lo, hi));
    want.at.set(inside(x0 + right * wide * ahead, x1 + left * wide * ahead, u0.dot(s) - ((left + right) / 2) * wide * deep), inside(y0 + DECK.high * half * ahead, y1 + DECK.low * half * ahead, u0.dot(u) + 0.12 * half * deep), ahead);
    if (fresh) seat.copy(want.at); else seat.lerp(want.at, 1 - Math.exp(-DECK.pace * dt));
    want.eye.set(0, 0, mid).addScaledVector(s, seat.x).addScaledVector(u, seat.y).addScaledVector(q3, seat.z); want.at.copy(want.eye).addScaledVector(q3, 12); want.fov = DECK.fov;
  };

  const aim = (st: LevelState, place: PlaceDef, dt: number) => {
    const r = st.rocket; p.set(...r.pos); want.up.set(0, 1, 0);
    if (space === "climb") {
      // Below and behind, looking up the path. The burning planet is the goal in the upper part.
      want.eye.set(p.x * 0.5, p.y - 7.2, p.z * 0.6 + 5.4); want.at.set(p.x * 0.55, p.y + 5.4, p.z * 0.6 - 0.4);
      want.fov = 56;
      if (st.phase === "launch") { want.eye.set(p.x + 2.9, Math.max(p.y - 1.5, -0.55), p.z + 6.2); want.at.set(p.x - 0.35, p.y + 0.75, p.z); want.fov = 52; }
    } else if (space === "globe") {
      u.copy(p).normalize(); v.set(...(r.view ?? r.nose)); v.addScaledVector(u, -v.dot(u)).normalize();
      if (st.phase === "planet" || st.phase === "presents") { follow(dt); p.copy(near); u.copy(p).normalize(); v.copy(way); } else follows = false;
      if (place.opening.kind === "present") front(st, place, dt);
      s.crossVectors(v, u); hand += (buttons - hand) * (dt ? 1 - Math.exp(-6 * dt) : 1);
      const g = GLOBE_VIEW, more = st.phase === "arrive" ? 1 + 0.5 * Math.max(0, 1 - st.t / 2.2) ** 2 : 1;
      want.eye.copy(p).addScaledVector(v, -g.back * more).addScaledVector(u, g.high * more).addScaledVector(s, g.side * 0.5 * hand);
      want.at.copy(p).addScaledVector(v, g.ahead).addScaledVector(u, -g.drop).addScaledVector(s, g.side * hand);
      want.up.copy(u); want.fov = g.fov; if (place.track) workView(st, place, { p, u, v, s, hand, buttons, aspect: camera.aspect, view: g }, want, dt);
      if (place.mirrors) {
        // The child must see water and fire meet. When the rocket stands before the foot of the flame, the eye goes around the rocket until both are free.
        const on = st.phase === "planet" && st.jet.on && !!st.jet.hit; want.eye.sub(p).applyAxisAngle(u, peel).add(p); want.at.sub(p).applyAxisAngle(u, peel).add(p);
        if (on) { side1.copy(want.at).sub(want.eye).normalize(); s.crossVectors(side1, u).normalize(); const x = (at: V3) => { q3.set(...at).sub(want.eye); return q3.dot(s) / Math.max(2, q3.dot(side1)); }, beside = x(st.jet.to) - x(r.pos); peel = MathUtils.clamp(peel + (beside + 0.03 * hand < 0 ? -1 : 1) * MathUtils.clamp((PEEL.gap - Math.abs(beside)) * 8, 0, 1) * PEEL.pace * dt, -PEEL.most, PEEL.most); } else peel *= Math.exp(-0.9 * dt);
      } else if (PEEK.on.has(place.id)) {
        if (peel) { want.eye.sub(p).applyAxisAngle(u, peel).add(p); want.at.sub(p).applyAxisAngle(u, peel).add(p); }
        const to = st.jet.to, foot = st.phase === "planet" && st.jet.on && st.jet.hit ? st.fires.find((f) => f.size > 0.05 && Math.hypot(f.pos[0] - to[0], f.pos[1] - to[1], f.pos[2] - to[2]) < 2.5) : undefined, steers = st.rocket.speed > PEEK.steers && !st.goal; let go = 0;
        if (foot) {
          side1.copy(want.at).sub(want.eye).normalize(); s.crossVectors(side1, u).normalize(); u0.crossVectors(s, side1); dry = 0; if (footAt.distanceTo(q3.set(...foot.pos)) > 1.5) hidden = aroundTo = 0; footAt.copy(q3); // another fire, or it has run: decide again
          const [fx, fy] = [s, u0].map((a) => q3.set(...foot.pos).sub(want.eye).dot(a) / Math.max(2, q3.dot(side1))), [rx, ry] = [s, u0].map((a) => q3.set(...r.pos).sub(want.eye).dot(a) / Math.max(2, q3.dot(side1))), beside = fx - rx;
          if (Math.abs(beside) < PEEK.wide && Math.abs(fy - ry) < PEEK.tall) hidden += dt; else if (!aroundTo) hidden = 0;
          if (hidden > PEEK.wait && !aroundTo) { aroundTo = beside + 0.03 * hand < 0 ? -1 : 1; if (aroundTo * peel > PEEL.most * 0.5) aroundTo = -aroundTo; } // it is far around on this side already: the other way is free
          else if (aroundTo * peel > PEEL.most * 0.98 && beside * aroundTo < PEEK.wide) aroundTo = -aroundTo;
          if (aroundTo) go = aroundTo * PEEL.pace * MathUtils.clamp((PEEL.gap - beside * aroundTo) * 8, 0, 1);
          s.crossVectors(v, u);
        } else if ((dry += dt) > PEEK.pause) hidden = aroundTo = 0;
        around += ((steers ? 0 : go) - around) * (1 - Math.exp(-(steers ? 14 : 6) * dt)); peel = MathUtils.clamp(peel + around * dt, -PEEL.most, PEEL.most);
        if (dry > PEEK.pause && !steers) { peel *= Math.exp(-PEEK.back * dt); if (Math.abs(peel) < 0.002) peel = 0; } if (fresh || st.phase === "arrive") peel = around = 0;
      }
      if (place.opening.kind === "present") {
        // The box falls open like a flower. From above its shape and the round gate in the middle can be seen.
        u0.set(...place.opening.dir).normalize(); const to = st.phase === "planet" ? MathUtils.smoothstep(st.opening?.layers?.[2] ?? 0, 0.15, 0.6) * (1 - MathUtils.smoothstep(u.angleTo(u0), 1.05, 1.5)) : 0;
        risen += (to - risen) * (dt ? 1 - Math.exp(-2.2 * dt) : 1);
        if (risen > 0.001) { want.eye.addScaledVector(u, 6.5 * risen).addScaledVector(v, -1.5 * risen); want.at.lerp(u0.multiplyScalar(GLOBE_R + 0.6), 0.6 * risen); }
      }
      if (place.sea) {
        // A fire sails toward the rocket: the eye goes up and looks down as far as it must, so that the flame stays in the picture.
        let best = 11, to = 0; const f = st.phase === "planet" ? st.fires.find((x) => { if (x.size < 0.05) return false; const d = q3.set(...x.pos).distanceTo(p); return d < best; }) : undefined;
        if (f) { best = q3.set(...f.pos).distanceTo(p); q3.addScaledVector(u, 0.5).sub(want.eye); side1.copy(want.at).sub(want.eye).normalize(); const down = (a: Vector3) => Math.atan2(-a.dot(u), Math.max(0.05, a.dot(v))); to = MathUtils.clamp(down(q3) - down(side1) - 0.62 * ((want.fov * Math.PI) / 360), 0, 0.6) * MathUtils.smoothstep(11 - best, 0, 2.5); }
        dip += (to - dip) * (dt ? 1 - Math.exp(-3 * dt) : 1);
        if (dip > 0.002) { side1.copy(want.at).sub(want.eye).applyAxisAngle(s, -dip * 0.8); want.eye.addScaledVector(u, 2.6 * dip).addScaledVector(v, -3.2 * dip); want.at.copy(want.eye).add(side1); }
      }
      if (place.opening.kind === "lid") {
        // The search on the hill of cells: from higher up all eight lids can be seen, also the three on top.
        u0.set(...place.opening.dir).normalize(); const to = st.phase === "planet" && !st.fires.some((f) => f.size > 0.02) ? 1 - MathUtils.smoothstep(u.angleTo(u0), 0.85, 1.25) : 0; risen += (to - risen) * (dt ? 1 - Math.exp(-1.8 * dt) : 1);
        if (risen > 0.001) { want.eye.addScaledVector(u, 4.4 * risen).addScaledVector(v, -2.2 * risen); want.at.lerp(q3.copy(u0).multiplyScalar(GLOBE_R + 3.0).addScaledVector(s, g.side * 0.6 * hand), 0.62 * risen); want.fov -= 7 * risen; if (st.lids) holdLid(st, place, dt, risen); } else turnX = turnY = lens = 0;
      }
      if (place.friends) {
        const to = st.phase === "presents" && st.friends ? 1 : 0; feast += (to - feast) * (dt ? 1 - Math.exp(-1.5 * dt) : 1); if (st.phase !== "presents") feast = 0;
        if (feast > 0.001) { const k = feast * feast * (3 - 2 * feast); feastView(place, 0); want.eye.lerp(feastEye, k); want.at.lerp(feastAt, k); want.fov += (FEAST.fov - want.fov) * k; }
      }
      if (film.t < FILM.go + FILM.rest + FILM.back) {
        film.t += dt; if (st.phase !== "planet") film.t = 99; else if (st.goal && st.goal.kind !== "cave" && st.goal.kind !== "melt" && film.t < FILM.go + FILM.rest) film.t = Math.max(FILM.go + FILM.rest, 0); // the player wants to go on
        const k = MathUtils.smootherstep(film.t, 0, FILM.go) * (1 - MathUtils.smootherstep(film.t, FILM.go + FILM.rest, FILM.go + FILM.rest + FILM.back)), far = u.angleTo(film.stand);
        const stop = far * k; side1.crossVectors(u, film.stand).normalize(); turned.setFromAxisAngle(side1, stop); u0.copy(u).applyQuaternion(turned); q3.copy(film.up).addScaledVector(u0, -film.up.dot(u0)).normalize(); // up and ahead there
        const high = GLOBE_R + 7.6 + 5 * Math.sin(k * Math.PI) * Math.min(1, far), soft = MathUtils.smoothstep(k, 0, 0.45);
        want.eye.lerp(side1.copy(u0).multiplyScalar(high).addScaledVector(q3, -3), soft).setLength(MathUtils.lerp(want.eye.length(), Math.hypot(high, 3), soft)); want.at.lerp(side1.copy(film.up).multiplyScalar(GLOBE_R + (place.opening.kind === "mill" ? 8.6 : 3.4)), soft); want.up.lerp(u0, soft).normalize(); if (place.opening.kind === "mill") want.fov = MathUtils.lerp(want.fov, 62, soft); // the fire is on the top of the mill, 10 m up
      }
      if (st.search) {
        // The rocket looks in at a window. As soon as the player steers on, the eye goes back.
        const to = st.phase === "planet" && st.search.at !== null ? 1 : 0; if (to) peeked = st.search.at!; const w = st.search.windows[peeked]; zoom += ((to && w ? Math.min(1, w.open) : 0) - zoom) * (dt ? 1 - Math.exp(-3.5 * dt) : 1); peek += (to - peek) * (dt ? 1 - Math.exp(-(to ? 4.5 : 3.2) * dt) : 1); if (peek > 0.002 && st.phase === "planet") before1(place, peeked, peek * peek * (3 - 2 * peek), 0, zoom);
      } else peek = 0;
      if (st.phase === "arrive") {
        // Coming in from space: the eye is behind the rocket on the line to the planet, then swings into the flight over the ground.
        const k = MathUtils.smoothstep(p.length(), GLOBE_R + 7, GLOBE_R + 26);
        want.eye.lerp(q3.copy(p).addScaledVector(u, 7.5).addScaledVector(v, -4.2).addScaledVector(s, 1.6), k); want.at.lerp(q3.copy(p).multiplyScalar(0.55).addScaledVector(v, 3), k); want.up.lerp(v, k).normalize(); want.fov += 8 * k;
      } else if (st.phase === "exit" && place.track) {
        loopingView(place, r.pos, want);
      } else if (st.phase === "enter" && place.opening.kind === "mouth" && st.opening) {
        // Into the mouth: the eye stays low in front of it and goes in behind the rocket, between the teeth.
        const o = st.opening, k = MathUtils.smoothstep(st.t, 0, 1.7); u.set(...o.pos).normalize(); v.set(...o.normal).addScaledVector(u, -u.dot(v.set(...o.normal))).normalize(); s.set(...o.pos);
        want.eye.copy(s).addScaledVector(v, MathUtils.lerp(9.5, 2.2, k * k)).addScaledVector(u, MathUtils.lerp(1.9, 0.1, k)); want.at.copy(s).addScaledVector(v, -4).addScaledVector(u, MathUtils.lerp(0.4, -0.2, k)); want.up.copy(u); want.fov = MathUtils.lerp(46, 58, k);
      } else if (st.phase === "enter" && place.opening.kind === "present" && st.opening) {
        // Down through the round gate in the floor of the open box: the eye comes near and looks over the edge.
        const o = st.opening, k = MathUtils.smoothstep(st.t, 0.2, 1.75); u.set(...o.pos).normalize(); v.set(...o.normal).addScaledVector(u, -u.dot(v)).normalize(); s.set(...o.pos);
        want.eye.copy(s).addScaledVector(v, MathUtils.lerp(10.5, 3.4, k)).addScaledVector(u, MathUtils.lerp(5.2, 6.4, k)); want.at.copy(s).addScaledVector(u, MathUtils.lerp(4.4, -0.6, MathUtils.smoothstep(st.t, 0.7, 1.7))); want.up.copy(u); want.fov = MathUtils.lerp(46, 52, k);
      } else if (st.phase === "enter" && place.opening.kind === "lid" && st.opening) {
        // Through the torn lid into the light: the eye comes straight behind the rocket, from a little above.
        const o = st.opening, k = MathUtils.smoothstep(st.t, 0.1, 1.75); s.set(...o.pos); u.copy(s).normalize(); v.set(...o.normal).normalize();
        want.eye.copy(s).addScaledVector(v, MathUtils.lerp(10.5, 3.0, k * k)).addScaledVector(u, MathUtils.lerp(2.6, 0.15, k)); want.at.copy(s).addScaledVector(v, -3); want.up.copy(u).addScaledVector(v, -u.dot(v) * 0.98).normalize(); want.fov = MathUtils.lerp(46, 60, k);
      } else if (st.phase === "enter" && place.opening.kind === "greenhouse" && st.opening) {
        // Between the open doors: the eye stands on the path before them, and follows the rocket in.
        const o = st.opening, k = MathUtils.smoothstep(st.t, 0.1, 1.75); s.set(...o.pos); u.copy(s).normalize(); v.set(...o.normal).addScaledVector(u, -u.dot(v)).normalize();
        want.eye.copy(s).addScaledVector(v, MathUtils.lerp(14, 6.6, k * k)).addScaledVector(u, MathUtils.lerp(4.6, 0.9, k)); want.at.copy(s).addScaledVector(v, 2).addScaledVector(u, MathUtils.lerp(2.0, 0.3, k)); want.up.copy(u); want.fov = MathUtils.lerp(48, 56, k);
      } else if (st.phase === "enter" && place.opening.kind === "window" && st.search) {
        const k = MathUtils.smoothstep(st.t, 0.65, 1.75); before1(place, st.search.house, 1, k * k);
      } else if (place.friends && (st.phase === "gift" || st.phase === "won")) {
        // After the last party the friends stay in the picture, and the eye sways a little.
        feastView(place, Math.sin(st.t * 0.16)); want.eye.copy(feastEye); want.at.copy(feastAt); want.up.set(...place.party!.dir).normalize(); want.fov = FEAST.fov;
      } else if (st.phase === "gift" || st.phase === "won") {
        // The village that was saved: it stays in the picture between the title and the buttons, and the eye sways a little around it.
        if (home?.of !== place) home = { of: place, ...villageOf(place), head: place.sleeper ? sleeperPoint(place.sleeper, 0, 1, 2).normalize() : place.opening.kind === "present" || place.opening.kind === "mill" ? new Vector3(...place.opening.dir).normalize() : null };
        const w = styleOf(place).win, a = w.turn - 0.12 + 0.2 * Math.sin(st.t * 0.16), c = Math.cos(a), d = Math.sin(a); u.copy(home.up); v.copy(home.way);
        if (home.head && w.lean) { u.lerp(home.head, w.lean).normalize(); v.addScaledVector(u, -v.dot(u)).normalize(); } // the animal that woke, the present, or the mill belongs in the picture
        s.crossVectors(v, u);
        want.eye.copy(u).multiplyScalar(GLOBE_R + w.high).addScaledVector(v, -w.back * c).addScaledVector(s, w.back * d); want.at.copy(u).multiplyScalar(GLOBE_R + w.at); want.up.copy(u); want.fov = w.fov;
      }
    } else if (space === "inside") {
      v.set(...(r.view ?? r.nose)).setY(0).normalize(); s.set(-v.z, 0, v.x);
      const cave = p.z < -place.inside.length + 2 || !!place.inside.shaft;
      want.eye.copy(p).addScaledVector(v, cave ? -8 : -6.6); want.eye.y += cave ? 4.4 : 1.5;
      want.at.copy(p).addScaledVector(v, cave ? 4 : 7); want.at.y -= cave ? 0.8 : 0.3; want.fov = cave ? 50 : 56;
      if (st.phase !== "exit") gustFrom = null;
      const deck = place.opening.kind === "ferry", open = deck || !!place.inside.mill; if (open) { want.eye.y -= 1.0; want.at.y += 1.5; } // under the open sky the horizon belongs in the picture
      if (cave) { want.eye.addScaledVector(s, 1.5); want.at.addScaledVector(s, 1.9); } // the jet stays in sight beside the rocket
      if (!cave) {
        // In the tunnel the eye keeps to its middle, so that no wall comes between.
        const [ax, ay] = tunnelCentre(place, p.z), [ex, ey] = tunnelCentre(place, want.eye.z), [tx, ty] = tunnelCentre(place, want.at.z);
        want.eye.x = ex + (p.x - ax) * 0.55; want.eye.y = ey + (p.y - ay) * 0.55 + 1.4; want.at.x = tx * 0.6 + p.x * 0.4; want.at.y = ty * 0.6 + p.y * 0.4;
      }
      if (place.inside.shaft) {
        // Up the stairwell: the eye hangs below the rocket before the open side of the house and looks up. At the top it rises through the hole and settles behind the rocket.
        const well = shaftOf(place), rise = MathUtils.smoothstep(p.y, CAVE_FLOOR - 1.5, CAVE_FLOOR + 3.4), near1 = inShaft(place, st.rocket.pos) ? 1 - rise : 0; climbing += (near1 - climbing) * (dt ? 1 - Math.exp(-5 * dt) : 1); if (fresh) climbing = near1;
        if (climbing > 0.001) { u.set(p.x * 0.35, Math.max(well.low + 1.4, p.y - 3.1), well.z + 8.6); q3.set(p.x * 0.5, p.y + 2.7, well.z - 1.4); want.eye.lerp(u, climbing); want.at.lerp(q3, climbing); want.fov = MathUtils.lerp(want.fov, 60, climbing); }
      }
      const foot = place.inside.falls;
      if (place.inside.heap) {
        // The hall: the eye stands behind the rocket and a little over it, and the picture always holds the whole heap with its three carrots.
        const heap = place.inside.heap.holes, z = caveZ(place), narrow = Math.max(0, 1.35 - camera.aspect); want.eye.set(p.x * 0.72 + 0.9, p.y + 2.7, Math.min(p.z + 7.6 + 2 * narrow, z + 11.9)); want.at.set(p.x * 0.30, CAVE_FLOOR + 2.5, heap[1][2]); want.fov = 50 + 16 * narrow;
      }
      if (!cave || !foot) { entered = -1; aside = closer = 0; }
      else {
        entered = entered < 0 ? 0 : entered + dt;
        // While the eye is still in the tunnel it keeps to the middle, or it would look behind the wall when it turns.
        const deep = MathUtils.smoothstep(-want.eye.z, place.inside.length - 4, place.inside.length + 1);
        if (deep < 1) { const [ex, ey] = tunnelCentre(place, want.eye.z), dx = want.eye.x - ex, dy = want.eye.y - ey, d = Math.hypot(dx, dy); if (d > PAIR.tunnel) { const k = MathUtils.lerp(PAIR.tunnel / d, 1, deep); want.eye.x = ex + dx * k; want.eye.y = ey + dy * k; } }
        const f = st.fires[0], frozen = st.phase === "inside" && (st.falls ?? 0) < 1 && !!f && f.size > 0.02, half = Math.min(1, Math.tan((want.fov * Math.PI) / 360) * camera.aspect), s1 = q3.set(-v.z, 0, v.x);
        /** How far a place stands to the right of the middle, in radians. */
        const right = (x: number, z: number) => { u.copy(want.at).sub(want.eye).setY(0).normalize(); s1.set(-u.z, 0, u.x); const dx = x - want.eye.x, dz = z - want.eye.z; return Math.atan2(dx * s1.x + dz * s1.z, dx * u.x + dz * u.z); };
        const lo = -Math.atan(half * (buttons > 0 ? PAIR.free : PAIR.buttons)), hi = Math.atan(half * (buttons > 0 ? PAIR.buttons : PAIR.free)); let to = 0;
        if (frozen) {
          const a = right(foot.pos[0], foot.pos[2]), b = right(f.pos[0], f.pos[2]), first = entered < PAIR.look;
          if (first) to = a - (lo + hi) / 2; else if (Math.abs(a) < 1.5 && Math.abs(b) < 1.5) { const l = Math.min(a, b) - lo, h = Math.max(a, b) - hi; to = l < h ? (l + h) / 2 : MathUtils.clamp(0, h, l); }
          // The rocket never leaves the picture: the player steers all the time.
          const c = right(p.x, p.z), room = Math.atan(half * PAIR.rocket); to = MathUtils.clamp(MathUtils.clamp(to, c - room, c + room), -PAIR.most, PAIR.most);
        }
        const look1 = frozen && entered < PAIR.look ? 1 : 0; aside += (to - aside) * (1 - Math.exp(-(look1 ? 6 : 3) * dt)); closer += (look1 - closer) * (1 - Math.exp(-(look1 ? 5 : 3) * dt));
        want.at.sub(want.eye).applyAxisAngle(u.set(0, 1, 0), -aside).add(want.eye); want.at.y += 1.6 * closer; want.fov = MathUtils.lerp(want.fov, PAIR.fov, closer);
      }
      // Out of the belly or the box it goes straight up: the eye stays below the roof and looks after the rocket.
      if (st.phase === "exit" && (place.opening.kind === "mouth" || place.opening.kind === "present" || place.opening.kind === "window" || place.opening.kind === "lid")) { want.eye.y = Math.min(want.eye.y, 2.2); want.at.y = Math.min(want.at.y, 5.5); }
      // The whale thanks: the eye goes to the side of its bow, sees face, tail and fountain, and rises after the rocket.
      if (deck && st.phase === "exit") { const z = caveZ(place), up1 = Math.max(0, p.y - (CAVE_FLOOR + 3.8)), wide = Math.max(1, 1.25 / camera.aspect); const back = wide * (1 + Math.min(9, up1) * 0.035); want.eye.set(10.5 * back, CAVE_FLOOR + 1.4 + up1 * 0.10, z - 2 - 15.0 * back); want.at.set(-0.2, CAVE_FLOOR + 0.4 + up1 * 0.40, z - 3.6); want.fov = 52; }
      else if (deck) holdDeck(st, place, dt);
      // The great gust: the eye swings out over the rail to the side where the sun stands behind the mill, and looks up after the rocket.
      else if (place.inside.mill && st.phase === "exit") {
        const z = caveZ(place), now = Math.atan2(p.x, p.z - z), up1 = p.y - (CAVE_FLOOR + 3.8), goal = Math.atan2(0.5, 0.7) + 0.22; if (gustFrom === null) gustFrom = goal + Math.atan2(Math.sin(now - goal), Math.cos(now - goal));
        const a = MathUtils.lerp(gustFrom, goal, MathUtils.smootherstep(st.t, 0.2, 2.6)), far = 19.5 * Math.max(1, 1.3 / camera.aspect); want.eye.set(Math.sin(a) * far, CAVE_FLOOR + 5.2, z + Math.cos(a) * far); want.at.set(p.x * 0.35, CAVE_FLOOR + 5.0 + Math.max(0, up1) * 0.55, z + (p.z - z) * 0.35); want.fov = 52;
      }
      // The roof opens: the eye goes low to the way in and looks up, so that the petals, the blue sky, the fountain and the rain of vegetables are in one picture.
      else if (place.inside.heap && st.phase === "exit") { const z = caveZ(place), k = MathUtils.smootherstep(st.t, 0.1, 1.5), up1 = Math.max(0, p.y - (CAVE_FLOOR + 3.8)); want.eye.lerp(u.set(p.x * 0.3 + 1.2, CAVE_FLOOR + 1.5, z + 11.7), k); want.at.lerp(u.set(p.x * 0.5, CAVE_FLOOR + 5.6 + Math.min(up1, 12) * 0.55, z - 3), k); want.fov = MathUtils.lerp(want.fov, 66, k); }
      // The ball opens like a flower: the eye stands low at the way in and looks up, past the rocket, at petals, stars and the top of the tree.
      else if (place.inside.hall && st.phase === "exit") { const z = caveZ(place), k = MathUtils.smootherstep(st.t, 0.1, 1.3), up1 = Math.max(0, p.y - (CAVE_FLOOR + 3.8)); want.eye.lerp(u.set(p.x * 0.5 + 1.4, CAVE_FLOOR + 1.5, Math.min(z + 11.2, p.z + 12)), k); want.at.lerp(u.set(p.x * 0.7 - 0.6, CAVE_FLOOR + 6.4 + Math.min(up1, 14) * 0.6, z - 4), k); want.fov = MathUtils.lerp(want.fov, 66, k); }
      else if (place.inside.heap) { /* placed above */ }
      else if (cave && climbing < 0.98) {
        const off = () => { s.copy(want.at).sub(want.eye); u0.copy(p).sub(want.eye); return s.angleTo(u0); }, free = Math.min(Math.max(0.3, off()), 0.3 + 1.2 * Math.abs(aside) + 0.4 * closer);
        if (place.inside.shaft) {
          // Under the roof the eye never comes near a slope or an end wall.
          const ends = roofEnds(place), wideAt = roofHalf(want.eye.y) - 2.4, x = MathUtils.clamp(want.eye.x, -wideAt, wideAt), z = MathUtils.clamp(want.eye.z, ends.back + 2, ends.front - 2.6);
          want.at.x += (x - want.eye.x) * 0.5; want.at.z += (z - want.eye.z) * 0.5; want.eye.x = x; want.eye.z = z;
        } else if (!open) {
          // Never outside the rock.
          const z = caveZ(place), far = place.inside.caveR - 1.6; s.set(want.eye.x, 0, want.eye.z - z); if (want.eye.z < -place.inside.length && s.length() > far) { s.setLength(far); want.eye.x = s.x; want.eye.z = z + s.z; }
        }
        // Where the wall leaves no room behind the rocket, the view tips down and keeps the rocket in the picture. Everywhere else it stays as it is.
        const over = off() - free; if (st.phase !== "exit" && over > 0) {
          // The picture keeps its heading, so it does not spin when the rocket turns at the wall. A wider lens holds both, the rocket below and what burns before it.
          const long = s.length(), much = MathUtils.smoothstep(over, 0, 0.3) * (1 - climbing); want.fov += 16 * much;
          const most = Math.atan(0.74 * Math.min(Math.tan((want.fov * Math.PI) / 360), 1 / camera.aspect)), down = Math.min(1.35, Math.atan2(-u0.y, Math.max(0.01, u0.dot(v))) - most + 0.05); side1.copy(v).multiplyScalar(Math.cos(down)); side1.y = -Math.sin(down);
          want.at.copy(want.eye).addScaledVector(s.divideScalar(long).lerp(side1, much).normalize(), long);
          const left = off() - Math.max(free, most); if (left > 0) want.at.copy(want.eye).add(s.applyAxisAngle(side1.crossVectors(s, u0).normalize(), left * (1 - climbing)));
        }
      }
    } else {
      // From far with a long lens: the rocket, both rocks and the egg stay in the free part for every place in the arena.
      const t = Math.tan((BOSS.fov * Math.PI) / 360), back = Math.min(48, Math.max(BOSS.wide / (t * camera.aspect), BOSS.high / t));
      want.eye.set(p.x * 0.125, p.y * 0.2 + 3.4, back); want.at.set(p.x * 0.125, p.y * 0.16 + 0.5, -7); want.fov = BOSS.fov;
      if (place.boss === "glove") {
        // The eye of the glove shows where the next blow comes, so the rocket must not cover it. From higher up the rocket lies lower in the picture than the eye of the glove. A rocket that flies high passes over it, seen from lower down.
        const far = back - PALM.z, k = -PALM.z / back, fight = st.phase === "boss" && st.boss?.act !== "out"; if (p.y > 0.5) over1 = true; else if (p.y < 0) over1 = false;
        const need = over1 ? MathUtils.clamp((p.y * (1 + k) - PALM.y - PALM.over) / k, PALM.low, PALM.high) : MathUtils.clamp((p.y * (1 + k) - PALM.y + PALM.gap) / k, PALM.high, PALM.top), near = 1 - MathUtils.smoothstep(Math.abs(p.x * far / back - want.eye.x * k), 1.8, 3.4);
        const to = fight ? MathUtils.lerp(PALM.high, need, near) : want.eye.y; if (!dt || st.phase === "bossIntro") lift = to; else lift += (to - lift) * (1 - Math.exp(-2.2 * dt)); want.eye.y = lift;
      }
      // After the high five of the glove the eye follows the ring of light up the tree, to the star.
      if (place.boss === "glove" && st.boss?.act === "out") { const k = MathUtils.smootherstep(st.boss.t, 4.1, 5.5); want.at.lerp(q3.set(0, 6.4, -30), k); want.eye.y += 1.4 * k; want.fov += 5 * k; }
    }
  };

  return {
    camera, still,
    kick(along, k) { push = Math.max(push, along); shake = Math.max(shake, k); },
    cut() { fresh = true; follows = false; film.t = 99; },
    show(pos, normal, place) {
      film.t = 0; film.up.set(...pos).normalize();
      // The eye stands before the opening, 10 m down its slope, and looks into it.
      film.stand.set(...normal).addScaledVector(film.up, -film.up.dot(side1.set(...normal))); if (film.stand.length() < 0.08) film.stand.copy(last.eye).addScaledVector(film.up, -film.up.dot(last.eye));
      if (place.mirrors) { film.stand.set(...place.opening.gate!).addScaledVector(film.up, -film.up.dot(q3.set(...place.opening.gate!))).normalize().multiplyScalar(Math.sin(15 / GLOBE_R)).addScaledVector(film.up, Math.cos(15 / GLOBE_R)); return; } // all five balls belong in the picture
      // The nearest direction in which no tree stands between.
      const ahead = q3.copy(film.stand).normalize(); let least = 1e9;
      for (const turnBy of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) {
        u0.copy(ahead).applyAxisAngle(film.up, turnBy); side1.crossVectors(film.up, u0); let bad = Math.abs(turnBy) * 1.2;
        for (const t of place.trees) { s.set(...t.dir).multiplyScalar(GLOBE_R); const d = s.dot(u0), off = Math.abs(s.dot(side1)); if (s.dot(film.up) > 0 && d > 0.5 && d < 12 && off < 2.4) bad += 2.4 - off; }
        if (bad < least) { least = bad; film.stand.copy(u0); }
      }
      film.stand.multiplyScalar(Math.sin(11 / GLOBE_R)).addScaledVector(film.up, Math.cos(11 / GLOBE_R));
    },
    setSide(side) { buttons = side === "left" ? -1 : 1; },
    place(st, place, dt, calm) {
      clock += dt;
      if (st.phase !== phase) {
        const next = spaceOf(st.phase, space, !!place.track);
        // Into the mouth and into the greenhouse it is a cut: a flight around them would go through them.
        if (next !== space || !phase || (st.phase === "enter" && (place.opening.kind === "mouth" || place.opening.kind === "greenhouse"))) fresh = true; else blend = 1;
        space = next; phase = st.phase;
      }
      aim(st, place, dt);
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
      // The window looks past the middle, toward the buttons. Nothing turns, so the fight keeps its shape.
      shift = space === "boss" ? BOSS.shift * buttons : 0;
      if (shift) camera.setViewOffset(1000 * camera.aspect, 1000, shift * 500 * camera.aspect, 0, 1000 * camera.aspect, 1000); else if (camera.view?.enabled) camera.clearViewOffset();
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      still.fov = camera.fov; still.aspect = camera.aspect; still.position.copy(want.eye); still.up.copy(want.up); still.lookAt(want.at); still.updateMatrixWorld(); still.projectionMatrix.copy(camera.projectionMatrix); still.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    },
  };
}
