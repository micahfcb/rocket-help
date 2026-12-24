/** The ground of the last planet while playing, and its bowls of melted snow. Low: two reads (paint, relief). Mid and high: the noise as the third. */
import { Group, Mesh, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceDef, Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { TREE_LAMPS, treeLampLook } from "../tree.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";
import { NIGHT } from "./tree-air.ts";

const VARY = "varying vec3 vW, vSun, vSunC; varying float vParty, vLamps;";
const PLACE = `vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); vLamps = treeLampsAt(vW); gl_Position = projectionMatrix * viewMatrix * w;`;
export function treeGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...treeLampLook }, dithering: true, defines: tier === "low" ? { PLAIN: 1, WET: ".014" } : { WET: ".05" },
    vertexShader: `${SHADE} ${TREE_LAMPS} ${VARY} varying vec2 vUv; void main() { vUv = uv; ${PLACE} }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(24., 6., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        #ifdef PLAIN
          vec4 grain = vec4(.5 + (form.a - .8) * .4, .5, .5, .5);
        #else
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        #endif
        // Around a fire the snow has melted: wet dark twigs, and a wall of snow at the edge.
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .22 * close); n = normalize(mix(n, u, burnt.x * .55));
        vec3 c = paint.rgb * mix(1., .84 + .32 * grain.g, close); float snow = smoothstep(.02, .16, c.b - c.r * .92); c = mix(c, vec3(.040, .014, .022) * (.6 + grain.g), burnt.x * .94); snow *= 1. - burnt.x;
        float shade = paint.a * rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * shade; vec3 col = c * (vSunC * lit * .62 + skyLight(n, u, vParty) * form.a);
        // Light comes through the needles at the edge, and frost shines against the night.
        float graze = pow(1. - max(dot(n, view), 0.), 3.); col += (c * vSunC * shade * .25 + uSky * .05) * graze * form.a; vec3 h1 = normalize(sun + view); float shine = max(dot(n, h1), 0.); col += vSunC * pow(shine, 30.) * shade * snow * .07;
        #ifndef PLAIN
          vec3 q = vW * 8., i = floor(q); float dot1 = smoothstep(.24, .08, length(fract(q) - .3 - .4 * vec3(shHash(i + 5.), shHash(i + 9.), shHash(i + 13.)))), flash = pow(max(dot(normalize(n + (vec3(shHash(i + 3.), shHash(i + 7.), shHash(i + 11.)) - .5) * .8), h1), 0.), 60.);
          col += vec3(1.7, 1.8, 2.2) * flash * 2.6 * dot1 * step(.60, shHash(i)) * snow * smoothstep(17., 8., dist) * (.35 + .65 * shade);
        #endif
        // The small painted lamps and their light on needles and snow.
        float lamp = form.b * (1. - burnt.x), twinkle = .78 + .22 * sin(uTime * 1.6 + dot(floor(vW * .9), vec3(3.1, 7.7, 5.3))); col += (vec3(1.25, .56, .15) * lamp * lamp * (.35 + 1.4 * c.r + .5 * snow) + vec3(2.6, 1.7, .75) * smoothstep(.72, .92, form.b)) * vLamps * twinkle;
        // The light of a fire goes into the wet ground as a streak, and lies warm on the snow around it.
        vec3 spots = spotLight(vW, n); col += (mix(vec3(dot(c, vec3(.3, .5, .2))), c, .62) * mix(.75, 1.05, form.a) + .02) * spots;
        for (int k = 0; k < 2; k++) { vec3 l = normalize(uSpot[k].xyz - vW); col += uSpotColor[k] * pow(max(dot(reflect(-view, normalize(mix(n, u, .6))), l), 0.), 14.) * min(uSpot[k].w, 12.) * WET * burnt.x; }
        #ifdef PLAIN
          float vein = smoothstep(.12, .0, abs(form.r - .5)) * .30;
        #else
          float vein = smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.);
        #endif
        col += vec3(1.8, .32, .04) * burnt.y * vein * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)) * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Melted snow in a bowl: bright, clear, moving water. `flat`: in the room of the mirror ball, where up is up. Else on the globe. It needs `aDepth`: 0 at the edge, more in the middle. */
export function bowlWater(flat = false): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} attribute float aDepth; varying vec3 vW, vSun, vSunC; varying float vParty, vDepth; void main() { vDepth = aDepth; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; ${flat ? "vSun = uSun; vParty = 0.; vSunC = uSunColor;" : "vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty);"} gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NIGHT} varying vec3 vW, vSun, vSunC; varying float vParty, vDepth;
      void main() {
        vec3 u = ${flat ? "vec3(0., 1., 0.)" : "normalize(vW)"}, view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g))${flat ? " * 1.5" : ""};
        vec4 a = texture2D(uNoise, q * .14 + uTime * vec2(.013, .008)), b = texture2D(uNoise, q * .31 - uTime * vec2(.012, .017)); vec2 wave = vec2(a.r + b.g, a.g + b.r) - 1.; vec3 n = normalize(u + (e * wave.x + g * wave.y) * .12);
        // The same clear blue as the water of the rocket, so everybody sees what this is. It glows from below, because a candle keeps it warm.
        float deep = smoothstep(.05, .75, vDepth), glow = 1. - .30 * vParty; vec3 body = mix(vec3(.30, .92, 1.15), vec3(.030, .34, .74), deep) * .62, c = body * (.40 + vSunC * .16 + skyLight(u, u, vParty) * .5) * glow + spotLight(vW, n) * vec3(.10, .14, .14);
        // Bright lines swim in it, as on the floor of a pool. From the middle rings run out, where drops fall.
        float net = abs(a.g + b.r - 1.) + abs(a.r + b.b - 1.) * .5, lines = smoothstep(.13, .0, net); c += vec3(.38, 1.05, 1.15) * lines * (.42 + .30 * (1. - deep));
        float ring = fract(vDepth * 2.2 + uTime * .42), rings = smoothstep(.13, .0, abs(ring - .5)) * smoothstep(.12, .3, vDepth); c += vec3(.45, .95, 1.10) * rings * .42;
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), fres = .06 + .45 * pow(1. - max(dot(n, view), 0.), 3.); vec3 sky = nightSky(asin(up1) * .8, vParty) * 1.5 + vec3(.05, .16, .30);
        vec3 i = floor(r * 26.), o = fract(r * 26.) - .5; sky += vec3(1.2, 1.1, 1.) * step(.86, shHash(i)) * smoothstep(.22, .05, length(o)); c = mix(c, sky, fres);
        c += vSunC * pow(max(dot(r, sun), 0.), 160.) * .7; float line = smoothstep(.0, .03, vDepth) * smoothstep(.16, .06, vDepth); c += vec3(.75, 1.05, 1.15) * line * (.45 + .45 * b.g);
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .02, vDepth) * mix(.80, .97, smoothstep(.0, .4, vDepth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
/** All bowls outside in one mesh. */
export function createBowls(place: PlaceDef): Group {
  const group = new Group(), parts = place.lakes.map((l) => lakeShape(place, l)); if (!parts.length) return group; const shape = mergeGeometries(parts)!; for (const g of parts) g.dispose(); shape.computeBoundingSphere();
  const m = new Mesh(shape, bowlWater()); m.renderOrder = 1; m.name = "bowls"; group.add(m); return group;
}
