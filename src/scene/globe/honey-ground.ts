/**
 * The wax ground of the honey planet while playing, and its lakes of honey. Low: two reads (paint, relief). Mid and high: the noise as the third.
 * Wax is milky: the low sun wanders through its edges. Open cells are clear honey: they lie flat, take the light of the sky, and glow when the sun stands behind them.
 */
import { Group, Mesh, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLOBE_R, type Dir, type PlaceDef, type Tier } from "../../contract.ts";
import { HONEY } from "../honey.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms, lakeShape } from "./ground.ts";
import { EVE } from "./honey-air.ts";
import { RELIEF, type Painted } from "./paint.ts";

const VARY = "varying vec3 vW, vSun, vSunC, vWay; varying float vParty;";
export const honeyLakes = (place: PlaceDef): { dir: Dir; angle: number }[] => place.honey ?? [];

export function honeyGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${EVE} ${VARY} varying vec2 vUv;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vWay = eveWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${EVE} ${HONEY}
      uniform samplerCube uColour, uRelief; ${VARY} varying vec2 vUv;
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(26., 7., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        #ifdef PLAIN
          vec4 grain = vec4(.5); grain.rg = vec2(form.b * .3 + .35, .5);
        #else
          vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        #endif
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); float clear = smoothstep(.25, .8, form.b) * (1. - burnt.x);
        n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .16 * close * (1. - clear)); n = normalize(mix(n, u, burnt.x * .6));
        vec3 c = paint.rgb * mix(1., .84 + .32 * grain.g, close); c = mix(c, vec3(.030, .017, .012) * (.6 + grain.g), burnt.x * .93);
        float shade = paint.a * rocketShade(vW, sun), facing = dot(n, sun), behind = max(dot(view, -sun), 0.); vec3 sky = honeySky(skyLight(n, u, vParty), .85) * 1.12;
        // Wax lets the sun wander: also what looks away from it is warm.
        vec3 col = c * (vSunC * (max(facing, 0.) * .30 + (1. - clear) * .085 * pow(max(.5 - .5 * facing, 0.), 2.)) * mix(.24, 1., shade) + sky * form.a * .86);
        col += c * c * vSunC * (.10 + .34 * behind * behind) * mix(.25, 1., shade) * (.30 + .9 * clear) * (1. - burnt.x);
        // From space the ball is a drop of honey: the low sun behind it comes through, most at the edge.
        float space = smoothstep(20., 42., dist), brim = 1. - max(dot(u, view), 0.); col += (c * vec3(1.15, 1., .7) * .17 + vec3(.20, .115, .012) * brim * brim * .8) * vSunC * space * (1. - burnt.x) * (.35 + .65 * form.a);
        vec3 spots = spotLight(vW, n) * mix(.55, 1., form.a); col += mix(vec3(dot(c, vec3(.3, .5, .2))), c, .6) * spots;
        // Honey lies flat and mirrors the evening.
        vec3 flat1 = normalize(mix(n, u, .72 * clear)), r = reflect(-view, flat1); r += u * max(.03 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), graze = 1. - max(dot(flat1, view), 0.), fres = mix(.05 * graze * graze, .05 + .50 * graze * graze * graze, clear) * (1. - .8 * burnt.x);
        vec3 mirror = min(eveSky(r, u, vWay, asin(up1) * .55, vParty), vec3(1.5)); col = mix(col, mirror, fres);
        float shine = pow(max(dot(r, sun), 0.), mix(9., 46., clear)); col += vSunC * vec3(1., .90, .66) * shine * mix(.020, .26, clear) * shade * (1. - burnt.x) * (.6 + .8 * grain.b);
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Lakes of honey. They creep: long folds travel over them, slower than the eye expects, and the whole lake rises and sinks like a breath. */
export function createHoneyLakes(place: PlaceDef): Group {
  const group = new Group(), material = new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} ${EVE} attribute float aDepth; ${VARY} varying float vDepth;
      void main() { vec3 u0 = normalize(position); float in1 = smoothstep(.0, .5, aDepth), lift = in1 * (.055 * sin(uTime * .42 + dot(position, vec3(.9, .5, .7))) + .040 * sin(uTime * .31 - dot(position, vec3(-.6, .8, 1.1)))) + .06 * smoothstep(-.05, .18, aDepth); vec4 w = modelMatrix * vec4(position + u0 * lift, 1.); vW = w.xyz; vDepth = aDepth; vSun = sunAt(vW); vWay = eveWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${EVE} ${HONEY}
      uniform samplerCube uColour; ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g));
        // Folds: a slow river that bends around itself. The slope comes from the same waves, so light and colour move together.
        vec4 a = texture2D(uNoise, q * .055 + uTime * vec2(.0030, .0018)), b = texture2D(uNoise, q * .021 + a.rg * .10 - uTime * vec2(.0014, .0020)); float turn = b.r * 6.28 + a.g * 1.6, way = dot(q, vec2(cos(.6), sin(.6))) * 1.15 + turn * 1.25 - uTime * .22, fold = sin(way), slope = cos(way);
        float body = smoothstep(.0, .35, vDepth); vec2 lean = vec2(cos(.6 + turn * .35), sin(.6 + turn * .35)) * slope * .24 * body + (a.rg - .5) * .16;
        // The edge is round, like a drop that stops on wax.
        vec3 n = normalize(u + e * lean.x + g * lean.y); float round1 = smoothstep(.16, .0, vDepth), d = .45 + 2.1 * smoothstep(.0, .95, vDepth) - .85 * fold * body; d = max(d, .25);
        vec3 deep = honeyThrough(d); float behind = max(dot(view, -sun), 0.), shade = mix(.35, 1., textureCube(uColour, u).a) * rocketShade(vW, sun), facing = .5 + .5 * dot(n, sun);
        vec3 c = deep * (vSunC * (.135 * facing * facing + .055 + .34 * behind * behind * behind) * shade + honeySky(skyLight(n, u, vParty), .8) * .52) + spotLight(vW, n) * deep * .8;
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), graze = 1. - max(dot(n, view), 0.), fres = .035 + .55 * graze * graze * graze * graze;
        c = mix(c, min(eveSky(r, u, vWay, asin(up1) * .6, vParty), vec3(1.6)), fres);
        float s = max(dot(r, sun), 0.); c += vSunC * vec3(1., .88, .60) * (pow(s, 90.) * .55 + pow(s, 9.) * .075) * shade; c += honeyShine(n, view, u, sun, vSunC, vParty, 1.) * .55;
        for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz + u * 1.2 - vW); c += uSpotColor[i] * pow(max(dot(r, l), 0.), 26.) * min(uSpot[i].w, 14.) * .10; }
        c += honeyThrough(.35) * vSunC * round1 * (.05 + .10 * facing) * shade;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .015, vDepth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  for (const l of honeyLakes(place)) { const m = new Mesh(lakeShape(place, l), material); m.renderOrder = 1; group.add(m); }
  if (place.lakes.length) group.add(createDew(place));
  return group;
}

