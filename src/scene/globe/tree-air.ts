/**
 * The sky of the last planet: deep night, and one wide band of stars that stands up behind the top of the tree. Gold in its middle, blue at its sides, dark clouds of dust in it.
 * `NIGHT` gives the sky without the band and without a texture read, for the melted snow in the bowls. Also the sprinkles that fall instead of snow.
 */
import { BackSide, BufferAttribute, BufferGeometry, Group, Mesh, NormalBlending, Points, ShaderMaterial, SphereGeometry, Vector3, type Camera } from "three";
import { GLOBE_R, type PlaceDef, type Tier } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const NIGHT = /* glsl */ `
/** high: radians over the edge of the planet. */
vec3 nightSky(float high, float party) {
  float h = max(high, 0.); vec3 c = mix(vec3(.034, .042, .160), vec3(.007, .013, .078), smoothstep(.0, .22, h)); c = mix(c, vec3(.004, .006, .036), smoothstep(.12, .70, h));
  return mix(c, c * vec3(1.5, 1.05, 1.0) + vec3(.030, .008, .030) * exp(-h * 3.), party * .7);
}`;

/** The band is a great circle. In the first view it leans over the top, from the lower left to the upper right. */
function bandOf(place: PlaceDef): Vector3 {
  const u = new Vector3(...place.arrive.dir), t = new Vector3(...place.arrive.heading).addScaledVector(u, -u.dot(new Vector3(...place.arrive.heading))).normalize(), right = new Vector3().crossVectors(t, u);
  const w = u.multiplyScalar(Math.cos(0.60)).addScaledVector(t, Math.sin(0.60)); // the star stands so far below the level of the eye
  return right.multiplyScalar(Math.cos(0.72)).addScaledVector(w, -Math.sin(0.72)).addScaledVector(new Vector3().crossVectors(right, w), 0.0).normalize();
}

export function createTreeAir(place: PlaceDef, low: boolean): Group & { release(): void } {
  const group = new Group() as Group & { release(): void }; group.name = "tree air";
  const sky = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: { ...look, uBand: { value: bandOf(place) } }, defines: low ? { PLAIN: 1 } : {}, side: BackSide, transparent: true, depthWrite: false, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NIGHT} uniform vec3 uBand; varying vec3 vW;
      /** One star in some of the cells: size, how many. */
      float starsAt(vec3 rd, float cells, float share, float r) { vec3 p = rd * cells, i = floor(p), o = fract(p) - .5 - (vec3(shHash(i), shHash(i + 11.), shHash(i + 23.)) - .5) * .6; float k = shHash(i + 41.), l = length(o) / r; return step(1. - share, k) * (smoothstep(1., .35, l) + exp(-l * l * .55) * .16) * (.45 + .9 * shHash(i + 57.)) * (.80 + .20 * sin(uTime * (.8 + k * 4.) + k * 900.)); }
      void main() {
        vec3 rd = normalize(vW - cameraPosition), up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float edge = asin(min(${GLOBE_R}. / length(cameraPosition), 1.)), high = acos(clamp(dot(rd, -up), -1., 1.)) - edge, party = partyAt(side * ${GLOBE_R}.);
        vec3 c = nightSky(high, party), e1 = normalize(cross(uBand, vec3(.3, .2, .9))), e2 = cross(uBand, e1); float across = dot(rd, uBand), along = atan(dot(rd, e2), dot(rd, e1)) / 6.28318;
        // Where the angle jumps from -.5 to .5 the card would take its smallest picture, and a thin line shows. So the step comes from the side that does not jump.
        float other = fract(along); vec2 g1 = vec2(dFdx(along), dFdy(along)), g2 = vec2(dFdx(other), dFdy(other)), sx = vec2(abs(g1.x) < abs(g2.x) ? g1.x : g2.x, dFdx(across)), sy = vec2(abs(g1.y) < abs(g2.y) ? g1.y : g2.y, dFdy(across));
        #define BAND(kx, ky, off) textureGrad(uNoise, vec2(along * kx, across * ky) + off, sx * vec2(kx, ky), sy * vec2(kx, ky))
        vec4 a = BAND(3., .55, vec2(0., .2)), b = BAND(9., 1.7, a.rg * vec2(.25, .20)), d1 = BAND(21., 4., vec2(b.g * .3, 0.)); float x = (across + (a.r - .5) * .13) / .23, wide = exp(-x * x), heart = exp(-x * x * 6.), cloud = a.g * .40 + b.r * .40 + d1.g * .30;
        // Dark dust runs along the middle and breaks it into two arms.
        float dust = smoothstep(.46, .66, b.g * .45 + a.b * .35 + d1.r * .30) * exp(-pow((x - .12) * 2.0, 2.)), clear = smoothstep(.02, .22, high);
        vec3 glow = mix(vec3(.010, .050, .150), vec3(.050, .190, .360), smoothstep(.3, .75, cloud)) * wide * (.18 + 1.1 * cloud * cloud) + mix(vec3(.300, .070, .150), vec3(1.05, .56, .22), smoothstep(.42, .72, cloud)) * heart * (.03 + 1.25 * cloud * cloud * cloud); glow *= 1. - .88 * dust; c += glow * clear * 1.05;
        float many1 = wide * (1. - .7 * dust), star = starsAt(rd, 22., .07, .050) * 2.0 + starsAt(rd, 64., .06 + .34 * many1, .11) * .8;
        #ifdef PLAIN
          // On weak devices the dust of small stars is one read of the noise.
          vec4 fine = BAND(83., 14., vec2(0.)); star += smoothstep(.86, .98, fine.r * .6 + fine.g * .5) * 1.1 * (.10 + many1);
        #else
          star += starsAt(rd, 150., .05 + .80 * many1, .26) * .50 * (.25 + many1);
        #endif
        c += mix(vec3(.72, .84, 1.15), vec3(1.15, .92, .70), smoothstep(.3, .8, a.b) * .8) * star * smoothstep(.0, .14, high);
        // A rose breath of the lamps over the edge of the crown.
        c += vec3(.300, .070, .150) * exp(-max(high, 0.) * 15.) * .26 + vec3(.10, .14, .36) * exp(-max(high, 0.) * 34.) * .25;
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.renderOrder = -50; sky.frustumCulled = false; group.add(sky); group.release = () => { sky.geometry.dispose(); sky.material.dispose(); }; return group;
}

