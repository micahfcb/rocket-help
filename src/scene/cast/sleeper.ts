/**
 * The animal that sleeps around the red planet. Its back is the ridge.
 *
 * The model lies straight, in metres: x to its right side, y up, z from the nose (0) to the tail (57). The vertex shader bends
 * it onto a circle on the globe. `on(x, y, z)` does the same for anything else: trees on the back, smoke at the nose, the mouth.
 */
import { Matrix4, Quaternion, SkinnedMesh, Sphere, Vector2, Vector3, type Mesh, type Object3D } from "three";
import { GLOBE_R, type Dir } from "../../contract.ts";
import { changedMaterial, model } from "../models.ts";
import { look } from "../shade.ts";

export type SleeperPlace = {
  /** The middle of the circle that it lies on. The village lies there. */
  middle: Dir;
  /** Size of the circle, in radians on the globe. */
  ring: number;
  /** Where the nose is, in radians around the middle. 0 is north of it, positive is east. The body runs back from the nose toward north. */
  nose: number;
};
/** The proposal of the art: the highest part of the back stands behind the village, the head lies south-east, a gap stays open in the south. */
export const SLEEPER: SleeperPlace = { middle: [0, 0.07, 0.9975], ring: 0.87, nose: 2.42 };
/** Places on the model: the middle of the open mouth, a place to wait 3 m before it, the nostrils of the sleeping animal, and the throat, where the light comes from. */
export const SLEEPER_AT = { mouth: [0, 2.3, 1.0], gate: [0, 2.3, -2.4], nostrils: [[0.42, 2.6, 0.1], [-0.42, 2.6, 0.1]], throat: [0, 2.2, 7.4] } as const;
/** The upper head turns here (y, z). The model is sculpted with a mouth that stands open by OPEN. Both are the same as in art/sleeper.py. */
const HINGE = [2.2, 6.2] as const, OPEN = (26 * Math.PI) / 180;

export type Sleeper = {
  root: Object3D;
  on(x: number, y: number, z: number, out?: Vector3): Vector3;
  /** `breath` -1 to 1 (below 0 it breathes in), `mouth` 0 to 1 open, `awake` 0 to 1 opens the eyes, `time` in seconds. */
  pose(breath: number, mouth: number, awake: number, time: number): void;
  dispose(): void;
};

const TURN = new Quaternion();
const frameOf = (p: SleeperPlace) => {
  const m = new Vector3(...p.middle).normalize(), north = new Vector3(0, 1, 0).addScaledVector(m, -m.y).normalize(), east = new Vector3().crossVectors(north, m);
  return new Matrix4().makeBasis(east, north, m);
};

/** The same formula as `bend` in the shader. */
export function sleeperPoint(p: SleeperPlace, x: number, y: number, z: number, out = new Vector3()): Vector3 {
  const a = p.nose - z / (GLOBE_R * Math.sin(p.ring)), b = p.ring - x / GLOBE_R, r = GLOBE_R + y;
  return out.set(Math.sin(b) * Math.sin(a), Math.sin(b) * Math.cos(a), Math.cos(b)).multiplyScalar(r).applyMatrix4(frameOf(p));
}

