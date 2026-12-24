/**
 * The one look that every material shares: light, fire spots, haze, party, grade and tone curve.
 *
 * There are no light objects in the scene. The sun, the sky fill and the glow of fires are computed here,
 * because on a globe "up" and "sunward" are different at every place, and because real lights are too slow
 * for the weakest tablet.
 *
 *  - Models: make a MeshStandardMaterial (hero, metal, glass) or MeshLambertMaterial (the rest), then call
 *    `finish(material, { ... })` once. Works with instances, batches, skins, vertex colours and normal maps.
 *  - Own shaders: spread `look` into the uniforms, put `SHADE` at the top of the fragment (or vertex) shader,
 *    and end the fragment with
 *        gl_FragColor = shadeBlend(vec4(premultipliedColour, alpha), worldPosition);
 *        #include <tonemapping_fragment>
 *        #include <colorspace_fragment>
 *    Colours are linear light. 1.0 is a sunlit white wall, fire cores go to 4 and more.
 *
 * Only the scene (light.ts, party.ts) writes the values. Everyone else reads them.
 */
import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix3, RepeatWrapping, RGBAFormat,
  ShaderChunk, Texture, Vector2, Vector3, Vector4,
  type Material, type MeshStandardMaterial,
} from "three";

/** Fires and lamps that light their surroundings. Unused ones have power 0. */
export const SPOTS = 6;

const spots = Array.from({ length: SPOTS }, () => new Vector4(0, -9999, 0, 0));
const spotColors = Array.from({ length: SPOTS }, () => new Color(0, 0, 0));

/** The shared values. One object: a change here changes every material. */
export const look = {
  uTime: { value: 0 },
  /** 1 on the vegetable planet: burnt ground that got wet is dark brown earth there (fx/decals.ts). As a black mirror of the noon sky it looked like broken glass. */
  uEarth: { value: 0 },
  /** 1 on a globe: "up" points away from the origin, and the sun stands equally high everywhere. 0: up is +y. */
  uGlobe: { value: 0 },
  /** Toward the sun when uGlobe is 0. On a globe: the side of the ball that is a little brighter. */
  uSun: { value: new Vector3(-0.5, 0.42, 0.75).normalize() },
  /** On a globe the sun light runs around this axis, so no village lies in the night. */
  uAxis: { value: new Vector3(0, 1, 0) },
  /** Height of the sun over the horizon, as a tangent. */
  uRise: { value: 0.5 },
  uSunColor: { value: new Color(3, 2.2, 1.4) },
  uSky: { value: new Color(0.3, 0.4, 0.8) },
  uBounce: { value: new Color(0.3, 0.15, 0.2) },
  /** The same three after the planet is saved. The party front blends from one set to the other. */
  uSunColor2: { value: new Color(3, 2.7, 2.2) },
  uSky2: { value: new Color(0.6, 0.75, 1) },
  uBounce2: { value: new Color(0.4, 0.3, 0.35) },
  /** Rim colour, strength in the material. */
  uRimColor: { value: new Color(0.3, 0.6, 1.4) },
  /** xyz position, w power. A fire of size 3 has about power 9. */
  uSpot: { value: spots },
  uSpotColor: { value: spotColors },
  uHazeColor: { value: new Color(0.05, 0.08, 0.25) },
  /** Haze toward the light. */
  uHazeSun: { value: new Color(0.4, 0.2, 0.15) },
  /** x density per metre, y distance where it starts, z most. */
  uHaze: { value: new Vector3(0.02, 8, 0.8) },
  /** Where the party began, as a unit vector. w: 0 to 1, how far it is over the globe. */
  uParty: { value: new Vector4(0, 1, 0, 0) },
  uShadeTint: { value: new Color(0.94, 0.98, 1.1) },
  uLightTint: { value: new Color(1.04, 1, 0.94) },
  /** x saturation, y contrast, z vignette, w brightness. */
  uGrade: { value: new Vector4(1.08, 1.06, 0.35, 1) },
  /** 1 / size of the drawing in pixels, for the vignette. */
  uPixel: { value: new Vector2(1 / 1280, 1 / 800) },
  /** Four tiling noises, 0 to 1: r soft clouds, g fine clouds, b cells (0 at the middle), a white grains. */
  uNoise: { value: null as unknown as Texture },
  /** Turns world directions into the space of the reflection picture. */
  uEnvTurn: { value: new Matrix3() },
  /** Sea planet: fog that lies on the water. x density per metre, y height of the layer in metres, z radius of the water (a height, where the ground is flat), w 0 off to 1. Only src/scene/globe/sea-beam.ts writes it. */
  uMist: { value: new Vector4(0, 1, 0, 0) }, uMistColor: { value: new Color(0.19, 0.36, 0.52) }, uMistMoon: { value: new Color(0.44, 0.66, 0.82) },
  /** The light of the lighthouse. From: its direction on the ball, w how strongly it lights. To: where it lies, w radius there in radians. Clear: how well it melts the fog. */
  uBeam: { value: new Vector4(0, 1, 0, 0) }, uBeamTo: { value: new Vector4(0, 0, 1, 0.26) }, uBeamClear: { value: 0 },
};

