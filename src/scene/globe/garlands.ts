/** Coloured lamps on strings between the houses and around some trees. The children hang them up for the party: they appear and light up behind the party front. */
import { AddEquation, AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcColorFactor, Points, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, type Dir, type PlaceDef } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { pathsOf, randomFrom } from "./layout.ts";
import { drawnPoint } from "./shape.ts";

const COLORS = ["#ff4d4d", "#ffc53d", "#46d67a", "#4aa8ff", "#ff7ad1"];

/** `more`: other strings, from, to, the heights of both ends, how far they hang down. */
export function createGarlands(place: PlaceDef, more: [Dir, Dir, number, number, number][] = [], /** Firs instead of round trees. */ cones = false, /** Without a wide-range picture: glows that lie over each other keep their colour instead of adding up to white. */ screen = false): { group: Group; dispose(): void } {
  const at: Vector3[] = [], wire: Vector3[] = [], rnd = randomFrom(3), p = new Vector3(), last = new Vector3();
  const string = (a: Vector3, b: Vector3, sag: number, gap: number) => {
    const n = Math.max(4, Math.round(a.distanceTo(b) / gap));
    for (let i = 0; i <= n; i++) {
      const t = i / n; p.copy(a).lerp(b, t);
      // Follow the round ground, and hang down in the middle.
      p.setLength(a.length() + (b.length() - a.length()) * t - sag * 4 * t * (1 - t));
      if (i) { wire.push(last.clone(), p.clone()); at.push(p.clone().addScaledVector(p, -0.05 / p.length())); } last.copy(p);
    }
  };
  for (const [a, b] of pathsOf(place)) {
    if (new Vector3(...a).distanceTo(new Vector3(...b)) * GLOBE_R > 9) continue;
    if (!place.houses.some((h) => h.dir === b)) continue;
    string(drawnPoint(place, a, 2.25), drawnPoint(place, b, 2.25), 0.5, 0.42);
  }
  for (const [a, b, ha, hb, sag] of more) string(drawnPoint(place, a, ha), drawnPoint(place, b, hb), sag, 0.42);
  // A spiral of lamps on trees near houses.
  const up = new Vector3(), e = new Vector3(), f = new Vector3();
  const near = [...place.trees].sort((a, b) => Math.min(...place.houses.map((h) => new Vector3(...h.dir).distanceTo(new Vector3(...a.dir)))) - Math.min(...place.houses.map((h) => new Vector3(...h.dir).distanceTo(new Vector3(...b.dir)))));
  for (const t of near.slice(0, 9)) {
    up.set(...t.dir); e.set(0, 1, 0.01).cross(up).normalize(); f.copy(up).cross(e);
    for (let i = 0; i < 13; i++) { const k = i / 13, w = k * 15 + rnd(); if (cones) { const r = 0.12 + 0.72 * t.scale * (1 - k) ** 0.8; at.push(drawnPoint(place, t.dir, (0.45 + 1.45 * k) * t.scale).addScaledVector(e, Math.cos(w) * r).addScaledVector(f, Math.sin(w) * r)); continue; }
      const r = 0.95 * t.scale * Math.sin(Math.PI * (0.22 + 0.72 * k)); at.push(drawnPoint(place, t.dir, (1.05 + 1.45 * k) * t.scale).addScaledVector(e, Math.cos(w) * r).addScaledVector(f, Math.sin(w) * r)); }
  }
  const position = new Float32Array(at.length * 3), color = new Float32Array(at.length * 3), c = new Color();
  at.forEach((v, i) => { v.toArray(position, i * 3); c.set(COLORS[i % 5]).toArray(color, i * 3); });

  // `on` runs from 0 to 1 a moment after the front has passed, with a short flash.
  const lit = `float party = partyAt(at), on = smoothstep(.5, 1., party), flash = on * (1. - on) * 4.; float shine = on * (.85 + .15 * sin(uTime * 2.4 + at.x * 5. + at.y * 3.)) + flash;`;
  const bulbs = new InstancedBufferGeometry(), ball = new IcosahedronGeometry(0.075, 1);
  bulbs.setAttribute("position", ball.getAttribute("position")); bulbs.setAttribute("aAt", new InstancedBufferAttribute(position, 3)); bulbs.setAttribute("aTint", new InstancedBufferAttribute(color, 3)); bulbs.instanceCount = at.length;
  const end = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
  const solid = new Mesh(bulbs, new ShaderMaterial({
    uniforms: look,
    vertexShader: `${SHADE} attribute vec3 aAt, aTint; varying vec3 vC, vW; void main() { vec3 at = aAt; ${lit} vC = ${screen ? "aTint * shine * 1.5 + vec3(.9, .8, .6) * shine * .10" : "aTint * shine * 3.2 + vec3(.9, .8, .6) * shine * .5"}; vW = at + position * on; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT\n${SHADE} varying vec3 vC, vW; void main() { gl_FragColor = vec4(shadeFinish(vC, vW), 1.);\n${end}\n}`,
  }));
  const dots = new BufferGeometry(); dots.setAttribute("position", new BufferAttribute(position, 3)); dots.setAttribute("aTint", new BufferAttribute(color, 3));
  const glow = new Points(dots, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, ...(screen ? { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor } : { blending: AdditiveBlending }),
    vertexShader: `${SHADE} attribute vec3 aTint; varying vec3 vC; void main() { vec3 at = position; ${lit} vC = aTint * shine * ${screen ? ".30" : ".55"}; vec4 v = viewMatrix * vec4(at, 1.); v.xyz *= .985; gl_Position = projectionMatrix * v; gl_PointSize = shine > .01 ? clamp(1.05 / (uPixel.y * -v.z), 2., 90.) : 0.; }`,
    fragmentShader: `#define SHADE_FRAGMENT\n${SHADE} varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; gl_FragColor = vec4(vC * (exp(-r * r * 7.) - .001) * smoothstep(1., .8, r), 1.);\n${end}\n}`,
  }));
  glow.renderOrder = 30;

  // The wire: a thin ribbon that faces the camera.
  const line: number[] = [], side: number[] = [], other: number[] = [], index: number[] = [];
  for (let i = 0; i < wire.length; i += 2) { const k = line.length / 3; for (const [a, b] of [[wire[i], wire[i + 1]], [wire[i + 1], wire[i]]]) for (const s of [-1, 1]) { line.push(a.x, a.y, a.z); other.push(b.x, b.y, b.z); side.push(s * (a === wire[i] ? 1 : -1)); } index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const cable = new BufferGeometry(); cable.setAttribute("position", new BufferAttribute(new Float32Array(line), 3)); cable.setAttribute("aOther", new BufferAttribute(new Float32Array(other), 3)); cable.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 1)); cable.setIndex(index);
  const string3d = new Mesh(cable, new ShaderMaterial({
    uniforms: look, side: 2,
    vertexShader: `${SHADE} attribute vec3 aOther; attribute float aSide; varying vec3 vW; void main() { vec4 a = viewMatrix * vec4(position, 1.), b = viewMatrix * vec4(aOther, 1.); vec2 d = normalize(b.xy / -b.z - a.xy / -a.z + 1e-5); a.xy += vec2(-d.y, d.x) * aSide * max(.012, -a.z * uPixel.y * .8) * smoothstep(.3, .6, partyAt(position)); vW = position; gl_Position = projectionMatrix * a; }`,
    fragmentShader: `#define SHADE_FRAGMENT\n${SHADE} varying vec3 vW; void main() { gl_FragColor = vec4(shadeFinish(vec3(.03, .025, .035), vW), 1.);\n${end}\n}`,
  }));
  const group = new Group(); for (const o of [solid, glow, string3d]) { o.frustumCulled = false; group.add(o); }
  ball.dispose();
  return { group, dispose() { for (const o of [solid, glow, string3d]) { o.geometry.dispose(); o.material.dispose(); } } };
}