const BEND = /* glsl */ `
uniform vec2 uRing; uniform mat4 uFrame; uniform float uBreath, uJaw;
/** Head and jaw are one skin. How much a place goes with the head: 0 for the jaw, 1 for the head, between them in the cheeks and the neck. See follow() in art/sleeper.py. */
float follow(vec3 p) {
  float y = p.y - ${HINGE[0].toFixed(1)}, z = ${HINGE[1].toFixed(1)} - p.z, far = length(vec2(y, z)), a = atan(y, z), g = (far - 4.55) / .75, x = p.x / .34;
  float line = radians(-10.5 - 3.4 * exp(-g * g) - .6 * smoothstep(4.6, 5.8, far) + 1.8 * exp(-x * x) * smoothstep(4.8, 5.6, far)), e = radians(26.) * (1. - smoothstep(1.6, 3.5, far));
  return clamp((a - line + e) / (radians(26.) + 2. * e), 0., 1.) * (1. - smoothstep(radians(105.), radians(175.), a));
}
vec3 swing(vec3 p, vec2 pivot, float angle) { float c = cos(angle), s = sin(angle); p.yz -= pivot; return vec3(p.x, p.y * c - p.z * s + pivot.x, p.y * s + p.z * c + pivot.y); }
/** How much of the breath reaches a place: most at the ribs, a little at the neck, none in the tail. */
float chest(float z) { float a = (z - 18.) / 8.5, b = (z - 9.) / 3.; return exp(-a * a) + .25 * exp(-b * b); }
vec3 swell(vec3 p) { float w = chest(p.z) * uBreath, high = smoothstep(0., 2.5, p.y); return vec3(p.x * (1. + .035 * w * high), p.y * (1. + .085 * w * high), p.z); }
/** Awake it smiles: the cheeks push the lower lids up, and the corners of the mouth rise. Places with a closed mouth. */
uniform float uSmile;
vec3 smile(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz), c = (q - vec3(1.50, 2.86, 3.90)) / vec3(.70, .50, .62), m = (q - vec3(1.35, 1.10, 3.05)) / vec3(.60, .50, .95);
  return p + uSmile * (exp(-dot(c, c)) * vec3(sign(p.x) * .14, .52, -.14) + exp(-dot(m, m)) * vec3(sign(p.x) * .06, .44, .12));
}
vec2 around(vec3 p) { return vec2(uRing.y - p.z / (${GLOBE_R.toFixed(1)} * sin(uRing.x)), uRing.x - p.x / ${GLOBE_R.toFixed(1)}); }
vec3 bend(vec3 p) { vec2 a = around(p); return (uFrame * vec4(vec3(sin(a.y) * sin(a.x), sin(a.y) * cos(a.x), cos(a.y)) * (${GLOBE_R.toFixed(1)} + p.y), 1.)).xyz; }
vec3 bendDirection(vec3 n, vec3 p) {
  vec2 a = around(p); vec3 up = vec3(sin(a.y) * sin(a.x), sin(a.y) * cos(a.x), cos(a.y)), out_ = vec3(cos(a.y) * sin(a.x), cos(a.y) * cos(a.x), -sin(a.y)), back = vec3(-cos(a.x), sin(a.x), 0.);
  return mat3(uFrame) * (up * n.y - out_ * n.x + back * n.z);
}`;