/** Uniforms and functions, for vertex and fragment shaders. Needs `look` in the uniforms. */
export const SHADE = /* glsl */ `
#ifndef SHADE_ONCE
#define SHADE_ONCE
uniform float uTime, uGlobe, uRise;
uniform vec3 uSun, uAxis, uSunColor, uSky, uBounce, uSunColor2, uSky2, uBounce2, uRimColor;
uniform vec4 uSpot[${SPOTS}]; uniform vec3 uSpotColor[${SPOTS}];
uniform vec3 uHazeColor, uHazeSun, uHaze, uShadeTint, uLightTint;
uniform vec4 uParty, uGrade; uniform vec2 uPixel; uniform sampler2D uNoise; uniform mat3 uEnvTurn;

float shHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float shNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(shHash(i), shHash(i + vec3(1,0,0)), f.x), mix(shHash(i + vec3(0,1,0)), shHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(shHash(i + vec3(0,0,1)), shHash(i + vec3(1,0,1)), f.x), mix(shHash(i + vec3(0,1,1)), shHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float shFbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * shNoise(p); p = p * 2.03 + 7.1; a *= .5; } return s / .9375; }

vec3 upAt(vec3 p) { return uGlobe > .5 ? normalize(p) : vec3(0., 1., 0.); }
/** Toward the sun, at a place in the world. */
vec3 sunAt(vec3 p) {
  if (uGlobe < .5) return uSun;
  vec3 u = normalize(p);
  return normalize(cross(uAxis, u) + u * uRise);
}
/** 0 before the party front has passed, 1 behind it. */
float partyAt(vec3 p) {
  if (uParty.w <= 0.) return 0.;
  if (uGlobe < .5) return uParty.w;
  float a = acos(clamp(dot(normalize(p), uParty.xyz), -1., 1.)) / 3.14159;
  return smoothstep(0., .07, uParty.w * 1.1 - a);
}
vec3 sunColorAt(vec3 p, float party) {
  float side = uGlobe > .5 ? .62 + .38 * smoothstep(-.7, .6, dot(normalize(p), uSun)) : 1.;
  return mix(uSunColor, uSunColor2, party) * side;
}
vec3 skyLight(vec3 n, vec3 up, float party) {
  float k = .5 + .5 * dot(n, up);
  return mix(mix(uBounce, uBounce2, party), mix(uSky, uSky2, party), k * k * (3. - 2. * k));
}
/** Glow of the fires and lamps on a surface. Wraps around, because a fire is large. */
vec3 spotLight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${SPOTS}; i++) {
    vec3 v = uSpot[i].xyz - p; float d2 = dot(v, v);
    float wrap = max((dot(n, v) * inversesqrt(d2 + .01) + .35) / 1.35, 0.);
    float far = 1. / (1. + d2 * .35);
    sum += uSpotColor[i] * (uSpot[i].w * wrap * far * smoothstep(420., 40., d2));
  }
  return sum;
}
/** How much of the view is haze between the camera and p. */
float hazeAt(vec3 p) {
  float d = max(distance(p, cameraPosition) - uHaze.y, 0.) * uHaze.x;
  return min(1. - exp(-d), uHaze.z);
}
vec3 hazeColor(vec3 p) {
  float s = max(dot(normalize(p - cameraPosition), uSun), 0.);
  return mix(uHazeColor, uHazeSun, s * s * s * s);
}
uniform vec4 uMist, uBeam, uBeamTo; uniform vec3 uMistColor, uMistMoon; uniform float uBeamClear;
/** The light of the lighthouse, 0 to 1. It runs along the round water from the tower and ends in a wide bright place. */
float beamAt(vec3 p) {
  if (uBeam.w <= 0.) return 0.;
  vec3 u = normalize(p), n = normalize(cross(uBeam.xyz, uBeamTo.xyz)); float reach = acos(clamp(dot(uBeam.xyz, uBeamTo.xyz), -1., 1.)), along = atan(dot(u, cross(n, uBeam.xyz)), dot(u, uBeam.xyz)), k = clamp(along / reach, 0., 1.);
  float half1 = mix(.05, uBeamTo.w * .80, k), fan = smoothstep(half1, half1 * .55, abs(dot(u, n))) * smoothstep(.0, .10, along) * step(along, reach), pool = smoothstep(uBeamTo.w * 1.12, uBeamTo.w * .72, distance(u, uBeamTo.xyz));
  return max(fan, pool);
}
/** Fog that lies on the water, between the eye and p. x how much, y the light of fires in it. */
float mistAt(vec3 p, float beam) {
  vec3 up = upAt(p), to = cameraPosition - p; float high = max((uGlobe > .5 ? length(p) : p.y) - uMist.z, 0.), far = length(to), lift = max(dot(to, up) / far, .10);
  float banks = .62 + .38 * sin(dot(p, vec3(.31, .17, .23)) + 1.7 * sin(dot(p, vec3(-.19, .29, .11)) + uTime * .05) + uTime * .06) + .30 * sin(dot(p, vec3(.52, -.41, .37)) + uTime * .09);
  float way = min(far, uMist.y / lift); return (1. - exp(-uMist.x * way * max(banks, .1) * exp(-high / uMist.y))) * (1. - .94 * beam * uBeamClear) * uMist.w;
}
#ifdef SHADE_FRAGMENT
/** Fire in fog. The glow takes the place of the blue, or the fog would only turn pink. It breathes, as something that burns does. */
vec3 mistGlow(vec3 fog, vec3 warm) { float l = dot(warm, vec3(.6, .3, .1)) * (.86 + .10 * sin(uTime * 2.7) + .06 * sin(uTime * 7.1)), k = 1. - exp(-l * 2.1); return mix(fog, mix(vec3(1.05, .23, .040), vec3(2.0, .72, .13), k * k) * (.35 + .75 * k), smoothstep(.0, .75, k)); }
/** Moonlit fog, the glow of fires in it, and the lighthouse. Does nothing on planets without fog. */
vec3 seaLight(vec3 c, vec3 p) {
  if (uMist.w <= 0.) return c;
  float beam = beamAt(p), m = mistAt(p, beam); vec3 v = normalize(p - cameraPosition), up = upAt(p), s = sunAt(p), flat1 = normalize(s - up * dot(s, up)); float toward = .5 + .5 * dot(v, flat1);
  vec3 warm = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = uSpot[i].xyz - p; warm += uSpotColor[i] * uSpot[i].w / (1. + dot(q, q) * .22); }
  c *= 1. + beam * uBeam.w * vec3(1.55, 1.30, .85);
  return mix(c, mistGlow(mix(uMistColor, uMistMoon, pow(toward, 6.)), warm * .11) + vec3(.55, .42, .20) * beam * uBeam.w, m);
}
vec3 shadeGrade(vec3 c) {
  c *= uGrade.w;
  float l = dot(c, vec3(.25, .5, .25));
  c *= mix(uShadeTint, uLightTint, smoothstep(0., .5, l));
  c = max(mix(vec3(l), c, uGrade.x), 0.);
  c = .18 * pow(c / .18, vec3(uGrade.y));
  vec2 v = gl_FragCoord.xy * uPixel - .5;
  return c * (1. - uGrade.z * smoothstep(.12, .62, dot(v, v) * 1.25));
}
/** Haze and grade for a covering surface. */
vec3 shadeFinish(vec3 c, vec3 p) { return shadeGrade(mix(seaLight(c, p), hazeColor(p), hazeAt(p))); }
/** The same for see-through things. Colour is premultiplied. Alpha 0 with colour is pure light. */
vec4 shadeBlend(vec4 c, vec3 p) {
  if (uMist.w > 0.) { float m = mistAt(p, beamAt(p)); c.rgb = mix(c.rgb, uMistColor * c.a, m); }
  float h = hazeAt(p);
  return vec4(shadeGrade(c.rgb * (1. - h) + hazeColor(p) * h * c.a), c.a);
}
#endif
#endif
`;

