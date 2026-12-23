/**
 * The light and the magic around the unicorn, in one mesh and one draw call: the fire at its mouth, the halo at the tip of the horn,
 * the soap bubble and the small rainbow of the exit. `place` says where each of the four parts is, and `on` how strong it is.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from "three";
import { look, SHADE } from "../shade.ts";
import { RAINBOW } from "./unicorn-model.ts";

export const Magic = { fire: 0, halo: 1, bubble: 2, rainbow: 3 } as const;
export type MagicMesh = { mesh: Mesh<BufferGeometry, ShaderMaterial>; place: Matrix4[]; /** x fire, y halo, z bubble, w rainbow. */ on: Vector4; /** x the fire is only sparkles, y how far the rainbow has grown, z the bubble pops (0 to 1), w a clock. */ how: Vector4; dispose(): void };

export function createMagic(): MagicMesh {
  const at: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [];
  const grid = (kind: number, a: number, b: number, f: (u: number, v: number) => [number, number, number]) => { const s = part.length; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { at.push(...f(i / a, j / b)); uv.push(i / a, j / b); part.push(kind); if (i < a && j < b) { const k = s + i * (b + 1) + j; idx.push(k, k + 1, k + b + 1, k + 1, k + b + 2, k + b + 1); } } };
  grid(Magic.rainbow, 22, 1, (u, v) => { const a = Math.PI * (1 - u), r = 2.6 - 0.9 * v; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  // Three crossed sheets, thin at the mouth and wide in front: a fan of flames that has a body from every side.
  for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + Math.PI / 2; grid(Magic.fire, 10, 6, (u, v) => { const w = (v - 0.5) * 2 * (0.16 + 1.25 * Math.pow(u, 0.8)); return [Math.cos(a) * w, Math.sin(a) * w, u * 3.4]; }); }
  // From the front you look into the fan: three wheels of flame, one behind the other, give it a face there too.
  for (const [far, size] of [[0.7, 0.75], [1.7, 1.1], [2.9, 1.5]]) grid(0.3, 1, 1, (u, v) => [(u - 0.5) * 2 * size, (v - 0.5) * 2 * size, far]);
  grid(Magic.halo, 1, 1, (u, v) => [u - 0.5, v - 0.5, 0]); grid(Magic.bubble, 1, 1, (u, v) => [u - 0.5, v - 0.5, 0]);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx);
  const place = [0, 1, 2, 3].map(() => new Matrix4()), on = new Vector4(), how = new Vector4();
  const m = new ShaderMaterial({
    uniforms: { ...look, uPlace: { value: place }, uOn: { value: on }, uHow: { value: how } } as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aPart; uniform mat4 uPlace[4]; uniform vec4 uOn, uHow; varying vec2 vUv; varying float vPart;
      void main() { vUv = uv; vPart = aPart; vec4 v; float live;
        if (aPart < .5) { live = uOn.x; vec3 p = position; if (aPart < .1) p.xy *= 1. + .16 * sin(uHow.w * 17. - uv.x * 9.) * uv.x; p.z *= live; v = viewMatrix * uPlace[0] * vec4(p, 1.); }
        else if (aPart < 2.5) { mat4 at = aPart < 1.5 ? uPlace[1] : uPlace[2]; live = aPart < 1.5 ? uOn.y : uOn.z; v = viewMatrix * vec4(at[3].xyz, 1.); v.xy += position.xy * length(at[0].xyz); v.z += .4; }
        else { live = uOn.w; v = viewMatrix * uPlace[3] * vec4(position, 1.); }
        gl_Position = live < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      ${RAINBOW}
      uniform vec4 uOn, uHow; varying vec2 vUv; varying float vPart;
      float star(vec2 p, float r) { p = abs(p); return smoothstep(r, 0., p.x + p.y * 6.) + smoothstep(r, 0., p.y + p.x * 6.); }
      void main() { vec3 c = vec3(0.); float a = 0., t = uHow.w;
        if (vPart > .1 && vPart < .5) { // The wheel of flame: the same seven colors as rings, red outside.
          vec2 p = (vUv - .5) * 2.; float d = length(p), g = atan(p.y, p.x), n = textureLod(uNoise, vec2(g * .3183 * 1.5, d * .35 - t * .75), 1.).r, tongue = d + (n - .5) * .55; vec3 r = rainbow(1. - smoothstep(.12, .92, tongue)); float body = smoothstep(.98, .80, tongue) * smoothstep(1., .9, d);
          c = mix(r * r * 1.25 + r * .25, vec3(1.5, 1.4, 1.2), smoothstep(.22, .05, tongue)); a = body * .62; vec2 q = p * 2.1 * mat2(cos(t), -sin(t), sin(t), cos(t)), id = floor(q); vec2 h = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 43758.5); float s = star(fract(q) - .5 - (h - .5) * .5, .42) * step(.45, h.x) * smoothstep(1., .8, d);
          c = mix(c * a, (rainbow(h.y) + .6) * s, uHow.x) * uOn.x; a = mix(a, s * .6, uHow.x) * uOn.x;
        } else if (vPart < .5) { // Flames in seven clear bands, with torn tips. A fake one is made of single stars.
          float u = vUv.x, n = texture2D(uNoise, vec2(vUv.y * .55 + .1, u * .38 - t * 1.05)).r, n2 = texture2D(uNoise, vec2(vUv.y * 1.3, u * .8 - t * 1.9)).r, side = 1. - abs(vUv.y - .5) * 2.;
          float body = smoothstep(.02, .26, side + (n - .5) * .5) * smoothstep(1.02, .45, u + (1. - n) * .55 + (1. - side) * .15); vec3 r = rainbow(vUv.y + (n - .5) * .22 + .04 * sin(u * 9. - t * 14.));
          float core = smoothstep(.55, 0., u) * smoothstep(.2, .9, side); c = mix(r * r * 1.35 + r * .25, vec3(1.5, 1.4, 1.2), core * .75 + .35 * smoothstep(.62, .8, n2)); a = body * .92;
          vec2 q = vec2(u * 3.4 - t * 2.4, vUv.y * 3.4), id = floor(q); vec2 h = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 43758.5); float s = star(fract(q) - .5 - (h - .5) * .5, .42) * step(.35, h.x) * smoothstep(1., .7, u) * smoothstep(0., .15, side);
          c = mix(c * a, (rainbow(h.y) + .6) * s, uHow.x); a = mix(a, s * .6, uHow.x); a *= uOn.x; c *= uOn.x;
        } else if (vPart < 1.5) { vec2 p = vUv - .5; float d = length(p) * 2., g = pow(max(1. - d, 0.), 2.6), ring = exp(-pow((d - .62) * 13., 2.)) * .5; g *= g; c = (vec3(1.3, 1.1, .7) * g + rainbow(1.9 - d * 1.9) * ring * .7 + vec3(1.6) * star(p * mat2(cos(t * .6), -sin(t * .6), sin(t * .6), cos(t * .6)), .34)) * uOn.y; a = 0.;
        } else if (vPart < 2.5) { // The soap bubble: thin, with colors that swim.
          vec2 p = (vUv - .5) * 2.; float d = length(p), pop = uHow.z, edge = smoothstep(1., .97, d), rim = pow(d, 5.); vec3 r = rainbow(fract(p.y * .5 + .5 + .22 * sin(p.x * 3. + t * 2.) + t * .13)); float shine = smoothstep(.16, .10, length(p - vec2(-.42, .45))) + .5 * smoothstep(.07, .04, length(p - vec2(.45, -.5)));
          a = edge * (.10 + .55 * rim); c = edge * (r * (.22 + .95 * rim) + vec3(1.2) * shine); float bits = exp(-pow((d - .5 - pop * .5) * 9., 2.)) * step(.55, fract(atan(p.y, p.x) * 2.55)); c = mix(c, r * bits * 1.6, step(.001, pop)) * uOn.z * (1. - pop); a *= uOn.z * (1. - step(.001, pop));
        } else { float grow = smoothstep(uHow.y, uHow.y - .04, vUv.x), soft = smoothstep(0., .08, vUv.y) * smoothstep(1., .92, vUv.y); vec3 r = rainbow(vUv.y); float s = texture2D(uNoise, vUv * vec2(3., .6) - vec2(t * .1, 0.)).r; c = (r * r + r * .35) * (.75 + .5 * s); a = grow * soft * .82 * uOn.w; c *= a; }
        if (a < .003 && dot(c, vec3(1.)) < .004) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = "unicorn magic"; mesh.visible = false;
  return { mesh, place, on, how, dispose() { g.dispose(); m.dispose(); } };
}
