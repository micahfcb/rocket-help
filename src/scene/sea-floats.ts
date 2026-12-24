/**
 * The way to the sea planet: soft banks of fog drift through space, buoys with a lamp hang in them, and small shy umbrellas open and shut.
 * A dark buoy sits in thick fog. When its lamp is lit, the fog goes apart and shows what it has hidden. The rules move the things `buoy` and `parasol`.
 */
import { Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3, type Camera } from "three";
import type { Thing, Tier } from "../contract.ts";
import { UPSCREEN } from "./fx/fires.ts";
import { PRE, SOFT } from "./globe/sea-arena.ts";
import { has, many, thing } from "./kit.ts";
import { CREAM, pole, put, RED, sewBits, TEAL, WOOD, type Bit } from "./globe/sea-props.ts";
import { look, SHADE } from "./shade.ts";

const BUOYS = 4, SHY = 4, PUFFS = 7;
export type SeaFloats = { group: Group; update(things: readonly Thing[], camera: Camera, time: number, dt: number): void; dispose(): void };

/** Red and cream, with a cage for the lamp. 1 is about its radius. */
const buoy = (): Bit[] => {
  const ring = (pts: [number, number][]) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), 26), out: Bit[] = [{ shape: ring([[0, -0.62], [0.42, -0.58], [0.72, -0.36], [0.80, -0.10]]), color: RED }, { shape: ring([[0.80, -0.10], [0.78, 0.10], [0.66, 0.24]]), color: CREAM }, { shape: ring([[0.66, 0.24], [0.40, 0.36], [0.27, 0.62], [0.24, 0.70], [0.34, 0.72], [0.34, 0.78], [0, 0.78]]), color: RED }, { shape: put(new TorusGeometry(0.80, 0.07, 8, 28), 0, -0.10, 0, Math.PI / 2), color: "#e8c890" }, { shape: ring([[0.42, 1.36], [0.30, 1.50], [0.06, 1.60], [0, 1.60]]), color: TEAL }];
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.4; out.push({ shape: pole(0.028, 0.028, 0.62, Math.sin(a) * 0.32, 1.06, Math.cos(a) * 0.32, 5), color: "#2a3a48" }); } return out;
};
/** A small umbrella. Its cover is a mesh of its own, so that it can open. */
const stick = (): Bit[] => [{ shape: pole(0.035, 0.035, 1.6, 0, -0.1, 0, 7), color: WOOD }, { shape: put(new TorusGeometry(0.17, 0.04, 6, 14, Math.PI), 0.17, -0.90, 0, Math.PI), color: WOOD }, { shape: put(new SphereGeometry(0.055, 8, 6), 0, 0.76, 0), color: "#e8c070" }];
const cover = (a: string): Bit[] => { const out: Bit[] = []; for (let i = 0; i < 8; i++) { const g = new LatheGeometry([[0.0, 0.70], [0.32, 0.64], [0.62, 0.46], [0.86, 0.20], [0.95, 0.02], [0.90, 0.05], [0.58, 0.40], [0, 0.62]].map(([r, y]) => new Vector2(r, y)), 3, (i * Math.PI) / 4, Math.PI / 4); out.push({ shape: g, color: i % 2 ? CREAM : a }); } for (const x of [-1, 1]) out.push({ shape: put(new SphereGeometry(0.075, 10, 8), x * 0.17, 0.42, -0.64), color: "#1c2630" }); return out; };

