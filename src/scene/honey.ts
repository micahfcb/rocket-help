import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/**
 * One recipe for honey and wax, shared by the models, the honey lakes and the dome inside. Needs SHADE (uNoise, skyLight) before it.
 * The paint says how thick the stuff is: pale gold is a thin edge, dark amber is deep. `honeyDepth` reads that way back from
 * the green of the paint, and `honeyThrough` gives the light that is left after it. The same numbers stand in art/honey.py.
 */
export const HONEY = /* glsl */ `
/** Red fades late but then quickly: without the second part a deep cell is a red disc instead of a brown hole. */
vec3 honeyThrough(float d) { return exp(-vec3(.20, .46, 2.0) * d - vec3(.011, 0., 0.) * d * d); }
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
  d *= mix(1., (.18 + 1.05 * straight * straight) * (.55 + .90 * cloud), clear);
  vec3 c = honeyThrough(d);
  float front = .5 + .5 * dot(n, sun), behind = max(dot(v, -sun), 0.);
  // Sun that wanders inside: most on the lit side, some comes out at the side away from the sun, and much when the sun stands behind.
  float wander = mix(.20, .15, clear) * front * front + mix(.08, .24, clear) * pow(max(1. - front, 0.), 2.) + .40 * behind * behind * behind;
  vec3 lit = c * (sunColor * wander + honeySky(skyLight(-v, up, party), .85) * mix(.10, .46, clear));
  // Wax is milky: a little of the cool sky comes straight back from the skin, and that keeps the shade from turning into custard.
  lit += (1. - clear) * honeySky(skyLight(n, up, party), .80) * vec3(.090, .080, .075) * (.12 + .88 * smoothstep(.08, .5, paint.g));
  // Bubbles hang in clear honey.
  float bub = textureLod(uNoise, (at - slide * .35) * .30, lod).b, ring = smoothstep(.13, .09, bub) * clear * smoothstep(9., 3., dist);
  return lit + honeyThrough(d * .4) * sunColor * ring * .05;
}
/** What little light honey throws back: one long soft streak and a breath of sky at flat angles. More than this, and it looks like polished metal. */
vec3 honeyShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party, float clear) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .02 + .22 * f * f * f * f;
  // The light stands high beside the eye. The streak is narrow across and long from top to bottom, as on a spoon full of honey.
  vec3 side = normalize(cross(up, v) + vec3(1e-4)), to = normalize(up * .8 + v * .7 + side * .55), lift = cross(to, side);
  vec2 off = vec2(dot(r, side) - dot(to, side), dot(r, lift)); float ahead = smoothstep(.1, .6, dot(r, to));
  float streak = exp(-off.x * off.x * 42. - off.y * off.y * 3.2) * ahead, s = max(dot(r, sun), 0.); s *= s; s *= s; s *= s;
  return honeySky(skyLight(r, up, party), .75) * f * mix(.6, 1., clear) + sunColor * vec3(1., .92, .72) * streak * .16 * clear + sunColor * s * .05 * (1. - clear);
}`;

const rad = Math.PI / 180, one = new Vector3(1, 1, 1);

/** The hill `combhill`: turn from +z and height of its eight lids, in degrees. The same numbers stand in art/honey.py. */
export const LIDS: readonly (readonly [number, number])[] = [[-62, 21], [-31, 20], [0, 21], [31, 20], [62, 21], [-42, 49], [0, 50], [42, 49]];
/** Where a lid (or an extra drip) sits on the hill. The lid looks along its own +z. */
export function lidPlace(i: number): Matrix4 {
  const a = LIDS[i][0] * rad, b = LIDS[i][1] * rad, n = new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), x = new Vector3(0, 1, 0).cross(n).normalize();
  return new Matrix4().makeBasis(x, new Vector3().crossVectors(n, x), n).setPosition(n.x * 5.46, n.y * 5.46 - 0.6, n.z * 5.46);
}
/** Free combs that lean against the hill, so that its outline is not a ball: model, turn from +z, distance, own turn, lean outward (degrees), size. */
export const HILL_COMBS: readonly (readonly ["comb0" | "comb1", number, number, number, number, number])[] = [["comb0", -102, 5.5, 58, 14, 1.05], ["comb0", 104, 5.6, -62, 16, 0.95], ["comb1", 138, 5.4, -30, 14, 1.05], ["comb1", -140, 5.6, 20, 12, 1.15]];
export function combPlace(i: number): Matrix4 {
  const [, turn, far, own, lean, size] = HILL_COMBS[i], a = turn * rad, out = new Vector3(Math.sin(a), 0, Math.cos(a));
  const q = new Quaternion().setFromAxisAngle(new Vector3(out.z, 0, -out.x), lean * rad).multiply(new Quaternion().setFromEuler(new Euler(0, own * rad, 0)));
  return new Matrix4().compose(out.multiplyScalar(far).setY((-far * far) / 32), q, one.clone().multiplyScalar(size));
}

/** The dome of the pack `honeycomb`: eight wall parts around the middle of the floor. Part 0 is the far wall (-z). Its far half alone is enough for a camera that stands still. */
export const domePart = (i: number): Matrix4 => new Matrix4().makeRotationY(-i * 45 * rad);
/** Places for the floor pieces. They fit together and leave no gap inside `far` metres. */
export function honeyFloor(far = 13.4): Matrix4[] {
  const p = 1.1 * Math.sqrt(3), out: Matrix4[] = [];
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) {
    const x = p * (2.5 * a + 0.5 * b), z = p * ((Math.sqrt(3) / 2) * a + 1.5 * Math.sqrt(3) * b);
    if (Math.hypot(x, z) < far + 2.9) out.push(new Matrix4().makeTranslation(x, 0, z));
  }
  return out;
}
