/** Light of the low sun that falls through the wood: long soft shafts beside every third tree, from the crown down to the ground. One draw call. */
import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from "three";
import { GLOBE_R, type PlaceDef, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { styleOf } from "../styles.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import { step } from "./layout.ts";
import { drawnPoint, sunOver } from "./shape.ts";

export function createShafts(place: PlaceDef, tier: Tier): Mesh {
  const { axis, rise } = styleOf(place).sun, at: number[] = [], way: number[] = [], every = tier === "low" ? 4 : 3;
  place.trees.forEach((t, i) => { if (i % every) return; const d = step(t.dir, 1.1, i * 2.4), top = drawnPoint(place, d, LAND_AT.tree * t.scale * (0.72 + 0.2 * ((i * 0.37) % 1))), s = sunOver(axis, rise, d); at.push(top.x, top.y, top.z, (i * 0.618) % 1); way.push(...s); });
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute("aWay", new InstancedBufferAttribute(new Float32Array(way), 3)); g.instanceCount = at.length / 4;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: look, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `${SHADE} attribute vec4 aAt; attribute vec3 aWay; varying vec3 vQ, vW; varying float vOn;
      void main() {
        // From a little above the crown down to where the ball ends the light.
        vec3 u = normalize(aAt.xyz); float reach = 15., s = position.y; vec3 mid = aAt.xyz + aWay * (3. - reach * s), eye = normalize(cameraPosition - mid), side = normalize(cross(aWay, eye)); float wide = (.30 + .5 * fract(aAt.w * 7.)) * (1. + .5 * s); vW = mid + side * position.x * wide;
        // They are seen against the sun only, and not from very near.
        vOn = pow(.5 + .5 * dot(normalize(vW - cameraPosition), aWay), 3.) * smoothstep(3., 9., distance(cameraPosition, aAt.xyz)) * (.65 + .35 * sin(uTime * .35 + aAt.w * 30.)) * (1. - .5 * partyAt(vW)) * smoothstep(.0, .2, dot(u, normalize(cameraPosition)) - .35);
        vQ = vec3(position.x, s, length(vW) - ${GLOBE_R}.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vQ, vW; varying float vOn;
      void main() { float x = 1. - abs(vQ.x), a = x * x * (3. - 2. * x) * smoothstep(0., .25, vQ.y) * smoothstep(1., .55, vQ.y) * smoothstep(-.1, 1.6, vQ.z) * vOn; if (a < .004) discard; gl_FragColor = vec4(shadeGrade(vec3(1., .68, .30) * a * ${tier === "low" ? ".12" : ".46"}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.frustumCulled = false; m.renderOrder = 16; m.name = "shafts"; return m;
}
