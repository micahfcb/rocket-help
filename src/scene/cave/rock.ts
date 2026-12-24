/**
 * The rock inside a planet. The hollow is described as a distance ("how far is it to the wall"), so that tunnel, cave,
 * columns and hanging stones flow into each other, and then turned into one smooth mesh (surface nets).
 */
import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, Vector3, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import type { PlaceDef } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, TUNNEL_R, tunnelCentre } from "../../sim/cave.ts";
import { randomFrom } from "../globe/layout.ts";
import { noise3 } from "../globe/shape.ts";
import { look, SHADE, SPOTS } from "../shade.ts";

const softMin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const softMax = (a: number, b: number, k: number) => -softMin(-a, -b, k);

type Spike = { x: number; z: number; y0: number; y1: number; r: number };

/** The room inside the giant present: a box with round corners, and a square tunnel of wrapping paper. Half of its width, its roof, and the width of the tunnel. */
export const BOX = { half: 13.9, corner: 4, roof: 9, tube: TUNNEL_R + 0.25 };
function boxHollow(place: PlaceDef) {
  const Z = caveZ(place), flat = (x: number, y: number, half: number, corner: number) => { const a = Math.abs(x) - half + corner, b = Math.abs(y) - half + corner; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - corner; };
  return (x: number, y: number, z: number): number => {
    const [cx, cy] = tunnelCentre(place, Math.min(0, z)); const tunnel = Math.max(flat(x - cx, y - cy, BOX.tube, 2.4), Z - z, z - 13);
    return softMin(tunnel, softMax(softMax(flat(x, z - Z, BOX.half, BOX.corner), y - BOX.roof, 1.2), CAVE_FLOOR - y, 0.5), 0.9);
  };
}

/** Less than 0 in the hollow, more than 0 in the rock. The flying space of the rules always stays free. */
export function hollow(place: PlaceDef): (x: number, y: number, z: number) => number {
  if (place.opening.kind === "present") return boxHollow(place);
  const Z = caveZ(place), R = place.inside.caveR, rnd = randomFrom(77), spikes: Spike[] = [], icy = place.opening.kind === "ice", soft = place.opening.kind === "mouth";
  for (let i = 0; i < 26; i++) { // hanging from the roof, in three groups
    const a = Math.floor(rnd() * 3) * 2.1 + rnd() * 1.1 + 0.5, r = 4.5 + rnd() * (R - 5.5), top = Math.sqrt(Math.max(1, R * R - r * r));
    spikes.push({ x: Math.cos(a) * r, z: Z + Math.sin(a) * r, y0: top + 1.5, y1: top - 1.6 - rnd() * 3.4 * (r > 8 ? 1.3 : 0.7), r: 0.55 + rnd() * 0.8 });
  }
  for (let i = 0; i < 15; i++) { // standing at the walls
    const a = 0.4 + rnd() * 5.4 - 1.2, r = R - 1 + rnd() * 1.4; if (Math.abs(Math.sin(a) - 1) < 0.25) continue;
    spikes.push({ x: Math.cos(a) * r, z: Z + Math.sin(a) * r, y0: CAVE_FLOOR - 1, y1: CAVE_FLOOR + 0.9 + rnd() * 3.2, r: 0.6 + rnd() * 0.8 });
  }
  for (const a of [-0.75, -2.2, 3.05]) spikes.push({ x: Math.cos(a) * (R - 0.4), z: Z + Math.sin(a) * (R - 0.4), y0: CAVE_FLOOR - 1, y1: 14, r: 0.95 }, { x: Math.cos(a) * (R - 0.4), z: Z + Math.sin(a) * (R - 0.4), y0: 12, y1: CAVE_FLOOR + 3, r: 1.1 });
  if (soft) spikes.length = 0;
  return (x: number, y: number, z: number): number => {
    const [cx, cy] = tunnelCentre(place, Math.min(0, z)), low = noise3(x * 0.16 + 40, y * 0.2 + 40, z * 0.16 + 90), mid = noise3(x * 0.45 + 40, y * 0.62 + 40, z * 0.45 + 140);
    // Stone lies in layers. Ice hangs in tall folds.
    // Skin bulges out between the ribs.
    const layers = soft ? 1.5 * Math.abs(Math.sin(((z - Z) / 3.1) * Math.PI)) ** 0.7 : icy ? Math.abs(Math.sin(Math.atan2(x - cx, z < -place.inside.length + 4 ? z - Z : y - cy) * 5 + low * 5)) * 1.25 : Math.max(0, Math.sin(y * 1.7 + low * 9)) ** 1.5 * 1.05;
    const wide = soft ? low * 1.4 + mid * 0.5 + layers : low * 3 + mid * 1.5 + layers;
    let tunnel = Math.hypot(x - cx, (y - cy) * 1.06) - (TUNNEL_R + 0.25 + wide * 0.8);
    tunnel = softMax(tunnel, cy - TUNNEL_R + 0.75 + mid * 0.5 - y, 1.6); // a flatter floor
    tunnel = Math.max(tunnel, -Z * -1 - z - 1, z - 13);
    let cave = Math.hypot(x, (y + 0.4) * 1.02, z - Z) - (R + 0.1 + wide);
    cave = softMax(cave, CAVE_FLOOR + 0.15 - mid * 0.35 - y + Math.max(0, Math.hypot(x, z - Z) - 7.5) * -0.16, 1.2);
    for (const p of place.inside.pools) { const d = Math.hypot(x - p[0], z - p[2]); if (d < 5) cave = softMin(cave, Math.hypot(x - p[0], (y - p[1] - 0.6) * 1.9, z - p[2]) - 3.0 - mid * 0.7, 0.8); }
    let d = softMin(tunnel, cave, 2.2);
    if (z < -place.inside.length + 4) for (const s of spikes) {
      const t = (y - s.y1) / (s.y0 - s.y1); if (t < -0.3) continue;
      const r = s.r * Math.min(1.5, Math.sqrt(Math.max(0, t)) * 1.15) * (0.85 + 0.3 * mid) * (0.94 + 0.06 * Math.sin(y * 7 + s.x));
      const rock = Math.hypot(x - s.x, z - s.z) - r; d = softMax(d, t < 0 ? -Math.hypot(rock + r, (y - s.y1)) : -rock, 0.7);
    }
    return d;
  };
}

