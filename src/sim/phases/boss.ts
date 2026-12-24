/** The frame of every boss fight: the rocket moves in the plane z = 0, shoots toward -z, and catches what drifts by. */
import type { Ev, Found, Input, Thing, V3 } from "../../contract.ts";
import { ARENA_X, ARENA_Y, STEP } from "../../contract.ts";
import { because } from "../goal.ts";
import { clamp, dist, ease, norm, toward } from "../math.ts";
import { steerAcross, type Across } from "../steer.ts";
import { LONGER, fresh, met, miss, type Patience } from "../patience.ts";
import { HOLD_R, SHOT_SPEED } from "../tuning.ts";
import { AGAIN, FED_UP, late } from "../wild.ts";
import { addThing, carry, drop, fillHold, full, go, holds, hurt, pump, spend, trigger, type PhaseRules, type World } from "../world.ts";
import { LAND_BIG, sizeOf } from "./climb-plan.ts";

export const GAIN = 30; // metres per screen height
export const DRIFT_EVERY = 12;
const HEART_AT = 2, HEART_EVERY = 45;
const FIRST_DRIFT = 9; // who brought the wrong things waits
/** The rocket meets shots of its own on this line, in front of it. */
const LAND_Z = -2.5;
/** The boss is open and the player has nothing that works: one comes down fast, and waits this far beside the rocket. It has to be fetched. */
const FETCH = 3.4, FETCH_FAST = 11, FETCH_HIGH = 9;
const OTHERS: Found[] = ["land", "star", "ornament", "wheel"];

export type Arena = { across: Across; /** Openings in which the player had nothing that works. */ lack: number; was: boolean; drift: number; count: number; moving: Map<number, { vel: V3; age: number; y: number; /** Where it waits during an opening. */ wait?: [number, number] }>; talk: number; /** Seconds until the next heart may come. */ heart: number;
  /** Attacks since the last opening, openings since the last hit, and whether a heart went since the last sign. */ missed: number; unused: number; hit: boolean;
  /** The player has not found the trick again: the picture of it is back, until the next opening. */ lost: boolean;
  /** Metres per second to the side, after a push. */ shove: number;
  /** Seconds since the last hit on the boss, or since the last help. Above 0 in `help`: the pictures of the loss page are there for so long. */ dull: number; help: number;
  /** Signs without an opening after them, and openings without a hit. `tried`: an attack has come and no opening since. `opened`: seconds of the opening that nobody has hit yet. */ signs: Patience; opens: Patience; tried: boolean; opened: number;
  /** Seconds since the last hit, and of the whole fight. `worn`: one of them is over. `tired`: the boss waits longer now, see `tire`. */ dry: number; all: number; worn: boolean; tired: boolean; /** How much of the last seconds some button was pressed while the boss was closed, 0 to 1. */ mash: number;
  /** Seconds in which the boss waited for an answer and nothing useful came. */ none: number;
  /** How long this opening was before blind tapping made it shorter. */ cut: number };
export const arena = (w: World) => w.own.arena as Arena;
/** A soft push to the side, away from what pushed. The player keeps the controls. */
const SHOVE = 9;
export function shove(w: World, away: number) { const a = arena(w); a.shove = (Math.abs(a.across.x) > ARENA_X - 2.5 ? -Math.sign(a.across.x) : Math.sign(away) || 1) * SHOVE; }

export const bossIntro: PhaseRules = {
  enter(w) {
    const s = w.s, r = s.rocket;
    s.things = []; s.fires = []; s.opening = null; s.shots = [];
    s.hearts = s.maxHearts; s.tank = 1; r.safe = 0;
    r.pos = [0, -1, 0]; r.up = [0, 1, 0]; r.nose = [0, 0, -1]; r.view = undefined;
    w.wild.long = 0; w.wild.next = FED_UP;
    w.own.arena = { lack: 0, was: false, across: { x: 0, y: -1, vx: 0, vy: 0 }, drift: FIRST_DRIFT, count: 0, moving: new Map(), talk: 0, heart: 0, missed: 0, unused: 0, hit: false, lost: false, shove: 0, dull: 0, help: 0, signs: fresh(), opens: fresh(), tried: false, opened: 0, dry: 0, all: 0, worn: false, tired: false, mash: 0, none: 0, cut: 0 } satisfies Arena;
    s.boss = w.rules.boss.start(w);
  },
  step(w, input) {
    move(w, input);
    aim(w, input);
    w.s.boss!.t += STEP;
    w.rules.boss.intro(w, w.s.t);
    if (w.s.t >= w.rules.boss.introTime || (input.launch && w.s.t > 0.6)) go(w, "boss");
  },
};

