/**
 * The clue on the way to the green planet: a lamp of brass and orange rubber, like the nozzle of its boss, swings a red beam
 * through the dark. A glass ball throws the beam back, and the lamp bursts. The rules move it (thing `lamp`), here it is drawn.
 */
import { AdditiveBlending, CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, Vector4 } from "three";
import type { Thing, V3 } from "../contract.ts";
import { finish, look, SHADE } from "./shade.ts";

const MOST = 2, BACK = 0.45;
export type Lamps = { group: Group; update(things: readonly Thing[], time: number, dt: number): void; /** The beam goes back from the ball `at` to the nearest lamp. Gives the place of that lamp. */ bent(at: V3): V3 | null; dispose(): void };

/** A beam between two places, always turned to the eye. x power, y width in metres. */
function ray(): { mesh: Mesh; from: Vector3; to: Vector3; on: Vector4 } {
  const from = new Vector3(), to = new Vector3(), on = new Vector4(0, 1, 1, 0), mesh = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { ...look, uA: { value: from }, uB: { value: to }, uOn: { value: on } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: "uniform vec3 uA, uB; uniform vec4 uOn; varying vec2 vQ; varying vec3 vW; void main() { vQ = vec2(position.x * 2., position.y + .5); vec3 p = mix(uA, uB, vQ.y), side = normalize(cross(uB - uA, cameraPosition - p)); vW = p + side * position.x * uOn.y; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform vec4 uOn; varying vec2 vQ; varying vec3 vW;
      void main() { float r = abs(vQ.x), core = exp(-r * r * 30.), halo = exp(-r * r * 5.) * (1. - r) * .42; gl_FragColor = vec4(shadeGrade((vec3(3., 1.2, 1.3) * core + vec3(2.4, .16, .36) * halo) * uOn.x * smoothstep(uOn.z + .01, uOn.z - .01, vQ.y)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; return { mesh, from, to, on };
}

export function createLamps(): Lamps {
  const group = new Group(); group.name = "lamps";
  const brass = finish(new MeshStandardMaterial({ color: "#d8963a", metalness: 0.7, roughness: 0.32 }), { rim: 0.9 }), rubber = finish(new MeshStandardMaterial({ color: "#e8641c", roughness: 0.5 }), { rim: 0.9 }), glass = finish(new MeshStandardMaterial({ color: "#ff5a6a", emissive: "#ff2a3a", emissiveIntensity: 2.4, roughness: 0.2 }), { rim: 0.4 });
  const parts = [[new CylinderGeometry(0.62, 0.34, 0.9, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.70), brass], [new TorusGeometry(0.62, 0.11, 8, 24).translate(0, 0, 1.15), rubber], [new CylinderGeometry(0.46, 0.62, 1.2, 18).rotateX(Math.PI / 2).translate(0, 0, -0.3), rubber], [new TorusGeometry(0.60, 0.07, 6, 22).translate(0, 0, -0.55), brass], [new TorusGeometry(0.55, 0.07, 6, 22).translate(0, 0, -0.05), brass], [new SphereGeometry(0.44, 16, 12).translate(0, 0, 0.55), glass]] as const;
  const lamps = Array.from({ length: MOST }, () => { const root = new Group(); for (const [g, m] of parts) root.add(new Mesh(g, m)); root.visible = false; const beam = ray(); group.add(root, beam.mesh); return { root, beam, at: new Vector3(), seen: 0 }; }), back = ray(); group.add(back.mesh);
  const m = new Matrix4(), aim = new Vector3(), zero = new Vector3(), /** Lamp and ball fly with the rocket: the beam that goes back flies with them. */ drift = new Vector3(), up = new Vector3(0, 0, 1); let age = 9;
  return {
    group,
    update(things, time, dt) {
      let n = 0;
      for (const t of things) {
        if (t.kind !== "lamp" || n >= MOST) continue; const l = lamps[n++], bright = Math.min(1, Math.max(0, t.alert)); if (l.root.visible) drift.set(...t.pos).sub(l.at); l.root.visible = true; l.at.set(...t.pos); l.root.position.copy(l.at); l.root.scale.setScalar(t.r * 1.25 * (1 + 0.04 * bright * Math.sin(time * 30)));
        if (t.aim) aim.set(...t.aim).sub(l.at).normalize(); else aim.set(0, -1, 0); l.root.quaternion.setFromRotationMatrix(m.lookAt(aim, zero, up));
        l.beam.mesh.visible = !!t.aim && bright > 0.02; l.beam.from.copy(l.at).addScaledVector(aim, t.r * 1.5); if (t.aim) l.beam.to.set(...t.aim); l.beam.on.set(0.25 + 0.95 * bright, 0.45 + 0.75 * bright, 2, 0);
      }
      for (; n < MOST; n++) lamps[n].root.visible = lamps[n].beam.mesh.visible = false;
      age += dt; back.mesh.visible = age < BACK; back.from.add(drift); back.to.add(drift); if (back.mesh.visible) back.on.set(1.5 * (1 - age / BACK), 1.7, Math.min(1.02, age / 0.12), 0);
    },
    bent(at) { let best: Vector3 | null = null, least = 60; aim.set(...at); for (const l of lamps) { const d = l.at.distanceTo(aim); if (d < least) { least = d; best = l.at; } } if (!best) return null; back.from.copy(aim); back.to.copy(best); age = 0; return [best.x, best.y, best.z]; },
    dispose() { for (const [g] of parts) g.dispose(); for (const x of [brass, rubber, glass, back.mesh.geometry, back.mesh.material as ShaderMaterial]) x.dispose(); for (const l of lamps) { l.beam.mesh.geometry.dispose(); (l.beam.mesh.material as ShaderMaterial).dispose(); } group.removeFromParent(); },
  };
}
