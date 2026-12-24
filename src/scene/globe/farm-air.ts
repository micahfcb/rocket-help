/**
 * The sky of the vegetable planet: clear noon. Pale at the edge of the ground, deep blue above, and a few big white clouds with flat feet.
 * `NOON` gives the blue for any direction without a texture read, so that ponds and wet leaves mirror the same sky.
 */
import { AddEquation, BackSide, CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { GLOBE_R } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";

export const NOON = /* glsl */ `
/** high: radians over the edge of the planet. */
vec3 noonSky(float high, float party) {
  float h = max(high, 0.); vec3 c = mix(vec3(.36, .64, .86), vec3(.085, .335, .800), smoothstep(.0, .22, h)); c = mix(c, vec3(.022, .135, .520), smoothstep(.16, .70, h)); c = mix(c, vec3(.008, .055, .290), smoothstep(.6, 1.4, h));
  return mix(c, c * vec3(1.25, .95, .85), party * .4);
}`;
/** Direction, width and height in metres of each cloud, on a ball far outside. */
const CLOUDS = 11, FAR = GLOBE_R * 4.4;

/** `flat`: no ball below, but a wide field at this height. The clouds stand low over its edge. */
export function createNoonAir(flat?: number): Group & { release(): void } {
  const group = new Group() as Group & { release(): void }; group.name = "noon air";
  const field = flat === undefined ? {} : { FIELD: 1 } as Record<string, number>, sky = new Mesh(new SphereGeometry(GLOBE_R * 5, 24, 16), new ShaderMaterial({
    uniforms: look, side: BackSide, transparent: true, depthWrite: false, dithering: true, defines: field,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NOON} varying vec3 vW;
      void main() {
        vec3 rd = normalize(vW - cameraPosition);
        #ifdef FIELD
          float high = asin(clamp(rd.y, -1., 1.)) * 2.6 + .02, party = 0.;
        #else
          vec3 up = normalize(cameraPosition), side = normalize(cameraPosition - rd * dot(cameraPosition, rd)); float edge = asin(min(${GLOBE_R}. / length(cameraPosition), 1.)), high = acos(clamp(dot(rd, -up), -1., 1.)) - edge, party = partyAt(side * ${GLOBE_R}.);
        #endif
        vec3 c = noonSky(high, party); float s = max(dot(rd, sunAt(cameraPosition)), 0.); c += vec3(1., .93, .78) * (pow(s, 6.) * .10 + pow(s, 60.) * .25 + smoothstep(.9988, .9994, s) * 2.);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); sky.renderOrder = -50;
  const shape = new PlaneGeometry(2, 1).translate(0, 0.5, 0), about = new InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4);
  const clouds = new InstancedMesh(shape, new ShaderMaterial({
    defines: field, uniforms: look, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    // Each cloud stands upright for the eye, with its feet toward the ground, and sails slowly.
    vertexShader: `${SHADE}
      #ifdef FIELD
        #define UP_THERE vec3(0., 1., 0.)
      #else
        #define UP_THERE normalize(cameraPosition)
      #endif
      attribute vec4 aAbout; varying vec2 vQ; varying vec4 vK; varying vec3 vL, vW;
      void main() {
        vec3 d = normalize(instanceMatrix[3].xyz); float turn = uTime * .0025; d.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d.xz; vec3 at = d * ${FAR.toFixed(1)}, ray = normalize(at - cameraPosition), eyeUp = UP_THERE, side = normalize(cross(ray, eyeUp)), rise = cross(side, ray);
        vW = at + side * position.x * aAbout.x + rise * position.y * aAbout.y; vQ = vec2(position.x * aAbout.x / aAbout.y, position.y); vK = aAbout; vec3 sun = sunAt(cameraPosition); vL = vec3(dot(sun, side), dot(sun, rise), dot(sun, -ray)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    // One heap of round puffs: large in the middle, small at the ends. The sum of their fronts gives the light.
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} ${NOON} varying vec2 vQ; varying vec4 vK; varying vec3 vL, vW;
      float h1(float n) { return fract(sin(n * 12.9898 + vK.z * 37.) * 4375.5453); }
      void main() {
        float wide = vK.x / vK.y * .80; vec4 a = texture2D(uNoise, vQ * .19 + vK.z), b = texture2D(uNoise, vQ * .55 + vK.z * 3.); vec2 q = vQ + (a.rg - .5) * .20 + (b.rg - .5) * .075; float clear = 1., sum = 0.; vec3 n = vec3(0.);
        for (int i = 0; i < 9; i++) {
          float x = (float(i) + .5) / 4.5 - 1., r = mix(.34, .15, abs(x)) * (.75 + .55 * h1(float(i))), y = .14 + r * .55 + (1. - x * x) * .34 * h1(float(i) + 40.) + (i == 4 ? .10 : 0.);
          vec2 d = (q - vec2(x * wide, y)) / r; float l = length(d), body = smoothstep(1.02, .84, l); if (l > 1.1) continue; float z = sqrt(max(0., 1. - min(l * l, 1.))), w = body * exp(4. * z * (.6 + .6 * h1(float(i) + 9.))); clear *= 1. - body; n += w * vec3(d, z); sum += w;
        }
        // Flat feet.
        float alpha = (1. - clear) * smoothstep(.10, .17, q.y + (b.b - .5) * .05); if (alpha < .004) discard; n = normalize(n / max(sum, 1e-3) + vec3((b.rg - .5) * .9, .2));
        float lit = clamp(dot(n, vL) * .6 + .45, 0., 1.), low = smoothstep(.12, .62, q.y); vec3 c = mix(vec3(.36, .50, .70), vec3(.98, .97, .94), lit * mix(.55, 1., low)) ; c = mix(c, noonSky(.02, 0.), .16 + .25 * (1. - low));
        gl_FragColor = vec4(shadeGrade(c), alpha * .97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  }), CLOUDS);
  const v = new Vector3(), m = clouds.matrix.clone();
  for (let i = 0; i < CLOUDS; i++) { const y = 1 - (2 * i + 1) / CLOUDS, r = Math.sqrt(1 - y * y), t = i * 2.399963 + 1.1; v.set(Math.cos(t) * r, y, Math.sin(t) * r); if (flat !== undefined) { const a = -1.571 + ((i + 0.5) / CLOUDS - 0.5) * 1.9; v.set(Math.cos(a), 0.02 + 0.07 * ((i * 0.618) % 1), Math.sin(a)).normalize(); } m.makeTranslation(v.x, v.y, v.z); clouds.setMatrixAt(i, m); const size = (13 + 9 * ((i * 0.618) % 1)) * (flat === undefined ? 1 : i % 3 ? 0.30 : 0.52); about.setXYZW(i, size * 1.25, size, 0.13 + i * 0.37, 0); }
  shape.setAttribute("aAbout", about); clouds.frustumCulled = false; clouds.renderOrder = -49; group.add(sky, clouds);
  group.release = () => { sky.geometry.dispose(); sky.material.dispose(); shape.dispose(); (clouds.material as ShaderMaterial).dispose(); clouds.dispose(); }; return group;
}