/** Sprinkles of sugar fall around the eye, in the six colours of the game. One draw call. */
export function createSprinkles(tier: Tier): { points: Points; update(camera: Camera, dt: number, calm: boolean): void; dispose(): void } {
  const COUNT = tier === "low" ? 150 : tier === "mid" ? 260 : 420, BOX = 20, g = new BufferGeometry(), at = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT); let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < COUNT; i++) { at.set([rnd() * BOX, rnd() * BOX, rnd() * BOX], i * 3); seed[i] = rnd(); } g.setAttribute("position", new BufferAttribute(at, 3)); g.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const fall = new Vector3(), up = new Vector3(), material = new ShaderMaterial({
    uniforms: { ...look, uFall: { value: fall } }, transparent: true, depthWrite: false, blending: NormalBlending,
    vertexShader: `${SHADE} attribute float aSeed; uniform vec3 uFall; varying vec3 vC; varying vec4 vTurn;
      void main() {
        vec3 w = cameraPosition + mod(position + uFall * (.75 + .5 * aSeed) - cameraPosition + ${BOX / 2}., vec3(${BOX}.)) - ${BOX / 2}., u = normalize(w); float t = uTime * (.8 + aSeed) + aSeed * 60.; w += .22 * vec3(sin(t), cos(t * .8), sin(t * .7 + 2.)) * (1. - abs(u)); vec4 v = viewMatrix * vec4(w, 1.); float far = -v.z;
        float k = floor(aSeed * 5.99); vec3 c = k < 1. ? vec3(1., .20, .28) : k < 2. ? vec3(1., .72, .14) : k < 3. ? vec3(.26, .82, .40) : k < 4. ? vec3(.24, .56, 1.) : k < 5. ? vec3(.98, .95, .92) : vec3(.72, .34, .95);
        vC = c * (uSky * .55 + uSunColor * .20 + spotLight(w, u) * .5); float a = t * 1.7, tilt = abs(cos(t * 1.1)); vTurn = vec4(cos(a), sin(a), mix(.30, 1., tilt), smoothstep(1.6, 3.2, far) * smoothstep(${BOX / 2}., ${BOX / 2 - 3}., far) * step(${GLOBE_R - 0.2}, length(w)));
        gl_Position = projectionMatrix * v; gl_PointSize = clamp(projectionMatrix[1][1] * .105 / (uPixel.y * max(far, .1)), 2.5, 46.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vC; varying vec4 vTurn;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; p = vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x); float d = length(vec2(max(abs(p.x) - .66 * vTurn.z, 0.), p.y)) - .27; if (d > 0.) discard;
        float round1 = sqrt(max(0., 1. - pow((d + .27) / .27, 2.))); gl_FragColor = vec4(shadeGrade(vC * (.55 + .60 * round1) + .25 * smoothstep(.86, .98, round1)), smoothstep(.0, -.10, d) * vTurn.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new Points(g, material); points.name = "sprinkles"; points.frustumCulled = false; points.renderOrder = 6;
  return { points, update(camera, dt, calm) { up.copy(camera.position).normalize(); fall.addScaledVector(up, -dt * (calm ? 0.35 : 0.8)); if (fall.lengthSq() > 1e6) fall.set(0, 0, 0); }, dispose() { g.dispose(); material.dispose(); } };
}
