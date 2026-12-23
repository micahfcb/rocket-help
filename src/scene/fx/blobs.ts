/** Gunk: heavy, wobbling, shiny blobs. Solid, one draw call, with a short tail of slime that lags behind the flight. */
import { BufferAttribute, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from "three";
import { FX_VERTEX, fxLook } from "./glsl.ts";

const vertexShader = /* glsl */ `
${FX_VERTEX}
attribute vec4 a0, a1;
varying vec3 vN, vP; varying vec3 vBase, vDark, vShine; varying vec3 vSunTo;
void main() {
  float r = a0.w, seed = a1.w, speed = length(a1.xyz); vec3 way = speed > .01 ? a1.xyz / speed : vec3(0., 1., 0.), n = position;
  float ahead = dot(n, way), t = uNow * 9. + seed * 20.;
  float wave = .10 * sin(n.x * 4. + t) + .08 * sin(n.y * 5. - t * 1.3) + .07 * sin(n.z * 6. + t * .8);
  float tail = max(-ahead, 0.);
  vec3 p = n * (1. + wave) * (1. - .42 * tail * tail) - way * (tail * tail * tail * 1.5);
  vec3 bent = normalize(n + way * tail * .7 + vec3(cos(n.x * 4. + t), cos(n.y * 5. - t * 1.3), cos(n.z * 6. + t * .8)) * .16);
  vP = a0.xyz + p * r; vN = bent;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  float party = partyAt(vP), h = hazeAt(vP); vec3 up = upAt(vP), haze = hazeColor(vP), sun = sunColorAt(vP, party), sky = skyLight(bent, up, party);
  vSunTo = sunAt(vP);
  vec3 lit = sun * max(dot(bent, vSunTo) * .7 + .3, 0.) * .3 + sky + spotLight(vP, bent) + .38;   // slime glows a little: it must stay green in red light
  vBase = finished(vec3(.30, .78, .05) * lit, haze, h, 1.); vDark = finished(vec3(.03, .17, .03) * lit, haze, h, 1.);
  vShine = finished(sun * .7 + sky + .4, haze, h, 1.);
}`;
const fragmentShader = /* glsl */ `
varying vec3 vN, vP; varying vec3 vBase, vDark, vShine; varying vec3 vSunTo;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  float face = max(dot(n, v), 0.), s = max(dot(n, normalize(v + normalize(vSunTo))), 0.);
  vec3 c = mix(vBase, vDark, smoothstep(.75, .15, face) * .8);   // thick slime: light in the middle, dark rim
  c = mix(c, vShine, smoothstep(.955, .985, s) * .9 + pow(1. - face, 4.) * .35);
  gl_FragColor = vec4(c, 1.);
}`;

export class Blobs {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private readonly at: InstancedBufferAttribute;
  private readonly way: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();
  private n = 0;
  constructor(readonly size: number, order: number) {
    this.geometry.setAttribute("position", new IcosahedronGeometry(1, 5).attributes.position as BufferAttribute);
    this.at = new InstancedBufferAttribute(new Float32Array(size * 4), 4); this.way = new InstancedBufferAttribute(new Float32Array(size * 4), 4);
    this.at.setUsage(DynamicDrawUsage); this.way.setUsage(DynamicDrawUsage); this.geometry.setAttribute("a0", this.at); this.geometry.setAttribute("a1", this.way);
    this.material = new ShaderMaterial({ name: "fx-gunk", vertexShader, fragmentShader, uniforms: fxLook, toneMapped: false });
    this.mesh = new Mesh(this.geometry, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, r: number, vx: number, vy: number, vz: number, seed: number) { if (this.n < this.size) { this.at.setXYZW(this.n, x, y, z, r); this.way.setXYZW(this.n++, vx, vy, vz, seed); } }
  end() { this.mesh.visible = this.n > 0; this.geometry.instanceCount = this.n; if (this.n) this.at.needsUpdate = this.way.needsUpdate = true; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
