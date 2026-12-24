/** One hint at a time, and only while the player has not done the thing. The screens show it as a picture and a voice. */
import type { BossId, Hint, Input } from "../contract.ts";
import { STEP } from "../contract.ts";
import { norm } from "./math.ts";
import { feeds } from "./tell.ts";
import { NO_ANSWER, arena, warns } from "./phases/boss.ts";
import { along, type Orbit } from "./phases/orbit.ts";
import { holds, type World } from "./world.ts";

/** Water under the foot, on the tongue or in the mouth: these slip, and nothing opens. */
const SLIPS: BossId[] = ["clock", "umbrella", "teeth"];
type Know = { done: Partial<Record<Hint, boolean>>; since: number; want: Hint | null };

export function giveHint(w: World, input: Input) {
  const k = (w.own.know ??= { done: {}, since: 0, want: null }) as Know, s = w.s;
  learn(w, k, input);
  const want = wish(w, k, input);
  k.since = want === k.want ? k.since + STEP : 0;
  k.want = want;
  // The gentle planets help soon. Later, and after a loss, a hint waits until the player seems stuck.
  const patience = w.rules.gentle && s.setup.losses === 0 ? 0.5 : 5;
  // Held water spoils the fight, and the player does not see why: they hear it soon. But not while a place is locked.
  const spoils = want === "refill" && s.phase === "boss" && (arena(w).lost || !SLIPS.includes(s.boss!.id)) && (s.hint === want || !warns(w));
  // The boss has waited for an answer long enough: no more patience.
  const waited = s.phase === "boss" && arena(w).none >= NO_ANSWER && !warns(w);
  s.hint = want && k.since >= (spoils || waited || feeds(w, input) ? 0.5 : k.done[want] ? 9 : patience) ? want : null;
}

function learn(w: World, k: Know, input: Input) {
  const s = w.s, steering = !!input.at || !!input.tap || !!input.hold?.[0] || !!input.hold?.[1] || Math.hypot(input.dx, input.dy) > 0.002;
  if (s.phase === "climb" && steering) k.done.steer = true;
  for (const e of w.events) {
    if (e.e === "launch") k.done.launch = true;
    if (e.e === "pickup" && e.kind !== "sprinkle" && e.kind !== "racecar") k.done.pickup = true;
    if (e.e === "fireSmaller") k.done.water = true;
    if (e.e === "refill") k.done.refill = true;
    if (e.e === "bossHit") k.done.slot = true;
    if (e.e === "give") k.done.give = true;
    if (e.e === "bossAttack" && s.phase === "boss" && s.rocket.safe === 0) k.done.dodge = true;
  }
}

