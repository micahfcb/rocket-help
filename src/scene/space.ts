/**
 * Space: a designed nebula with stars in depth and thin dust.
 *
 * The nebula is painted once per place into a cube picture by an expensive shader. While playing it costs one
 * texture read. The same picture, together with the ground and the sun, becomes the reflections (`env`).
 */
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CubeCamera, Euler, Group, LinearFilter,
  Mesh, Matrix3, Matrix4, PMREMGenerator, Points, Scene, ShaderMaterial, SRGBColorSpace,
  UnsignedByteType, Vector3, WebGLCubeRenderTarget, type WebGLRenderer, type WebGLRenderTarget,
} from "three";
import type { Tier } from "../contract.ts";
import { look, SHADE } from "./shade.ts";

const BAKE_VERTEX = "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/**
 * Composition, in the directions of the picture: a river of cloud runs from the lower left over the middle to the
 * upper right. Its heart is ice blue. One violet arm leaves it. Dark dust lies in front. Everything else is calm.
 */
const NEBULA = /* glsl */ `
#define SHADE_FRAGMENT
${SHADE}
varying vec3 vD;
uniform vec3 uDeep, uCool, uIce, uViolet, uRose;
float fbm6(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * shNoise(p); p = p * 2.07 + vec3(3.1, 7.7, 1.9); a *= .52; } return s; }
float ridge(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { float n = 1. - abs(shNoise(p) * 2. - 1.); s += a * n * n; p = p * 2.1 + 5.3; a *= .5; } return s; }
float cloud(vec3 d, vec3 river, float wide) {
  vec3 w = vec3(fbm6(d * 1.7 + 3.), fbm6(d * 1.7 + 11.), fbm6(d * 1.7 + 23.)) - .5;
  vec3 q = d + w * .75;
  float band = dot(normalize(q), river) / wide;
  return exp(-band * band) * smoothstep(.22, .82, fbm6(q * 2.6));
}
vec3 ball(vec3 c, vec3 d, vec3 at, float size, vec3 light, vec3 tint, float air) {
  float a = acos(clamp(dot(d, at), -1., 1.)) / size;
  vec3 halo = tint * air * exp(-max(a - 1., 0.) * 9.) * smoothstep(.75, 1.05, a) * (.25 + .75 * max(dot(normalize(d - at), light), 0.));
  if (a < 1.) {
    vec3 side = normalize(d - at * dot(d, at) + 1e-5);
    vec3 n = normalize(side * a - at * sqrt(1. - a * a));
    float lit = smoothstep(-.12, .8, dot(n, light));
    float marks = .55 + .6 * fbm6(n * 3. + 4.) - .25 * smoothstep(.4, .6, shNoise(n * vec3(2., 9., 2.)));
    c = mix(tint * marks * (lit * 1.1 + .012) + tint * pow(1. - max(dot(n, -at), 0.), 4.) * lit * .5, c, smoothstep(.985, 1., a));
  }
  return c + halo;
}
void main() {
  vec3 d = normalize(vD);
  vec3 river = normalize(vec3(-.42, .80, .30)), arm = normalize(vec3(.72, .50, -.34));
  vec3 light = normalize(vec3(-.5, .62, .35));
  float a = cloud(d, river, .34), a2 = cloud(normalize(d + light * .05), river, .34);
  float b = cloud(d.yzx, arm.yzx, .24), b2 = cloud(normalize(d + light * .05).yzx, arm.yzx, .24);
  float shine = clamp((a - a2) * 5. + .5, 0., 1.6), shineB = clamp((b - b2) * 5. + .5, 0., 1.6);
  // Long calm gradients first.
  float far = exp(-pow(dot(d, river) / .75, 2.));
  vec3 c = uDeep * (.95 + .8 * far) + uCool * .035 * far;
  c += uViolet * b * (.25 + shineB * .8);
  c += mix(uCool, uIce, smoothstep(.35, 1.1, a * shine)) * a * (.22 + shine * .95);
  // Bright knots deep in the river, and thin threads along it.
  float knot = pow(smoothstep(.45, 1., a), 2.) * smoothstep(.5, .8, fbm6(d * 5. + 9.));
  c += uIce * knot * 1.2;
  c += uIce * pow(ridge(d * 3.2 + fbm6(d * 2.) * 1.4), 5.) * (a * 1.5 + b * .7) * .55;
  c += uRose * pow(smoothstep(.35, .95, b), 2.) * .5;
  // Dust in front, darker than the sky behind it, with a lit edge.
  float dust = smoothstep(.44, .84, fbm6(d * 2.9 + vec3(31., 4., 8.))) * smoothstep(.0, .6, far);
  c *= 1. - .78 * dust;
  c = ball(c, d, normalize(vec3(-.80, .05, -.60)), .085, light, vec3(.36, .62, .95), .5);
  c = ball(c, d, normalize(vec3(.70, .47, -.54)), .034, light, vec3(.95, .55, .26), .3);
  c = ball(c, d, normalize(vec3(.30, -.45, .84)), .06, light, vec3(.42, .75, .45), .4);
  c += (shHash(d * 917.) - .5) * .004;
  gl_FragColor = vec4(max(c, 0.), 1.);
}`;