export const boss: PhaseRules = {
  enter(w) { w.rules.boss.begin(w); },
  step(w, input) {
    const s = w.s, a = arena(w), tip = s.tip;
    move(w, input);
    a.talk = Math.max(0, a.talk - STEP);
    s.boss!.t += STEP;
    w.rules.boss.step(w, input);
    if (w.next) return;
    // A place is locked: the player flies out of it now, and nothing new asks for a look. What is there from the first moment of the sign stays.
    if (!tip && warns(w) && s.boss!.t > STEP * 1.5) s.tip = null;
    aim(w, input);
    fire(w, input);
    drift(w, a);
    wait(w, a);
    tire(w, a, input);
    fedUp(w, a);
    remind(w, a);
    prompt(w, a);
    rescue(w, a);
  },
};

/** A tap may skip the farewell after so many seconds. Children tap all the time, and nobody should lose it by accident. */
const SKIP_AFTER = 2;
export const bossOut: PhaseRules = {
  enter(w) { w.s.shots = []; w.s.rocket.safe = 0; w.rules.boss.out(w, 0); w.events.push({ e: "bossDone" }); },
  step(w, input) {
    move(w, input);
    w.s.boss!.t += STEP;
    w.rules.boss.out(w, w.s.t);
    if (w.s.t >= w.rules.boss.outTime || (input.launch && w.s.t > (w.rules.boss.skipAfter ?? SKIP_AFTER))) { w.s.boss = null; w.s.things = []; go(w, "presents"); }
  },
};
/** The place of the attack is locked, and the attack comes in a moment. */
export const warns = (w: World) => { const b = w.s.boss!; return b.v.locked === 1 && w.rules.boss.signActs.includes(b.act); };
/** So many attacks without an opening, or openings without a hit: then the player needs the picture of the trick again. */
const LOST = 2;
/** The picture of the trick comes back for a player who seems lost, also in the same stage. It waits for the next sign, so it is there from the first moment of it. */
function remind(w: World, a: Arena) {
  for (const e of w.events) {
    if (e.e === "bossAttack") a.missed++;
    else if (e.e === "hurt") a.hit = true;
    else if (e.e === "bossOpen") { a.missed = 0; a.unused++; a.lost = a.hit = false; }
    else if (e.e === "bossHit") a.unused = a.missed = 0;
    else if (e.e === "bossSign" && (a.missed >= LOST || a.unused >= LOST || a.hit)) { a.lost = a.missed >= LOST || a.lost; a.unused = 0; a.hit = false; w.rules.boss.forget?.(w); }
  }
}
/** So long without anything useful while the boss waits for an answer: the picture and the hand come back at once, also in the middle of a sign, and what the player lacks drifts by. While the boss laughs or cries nobody can answer, and that does not count. */
export const NO_ANSWER = 3.5;
const ANSWERS = new Set<Ev["e"]>(["bossOpen", "bossHit", "jam", "stick", "ball", "bent"]), BUSY = new Set(["hurt", "angry"]);
function prompt(w: World, a: Arena) {
  const s = w.s, rules = w.rules.boss, was = a.none;
  if (s.open || w.events.some((e) => ANSWERS.has(e.e))) a.none = 0; else if (!BUSY.has(s.boss!.act)) a.none += STEP;
  if (s.wild) a.none = Math.min(a.none, NO_ANSWER - STEP);
  if (a.none < NO_ANSWER) return;
  if (was < NO_ANSWER) rules.forget?.(w);
  if (!rules.water && !holds(w, w.rules.needs) && !s.things.some((t) => t.kind === w.rules.needs)) a.drift = 0;
}
/** These come before the real chance, and nobody can open the boss with them. */
const NO_CHANCE = new Set(["fake", "gunk", "sting"]);
/**
 * The boss waits for a slow player. Two signs without an opening: every sign from now on is longer, and so is the time to fly aside. Two openings without a hit: every opening is longer.
 * Signs get longer once, because each one costs time too, and openings twice. It never gets faster again in this fight.
 */
