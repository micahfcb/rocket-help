/** Burnt ground. Each patch belongs to a fire of the place. A creeping fire draws its patch out into a trail, a leaping one starts a new patch where it lands. */
import { Color, Vector4 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type V3 } from "../../contract.ts";
import { surfaceRadius } from "../../sim/ground.ts";
import { groundUniforms, SCORCHES } from "./ground.ts";

/** A fire on a chimney has this height: it stands like one on the ground, but it leaves no mark in the air. */
export const CHIMNEY = 0.3;

const unit = (p: V3): V3 => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const metres = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * GLOBE_R;
type Patch = { source: number; from: V3; to: V3; r: number };

/** How high a fire is over the ground, in metres. */
export const above = (place: PlaceDef, p: V3) => Math.hypot(p[0], p[1], p[2]) - surfaceRadius(place, unit(p));

/** The places where fire will come next: the spark of a leaping fire, and a flame of a group that a neighbour lights again. 0 to 1. */
export function threatAt(state: LevelState, place: PlaceDef, i: number): number {
  const f = state.fires[i], s = f.source; if (s === undefined) return 0;
  const way = place.fires[s]?.way?.kind; if (way !== "leap" && way !== "group") return 0;
  let breath = 0, first = true;
  for (const o of state.fires) if (o !== f && o.source === s) { breath = Math.max(breath, o.breath ?? 0); if (o.id < f.id) first = false; }
  return way === "leap" ? (first ? 0 : 0.35 + 0.65 * breath) : f.size > 0 ? 0 : breath;
}

/** What grows back where the front of the healing ground runs: grass, snow, sand, leaves or foam of this planet. */
const FRESH: Record<string, string> = { pink: "#ffd4f0", ice: "#e4f6ff", red: "#ffe0a8", green: "#a8f07a", orange: "#e2ecff", honey: "#fff0a8", sea: "#c8fff0", autumn: "#ffe08a", farm: "#b4ee6c", race: "#ffdca0", tree: "#f2faff" };
/** The front waits until the eye has landed, starts slowly under the rocket, and is round the planet after 5 seconds. */
const HEAL_WAIT = 0.35, HEAL_TIME = 4.6;
const healed = (t: number) => { const k = Math.min(1, Math.max(0, (t - HEAL_WAIT) / HEAL_TIME)); return k <= 0 ? -1 : GLOBE_R * 3.5 * (0.45 * k + 0.55 * k * k); };

export function createBurns(place: PlaceDef) {
  const patches: Patch[] = [], heal = groundUniforms.uHeal.value, fresh = groundUniforms.uFresh.value, tint = new Color(FRESH[place.id] ?? "#ffffff"), at = place.arrive.dir;
  heal.set(at[0], at[1], at[2], -1); fresh.set(tint.r, tint.g, tint.b, 0);
  for (let i = 0; i < SCORCHES; i++) { groundUniforms.uScorch.value[i].set(0, 1, 0, 0); groundUniforms.uScorchTo.value[i].set(0, 1, 0, 0); }
  return (state: LevelState, calm = false) => {
    // The boss is beaten: the ground heals once, from the place where the rocket lands.
    const over = state.phase === "gift" || state.phase === "won" || state.party > 0, front = state.phase === "presents" && !over ? healed(state.t) : over ? 99 : -1;
    heal.w = front; fresh.w = over || front < 0 ? 0 : (calm ? 0.45 : 0.8) * Math.min(1, Math.max(0, (GLOBE_R * 3.5 - front) / 8));
    state.fires.forEach((f, i) => {
      if (f.source === undefined && !place.fires[i]) return;
      const source = f.source ?? i, def = place.fires[source], way = def?.way; if (!def || f.size <= 0.02 || f.roof !== undefined || way?.kind === "drive") return; // in a chimney it burns no ground
      if (way?.kind === "leap" && (threatAt(state, place, i) > 0 || above(place, f.pos) > 0.3)) return; // the spark, or in the air
      const group = way?.kind === "group", dir = group ? def.dir : unit(f.pos), want = (group ? way.spread + 0.5 : 1.1) + f.size * 0.42;
      let p = patches.find((x) => x.source === source && (way?.kind !== "leap" && !place.wind || metres(x.to, dir) < 2));
      if (!p) { if (patches.length >= SCORCHES) return; patches.push(p = { source, from: dir, to: dir, r: 0 }); }
      p.to = dir; p.r = Math.max(p.r, want);
    });
    patches.forEach((p, i) => { (groundUniforms.uScorch.value[i] as Vector4).set(p.from[0], p.from[1], p.from[2], p.r); (groundUniforms.uScorchTo.value[i] as Vector4).set(p.to[0], p.to[1], p.to[2], 0); });
  };
}