export function rockShape(place: PlaceDef, cell: number): BufferGeometry {
  const f = hollow(place), Z = caveZ(place), R = place.inside.caveR, lo = [-R - 5, -9.5, Z - R - 5], hi = [R + 5, R + 4.5, 15];
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / cell) + 1), at = (i: number, j: number, k: number) => (k * n[1] + j) * n[0] + i;
  const d = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) { const z = lo[2] + k * cell, [cx, cy] = tunnelCentre(place, Math.min(0, z)), tunnelOnly = z > -place.inside.length + 6;
    for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const x = lo[0] + i * cell, y = lo[1] + j * cell;
      d[at(i, j, k)] = tunnelOnly && Math.hypot(x - cx, y - cy) > 10.5 ? 1 : f(x, y, z);
    } }
  const position: number[] = [], index: number[] = [], id = new Int32Array(d.length).fill(-1), c = [0, 0, 0];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let sx = 0, sy = 0, sz = 0, cuts = 0;
    const v = (a: number, b: number, e: number) => d[at(i + a, j + b, k + e)];
    const edge = (a: number, b: number, e: number, a2: number, b2: number, e2: number) => {
      const p = v(a, b, e), q = v(a2, b2, e2); if (p < 0 === q < 0) return; const t = p / (p - q);
      sx += a + (a2 - a) * t; sy += b + (b2 - b) * t; sz += e + (e2 - e) * t; cuts++;
    };
    edge(0, 0, 0, 1, 0, 0); edge(0, 1, 0, 1, 1, 0); edge(0, 0, 1, 1, 0, 1); edge(0, 1, 1, 1, 1, 1);
    edge(0, 0, 0, 0, 1, 0); edge(1, 0, 0, 1, 1, 0); edge(0, 0, 1, 0, 1, 1); edge(1, 0, 1, 1, 1, 1);
    edge(0, 0, 0, 0, 0, 1); edge(1, 0, 0, 1, 0, 1); edge(0, 1, 0, 0, 1, 1); edge(1, 1, 0, 1, 1, 1);
    if (!cuts) continue;
    id[at(i, j, k)] = position.length / 3;
    c[0] = lo[0] + (i + sx / cuts) * cell; c[1] = lo[1] + (j + sy / cuts) * cell; c[2] = lo[2] + (k + sz / cuts) * cell; position.push(...c);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const here = d[at(i, j, k)] < 0;
    const quad = (a: number, b: number, e: number, g: number, flip: boolean) => { if (a < 0 || b < 0 || e < 0 || g < 0) return; index.push(...(flip ? [a, b, e, a, e, g] : [a, e, b, a, g, e])); };
    if (here !== d[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !here);
    if (here !== d[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)], here);
    if (here !== d[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !here);
  }
  const count = position.length / 3, normal = new Float32Array(count * 3), shade = new Float32Array(count), N = new Vector3();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], e = 0.35;
    N.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize().negate(); N.toArray(normal, i * 3);
    // Open space in front of the wall: corners and folds get less light.
    let open = 0; for (const s of [0.5, 1.2, 2.6]) open += Math.min(1, -f(x + N.x * s, y + N.y * s, z + N.z * s) / s) / 3; shade[i] = Math.max(0.08, open);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("aOpen", new BufferAttribute(shade, 1));
  g.setIndex(index); g.computeBoundingSphere(); return g;
}