function wait(w: World, a: Arena) {
  const t = w.tune, b = w.s.boss!;
  for (const e of w.events) {
    if (e.e === "bossAttack" && !NO_CHANCE.has(e.what)) a.tried = true;
    else if (e.e === "bossOpen") { a.tried = false; met(a.signs); a.opened = b.len; }
    else if (e.e === "bossHit") { a.opened = 0; a.tried = false; met(a.signs); met(a.opens); }
    else if (e.e === "bossSign") {
      if (a.opened) { const was = a.opens.steps; miss(a.opens); if (a.opens.steps > was && !a.tired && a.mash < MASHES) t.openMore += a.opened * (LONGER - 1); a.opened = 0; }
      if (a.tried) { const was = a.signs.steps; miss(a.signs, 1); a.tried = false; if (a.signs.steps > was && !w.rules.boss.steady && a.mash < MASHES) { const more = b.len * (LONGER - 1); t.signMore += more; b.len += more; } }
    }
  }
}
/** After so many seconds without a hit, or of the whole fight, the boss is worn out for the rest of it, and every opening stays for REST longer, so there is time to try, to look at the pictures and to try again. A hit ends the opening at once, so this costs no time. */
const TIRED = 20, LONG = 60, REST = 12;
/** Whoever presses the buttons all the time, also when nothing is open, gets no longer openings: this much of the time, over about so many seconds. */
const MASHES = 0.7, MASH_TIME = 6;
function tire(w: World, a: Arena, input: Input) {
  a.all += STEP; a.dry = w.events.some((e) => e.e === "bossHit") ? 0 : a.dry + STEP; a.worn ||= a.dry >= TIRED || a.all >= LONG;
  if (w.rules.boss.signActs.includes(w.s.boss!.act) || w.s.boss!.act === "idle") a.mash += (Number(input.water || input.fire || input.slots.some(Boolean)) - a.mash) * (STEP / MASH_TIME);
  const tired = a.worn && a.mash < MASHES;
  if (tired !== a.tired) { a.tired = tired; w.tune.openMore += tired ? REST : -REST; }
}
/** Who taps blindly (wild.ts) gets no long opening: the boss shakes itself free, but not from whoever becomes calm in time. And when it has enough, its next attack finds the rocket wherever it is. */
const SHAKES = 4;
function fedUp(w: World, a: Arena) {
  const s = w.s, o = w.wild, b = s.boss!, open = b.act === w.rules.boss.openAct || b.act === w.rules.boss.jamAct;
  // Calm again before it is over: the opening has its whole time back.
  if (a.cut && (!open || !s.wild)) { if (open) b.len = Math.max(b.len, a.cut); a.cut = 0; }
  if (!s.wild) { if (!o.long) o.next = FED_UP; return; }
  if (open) { if (!a.cut) { a.cut = b.len; b.len = Math.min(b.len, b.t + SHAKES); } return; }
  if (o.long < o.next || (!late(o) && !w.events.some((e) => e.e === "bossAttack" && !NO_CHANCE.has(e.what)))) return;
  if (hurt(w, w.rules.boss.by, "boss")) o.next = o.long + AGAIN;
}
/** It laughs: nothing that comes from blind tapping counts. */
function laughs(w: World) { const v = w.s.boss!.v; v.wrong = 1; if ("react" in v) v.react = 4; return "wrong" as const; }
/** So long without a hit on the boss, and the two pictures of the loss page come for a moment. Not while a place is locked. And again after the same time. */
const STUCK_AFTER = 45, STUCK_SHOWS = 6;
function rescue(w: World, a: Arena) {
  if (w.events.some((e) => e.e === "bossHit")) a.dull = a.help = 0;
  else if (a.help > 0) { a.help = Math.max(0, a.help - STEP); a.dull = 0; }
  else { a.dull += STEP; if (a.dull >= STUCK_AFTER && !warns(w)) a.help = STUCK_SHOWS; }
  w.s.stuck = a.help > 0;
}
/** The boss file calls this when the last stage is done. */
export const beaten = (w: World) => go(w, "bossOut");

