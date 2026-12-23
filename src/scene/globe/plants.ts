/** Grass tufts, flowers, bushes and stones. Small, many, and drawn as copies. */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry,
  InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, ShaderMaterial, Vector3,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceDef } from "../../contract.ts";
import { has, many } from "../kit.ts";
import { finish, look, SHADE } from "../shade.ts";
import { styleOf } from "../styles.ts";
import { BREATH, breathUniforms } from "./breath.ts";
import { GROUND_LIGHT, groundUniforms } from "./ground.ts";
import { randomFrom, type Scatter, type Spot } from "./layout.ts";
import type { Sectors } from "./sectors.ts";
import { drawnPoint, noise3 } from "./shape.ts";

/** Colours of flower heads and bushes per place. */
export const GROWTH = { pink: { flowers: ["#fff3dc", "#ffcf4a", "#ff8a5c", "#b9a4ff"], bush: ["#1f6e6a", "#2f8a72", "#a23a78"], stone: "#8f7488" }, /** Dry gold grass, sage and red stone. */ red: { flowers: ["#ff5a8a", "#ffd070", "#fff0dc"], bush: ["#4f7f70", "#7f8a50", "#5f8272"], stone: "#a85a44" }, /** White, butter and lilac. Red belongs to the ribbon, the toadstools and the lanterns. */ green: { flowers: ["#fffbe8", "#ffe27a", "#d8c4ff", "#fffbe8"], bush: ["#2f7a3a", "#4f9440", "#2f7f62"], stone: "#9aa89a" } };

type Corner = { p: [number, number, number]; h: number; kind: number };
const soup = (corners: Corner[]) => {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(corners.flatMap((c) => c.p)), 3));
  g.setAttribute("aBlade", new BufferAttribute(new Float32Array(corners.flatMap((c) => [c.h, c.kind])), 2)); return g;
};

/** Seven solid blades that lean outward. No cut-out pictures: they are slow on small chips. */
function tuftShape(blades: number): BufferGeometry {
  const rnd = randomFrom(3), out: Corner[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.283 + rnd() * 0.7, lean = 0.12 + rnd() * 0.26, high = 0.24 + rnd() * 0.24, w = 0.032 + rnd() * 0.02;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w, r0 = 0.05 + rnd() * 0.07;
    const at = (h: number, s: number): Corner => ({ p: [dx * (r0 + lean * h * h) + sx * s, high * h * (1 - 0.18 * h), dz * (r0 + lean * h * h) + sz * s], h, kind: 0 });
    const a0 = at(0, -1), b0 = at(0, 1), a1 = at(0.55, -0.8), b1 = at(0.55, 0.8), tip = at(1, 0);
    out.push(a0, b0, b1, a0, b1, a1, a1, b1, tip);
  }
  return soup(out);
}

/** A stem and five petals that open like a bowl. */
function flowerShape(): BufferGeometry {
  const out: Corner[] = [], high = 0.34, stem = 0.012;
  const s = (x: number, y: number): Corner => ({ p: [x, y, 0], h: y / high, kind: 0 });
  out.push(s(-stem, 0), s(stem, 0), s(stem, high), s(-stem, 0), s(stem, high), s(-stem, high));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283, p = (r: number, da: number, y: number, kind: number): Corner => ({ p: [Math.cos(a + da) * r, high + y, Math.sin(a + da) * r], h: 1, kind });
    const mid = p(0, 0, 0, 2), l = p(0.075, -0.5, 0.028, 1), r = p(0.075, 0.5, 0.028, 1), t = p(0.125, 0, 0.034, 1);
    out.push(mid, l, t, mid, t, r);
  }
  return soup(out);
}

