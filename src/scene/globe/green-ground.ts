/**
 * The wet moss while playing: two reads of the painted cubes and one of the noise, on mid and high one more for the moving clouds in the puddles.
 * The sky that the water mirrors is worked out (`PEARL`), so it costs no read.
 */
import { ShaderMaterial, Vector4 } from "three";
import { GLOBE_R, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { PEARL } from "./green-air.ts";
import { POOLS } from "./green-paint.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";

/** Under the round gate of the open present there is no ground: its middle as a direction, and the cosine of its radius. 2: closed. */
export const giftHole = { value: new Vector4(0, 1, 0, 2) };

export function greenGroundMaterial(painted: Painted, tier: Tier, pools: Vector4[]): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, uPools: { value: pools }, uGate: giftHole }, dithering: true, defines: { POOLS, ...(tier === "low" ? { PLAIN: 1 } : {}) },
    vertexShader: `${SHADE} varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${PEARL}
      uniform samplerCube uColour, uRelief; uniform vec4 uPools[POOLS], uGate; varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() {
        vec3 u = normalize(vW); if (dot(u, uGate.xyz) > uGate.w) discard; vec3 toEye = cameraPosition - vW; float dist = length(toEye), close = smoothstep(26., 7., dist); vec3 view = toEye / dist, sun = normalize(vSun);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u); form.a = mix(.30, 1., form.a); vec3 n = reliefNormal(form, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e);
        vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); float pool = smoothstep(.50, .72, form.b + (grain.r - .5) * .10) * (1. - burnt.x), wet = max(smoothstep(.05, .34, form.b), .35) * (1. - burnt.x);
        n = normalize(n + (e * (grain.g - .5) + g * (grain.r - .5)) * .62 * close * (1. - pool));
        vec3 c = paint.rgb * mix(1., (.66 + .42 * grain.g + .27 * smoothstep(.75, .1, grain.b)) * mix(.93, 1.14, smoothstep(.55, .85, grain.g)), close); c = mix(c, vec3(.020, .019, .018) * (.6 + grain.g), burnt.x * .93); n = normalize(mix(n, u, burnt.x * .6));
        float sunny = paint.a * rocketShade(vW, sun), lit = max(dot(n, sun), 0.) * sunny; vec3 sky = skyLight(n, u, vParty) * form.a, spots = spotLight(vW, n) * mix(.55, 1., form.a);
        // Moss lets light through: its shaded side stays green and warm, and its edge glows.
        float wrap = max((dot(n, sun) + .55) / 1.55, 0.) * sunny, fuzz = pow(1. - max(dot(n, view), 0.), 3.) * (1. - burnt.x);
        vec3 col = c * (vSunC * (lit * .27 + wrap * .10) + sky + spots + vSunC * vec3(.030, .050, .014) * form.a) + c * fuzz * (vSunC * sunny * .20 + skyLight(u, u, vParty) * .55);
        // Drops and a film of water: the bright side of the sky lies on every cushion.
        vec3 open = normalize(pearlOpen(u, sun) + u * .62), m = reflect(-view, n); float shine = pow(max(dot(m, open), 0.), 14.), film = (.035 + .50 * pow(1. - max(dot(n, view), 0.), 4.)) * wet;
        col += pearlSky(m, u, sun, asin(clamp(dot(m, u), -1., 1.)), .5, vParty) * film * .42 * smoothstep(.62, .95, form.a); col += (vSunC * .085 + .12) * shine * wet * (.35 + .7 * grain.g) * .7 * smoothstep(.55, .9, form.a) * (1. - vParty * .7);
        // Single drops hang on the tips. Each one flashes from its own side.
        float drop = smoothstep(.20, .07, grain.b) * smoothstep(.50, .60, grain.r) * smoothstep(30., 12., dist) * (1. - burnt.x) * smoothstep(1.12, 1.40, paint.g / (paint.r + .01)) * smoothstep(.06, .24, paint.g), turn1 = .16 + pow(.5 + .5 * sin(uTime * .8 + dot(vW, vec3(9., 7., 8.)) + dot(view, vec3(31., 23., 27.))), 5.) * 1.2; col += mix(vec3(.75, .95, .85), vec3(1.7, 1.45, 1.0), lit) * drop * turn1 * .6 * (.35 + .65 * form.a) * (1. - vParty * .6);
        // A puddle: dark and clear below the eye, bright where it looks away. Late drops from the leaves draw rings, and one piece of bright sky lies in each.
        if (pool > .01) {
          vec4 home = vec4(0., 0., 0., 1.); float least = 99.; for (int i = 0; i < POOLS; i++) { float d = distance(u, uPools[i].xyz) - uPools[i].w * .02; if (uPools[i].w > 0. && d < least) { least = d; home = uPools[i]; } }
          vec2 at = vec2(dot(vW, e), dot(vW, g)), wave = vec2(sin(uTime * 1.1 + at.x * 5.), sin(uTime * .9 + at.y * 6.)) * .012 + (grain.rg - .5) * .018; float crest = 0.;
          for (int i = 0; i < 2; i++) { vec2 cell = at / 1.15 + float(i) * 7.37, id = floor(cell); float seed = shHash(vec3(id, float(i))), beat = uTime * .36 + seed * 9., t = fract(beat); vec2 q = (fract(cell) - .5 - (vec2(shHash(vec3(id, floor(beat))), shHash(vec3(floor(beat), id))) - .5) * .5) * 1.15; float r = length(q), ring = sin((r - t * .62) * 46.) * exp(-abs(r - t * .62) * 15.) * (1. - t) * smoothstep(.56, .40, r); wave += q / max(r, .03) * ring * .24; crest += max(ring, 0.); }
          vec3 flat1 = normalize(u + e * wave.x + g * wave.y), r = reflect(-view, flat1); float up1 = clamp(dot(r, u), 0., 1.), cloud;
          #ifdef PLAIN
            cloud = smoothstep(.50, .85, shNoise(r * 1.8 + vW * .85));
          #else
            cloud = smoothstep(.44, .68, texture2D(uNoise, (r.xz + r.y * .4) * .40 + at * .085 + uTime * .0014).r);
          #endif
          vec3 mirror = min(pearlSky(r, u, sun, asin(up1) * .8, cloud, vParty), vec3(.74, .72, .62)); float fres = .20 + .74 * pow(1. - max(dot(flat1, view), 0.), 1.9);
          vec3 deep = mix(vec3(.012, .050, .046), c, .35) * (vSunC * sunny * .22 + skyLight(u, u, vParty)) + spots * .10;
          // The piece of bright sky: a long soft patch on the side of the open clouds. It shivers with the rings.
          vec3 far1 = normalize(view - u * dot(view, u)), off = (u - home.xyz) * ${GLOBE_R}. / home.w; vec2 q = vec2(dot(off, cross(u, far1)) + .22, dot(off, far1) + .30) + wave * 3.4; float patch1 = smoothstep(1., .35, length(q / vec2(.46, .13)) + (grain.r - .5) * .1) + .55 * smoothstep(1., .3, length((q - vec2(-.16, .22)) / vec2(.22, .05)));
          mirror = mix(mirror, mix(vec3(1.30, 1.16, .88), vec3(.95, .52, .34), vParty), clamp(patch1, 0., 1.) * .92); mirror += spotLight(vW, flat1) * .16 + crest * .20;
          col = mix(col, mix(deep, mirror, clamp(fres + patch1 * .7, 0., 1.)), pool);
        }
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