function move(w: World, input: Input) {
  const a = arena(w).across, r = w.s.rocket;
  const g = w.s.goal, to = input.at ?? g?.pos;
  steerAcross(a, input, GAIN, ARENA_X, ARENA_Y, 26, to ? [to[0], to[1]] : null);
  const own = arena(w);
  if (own.shove) {
    a.x = clamp(a.x + own.shove * STEP, -ARENA_X, ARENA_X); a.vx += own.shove;
    if (!to) a.tx = clamp(a.tx! + own.shove * STEP, -ARENA_X, ARENA_X);
    own.shove = toward(own.shove, 0, STEP * SHOVE * 2);
  }
  if (g?.kind === "spot" && g.t > 0.8) w.s.goal = null;
  r.pos = [a.x, a.y, 0];
  // The nose leads into the turn, and looks a little at the boss.
  const b = w.s.boss!.pos;
  r.nose = norm([a.vx * 0.02 + clamp((b[0] - a.x) * 0.05, -0.25, 0.25), a.vy * 0.02 + clamp((b[1] - a.y) * 0.04, -0.2, 0.2), -1]);
  r.up = norm([0, 1, r.nose[1]]);
  r.bank += (clamp(a.vx / 16, -1, 1) - r.bank) * ease(9, STEP);
  r.speed = Math.hypot(a.vx, a.vy);
}

/** The light pull toward the boss: how far to the side it still helps. */
const PULL_X = 1.4, PULL_Y = 1.8;
/** While the boss is open, every shot finds it. */
const OPEN_PULL = 20;
/** The pull to an eye or a stalk: narrow to the side, so that the player chooses, and the height never matters: from the bottom of the sky the water reaches the eyes too. */
const SPOT_X = 1.7;
function target(w: World, tool: "spray" | "shot"): { to: V3; on: boolean } {
  const special = w.rules.boss.aims?.(w, tool), all = !!w.rules.boss.bends || !!w.rules.boss.jamAct || !!w.rules.boss.pulls || (tool === "spray" && !!w.rules.boss.water), side = all || (tool === "shot" && w.s.boss!.act === w.rules.boss.openAct) ? OPEN_PULL : SPOT_X;
  if (special) {
    const p = w.s.rocket.pos, near = special.filter((a) => Math.abs(a[0] - p[0]) < side).sort((a, c) => Math.abs(a[0] - p[0]) - Math.abs(c[0] - p[0]))[0];
    if (near) return { to: near, on: true };
    // Straight ahead: whatever part of the body is there.
    const b = w.s.boss!, [hw, hh] = w.rules.boss.size, on = Math.abs(b.pos[0] - p[0]) < hw && Math.abs(b.pos[1] - p[1]) < hh + PULL_Y;
    return { to: [p[0], on ? clamp(p[1], b.pos[1] - hh * 0.6, b.pos[1] + hh * 0.6) : p[1], on ? b.pos[2] : -16], on };
  }
  const b = w.s.boss!, r = w.s.rocket, [hw, hh] = w.rules.boss.size;
  const dx = b.pos[0] - r.pos[0], dy = b.pos[1] - r.pos[1];
  const more = b.act === w.rules.boss.openAct ? OPEN_PULL : 0;
  const on = Math.abs(dx) < hw + PULL_X + more && Math.abs(dy) < hh + PULL_Y + more && b.pos[2] < -0.5;
  return on ? { to: b.pos, on } : { to: [r.pos[0] + clamp(dx, -1, 1), r.pos[1] + clamp(dy, -1, 1), -16], on };
}