/** The tone curve. Used inside materials when they draw to the screen, and by the last pass when there is one. */
export const TONE = /* glsl */ `
vec3 filmCurve(vec3 c) {
  c *= .86;
  vec3 a = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  // A part of the brightness goes in one step for all channels, so that pink and orange keep their hue.
  float l = max(c.r, max(c.g, c.b)), t = (l * (2.51 * l + .03)) / (l * (2.43 * l + .59) + .14);
  return clamp(mix(a, c * (t / max(l, 1e-4)), .3), 0., 1.);
}`;
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `${TONE}\nvec3 CustomToneMapping( vec3 color ) { return filmCurve(toneMappingExposure * color); }`,
);

export type Finish = {
  /** Light on the edge. 0.8 hero, 0.4 things that matter, 0 scenery. */
  rim?: number;
  /** Lets the sun shine through thin parts: leaves, cloth. 0 to 1. */
  thin?: number;
  /** Snow gathers on faces that look up when the party has passed. 0 to 1. */
  snow?: number;
  /** Clear lacquer over the colour, for glass balls and paint: mirrors the sky and the fires without taking on the colour. 0 to 1. Standard materials only. */
  coat?: number;
  /** Reflects this place's sky. Default: on for MeshStandardMaterial and MeshPhysicalMaterial. */
  env?: boolean;
  /** Plants bend in the wind. Metres of sway at 1 metre of height (object y). */
  sway?: number;
  /**
   * More changes to the shader, after the shared ones. Give a `name` too, or the wrong program is reused.
   * In the fragment shader `vW` is the world position, `vParty` 0 to 1.
   */
  extra?: { name: string; change(shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void };
};

/** Weak devices light fires per vertex. Set once by the scene, before materials are made. */
let spotsPerVertex = false;
export function setShadeDetail(perVertex: boolean) { spotsPerVertex = perVertex; }

const mirrors = new Set<MeshStandardMaterial>();
let envNow: Texture | null = null;
/** The scene gives the sky picture of the current place to all shiny materials. */
export function setEnv(env: Texture | null) {
  envNow = env;
  for (const m of mirrors) { if (!m.envMap !== !env) m.needsUpdate = true; m.envMap = env; }
}

/** Gives a built-in material the shared light, haze and grade. Call once per material. */
export function finish<T extends Material>(material: T, options: Finish = {}): T {
  const { rim = 0, thin = 0, snow = 0, sway = 0, coat = 0, extra } = options;
  const standard = "isMeshStandardMaterial" in material;
  if (options.env ?? standard) {
    const m = material as unknown as MeshStandardMaterial;
    mirrors.add(m); m.envMap = envNow;
    material.addEventListener("dispose", () => mirrors.delete(m));
  }
  material.dithering = true;
  const perVertex = spotsPerVertex;
  material.customProgramCacheKey = () => `finish ${perVertex} ${rim > 0} ${thin > 0} ${snow > 0} ${sway > 0} ${coat} ${extra?.name ?? ""}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, { uFinish: { value: new Vector4(rim, thin, snow, sway) } });
    const varyings = `varying vec3 vW, vSun, vSunC; varying float vParty; ${perVertex ? "varying vec3 vSpot;" : ""}\nuniform vec4 uFinish;\n`;
    s.vertexShader = s.vertexShader
      .replace("void main() {", `${varyings}${SHADE}\nvoid main() {`)
      .replace("#include <project_vertex>", `
        ${sway > 0 ? `{
          mat4 place = modelMatrix;
          #ifdef USE_INSTANCING
            place = modelMatrix * instanceMatrix;
          #endif
          float phase = dot(place[3].xyz, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
          transformed.xz += uFinish.w * h * h / (h + 1.) * vec2(sin(uTime * 1.3 + phase + transformed.x * .8), .6 * sin(uTime * 1.7 + phase * 1.3 + transformed.z));
        }` : ""}
        #include <project_vertex>
        vec4 wp = vec4(transformed, 1.);
        #ifdef USE_BATCHING
          wp = batchingMatrix * wp;
        #endif
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vW = (modelMatrix * wp).xyz;
        vSun = sunAt(vW); vParty = partyAt(vW); vSunC = sunColorAt(vW, vParty);
        ${perVertex ? "vSpot = spotLight(vW, transformNormalByInverseViewMatrix(transformedNormal, viewMatrix));" : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", `#define SHADE_FRAGMENT\n${varyings}${SHADE}\nvoid main() {`)
      // One sun for everything, without light objects.
      .replace("#include <lights_fragment_begin>", `
        vec3 wN = transformNormalByInverseViewMatrix(normal, viewMatrix), wUp = upAt(vW);
        ${snow > 0 ? `{
          float lie = smoothstep(.5, .85, dot(wN, wUp) + .45 * (texture2D(uNoise, vW.xz * .13 + vW.y * .07).g - .5)) * vParty * uFinish.z;
          material.diffuseColor = mix(material.diffuseColor, vec3(.82, .87, .95), lie);
          #ifdef STANDARD
            material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
          #endif
        }` : ""}
        #include <lights_fragment_begin>
        directLight.direction = normalize((viewMatrix * vec4(vSun, 0.)).xyz);
        directLight.color = vSunC; directLight.visible = true;
        #ifdef STANDARD
          material.multiScatteringCompensation = vec3(1.);
        #endif
        RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        irradiance = skyLight(wN, wUp, vParty) * PI;
        vec3 glow = ${perVertex ? "vSpot" : "spotLight(vW, wN)"};
        reflectedLight.directDiffuse += glow * material.diffuseColor;
        #ifdef STANDARD
          reflectedLight.directSpecular += glow * material.specularColorBlended * (.6 - .4 * material.roughness);
        #endif
        ${thin > 0 ? `reflectedLight.directDiffuse += material.diffuseColor * vSunC * uFinish.y * (.12 + pow(max(dot(normalize(cameraPosition - vW), -normalize(vSun + wN * .2)), 0.), 4.)) * RECIPROCAL_PI * 3.;` : ""}`)
      .replace("#include <lights_fragment_maps>", `
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
        {
          vec3 r = normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, pow4(material.roughness)));
          r = envMapRotation * (uEnvTurn * transformDirectionByInverseViewMatrix(r, viewMatrix));
          radiance += textureLod(envMap, r, roughnessToMip(material.roughness)).rgb * envMapIntensity;
          // Fires are not in the painted sky: does the mirrored view pass close by one?
          {
            vec3 m = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix), seen = vec3(0.); float tight = mix(1.6, .12, sqrt(material.roughness));
            for (int i = 0; i < 4; i++) { vec3 q = uSpot[i].xyz - vW; float along = dot(m, q); if (along <= 0.) continue; float d2 = dot(q, q) - along * along, wide = 1. + along * .05; seen += uSpotColor[i] * min(uSpot[i].w, 9.) * exp(-d2 * tight / wide) * .55; }
            radiance += seen * (1. - material.roughness);
            ${coat > 0 ? `float facing = 1. - max(dot(geometryNormal, geometryViewDir), 0.), glass = (${coat.toFixed(2)}) * (.16 + .84 * facing * facing * facing);
            reflectedLight.indirectSpecular += (textureLod(envMap, r, 0.).rgb * 1.6 + seen) * glass;` : ""}
          }
          #ifdef USE_CLEARCOAT
            r = envMapRotation * (uEnvTurn * transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix));
            clearcoatRadiance += textureLod(envMap, r, roughnessToMip(material.clearcoatRoughness)).rgb * envMapIntensity;
          #endif
        }
        #endif`)
      .replace("#include <tonemapping_fragment>", `
        ${rim > 0 ? `{
          float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          gl_FragColor.rgb += uRimColor * uFinish.x * edge * clamp(dot(wN, wUp) * .6 + .5, 0., 1.);
        }` : ""}
        gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);
        #include <tonemapping_fragment>`);
    extra?.change(s as never);
  };
  return material;
}

/** Four tiling noises in one small picture, made once and shared by all shaders. */
export function makeNoise(size = 256): DataTexture {
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const layer = (cells: number, octaves: number) => {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells, gy = (y / size) * cells, ix = gx | 0, iy = gy | 0;
        let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const jx = (ix + 1) % cells, jy = (iy + 1) % cells;
        out[y * size + x] += amp * ((grid[iy * cells + ix] * (1 - fx) + grid[iy * cells + jx] * fx) * (1 - fy)
          + (grid[jy * cells + ix] * (1 - fx) + grid[jy * cells + jx] * fx) * fy);
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return out.map((v) => (v - lo) / (hi - lo));
  };
  const cells = 12, px = Float32Array.from({ length: cells * cells }, rnd), py = Float32Array.from({ length: cells * cells }, rnd);
  const soft = layer(4, 4), fine = layer(16, 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, gx = (x / size) * cells, gy = (y / size) * cells, ix = gx | 0, iy = gy | 0;
    let near = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const c = ((iy + b + cells) % cells) * cells + ((ix + a + cells) % cells);
      const dx = ix + a + px[c] - gx, dy = iy + b + py[c] - gy;
      near = Math.min(near, dx * dx + dy * dy);
    }
    data[i * 4] = soft[i] * 255; data[i * 4 + 1] = fine[i] * 255;
    data[i * 4 + 2] = Math.min(1, Math.sqrt(near)) * 255; data[i * 4 + 3] = rnd() * 255;
  }
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
look.uNoise.value = makeNoise();