/** Ponds of dew: clear cool water that swells a little over its rim, as a drop does. It shows its floor, mirrors the evening sky, and has a bright edge. The one turquoise on the planet: here the tank fills. */
function createDew(place: PlaceDef): Mesh {
  const parts = place.lakes.map((l) => lakeShape(place, l)), shape = mergeGeometries(parts)!; for (const g of parts) g.dispose(); shape.computeBoundingSphere();
  const m = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} ${EVE} attribute float aDepth; ${VARY} varying float vDepth;
      void main() { vec3 u0 = normalize(position); float in1 = smoothstep(.0, 1., aDepth); vec4 w = modelMatrix * vec4(position + u0 * (.10 + .34 * in1 + .02 * in1 * sin(uTime * 1.3 + dot(position, vec3(.9, .5, .7)) * 1.4)), 1.); vW = w.xyz; vDepth = aDepth; vSun = sunAt(vW); vWay = eveWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${EVE} ${VARY} varying float vDepth;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), sun = normalize(vSun), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 q = vec2(dot(vW, e), dot(vW, g)), slide = vec2(dot(view, e), dot(view, g)) / (dot(view, u) + .3);
        vec4 a = texture2D(uNoise, q * .16 + uTime * vec2(.011, .006)), b = texture2D(uNoise, q.yx * .27 - uTime * vec2(.008, .012)); vec2 wave = vec2(a.r + b.g, a.g + b.r) - 1.;
        // The skin bends down to the rim, so the edge catches the light from every side.
        vec2 fall = vec2(dFdx(vDepth), dFdy(vDepth)); vec3 px = dFdx(vW), py = dFdy(vW), slope = (cross(py, u) * fall.x + cross(u, px) * fall.y) / max(dot(cross(px, py), u), 1e-6); slope /= max(length(slope), .001);
        float body = smoothstep(.0, .9, vDepth), bend = (1. - smoothstep(.0, .55, vDepth)); vec3 n = normalize(u + (e * wave.x + g * wave.y) * .20 - slope * bend * .55);
        // The floor below: pale wax with a net of light that wanders over it.
        vec2 f = q - slide * vDepth * .55 + wave * .10; vec4 c1 = texture2D(uNoise, f * .22 + uTime * .010), c2 = texture2D(uNoise, f * .22 - uTime * .013 + .4); float net = pow(1. - abs(c1.g - c2.g) * 2.2, 9.) * smoothstep(.02, .3, vDepth); float shade = mix(.55, 1., rocketShade(vW, sun));
        vec3 c = mix(vec3(.46, .98, .86), mix(vec3(.050, .62, .66), vec3(.012, .255, .44), smoothstep(.55, 1.1, vDepth)), smoothstep(.0, .55, vDepth)); c *= (.62 + .30 * skyLight(u, u, vParty).b + dot(vSunC, vec3(.06))) * shade; c += vec3(.55, 1., .85) * net * mix(.75, .30, body) * shade;
        vec3 r = reflect(-view, n); r += u * max(.04 - dot(r, u), 0.); float up1 = clamp(dot(r, u), 0., 1.), graze = 1. - max(dot(n, view), 0.), fres = .05 + .75 * pow(graze, 3.6);
        c = mix(c, min(eveSky(r, u, vWay, asin(up1) * .6, vParty), vec3(1.7)), fres); c += spotLight(vW, n) * vec3(.10, .22, .22);
        float s = max(dot(r, sun), 0.); c += vSunC * vec3(1., .92, .74) * (pow(s, 160.) * 1.1 + pow(s, 14.) * .05) * shade;
        // Small rings run outward: water, not glass. And a line of light at the edge.
        float line = smoothstep(.0, .05, vDepth) * smoothstep(.17, .07, vDepth), tide = smoothstep(.05, .0, abs(fract(vDepth * 1.5 + uTime * .16 + a.r * .35) - .5)) * smoothstep(.1, .3, vDepth) * smoothstep(1., .6, vDepth); c += vec3(1.15, 1.35, 1.2) * line * (.45 + .35 * b.g) + vec3(.30, .60, .56) * tide * .38;
        float star = smoothstep(.70, .86, texture2D(uNoise, q * .55 + floor(uTime * 1.5) * .37).a) * smoothstep(.2, .5, vDepth) * abs(sin(uTime * 4.7)); c += vec3(1.4, 1.5, 1.4) * star * .8;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(-.03, .02, vDepth) * mix(.90, .97, body));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.renderOrder = 1; m.name = "dew"; return m;
}
