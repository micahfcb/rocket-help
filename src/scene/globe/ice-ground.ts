/**
 * Snow and ice while playing. Snow: grain, glitter, turquoise shade. Ice: layers that slide under each other, cracks with a depth,
 * and everything that happens in the lake: the light that wanders under it, bubbles, the melted hole, puddles that freeze again.
 */
import { ShaderMaterial, Vector3, Vector4 } from "three";
import type { LevelState, PlaceDef, Tier, V3 } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { RELIEF, type Painted } from "./paint.ts";

const PUDDLES = 4, LAMPS = 9;
export const lakeUniforms = {
  /** The frozen lake: middle and radius in radians. */
  uSheet: { value: new Vector4(0, 1, 0, 0) }, uE: { value: new Vector3(1, 0, 0) }, uF: { value: new Vector3(0, 0, 1) },
  /** The light under the ice: place, strength. */
  uUnder: { value: new Vector4(0, 1, 0, 0) },
  /** The thin place: where, how far it is open. */
  uHole: { value: new Vector4(0, 1, 0, 0) }, uBubbles: { value: 0 },
  /** The lamps beside the paths. Their light lies on the snow when the party has come. */
  uLamp: { value: Array.from({ length: LAMPS }, () => new Vector3()) },
  uPuddle: { value: Array.from({ length: PUDDLES }, () => new Vector4(0, 1, 0, 0)) },
};
/** Metres of the hole when it is open. */
const HOLE = 2.5;

