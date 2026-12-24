/** The ground and the lakes while playing: two reads of the painted cubes, light, fire glow, scorch, party. */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, Vector3, Vector4, type Texture } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { groundHeight, LAKE_LEVEL } from "../../sim/ground.ts";
import { norm } from "../../sim/math.ts";
import { look, SHADE } from "../shade.ts";
import { styleOf } from "../styles.ts";
import { PEARL } from "./green-air.ts";
import { RELIEF, type Painted } from "./paint.ts";

export const SCORCHES = 6;
export const groundUniforms = {
  uColour: { value: null as Texture | null }, uRelief: { value: null as Texture | null },
  /** xyz direction, w radius in metres. Burnt ground stays after the fire and heals with the party. */
  uScorch: { value: Array.from({ length: SCORCHES }, () => new Vector4(0, 1, 0, 0)) },
  /** Where each patch ends. A fire that crept leaves a trail between the two. */
  uScorchTo: { value: Array.from({ length: SCORCHES }, () => new Vector4(0, 1, 0, 0)) },
  /** The ground heals after the boss: xyz where the rocket lands, w metres that the front has gone. -1 before. */
  uHeal: { value: new Vector4(0, 1, 0, -1) },
  /** What grows at the front: new grass, snow or sand. w its strength. */
  uFresh: { value: new Vector4(1, 1, 1, 0) },
  /** The rocket as two balls, for its shadow. */
  uBall: { value: [new Vector4(0, -999, 0, 0.1), new Vector4(0, -999, 0, 0.1)] },
};

/** Shared with grass and other things that stand on the ground. */
export const GROUND_LIGHT = /* glsl */ `
uniform vec4 uBall[2], uHeal, uFresh; uniform vec4 uScorch[${SCORCHES}], uScorchTo[${SCORCHES}];
/** Soft shadow of the rocket, cast along the sun. */
float rocketShade(vec3 p, vec3 sun) {
  float lit = 1.;
  for (int i = 0; i < 2; i++) {
    vec3 v = uBall[i].xyz - p; float a = dot(v, sun), r = uBall[i].w;
    float off = sqrt(max(dot(v, v) - a * a, 0.)) / r, soft = .18 + .1 * max(a, 0.) / r;
    if (a > 0.) lit = min(lit, smoothstep(1. - soft, 1. + soft, off));
  }
  return lit;
}
/** The meadow is only pink in the sun. Its shade is a dusty violet, so that fire stays the strongest colour. */
vec3 meadowShade(vec3 c, float lit) { float l = dot(c, vec3(.3, .5, .2)); float meadow = smoothstep(-.02, .04, c.b - c.g); vec3 sunny = max(mix(vec3(l), c, 1.1), 0.);
  return mix(mix(c, mix(vec3(l), c, .42) * vec3(.84, .92, 1.22), meadow), mix(c, sunny, meadow), smoothstep(.10, .62, lit)); }
/** Metres that the healing front is past this point. It runs in tongues. */
float healPast(vec3 u, float n) {
  float wave = sin(dot(u, vec3(17., 11., -13.))) * .8 + sin(dot(u, vec3(-29., 23., 31.))) * .45;
  return uHeal.w - acos(clamp(dot(u, uHeal.xyz), -1., 1.)) * ${GLOBE_R}. + wave + (n - .5) * 1.6;
}
/** x burnt, y glowing. */
vec2 scorchAt(vec3 u, float n) {
  vec2 s = vec2(0.); float gone = uHeal.w < 0. ? 0. : smoothstep(0., 1.1, healPast(u, n)); if (gone >= 1.) return s;
  for (int i = 0; i < ${SCORCHES}; i++) {
    float r = uScorch[i].w; if (r <= 0.) continue;
    vec3 a = uScorch[i].xyz, b = uScorchTo[i].xyz - a; float d = distance(u, a + b * clamp(dot(u - a, b) / max(dot(b, b), 1e-6), 0., 1.)) * ${GLOBE_R}. / r + (n - .5) * .55;
    s.x = max(s.x, 1. - smoothstep(.62, 1.05, d)); s.y = max(s.y, smoothstep(1.02, .8, d) * smoothstep(.3, .75, d));
  }
  return s * (1. - gone);
}
#ifdef SHADE_FRAGMENT
/** The ground with the bright front of new grass, snow or sand on it. All that comes after this text and calls shadeFinish gets it. */
vec3 healFinish(vec3 c, vec3 p) {
  if (uHeal.w >= 0. && uFresh.w > 0.) {
    vec3 u = normalize(p); vec4 grain = texture2D(uNoise, u.xy * 3. + u.z), fine = texture2D(uNoise, (u.xy + u.z * vec2(.7, -.6)) * 11.); float past = healPast(u, grain.r);
    // A thin bright line in front, and behind it tufts that melt into the ground.
    float line = smoothstep(-.25, .05, past) * smoothstep(.75, .1, past), tufts = smoothstep(.0, .5, past) * smoothstep(3.4, .4, past) * smoothstep(.38, .66, fine.g * .7 + grain.g * .4 + .12 * smoothstep(2., .3, past));
    c = mix(c, uFresh.rgb * (.30 + dot(c, vec3(.45))) * (.65 + .7 * fine.r), max(line * .85, tufts * .75) * uFresh.w);
  }
  return shadeFinish(c, p);
}
#define shadeFinish healFinish
#endif
`;

