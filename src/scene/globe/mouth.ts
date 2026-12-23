/** The way in to the hidden fire: a ring of old stones around a hole that glows from far inside. */
import { BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, ShaderMaterial, Vector3 } from "three";
import type { Opening, PlaceDef } from "../../contract.ts";
import { groundNormal, surfacePoint } from "../../sim/ground.ts";
import { finish, look, SHADE } from "../shade.ts";
import { randomFrom } from "./layout.ts";
import { stoneShape } from "./plants.ts";

const R = 1.75;

export type Mouth = { group: Group; /** Where its light stands. */ glow: Vector3; update(opening: Opening | null): void; dispose(): void };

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
        vec3 col = stone * (exp(-t * 1.5) * .5 + vec3(3.4, .95, .22) * smoothstep(.12, 1., deep) * uHeat * beat * .55);
        col += vec3(3., .8, .12) * uHeat * beat * smoothstep(.75, 1., deep) * (.6 + rough.g);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  group.add(hole);
  const rnd = randomFrom(63), count = 15, shape: BufferGeometry = stoneShape(14, 2); if (!shape.getAttribute("color")) shape.setAttribute("color", new Float32BufferAttribute(new Float32Array(shape.getAttribute("position").count * 3).fill(1), 3));
  const stones = new InstancedMesh(shape, finish(new MeshLambertMaterial({ vertexColors: true, color: "#a08496" }), { snow: 0.9 }), count + 6), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), k = new Vector3(), c = new Color(), X = new Vector3(0, 0, 1), tip = new Quaternion();
  for (let i = 0; i < count + 6; i++) {
    const ring = i < count, a = ring ? (i / count) * 6.2832 + rnd() * 0.12 : rnd() * 6.2832, top = Math.sin(a) * 0.5 + 0.5, r = ring ? R + 0.32 + rnd() * 0.14 : R + 1 + rnd() * 0.5, s = ring ? 0.42 + top * 0.3 + rnd() * 0.12 : 0.18 + rnd() * 0.22;
    p.set(Math.cos(a) * r, Math.sin(a) * r, ring ? 0.16 : -0.02); q.setFromAxisAngle(X, a).multiply(tip.setFromAxisAngle(k.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.7));
    // Long stones stand like the parts of an arch.
    stones.setMatrixAt(i, m.compose(p, q, k.set(s * 1.15, s * 0.78, s * 1.1))); stones.setColorAt(i, c.setHSL(0.88 + rnd() * 0.08, 0.12, 0.42 + rnd() * 0.14));
  }
  stones.computeBoundingSphere(); group.add(stones);
  return {
    group, glow: at.clone().addScaledVector(n, 1.1),
    update(o) { const heat = o ? 0.35 + 0.65 * o.smoke : 0; u.uHeat.value += (heat - u.uHeat.value) * 0.05; },
    dispose() { hole.geometry.dispose(); hole.material.dispose(); shape.dispose(); (stones.material as MeshLambertMaterial).dispose(); stones.dispose(); },
  };
}
