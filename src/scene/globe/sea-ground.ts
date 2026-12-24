/**
 * The sea and its islands while playing: one surface, one shader. Low: three reads (paint, relief, one noise), mid and high: four.
 * The waves are a few sines in space, so they have no seams on the ball. The painted height gives the foam at every shore.
 */
import { ShaderMaterial, Vector4 } from "three";
import type { Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";
import { MOONLIT } from "./sea-air.ts";

/** xyz: the point of the water under the exhaust, w how strongly it blows, 0 to 1. */
export const washUniform = { uWash: { value: new Vector4(0, 0, 0, 0) } };

/** Soft slow waves. xyz: slope, w: height, -1 to 1. */
export const SWELL = /* glsl */ `
vec4 swell(vec3 p) {
  vec3 q = p + .38 * sin(p.yzx * .85 + uTime * .11 + vec3(0., 2., 4.)); vec4 s = vec4(0.);
  vec3 k = vec3(1.05, .62, 1.22); float a = dot(q, k) + uTime * .80; s += vec4(k * cos(a) * .085, sin(a) * .42);
  k = vec3(-1.35, 1.10, .92); a = dot(q, k) + uTime * .95 + 2.; s += vec4(k * cos(a) * .062, sin(a) * .30);
  k = vec3(2.30, -1.70, 1.35); a = dot(q, k) + uTime * 1.3 + 4.; s += vec4(k * cos(a) * .030, sin(a) * .18);
  k = vec3(1.60, 2.95, -2.40); a = dot(q, k) + uTime * 1.6; s += vec4(k * cos(a) * .019, sin(a) * .10); return s;
}
/** Water in the wind of the exhaust: a hollow, a ring of foam, and rings that run away. x slope outward, y foam. */
/** Short broken caps of foam where a crest breaks. They follow the largest wave for a metre or two and end where the others are low, so they never look like a drawn line. */
float crestAt(vec3 p, float w) {
  vec3 q = p + .38 * sin(p.yzx * .85 + uTime * .11 + vec3(0., 2., 4.)); float a = dot(q, vec3(1.05, .62, 1.22)) + uTime * .80 + 0.45 * sin(dot(q, vec3(.75, -1.10, .50)) + uTime * .2) + .20 * sin(dot(q, vec3(-1.9, 1.3, 2.2))), b = dot(q, vec3(-1.35, 1.10, .92)) + uTime * .95 + 2. + .4 * sin(dot(q, vec3(-.9, -.5, 1.0)) + uTime * .15);
  // Sharp in front, soft behind: foam slides down the back of a wave.
  float f1 = fract(a / 6.28318), f2 = fract(b / 6.28318), line = smoothstep(.0, .025, f1) * smoothstep(.20, .02, f1) * smoothstep(.45, .95, sin(dot(q, vec3(-1.15, .62, .90)) + uTime * .13 + 1.) * (.75 + .25 * sin(dot(q, vec3(.5, .9, -.7))))), two = smoothstep(.0, .025, f2) * smoothstep(.15, .02, f2) * smoothstep(.50, .95, sin(dot(q, vec3(.80, 1.05, -.62)) - uTime * .10) * (.75 + .25 * sin(dot(q, vec3(-.8, .4, .6))))); return clamp(line + two * .7, 0., 1.) * (.45 + .55 * smoothstep(-.4, .5, w));
}
/** Small points of light on the water, longer across the way of the moon. Without a texture. */
float glintAt(vec3 p) { vec3 q = p * 8.4 + .9 * sin(p.zxy * 2.1 + uTime * .5); return shNoise(q + vec3(0., uTime * .55, 0.)) * .62 + shNoise(q * 2.1 - vec3(uTime * .7, 0., 0.)) * .38; }
uniform vec4 uWash;
vec2 washAt(vec3 p, out vec3 away) {
  away = p - uWash.xyz; float r = length(away); away /= max(r, .001); if (uWash.w <= .001 || r > 7.) return vec2(0.);
  float run = sin(r * 5.2 - uTime * 9.), fade = smoothstep(6.5, 1.2, r) * uWash.w; return vec2(run * .20 * fade * smoothstep(.2, 1., r), uWash.w * (smoothstep(.55, 1.05, r) * smoothstep(2.0, 1.15, r) + .22 * smoothstep(.45, 1., run) * smoothstep(4.6, 1.8, r) * smoothstep(1.2, 1.9, r)));
}`;

/** The light on open water. Needs u, p, view, way, paint, shade (moonlight that arrives), depth (metres), w (swell), rip (fine noise), dist, party. Gives `c`. */
export const WATER = /* glsl */ `
  #ifndef PATH
    #define PATH 13.
  #endif
  vec3 away; vec2 wash = washAt(p, away); float still = smoothstep(.02, .22, depth);
  vec3 lean = w.xyz * still - u * dot(w.xyz * still, u), e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); vec2 fine = (rip.rg - .5) * mix(.42, .16, smoothstep(8., 40., dist));
  vec3 n = normalize(u - lean + e * fine.x + g * fine.y - away * wash.x);
  float graze = 1. - max(dot(n, view), 0.), fres = .05 + .72 * graze * graze * graze * graze; vec3 r = reflect(-view, n); r += u * max(.02 - dot(r, u), 0.);
  vec3 body = paint * (skyLight(n, u, party) * 1.05 + vSunC * (.050 + .10 * max(dot(n, normalize(vSun)), 0.)) * shade); body += paint * (.10 + .16 * smoothstep(.1, 1., w.w)) * vSunC * .16 * still; // light comes through the crests
  body += spotLight(p, n) * paint * .75;
  vec3 c = mix(body, min(moonSky(r, u, way, asin(clamp(dot(r, u), 0., 1.)) * .62, party), vec3(1.4)), fres);
  // The moon path: a wide soft sheen with sparks in it that come and go. It lies toward the moon, whatever the player does.
  vec3 flat1 = -view + u * dot(view, u); float level = length(flat1), line = dot(flat1 / max(level, .001), way), path = exp(-(1. - line) * PATH) * smoothstep(.12, .62, level), spark = smoothstep(.66, .86, glint * .86 + 1.1 * dot(lean, way) + .05 * w.w), dark = smoothstep(.95, -.25, line * smoothstep(.05, .6, level));
  c = mix(c, c * vec3(.40, .80, .80) + paint * vec3(.0, .012, .016), dark); // away from the moon the water is deep turquoise
  c += vSunC * vec3(.92, 1., 1.) * shade * path * (.19 * (.35 + .75 * smoothstep(-.5, .8, w.w)) + 1.0 * spark * spark);
  for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz + u * 1.2 - p); c += uSpotColor[i] * pow(max(dot(r, l), 0.), 22.) * min(uSpot[i].w, 14.) * .10 * smoothstep(.40, .75, glint); }
  // Foam: a white hem at the shore, a line that rolls in and dies, and the ring under the rocket.
  float lace = rip.g * .6 + rip.b * .5, roll = fract(uTime * .085 + rip.r * .16 + .13 * sin(dot(p, vec3(.9, .7, 1.1)))), at1 = mix(.52, .02, roll), foam = smoothstep(.115, .030, depth + (lace - .5) * .13) + .85 * smoothstep(.050, .0, abs(depth - at1 + (lace - .5) * .07)) * smoothstep(.0, .25, roll) * smoothstep(1., .82, roll) + .30 * smoothstep(.36, .10, depth) * smoothstep(.56, .74, lace) + .50 * crestAt(p, w.w) * smoothstep(.25, .60, depth) * (.12 + .88 * smoothstep(.36, .66, lace));
  foam = max(foam, wash.y * mix(.25, .62, smoothstep(.34, .70, glint * .5 + lace * .5))); c = mix(c, vec3(.86, .95, 1.) * (skyLight(u, u, party) * .92 + vSunC * .17 * shade + spotLight(p, u) * .6), clamp(foam, 0., 1.) * .92);`;

export function seaGroundMaterial(painted: Painted, tier: Tier): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...washUniform }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} ${MOONLIT} ${SWELL} attribute vec4 aInfo; varying vec3 vW, vSun, vSunC, vWay; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position + normalize(position) * swell(position).w * .15 * smoothstep(-.10, -.55, aInfo.z), 1.); vW = w.xyz; vSun = sunAt(vW); vWay = moonWay(normalize(vW), vSun); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF} ${MOONLIT} ${SWELL}
      uniform samplerCube uColour, uRelief; varying vec3 vW, vSun, vSunC, vWay; varying float vParty;
      void main() {
        vec3 p = vW, u = normalize(p), to = cameraPosition - p; float dist = length(to), party = vParty; vec3 view = to / dist, way = normalize(vWay), sun = normalize(vSun);
        vec4 ink = textureCube(uColour, u), form = textureCube(uRelief, u); float depth = .9 - form.b * 1.2, shade = ink.a * rocketShade(p, sun);
        // Two flat maps, each where it is not stretched. On low only the better one, and it fades out where they meet.
        float a1 = abs(u.z) , a2 = max(abs(u.y), abs(u.x) * .9); vec2 q1 = p.xy, q2 = abs(u.y) > abs(u.x) * .9 ? p.xz : p.zy; vec2 drift = vec2(.013, .009) * uTime; float pick = smoothstep(-.10, .10, a1 - a2);
        #ifdef PLAIN
          vec4 rip = mix(vec4(.5), texture2D(uNoise, (a1 > a2 ? q1 : q2) * .30 + drift), min(1., abs(pick - .5) * 2.4));
        #else
          vec2 q = a1 > a2 ? q1 : q2; vec4 rip = mix(vec4(.5), (texture2D(uNoise, q * .30 + drift) + texture2D(uNoise, q.yx * .43 - drift * 1.3 + .31)) * .5, min(1., abs(pick - .5) * 2.4)); rip = clamp((rip - .5) * 1.45 + .5, 0., 1.);
        #endif
        float glint = glintAt(p);
        vec3 col;
        if (depth > 0.) {
          vec4 w = swell(p); vec3 paint = ink.rgb;
          ${WATER}
          col = c;
        } else {
          vec3 n = reliefNormal(form, u); vec2 burnt = scorchAt(u, rip.r) * (1. - party); n = normalize(mix(n, u, burnt.x * .6)); vec3 c = ink.rgb * (.86 + .28 * rip.g); c = mix(c, vec3(.028, .030, .036) * (.6 + rip.g), burnt.x * .93);
          vec3 spots = spotLight(p, n); col = c * (vSunC * max(dot(n, sun), 0.) * .32 * shade + skyLight(n, u, party) * form.a + spots);
          float damp = smoothstep(-.12, .0, depth) * (1. - burnt.x), graze = 1. - max(dot(n, view), 0.);
          // The moon stands behind the islands: their far edge catches its light, so each is a clear shape before the water.
          float brim = 1. - max(dot(u, view), 0.); col += (c * .75 + vec3(.05, .07, .08)) * vSunC * brim * brim * brim * (.35 + .65 * max(dot(-view, sun), 0.)) * (.55 + .45 * shade) * (1. - burnt.x) * .62; col = mix(col, moonSky(reflect(-view, u), u, way, .25, party), damp * (.10 + .40 * graze * graze));
          float ember = burnt.y * smoothstep(.80, .97, 1. - abs(rip.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + rip.r * 20.)); col += vec3(1.8, .32, .04) * ember * min(dot(spots, vec3(.5)), 1.6);
        }
        gl_FragColor = vec4(shadeFinish(col, p), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