export function groundMaterial(painted: Painted): ShaderMaterial {
  groundUniforms.uColour.value = painted.colour.texture; groundUniforms.uRelief.value = painted.relief.texture;
  return new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms }, dithering: true,
    vertexShader: `${SHADE} varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vUv = uv; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${RELIEF}
      uniform samplerCube uColour, uRelief; varying vec3 vW, vSun, vSunC; varying vec2 vUv; varying float vParty;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW);
        vec4 paint = textureCube(uColour, u), form = textureCube(uRelief, u);
        vec3 n = reliefNormal(form, u);
        // Fine grain. It ends softly at the edges of the cube, where the next side begins.
        vec2 rim = smoothstep(.5, .46, abs(vUv - .5)); vec4 grain = mix(vec4(.5), texture2D(uNoise, vUv * 11.), rim.x * rim.y);
        vec3 c = paint.rgb * (.80 + .4 * grain.g);
        vec2 burnt = scorchAt(u, form.b * .7 + grain.r * .3) * (1. - vParty); n = normalize(mix(n, u, burnt.x * .6));
        c = mix(c, vec3(.022, .017, .02) * (.6 + grain.g), burnt.x * .93);
        float snow = vParty * smoothstep(.42, .66, form.b * .8 + grain.r * .2 + (dot(n, u) - .9) * .8);
        c = mix(c * (1. + .25 * vParty), vec3(.74, .80, .92), snow * .82);
        vec3 sun = normalize(vSun);
        float lit = max(dot(n, sun), 0.) * paint.a * rocketShade(vW, sun);
        c = meadowShade(c, lit * (1. - snow * .6));
        // Burnt ground that got wet is darker and shines like oil.
        float puddle = burnt.x * smoothstep(.55, .7, form.b * .5 + grain.r * .5), gleam = puddle * pow(max(dot(reflect(-view, normalize(mix(n, u, .8))), sun), 0.), 40.);
        c *= 1. - .5 * puddle;
        vec3 light = vSunC * lit * .32 + skyLight(n, u, vParty) * form.a + spotLight(vW, n) * mix(.55, 1., form.a);
        // Short grass catches light at its tips, seen from the side.
        float fuzz = pow(1. - max(dot(n, view), 0.), 3.) * (1. - burnt.x);
        c = c * light + c * fuzz * (vSunC * paint.a * .16 + skyLight(u, u, vParty) * .5);
        c += vSunC * gleam * .10 + spotLight(vW, u) * puddle * .02;
        // Embers in the cracks of burnt ground, only while a fire feeds them.
        float ember = burnt.y * smoothstep(.80, .97, 1. - abs(grain.g - .5) * 2.) * smoothstep(.35, .7, form.b) * (.6 + .4 * sin(uTime * 3. + grain.r * 20.));
        c += vec3(1.8, .32, .04) * ember * min(dot(spotLight(vW, n), vec3(.5)), 1.6);
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** A lake: a cap of a ball at the water level. Depth is known at every point of the mesh, so foam and colour are free. */
export function lakeShape(place: PlaceDef, lake: { dir: Dir; angle: number }): BufferGeometry {
  const reach = lake.angle * 1.22, rings = 9, around = 56;
  const up = new Vector3(...lake.dir), e = new Vector3(0, 1, 0).cross(up).normalize(), f = up.clone().cross(e);
  const position: number[] = [], depth: number[] = [], index: number[] = [], v = new Vector3();
  for (let r = 0; r <= rings; r++) for (let a = 0; a < around; a++) {
    const t = Math.sin((r / rings) * Math.PI / 2) * Math.tan(reach), w = (a / around) * Math.PI * 2;
    v.copy(up).addScaledVector(e, Math.cos(w) * t).addScaledVector(f, Math.sin(w) * t).normalize();
    depth.push(LAKE_LEVEL - groundHeight(place, norm([v.x, v.y, v.z])));
    v.multiplyScalar(GLOBE_R + LAKE_LEVEL).toArray(position, position.length);
    if (r < rings) { const i = r * around + a, j = r * around + ((a + 1) % around); index.push(i, i + around, j, j, i + around, j + around); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setAttribute("aDepth", new BufferAttribute(new Float32Array(depth), 1));
  g.setIndex(index); g.computeBoundingSphere(); return g;
}

export function createLakes(place: PlaceDef, sky: Texture, skyTurn: { value: unknown }): Group {
  const group = new Group(), wet = !!styleOf(place).wet;
  const material = new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, uSkyMap: { value: sky }, uTurn: skyTurn, uShallow: { value: new Color(place.sleeper ? "#8ff0e0" : wet ? "#6fb8a0" : "#4fd0d8") }, uDepth: { value: new Color(place.sleeper ? "#12a8a0" : wet ? "#1a5a58" : "#0d3f78") }, uSpring: { value: place.sleeper ? 1 : 0 } },
    transparent: true, depthWrite: false, dithering: true,
    vertexShader: `${SHADE} attribute float aDepth; varying vec3 vW, vSun, vSunC; varying float vDepth, vParty;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vDepth = aDepth; vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${GROUND_LIGHT} ${wet ? PEARL : ""}
      uniform samplerCube uSkyMap, uColour; uniform mat3 uTurn; uniform vec3 uShallow, uDepth; uniform float uSpring; varying vec3 vW, vSun, vSunC; varying float vDepth, vParty;
      void main() {
        vec3 u = normalize(vW), view = normalize(cameraPosition - vW), e = normalize(cross(vec3(0., 1., .01), u)), f = cross(u, e);
        vec2 q = vec2(atan(vW.x, vW.z) * 15., vW.y);
        vec4 a = texture2D(uNoise, q * .10 + uTime * vec2(.012, .007)), b = texture2D(uNoise, q * .23 - uTime * vec2(.011, .016));
        vec2 slope = vec2(a.g + b.r - 1., a.r + b.g - 1.) * .32;
        vec3 n = normalize(u + e * slope.x + f * slope.y);
        float depth = vDepth + (a.g - .5) * .12;
        float fres = .03 + .97 * pow(1. - max(dot(n, view), 0.), 4.);
        vec3 r = reflect(-view, n), sun = normalize(vSun), up = u;
        r += up * max(-dot(r, up), 0.) * 1.2;
        vec3 mirror = ${wet ? "pearlSky(r, u, sun, asin(clamp(dot(r, u), 0., 1.)) * .8, smoothstep(.38, .68, b.r), vParty); fres = max(fres, .30 + .5 * fres)" : "min(textureCube(uSkyMap, uTurn * r).rgb * .7, vec3(.22, .26, .34)) + skyLight(r, u, vParty) * .32"};
        vec3 body = mix(uShallow, uDepth, smoothstep(0., .75, depth));
        float shade = mix(.4, 1., textureCube(uColour, u).a) * rocketShade(vW, sun);
        vec3 c = body * (vSunC * .16 * shade + skyLight(u, u, vParty) * .75) + spotLight(vW, n) * body * .6;
        // The hot spring keeps its turquoise under the violet sky of the party, as if lamps burned in it.
        c = mix(c, body * vec3(.30, .52, .46), uSpring * vParty * .85);
        c = mix(c, mirror, fres);
        // Sun and fires as broken streaks.
        vec4 fine = texture2D(uNoise, q * .9 + uTime * vec2(.03, -.02));
        c += vSunC * pow(max(dot(r, sun), 0.), 420.) * smoothstep(.45, .7, fine.g) * 2.2 * shade;
        for (int i = 0; i < 3; i++) { vec3 l = normalize(uSpot[i].xyz + up * 1.2 - vW); c += uSpotColor[i] * pow(max(dot(normalize(r), l), 0.), 26.) * min(uSpot[i].w, 14.) * .13; }
        // Foam: a thin line at the shore and one that comes and goes.
        float wave = depth + .05 * sin(uTime * .9 + a.r * 9.);
        float foam = smoothstep(.10, .02, wave) + .55 * smoothstep(.035, .0, abs(wave - .20 - .05 * sin(uTime * .5))) * smoothstep(.35, .6, b.g);
        c = mix(c, vec3(.8, .9, 1.) * (vSunC * .22 * shade + skyLight(u, u, vParty)), clamp(foam, 0., 1.) * .75);
        float alpha = smoothstep(-.02, .05, depth) * mix(.55, .97, smoothstep(0., .5, depth));
        alpha = max(alpha, fres * smoothstep(0., .05, depth));
        gl_FragColor = vec4(shadeFinish(c, vW), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  for (const l of place.lakes) if (!l.frozen) { const m = new Mesh(lakeShape(place, l), material); m.renderOrder = 1; group.add(m); }
  return group;
}