function growth(shape: BufferGeometry, spots: Spot[], place: PlaceDef, colors: string[]): Mesh {
  const g = new InstancedBufferGeometry(); g.setAttribute("position", shape.getAttribute("position")); g.setAttribute("aBlade", shape.getAttribute("aBlade"));
  const root = new Float32Array(spots.length * 4), tint = new Float32Array(spots.length * 4), c = new Color();
  spots.forEach((s, i) => {
    const p = drawnPoint(place, s.dir, -0.03); root.set([p.x, p.y, p.z, s.scale], i * 4);
    c.set(colors[Math.floor(noise3(s.dir[0] * 5 + 9, s.dir[1] * 5 + 9, s.dir[2] * 5 + 9) * 1.35 * colors.length + s.tint * 0.6) % colors.length]);
    tint.set([c.r, c.g, c.b, s.turn], i * 4);
  });
  g.setAttribute("iRoot", new InstancedBufferAttribute(root, 4)); g.setAttribute("iTint", new InstancedBufferAttribute(tint, 4));
  g.instanceCount = spots.length;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...look, ...groundUniforms, ...(place.sleeper ? breathUniforms : {}) }, side: DoubleSide, dithering: true,
    vertexShader: `${SHADE} ${GROUND_LIGHT} ${place.sleeper ? BREATH : ""} uniform samplerCube uColour, uRelief;
      attribute vec2 aBlade; attribute vec4 iRoot, iTint; varying vec3 vC, vW;
      void main() {
        vec3 u = normalize(iRoot.xyz);
        // The far side of the planet is not drawn.
        if (dot(u, normalize(cameraPosition)) < -.05) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float grain = texture2D(uNoise, u.xy * 3. + u.z).r; vec2 burnt = scorchAt(u, grain); float party = partyAt(iRoot.xyz);
        float alive = 1. - smoothstep(.15, .6, burnt.x) * (1. - party);
        vec3 e = normalize(cross(vec3(.01, 1., .02), u)), f = cross(u, e);
        float cs = cos(iTint.w), sn = sin(iTint.w), size = iRoot.w * mix(.25, 1., alive);
        vec3 p = position * size; vec2 q = mat2(cs, sn, -sn, cs) * p.xz;
        float h = aBlade.x * aBlade.x;
        // Wind in waves over the meadow, and the push of the rocket's engine.
        float wind = sin(uTime * 1.6 + dot(iRoot.xyz, vec3(.8, .5, .7))) + .5 * sin(uTime * 3.7 + iTint.w * 3.);
        q += vec2(.05, .03) * wind * h * iRoot.w;
        vec3 w = iRoot.xyz + e * q.x + f * q.y + u * p.y;${place.sleeper ? "\n        w += awayAt(u) * h * .26 * iRoot.w * uBreath * (1. + .25 * sin(uTime * 9. + iTint.w * 5.)); // the breath of the animal lays it down" : ""}
        vec3 off = iRoot.xyz - (uBall[0].xyz - u * dot(uBall[0].xyz - iRoot.xyz, u)); float near = length(off);
        w += off / max(near, .1) * h * .22 * smoothstep(3.2, .5, near) * smoothstep(9., 4., distance(uBall[0].xyz, iRoot.xyz));
        vec4 paint = textureLod(uColour, u, 1.), form = textureLod(uRelief, u, 1.);
        vec3 sun = sunAt(iRoot.xyz), view = normalize(cameraPosition - w);
        vec3 c = mix(paint.rgb * .62, paint.rgb * 1.35 + vec3(.05, .025, .03), h);
        if (aBlade.y > .5) c = mix(iTint.rgb, vec3(.9, .55, .08), step(1.5, aBlade.y));
        c = mix(vec3(.02, .015, .015), c, alive);
        c = mix(c, vec3(.78, .84, .95), party * smoothstep(.7, 1., aBlade.x) * .4);
        float lit = paint.a * rocketShade(iRoot.xyz, sun); if (aBlade.y < .5) c = meadowShade(c, lit * (.35 + .65 * h));
        float through = pow(max(dot(view, -sun), 0.), 3.);
        vec3 light = sunColorAt(iRoot.xyz, party) * lit * (.20 + .14 * h + through * .7 * h) + skyLight(u, u, party) * mix(form.a * .7, 1., h) + spotLight(w, u) * .9;
        vC = c * light; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vC, vW;
      void main() { gl_FragColor = vec4(shadeFinish(vC, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  m.frustumCulled = false; return m;
}

/** Leaves on a lumpy body. The body gives the shade, the leaves the outline. Also used for crowns of trees. */
export function leafyBall(lumps: [number, number, number, number][], leaves: number, leafSize: number, detail: number, seed: number): BufferGeometry {
  const rnd = randomFrom(seed), v = new Vector3(), n = new Vector3(), position: number[] = [], normal: number[] = [], color: number[] = [];
  const reach = (d: Vector3) => {
    // The outer skin of all lumps together, seen from the middle.
    let best = 0;
    for (const [x, y, z, r] of lumps) { const b = d.x * x + d.y * y + d.z * z, q = b * b - (x * x + y * y + z * z) + r * r; if (q > 0) best = Math.max(best, b + Math.sqrt(q)); }
    return best * (0.93 + 0.14 * noise3(d.x * 4 + seed, d.y * 4 + 9, d.z * 4 + 9));
  };
  const mid = lumps.reduce((a, l) => a + l[1], 0) / lumps.length;
  const add = (p: Vector3, nn: Vector3, bright: number) => {
    position.push(p.x, p.y, p.z); normal.push(nn.x, nn.y, nn.z);
    const depth = 0.42 + 0.58 * Math.min(1, Math.max(0, (p.y - mid) * 0.9 + 0.55)); const k = depth * bright; color.push(k, k, k);
  };
  const body = mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute("uv").deleteAttribute("normal")), bp = body.getAttribute("position"), pts: Vector3[] = [];
  for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i).normalize(); const r = reach(v); pts.push(v.clone().multiplyScalar(r * 0.96)); bp.setXYZ(i, pts[i].x, pts[i].y, pts[i].z); }
  body.computeVertexNormals(); const bn = body.getAttribute("normal"), index = body.getIndex()!;
  for (let i = 0; i < index.count; i++) { const k = index.getX(i); n.fromBufferAttribute(bn, k); add(pts[k], n, 0.72 + 0.2 * noise3(pts[k].x * 9 + 5, pts[k].y * 9, pts[k].z * 9)); }
  const a = new Vector3(), b = new Vector3(), q = new Vector3();
  for (let i = 0; i < leaves; i++) {
    const y = rnd() * 1.75 - 0.75, w = rnd() * 6.283, s = Math.sqrt(Math.max(0, 1 - y * y)); v.set(Math.cos(w) * s, y, Math.sin(w) * s).normalize();
    const r = reach(v); n.copy(v);
    a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize(); b.crossVectors(n, a).addScaledVector(n, 0.55 + rnd() * 0.5).normalize();
    const z = leafSize * (0.7 + rnd() * 0.6), bright = 0.85 + rnd() * 0.4, base = v.clone().multiplyScalar(r * 0.95);
    const at = (x: number, u: number) => q.copy(base).addScaledVector(a, x * z).addScaledVector(b, u * z).clone();
    const root = at(0, -0.1), left = at(-0.42, 0.5), right = at(0.42, 0.5), tip = at(0, 1.15);
    for (const p of [root, right, tip, root, tip, left]) add(p, n, bright);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  body.dispose(); return mergeVertices(g, 1e-4);
}

/** A stone: a ball cut by a few planes, with worn edges. */
export function stoneShape(seed: number, detail = 3): BufferGeometry {
  const rnd = randomFrom(seed), g = mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute("uv").deleteAttribute("normal")), p = g.getAttribute("position"), v = new Vector3();
  const cuts = Array.from({ length: 11 }, () => ({ n: new Vector3(rnd() - 0.5, rnd() - 0.35, rnd() - 0.5).normalize(), d: 0.62 + rnd() * 0.25 }));
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let r = 1, second = 1;
    for (const c of cuts) { const k = v.dot(c.n); if (k > 0) { const x = c.d / k; if (x < r) { second = r; r = x; } else second = Math.min(second, x); } }
    // Rounded where two planes meet.
    r -= 0.05 * Math.max(0, 1 - (second - r) / 0.12); r *= 0.96 + 0.08 * noise3(v.x * 5 + seed, v.y * 5 + 9, v.z * 5 + 9);
    const edge = Math.max(0, 1 - (second - r) / 0.12); v.multiplyScalar(r); p.setXYZ(i, v.x, v.y * 0.72, v.z);
    const k = (0.62 + 0.3 * edge + 0.16 * noise3(v.x * 8 + 3, v.y * 8 + 3, v.z * 8 + 3)) * (0.55 + 0.45 * Math.min(1, Math.max(0, v.y + 0.75)));
    shade[i * 3] = shade[i * 3 + 1] = shade[i * 3 + 2] = k;
  }
  g.setAttribute("color", new BufferAttribute(shade, 3)); g.computeVertexNormals(); return g;
}

const standing = new Matrix4(), turnQ = new Quaternion(), toUp = new Quaternion(), Y = new Vector3(0, 1, 0), size = new Vector3();
/** Puts a thing on the ground, turned around its up axis. */
export function stand(place: PlaceDef, s: { dir: Spot["dir"]; scale: number; turn: number }, sink = 0, squash = 1): Matrix4 {
  toUp.setFromUnitVectors(Y, new Vector3(...s.dir)); turnQ.setFromAxisAngle(Y, s.turn);
  return standing.compose(drawnPoint(place, s.dir, -sink * s.scale), toUp.multiply(turnQ), size.set(s.scale, s.scale * squash, s.scale));
}

/** Puts a thing on the ground with its front along `toward`. */
export function standFacing(place: PlaceDef, dir: Spot["dir"], toward: Spot["dir"], sink = 0): Matrix4 {
  const up = new Vector3(...dir), front = new Vector3(...toward), side = new Vector3().crossVectors(up, front);
  return new Matrix4().makeBasis(side, up, front).setPosition(drawnPoint(place, dir, -sink));
}

function copies(shape: BufferGeometry, material: MeshLambertMaterial, spots: Spot[], place: PlaceDef, colour: (s: Spot, c: Color) => void, sink: number): InstancedMesh {
  const m = new InstancedMesh(shape, material, spots.length); fillCopies(m, spots, place, colour, sink); return m;
}
function fillCopies(m: InstancedMesh, spots: Spot[], place: PlaceDef, colour: (s: Spot, c: Color) => void, sink: number): void {
  const c = new Color();
  spots.forEach((s, i) => { m.setMatrixAt(i, stand(place, s, sink, 0.85 + s.tint * 0.35)); colour(s, c); m.setColorAt(i, c); });
  m.frustumCulled = false;
}

export function createPlants(place: PlaceDef, small: Scatter, sectors: Sectors): { group: Group; loose: Mesh[]; dispose(): void } {
  const group = new Group(), wet = !!styleOf(place).wet, look = place.sleeper ? GROWTH.red : wet ? GROWTH.green : GROWTH.pink;
  const grass = growth(tuftShape(7), small.tufts, place, ["#ffffff"]);
  const flowers = growth(flowerShape(), small.flowers.map((f) => ({ ...f, scale: f.scale * 1.25 })), place, look.flowers);
  const leafy = finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { thin: 0.5, snow: wet ? 0 : 1, sway: 0.03 });
  const stony = finish(new MeshLambertMaterial({ vertexColors: true, color: look.stone }), { snow: wet ? 0 : 0.9 });
  const half = <T,>(list: T[], odd: boolean) => list.filter((_, i) => !!(i % 2) === odd);
  const tone = (s: Spot, c: Color) => { c.setHSL(wet ? 0.3 : 0.86 + s.tint * 0.1, 0.12, 0.42 + s.tint * 0.16); }, plain = (s: Spot, c: Color) => { c.setScalar(0.85 + s.tint * 0.3); };
  /** The painted models when they are there, else simple shapes. */
  const own = (name: string, spots: Spot[], grow: number, sink: number) => { const m = many(name, spots.length)[0]; fillCopies(m, spots.map((s) => ({ ...s, scale: s.scale * grow })), place, plain, sink); return m; };
  const [bushA, bushB] = [half(small.bushes, false), half(small.bushes, true)], [rockA, rockB] = [half(small.rocks, false), half(small.rocks, true)];
  const bushes = has("bush0") ? [own("bush0", bushA, 1.15, 0.05), own("bush1", bushB, 1.15, 0.05)]
    : [copies(leafyBall([[0, 0.34, 0, 0.42], [0.32, 0.26, 0.1, 0.32], [-0.26, 0.24, 0.2, 0.33], [0.02, 0.24, -0.3, 0.3]], 84, 0.17, 3, 5), leafy, small.bushes, place, (s, c) => c.set(look.bush[s.tint < 0.45 ? 0 : s.tint < 0.75 ? 1 : 2]).multiplyScalar(0.8 + s.tint * 0.5), 0.05)];
  const rocks = has("rock0") ? [own("rock0", rockA, 1, 0.1), own("rock1", rockB, 1, 0.1)] : [copies(stoneShape(4, 2), stony, rockA, place, tone, 0.12), copies(stoneShape(9, 2), stony, rockB, place, tone, 0.12)];
  group.add(grass, flowers, ...bushes, ...rocks);
  const dirs = (list: Spot[]) => list.map((s) => s.dir);
  sectors.add(grass, dirs(small.tufts), 0.6); sectors.add(flowers, dirs(small.flowers), 0.6); if (bushes.length > 1) { sectors.add(bushes[0], dirs(bushA), 1); sectors.add(bushes[1], dirs(bushB), 1); } else sectors.add(bushes[0], dirs(small.bushes), 1);
  sectors.add(rocks[0], dirs(rockA), 1); sectors.add(rocks[1], dirs(rockB), 1);
  return { group, loose: [grass, flowers], dispose() { group.traverse((o) => { const m = o as Mesh; if (m.material === leafy || m.material === stony || m === grass || m === flowers) m.geometry.dispose(); }); (grass.material as ShaderMaterial).dispose(); (flowers.material as ShaderMaterial).dispose(); leafy.dispose(); stony.dispose(); } };
}