export function iceGroundMaterial(painted: Painted, place: PlaceDef, tier: Tier, lamps: V3[]): ShaderMaterial {
  lakeUniforms.uLamp.value.forEach((v, i) => v.set(...(lamps[i] ?? [0, -999, 0])));
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  const sheet = place.lakes.find((l) => l.frozen)!, up = new Vector3(...sheet.dir); lakeUniforms.uSheet.value.set(...sheet.dir, sheet.angle);
  lakeUniforms.uE.value.set(0, 1, 0).cross(up).normalize(); lakeUniforms.uF.value.copy(up).cross(lakeUniforms.uE.value);
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...lakeUniforms }, dithering: true, defines: tier === "low" ? { PLAIN: 1 } : {},
    vertexShader: `${SHADE} varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF}
      uniform samplerCube uColour, uRelief; varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      uniform vec4 uSheet, uUnder, uHole, uPuddle[${PUDDLES}]; uniform vec3 uE, uF; uniform float uBubbles; uniform vec3 uLamp[${LAMPS}];
      vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      /** Grains that catch the sun. The cells keep their size on the screen, and flash when the eye moves. */
      float glitter(vec3 p, vec3 view, float pixel) {
        float cell = exp2(floor(log2(pixel * 9.))); vec3 q = p / cell, i = floor(q), a = hash3(i), b = hash3(i + 71.3);
        float dot1 = smoothstep(.30, .05, length(fract(q) - .3 - a * .4)), flash = .5 + .5 * sin(a.x * 80. + dot(view, b - .5) * 90. + uTime * .5); flash *= flash; flash *= flash; flash *= flash; return dot1 * flash * flash * step(.45, b.x);
      }
      /** Flames deep under the ice: hot in the middle, ember outside. */
      vec3 ember(float d2, float flick) { float k = exp(-d2 * .085), hot = exp(-d2 * .5); return (vec3(1.35, .17, .010) * k + vec3(2.1, .72, .07) * hot) * flick; }
      void main() {
        vec3 u = normalize(vW), toEye = cameraPosition - vW; float dist = length(toEye), pixel = dist * uPixel.y * .8; vec3 view = toEye / dist;
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u);
        vec3 n = reliefNormal(form, u), sun = normalize(vSun); float shade = paint.a * rocketShade(vW, sun), ice = smoothstep(.35, .65, form.b), above = max(dot(view, u), 0.);
        vec3 along = (view - u * above) / (above + .35); // how the eye slides over what lies one metre deeper
        bool lake = dot(u, uSheet.xyz) > .5; float sheet = lake ? smoothstep(uSheet.w + .02, uSheet.w - .03, acos(min(dot(u, uSheet.xyz), 1.))) : 0.;
        float flick = .82 + .12 * sin(uTime * 5.1) * sin(uTime * 3.3) + .06 * sin(uTime * 11.);
        vec3 under = vW - along * 1.5 - uUnder.xyz, col = vec3(0.); float under2 = dot(under, under);
        vec3 fires = spotLight(vW, n);
        // The hole in the thin ice, as far as the choice below needs it. rr: 1 at its edge. e: the place where the eye meets the fire below.
        vec3 v = vW - uHole.xyz; float d = sheet > 0. ? length(v) : 99., open = uHole.w, rr = 9., R = 1., hit = 0., thick = .5 + 1.5 * open; vec2 p = vec2(0.), e2 = p; mat3 frame = mat3(1.);
        if (d < 3.6) {
          frame = ballFrame(normalize(uHole.xyz)); p = (v * frame).xy; float a = atan(p.y, p.x); R = ${HOLE.toFixed(2)} * sqrt(open) * (1. + .07 * sin(a * 5. + 1.) + .05 * sin(a * 9. + uTime * .4));
          if (open > .004) rr = d / max(R, .05);
          if (rr < 1.03) { vec2 s = p / R, w = -(view * frame).xy / max(above, .12) / R; float A = dot(w, w) + 1e-4, B = dot(s, w), C = dot(s, s) - 1.02; hit = (-B + sqrt(max(B * B - A * C, 0.))) / A; e2 = s + w * min(hit, thick); }
        }
        // Every point reads the noise once: for the fire in the hole, for the grain of the snow, or for the clouds in the ice. Where snow and ice meet both fade to their middle value.
        vec2 at = lake ? vec2(dot(vW, uE), dot(vW, uF)) * 1.5 : vUv * 37., slide = vec2(dot(along, uE), dot(along, uF)) * 1.5; bool below1 = rr < 1.03, snowy = ice < .5;
        vec4 noise = textureLod(uNoise, below1 ? e2 * .16 + vec2(uTime * .015, -uTime * .05) : snowy ? vUv * 11. : (at - slide * .75) * .11, below1 ? 1. : snowy ? max(log2(pixel * 113.), 0.) : clamp(log2(dist * .22), 0., 5.));
        // ---- snow
        if (ice < .99) {
          vec4 grain = mix(vec4(.5), noise, below1 ? 0. : smoothstep(.5, .15, ice)); float close = smoothstep(16., 5., dist);
          vec3 e = normalize(cross(vec3(.31, .85, .42), u)), m = normalize(n + (e * (grain.g - .5) + cross(u, e) * (grain.r - .5)) * (.10 + .30 * close));
          vec2 burnt = scorchAt(u, grain.r) * (1. - vParty); vec3 c = paint.rgb * (.94 + .12 * grain.g);
          // Where it burned the snow is gone: wet black ground with a rim of grey slush.
          float melted = smoothstep(.25, .8, burnt.x), slush = burnt.x * (1. - melted); c = mix(c * (1. - .45 * slush), vec3(.026, .024, .028) * (.5 + grain.g), melted); m = normalize(mix(m, u, melted * .6));
          float k = dot(m, sun), lit = max(k * .92 + .08, 0.) * shade;
          float open = mix(.42, 1., form.a); vec3 light = vSunC * lit * .35 + skyLight(m, u, vParty) * open * mix(1.12, .8, lit) + fires * open * .8;
          if (vParty > 0.) { float warm = 0.; for (int i = 0; i < ${LAMPS}; i++) { vec3 v = uLamp[i] - vW; float d2 = dot(v, v); warm += max(dot(m, v) * inversesqrt(d2) + .25, 0.) / (.45 + d2 * d2 * .55); } light += vec3(1.5, .60, .15) * min(warm, 1.6) * vParty; }
          col = c * light;
          // Light that went into the snow comes out again beside the shadow, turquoise.
          col += c * vec3(.02, .13, .17) * vSunC.g * .30 * smoothstep(.55, .0, abs(k - .08)) * (.35 + .65 * shade) * (1. - melted);
          float soot = melted * pow(max(dot(reflect(-view, u), sun), 0.), 30.); col += vSunC * soot * .10 + skyLight(reflect(-view, u), u, vParty) * melted * .07;
          col += vec3(1.8, .32, .04) * burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.)) * min(dot(fires, vec3(.5)), 1.6);
          col += vSunC * glitter(vW, view, pixel) * (1. - melted) * (.10 + 1.0 * lit) * smoothstep(34., 12., dist);
          // Thin snow over the ice lets a little of the hidden light through.
          col += ember(under2, flick) * uUnder.w * sheet * .16 * c;
        }
        // ---- ice
        if (ice > .01) {
          vec2 layer = mix(vec2(.5), noise.rg, below1 ? 0. : smoothstep(.5, .85, ice)); float deep = layer.x, cloud = smoothstep(.40, .74, deep), side = 1. - above, skin = dot(paint.rgb, vec3(.3, .5, .2));
          // The same crack a hand deeper: its wall can be seen through the ice.
          #ifdef PLAIN
            float below = 0., veil = cloud;
          #else
            vec4 low = textureCube(uColour, normalize(vW - along * .30)); float below = dot(low.rgb, vec3(.3, .5, .2)) * smoothstep(.4, .1, skin), veil = smoothstep(.42, .85, layer.y) * cloud;
          #endif
          // Far from the shore the water under it is deep and dark.
          float mid = lake ? smoothstep(.98, .35, acos(min(dot(u, uSheet.xyz), 1.)) / uSheet.w) : .0;
          vec3 inside = mix(mix(vec3(.012, .115, .165), vec3(.004, .036, .070), mid), mix(vec3(.05, .40, .47), vec3(.016, .17, .25), mid), cloud) + vec3(.06, .20, .22) * veil * .6;
          inside = mix(inside, vec3(.22, .55, .63), side * side * .62); inside += vec3(.10, .42, .50) * min(below, .8) * .55;
          vec3 c = mix(inside, paint.rgb, smoothstep(.10, .60, skin)), m = normalize(mix(u, n, lake ? .5 : 1.)), r = reflect(-view, m);
          float k = max(dot(m, sun), 0.), through = max(dot(view, -sun), 0.), f = .04 + .62 * pow(1. - max(dot(m, view), 0.), 4.), spot = max(dot(r, sun), 0.);
          vec3 it = c * (vSunC * (k * .40 + .05 + .30 * through * through) * mix(.45, 1., shade) + skyLight(m, u, vParty) * .75 * mix(.6, 1., form.a) + fires * .8);
          it += skyLight(r, u, vParty) * f * 1.1 + vSunC * (pow(spot, 240.) * 1.6 + pow(spot, 18.) * .035) * shade;
          for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz + u * 1.2 - vW); it += uSpotColor[i] * pow(max(dot(r, l), 0.), 40.) * min(uSpot[i].w, 14.) * .09; }
          it *= 1. - .82 * exp(-under2 * .10) * uUnder.w * sheet * (1. - .5 * skin);
          it += ember(under2, flick * (.25 + 1.25 * smoothstep(.2, .75, deep))) * uUnder.w * sheet * (.75 + skin * .5);
          col = mix(col, it, ice);
        }
        // ---- what melts
        if (sheet > 0.) {
          if (d < 3.6) {
            // Bubbles gather under the thin ice, grow and burst.
            vec2 q = p - (along * frame).xy * .25, cell = floor(q * 2.1), h = hash3(vec3(cell, 3.)).xy; float t = fract(uTime * (.22 + .2 * h.x) + h.y), size = (.10 + .32 * h.x) * smoothstep(0., .7, t) * smoothstep(1., .94, t), off = length(fract(q * 2.1) - .5 - (h - .5) * .35 * (1. + sin(uTime * 2. + h.x * 9.) * .3));
            float air = (smoothstep(size, size - .10, off) * .35 + smoothstep(.09, .0, abs(off - size)) * step(.02, size)) * smoothstep(2.9, 1.2, d) * uBubbles * step(.18, h.y);
            col += (vec3(.30, .62, .70) * (.2 + vSunC.g * .10) + vec3(1.1, .36, .05) * uUnder.w * exp(-under2 * .10)) * air;
            if (open > .004) {
              float rim = smoothstep(1.0, 1.05, rr) * smoothstep(1.5, 1.05, rr);
              col = mix(col, col * .45 + vec3(.30, .62, .70) * (.25 + vSunC.g * .12) + vec3(1.5, .45, .07) * .35, rim * min(1., open * 4.) * .75);
              if (rr < 1.03) {
                // Down through the ice: a wall of bright layers, and under it the glow of the fire.
                vec4 rough = noise; float lay = smoothstep(.2, .8, rough.b * .5 + .25 + .25 * sin(hit * 8. + rough.r * 5.));
                vec3 wall = mix(vec3(.03, .22, .30), vec3(.16, .55, .62), lay) * (.55 + vSunC.g * .12 * exp(-hit * 2.)) + vec3(1.7, .42, .06) * smoothstep(.35, 1.1, hit / thick) * .7;
                float lick = smoothstep(.25, .8, rough.r * .75 + rough.g * .55 - .22 * dot(e2, e2)); vec3 fire = mix(vec3(.30, .050, .02), mix(vec3(1.7, .36, .04), vec3(3.2, 1.5, .32), lick), smoothstep(.0, .6, lick)) * flick;
                vec3 down = mix(mix(vec3(.012, .10, .14), fire, .35 + .65 * open), wall, smoothstep(thick + .05, thick - .05, hit)); col = mix(col, down, smoothstep(1.03, .97, rr));
              }
            }
          }
          for (int i = 0; i < ${PUDDLES}; i++) if (uPuddle[i].w > .01) {
            vec3 v2 = vW - uPuddle[i].xyz; float d2 = length(v2) / (1.7 * sqrt(uPuddle[i].w)) + (form.a - .8) * .3; if (d2 > 1.25) continue;
            // Warm water on the ice. It freezes from the edge: a white collar follows it to the middle.
            vec3 wave = u + (sin(v2.yzx * 9. + uTime * 3.) + sin(v2.zxy * 15. - uTime * 4.)) * .02, r = reflect(-view, normalize(wave)); float f = .06 + .9 * pow(1. - above, 3.);
            vec3 wet = vec3(.010, .085, .115) * (.7 + vSunC.g * .1) + skyLight(r, u, vParty) * f + vSunC * pow(max(dot(r, sun), 0.), 160.) * 2.;
            col = mix(col, wet, smoothstep(1.02, .94, d2)); col = mix(col, vec3(.62, .82, .88) * (.35 + vSunC.g * .13), smoothstep(.92, 1.02, d2) * smoothstep(1.24, 1.06, d2) * .85);
          }
        }
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

const OUT = new Set(["arrive", "planet", "enter"]);
/** Writes the lake of this moment into the shared values. */
export function updateLake(state: LevelState, dt: number): void {
  const l = lakeUniforms, o = state.opening, on = !!o && OUT.has(state.phase) && !!o.glow, ease = 1 - Math.exp(-6 * dt), put = (v: Vector4, p: V3) => { v.x = p[0]; v.y = p[1]; v.z = p[2]; };
  if (on) { put(l.uUnder.value, o.glow!); put(l.uHole.value, o.pos); }
  l.uUnder.value.w += ((on ? 1 : 0) - l.uUnder.value.w) * ease; l.uHole.value.w += ((on ? o.open : 0) - l.uHole.value.w) * (1 - Math.exp(-12 * dt)); l.uBubbles.value += ((on ? (o.bubbles ?? 0) : 0) - l.uBubbles.value) * ease;
  for (let i = 0; i < PUDDLES; i++) { const p = state.puddles?.[i], v = l.uPuddle.value[i]; if (p) { put(v, p.pos); v.w = p.size; } else v.w = 0; }
}

