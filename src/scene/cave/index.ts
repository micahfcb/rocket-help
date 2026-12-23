/** The inside of a planet: wet rock, glowing plants, a pool under drips. Fire, rocket and plants are the only lights. */
import { AdditiveBlending, CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { PAINT } from "../globe/paint.ts";
import { look, SHADE, SPOTS } from "../shade.ts";
import { createGlowPlants, type Lamp } from "./plants.ts";
import { rockMaterial, rockPicture, rockShape } from "./rock.ts";

const CELL: Record<Tier, number> = { low: 0.92, mid: 0.78, high: 0.66 };

export type Cave = { group: Group; /** The lamps that count for this view, strongest first. */ lamps(eye: Vector3, ahead: Vector3): Lamp[]; update(state: LevelState): void; dispose(): void };

export async function createCave(renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(); group.name = "cave";
  const picture = rockPicture(renderer, tier === "low" ? 256 : 512); await pause();
  const fire = place.inside.fires[0], heat = { value: new Vector4(fire.pos[0], fire.pos[1] + 0.5, fire.pos[2], 1) };
  const paint = PAINT[place.id] ?? PAINT.pink, tint = { value: new Color(paint.rock).lerp(new Color("#4a5a6e"), 0.55).multiplyScalar(0.9) };
  const rock = new Mesh(rockShape(place, CELL[tier]), rockMaterial(picture.texture, tint, heat)); group.add(rock); await pause();
  const plants = createGlowPlants(place, heat, tier === "low" ? 0.8 : tier === "mid" ? 1.4 : 2); group.add(plants.group); await pause();

  // The pool mirrors the lights of the cave. Rings run out from the places where drops fall.
  const drops = place.inside.pools.flatMap((p) => [[p[0] + 0.5, p[2] + 0.4], [p[0] - 0.9, p[2] - 0.5]]).slice(0, 2);
  const water = new ShaderMaterial({
    uniforms: { ...look, uDrops: { value: new Vector4(...(drops[0] ?? [0, 0]), ...(drops[1] ?? [0, 0])) } }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; varying float vR; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = length(uv - .5) * 2.; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; varying float vR; uniform vec4 uDrops;
      vec2 ring(vec2 at, float shift) { vec2 d = vW.xz - at; float r = length(d), t = fract(uTime / 2.6 + shift), front = t * 3.4; return d / max(r, .05) * sin((r - front) * 11.) * exp(-abs(r - front) * 3.) * (1. - t); }
      void main() {
        vec3 view = normalize(cameraPosition - vW); vec4 a = texture2D(uNoise, vW.xz * .09 + uTime * .006), b = texture2D(uNoise, vW.zx * .17 - uTime * .008);
        vec2 s = (vec2(a.r, b.r) - .5) * .10 + (ring(uDrops.xy, 0.) + ring(uDrops.zw, .45)) * .16;
        vec3 n = normalize(vec3(s.x, 1., s.y)), r = reflect(-view, n); float fres = .05 + .95 * pow(1. - max(dot(n, view), 0.), 4.);
        vec3 c = vec3(.004, .022, .028) + vec3(.01, .09, .10) * spotLight(vW, n) * .5;
        // Every light stands in the water as a soft picture of itself: how close does the mirrored ray pass by it?
        for (int i = 0; i < ${SPOTS}; i++) { vec3 q = uSpot[i].xyz - vW; float along = max(dot(r, q), 0.), d2 = max(dot(q, q) - along * along, 0.); c += uSpotColor[i] * min(uSpot[i].w, 16.) * (exp(-d2 * .9) * .32 + .05 / (1. + d2 * 1.4)) * (.25 + fres); }
        c += vec3(.03, .09, .12) * fres + uSky * .02;
        // A thin bright line where the water meets the stone.
        c += (uSky * .10 + spotLight(vW, vec3(0., 1., 0.)) * .25) * smoothstep(.03, .0, abs(vR - .86 + (a.g - .5) * .16)) * .8;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(1., .82, vR) * .93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  const disc = new CircleGeometry(3.7, 40).rotateX(-Math.PI / 2);
  for (const p of place.inside.pools) { const m = new Mesh(disc, water); m.position.set(p[0], p[1] - 0.12, p[2]); m.renderOrder = 1; group.add(m); }

  // Falling drops, in time with the rings.
  const drip = new InstancedMesh(new PlaneGeometry(0.035, 0.4), new ShaderMaterial({
    uniforms: { ...look, uFloor: { value: place.inside.pools[0]?.[1] ?? -5 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `uniform float uTime, uFloor; varying float vK; void main() { vec3 at = instanceMatrix[3].xyz; float t = fract(uTime / 2.6 + at.y) * 2.6 - 1.75; at.y = uFloor + 11. - 13. * max(t, 0.) * max(t, 0.) * 1.17;
      vK = step(0., t) * step(uFloor, at.y); vec4 v = viewMatrix * vec4(at + vec3(0., position.y, 0.), 1.); v.x += position.x; gl_Position = projectionMatrix * v; }`,
    fragmentShader: "varying float vK; void main() { gl_FragColor = vec4(vec3(.3, .6, .7) * vK, 1.); }",
  }), 2);
  drops.forEach((d, i) => drip.setMatrixAt(i, new Matrix4().setPosition(d[0], i * 0.45, d[1]))); drip.frustumCulled = false; group.add(drip);

  const v = new Vector3(), sorted = [...plants.lamps], score = new Map<Lamp, number>();
  return {
    group,
    lamps(eye, ahead) {
      // Near and in front counts most. Power fades with the score, so that no lamp jumps.
      for (const l of plants.lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d))); }
      return sorted.sort((a, b) => score.get(b)! - score.get(a)!);
    },
    update(state) { const f = state.fires[0]; heat.value.w += ((f ? Math.min(1, f.size / 4) : 0) - heat.value.w) * 0.04; },
    dispose() { picture.dispose(); group.traverse((o) => { const m = o as Mesh; if (m.geometry) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); },
  };
}