export function createSleeper(place: SleeperPlace = SLEEPER): Sleeper {
  const root = model("sleeper"), mesh = root.children[0] as SkinnedMesh, breathing = { value: 0 }, jaw = { value: 0 }, smile = { value: 0 }, glow = { value: 0 };
  const material = changedMaterial("sleeper", {
    name: "sleeper",
    change(s) {
      s.uniforms.uTime = look.uTime; s.uniforms.uBreath = breathing; s.uniforms.uJaw = jaw; s.uniforms.uSmile = smile; s.uniforms.uInside = glow; s.uniforms.uRing = { value: new Vector2(place.ring, place.nose) }; s.uniforms.uFrame = { value: frameOf(place) };
      s.vertexShader = s.vertexShader.replace("void main() {", `${BEND}\nvarying vec3 vLying; varying float vPalate;\nvoid main() {\n vLying = position; float turned = aFlag.w > .5 ? uJaw * follow(position) : 0.;`)
        .replace("#include <defaultnormal_vertex>", `vec3 lying = (bindMatrixInverse * (getBoneMatrix(skinIndex.x) * (bindMatrix * vec4(position, 1.)))).xyz; if (aFlag.w > .5) { lying = swing(lying, vec2(${HINGE[0].toFixed(1)}, ${HINGE[1].toFixed(1)}), turned); objectNormal = swing(objectNormal, vec2(0.), turned); } objectNormal = bendDirection(objectNormal, lying);\n#include <defaultnormal_vertex>`)
        // The back of the eyeballs hangs into the open throat: there it has the colour of the palate.
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n { vec3 ball = position - vec3(sign(position.x) * .98, 4.22, 5.17); vPalate = aFlag.w < .5 && dot(ball, ball) < 1.7 ? smoothstep(.35, .1, dot(ball, vec3(0., .485, -.765))) * smoothstep(.3, 0., ball.y) : 0.; }`)
        .replace("#include <skinning_vertex>", `#include <skinning_vertex>\n if (aFlag.w > .5) transformed = swing(transformed, vec2(${HINGE[0].toFixed(1)}, ${HINGE[1].toFixed(1)}), turned); if (aFlag.w > .5) transformed = smile(transformed); transformed = bend(swell(transformed));`);
      // One picture for 57 metres is soft from near. Two sizes of grain give the stone its bite, as on the ground.
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        {
        #ifdef LAMBERT
          vec4 g1 = texture2D(uNoise, vMapUv * 17.), g2 = g1.brga; // weak devices: one read for both
        #else
          vec4 g1 = texture2D(uNoise, vMapUv * 9.), g2 = texture2D(uNoise, vMapUv * 31.);
        #endif
          diffuseColor.rgb *= (.76 + .48 * g1.g) * (.84 + .32 * g2.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .035, .02), vPalate); }
        // The fire in the belly shines out through the throat: gold in the depth, rose at the lips.
        if (vLying.z > .8 && vLying.z < 9. && abs(vLying.x) < 1.6) {
          float inside = smoothstep(1.12, 1.0, length((vLying - vec3(0., 2.22, 4.5)) / vec3(1.26, 1.42, 3.75))), deep = smoothstep(1.2, 8., vLying.z);
          inside = max(inside, vPalate); totalEmissiveRadiance += uInside * inside * (vec3(1., .24, .10) * .10 + vec3(1., .40, .05) * 1.05 * pow(deep, 1.4) + vec3(1., .66, .20) * .9 * pow(deep, 6.));
        }`)
        .replace("void main() {", "varying vec3 vLying; varying float vPalate; uniform float uInside;\nvoid main() {");
    },
  });
  mesh.material = material; mesh.frustumCulled = true; mesh.boundingSphere = new Sphere(new Vector3(), GLOBE_R + 9); (mesh as Mesh).userData.bent = true;
  const bone = (n: string) => root.getObjectByName(n)!, head = bone("head"), lids = [bone("lidL"), bone("lidR")], ears = [bone("earL"), bone("earR")], tail = bone("tail");
  tail.position.y -= 0.4; tail.position.z -= 0.6;          // the tuft sits on the end of the tail, not behind it
  const rest = new Map([head, tail, ...lids, ...ears].map((b) => [b, b.quaternion.clone()] as const)), axis = new Vector3();
  const turn = (b: Object3D, x: number, y: number, z: number, a: number) => b.quaternion.copy(rest.get(b)!).multiply(TURN.setFromAxisAngle(axis.set(x, y, z).normalize(), a));
  return {
    root,
    on: (x, y, z, out) => sleeperPoint(place, x, y, z, out),
    pose(breath, mouth, awake, time) {
      breathing.value = breath;
      const open = mouth * mouth * (3 - 2 * mouth);
      // Asleep the lips lie on each other. A breath lifts them a little, awake it smiles with a small gap, and the wide mouth goes 9 degrees farther than the sculpted one.
      const lift = -0.014 + 0.008 * breath + 0.01 * awake + (OPEN + 0.15) * open;
      turn(head, 1, 0, 0, lift - OPEN); jaw.value = lift - OPEN; glow.value = Math.min(1, open * 1.3) * (1 + 0.12 * Math.sin(time * 2.3) + 0.06 * Math.sin(time * 5.9));
      // One ear twitches now and then: the first sign that this is no mountain.
      const t = time % 7.3, twitch = t < 1.5 ? Math.sin(t * 15) * Math.exp(-t * 2.2) : 0;
      turn(ears[0], 0, 0.3, 1, 0.05 * breath + 0.6 * twitch + 0.1 * awake); turn(ears[1], 0, -0.3, -1, 0.05 * breath + 0.1 * awake);
      const blink = awake > 0.9 && time % 4.1 < 0.14 ? 0.85 : 0, up = 0.88 * awake * (1 - blink);
      // The lids stay heavy, also when it is awake. Their inner ends go up and the outer ends down: from the side the other way round looks angry.
      lids.forEach((l, i) => { turn(l, 0, 0, 1, (i ? 0.46 : -0.46) * awake); l.quaternion.multiply(TURN.setFromAxisAngle(axis.set(1, 0, 0), up)); });
      smile.value = awake;
      turn(tail, 0, 1, 0, 0.16 * Math.sin(time * 0.6) + 0.75 * awake * Math.sin(time * 5));
    },
    dispose() { material.dispose(); mesh.skeleton.dispose(); },
  };
}
