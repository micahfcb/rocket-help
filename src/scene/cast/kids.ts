/**
 * The children of the planets. All children of one body are drawn in one order: the shader moves arms, ears and body.
 * Origin between the feet, front +z, 0.62 m tall (0.83 with ears).
 */
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferGeometry, type Material } from "three";
import { changedMaterial, geometryOf, type Change } from "../models.ts";
import { look } from "../shade.ts";

export const KID_ACTS = ["idle", "wave", "point", "hide", "cheer", "hug"] as const;
export type KidAct = (typeof KID_ACTS)[number];
/** `act: "hug"` holds a present. Put it at (0, HUG_Y, HUG_Z) in the child's space, about 0.3 m wide. */
export const HUG_Y = 0.2, HUG_Z = 0.27;
/** Fur colours. Scarf, eyes and nose keep their own. */
export const KID_COLORS = ["#ffd9a0", "#8fe0d0", "#d9b0f4"];

/** Scarves for the ice planet. Without a scarf colour the children wear the yellow one of the pink planet. */
export const SCARVES = ["#c9304a", "#1c93a6", "#7446c4"];

/** `hat`: a rain hat made of leaves, for the green planet. Load the model `leafhat` first. It costs one more drawing order per body. */
export type KidPlace = { matrix: Matrix4; body: 0 | 1; color: number; scarf?: string; hat?: boolean };
/** Another hat than the model `leafhat`. The shape needs the flag `aFlag`, all zero. */
export type KidHat = { shape: BufferGeometry; material(poses: Change): Material };
export type Kids = {
  root: Group;
  /** Starts an act after `delay` seconds. It blends from the last one. */
  act(kid: number, act: KidAct, delay?: number): void;
  /** Moves a child. */
  place(kid: number, matrix: Matrix4): void;
  update(dt: number): void;
  dispose(): void;
};

const BLEND = 0.28;
/** A child without a hat gets one without size. */
const NO_HAT = new Matrix4().makeScale(0, 0, 0);

// Per arm: up sideways, up in front, inward, all in radians. Then the body.
const POSES = /* glsl */ `
attribute vec4 aKid; attribute vec4 aScarf; varying vec4 vScarf; uniform float uTime; uniform vec2 uEar; uniform float uArm;
struct Pose { vec3 left; vec3 right; vec4 body; float ear; };   // body: hop, stretch, lean forward, lean sideways
Pose poseOf(float act, float t) {
  float beat = sin(t * 6.2832), slow = sin(t * 2.1);
  Pose p = Pose(vec3(.12 + .05 * slow, 0., 0.), vec3(.12 - .05 * slow, 0., 0.), vec4(0., 1. + .018 * slow, 0., .03 * sin(t * 1.1)), .06 * slow);
  if (act < .5) return p;
  if (act < 1.5) { p.right = vec3(2.15 + .38 * sin(t * 11.), .10, 0.); p.body.w = -.10 + .03 * beat; p.ear = .22 + .10 * sin(t * 11. - 1.2); return p; }
  if (act < 2.5) { p.right = vec3(.22, 1.62 + .10 * max(beat, 0.), 0.); p.body.z = .13 + .04 * max(beat, 0.); p.body.x = .03 * max(beat, 0.); p.ear = .30; return p; }
  if (act < 3.5) { float shiver = sin(t * 46.) * .02; p.left = p.right = mix(vec3(shiver, 2.30, 1.05), vec3(shiver, 2.16, .76), step(.17, uArm)); p.body = vec4(0., .80 + .01 * slow, .24, shiver * .6); p.ear = -1.25 + shiver * 2.; return p; }
  if (act < 4.5) {
    float f = fract(t * 1.7), up = 4. * f * (1. - f), land = exp(-f * 9.) + exp(-(1. - f) * 14.);
    p.left = p.right = vec3(2.25 + .25 * sin(t * 13.), .1, 0.); p.body = vec4(.24 * up, 1.06 - .22 * land, -.04, .06 * slow); p.ear = min(.45 - 1.1 * (f - .5) * step(.02, up), .22); return p;
  }
  p.left = p.right = vec3(0., 1.36, .50); p.body = vec4(.02 * abs(beat), 1., -.06, .12 * sin(t * 2.6)); p.ear = .25 + .12 * sin(t * 2.6 - .7); return p;
}
vec3 turnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 turnZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
vec3 kidPoint(vec3 v, float part, Pose p, float solid) {
  float side = (part == 2. || part == 4.) ? -1. : 1.;
  if (part == 1. || part == 2.) {
    vec3 a = part == 1. ? p.left : p.right, hold = vec3(side * uArm, .295, 0.) * solid;
    float reach = 1. + .38 * smoothstep(.5, 1.6, max(a.x, a.y)) + .42 * step(.17, uArm) * smoothstep(1.7, 1.95, a.y);      // a lifted arm stretches, or the big head would hide it
    v = turnX(v - hold, -a.y); v = vec3(cos(a.z) * v.x - side * sin(a.z) * v.z, v.y, side * sin(a.z) * v.x + cos(a.z) * v.z);
    v = turnZ(v * mix(1., reach, solid), side * a.x) + hold;
  }
  if (part == 3. || part == 4.) {
    vec3 hold = vec3(side * uEar.x, uEar.y, -.01); float far = solid > .5 ? smoothstep(0., .22, distance(v, hold)) : 1.;
    v = turnZ(v - hold * solid, side * p.ear * far) + hold * solid;
  }
  if (part < 4.5) {
    float wide = inversesqrt(p.body.y); v *= mix(vec3(1.), vec3(wide, p.body.y, wide), solid);
    v = turnZ(turnX(v, p.body.z), p.body.w);
  }
  v.y += p.body.x * solid;
  return v;
}
`;

