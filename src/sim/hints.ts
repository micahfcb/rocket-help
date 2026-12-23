/** One hint at a time, and only while the player has not done the thing. The screens show it as a picture and a voice. */
import type { Hint, Input } from "../contract.ts";
import { STEP } from "../contract.ts";
import { norm } from "./math.ts";
import { along, type Orbit } from "./phases/orbit.ts";
import { holds, type World } from "./world.ts";

type Know = { done: Partial<Record<Hint, boolean>>; since: number; want: Hint | null };

export function giveHint(w: World, input: Input) {
  const k = (w.own.know ??= { done: {}, since: 0, want: null }) as Know, s = w.s;
  learn(w, k, input);
  const want = wish(w, k, input);
  k.since = want === k.want ? k.since + STEP : 0;
  k.want = want;
  // The first planet helps soon. Later, and after a loss, a hint waits until the player seems stuck.
  const patience = s.setup.place === "pink" && s.setup.losses === 0 ? 0.5 : 5;
  s.hint = want && k.since >= (k.done[want] ? 9 : patience) ? want : null;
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
      return !k.done.pickup && s.things.some((t) => t.kind === w.rules.needs && t.pos[1] > s.rocket.pos[1] && t.pos[1] < s.rocket.pos[1] + 45) ? "pickup" : null;
    case "planet": case "inside": {
      if (input.water && s.tank === 0) return "refill";
      if (s.fires.some((f) => f.miss > 0.6)) return "root";
      if (s.jet.aimOn && !input.water && s.tank > 0.2 && !(k.done.refill && s.tank < 0.9)) return "water";
      if (s.phase === "planet" && s.fires.every((f) => f.size === 0)) {
        const o = (w.own.globe as { orbit: Orbit }).orbit;
        return along(o.dir, norm(s.opening!.pos)) < 14 ? "goIn" : "smoke";
      }
      return null;
    }
    case "boss": {
      const b = s.boss!, rules = w.rules.boss;
      if (rules.signActs.includes(b.act)) return k.done.dodge ? null : "dodge";
      if (b.act === rules.openAct && holds(w, w.rules.needs)) return k.done.slot ? null : "slot";
      if (!holds(w, w.rules.needs) && s.things.some((t) => t.kind === w.rules.needs)) return "pickup";
      return null;
    }
    case "presents": return s.presents.held > 0 && !k.done.give ? "give" : null;
    default: return null;
  }
}