function aim(w: World, input: Input) {
  const s = w.s, r = s.rocket, power = pump(w, input, false), { to, on } = target(w, "spray");
  const flame = input.fire && !input.water;
  s.jet = {
    on: input.water || flame, pressure: flame ? 1 : s.jet.pressure, kind: flame ? "fire" : "water",
    from: [r.pos[0] + r.nose[0] * 1.1, r.pos[1] + r.nose[1] * 1.1, -1.1], to, hit: on ? [0, 0, 1] : null, aim: to, aimOn: on,
  };
  const strength = flame ? 1 : power;
  if (!on || strength < 0.3 || s.phase !== "boss") return;
  const said = s.wild ? laughs(w) : w.rules.boss.spray(w, flame ? "fire" : "water", strength, to), a = arena(w);
  if (said === "hurt") w.events.push({ e: "bossHit", tool: flame ? "fire" : "water", stage: s.boss!.stage, pos: to });
  if (said === "wash") w.events.push({ e: "wash" });
  if (said === "wrong" && a.talk === 0) { a.talk = 1.6; w.events.push({ e: "bossWrong", tool: flame ? "fire" : "water", pos: to }); }
}

function fire(w: World, input: Input) {
  const s = w.s, r = s.rocket, i = trigger(w, input), rules = w.rules.boss;
  if (i >= 0) {
    const kind = s.slots[i]!.kind, from: V3 = [r.pos[0], r.pos[1], -1.3], v = SHOT_SPEED[kind];
    if (!s.wild) spend(w, i); // the boss laughs at it, and it is not lost
    const to = kind === "land" ? ([r.pos[0], r.pos[1], -16] as V3) : target(w, "shot").to;
    const d = norm([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
    s.shots.push({ id: w.nextId++, kind, pos: from, vel: [d[0] * v, d[1] * v, d[2] * v], mine: true });
    w.events.push({ e: "shoot", tool: kind, pos: r.pos });
  }
  const [hw, hh] = rules.size, gone = new Set<number>();
  for (const b of s.shots) {
    b.pos = [b.pos[0] + b.vel[0] * STEP, b.pos[1] + b.vel[1] * STEP, b.pos[2] + b.vel[2] * STEP];
    if (!b.mine) continue; // the boss file moves and judges its own shots
    if (b.kind === "land" && b.pos[2] < LAND_Z) { 
      gone.add(b.id);
      if (s.wild) { laughs(w); w.events.push({ e: "bossWrong", tool: "land", pos: b.pos }); } else rules.placed?.(w, [b.pos[0], b.pos[1], LAND_Z]);
      continue;
    }
    const at = rules.at?.(w) ?? s.boss!.pos;
    if (Math.abs(b.pos[0] - at[0]) < hw + 0.7 && Math.abs(b.pos[1] - at[1]) < hh + 0.7 && Math.abs(b.pos[2] - at[2]) < 1.6) {
      const said = s.wild ? laughs(w) : rules.hit(w, b.kind as Found, b.pos);
      if (said === "none") continue;
      gone.add(b.id);
      if (said === "hurt") w.events.push({ e: "bossHit", tool: b.kind as Found, stage: s.boss!.stage, pos: b.pos });
      else { w.events.push({ e: "bossWrong", tool: b.kind as Found, pos: b.pos }); if (s.boss!.act !== rules.openAct) because(w, "closed"); }
      if (w.next) break;
    }
    if (b.pos[2] < -40) gone.add(b.id);
  }
  if (gone.size) s.shots = s.shots.filter((b) => !gone.has(b.id));
}

/** The needed thing drifts by when the player has none. So a wrong choice costs time and never blocks the win. */
function drift(w: World, a: Arena) {
  const s = w.s, need = w.rules.needs;
  a.drift -= STEP;
  if (a.drift <= 0 && a.moving.size < 2) {
    a.drift = DRIFT_EVERY;
    const kind = holds(w, need) ? OTHERS[a.count++ % OTHERS.length] : need;
    const side = s.rocket.pos[0] > 0 ? -1 : 1, y = w.rnd.range(-2.5, 2.5);
    const t = addThing(w, kind, [side * (ARENA_X + 3), y, 0], sizeOf(kind));
    a.moving.set(t.id, { vel: [-side * 2.2, 0, 0], age: 0, y });
  }
  serve(w, a);
  // Few hearts are left: one drifts by, close enough to catch.
  a.heart -= STEP;
  if (s.hearts <= HEART_AT && a.heart <= 0) {
    a.heart = HEART_EVERY;
    const side = s.rocket.pos[0] > 0 ? -1 : 1, y = w.rnd.range(-2, 2), t = addThing(w, "heart", [side * (ARENA_X + 2), y, 0], sizeOf("heart"));
    a.moving.set(t.id, { vel: [-side * 1.8, 0, 0], age: 0, y });
  }
  for (const t of s.things) {
    const m = a.moving.get(t.id);
    if (!m) continue;
    m.age += STEP;
    t.pos = [t.pos[0] + m.vel[0] * STEP, m.y + Math.sin(m.age * 1.3) * 0.7, t.pos[2] + m.vel[2] * STEP];
    if (Math.abs(t.pos[0]) > ARENA_X + 5) { forget(w, a, t); continue; }
    // With full slots, only what beats the boss is caught at once. What waits in an opening wants a moment beside it: nobody gets it by flying around wildly.
    if (m.wait || (t.kind !== "heart" && t.kind !== need && full(w, t.kind as Found))) { if (!fillHold(t, m.age > 0.6 && dist(t.pos, s.rocket.pos) < HOLD_R)) continue; }
    else if (m.age < 0.6 || dist(t.pos, s.rocket.pos) > w.tune.pick + t.r * 0.7) continue;
    forget(w, a, t);
    if (t.kind === "heart") { s.hearts = Math.min(s.maxHearts, s.hearts + 1); w.events.push({ e: "heal", pos: t.pos }); continue; }
    w.events.push({ e: "pickup", kind: t.kind, pos: t.pos });
    const lost = carry(w, t.kind as Found);
    if (lost) {
      // It floats off to the nearer side while there is room, else to the other one. So it can always be caught again.
      const x = s.rocket.pos[0], near = x > 0 ? 1 : -1, side = Math.abs(x) + 5 < ARENA_X ? near : -near, o = addThing(w, lost, [s.rocket.pos[0] + side * 3, s.rocket.pos[1], 0], sizeOf(lost));
      a.moving.set(o.id, { vel: [side * 2.4, 0, 0], age: 0, y: s.rocket.pos[1] });
    }
  }
}
/** While the boss is open, what beats it is always there: in the slot, or beside the rocket. */
function serve(w: World, a: Arena) {
  const s = w.s, need = w.rules.needs, r = s.rocket.pos, lacks = !w.rules.boss.water && s.boss!.act === w.rules.boss.openAct && (w.rules.boss.any ? s.slots.every((x) => !x) : !holds(w, need));
  if (lacks && !a.was) a.lack++;
  a.was = lacks;
  const open = lacks && a.lack > (w.rules.boss.serve ?? 0);
  let t = s.things.find((x) => x.kind === need && a.moving.has(x.id));
  const side = Math.abs(r[0] + FETCH) < ARENA_X && (r[0] < 0 || (t && t.pos[0] > r[0])) ? 1 : Math.abs(r[0] - FETCH) < ARENA_X ? -1 : 1;
  if (open && !t) {
    t = addThing(w, need, [r[0] + side * FETCH, FETCH_HIGH, 0], sizeOf(need));
    a.moving.set(t.id, { vel: [0, 0, 0], age: 0, y: FETCH_HIGH });
  }
  const m = t && a.moving.get(t.id)!;
  if (!t || !m) return;
  if (open) {
    m.wait ??= [r[0] + side * FETCH, clamp(r[1], -ARENA_Y + 1, ARENA_Y - 1)];
    m.vel = [clamp((m.wait[0] - t.pos[0]) * 4, -FETCH_FAST, FETCH_FAST), 0, 0]; m.y += (m.wait[1] - m.y) * ease(5, STEP);
  } else if (m.wait) { m.vel = [t.pos[0] > r[0] ? -2.2 : 2.2, 0, 0]; m.wait = undefined; }
}
function forget(w: World, a: Arena, t: Thing) { drop(w, t); a.moving.delete(t.id); }

export const isBigLand = (t: Thing) => t.kind === "land" && t.skin === LAND_BIG;