/** `warm`: a rim of warm light, for a night with lamps all around. It goes when the party light comes. */
export function createKids(places: KidPlace[], hat?: KidHat, warm = 0): Kids {
  const root = new Group(); root.name = "kids";
  const at = places.map(() => ({ mesh: 0, index: 0 })), from = new Float32Array(places.length), to = new Float32Array(places.length);
  const blend = new Float32Array(places.length).fill(1), wait = new Float32Array(places.length), next = new Float32Array(places.length).fill(-1);
  const meshes = ([0, 1] as const).map((body) => {
    const name = `kid${body}`, own = places.map((p, i) => ({ p, i })).filter((q) => q.p.body === body);
    const poses: Change = {
      name: warm ? "kid lamplight" : "kid",
      change(s) {
        s.uniforms.uTime = look.uTime;
        s.uniforms.uArm = { value: body === 0 ? 0.15 : 0.2 };
        s.uniforms.uEar = { value: body === 0 ? [0.07, 0.575] : [0, 0.59] };
        s.vertexShader = s.vertexShader
          .replace("void main() {", `${POSES.replace("uniform float uTime;", "")}\nvoid main() {`)
          .replace("#include <beginnormal_vertex>", `
            vScarf = aScarf; float part = floor(aFlag.w * 10. + .5), time = uTime + aKid.w;
            Pose a = poseOf(aKid.x, time), b = poseOf(aKid.y, time); float k = aKid.z * aKid.z * (3. - 2. * aKid.z);
            Pose p = Pose(mix(a.left, b.left, k), mix(a.right, b.right, k), mix(a.body, b.body, k), mix(a.ear, b.ear, k));
            vec3 objectNormal = kidPoint(normal, part, p, 0.);`)
          .replace("#include <begin_vertex>", "vec3 transformed = kidPoint(position, part, p, 1.);");
        s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `
          // The flag z is 0 on the fur, 0.8 on the scarf, 1 on eyes and nose. Only the yellow stripes of the scarf change, the cream ones stay.
          diffuseColor.rgb *= vFlag.z > .5 ? vec3(1.) : vColor.rgb;
          if (vFlag.z > .5 && vFlag.z < .9) diffuseColor.rgb = mix(diffuseColor.rgb, vScarf.rgb * min(diffuseColor.r * 1.4, 1.), vScarf.a * (1. - .8 * smoothstep(.40, .62, diffuseColor.b / max(diffuseColor.r, .01))));`)
          .replace("void main() {", "varying vec4 vScarf;\nvoid main() {");
        if (warm) s.fragmentShader = s.fragmentShader.replace("gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);", `{
          float edge = 1. - abs(dot(normal, normalize(vViewPosition))), lamps = ${warm.toFixed(2)} * (1. - partyAt(vW)); gl_FragColor.rgb += lamps * (vec3(1.25, .66, .24) * edge * edge * (.45 + .55 * clamp(dot(wN, wUp) * .7 + .5, 0., 1.)) + diffuseColor.rgb * vec3(.34, .24, .20));
        }
        gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);`);
      },
    };
    const material = changedMaterial(name, poses), geometry = geometryOf(name).clone();
    const mesh = new InstancedMesh(geometry, material, own.length), kid = new InstancedBufferAttribute(new Float32Array(own.length * 4), 4);
    kid.setUsage(DynamicDrawUsage); geometry.setAttribute("aKid", kid);
    const scarf = new InstancedBufferAttribute(new Float32Array(own.length * 4), 4); geometry.setAttribute("aScarf", scarf);
    const c = new Color();
    own.forEach(({ p, i }, n) => {
      mesh.setMatrixAt(n, p.matrix); mesh.setColorAt(n, c.set(KID_COLORS[p.color % KID_COLORS.length]));
      if (p.scarf) { c.set(p.scarf); scarf.setXYZW(n, c.r, c.g, c.b, 1); }
      kid.setXYZW(n, 0, 0, 1, (i * 1.37) % 5); at[i] = { mesh: body, index: n };
    });
    if (own.length) { mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += 0.5; } else { mesh.visible = false; mesh.setColorAt(0, c); /* The shader reads the tint, and it is built for a hidden mesh too. */ }
    root.add(mesh);
    // The hats share the poses of the children, so they bow and hop with the head.
    let hats: InstancedMesh | null = null;
    if (own.some(({ p }) => p.hat)) {
      const shape = (hat ? hat.shape : geometryOf("leafhat")).clone(); shape.setAttribute("aKid", kid); shape.setAttribute("aScarf", scarf);
      hats = new InstancedMesh(shape, hat ? hat.material(poses) : changedMaterial("leafhat", poses), own.length); c.set("#ffffff");
      own.forEach(({ p }, n) => { hats!.setMatrixAt(n, p.hat ? p.matrix : NO_HAT); hats!.setColorAt(n, c); });
      hats.boundingSphere = mesh.boundingSphere; root.add(hats);
    }
    return { mesh, kid, hats, hatted: own.map(({ p }) => !!p.hat) };
  });

  return {
    root,
    act(i, act, delay = 0) { const n = KID_ACTS.indexOf(act); if (next[i] === n || (next[i] < 0 && to[i] === n)) return; next[i] = n; wait[i] = delay; },
    place(i, matrix) {
      const { mesh, index } = at[i], { mesh: body, hats, hatted } = meshes[mesh];
      body.setMatrixAt(index, matrix); body.instanceMatrix.needsUpdate = true;
      if (hats && hatted[index]) { hats.setMatrixAt(index, matrix); hats.instanceMatrix.needsUpdate = true; }
    },
    update(dt) {
      for (let i = 0; i < places.length; i++) {
        if (next[i] < 0 && blend[i] >= 1) continue;
        blend[i] = Math.min(1, blend[i] + dt / BLEND);
        if (next[i] >= 0) { wait[i] -= dt; if (wait[i] <= 0 && blend[i] >= 1) { from[i] = to[i]; to[i] = next[i]; next[i] = -1; blend[i] = 0; } }
        const { mesh, index } = at[i], { kid } = meshes[mesh];
        kid.setXYZ(index, from[i], to[i], blend[i]); kid.needsUpdate = true;
      }
    },
    dispose() { for (const { mesh, hats } of meshes) for (const m of hats ? [mesh, hats] : [mesh]) { m.geometry.dispose(); m.material instanceof Array || m.material.dispose(); m.dispose(); } },
  };
}