function wish(w: World, k: Know, input: Input): Hint | null {
  const s = w.s;
  switch (s.phase) {
    case "launch": return s.launchRing > 0.02 ? null : "launch";
    case "climb":
      if (!k.done.steer) return "steer";
      if (s.tip === "wake" || s.tip === "melt" || s.tip === "wax" || s.tip === "beam" || s.tip === "signal" || s.tip === "mirror") return null; // the picture of flame on ice says it
      if (!input.water && s.jet.aimOn && s.fires.some((f) => f.size > 0)) return "water";
      return !k.done.pickup && s.things.some((t) => t.kind === w.rules.needs && t.pos[1] > s.rocket.pos[1] && t.pos[1] < s.rocket.pos[1] + 45) ? "pickup" : null;
    case "planet": case "inside": {
      // The picture of flame on ice (`state.tip`) names the tool. No hint may name another one.
      if (s.tip === "melt" || s.tip === "flood" || s.tip === "ribbon" || s.tip === "paper") return null;
      if (s.lids && s.fires.every((f) => f.size === 0) && s.phase === "planet") return null; // the pictures of the lids say it
      if (s.search && s.fires.every((f) => f.size === 0) && s.phase === "planet") return null; // the picture of the window says it
      if (s.tip === "box") return holds(w, "wheel") ? null : "pickup";
      if (input.water && s.tank === 0) return "refill";
      if (feeds(w, input)) return "water";
      if (s.tip === "beam" || s.tip === "mill" || s.tip === "pile" || s.tip === "gap" || s.tip === "hole" || s.tip === "signal" || s.tip === "mirror") return null; // the picture of the lighthouse, the mill, the pile or the sails says it
      if (s.fires.some((f) => f.miss > 0.6)) return "root";
      if (s.jet.aimOn && !w.aimSpot && !input.water && s.tank > 0.2 && !(k.done.refill && s.tank < 0.9)) return "water";
      if (s.phase === "planet" && s.fires.every((f) => f.size === 0)) {
        if (s.tip === "gate") return null;
        const o = (w.own.globe as { orbit: Orbit }).orbit;
        return along(o.dir, norm(s.opening!.pos)) < 14 ? "goIn" : "smoke";
      }
      return null;
    }
    case "boss": {
      const b = s.boss!, rules = w.rules.boss;
      if (arena(w).lost && SLIPS.includes(rules.id) && b.act === "sign" && input.water) return "refill"; // the water is why it never opens: let go
      if (rules.id === "umbrella") {
        if (s.open) return input.water ? null : "water";
        if (b.v.locked || b.act === "lick") return input.water || input.fire ? "refill" : s.tip === "stick" ? "slot" : null; // the tongue gets wet and does not stick: let go
        return s.tip === "stick" ? "slot" : null; // the picture of the mark says the rest
      }
      if (rules.id === "boot") {
        if ((b.act === "sniff" || b.act === "hanky") && (input.water || input.fire)) return "refill"; // it only wipes its nose: let go
        return s.tip === "nose" || (s.tip === "sole" && s.slots.some((x) => x)) ? "slot" : s.tip === "sole" ? (input.water ? null : "water") : b.act === "sniff" && !k.done.dodge ? "dodge" : null;
      }
      if (rules.id === "light") {
        if (((b.act === "yellow" || b.act === "red") && (input.water || input.fire)) || (b.act === "yellow" && s.tip === "off" && arena(w).none >= NO_ANSWER)) return "refill"; // hands off: let go
        return s.tip === "ball" ? "slot" : s.tip === "go" ? (s.slots.some((x) => x) ? "slot" : input.water ? null : "water") : null; // the big hand says the rest
      }
      if (rules.id === "glove") {
        if ((b.act === "sign" || b.act === "signs" || b.act === "hit") && input.water) return "refill"; // the wool gets wet, and the fist stays closed: let go
        if (s.tip === "jam") return "slot";
        return s.open ? (s.slots.some((x) => x) ? "slot" : input.water ? null : "water") : b.act === "sign" && !k.done.dodge ? "dodge" : null;
      }
      if (rules.id === "pot") {
        if ((b.act === "sign" || b.v.cover) && (input.water || input.fire)) return "refill"; // it sits down on its fire: let go
        if (s.tip === "soup") return s.slots.some((x) => x) ? "slot" : input.water ? null : "water";
        return s.tip === "under" ? (input.water ? null : "water") : b.act === "sign" && !k.done.dodge ? "dodge" : null;
      }
      if (rules.water && (s.tip === "meet" || b.act === rules.openAct)) return input.water ? null : "water";
      // It hides from the water, also from quick taps: let go of the button.
      if (rules.bends) {
        if (s.wants === "water") return input.water ? null : "water"; // gunk is on the rocket
        if (b.act === "aim" && input.water) return "refill"; // it washes the ball away: let go
        if (s.tip === "bend") return holds(w, w.rules.needs) ? "slot" : null;
        if (rules.signActs.includes(b.act)) return k.done.dodge ? null : "dodge";
        return !holds(w, w.rules.needs) && s.things.some((t) => t.kind === w.rules.needs && t.pos[2] === 0) ? "pickup" : null;
      }
      if (s.tip === "tooth" || s.tip === "door") return s.slots.some((x) => x) ? "slot" : "water";
      if (rules.id === "clock") return (b.act === "stomp" || b.v.locked) && input.water ? "refill" : null; // the picture of the shadow says the rest
      if (rules.jamAct && b.act === rules.openAct && input.water) return "refill"; // it gargles, and land slips off: let go
      if (s.tip === "jam") return "slot";
      if (rules.water && b.act === "idle" && b.t > 2.5) return "refill";
      if (rules.water) return null; // it needs no found thing
      if (rules.signActs.includes(b.act)) return k.done.dodge && arena(w).none < NO_ANSWER ? null : "dodge";
      if (b.act === rules.openAct && holds(w, w.rules.needs)) return k.done.slot ? null : "slot";
      if (!holds(w, w.rules.needs) && s.things.some((t) => t.kind === w.rules.needs)) return "pickup";
      return null;
    }
    case "presents": return s.presents.held > 0 && !k.done.give ? "give" : null;
    default: return null;
  }
}
