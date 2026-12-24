/** The ground of the vegetable planet while playing, and its three ponds. Low: two reads (paint, relief). Mid and high: the noise as the third. */
import { Group, Mesh, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceDef, Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { NOON } from "./farm-air.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";

const VARY = "varying vec3 vW, vSun, vSunC; varying float vParty;";
const PLACE = `vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w;`;
export function farmGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${VARY} varying vec2 vUv; void main() { vUv = uv; ${PLACE} }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(24., 6., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        #ifdef PLAIN
          vec4 grain = vec4(form.b * .3 + .35, .5, .5, .5);
        #else
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        #endif
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .26 * close); n = normalize(mix(n, u, burnt.x * .6));
        vec3 c = paint.rgb * mix(1., .78 + .44 * grain.g, close); c = mix(c, vec3(.020, .015, .014) * (.6 + grain.g), burnt.x * .90);
        float shade = paint.a * rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * shade, leaf = form.b * (1. - burnt.x); vec3 col = c * (vSunC * lit * .92 + skyLight(n, u, vParty) * form.a);
        // Leaves let the light through. Damp earth has a soft shine of the sky.
        float graze = pow(1. - max(dot(n, view), 0.), 3.); col += c * vSunC * shade * leaf * .10 + uSky * graze * mix(.030, .055, leaf) * form.a; vec3 h1 = normalize(sun + view); col += vSunC * pow(max(dot(n, h1), 0.), 22.) * shade * mix(.012, .05, leaf);
        #ifndef PLAIN
          // Dew: single drops on the leaves that flash when the eye moves.
          vec3 q = vW * 7., i = floor(q); float drop = shHash(i), near = smoothstep(17., 8., dist), dot1 = smoothstep(.26, .10, length(fract(q) - .3 - .4 * vec3(shHash(i + 5.), shHash(i + 9.), shHash(i + 13.)))); float flash = pow(max(dot(normalize(n + (vec3(shHash(i + 3.), shHash(i + 7.), shHash(i + 11.)) - .5) * .7), h1), 0.), 90.); col += (vec3(1.6, 1.7, 1.8) * flash * 3. + uSky * .25) * dot1 * step(.72, drop) * leaf * near * shade;
        #endif
        vec3 spots = spotLight(vW, n) * mix(.55, 1., form.a); col += (mix(vec3(dot(c, vec3(.3, .5, .2))), c, .7) + .02) * spots;
        
        #ifdef PLAIN
          float vein = smoothstep(.10, .0, abs(form.r - .5)) * .7;
        #else
          float vein = smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.);
        #endif
        float ember = burnt.y * vein * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Clear blue water with the sky in it, pale over the sand at the edge. One mesh for all ponds. */
export function createPools(place: PlaceDef): Group {
  const group = new Group(), parts = place.lakes.map((l) => lakeShape(place, l)); if (!parts.length) return group; const shape = mergeGeometries(parts)!; for (const g of parts) g.dispose(); shape.computeBoundingSphere();
  const m = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} attribute float aDepth; ${VARY} varying float vDepth; void main() { vDepth = aDepth; ${PLACE} }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${NOON} uniform samplerCube uColour; ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g));
        vec4 a = texture2D(uNoise, q * .16 + uTime * vec2(.010, .006)), b = texture2D(uNoise, q * .33 - uTime * vec2(.009, .012)); vec2 wave = vec2(a.r + b.g, a.g + b.r) - 1.; vec3 n = normalize(u + (e * wave.x + g * wave.y) * .15);
        float shade = mix(.5, 1., textureCube(uColour, u).a) * rocketShade(vW, sun); vec3 c = mix(vec3(.16, .50, .52), vec3(.030, .22, .38), smoothstep(.0, .7, vDepth)) * (vSunC * .22 * shade + skyLight(u, u, vParty) * .55) + spotLight(vW, n) * vec3(.05, .07, .06);
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), fres = .08 + .72 * pow(1. - max(dot(n, view), 0.), 3.); c = mix(c, noonSky(asin(up1) * .7, vParty), fres);
        float s = max(dot(r, sun), 0.); c += vSunC * (pow(s, 220.) * .9 + pow(s, 14.) * .03) * shade; float line = smoothstep(.0, .03, vDepth) * smoothstep(.12, .05, vDepth); c += vec3(.55, .60, .60) * line * (.35 + .5 * b.g);
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .02, vDepth) * mix(.72, .95, smoothstep(.0, .5, vDepth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.renderOrder = 1; m.name = "pools"; group.add(m); return group;
}
