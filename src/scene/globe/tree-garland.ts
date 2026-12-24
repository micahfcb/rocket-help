/**
 * The garland of lamps that lies over the branches, one for each fire that runs like along a fuse. Behind the fire the rope is black and its lamps have burst, the front glows, and the lamps before it flicker: they show where it goes next.
 * The same face as ribbons.ts.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, type InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { has, many } from "../kit.ts";
import { finish, look } from "../shade.ts";
import { createTreeLights } from "../tree.ts";
import type { Ribbons } from "./ribbons.ts";
import { drawnPoint } from "./shape.ts";

const STEP = 0.16, LAMP = 0.74, SIZE = 2.1, SIDES = 5, THICK = 0.075;
export function createGarland(place: PlaceDef, tier: Tier): Ribbons & { /** Called with each lamp that bursts. */ pops: Vector3[] } {
  const group = new Group(), fuses = place.fires.flatMap((f, fire) => (f.way?.kind === "fuse" ? [{ fire, path: f.way.path }] : [])), burnt = { value: new Vector3(0, 0, -9) }, pops: Vector3[] = []; group.name = "garland";
  const none = { group, count: 0, update() {}, front: () => false, dispose() {}, pops }; if (!fuses.length) return none;
  const { fire, path } = fuses[0], curve = new CatmullRomCurve3(path.map((d) => drawnPoint(place, d, 0)), false, "centripetal"), long = curve.getLength(), n = Math.round(long / STEP), line: Vector3[] = [], p = new Vector3(), up = new Vector3(), way = new Vector3(), side = new Vector3(), v = new Vector3();
  // It lies over the tips of the branches and hangs down between them.
  const high = (m: number) => 1.42 - 0.40 * Math.abs(Math.sin((m / 2.05) * Math.PI)) ** 0.8;
  for (let k = 0; k <= n; k++) { curve.getPointAt(k / n, p); curve.getTangentAt(k / n, way); up.copy(p).normalize(); side.crossVectors(way, up).normalize(); p.addScaledVector(side, 0.30 * Math.sin(k * STEP * 1.1) * Math.min(1, k / 8, (n - k) / 8)); line.push(drawnPoint(place, p.normalize().toArray(), high(k * STEP))); }
  const at: number[] = [], normal: number[] = [], along: number[] = [], index: number[] = [];
  line.forEach((q, k) => { way.copy(line[Math.min(n, k + 1)]).sub(line[Math.max(0, k - 1)]).normalize(); up.copy(q).normalize(); side.crossVectors(way, up).normalize(); up.crossVectors(side, way); for (let j = 0; j < SIDES; j++) { const a = (j / SIDES) * 6.2832 + k * 0.5; v.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); at.push(q.x + v.x * THICK, q.y + v.y * THICK, q.z + v.z * THICK); normal.push(v.x, v.y, v.z); along.push(k * STEP, j / SIDES); if (k) { const b = k * SIDES + j, c = k * SIDES + ((j + 1) % SIDES); index.push(b - SIDES, c - SIDES, b, c - SIDES, c, b); } } });
  const shape = new BufferGeometry(); shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); shape.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3)); shape.setAttribute("aRope", new BufferAttribute(new Float32Array(along), 2)); shape.setIndex(index);
  const cord = finish(new MeshLambertMaterial({ color: "#ffffff" }), { rim: 0.4, extra: { name: "garland", change(s) {
    s.uniforms.uBurnt = burnt; s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec2 aRope; varying vec2 vRope;\nvoid main() { vRope = aRope;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vRope; uniform vec3 uBurnt;\nvoid main() {").replace("#include <map_fragment>", `
      float gone = uBurnt.x - vRope.x, ash = smoothstep(-.05, .10, gone) * step(.001, uBurnt.x); diffuseColor.rgb = mix(mix(vec3(.030, .20, .085), vec3(.62, .40, .10), step(.62, fract(vRope.x * 3.2 + vRope.y))), vec3(.014, .012, .014), ash); diffuseColor.rgb *= 1. - .5 * step(-1., uBurnt.z) * smoothstep(1.2, .6, abs(vRope.x - uBurnt.z));`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += (uBurnt.y * smoothstep(-.35, .0, gone) * exp(-max(gone, 0.) * 1.6) * vec3(4.2, 1.5, .25) + ash * exp(-max(gone, 0.) * .45) * vec3(1.1, .16, .02) * (.4 + .6 * sin(uTime * 5. + vRope.x * 7.) * .5));");
  } } });
  const rope = new Mesh(shape, cord); rope.name = "garland"; group.add(rope);
  const count = Math.floor(long / LAMP), feet = Array.from({ length: count }, (_, i) => { const m = (i + 0.5) * LAMP, k = Math.min(n, Math.round(m / STEP)); return { m, at: line[k], turn: i * 1.9 }; }), lamps: InstancedMesh[] = has("garlandlamp") ? many("garlandlamp", count) : [], m4 = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), one = new Vector3(), Y = new Vector3(0, 1, 0), c = new Color(), tints = ["#ffffff", "#58d8b0", "#ff7890"];
  for (const x of lamps) { x.frustumCulled = false; group.add(x); }
  const spots = Float32Array.from(feet.flatMap((f) => { const u = f.at.clone().normalize(); return f.at.clone().addScaledVector(u, -0.42 * SIZE).toArray(); })), lights = createTreeLights(spots, tier); lights.points.name = "garland lights"; group.add(lights.points);
  const dead = new Uint8Array(count), now = (s: LevelState) => s.ribbons?.find((r) => r.fire === fire);
  return {
    group, count: 1, pops,
    update(state) {
      const r = now(state), b = burnt.value, t = look.uTime.value; b.x = r?.burnt ?? 0; b.y += ((r?.front ? 1 : 0) - b.y) * 0.12; b.z = r?.cut ?? -9; let out = 0; pops.length = 0;
      feet.forEach((f, i) => {
        const lost = b.x > 0 && f.m < b.x + 0.1; if (lost && !dead[i]) pops.push(f.at); dead[i] = lost ? 1 : 0; if (lost) out = i + 1;
        const ahead = f.m - b.x, near = r?.front ? Math.max(0, 1 - ahead / 5) : 0; up.copy(f.at).normalize(); q.setFromUnitVectors(Y, up).multiply(q2.setFromAxisAngle(Y, f.turn)); q.multiply(q2.setFromAxisAngle(v.set(1, 0, 0), 0.10 * Math.sin(t * 1.3 + i * 1.7) + 0.30 * near * Math.sin(t * 17 + i))); const size = SIZE * (lost ? 0.62 : 1);
        m4.compose(f.at, q, one.set(size, size, size)); c.set(lost ? "#14100f" : tints[i % 3]); if (!lost && near > 0) c.multiplyScalar(0.7 + 0.6 * near * (0.5 + 0.5 * Math.sin(t * 21 + i * 3)));
        for (const x of lamps) { x.setMatrixAt(i, m4); x.setColorAt(i, c); }
      });
      for (const x of lamps) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; } lights.points.geometry.setDrawRange(out, count - out);
    },
    front(state, i, out) { const r = now(state); if (i || !r?.front) return false; const k = Math.min(n - 0.001, r.burnt / STEP), a = line[Math.floor(k)], b = line[Math.floor(k) + 1], t = k % 1; v.copy(a).lerp(b, t); out[0] = v.x; out[1] = v.y; out[2] = v.z; return true; },
    dispose() { shape.dispose(); cord.dispose(); lights.dispose(); for (const x of lamps) x.dispose(); },
  };
}