export function createSeaFloats(tier: Tier): SeaFloats {
  const group = new Group(), low = tier === "low", up = new Vector3(...UPSCREEN), Y = new Vector3(0, 1, 0), stand = new Quaternion().setFromUnitVectors(Y, up); group.name = "sea floats";
  const shapeB = sewBits([{ bits: buoy(), at: new Matrix4() }]), buoys = Array.from({ length: BUOYS }, () => { const m = has("buoy") ? thing("buoy") : new Mesh(shapeB.geometry, shapeB.material); m.visible = false; group.add(m); return { mesh: m, id: -1, lit: 0 }; });
  const lampMat = new MeshBasicMaterial({ color: "#ffffff" }), glass = has("buoylit"), /** The real bulb has its place in its own shape. */ bulbs = glass ? many("buoylit", BUOYS)[0] : new InstancedMesh(new SphereGeometry(0.24, 16, 12), lampMat, BUOYS), bulbUp = glass ? 0 : 1.05; bulbs.frustumCulled = false; group.add(bulbs); for (let i = 0; i < BUOYS; i++) bulbs.setColorAt(i, new Color("#33506a"));
  const rod = sewBits([{ bits: stick(), at: new Matrix4() }]), covers = ["#e0604a", "#2f8a9c"].map((c) => sewBits([{ bits: cover(c), at: new Matrix4() }])), shy = Array.from({ length: SHY }, (_, i) => { const root = new Group(), real = has("parasol") && has("parasolhat0") && has("parasolhat1"), hat = real ? thing(`parasolhat${i % 2}`) : new Mesh(covers[i % 2].geometry, covers[0].material); root.add(real ? thing("parasol") : new Mesh(rod.geometry, rod.material), hat); root.visible = false; group.add(root); return { root, hat, open: 0 }; });

  // Fog: free banks beside the path, and soft balls around each dark buoy. aAt: place and size, aKind: cover, width, seed.
  const free = low ? 7 : 14, count = free + BUOYS * PUFFS, shape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2), aAt = new InstancedBufferAttribute(new Float32Array(count * 4), 4), aKind = new InstancedBufferAttribute(new Float32Array(count * 4), 4); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position")); shape.setAttribute("aAt", aAt); shape.setAttribute("aKind", aKind); shape.instanceCount = count;
  const fog = new Mesh(shape, new ShaderMaterial({
    ...PRE, uniforms: look,
    vertexShader: "attribute vec4 aAt, aKind; varying vec2 vQ; varying vec3 vW; varying vec4 vK; void main() { vQ = position.xy; vK = aKind; vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), rise = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vW = aAt.xyz + (side * position.x * aKind.y + rise * position.y) * aAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vW; varying vec4 vK;
      void main() { if (vK.x < .004) discard;
        if (vK.w > 1.5) { float r = length(vQ), g = (exp(-r * r * 26.) * 1.1 + exp(-r * r * 5.) * .42) * smoothstep(1., .6, r) * vK.x, cover = min(.85, g); vec3 c = mix(vec3(1.9, .95, .30), vec3(2.6, 2.1, 1.3), exp(-r * r * 30.));${SOFT}
          return; }
        vec4 a = texture2D(uNoise, vQ * vec2(.26 * vK.y, .26) + vK.z * 7. + uTime * vec2(.012, .005)); float cover = smoothstep(1., .2, length(vQ) + (a.r - .5) * .85) * smoothstep(1., .75, max(abs(vQ.x), abs(vQ.y))) * (.72 + .4 * a.g) * vK.x;
        vec3 c = mix(vec3(.12, .30, .58), vec3(.50, .74, .95), clamp(.5 + vQ.y * .4 + (a.g - .5) * .8, 0., 1.)) + spotLight(vW, normalize(cameraPosition - vW)) * .35; cover = min(cover, .96);${SOFT} }`,
  })); fog.frustumCulled = false; fog.renderOrder = 22.5; group.add(fog);
  const seeds = Array.from({ length: count }, (_, i) => ({ a: (i * 0.618) % 1, b: (i * 0.377 + 0.2) % 1, c: (i * 0.755 + 0.4) % 1 })), SPAN = 90;

  const m = new Matrix4(), q = new Quaternion(), own = new Quaternion(), p = new Vector3(), s = new Vector3(), c = new Color(), dark = new Color("#33506a"), bright = new Color("#ffd890").multiplyScalar(2.4), gone = new Matrix4().makeScale(0, 0, 0);
  return {
    group,
    update(things, camera, time, dt) {
      let n = 0, k = 0;
      for (const t of things) {
        const kind = t.kind as string, [x, y, z] = t.pos;
        if (kind === "buoy" && n < BUOYS) {
          const b = buoys[n], lit = Math.min(1, Math.max(0, (t as { lit?: number }).lit ?? 0)); if (b.id !== t.id) { b.id = t.id; b.lit = lit; } b.lit += (lit - b.lit) * (1 - Math.exp(-7 * dt)); b.mesh.visible = true;
          q.setFromAxisAngle(s.set(0, 0, 1), Math.sin(time * 1.1 + t.id) * 0.22).multiply(stand).multiply(own.setFromAxisAngle(Y, t.id)); b.mesh.quaternion.copy(q); b.mesh.position.set(x, y, z); b.mesh.scale.setScalar(t.r * 0.95);
          const pop = 1 + 0.5 * Math.max(0, lit - b.lit); bulbs.setMatrixAt(n, m.compose(p.set(0, bulbUp * t.r * 0.95, 0).applyQuaternion(q).add(b.mesh.position), q, s.setScalar(glass ? t.r * 0.95 * (1.01 + 0.04 * (pop - 1)) : t.r * pop))); bulbs.setColorAt(n, c.copy(dark).lerp(bright, b.lit));
          // Lit: the balls of fog go apart and melt.
          for (let i = 0; i < PUFFS - 1; i++) { const j = free + n * PUFFS + i, h = seeds[j], a = i * 2.4 + time * 0.12, far = (i ? 1.0 + 0.5 * h.a : 0) * t.r * (1 + 2.2 * b.lit); aAt.setXYZW(j, x + Math.sin(a) * far, y - 0.8 * t.r + (h.b - 0.5) * t.r, z + 0.9 * t.r + Math.cos(a) * far * 0.8, t.r * (i ? 1.45 + 0.5 * h.c : 2.0)); aKind.setXYZW(j, 0.88 * (1 - b.lit) ** 1.6, 1.25, h.c, 1); }
          // Its lamp: a weak light that blinks in the fog and says "here", or a bright one.
          const j = free + n * PUFFS + PUFFS - 1, blink = 0.16 + 0.30 * Math.max(0, Math.sin(time * 2.6)); p.set(0, 1.05 * t.r * 0.95, 0).applyQuaternion(q).add(b.mesh.position); aAt.setXYZW(j, p.x, p.y - 0.9 * t.r, p.z + 0.3, t.r * (0.9 + 0.55 * b.lit)); aKind.setXYZW(j, blink + (0.80 - blink) * b.lit, 1, 0, 2);
          n++;
        } else if (kind === "parasol" && k < SHY) {
          const o = shy[k++], want = Math.min(1, Math.max(0, t.alert)); o.root.visible = true; o.open += (want - o.open) * (1 - Math.exp(-9 * dt)); const w = 0.26 + 0.74 * o.open; o.hat.scale.set(w, 1.75 - 0.75 * o.open, w); o.hat.position.y = -0.50 * (1 - o.open);
          o.root.position.set(x, y + 0.25 * Math.sin(time * 1.3 + t.id), z); o.root.scale.setScalar(t.r * 1.1); o.root.quaternion.setFromAxisAngle(s.set(0, 0, 1), 0.35 * Math.sin(time * 0.8 + t.id * 2)).multiply(stand).multiply(q.setFromAxisAngle(Y, 0.4 * Math.sin(time * 0.5 + t.id) * (1 - 0.5 * o.open)));
        }
      }
      for (let i = n; i < BUOYS; i++) { buoys[i].mesh.visible = false; buoys[i].id = -1; bulbs.setMatrixAt(i, gone); for (let j = 0; j < PUFFS; j++) aKind.setX(free + i * PUFFS + j, 0); } for (let i = k; i < SHY; i++) shy[i].root.visible = false;
      // The free banks stand beside the path and wrap around with the eye. Near the eye they fade, so that nothing ever covers the way.
      const y0 = camera.position.y; for (let i = 0; i < free; i++) { const h = seeds[i], y = y0 + 8 + ((((i / free) * SPAN - y0) % SPAN) + SPAN) % SPAN, side = i % 2 ? 1 : -1, d = y - y0; aAt.setXYZW(i, side * (11 + 8 * h.b) + Math.sin(time * 0.1 + i) * 1.5, y, -5 + 9 * (h.c - 0.5), 3.6 + 2.2 * h.a); aKind.setXYZW(i, 0.34 * Math.min(1, Math.max(0, (d - 9) / 10)) * Math.min(1, (SPAN + 8 - d) / 25), 2.2 + h.c, h.b, 0); }
      aAt.needsUpdate = aKind.needsUpdate = true; bulbs.instanceMatrix.needsUpdate = true; bulbs.instanceColor!.needsUpdate = true;
    },
    dispose() { for (const g of [shapeB.geometry, rod.geometry, ...covers.map((x) => x.geometry), shape]) g.dispose(); if (!glass) bulbs.geometry.dispose(); lampMat.dispose(); bulbs.dispose(); (fog.material as ShaderMaterial).dispose(); },
  };
}
