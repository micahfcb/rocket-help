/**
 * How the winged unicorn acts. Pure numbers: an act and its clock go in, one pose comes out. No drawing here.
 *
 * Who it is: a vain star of the stage. Every pause is a small show, and it checks whether you look. The grand dark wings are its
 * pride, and they are only paint: water makes them heavy and it is ashamed. The eyes and the ears carry the acting, the wings follow late.
 *
 * The names of the acts and fields come from the plan of the red planet. Every field may be missing.
 */
const BODY = ["x", "y", "z", "roll", "yaw", "pitch", "tall"] as const;
const FACE = ["hx", "hy", "hz", "hroll", "hyaw", "hpitch", "earL", "earR", "earBack", "lidL", "lidR", "lowL", "lowR", "ang", "lookX", "lookY", "cross", "gaze", "eyes", "open", "wide", "smile", "pucker", "mouthX", "cheek", "blush"] as const;
/** Each wing. `a` upper arm and `b` forearm: radians from straight up, + is outward. `fan` 0 hanging cloak, 1 open fan from `out` (outer feather, radians from straight down) to `in`. `sweep` turns it to the player, `front` moves it in front of the body. */
const WING = ["a", "b", "fan", "out", "in", "sweep", "front", "lift", "mess"] as const;
const REST = ["chest", "step", "legs", "tuck", "wag", "charge", "flash", "breath", "halo", "paint", "long", "puffs", "flap", "bubble", "bubbleUp", "pop", "bow", "rail", "shake", "toss", "spray"] as const;
type Name = (typeof BODY)[number] | (typeof FACE)[number] | `${"L" | "R"}_${(typeof WING)[number]}` | (typeof REST)[number];
const NAMES: Name[] = [...BODY, ...FACE, ...(["L", "R"] as const).flatMap((e) => WING.map((w): Name => `${e}_${w}`)), ...REST];
export type Pose = Record<Name, number>;
/** The folded cloak, the same angles as FOLD in art/unicorn.py. */
export const FOLD = { a: 0.646, b: -0.052 };
export const newPose = (): Pose => { const p = {} as Pose; for (const n of NAMES) p[n] = 0; p.tall = p.eyes = p.wide = p.long = 1; for (const e of ["L", "R"] as const) { p[`${e}_a`] = FOLD.a; p[`${e}_b`] = FOLD.b; p[`${e}_out`] = 2.2; p[`${e}_in`] = 0.35; } return p; };
const ZERO = newPose(), SHOWN = newPose();
export function copyPose(to: Pose, from: Pose): void { for (let i = 0; i < NAMES.length; i++) to[NAMES[i]] = from[NAMES[i]]; }
export function blendPose(out: Pose, a: Pose, b: Pose, k: number): void { for (let i = 0; i < NAMES.length; i++) { const n = NAMES[i]; out[n] = a[n] + (b[n] - a[n]) * k; } }

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 0 before a, 1 after b, soft at both ends. */
export const ramp = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Like ramp, but fast at the start. */
const snap = (t: number, a: number, b: number) => { const k = 1 - clamp((t - a) / (b - a)); return 1 - k * k * k; };
/** Goes too far and comes back. */
const over = (t: number, a: number, b: number, much = 1.7) => { const k = clamp((t - a) / (b - a)) - 1; return 1 + (much + 1) * k * k * k + much * k * k; };
const hump = (t: number, a: number, b: number) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
/** Up, a while on top, and down. */
const hold = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));
const ring = (t: number, speed: number, die: number) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * die));

/** What a pose needs to know besides the act. */
export type Cue = {
  t: number; len: number; clock: number; stage: number;
  /** -1, 0, 1 and the same number moving softly. */ side: number; turn: number;
  /** Seconds since the place is chosen, or under 0. */ lock: number;
  /** 0 to 1, moving softly. */ wet: number;
  /** 0 to 1, moving softly: it hides behind its wings. */ hide: number;
  fake: boolean; react: number; wrong: number;
  /** Counts the pauses, so that each has its own little show. */ show: number;
  /** Speed to the side, metres in a second. */ speed: number;
  /** 1: time for a show. 0: something bothers it. */ free: number;
};