/** Colours of the painted sky, from empty space to the brightest knots. */
export type SkyPalette = { deep: string; cool: string; ice: string; violet: string; rose: string };
const NIGHT: SkyPalette = { deep: "#070b24", cool: "#2350b8", ice: "#8fd0ff", violet: "#5a2fae", rose: "#d0508c" };

export type Space = {
  group: Group;
  /** Turns the sky so that the composed part stands in front of this moment's camera. */
  turn(x: number, y: number, z: number): void;
  /** Tint and strength of the nebula, strength of the dust, from the mood. */
  uniforms: { uTint: { value: Color }; uDust: { value: number }; uDustColor: { value: Color }; uDustStretch: { value: Vector3 } };
  sky: WebGLCubeRenderTarget;
  bake(renderer: WebGLRenderer, palette?: SkyPalette): void;
  /** Reflections: this sky above, a ground colour below, a soft sun. */
  makeEnv(renderer: WebGLRenderer, ground: Color, sun: Color): WebGLRenderTarget;
  setTier(tier: Tier): void;
  dispose(): void;
};

export function createSpace(tier: Tier): Space {
  const group = new Group(); group.name = "space";
  const size = { low: 512, mid: 768, high: 1024 }[tier];
  const sky = new WebGLCubeRenderTarget(size, { type: UnsignedByteType, colorSpace: SRGBColorSpace, generateMipmaps: false, minFilter: LinearFilter, depthBuffer: false });
  const turnTo = new Matrix3();
  const uniforms = {
    ...look, uMap: { value: sky.texture }, uTint: { value: new Color(1, 1, 1) }, uTurn: { value: turnTo },
    uDust: { value: 1 }, uDustColor: { value: new Color(0.5, 0.6, 1) }, uDustStretch: { value: new Vector3(0, 0, 0) },
  };

  const dome = new Mesh(new BoxGeometry(2, 2, 2), new ShaderMaterial({
    uniforms, side: BackSide, depthWrite: false, depthTest: false, dithering: true,
    vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE}
      varying vec3 vD; uniform samplerCube uMap; uniform vec3 uTint; uniform mat3 uTurn;
      void main() {
        vec3 d = uTurn * normalize(vD);
        vec3 c = textureCube(uMap, d).rgb;
        gl_FragColor = vec4(shadeGrade(c * uTint), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -100; group.add(dome);

  // Stars: few bright ones, many faint ones, denser along the river.
  const count = { low: 700, mid: 1100, high: 1500 }[tier];
  const at = new Float32Array(count * 3), kind = new Float32Array(count * 3), v = new Vector3(), river = new Vector3(-0.42, 0.8, 0.3).normalize();
  let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < count;) {
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    const l = v.length(); if (l > 1 || l < 0.1) continue; v.divideScalar(l);
    if (rnd() > 0.35 + 0.65 * Math.exp(-((v.dot(river) / 0.4) ** 2))) continue;
    v.toArray(at, i * 3);
    const bright = rnd() ** 9;
    kind[i * 3] = 1.1 + bright * 5.5; kind[i * 3 + 1] = rnd(); kind[i * 3 + 2] = 0.16 + rnd() ** 3 * 0.5 + bright * 1.6; i++;
  }
  const starShape = new BufferGeometry();
  starShape.setAttribute("position", new BufferAttribute(at, 3)); starShape.setAttribute("aKind", new BufferAttribute(kind, 3));
  const stars = new Points(starShape, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `${SHADE} attribute vec3 aKind; uniform mat3 uTurn; varying vec3 vC;
      void main() {
        // The picture's directions back to the world.
        vec3 d = position * uTurn;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.); gl_Position = p.xyww;
        float twinkle = .8 + .2 * sin(uTime * (1. + aKind.y * 2.) + aKind.y * 40.);
        gl_PointSize = aKind.x / (uPixel.y * 900.) + 1.;
        vC = mix(vec3(1., .82, .62), vec3(.68, .82, 1.), smoothstep(.12, .4, aKind.y)) * aKind.z * twinkle;
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vC;
      void main() { vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; float k = exp(-r * 5.) * 1.2 * smoothstep(1., .6, r);
        gl_FragColor = vec4(vC * k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  stars.frustumCulled = false; stars.renderOrder = -99; group.add(stars);

  // Dust in a box that follows the camera. It shows speed and depth.
  const dustCount = { low: 60, mid: 110, high: 160 }[tier], dustAt = new Float32Array(dustCount * 3).map(() => rnd());
  const dustShape = new BufferGeometry(); dustShape.setAttribute("position", new BufferAttribute(dustAt, 3));
  const dust = new Points(dustShape, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `${SHADE} varying float vK;
      void main() {
        vec3 box = vec3(36.), p = position * box + vec3(sin(uTime * .1 + position.y * 9.), uTime * .12, cos(uTime * .13 + position.x * 7.)) * .6;
        p = mod(p - cameraPosition, box) - .5 * box + cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        gl_PointSize = clamp((.05 + .06 * position.x) / (uPixel.y * max(d, .5)) * 1.1, 1.2, 9.);
        vK = smoothstep(2., 6., d) * smoothstep(19., 9., d) * (.35 + .65 * position.y);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying float vK; uniform float uDust; uniform vec3 uDustColor;
      void main() { vec2 q = gl_PointCoord - .5; float k = smoothstep(.25, .02, dot(q, q));
        gl_FragColor = vec4(uDustColor * (k * vK * uDust), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dust.frustumCulled = false; dust.renderOrder = 50; group.add(dust);

  const colors = { uDeep: { value: new Color() }, uCool: { value: new Color() }, uIce: { value: new Color() }, uViolet: { value: new Color() }, uRose: { value: new Color() } };
  const spin = new Matrix4(), euler = new Euler();

  return {
    group, uniforms, sky,
    turn(x, y, z) { turnTo.setFromMatrix4(spin.makeRotationFromEuler(euler.set(x, y, z))); },
    bake(renderer, p = NIGHT) {
      colors.uDeep.value.set(p.deep); colors.uCool.value.set(p.cool); colors.uIce.value.set(p.ice); colors.uViolet.value.set(p.violet); colors.uRose.value.set(p.rose);
      const m = new ShaderMaterial({ uniforms: { ...look, ...colors }, vertexShader: BAKE_VERTEX, fragmentShader: NEBULA, side: BackSide, depthTest: false, depthWrite: false, toneMapped: false });
      const s = new Scene(), box = new Mesh(new BoxGeometry(2, 2, 2), m); s.add(box);
      new CubeCamera(0.1, 10, sky).update(renderer, s);
      m.dispose(); box.geometry.dispose();
    },
    makeEnv(renderer, ground, sun) {
      const m = new ShaderMaterial({
        uniforms: { ...uniforms, uGroundColor: { value: ground }, uSunTint: { value: sun } }, side: BackSide, depthWrite: false, toneMapped: false,
        vertexShader: BAKE_VERTEX,
        fragmentShader: `${SHADE} varying vec3 vD; uniform samplerCube uMap; uniform mat3 uTurn; uniform vec3 uTint, uGroundColor, uSunTint;
          void main() { vec3 d = normalize(vD), t = uTurn * d;
            vec3 c = textureCube(uMap, t).rgb * uTint * 3.6 + vec3(.012, .02, .06);
            // A large soft light on the sun side, a cool one behind: they draw the long highlights on metal and glass.
            float s = max(dot(d, normalize(vec3(-.62, .5, .6))), 0.), b = max(dot(d, normalize(vec3(.75, .45, -.5))), 0.);
            c += uSunTint * (smoothstep(.93, .97, s) * 5. + pow(s, 6.) * .5) + vec3(.2, .4, .9) * (smoothstep(.95, .985, b) * 2.2 + pow(b, 5.) * .25);
            c = mix(c, uGroundColor * (.55 + .45 * smoothstep(-1., .1, d.y)), smoothstep(-.12, -.3, d.y));
            gl_FragColor = vec4(c, 1.); }`,
      });
      const s = new Scene(), box = new Mesh(new BoxGeometry(10, 10, 10), m); s.add(box);
      const maker = new PMREMGenerator(renderer), out = maker.fromScene(s, 0.02, 0.1, 100, { size: 256 });
      maker.dispose(); m.dispose(); box.geometry.dispose();
      return out;
    },
    setTier(t) { starShape.setDrawRange(0, t === "low" ? 700 : count); dustShape.setDrawRange(0, t === "low" ? 60 : dustCount); },
    dispose() { sky.dispose(); group.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as ShaderMaterial | undefined)?.dispose(); }); },
  };
}
