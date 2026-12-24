/**
 * The wet streets of the orange city while playing, and the water of its basins. The paint is lit by the blue sky, and by the lamps that lie in its alpha.
 * One read more follows the mirrored view up to the height of a lamp and looks into the same picture there: so every lamp and window draws a streak on the wet stone, for one read.
 * Low: three reads (paint, relief, streaks). Mid and high: the noise as the fourth, for grain near the eye.
 */
import { Group, Mesh, ShaderMaterial } from "three";
import { GLOBE_R, type PlaceDef, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { LAMP_COLOR } from "./lamplight.ts";
import { DUSK } from "./orange-air.ts";
import { RELIEF, type Painted } from "./paint.ts";

const VARY = "varying vec3 vW, vSun, vSunC, vWay; varying float vParty;";
/** Warm light on stone: it keeps the pattern of the stone and not its blue, or the lit street turns brown. */
const WARM = /* glsl */ `
vec3 lampOn(vec3 c, float k, float party) { float l = dot(c, vec3(.3, .5, .2)); return mix(vec3(l), c, .30) * ${LAMP_COLOR} * k * 2.6 * (1. + .5 * party); }
/** Lamps and windows in the mirror: the ray leaves the stone and meets the height at which they hang. */
vec3 lampPlace(vec3 p, vec3 r, vec3 u, float high) { return normalize(p + r * min(high / max(dot(r, u), .05), 7.)); }`;

export function orangeGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${DUSK} ${VARY} varying vec2 vUv;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vWay = duskWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${DUSK} ${WARM}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(26., 7., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        #ifdef PLAIN
          vec4 grain = vec4(.5); grain.rg = vec2(form.b * .5 + .3, .5);
        #else
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        #endif
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); float pool = smoothstep(.40, .74, form.b + (grain.r - .5) * .10) * (1. - burnt.x);
        n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .34 * close * (1. - pool)); n = normalize(mix(n, u, burnt.x * .6));
        vec3 c = paint.rgb * mix(1., .72 + .56 * grain.g, close); c = mix(c, vec3(.020, .019, .020) * (.6 + grain.g), burnt.x * .93);
        float shade = rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * shade; vec3 spots = spotLight(vW, n) * mix(.55, 1., form.a);
        vec3 col = c * (vSunC * lit * .26 + skyLight(n, u, vParty) * form.a * .82) + lampOn(c, paint.a * (.55 + .45 * form.a) * (.72 + .28 * dot(n, u)), vParty) + mix(vec3(dot(c, vec3(.3, .5, .2))), c, .4) * spots * .8;
        // A film of rain. Stones keep a part of their slope, a puddle is flat and shivers.
        float shiver = pool * .012; vec3 flat1 = normalize(mix(n, u, mix(.62, 1., pool)) + (e * sin(uTime * 1.1 + dot(vW, e) * 5.) + g * sin(uTime * .9 + dot(vW, g) * 6.)) * shiver), r = reflect(-view, flat1); r += u * max(.04 - dot(r, u), 0.);
        float up1 = clamp(dot(r, u), 0., 1.), graze = 1. - max(dot(flat1, view), 0.), fres = mix(.10 + .74 * graze * graze * graze, .42 + .56 * graze * graze, pool) * (1. - .8 * burnt.x) * mix(.55, 1., form.a);
        vec3 mirror = duskSky(r, u, vWay, asin(up1) * mix(.55, .30, pool), vParty); mirror = min(mirror, vec3(1.05)); mirror = mix(mirror, mirror * 1.5 + vec3(.05, .07, .16), pool * smoothstep(.45, .75, shNoise(r * 3.2 + vW * .55)) * .7);
        float lamp = textureCube(uColour, lampPlace(vW, r, u, 1.9), mix(2.2, .6, pool)).a, streak = lamp * lamp * lamp;
        mirror += ${LAMP_COLOR} * (streak * 2.6 + lamp * .12) * (1. + .6 * vParty) + spotLight(vW, flat1) * .10;
        col = mix(mix(col, c * .5 * skyLight(u, u, vParty), pool), mirror, fres); col += ${LAMP_COLOR} * streak * .20 * (1. - pool) * form.a;
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Still dark water between stone rims. It holds the evening sky and the broken lights of the houses around it. */
export function createBasins(place: PlaceDef): Group {
  const group = new Group(), material = new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} ${DUSK} attribute float aDepth; ${VARY} varying float vDepth;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vDepth = aDepth; vSun = sunAt(vW); vWay = duskWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${DUSK} ${WARM}
      uniform samplerCube uColour; ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g));
        vec4 a = texture2D(uNoise, q * .11 + uTime * vec2(.010, .006)); float w1 = sin(q.y * 7. + uTime * 1.3 + a.r * 9.), w2 = sin(q.x * 9. - uTime * 1.1 + a.g * 8.);
        vec3 n = normalize(u + (e * (a.r - .5) + g * (a.g - .5)) * .10 + (e * w2 + g * w1) * .016), r = reflect(-view, n); r += u * max(.05 - dot(r, u), 0.);
        float up1 = clamp(dot(r, u), 0., 1.), graze = 1. - max(dot(n, view), 0.), fres = .30 + .66 * graze * graze;
        vec3 mirror = min(duskSky(r, u, vWay, asin(up1) * .8, vParty), vec3(1.1)); float lamp = textureCube(uColour, lampPlace(vW, r, u, 1.9), 1.2).a, high = textureCube(uColour, lampPlace(vW, r, u, 3.2), 2.2).a;
        mirror += ${LAMP_COLOR} * (lamp * lamp * lamp * 2.2 + lamp * .12 + high * high * .55 * smoothstep(-.2, .7, w1)) * (1. + .6 * vParty);
        for (int i = 0; i < 4; i++) { vec3 l = normalize(uSpot[i].xyz - vW); mirror += uSpotColor[i] * pow(max(dot(r, l), 0.), 40.) * min(uSpot[i].w, 14.) * .22; }
        vec3 body = mix(vec3(.030, .130, .190), vec3(.006, .030, .085), smoothstep(0., .8, vDepth)) * (skyLight(u, u, vParty) + vSunC * .10); vec3 c = mix(body, mirror, fres);
        float line = smoothstep(.09, .02, abs(vDepth - .05 - .02 * sin(uTime + a.r * 8.))); c += vec3(.20, .34, .62) * line * .35;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.02, .04, vDepth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  for (const l of place.lakes) { const m = new Mesh(lakeShape(place, l), material); m.renderOrder = 1; group.add(m); }
  return group;
}