type Side = "L" | "R";
const SIDES: readonly Side[] = ["L", "R"];
/** Moves a wing toward a shape. */
function wing(p: Pose, e: Side, a: number, b: number, fan: number, out: number, inn: number, sweep = 0, k = 1): void {
  p[`${e}_a`] += (a - p[`${e}_a`]) * k; p[`${e}_b`] += (b - p[`${e}_b`]) * k; p[`${e}_fan`] += (fan - p[`${e}_fan`]) * k; p[`${e}_out`] += (out - p[`${e}_out`]) * k; p[`${e}_in`] += (inn - p[`${e}_in`]) * k; p[`${e}_sweep`] += (sweep - p[`${e}_sweep`]) * k;
}
const wings = (p: Pose, a: number, b: number, fan: number, out: number, inn: number, sweep = 0, k = 1) => { for (const e of SIDES) wing(p, e, a, b, fan, out, inn, sweep, k); };
/** The grand open wings: the show of a star. */
const GRAND = [0.98, 0.42, 1, 2.45, 0.35] as const;
/** Lids 0 open to 1 shut, `ang` over 0 is angry and under 0 is sad, `eyes` is the size. */
function lids(p: Pose, l: number, r: number, low: number, ang: number, eyes = 1, k = 1): void { p.lidL += (l - p.lidL) * k; p.lidR += (r - p.lidR) * k; p.lowL += (low - p.lowL) * k; p.lowR += (low - p.lowR) * k; p.ang += (ang - p.ang) * k; p.eyes += (eyes - p.eyes) * k; }
function mouth(p: Pose, open: number, wide: number, smile: number, pucker = 0, k = 1): void { p.open += (open - p.open) * k; p.wide += (wide - p.wide) * k; p.smile += (smile - p.smile) * k; p.pucker += (pucker - p.pucker) * k; }
function stare(p: Pose, x: number, y: number, k = 1): void { p.lookX += (x - p.lookX) * k; p.lookY += (y - p.lookY) * k; p.gaze *= 1 - k; }

/** It floats with its rail, breathes, and looks at you from above, very pleased. */
function rest(p: Pose, c: Cue): void {
  const w = c.clock * 1.9;
  p.y = 0.08 * Math.sin(w); p.roll = 0.02 * Math.sin(w * 0.5); p.chest = 0.03 * Math.sin(w + 0.6); p.gaze = 1; p.hpitch = -0.05; p.hroll = 0.04 * Math.sin(w * 0.5 + 1); p.wag = Math.sin(w * 1.1);
  lids(p, 0.26, 0.26, 0.16, -0.12); mouth(p, 0.10, 1.1, 0.75); p.halo = 0.35;
  for (const e of SIDES) { p[`${e}_a`] += 0.05 * Math.sin(w + 0.4); p[`${e}_b`] += 0.06 * Math.sin(w - 0.2); p[`${e}_fan`] = 0.05 + 0.04 * Math.sin(w - 0.6); }
}

