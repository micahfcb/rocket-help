/** The launch place: a steel table on a floating island, with steps and a ring of lamps that fills with the launch ring. */
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LevelState } from "../contract.ts";
import { thing } from "./kit.ts";
import { finish } from "./shade.ts";

const LAMPS = 24, FLOOR = -1.24; // the rocket's feet stand here

export function createPad(): { group: Group; update(state: LevelState): void } {
  const group = new Group(); group.name = "pad";
  const steel = finish(new MeshStandardMaterial({ color: "#8b93a3", metalness: 0.8, roughness: 0.52, side: DoubleSide }), { rim: 0.3 });
  const paint = finish(new MeshStandardMaterial({ color: "#c8372e", metalness: 0.1, roughness: 0.5, side: DoubleSide }), { rim: 0.3 });
  const plate = finish(new MeshStandardMaterial({ color: "#3d4150", metalness: 0.6, roughness: 0.62, side: DoubleSide }), {});
  const turned = (points: [number, number][]) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y + FLOOR)), 56);
  const put = (g: BufferGeometry, x: number, y: number, z: number, turn = 0) => g.applyMatrix4(new Matrix4().makeRotationY(turn).setPosition(x, y, z));
  const add = (g: BufferGeometry, m: MeshStandardMaterial) => group.add(new Mesh(g, m));
  add(turned([[0, -0.12], [0.55, -0.12], [0.62, 0], [1.55, 0], [1.6, -0.03]]), plate);
  add(turned([[1.6, -0.03], [1.62, 0.02], [1.9, 0.02], [1.95, -0.03]]), paint);
  add(turned([[1.95, -0.03], [2.0, -0.06], [2.02, -0.24], [1.92, -0.3], [1.7, -0.34], [1.6, -0.7], [1.75, -0.8], [1.8, -1.05]]), steel);
  const legs = Array.from({ length: 8 }, (_, i) => put(new CylinderGeometry(0.06, 0.09, 0.9, 8), Math.cos(i * 0.785) * 1.86, FLOOR - 0.68, Math.sin(i * 0.785) * 1.86));
  const steps = Array.from({ length: 6 }, (_, i) => put(new BoxGeometry(0.34, 0.07, 0.95), -2.18 - i * 0.3, FLOOR - 0.1 - i * 0.17, 0.35));
  const rails = [-0.14, 0.84].map((z) => put(new BoxGeometry(2, 0.09, 0.05).rotateZ(0.515), -2.95, FLOOR - 0.5, z));
  add(mergeGeometries(legs)!, steel); add(mergeGeometries([...steps, ...rails])!, plate);
  // Lamps around the rim show how far the launch ring is.
  const glow = finish(new MeshStandardMaterial({ color: "#20140a", emissive: "#ffffff", emissiveIntensity: 1, roughness: 0.3 }), {
    extra: { name: "padlamp", change(s) { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = vColor.rgb; diffuseColor.rgb = vec3(.05);"); } },
  });
  const lamps = new InstancedMesh(new SphereGeometry(0.055, 10, 8), glow, LAMPS), m = new Matrix4(), c = new Color();
  for (let i = 0; i < LAMPS; i++) { const a = (i / LAMPS) * 6.28318 + 1.57; lamps.setMatrixAt(i, m.makeTranslation(Math.cos(a) * 1.99, FLOOR - 0.12, Math.sin(a) * 1.99)); lamps.setColorAt(i, c.set(0)); }
  group.add(lamps);
  const island = thing("land0"); island.position.set(0.3, FLOOR - 3.1, -0.2); island.scale.setScalar(3.4); group.add(island);
  return {
    group,
    update(s) {
      group.visible = s.rocket.pos[1] < 60;
      for (let i = 0; i < LAMPS; i++) {
        const p = (i + 0.5) / LAMPS, on = s.phase === "launch" && p < s.launchRing, best = Math.abs(p - s.launchBest) < 0.06;
        lamps.setColorAt(i, c.set(best ? "#5dff9a" : "#ff9a2e").multiplyScalar(on ? 3.4 : best ? 0.5 : 0.08));
      }
      lamps.instanceColor!.needsUpdate = true;
    },
  };
}