/** Tiling picture of rock: rg slope, b height, a wetness. Painted once. */
export function rockPicture(renderer: WebGLRenderer, size: number): WebGLRenderTarget {
  const out = new WebGLRenderTarget(size, size, { colorSpace: NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 });
  const m = new ShaderMaterial({
    uniforms: look, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `${SHADE} varying vec2 vUv;
      vec2 rand(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      /** Cracked slabs, tiling. */
      float slabs(vec2 uv, float cells) {
        vec2 q = uv * cells, i = floor(q), f = fract(q); float a = 9., b = 9., tone = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = rand(mod(i + o, cells)), v = o + r - f; float d = dot(v, v); if (d < a) { b = a; a = d; tone = r.x; } else if (d < b) b = d; }
        float edge = sqrt(b) - sqrt(a); return smoothstep(0., .16, edge) * (.55 + .45 * tone) + .1 * edge;
      }
      float height(vec2 uv) {
        vec2 warp = (texture2D(uNoise, uv).rg - .5) * .16, w = uv + warp;
        float ridges = 1. - abs(texture2D(uNoise, w * vec2(1., 2.)).r * 2. - 1.);
        return slabs(w * vec2(1., 2.), 4.) * .26 + slabs(w + .37, 11.) * .12 + ridges * .3 + texture2D(uNoise, uv * 2.).g * .24 + texture2D(uNoise, uv * 6.).g * .08;
      }
      void main() { float e = 1.5 / ${size}., h = height(vUv), x = height(vUv + vec2(e, 0.)) - h, y = height(vUv + vec2(0., e)) - h;
        gl_FragColor = vec4(clamp(vec2(x, y) * ${(size / 90).toFixed(1)} * .5 + .5, 0., 1.), h, smoothstep(.35, .7, texture2D(uNoise, vUv * 1. + .3).r)); }`,
  });
  const s = new Scene(), q = new Mesh(new PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(out); renderer.render(s, new OrthographicCamera()); renderer.setRenderTarget(null); m.dispose(); q.geometry.dispose(); return out;
}

/** Wet rock that is lit only by fires, lamps and plants. */
export function rockMaterial(picture: Texture, tint: { value: unknown }, warm: { value: unknown }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...look, uRock: { value: picture }, uTint: tint, uHot: warm }, dithering: true,
    vertexShader: "attribute float aOpen; varying vec3 vW, vN; varying float vOpen; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vOpen = aOpen; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW, vN; varying float vOpen; uniform sampler2D uRock; uniform vec3 uTint; uniform vec4 uHot;
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW), a = abs(n);
        // Two of three directions are enough: the two that face the surface most.
        vec3 w = a; float least = min(a.x, min(a.y, a.z)); w = pow(max(w - least, 0.) + 1e-4, vec3(3.)); w /= w.x + w.y + w.z;
        vec4 s; vec3 bump = vec3(0.); float open = vOpen;
        vec4 px = vec4(0.), py = vec4(0.), pz = vec4(0.);
        if (w.x > .02) { px = texture2D(uRock, vW.zy * .16); bump += vec3(0., px.g - .5, px.r - .5) * w.x; }
        if (w.y > .02) { py = texture2D(uRock, vW.xz * .16); bump += vec3(py.r - .5, 0., py.g - .5) * w.y; }
        if (w.z > .02) { pz = texture2D(uRock, vW.xy * .16); bump += vec3(pz.r - .5, pz.g - .5, 0.) * w.z; }
        s = px * w.x + py * w.y + pz * w.z;
        n = normalize(n - bump * mix(2.1, 1.3, smoothstep(.6, .95, vN.y)));
        float cavity = smoothstep(.12, .6, s.b), wet = clamp(s.a * .8 + smoothstep(.3, .9, vN.y) * .5, 0., 1.);
        vec4 wide = texture2D(uNoise, vW.xz * .021 + vW.y * .013);
        // Bands of other stone run through the wall, and moss lies on ledges that the fire does not reach.
        float band = smoothstep(.35, .75, sin(vW.y * 1.7 + wide.r * 14.) * .5 + .5), moss = smoothstep(.25, .8, vN.y + (wide.g - .5) * .9) * smoothstep(5., 11., distance(vW, uHot.xyz) + wide.r * 4.) * (.4 + .6 * cavity);
        vec3 stone = mix(uTint, uTint * vec3(1.35, .82, 1.25), band); stone = mix(stone, uTint * vec3(.62, 1.05, 1.3), smoothstep(.45, .75, wide.b) * .7);
        vec3 c = mix(stone * (.35 + .95 * cavity), vec3(.030, .105, .080) * (.5 + s.b), moss * .85) * mix(1., .62, wet);
        vec3 light = spotLight(vW, n) * mix(.35, 1., open) + skyLight(n, vec3(0., 1., 0.), 0.) * (.3 + .7 * open) * (.45 + .55 * cavity);
        vec3 col = c * light;
        // Wet highlights of every light: broad on stone, sharp in the wet.
        vec3 r = reflect(-view, n); float fres = .06 + .7 * pow(1. - max(dot(n, view), 0.), 4.);
        for (int i = 0; i < ${SPOTS}; i++) {
          vec3 l = uSpot[i].xyz - vW; float d2 = dot(l, l), k = max(dot(r, l * inversesqrt(d2)), 0.);
          col += uSpotColor[i] * uSpot[i].w * (pow(k, 9.) * .10 + pow(k, 60.) * wet * .9) * fres * 2.4 / (1. + d2 * .1) * open * cavity;
        }
        // Heat in the cracks near the hidden fire.
        float heat = smoothstep(7.5, 2., distance(vW, uHot.xyz)) * uHot.w;
        col += vec3(2.6, .5, .06) * heat * pow(1. - cavity, 3.) * (.7 + .3 * sin(uTime * 2.1 + vW.x));
        // Light that hangs in the damp air around the fire and the nearest lamp.
        vec3 ro = cameraPosition, rd = vW - ro; float far = length(rd); rd /= far; vec3 air = vec3(0.);
        for (int i = 0; i < 2; i++) {
          vec3 q = ro - uSpot[i].xyz; float b = dot(rd, q), t = 1. / sqrt(max(dot(q, q) - b * b, .3));
          air += uSpotColor[i] * uSpot[i].w * (atan((far + b) * t) - atan(b * t)) * t;
        }
        vec3 out1 = mix(col, hazeColor(vW), hazeAt(vW)) + air * .0028;
        gl_FragColor = vec4(shadeGrade(out1), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