/** Four little shows. Each has its own outline, and each ends with a look at you. */
export const SHOW = 1.9;
function idle(p: Pose, c: Cue): void {
  const t = c.t % SHOW;
  switch ((c.show + Math.floor(c.t / SHOW)) % 4) {
    case 0: { // One wing comes up like a mirror. What a beautiful unicorn!
      const k = hold(t, 0.05, 0.45, 1.35, 1.75), wink = hold(t, 1.0, 1.08, 1.28, 1.4); wing(p, "R", 1.25, 0.35, 0.75, 1.9, 0.6, 0.55, k); p.hyaw += 0.55 * k; p.hroll -= 0.20 * k; p.hpitch -= 0.10 * k; p.yaw += 0.18 * k; p.roll -= 0.05 * k; stare(p, 0.45, 0.05, k * (1 - wink)); const f = Math.max(0, Math.sin(t * 24)) * 0.45 * k; lids(p, 0.32 + f, 0.32 + f, 0.3, -0.35, 1.06, k); lids(p, 0.2, 1, 0.5, 0, 1.06, wink); mouth(p, 0.05, 0.9, 1.1, 0.2, k); p.blush = 0.8 * k; p.halo += 0.6 * k; break;
    }
    case 1: { // Ladies and gentlemen: the wings open, a deep bow, and an eye that counts the claps.
      const k = hold(t, 0, 0.35, 1.4, 1.75), bow = hold(t, 0.35, 0.65, 1.15, 1.45), peek = hold(t, 0.8, 0.88, 1.15, 1.25); wings(p, GRAND[0] + 0.15 * bow, GRAND[1] + 0.3 * bow, 1, GRAND[3] - 0.3 * bow, 0.35, 0.35 * bow, k); p.hpitch += -0.22 * (k - bow) + 0.52 * bow; p.hy -= 0.32 * bow; p.hz += 0.28 * bow; p.pitch += 0.14 * bow; lids(p, 1, 1, 0.4, 0, 1, bow); lids(p, 0, 1, 0, -0.2, 1.2, peek); mouth(p, 0.08, 1.2, 1.1, 0, k); p.tall += 0.05 * (k - bow); break;
    }
    case 2: { // The great toss of the hair.
      const wind = hold(t, 0, 0.35, 0.42, 0.55), toss = hold(t, 0.42, 0.62, 1.35, 1.7); p.hroll += 0.34 * wind - 0.32 * toss; p.hyaw += 0.45 * wind - 0.38 * toss; p.hpitch += 0.28 * wind - 0.26 * toss; p.toss = wind * -0.8 + toss * 1.2; p.roll += 0.10 * wind - 0.08 * toss; p.y += 0.12 * hump(t, 0.42, 0.8); lids(p, 1, 1, 0.5, 0, 1, wind); lids(p, 0.45, 0.45, 0.2, -0.3, 1.05, toss); mouth(p, 0.22, 1.1, 1.2, 0, toss); p.halo += 1.1 * hump(t, 0.6, 1.3); wing(p, "L", 0.80, 0.15, 0.25, 1.1, 0.3, 0.2, toss); break;
    }
    default: { // A tap dance on the rail.
      const k = hold(t, 0, 0.2, 1.5, 1.75), b = t * 12.5; p.step = b; p.legs = k; p.y += 0.26 * k * Math.abs(Math.sin(b)); p.x += 0.42 * k * Math.sin(b * 0.5); p.roll += 0.12 * k * Math.sin(b * 0.5 + 0.6); p.hroll -= 0.16 * k * Math.sin(b * 0.5 + 0.2); p.tall += 0.06 * k * Math.sin(b * 2); for (const e of SIDES) wing(p, e, 0.74, 0.05 + 0.12 * Math.sin(b + (e === "L" ? 0 : 2)), 0.12, 0.9, 0.1, 0.12, k); lids(p, 0.1, 0.1, 0.35, -0.2, 1.08, k); mouth(p, 0.45, 1.25, 1.1, 0, k); p.earL += 0.2 * k * Math.sin(b); p.earR -= 0.2 * k * Math.sin(b);
    }
  }
}

/** Where its nose points for a wave to that side. */
const AIM = 0.42;
function sign(p: Pose, c: Cue): void {
  const { t, len, turn } = c, k = clamp(t / len), high = ramp(c.lock, 0, 0.2), end = len - t, coil = ramp(0.42 - end, 0, 0.3), air = snap(k, 0.02, 0.9), open = over(t, 0.05, 0.75, 1.6), sip = Math.abs(Math.sin(t * 5.2));
  p.hyaw += turn * AIM; p.hroll -= turn * 0.10;
  if (c.fake) { // It cannot hold back the giggles: the cheeks stay small and one eye peeks.
    const ha = Math.sin(t * 27), g = ramp(t, 0.15, 0.35); wings(p, 0.85, 0.35, 0.8, 1.9, 0.35, 0.1, open * 0.8); p.y += 0.07 * ha * g; p.hroll += 0.10 * ha * g + 0.12; p.hy += 0.05 * ha * g; lids(p, 1, 0.95, 0.75, -0.1, 1, g); const peek = hold(t, 0.8, 0.9, 1.5, 1.6); lids(p, 0.95, 0.1, 0.3, -0.2, 1.1, peek); mouth(p, 0.12, 1.35, 1.35, 0, 1); p.cheek = 0.25 + 0.08 * ha; p.blush = 0.9 * g; p.charge = k * (0.75 + 0.25 * (Math.sin(t * 23) > 0 ? 1 : 0)); p.halo = 0.5 + 0.8 * k; return;
  }
  // A deep breath: the chest and the cheeks fill, the grand wings open behind it, and the light climbs in the horn.
  wings(p, GRAND[0] + 0.10 * high, GRAND[1] + 0.05 * high, 1, GRAND[3] + 0.18 * high, 0.35, -0.12 - 0.25 * coil, open);
  p.chest += 0.20 * air + 0.05 * sip * (1 - coil); p.tall += 0.05 * air - 0.06 * coil; p.hy += 0.10 * air; p.hz -= 0.14 * air + 0.30 * coil; p.hpitch += -0.16 * air - 0.10 * coil; p.y += 0.25 * air; p.tuck = 0.5 * air;
  p.cheek = 0.75 * air + 0.55 * coil; p.charge = clamp(k * 1.04); p.flash = 0.35 * coil * (Math.sin(t * 50) > 0 ? 1 : 0.3); p.halo = 0.2 + 1.5 * ramp(k, 0.75, 1);
  mouth(p, 0.55, 0.55, 0, 0.4, 1 - high); mouth(p, 0.02, 0.45, -0.3, 0.7, high); lids(p, 0.08, 0.08, 0.05, 0.25, 1.05, open); lids(p, 0.20, 0.20, 0.30, 0.75, 1.14, high); p.cross = 0.35 * coil; p.earBack = 0.35 * high + 0.4 * coil; p.earL += 0.12 * air; p.earR += 0.12 * air; p.shake = 0.8 * coil + 0.15 * high; p.toss = -0.3 * coil; p.blush = 0.9 * air;
}

