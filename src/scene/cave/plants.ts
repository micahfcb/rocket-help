/** Plants that make their own light. They bend away from the hidden fire, and stand up again when it is out. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from "three";
import type { PlaceDef } from "../../contract.ts";
import { caveZ, tunnelCentre } from "../../sim/cave.ts";
import { randomFrom } from "../globe/layout.ts";
import { look, SHADE } from "../shade.ts";
import { hollow } from "./rock.ts";

export type Lamp = { at: Vector3; color: Color; power: number };

class Shape {
  position: number[] = []; normal: number[] = []; info: number[] = []; index: number[] = [];
  /** A tube along points. `glow` along its length. */
  tube(points: Vector3[], radius: (t: number) => number, glow: (t: number) => number, sides: number) {
    const start = this.position.length / 3, t = new Vector3(), a = new Vector3(), b = new Vector3(), n = new Vector3(), last = points.length - 1;
    points.forEach((p, i) => {
      t.copy(points[Math.min(last, i + 1)]).sub(points[Math.max(0, i - 1)]).normalize(); a.set(1, 0.13, 0.2).cross(t).normalize(); b.crossVectors(t, a);
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * 6.28318, r = radius(i / last); n.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w));
        this.position.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); this.normal.push(n.x, n.y, n.z); this.info.push(glow(i / last), Math.max(0, p.y));
        if (i && k) { const q = start + i * (sides + 1) + k; this.index.push(q, q - 1, q - sides - 1, q - 1, q - sides - 2, q - sides - 1); }
      }
    });
  }
  done(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute("aInfo", new BufferAttribute(new Float32Array(this.info), 2)); g.setIndex(this.index); return g;
  }
}

/** Thin stalks that carry hanging drops of light. */
function lanterns(): BufferGeometry {
  const s = new Shape(), rnd = randomFrom(12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + rnd(), high = 1.1 + rnd() * 1.1, out = 0.35 + rnd() * 0.55, dx = Math.cos(a), dz = Math.sin(a);
    const pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8, bow = t > 0.72 ? ((t - 0.72) / 0.28) ** 2 * 0.34 : 0; return new Vector3(dx * out * t ** 1.7 + dx * bow * 0.5, high * Math.sin(t * 1.75) / Math.sin(1.75) - bow, dz * out * t ** 1.7 + dz * bow * 0.5); });
    s.tube(pts, (t) => 0.036 * (1 - t * 0.7) + (t === 0 ? 0.03 : 0), (t) => 0.04 + 0.3 * Math.max(0, t - 0.7), 5);
    const tip = pts[8], size = 0.13 + rnd() * 0.07;
    s.tube(Array.from({ length: 8 }, (_, k) => new Vector3(tip.x, tip.y - (k / 7) * size * 2.7, tip.z)), (t) => size * Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)) ** 0.62 * (0.62 + 0.6 * t), (t) => 0.55 + 0.45 * Math.sin(t * 2.6), 9);
  }
  return s.done();
}

/** Long leaves that curl at the end, with a lit rib and lit dots. */
function ferns(): BufferGeometry {
  const s = new Shape(), rnd = randomFrom(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28 + rnd() * 0.4, long = 0.8 + rnd() * 0.7, dx = Math.cos(a), dz = Math.sin(a);
    const pts = Array.from({ length: 10 }, (_, k) => { const t = k / 9, w = t * 2.7 + 0.25; return new Vector3(dx * long * (t * 0.95 - 0.16 * Math.sin(w * 1.4) * t), long * (0.95 * Math.sin(w * 0.86) * (0.35 + t * 0.4)), dz * long * (t * 0.95 - 0.16 * Math.sin(w * 1.4) * t)); });
    s.tube(pts, (t) => 0.075 * Math.sin(Math.PI * (0.12 + t * 0.86)) + 0.008, (t) => 0.1 + 0.9 * Math.max(0, t - 0.45) * (0.4 + 0.6 * (Math.floor(t * 9) % 2)), 4);
    const end = pts[9]; s.tube(Array.from({ length: 5 }, (_, k) => new Vector3(end.x, end.y - 0.05 + (k / 4) * 0.1, end.z)), (t) => 0.055 * Math.sin(Math.PI * t) + 0.002, () => 1, 7);
  }
  return s.done();
}

/** Round caps close to the ground. */
function caps(): BufferGeometry {
  const s = new Shape(), rnd = randomFrom(8);
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.42, high = 0.12 + rnd() * 0.26, x = Math.cos(a) * r, z = Math.sin(a) * r, size = 0.07 + rnd() * 0.1;
    s.tube([0, 0.5, 1].map((t) => new Vector3(x, high * t, z)), () => 0.022, () => 0.12, 5);
    s.tube(Array.from({ length: 6 }, (_, k) => new Vector3(x, high - 0.015 + (k / 5) * size * 0.72, z)), (t) => size * Math.sqrt(Math.max(0, 1 - t * t)) * (t === 0 ? 0.7 : 1) + 0.001, (t) => 0.35 + 0.65 * (1 - t), 9);
  }
  return s.done();
}

