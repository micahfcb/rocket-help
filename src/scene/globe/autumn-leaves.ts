/**
 * Leaves in the air, everywhere on the planet, and all of them fly with the wind. One draw call: the place of each leaf at the start lies in the buffer, and the shader turns all of them around the axis of the wind.
 * Each leaf points the way it flies, so the wind can be read in a still picture too. Some of the copies are burning leaves: they fly from a big fire to the pile that is in danger.
 * A second draw call: long pale strokes of wind, with a curl at the tip.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector4 } from "three";
import { GLOBE_R, type LevelState, type PlaceDef, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { pilesNow, pilesOf, WIND, windLook, windNow } from "./autumn-wind.ts";
import { randomFrom } from "./layout.ts";
import { drawnPoint } from "./shape.ts";

const COUNT: Record<Tier, number> = { low: 760, mid: 1500, high: 2300 }, HOT = 14, STEPS = 30;
export function createLeaves(place: PlaceDef, tier: Tier): { group: Group; update(state: LevelState): void; dispose(): void } {
  const group = new Group(), rnd = randomFrom(404), fires = place.fires.length, hot = fires * HOT, n = COUNT[tier] + hot, home = new Float32Array(n * 4), kind = new Float32Array(n * 2); group.name = "leaves";
  for (let i = 0; i < n; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y); home.set([Math.cos(a) * r, y, Math.sin(a) * r, rnd()], i * 4); kind.set([i < hot ? 1 + Math.floor(i / HOT) : 0, rnd()], i * 2); }
  const shape = new InstancedBufferGeometry(); shape.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, -0.42, 0.24, 0.10, -0.26, 0.36, 0.17, 0.06, 0, -0.04, 0.66, -0.36, 0.17, 0.06, -0.24, 0.10, -0.26, 0.03, 0, -0.66, -0.03, 0, -0.66]), 3)); shape.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 6, 7]); // a round leaf with a point and a stem
  shape.setAttribute("aHome", new InstancedBufferAttribute(home, 4)); shape.setAttribute("aKind", new InstancedBufferAttribute(kind, 2)); shape.instanceCount = n;
  const from = Array.from({ length: 3 }, () => new Vector4()), to = Array.from({ length: 3 }, () => new Vector4());
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...windLook, uFrom: { value: from }, uTo: { value: to }, uLarge: { value: tier === "low" ? 0.46 : tier === "mid" ? 0.37 : 0.33 } }, side: DoubleSide, dithering: true,
    vertexShader: `${SHADE} ${WIND} attribute vec4 aHome; attribute vec2 aKind; uniform vec4 uFrom[3], uTo[3]; uniform float uLarge; varying vec3 vC, vW;
      void main() {
        float seed = aHome.w, t = uTime * (.7 + .6 * seed) + seed * 40.; vec3 at, way; vec3 glow = vec3(0.); float size = uLarge * (.65 + .8 * aKind.y);
        if (aKind.x > .5) {
          // Burning leaves: out of the fire, in a flat bow, down into the pile.
          vec4 a = uFrom[0], b = uTo[0]; if (aKind.x > 1.5) { a = uFrom[1]; b = uTo[1]; } if (aKind.x > 2.5) { a = uFrom[2]; b = uTo[2]; } if (a.w < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float k = fract(uTime * .42 + seed), bow = sin(k * 3.1416); vec3 u0 = normalize(a.xyz + b.xyz), run = b.xyz - a.xyz, wide = normalize(cross(u0, run)); at = a.xyz + run * k + u0 * (.8 + bow * (1.2 + 1.5 * aKind.y) - .4 * k) + wide * (aHome.x * 1.1 * (1. - .6 * k) + .2 * sin(t * 4.)); way = normalize(run + u0 * cos(k * 3.1416) * 4.);
          size *= 1.15 * a.w * smoothstep(0., .08, k) * smoothstep(1., .9, k); glow = mix(vec3(3.6, 1.25, .16), vec3(2.3, .42, .05), k) * (.75 + .25 * sin(uTime * 13. + seed * 50.));
        } else {
          vec3 u = uCarried * aHome.xyz; if (dot(u, normalize(cameraPosition)) < .28) { gl_Position = vec4(2., 2., 2., 1.); return; }
          way = normalize(cross(uWind.xyz, u) + 1e-4); vec3 across = cross(u, way);
          // Most fly low, some high over the trees. They rise and sink in long waves, and the whole wood breathes with them.
          float high = .5 + 8. * aKind.y * aKind.y + .7 * sin(t * .8 + seed * 20.) + .5 * sin(dot(u, vec3(9., 7., 8.)) + uTime * .8); u = normalize(u + across * (.035 * sin(t * .9) + .02 * sin(t * 2.1)) + way * .02 * sin(t * 1.3));
          at = u * (${GLOBE_R}. + max(high, .35)); way = normalize(way + u * .45 * cos(t * .8 + seed * 20.) + across * .4 * cos(t * .9));
        }
        size *= smoothstep(2.5, 7., distance(at, cameraPosition)); vec3 up = normalize(at), side = normalize(cross(way, up)), top = cross(side, way);
        float roll = t * (aKind.y > .5 ? 3.2 : -2.7), c1 = cos(roll), s1 = sin(roll); vec3 p = position * vec3(1., 1., 1.25) * size, x = side * c1 + top * s1, y = top * c1 - side * s1; vW = at + x * p.x + y * p.y + way * p.z;
        vec3 sun = sunAt(vW), n = normalize(y + x * sign(position.x) * -.5), view = normalize(cameraPosition - vW); float party = partyAt(vW), face = abs(dot(n, sun)), behind = pow(max(dot(view, -sun), 0.), 2.);
        vec3 tint = seed < .30 ? vec3(.62, .36, .075) : seed < .58 ? vec3(.50, .19, .042) : seed < .80 ? vec3(.68, .47, .13) : vec3(.36, .095, .050);
        vC = tint * (sunColorAt(vW, party) * (.10 + .22 * face + .20 * behind) + skyLight(n, up, party) * .8 + spotLight(vW, up) * .8) + glow * (1.1 - .5 * abs(position.x) * 3.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vC, vW;
      void main() { gl_FragColor = vec4(shadeFinish(vC, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.name = "leaves"; group.add(mesh);

  // The strokes.
  const STROKES = tier === "low" ? 22 : 34; const strip: number[] = [], index: number[] = []; for (let i = 0; i <= STEPS; i++) { strip.push(-1, i / STEPS, 0, 1, i / STEPS, 0); if (i < STEPS) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const line = new InstancedBufferGeometry(), seeds = new Float32Array(STROKES * 4); for (let i = 0; i < STROKES; i++) { const y = 1 - (2 * i + 1) / STROKES, a = i * 2.4, r = Math.sqrt(1 - y * y); seeds.set([Math.cos(a) * r, y, Math.sin(a) * r, (i * 0.618) % 1], i * 4); }
  line.setAttribute("position", new BufferAttribute(new Float32Array(strip), 3)); line.setIndex(index); line.setAttribute("aHome", new InstancedBufferAttribute(seeds, 4)); line.instanceCount = STROKES;
  const strokes = new Mesh(line as BufferGeometry, new ShaderMaterial({
    uniforms: { ...look, ...windLook }, side: DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `${SHADE} ${WIND} attribute vec4 aHome; varying vec3 vW; varying vec3 vK;
      vec3 turnBy(vec3 p, vec3 a, float g) { return p * cos(g) + cross(a, p) * sin(g) + a * dot(a, p) * (1. - cos(g)); }
      /** The middle line: flat, and near its tip one small loop. */
      vec3 middle(vec3 u, float s, float seed) { float reach = .34 + .16 * fract(seed * 7.), loop = clamp((s - .56) / .44, 0., 1.) * 5.6, r = .50 * step(.35, fract(seed * 3.)) * (1. - .35 * clamp((s - .56) / .44, 0., 1.)); vec3 p = turnBy(u, uWind.xyz, (min(s, .60) * 1.25 - .5) * reach); float high = 2.0 + 4.6 * fract(seed * 5.) + .35 * sin(s * 5. + seed * 30.);
        return p * (${GLOBE_R}. + high + r * (1. - cos(loop))) + normalize(cross(uWind.xyz, p) + 1e-4) * r * sin(loop); }
      void main() {
        float seed = aHome.w, life = fract(uTime * .16 + seed), s = position.y; vec3 u = uCarried * aHome.xyz; if (dot(u, normalize(cameraPosition)) < .4) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 p = middle(u, s, seed), next = middle(u, s + .02, seed), eye = normalize(cameraPosition - p), side = normalize(cross(next - p, eye)); vW = p + side * position.x * .045 * smoothstep(0., .5, s);
        // It draws itself from the tail to the tip and goes the same way.
        vK = vec3(position.x, smoothstep(s, s + .25, life * 2.3) * smoothstep(s - .05, s + .55, (1. - life) * 1.9 + s * .35) * smoothstep(0., .3, s), 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vW, vK;
      void main() { float a = vK.y * smoothstep(1., .3, abs(vK.x)) * .62 * (1. - hazeAt(vW)); if (a < .01) discard; gl_FragColor = vec4(shadeGrade(vec3(1.05, .96, .78)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); strokes.frustumCulled = false; strokes.renderOrder = 17; strokes.name = "wind"; group.add(strokes);

  const defs = pilesOf(place), ends = defs.map((p) => drawnPoint(place, p.dir, 0.5));
  return {
    group,
    update(state) {
      const way = windNow(state)?.to ?? 0, piles = pilesNow(state);
      for (let i = 0; i < fires; i++) {
        const f = state.fires[i], at = defs.findIndex((p) => p.fire === i && p.way === way), p = piles[at], on = !!f && f.size > 0.4 && !!p && p.wet < 1 && !p.burnt;
        if (on) { from[i].set(f.pos[0], f.pos[1], f.pos[2], from[i].w); to[i].set(ends[at].x, ends[at].y, ends[at].z, 0); } from[i].w += ((on ? 1 : 0) - from[i].w) * 0.08;
      }
    },
    dispose() { shape.dispose(); line.dispose(); (mesh.material as ShaderMaterial).dispose(); (strokes.material as ShaderMaterial).dispose(); },
  };
}