function blow(p: Pose, c: Cue): void {
  const { t, len, turn } = c, k = clamp(t / len), go = snap(t, 0, 0.14), last = ramp(k, 0.78, 1), full = go * (1 - last), w = Math.sin(t * 31);
  p.hyaw += turn * AIM; p.hroll -= turn * 0.06; p.charge = 1 - 0.85 * ramp(k, 0.05, 0.95); p.breath = full;
  if (c.fake) { p.hz += 0.25 * full; p.cheek = 0.25 * full; mouth(p, 0.5, 0.5, 0, 0.9, full); lids(p, 0.15, 1, 0.5, -0.2, 1.05); wings(p, 0.8, 0.3, 0.5, 1.6, 0.4, 0.2, full); mouth(p, 0.4, 1.35, 1.35, 0, last); lids(p, 0.9, 0.9, 0.7, -0.1, 1, last); p.y += 0.06 * Math.sin(t * 27) * last; p.blush = 0.8; return; }
  // Everything goes forward: the head shoots out, the wings clap to the front, and the hair flies back.
  p.hz += 0.62 * full; p.hy -= 0.08 * full; p.hpitch += 0.16 * full; p.pitch += 0.12 * full; p.z += 0.2 * full; p.tall += -0.04 * full; p.chest += 0.10 * (1 - k) - 0.05 * last; p.cheek = 1.15 * (1 - ramp(k, 0, 0.75)); p.tuck = 0.9 * full;
  wings(p, 1.05, 0.62, 0.9, 1.95 + 0.08 * w, 0.5, 0.62, full); p.shake = 0.35 * full; p.toss = 1.2 * full + 0.1 * w * full; p.halo = 0.7 * full; p.flash = 0.6 * (1 - ramp(t, 0, 0.25));
  mouth(p, 1.15 + 0.12 * w, 0.72, 0, 1, full); lids(p, 0.42, 0.42, 0.5, 0.65, 1.02, full); p.earBack = 0.9 * full; p.blush = 0.7;
  // Phew. It forgot that a star does not pant.
  mouth(p, 0.35, 0.8, -0.1, 0.1, last); lids(p, 0.55, 0.55, 0.35, -0.5, 0.96, last); p.hy -= 0.12 * last;
}

