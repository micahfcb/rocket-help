/** Slow curtains of polar light, as GLSL. Two reads of `uNoise`. Needs SHADE before it. */
export const AURORA = /* glsl */ `
/** d: view direction, up: away from the ground, e: radians over the horizon, high: how far the light reaches up. */
vec3 auroraAt(vec3 d, vec3 up, float e, float high) {
  vec3 h = normalize(d - up * dot(d, up) + 1e-4); vec2 q = vec2(h.x * 1.1 + h.z * .7, h.y * 1.1 - h.z * .6);
  vec4 slow = texture2D(uNoise, q * .16 + vec2(uTime * .0022, .3)); vec4 fine = texture2D(uNoise, q * .75 + slow.rg * .5 + vec2(-uTime * .006, .1));
  vec3 sum = vec3(0.);
  for (int i = 0; i < 2; i++) {
    // A curtain begins and ends slowly at its sides, and its rays are short there.
    float here = i == 0 ? smoothstep(.68, .26, slow.r) : smoothstep(.28, .64, fine.g * .35 + slow.r * .65);
    float a = i == 0 ? slow.r : slow.g, ray = (i == 0 ? fine.g : fine.r) * mix(.45, 1., here), foot = high * (i == 0 ? .10 + .75 * a : .42 + .85 * a), t = (e - foot) / high;
    // Bright and sharp at the foot, then rays of different length that fade.
    float body = smoothstep(-.035, .03, t) * exp(-max(t, 0.) * mix(6.5, 1.7, smoothstep(.3, .8, ray))) * (.35 + 1.1 * ray);
    vec3 tint = mix(vec3(.16, 1., .62), vec3(.12, .62, .95), smoothstep(.05, .45, t)); tint = mix(tint, vec3(.62, .30, .95), smoothstep(.35, .95, t));
    sum += tint * body * here * (i == 0 ? 1. : .5);
  }
  return sum;
}`;
