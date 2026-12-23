/** The one breath that everything on the red planet follows: dust, smoke, cloth, grass and the back of the animal. */
import { Vector3 } from "three";
import type { LevelState } from "../../contract.ts";

/** `uBreath` is `state.breath`. `uDrift` is how far the air has moved, in metres. `uNose`: where the breath comes from. */
export const breathUniforms = { uBreath: { value: 0 }, uDrift: { value: 0 }, uNose: { value: new Vector3(0, 0, 1) } };
export const BREATH = /* glsl */ `
uniform float uBreath, uDrift; uniform vec3 uNose;
/** The way of the air when it breathes out, along the ground at the direction u. */
vec3 awayAt(vec3 u) { return normalize(u - uNose * dot(u, uNose) * 1.0001 + 1e-5); }`;
/** Streaks of sand or dust in the wind, 0 to 1. The air runs out from the nose, over the whole ball, and back. */
export const DRIFT = /* glsl */ `
${BREATH}
float driftAt(vec3 u, float lod) {
  vec3 e = normalize(cross(vec3(.02, 1., .01), uNose)), f = cross(uNose, e); float far = acos(clamp(dot(u, uNose), -1., 1.)), a = atan(dot(u, f), dot(u, e)) * .1591549;
  vec4 n = textureLod(uNoise, vec2(a * 5. + sin(far * 5.) * .06, far * .42 - uDrift * .035), lod); return smoothstep(.46, .80, n.r * .55 + n.g * .5) * sin(far);
}`;

/** Metres that the air moves in one second of a full breath. */
const WIND = 9;
export function updateBreath(state: LevelState, dt: number, calm: boolean): void {
  const b = state.breath ?? 0; breathUniforms.uBreath.value = b;
  // It always drifts on a little, so that it does not only swing to and fro.
  breathUniforms.uDrift.value = (breathUniforms.uDrift.value + (b * WIND * (calm ? 0.4 : 1) + 0.8) * dt) % 10000;
}