/** Heavy, wet and ashamed on its rail. The horn stays quiet, because the water aims at it. */
export const SHAKE = 0.95;
function perch(p: Pose, c: Cue): void {
  const { t, len } = c, down = snap(t, 0, 0.16), land = t - 0.12, dry = len - t < SHAKE ? ramp(t, len - SHAKE, len - SHAKE + 0.12) * (1 - ramp(t, len - 0.12, len)) : 0, still = 1 - dry, q = (t - 0.55) % 1.7, up = t > 0.55 ? hump(q, 0.1, 0.75) ** 0.7 * still : 0, look = t > 0.55 ? hold(q, 0.75, 0.95, 1.4, 1.6) * still : 0, e: Side = Math.floor((t - 0.55) / 1.7) % 2 ? "L" : "R", s = e === "L" ? -1 : 1;
  p.y = -0.10 * down * Math.exp(-Math.max(0, land) * 5) + 0.05 * ring(land, 15, 4); p.rail = 0.30 * ring(land, 13, 3.6); p.tall += -0.05 * down - 0.22 * hump(land, 0, 0.22); p.roll = 0.03 * Math.sin(c.clock * 1.4) * still; p.halo = 0.15 + 0.6 * Math.max(0, Math.sin(c.clock * 7)) * down;
  p.hpitch += 0.20 * down; p.hy -= 0.20 * down; p.hz += 0.12 * down; p.hroll = 0.02 * Math.sin(c.clock * 1.4); p.earL += 0.62 * down; p.earR += 0.62 * down; p.earBack = 0.2; p.chest += 0.05 * Math.sin(t * 7); p.wag *= 0.15;
  wings(p, 0.84, 0.80, 0.55, 0.62, -0.08, 0.22, down); p.L_lift = p.R_lift = -0.42 * down; // the arms sink outward, and the feathers hang down
  lids(p, 0.34, 0.34, 0.22, -0.95, 1.08, down); mouth(p, 0.16 + 0.10 * Math.sin(t * 7), 0.85, -0.9, 0, down); p.gaze = 1;
  // One wing tries. Up... up... no.
  const strain = 0.05 * Math.sin(t * 44) * up; wing(p, e, 0.72 + strain, 0.18 + strain, 0.7, 1.15, 0.2, 0.2, up * 0.9); p[`${e}_lift`] *= 1 - 0.8 * up; lids(p, 0.62, 0.62, 0.65, 0.2, 1, up); mouth(p, 0.05, 1.15, -0.6, 0, up); p.hyaw += s * 0.10 * (up + look); p.hroll += s * 0.05 * up; p.roll -= s * 0.04 * up; p.cheek = 0.45 * up; p.tall += 0.05 * up; stare(p, s * 0.75, -0.25, up * 0.8 + look * 0.6);
  // Before the end it shakes like a wet dog: first the head, then the body, then the wings fly around.
  const w = t * 34; if (dry > 0) { p.roll += 0.20 * dry * Math.sin(w); p.hroll += 0.42 * dry * Math.sin(w + 1.1); p.hyaw += 0.25 * dry * Math.sin(w + 0.5); lids(p, 1, 1, 1, 0, 0.95, dry); mouth(p, 0.35, 1.1 + 0.4 * Math.sin(w), 0, 0, dry); p.mouthX = 0.12 * dry * Math.sin(w + 2); p.earL += 0.7 * dry * Math.sin(w + 2); p.earR -= 0.7 * dry * Math.sin(w + 2); for (const [i, f] of SIDES.entries()) { wing(p, f, 0.95 + 0.35 * Math.sin(w - 0.9 + i * 3), 0.5 + 0.4 * Math.sin(w - 1.4 + i * 3), 0.9, 1.7, 0.4, 0.3 * Math.sin(w - 1.2), dry); p[`${f}_mess`] = dry; } p.spray = dry; p.toss = 1.3 * dry * Math.sin(w - 0.8); p.y += 0.1 * dry; }
}

function hurt(p: Pose, c: Cue): void {
  const { t } = c, hit = Math.exp(-t * 7), jump = hump(t, 0, 0.5), look = hold(t, 0.5, 0.65, 1.1, 1.3);
  // Pfff! One light is out. It jumps, and then tries to see its own horn.
  p.y += 0.75 * jump; p.legs = jump; p.step = t * 34; p.hroll += 0.34 * ring(t, 21, 3.4); p.hpitch -= 0.25 * hit; p.tall += 0.14 * jump - 0.16 * hump(t, 0.5, 0.68); p.shake = hit; p.flash = t < 0.4 ? (Math.sin(t * 70) > 0 ? 1.2 : 0) : 0; p.rail = -0.12 * jump + 0.12 * ring(t - 0.5, 15, 5);
  wings(p, 1.15, 0.65, 0.9, 2.1, 0.4, -0.1, jump); for (const e of SIDES) p[`${e}_mess`] = hit;
  lids(p, 0, 0, 0, -0.4, 1.28, 1 - ramp(t, 1.1, 1.35)); mouth(p, 1.0, 0.75, 0, 0.3, 1 - ramp(t, 0.45, 0.6)); mouth(p, 0.12, 0.6, -0.8, 0.2, look); stare(p, 0, 0.75, look); p.cross = 0.55 * look; p.earL += 0.5 * hit; p.earR += 0.5 * hit; p.earBack = 0.5; p.hpitch -= 0.12 * look; p.halo = 1.4 * hit;
}

