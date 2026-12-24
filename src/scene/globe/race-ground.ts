/** The desert of the race planet while playing, and its three ponds. Low: two reads (paint, relief). Mid and high: the noise for grain and for the sand that runs over the ground with the wind. */
import { Group, Mesh, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceDef, Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";
import { DESERT } from "./race-air.ts";
import { WIND_WAY } from "./race-dunes.ts";

const VARY = "varying vec3 vW, vSun, vSunC; varying float vParty;", PLACE = `vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w;`;
/** Sand on its way over ground and road: thin snakes along the wind. */
export const SNAKES = /* glsl */ `
float snakesAt(vec3 p, vec3 u) {
  vec3 w = vec3(${WIND_WAY.map((x) => x.toFixed(3)).join(", ")}); w = normalize(w - u * dot(w, u)); vec3 a = cross(u, w); vec2 q = vec2(dot(p, a), dot(p, w));
  vec4 b = texture2D(uNoise, vec2(q.x * .045 + 3., q.y * .02 - uTime * .010)), t = texture2D(uNoise, vec2(q.x * .32 + b.r * .55, q.y * .030 - uTime * .085)); return smoothstep(.52, .84, t.g * .75 + b.g * .38);
}`;
export function raceGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${VARY} varying vec2 vUv; void main() { vUv = uv; ${PLACE} }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${SNAKES}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(24., 6., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e), c = paint.rgb;
        #ifndef PLAIN
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y); n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .24 * close); c *= mix(1., .80 + .40 * grain.g, close);
        #endif
        float shade = paint.a * rocketShade(vW, sun), k = max(dot(n, sun), 0.), lit = k * shade, back = pow(max(dot(view, -sun), 0.), 2.);
        // Shade in the desert is cool: the sky fills it. Light comes back warm from the sand around.
        vec3 col = c * (vSunC * lit * .50 + skyLight(n, u, vParty) * form.a + vSunC * vec3(.050, .026, .010) * form.a);
        // Low over the ground the sand glows against the sun.
        float graze = pow(1. - max(dot(n, view), 0.), 3.); col += c * vSunC * shade * form.b * graze * (.05 + .30 * back);
        #ifndef PLAIN
          float run = snakesAt(vW, u) * form.b; col = mix(col, vec3(.98, .72, .40) * (vSunC * (.14 + .12 * back) * mix(.35, 1., shade) + skyLight(u, u, vParty) * .5), run * (.20 + .42 * graze));
          float spark = step(.965, grain.a) * pow(max(dot(reflect(-view, normalize(n + (grain.rgb - .5) * .8)), sun), 0.), 22.); col += vSunC * spark * .5 * lit * smoothstep(18., 7., dist);
        #endif
        col += c * spotLight(vW, n) * mix(.55, 1., form.a); gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Still blue water in the dust: dark in the middle, brown at the edge, with the pale sky in it. One mesh for all ponds. */
export function createWells(place: PlaceDef): Group {
  const group = new Group(), parts = place.lakes.map((l) => lakeShape(place, l)); if (!parts.length) return group; const shape = mergeGeometries(parts)!; for (const g of parts) g.dispose(); shape.computeBoundingSphere();
  const m = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} attribute float aDepth; ${VARY} varying float vDepth; void main() { vDepth = aDepth; ${PLACE} }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${DESERT} uniform samplerCube uColour; ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g));
        vec4 a = texture2D(uNoise, q * .16 + uTime * vec2(.012, .007)), b = texture2D(uNoise, q * .36 - uTime * vec2(.010, .014)); vec2 wave = vec2(a.r + b.g, a.g + b.r) - 1.; vec3 n = normalize(u + (e * wave.x + g * wave.y) * .13);
        float shade = mix(.5, 1., textureCube(uColour, u).a) * rocketShade(vW, sun); vec3 c = mix(vec3(.26, .30, .22), vec3(.020, .175, .330), smoothstep(.0, .55, vDepth)) * (vSunC * .22 * shade + skyLight(u, u, vParty) * .6) + spotLight(vW, n) * vec3(.08, .06, .04);
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), fres = .07 + .70 * pow(1. - max(dot(n, view), 0.), 3.), s = max(dot(r, sun), 0.); c = mix(c, desertSky(.12 + asin(up1) * .8, s, vParty), fres);
        c += vSunC * (pow(s, 200.) * .9 + pow(s, 14.) * .03) * shade; float line = smoothstep(.0, .03, vDepth) * smoothstep(.12, .05, vDepth); c += vec3(.62, .54, .42) * line * (.30 + .5 * b.g);
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .02, vDepth) * mix(.66, .95, smoothstep(.0, .45, vDepth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.renderOrder = 1; m.name = "wells"; group.add(m); return group;
}
