/**
 * The desert while playing: two reads of the painted cubes and one of the noise, light, scorch, and on mid and high one more read
 * for the sand that the breath of the sleeping animal drives over the ground, away from its nose and back.
 */
import { ShaderMaterial } from "three";
import type { PlaceDef, Tier } from "../../contract.ts";
import { sleeperPoint, SLEEPER_AT } from "../cast/sleeper.ts";
import { look, SHADE } from "../shade.ts";
import { breathUniforms, DRIFT } from "./breath.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";

export function redGroundMaterial(painted: Painted, place: PlaceDef, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  if (place.sleeper) sleeperPoint(place.sleeper, 0, 0, SLEEPER_AT.nostrils[0][2], breathUniforms.uNose.value).normalize();
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...breathUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${DRIFT}
      uniform samplerCube uColour, uRelief; varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u); float sand = form.b;
        vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        vec3 e = normalize(cross(vec3(.31, .85, .42), u)); n = normalize(n + (e * (grain.g - .5) + cross(u, e) * (grain.r - .5)) * .22 * smoothstep(22., 6., dist));
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); vec3 c = paint.rgb * (.80 + .4 * grain.g);
        c = mix(c, vec3(.024, .015, .016) * (.6 + grain.g), burnt.x * .94); n = normalize(mix(n, u, burnt.x * .6));
        float k = max(dot(n, sun), 0.), lit = k * paint.a * rocketShade(vW, sun);
        // In the shade the red turns to plum, so that fire stays the strongest colour.
        float l = dot(c, vec3(.3, .5, .2)); c = mix(mix(vec3(l), c, .80) * vec3(1.02, .91, 1.02), c, smoothstep(.02, .45, lit));
        vec3 light = vSunC * lit * .36 + skyLight(n, u, vParty) * form.a + spotLight(vW, n) * mix(.55, 1., form.a);
        // Warm light that comes back from the sunlit ground around.
        light += vSunC * vec3(.055, .024, .014) * form.a;
        vec3 col = c * light;
        #ifndef PLAIN
          // Sand on its way with the breath: pale streaks low over the ground, bright against the sun.
          float drift = driftAt(u, max(log2(dist * .09), 0.)) * (.30 + .70 * abs(uBreath)) * (1. - burnt.x * .5) * mix(.55, 1., sand); float back = pow(max(dot(view, -sun), 0.), 3.), flat1 = 1. - max(dot(view, u), 0.);
          col = mix(col, vec3(.95, .60, .36) * (vSunC * (.10 + .10 * back) * mix(.35, 1., paint.a) + skyLight(u, u, vParty) * .5), drift * (.46 + .50 * flat1 * flat1));
        #endif
        // Grains of quartz flash in the low sun.
        float spark = step(.965, grain.a) * pow(max(dot(reflect(-view, normalize(n + (grain.rgb - .5) * .8)), sun), 0.), 22.); col += vSunC * spark * .5 * lit * smoothstep(20., 8., dist);
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spotLight(vW, n), vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