/** The curtain: both wings are closed in front of the face. Then it opens them, and there it is. */
function intro(p: Pose, c: Cue): void {
  const k = clamp(c.t / c.len), open = over(k, 0.52, 0.80, 1.9), done = ramp(k, 0.86, 1), shut = 1 - ramp(k, 0.50, 0.62), peek = hold(k, 0.30, 0.36, 0.44, 0.50);
  for (const e of SIDES) { wing(p, e, 0.55 - 0.45 * shut, -0.18 - 0.30 * shut + (e === "R" ? 0.35 * peek : 0), 0.12, 0.35, -0.2, 0, shut); p[`${e}_front`] = 1 - ramp(k, 0.56, 0.74); wing(p, e, GRAND[0] + 0.1, GRAND[1], 1, GRAND[3], 0.35, 0.1, (1 - shut) * open * (1 - done)); }
  p.hpitch -= 0.20 * (1 - shut) * (1 - done); p.tall += 0.10 * hump(k, 0.52, 0.85); lids(p, 0.1, 0.1, 0.3, -0.2, 1.15, (1 - shut) * (1 - done)); mouth(p, 0.7, 1.3, 1.2, 0, (1 - shut) * (1 - done)); p.halo = 1.8 * hump(k, 0.55, 1); p.flash = 0.6 * hump(k, 0.55, 0.9);
}

/** Seconds of the exit. The rules only wait: every step below happens while `boss.pos` stands still. */
export const FAREWELL = { run: 0.7, fall: 2.0, small: 2.25, like: 3.6, burp: 4.5, pop: 6.1, trot: 5.0, gone: 7.0 };
/** The rainbow bridge: its middle and radius, in metres from the middle of the boss at the floor of its hooves. */
export const BRIDGE = { x: 4.4, r: 4.4, high: 0.62 };
function out(p: Pose, c: Cue): void {
  const { t } = c, F = FAREWELL, shock = hold(t, 0.1, 0.25, F.small + 0.2, F.like), look1 = hold(t, 2.55, 2.68, 2.98, 3.08), look2 = hold(t, 3.08, 3.2, 3.5, 3.6), like = ramp(t, F.like, F.like + 0.25), burp = hold(t, F.burp - 0.3, F.burp - 0.08, F.burp + 0.35, F.burp + 0.6), trot = ramp(t, F.trot, F.trot + 0.3);
  p.roll = p.y = 0; p.rail = 0; p.halo = 0; p.flash = t < 0.35 ? (Math.sin(t * 60) > 0 ? 1 : 0) : 0; p.y += 0.3 * hump(t, 0, 0.35);
  // The paint runs, the wings hang, and then the long feathers are gone.
  p.paint = ramp(t, F.run, F.fall - 0.05); wings(p, 0.95, 0.55, 0.3, 0.9, 0.1, 0.1, ramp(t, 0.1, 0.5)); p.long = 1 - ramp(t, F.fall, F.small); p.puffs = t < F.small - 0.1 ? 0 : over(t, F.small - 0.1, F.small + 0.3, 3.5);
  lids(p, 0, 0, 0, -0.6, 1.2, shock); mouth(p, 0.55, 0.65, -0.3, 0.1, shock); p.earL += 0.35 * shock; p.earR += 0.35 * shock; stare(p, 0.6 * Math.sin(t * 5), -0.6, hold(t, 0.6, 0.8, 1.9, 2.1));
  // One look to each side: is that... mine?
  p.hyaw += -0.75 * look1 + 0.75 * look2; p.hroll += 0.12 * look1 - 0.12 * look2; stare(p, -0.75 * look1 + 0.75 * look2, -0.1, Math.max(look1, look2)); mouth(p, 1.05, 0.7, 0, 0.1, Math.max(look1, look2)); p.eyes += 0.12 * Math.max(look1, look2);
  // Oh. But they are lovely!
  const joy = like * (1 - burp); p.flap = joy * (1 + 0.6 * trot); lids(p, 0.12, 0.12, 0.45, -0.3, 1.1, joy); mouth(p, 0.5, 1.3, 1.3, 0, joy); p.blush = like; p.y += 0.22 * joy * Math.abs(Math.sin(t * 9)) * (1 - trot); p.hroll += 0.12 * joy * Math.sin(t * 9) * (1 - trot); p.legs = joy * 0.6; p.step = t * 9;
  lids(p, 0.05, 0.05, 0, -0.5, 1.22, burp); p.cheek = 0.7 * hump(t, F.burp - 0.4, F.burp); mouth(p, 0.75, 0.55, 0, 0.9, burp); p.hz += 0.2 * burp; p.tall += 0.05 * burp;
  p.bubble = over(t, F.burp - 0.05, F.burp + 0.45, 1.2) * (t < F.burp - 0.05 ? 0 : 1); p.bubbleUp = Math.max(0, t - F.burp - 0.2); p.pop = clamp((t - F.pop) / 0.25); p.bow = snap(t, F.burp + 0.1, F.trot + 0.1);
  // And off it goes, over a bridge of light.
  if (trot > 0) { const a = Math.PI * (1 - clamp((t - F.trot - 0.05) / (F.gone - F.trot))) , B = BRIDGE; p.x += B.x + Math.cos(a) * B.r; p.y += Math.sin(a) * B.r * B.high + 0.16 * Math.abs(Math.sin(t * 13)) - 0.26 * trot; p.yaw += 1.15 * trot; p.roll += -0.35 * Math.cos(a) * trot * 0.6; p.step = t * 13; p.legs = 1.2 * trot; p.hroll = 0; p.hyaw -= 0.35 * trot; p.hpitch = -0.12 * trot + 0.06 * Math.sin(t * 26); }
}