export function createGlowPlants(place: PlaceDef, heat: { value: unknown }, many: number): { group: Group; lamps: Lamp[]; material: ShaderMaterial } {
  const f = hollow(place), rnd = randomFrom(5), Z = caveZ(place), group = new Group(), lamps: Lamp[] = [];
  const teal = new Color("#38e8c8"), violet = new Color("#b07cff"), blue = new Color("#5aa8ff");
  const material = new ShaderMaterial({
    uniforms: { ...look, uHot: heat }, side: DoubleSide, dithering: true,
    vertexShader: `${SHADE} attribute vec2 aInfo; uniform vec4 uHot; varying vec3 vW, vN, vTint, vLit; varying float vGlow;
      void main() {
        mat4 m = modelMatrix * instanceMatrix; vec3 root = m[3].xyz, w = (m * vec4(position, 1.)).xyz; float h = aInfo.y;
        vec3 off = root - uHot.xyz; float d = length(off), bend = uHot.w * smoothstep(13., 3., d) * .55 + .03;
        w += normalize(vec3(off.x, 0., off.z) + 1e-4) * h * h * bend - vec3(0., h * h * bend * .35, 0.);
        w += vec3(sin(uTime * .9 + root.x + h * 1.5), 0., cos(uTime * .7 + root.z + h)) * h * .035 * (1. + uHot.w * smoothstep(13., 3., d) * 1.6);
        vW = w; vN = normalize(mat3(m) * normal); vGlow = aInfo.x * (.82 + .18 * sin(uTime * 1.1 + root.x * 3. + root.z));
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #else
          vTint = vec3(1.);
        #endif
        vLit = spotLight(w, vN); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW, vN, vTint, vLit; varying float vGlow;
      void main() {
        float face = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        vec3 c = (vTint * .12 + .03) * (vLit + .03) + vTint * vGlow * (.35 + 2.2 * vGlow * face * face) + vec3(.8, 1., .95) * pow(vGlow * face, 5.) * 1.4;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  type Root = { at: Vector3; up: Vector3; size: number; color: Color };
  const kinds: { shape: BufferGeometry; roots: Root[] }[] = [{ shape: lanterns(), roots: [] }, { shape: ferns(), roots: [] }, { shape: caps(), roots: [] }];
  const from = new Vector3(), dir = new Vector3(), p = new Vector3();
  /** Walks from open space to the wall and returns the place and the way out of the rock. */
  const wall = (start: Vector3, way: Vector3): { at: Vector3; up: Vector3 } | null => {
    p.copy(start); for (let i = 0; i < 60; i++) { const d = -f(p.x, p.y, p.z); if (d < 0.04) { const e = 0.3, up = new Vector3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize().negate(); return { at: p.clone().addScaledVector(up, -0.06), up }; } p.addScaledVector(way, Math.max(0.05, d * 0.7)); }
    return null;
  };
  /** One group of plants: a large one, a few small ones beside it, one lamp. */
  const cluster = (start: Vector3, way: Vector3, kind: number, color: Color, size: number) => {
    const mid = wall(start, way); if (!mid) return;
    const add = (k: number, r: { at: Vector3; up: Vector3 }, s: number, c: Color) => kinds[k].roots.push({ at: r.at, up: r.up.clone().lerp(new Vector3(0, 1, 0), r.up.y > -0.2 ? 0.55 : 0).normalize(), size: s, color: c });
    add(kind, mid, size, color);
    for (let i = 0; i < Math.round(4 * many); i++) { dir.copy(way).add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.55)).normalize(); const r = wall(start, dir.clone()); if (r) add(rnd() < 0.6 ? 2 : kind, r, size * (0.4 + rnd() * 0.45), rnd() < 0.8 ? color : blue); }
    lamps.push({ at: mid.at.clone().addScaledVector(mid.up, 1.1 * size), color, power: 2.1 * size });
  };
  const L = place.inside.length;
  for (let i = 0; i < 7; i++) {
    const z = -5 - (i / 7) * (L - 6), [x, y] = tunnelCentre(place, z), side = i % 2 ? 1 : -1;
    cluster(from.set(x, y, z).clone(), dir.set(side, i % 3 === 2 ? 0.75 : -0.62, 0).normalize().clone(), i % 3 === 1 ? 1 : 0, i % 3 === 1 ? violet : teal, 0.85);
  }
  for (const [a, kind, s, up] of [[1.95, 1, 1.5, -0.5], [1.2, 0, 1.7, -0.45], [2.95, 0, 1.9, -0.3], [-0.12, 1, 1.7, -0.36], [2.55, 0, 1.45, -0.42], [-2.75, 1, 1.35, -0.36], [0.35, 0, 1.2, -0.4], [-0.5, 1, 1.3, -0.45], [-1.55, 0, 1.6, -0.3], [-1.1, 2, 1.6, -0.1]] as const)
    cluster(new Vector3(0, -1, Z), dir.set(Math.cos(a), up, Math.sin(a)).normalize().clone(), kind, kind === 1 ? violet : teal, s);
  const m = new Matrix4(), q = new Quaternion(), spin = new Quaternion(), Y = new Vector3(0, 1, 0), size = new Vector3();
  for (const k of kinds) {
    const mesh = new InstancedMesh(k.shape, material, k.roots.length); mesh.frustumCulled = false;
    k.roots.forEach((r, i) => { mesh.setMatrixAt(i, m.compose(r.at, q.setFromUnitVectors(Y, r.up).multiply(spin.setFromAxisAngle(Y, rnd() * 6.28)), size.setScalar(r.size))); mesh.setColorAt(i, r.color); });
    group.add(mesh);
  }
  return { group, lamps, material };
}
