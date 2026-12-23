/** The way in to the hidden fire: a ring of old stones around a hole that glows from far inside. */
import { CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, type Material, type Vector4 } from "three";
import type { Opening, PlaceDef } from "../../contract.ts";
import { groundNormal, surfacePoint } from "../../sim/ground.ts";
import { changed, has, many } from "../kit.ts";
import { look, SHADE, type Finish } from "../shade.ts";
import { createArrow } from "./arrow.ts";
import { randomFrom } from "./layout.ts";

const R = 1.75, spin = new Quaternion();
type Hot = Record<"uMouth" | "uHeat", { value: unknown }>;
/** The sides that look into the hole take its glow. */
const glowing = (hot: Hot): NonNullable<Finish["extra"]> => ({
  name: "mouth",
  change(s) {
    const end = "gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);"; Object.assign(s.uniforms, hot);
    s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform vec3 uMouth; uniform float uHeat;\nvoid main() {").replace(end, `{
        vec3 to = uMouth - vW, n1 = inverseTransformDirection(normal, viewMatrix); float d = length(to), facing = max(0., dot(n1, to / d) + .15);
        gl_FragColor.rgb += (diffuseColor.rgb + .05) * vec3(3.6, 1.15, .28) * uHeat * facing * exp(-max(0., d - 1.5) * 1.5) * (.85 + .15 * sin(uTime * 2.3));
      }
      ${end}`);
  },
});

export type Mouth = { group: Group; arrow: Mesh; /** Where its light stands. */ glow: Vector3; /** `call` 0 to 1: everything outside is out. It glows and breathes, and the arrow stands over it. */ update(opening: Opening | null, call: number, eye: Vector3, calm: boolean, rocket?: Vector4): void; dispose(): void };

export function createMouth(place: PlaceDef): Mouth {
  const group = new Group(); group.name = "mouth";
  const n = new Vector3(...groundNormal(place, place.opening.dir)), at = new Vector3(...surfacePoint(place, place.opening.dir)), up = new Vector3(...place.opening.dir);
  // On a slope "up" is the way to the top of the hill. The top stones are the big ones.
  up.addScaledVector(n, -up.dot(n)).normalize(); const side = new Vector3().crossVectors(up, n);
  group.position.copy(at); group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, up, n));
  const u = { ...look, uHeat: { value: 1 }, uEye: { value: new Vector3() } };
  const hole = new Mesh(new CircleGeometry(R * 1.12, 40).translate(0, 0, 0.2), new ShaderMaterial({
    uniforms: u, dithering: true,
    vertexShader: "varying vec3 vP, vEye; varying vec3 vW; void main() { vP = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    // The hole is flat. The look down a pipe is worked out: where does the view meet its wall or its end?
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vP, vEye, vW; uniform float uHeat;
      void main() {
        vec3 d = normalize(vP - vEye); vec2 p = vP.xy / ${R.toFixed(2)}, q = d.xy / max(-d.z, .08) / ${R.toFixed(2)};
        float a = dot(q, q) + 1e-4, b = dot(p, q), c = dot(p, p) - 1.25, t = min((-b + sqrt(max(b * b - a * c, 0.))) / a, 7.);
        vec3 hit = vec3(p + q * t, t); float w = atan(hit.y, hit.x) / 6.28318;
        vec4 rough = texture2D(uNoise, vec2(w * 2., t * .22)), fine = texture2D(uNoise, vec2(w * 5., t * .6 + .3));
        float deep = t / 7., beat = .82 + .18 * sin(uTime * 2.3) * sin(uTime * 3.7);
        vec3 stone = vec3(.20, .11, .12) * (.35 + rough.r * fine.g * 1.6);
        vec3 col = stone * (exp(-t * 1.5) * .5 + vec3(3.4, .95, .22) * smoothstep(.12, 1., deep) * min(uHeat, 1.7) * beat * .55);
        // The end is not a lamp: flames lick over it, dark at the edge and hot in the middle.
        float e1 = texture2D(uNoise, hit.xy * .22 + vec2(.1, -uTime * .16)).r, e2 = texture2D(uNoise, hit.xy * .5 + vec2(e1 * .5, -uTime * .34)).g, lick = smoothstep(.22, .95, e1 * .75 + e2 * .65 - .16 * dot(hit.xy, hit.xy));
        col = mix(col, mix(vec3(.42, .045, .012), mix(vec3(2.1, .5, .05), vec3(3.4, 1.7, .4), lick), lick) * (.55 + .45 * min(uHeat, 1.6)) * beat * min(1., uHeat * 3.), smoothstep(.9, 1., deep));
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  group.add(hole);
  // Nine sculpted boulders stand around the hole, their scorched side toward it, the largest over it. Pack rocks lie in the gaps.
  const rnd = randomFrom(63), hot: Hot = { uMouth: { value: at }, uHeat: u.uHeat }, own: Material[] = [], sets: InstancedMesh[] = [], AROUND = 9, NAMES = ["rim1", "rim0", "rim2"];
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), k = new Vector3(), c = new Color(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
  const put = (name: string, spots: { a: number; r: number; z: number; size: number; lean: number; turn: number }[]) => {
    if (!has(name)) return; const warm = changed(name, glowing(hot)); if (warm) own.push(warm);
    for (const mesh of many(name, spots.length)) {
      if (warm) mesh.material = warm;
      spots.forEach((o, i) => {
        // y out of the ground and a little over the hole, z toward the hole.
        const cx = Math.cos(o.a), cy = Math.sin(o.a); Y.set(-cx * Math.sin(o.lean), -cy * Math.sin(o.lean), Math.cos(o.lean)); Z.set(-cx * Math.cos(o.lean), -cy * Math.cos(o.lean), -Math.sin(o.lean)); X.crossVectors(Y, Z);
        q.setFromRotationMatrix(m.makeBasis(X, Y, Z)).multiply(spin.setFromAxisAngle(k.set(0, 1, 0), o.turn));
        mesh.setMatrixAt(i, m.compose(p.set(cx * o.r, cy * o.r, o.z), q, k.setScalar(o.size))); mesh.setColorAt(i, name.startsWith("rim") ? c.setHSL(0.9 + rnd() * 0.06, 0.1, 0.8 + rnd() * 0.14) : c.setHSL(0.8, 0.25, 0.3 + rnd() * 0.1));
      });
      mesh.computeBoundingSphere(); sets.push(mesh); group.add(mesh);
    }
  };
  const spots = Array.from({ length: AROUND }, (_, i) => { const a = Math.PI / 2 + (i / AROUND) * 6.2832 + (rnd() - 0.5) * 0.08, top = Math.sin(a) * 0.5 + 0.5; return { a, r: R + 0.62 + (rnd() - 0.5) * 0.12, z: -0.3 - (1 - top) * 0.35, size: 0.98 + top * 0.3, lean: 0.05 + top * 0.2, turn: (rnd() - 0.5) * 0.3 }; });
  if (has("rim0")) NAMES.forEach((name, j) => put(name, spots.filter((_, i) => i % 3 === j)));
  const loose = (from: number) => Array.from({ length: 6 }, (_, i) => ({ a: Math.PI / 2 + ((i + from) / 6 + 0.08) * 6.2832, r: R + (has("rim0") ? 1.45 : 0.6) + rnd() * 0.5, z: -0.25, size: 0.8 + rnd() * 0.7, lean: rnd() * 0.3, turn: rnd() * 6.28 }));
  put("rock0", loose(0)); put("rock1", loose(0.5));
  const arrow = createArrow(), dome = new Vector3(...place.opening.dir), foot = at.clone().addScaledVector(n, 1.3); // the arrow stands outside of the group, in the space of the globe
  return {
    group, arrow: arrow.mesh, glow: at.clone().addScaledVector(n, 1.1),
    update(o, call, eye, calm) {
      const breath = Math.sin(look.uTime.value * 3.1), heat = o ? (0.35 + 0.65 * o.smoke) * (1 + call * (1.1 + 0.75 * breath)) : 0; u.uHeat.value += (heat - u.uHeat.value) * 0.12;
      group.scale.setScalar(1 + (calm ? 0 : call * 0.045 * (breath + 0.6)));
      arrow.update(foot, dome, eye, call, calm);
    },
    dispose() { arrow.dispose(); hole.geometry.dispose(); hole.material.dispose(); for (const o of own) o.dispose(); for (const o of sets) o.dispose(); },
  };
}