/** Seconds that the change into an act takes. */
const INTO: Record<string, number> = { idle: 0.35, sign: 0.14, blow: 0.1, perch: 0.12, hurt: 0.07, out: 0.12, intro: 0.01 };
export const intoTime = (act: string): number => INTO[act] ?? 0.2;

export function poseAct(p: Pose, act: string, c: Cue): void {
  copyPose(p, ZERO); rest(p, c);
  switch (act) {
    case "intro": intro(p, c); break;
    case "sign": sign(p, c); break;
    case "blow": blow(p, c); break;
    case "perch": perch(p, c); break;
    case "hurt": hurt(p, c); break;
    case "out": out(p, c); return;
    default: if (c.free > 0.99) idle(p, c); else if (c.free > 0.01) { copyPose(SHOWN, p); idle(SHOWN, c); blendPose(p, p, SHOWN, c.free); }
  }
  if (act !== "perch" && act !== "hurt") damp(p, act, c);
  if (act !== "hurt") react(p, act, c);
  hiding(p, c);
  p.roll -= clamp(c.speed, -7, 7) * 0.035; p.hroll += clamp(c.speed, -7, 7) * 0.02;
}

/** Half wet: the wings sink, and it looks at them with worry. */
function damp(p: Pose, act: string, c: Cue): void {
  const k = c.wet; if (k < 0.02) return; const show = act === "idle" ? 1 : 0.35;
  for (const e of SIDES) wing(p, e, 0.80, 0.30, 0.15, 0.55, 0.0, 0.12, k * (act === "idle" ? 0.85 : 0.4)); p.earL += 0.4 * k * show; p.earR += 0.4 * k * show; p.y -= 0.35 * k; p.roll += 0.05 * k * Math.sin(c.clock * 5) * show;
  const s = Math.sin(c.clock * 2.2) > 0 ? 1 : -1; if (act === "idle") { stare(p, 0.7 * s, -0.35, 0.8 * k); lids(p, 0.15, 0.15, 0.1, -0.8, 1.1, 0.8 * k); mouth(p, 0.2, 0.9, -0.7, 0, 0.8 * k); p.hyaw += 0.25 * s * k; }
}

/** Not my feathers! It ducks behind both wings, as behind the curtain of the intro, and two worried eyes look over the edge at you. */
function hiding(p: Pose, c: Cue): void {
  const k = c.hide; if (k < 0.01) return; const t = c.clock, shiver = Math.sin(t * 34) * (0.5 + 0.5 * Math.sin(t * 2.1));
  // First in front, then across, and back the other way round: a wing must never go through the face.
  for (const e of SIDES) { wing(p, e, HIDE.a, HIDE.b + 0.012 * shiver, 0.12, 0.35, -0.2, 0, k); p[`${e}_front`] += (1 - p[`${e}_front`]) * Math.min(1, k * 3); p[`${e}_lift`] += (HIDE.wings - p[`${e}_lift`]) * k; p[`${e}_mess`] *= 1 - k; }
  p.tall += (0.94 - p.tall) * k; p.hy += (HIDE.head - p.hy) * k; p.hpitch += (0.10 - p.hpitch) * k; p.hroll += (0.05 * Math.sin(t * 1.3) + 0.01 * shiver - p.hroll) * k; p.hyaw *= 1 - k; p.yaw *= 1 - k; p.roll *= 1 - k;
  lids(p, 0, 0, 0.05, -0.9, 1.3, k); p.gaze += (1 - p.gaze) * k; p.lookX *= 1 - k; p.lookY *= 1 - k; p.cross *= 1 - k; mouth(p, 0.1, 0.6, -0.7, 0, k); p.earBack += (0.7 - p.earBack) * k; p.earL += (0.45 - p.earL) * k; p.earR += (0.45 - p.earR) * k; p.halo *= 1 - k; p.blush *= 1 - k;
}
/** The forearms make one level edge under the eyes, like a blanket. How far the wings and the head come up, so that the eyes are free and the mouth is not. */
const HIDE = { a: 0.9, b: -1.5, wings: 0.08, head: 0.2 };

