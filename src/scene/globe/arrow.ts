/** The big arrow over the way in to the hidden fire. It bounces, and says "here" when nothing else is left to do. */
import { ExtrudeGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial, Shape, Vector3, type Vector4 } from "three";
import { look, SHADE } from "../shade.ts";

export type Arrow = { mesh: Mesh; /** `foot` is the ground, `up` away from it, `show` 0 to 1. */ update(foot: Vector3, up: Vector3, eye: Vector3, show: number, calm: boolean, /** The rocket, and on which side of it the picture has more room: 1 right, -1 left. When it stands before the arrow, the arrow leans out to the side and still points to its place. */ before?: Vector4): void; dispose(): void };

export function createArrow(): Arrow {
  const s = new Shape(); s.moveTo(0, 0); s.lineTo(1.15, 1.25); s.lineTo(0.48, 1.25); s.lineTo(0.42, 2.75); s.lineTo(-0.42, 2.75); s.lineTo(-0.48, 1.25); s.lineTo(-1.15, 1.25); s.closePath();
  const shape = new ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 4 }).translate(0, 0.2, -0.17), u = { ...look, uShow: { value: 0 } };
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: u, dithering: true, transparent: true, // it writes depth, and comes after all smoke
    vertexShader: "varying vec3 vN, vP, vE; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.); vE = v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }",
    // Enamel gold with a light from the upper left, a dark edge, and a wave of light that runs down to the tip.
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vN, vP, vE;
      void main() {
        vec3 n = normalize(vN), e = normalize(-vE); float l = .5 + .5 * dot(n, normalize(vec3(-.45, .75, .5))), rim = pow(1. - max(dot(n, e), 0.), 2.), shine = pow(max(dot(reflect(-normalize(vec3(-.4, .8, .55)), n), e), 0.), 34.);
        float wave = exp(-pow((fract(vP.y * .22 + uTime * .8) - .5) * 5., 2.));
        vec3 c = mix(vec3(.75, .16, .01), vec3(1.7, .95, .1), l * l) + vec3(1.3, .8, .16) * wave * .8 + vec3(1.2) * shine + vec3(1.1, .5, .12) * rim * .6;
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = "arrow"; mesh.renderOrder = 28; mesh.visible = false; mesh.frustumCulled = false;
  const side = new Vector3(), front = new Vector3(), m = new Matrix4(), way = new Vector3(), q = new Quaternion(); let lean = 0, hand = 1;
  return {
    mesh,
    update(foot, up, eye, show, calm, before) {
      mesh.visible = show > 0.01; if (!mesh.visible) { lean = 0; return; }
      const t = look.uTime.value * 4.4, hop = calm ? 0.35 : Math.abs(Math.sin(t)), squash = calm ? 1 : 1 + 0.16 * (hop - 0.5);
      front.copy(eye).sub(foot).addScaledVector(up, -front.dot(up)).normalize(); side.crossVectors(up, front).normalize();
      // Larger from far away, so that it is found from every side.
      const size = show * Math.min(2, Math.max(1, eye.distanceTo(foot) / 15));
      way.copy(up); q.identity();
      if (before) {
        // How far the rocket stands beside the line from the eye to the arrow, measured where the rocket is.
        const deep = way.copy(foot).addScaledVector(up, 3.5).sub(eye).length(), axis = way.divideScalar(deep), k = (before.x - eye.x) * axis.x + (before.y - eye.y) * axis.y + (before.z - eye.z) * axis.z, off = (before.x - eye.x - axis.x * k) * side.x + (before.y - eye.y - axis.y * k) * side.y + (before.z - eye.z - axis.z * k) * side.z;
        const hides = k > 0 && k < deep ? Math.min(1, Math.max(0, (2.7 - Math.abs(off)) / 1.1)) : 0; hand = Math.abs(off) > 1.7 ? Math.sign(off) : -before.w;
        lean += (hides * hand - lean) * 0.12; q.setFromAxisAngle(front, lean * 0.85); way.copy(up).applyQuaternion(q);
      }
      mesh.quaternion.setFromRotationMatrix(m.makeBasis(side, up, front)).premultiply(q); mesh.position.copy(foot).addScaledVector(way, 2.1 + 1.25 * hop + Math.abs(lean) * 0.3); mesh.scale.set(size / squash, size * squash, size);
    },
    dispose() { shape.dispose(); (mesh.material as ShaderMaterial).dispose(); },
  };
}
