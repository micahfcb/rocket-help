/** The floor of the autumn wood while playing, and its two ponds. Low: two reads (paint, relief). Mid and high: the noise as the third. */
import { Group, Mesh, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceDef, Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { FALL } from "./autumn-air.ts";
import { WIND, windLook } from "./autumn-wind.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";

const VARY = "varying vec3 vW, vSun, vSunC, vWay; varying float vParty;";
export function autumnGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${FALL} ${VARY} varying vec2 vUv;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vWay = fallWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(26., 7., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        #ifdef PLAIN
          vec4 grain = vec4(form.b * .3 + .35, .5, .5, .5);
        #else
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        #endif
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .22 * close); n = normalize(mix(n, u, burnt.x * .6));
        vec3 c = paint.rgb * mix(1., .80 + .40 * grain.g, close); c = mix(c, vec3(.026, .018, .016) * (.6 + grain.g), burnt.x * .93);
        float shade = paint.a * rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * shade, behind = pow(max(dot(view, -sun), 0.), 3.), leaves = form.b * (1. - burnt.x);
        vec3 col = c * (vSunC * lit * .72 + skyLight(n, u, vParty) * form.a);
        // Leaves and grass tips shine when the low sun stands behind them.
        float graze = pow(1. - max(dot(n, view), 0.), 3.) * (1. - burnt.x); col += c * vSunC * shade * (behind * (.16 + .30 * leaves) + graze * .10) + c * skyLight(u, u, vParty) * graze * .35;
        vec3 spots = spotLight(vW, n) * mix(.55, 1., form.a); col += mix(vec3(dot(c, vec3(.3, .5, .2))), c, .7) * spots;
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Dark still water that mirrors the evening, with leaves that the wind pushes over it. One mesh for all ponds. */
export function createPonds(place: PlaceDef): Group {
  const group = new Group(), parts = place.lakes.map((l) => lakeShape(place, l)); if (!parts.length) return group; const shape = mergeGeometries(parts)!; for (const g of parts) g.dispose(); shape.computeBoundingSphere();
  const m = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...windLook }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} ${FALL} attribute float aDepth; ${VARY} varying float vDepth;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vDepth = aDepth; vSun = sunAt(vW); vWay = fallWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${FALL} ${WIND} uniform samplerCube uColour; ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g));
        vec4 a = texture2D(uNoise, q * .16 + uTime * vec2(.010, .006)), b = texture2D(uNoise, q * .33 - uTime * vec2(.009, .012)); vec2 wave = vec2(a.r + b.g, a.g + b.r) - 1.; vec3 n = normalize(u + (e * wave.x + g * wave.y) * .13);
        float shade = mix(.4, 1., textureCube(uColour, u).a) * rocketShade(vW, sun); vec3 c = mix(vec3(.070, .150, .125), vec3(.010, .045, .052), smoothstep(.0, .7, vDepth)) * (vSunC * .10 * shade + skyLight(u, u, vParty) * .8) + spotLight(vW, n) * vec3(.05, .07, .06);
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), fres = .10 + .85 * pow(1. - max(dot(n, view), 0.), 3.); c = mix(c, min(fallSky(r, u, vWay, asin(up1) * .6, vParty), vec3(1.2)), fres);
        float s = max(dot(r, sun), 0.); c += vSunC * vec3(1., .86, .60) * (pow(s, 130.) * .8 + pow(s, 10.) * .05) * shade;
        // Leaves: they drift with the wind, slower than the ones in the air, and gather at the edge.
        // uCarried goes back to where a leaf started, so the pattern moves exactly with the wind.
        vec3 home = (transpose(uCarried) * vW) * 2.6, i = floor(home), f = fract(home) - .5; float pick = shHash(i + 3.), size = .22 + .16 * shHash(i + 9.); vec3 off = (vec3(shHash(i), shHash(i + 5.), shHash(i + 8.)) - .5) * .4; float leaf1 = smoothstep(size, size * .75, length((f - off) * vec3(1., 1.7, 1.2))) * step(mix(.42, .80, smoothstep(.1, .6, vDepth)), pick); vec3 tint = pick > .90 ? vec3(.62, .36, .08) : pick > .70 ? vec3(.46, .17, .045) : vec3(.33, .10, .045);
        c = mix(c, tint * (vSunC * .22 * shade + skyLight(u, u, vParty) * 1.1) + spotLight(vW, u) * tint, leaf1);
        float line = smoothstep(.0, .03, vDepth) * smoothstep(.10, .04, vDepth); c += vec3(.45, .50, .42) * line * (.25 + .4 * b.g);
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .02, vDepth) * mix(.86, .97, smoothstep(.0, .5, vDepth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.renderOrder = 1; m.name = "ponds"; group.add(m); return group;
}