/** What the player's carried things do, on top of any act. `wrong` falls from 1 to 0 in the rules. */
function react(p: Pose, act: string, c: Cue): void {
  if (c.wrong < 0.01) return;
  const k = 1 - c.wrong, busy = act === "blow" ? 0.35 : act === "sign" ? 0.7 : 1, full = hold(k, 0, 0.12, 0.82, 1) * busy, t = c.clock;
  if (c.react === 1) { // A wheel! It balances on it like in the circus.
    p.legs = Math.max(p.legs, 1.3 * full); p.step = t * 24; p.y += 0.30 * full; p.x += 0.7 * full * Math.sin(t * 5); p.roll += 0.24 * full * Math.cos(t * 5); p.hroll -= 0.22 * full * Math.cos(t * 5); const f = 0.35 * Math.cos(t * 5); wing(p, "L", 1.25 + f, 0.95 + f, 0.7, 1.7, 0.5, 0, full); wing(p, "R", 1.25 - f, 0.95 - f, 0.7, 1.7, 0.5, 0, full); lids(p, 0, 0, 0, -0.4, 1.2, full); mouth(p, 0.7, 1.0, 0.4, 0, full);
  } else if (c.react === 2) { // A glass ball: somebody very beautiful looks back at it.
    const f = Math.max(0, Math.sin(t * 22)) * 0.5; p.hroll += 0.28 * full * Math.sin(k * 11); p.hz += 0.35 * full; p.hpitch += 0.05 * full; lids(p, 0.32 + f, 0.32 + f, 0.35, -0.45, 1.16, full); stare(p, 0, -0.1, full); p.cross = Math.max(p.cross, 0.25 * full); mouth(p, 0.12, 0.45, 0.4, 0.9, full); p.blush = full; p.halo += full; p.earL += 0.15 * full * Math.sin(t * 9); p.earR -= 0.15 * full * Math.sin(t * 9);
  } else if (c.react === 3) { // Warm and dry! All feathers stand on end, like after a hair dryer.
    for (const e of SIDES) { wing(p, e, 1.0, 0.45, 0.95, 2.0, 0.5, 0.2, full * 0.9); p[`${e}_mess`] = Math.max(p[`${e}_mess`], full); } p.shake += 0.4 * full; lids(p, 1, 1, 0.7, -0.2, 1, full); mouth(p, 0.35, 1.35, 1.3, 0, full); p.hpitch -= 0.2 * full; p.toss += full * (0.8 + 0.4 * Math.sin(t * 17)); p.blush = full;
  } else if (c.react === 4) { // Bonk: a piece of land in front of its nose. It coughs.
    const r = Math.exp(-k * 3.2) * busy, cough = Math.abs(Math.sin(k * 13)) * full; p.hz -= 0.45 * r + 0.12 * cough; p.hroll += 0.4 * r * Math.sin(k * 40); p.cross = 1.0 * full; stare(p, 0, -0.45, full); lids(p, 0.1, 0.1, 0.1, -0.5, 1.2, full); mouth(p, 0.25 + 0.6 * cough, 0.7, -0.4, 0.2, full); p.cheek = 0.6 * (1 - cough) * full; p.breath *= 1 - full;
  } else if (c.react === 5) { // MY HAIR! (It is a feather.)
    const s = Math.sin(t * 30); p.hyaw += 0.30 * full * Math.sin(t * 11); p.hpitch -= 0.22 * full; p.hroll += 0.07 * s * full; lids(p, 0, 0, 0, -0.9, 1.3, full); mouth(p, 1.7 + 0.15 * s, 1.15, -0.3, 0, full); p.earBack = Math.max(p.earBack, full); wing(p, "R", 0.55, -0.45, 0.35, 1.1, 0.2, 0.7, full); p.legs = Math.max(p.legs, full); p.step = t * 20; p.y += 0.1 * full * Math.abs(s); p.shake += 0.4 * full;
  }
}
