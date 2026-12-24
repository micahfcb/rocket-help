/** Glass of the palm house on the vegetable planet, seen from outside and from inside. */
import type { Change } from "./models.ts";

/**
 * A pane is not see-through, so nothing has to be sorted and it costs one layer. The leaves behind it are painted on it.
 * The sky lies on top: more of it at a flat angle, and the sun flashes from pane to pane.
 * All colours are linear. Needs SHADE (uNoise) before it.
 *   n, v, up, sun   unit length, in the space of the world
 *   at              a place on the glass, about 1.5 units per metre
 * Gives the light of the mirror (rgb) and how much of the paint it hides (a).
 */
export const PANE = /* glsl */ `
vec4 paneSky(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, vec2 at, float dist) {
  // Old glass is a little wavy. Far away the waves are too small to see.
  vec4 wave = textureLod(uNoise, at * .11, clamp(log2(dist * .3), 1., 5.)); n = normalize(n + (vec3(wave.r, wave.g, wave.b) - .5) * .16);
  float nv = clamp(dot(n, v), 0., 1.), f = 1. - nv, much = .13 + .77 * f * f * f; vec3 r = reflect(-v, n); float h = dot(r, up);
  vec3 sky = mix(vec3(.55, .82, .98), vec3(.045, .22, .78), smoothstep(.0, .75, h)); vec3 side = r - up * h;
  float cloud = textureLod(uNoise, (side.xz + side.yx * .4) / (max(h, 0.) + .35) * .16, 2.).r; sky = mix(sky, vec3(1.05, 1.08, 1.1), smoothstep(.50, .66, cloud) * smoothstep(.0, .3, h) * .85);
  sky = mix(vec3(.05, .10, .035), sky, smoothstep(-.12, .06, h));
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; float wide = spot; spot *= spot; spot *= spot; spot *= spot;
  return vec4(sky * much + sunColor * (spot * 1.1 + wide * .05), much);
}`;

/** For packs with panes: the flag z is 0.3, and the gloss of the picture says what is glass and what is an iron bar. */
export function glazed(s: Parameters<Change["change"]>[0]): void {
  s.fragmentShader = s.fragmentShader
    .replace("varying vec4 vFlag; uniform vec2 uGlow;", `varying vec4 vFlag; uniform vec2 uGlow;\n${PANE}`)
    .replace("directLight.direction = normalize(", `
      if (vFlag.z > .2 && vFlag.z < .45) {
        vec3 toEye = normalize(cameraPosition - vW); float glass = smoothstep(.68, .86, tex.a);
        vec4 pane = paneSky(wN, toEye, wUp, vSun, vSunC, vMapUv * 16., length(vViewPosition)) * glass;
        // Plants inside have light around them, also where the wall is in the shade.
        totalEmissiveRadiance += pane.rgb + diffuseColor.rgb * glass * (.22 * (1. - pane.a));
        material.diffuseColor *= 1. - pane.a;
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; material.specularColor = mix(material.specularColor, vec3(0.), glass); material.specularColorBlended = mix(material.specularColorBlended, vec3(0.), glass); material.specularF90 *= 1. - glass;
        #endif
      }
      directLight.direction = normalize(`);
}
