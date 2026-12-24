/**
 * One recipe for honey and wax, shared by the models, the honey lakes and the dome inside. Needs SHADE (uNoise, skyLight) before it.
 * The paint says how thick the stuff is: pale gold is a thin edge, dark amber is deep. `honeyDepth` reads that way back from
 * the green of the paint, and `honeyThrough` gives the light that is left after it. The same numbers stand in art/honey.py.
 */
export const HONEY = /* glsl */ `
vec3 honeyThrough(float d) { return exp(-vec3(.20, .46, 2.0) * d); }
/** The sky as honey gives it back: a violet sky on amber would look like plums. */
vec3 honeySky(vec3 sky, float warm) { return mix(sky, dot(sky, vec3(.3, .5, .2)) * vec3(1.18, 1., .62), warm); }
float honeyDepth(vec3 paint) { return -log(max(paint.g, .02)) / .46; }
/**
 * Light that comes out of honey (clear 1) or wax (clear 0). Linear colour, without the mirror light on the surface.
 *   n, v, sun, up  normal, to the eye, to the sun, up: the same space, unit length
 *   at, slide      as for iceColor: a place on the surface (1.5 units per metre), and the way the eye moves along it
 */
vec3 honeyLight(vec3 paint, float clear, vec3 n, vec3 v, vec3 sun, vec3 sunColor, vec3 up, float party, vec2 at, vec2 slide, float dist) {
  float straight = clamp(dot(n, v), 0., 1.), d = honeyDepth(paint), lod = clamp(log2(dist * .22), 0., 5.);
  // Slow clouds under the skin slide when the eye moves: that reads as depth. From the side the way through is short.
  float cloud = textureLod(uNoise, (at - slide * .55) * .13 + vec2(0., uTime * .003), lod).r;
  d *= mix(1., (.35 + 1.00 * straight) * (.45 + 1.10 * cloud), clear);
  vec3 c = honeyThrough(d);
  float front = .5 + .5 * dot(n, sun), behind = max(dot(v, -sun), 0.);
  // Sun that wanders inside: most on the lit side, some comes out at the side away from the sun, and much when the sun stands behind.
  float wander = mix(.20, .06, clear) * front * front + mix(.08, .17, clear) * pow(max(1. - front, 0.), 2.) + .34 * behind * behind * behind;
  vec3 lit = c * (sunColor * wander + honeySky(skyLight(-v, up, party), .85) * mix(.10, .32, clear));
  // Wax is milky: a little of the cool sky comes straight back from the skin, and that keeps the shade from turning into custard.
  lit += (1. - clear) * honeySky(skyLight(n, up, party), .55) * vec3(.085, .078, .085);
  // Bubbles hang in clear honey.
  float bub = textureLod(uNoise, (at - slide * .35) * .30, lod).b, ring = smoothstep(.13, .09, bub) * clear * smoothstep(9., 3., dist);
  return lit + honeyThrough(d * .4) * sunColor * ring * .05;
}
/** Mirror light on the skin: a small sharp sun and the sky at flat angles. For devices without a reflection picture. */
vec3 honeyShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party, float clear) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .045 + .60 * f * f * f * f;
  float s = max(dot(r, sun), 0.), s2 = s * s, s8 = s2 * s2 * s2 * s2, s64 = s8 * s8 * s8 * s8 * s8 * s8 * s8 * s8;
  // A second light stands high beside the eye, like a bright window: sticky things always show one sharp spot.
  float k = max(dot(r, normalize(up * 1.1 + v * .35 + cross(up, v) * .7)), 0.), k8 = k * k * k * k; k8 *= k8; float k64 = k8 * k8 * k8 * k8 * k8 * k8 * k8 * k8;
  return honeySky(skyLight(r, up, party), .75) * f * mix(.6, 1.7, clear) + sunColor * vec3(.8, 1., 1.3) * (k64 * k64 * .55 + k64 * .05) * clear + sunColor * mix(s8 * .05, s64 * s64 * 1.5 + s8 * s8 * .10, clear);
}`;
