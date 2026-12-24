/**
 * The way to the light that the player needs next, when it stands behind the ball or far away: a column of gold light over it, high enough to stand over the horizon,
 * and gold arrows that run over the sand from the rocket to it. One draw call, and nothing while the light is near or red.
 */
import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { GLOBE_R, type Dir, type LevelState, type PlaceDef } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { drawnRadius } from "./shape.ts";

const ARROWS = 9, FIRST = 2.4, STEP = 1.75, /** Metres over the ball at which it begins to show, and where it is whole. */ FROM = 9, WHOLE = 13, HIGH = 19;

export function createGuide(place: PlaceDef, signals: Vector3[]) {
  const quad = new PlaneGeometry(2, 2), shape = new InstancedBufferGeometry(), n = ARROWS + 1, at = new InstancedBufferAttribute(new Float32Array(n * 3), 3), way = new InstancedBufferAttribute(new Float32Array(n * 3), 3), kind = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
  shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position")); shape.setAttribute("aAt", at); shape.setAttribute("aWay", way); shape.setAttribute("aKind", kind); shape.instanceCount = 0;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `attribute vec3 aAt, aWay, aKind; varying vec2 vQ; varying vec3 vK;
      void main() { vec3 u = normalize(aAt), p; vQ = position.xy; vK = aKind;
        if (aKind.x < .5) { vec3 s = cross(aWay, u); p = aAt + s * position.x * .62 + aWay * position.y * .62; }
        else { vec3 s = normalize(cross(u, cameraPosition - aAt)); p = aAt + s * position.x * 1.25 + u * (position.y * .5 + .5) * ${HIGH.toFixed(1)}; }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec3 vK;
      void main() {
        vec3 gold = vec3(2.3, 1.35, .16); vec4 c;
        if (vK.x < .5) {
          // An arrow head without a shaft, dark around it, so that it reads on pale sand too. A wave of light runs along the row.
          float x = abs(vQ.x), y = vQ.y + x * .85 - .30, w = fwidth(y) + .01, run = pow(.5 + .5 * cos((vK.y * 1.1 - uTime * 7.)), 3.);
          float dark = smoothstep(-.62 - w, -.62 + w, y) * smoothstep(.34 + w, .34 - w, y) * smoothstep(.98, .92, x), core = smoothstep(-.44 - w, -.44 + w, y) * smoothstep(.16 + w, .16 - w, y) * smoothstep(.86, .80, x);
          c = vec4(mix(vec3(.16, .05, .01), gold * (.62 + .75 * run), core), max(dark * .62, core) * vK.z);
        } else {
          float y = vQ.y * .5 + .5, x = abs(vQ.x), beat = .8 + .2 * sin(uTime * 6. - y * 14.); float a = (smoothstep(1., .0, x) * .34 + smoothstep(.34, .18, x) * .62) * (1. - y * y) * smoothstep(.0, .05, y);
          c = vec4(mix(vec3(2.4, .92, .05), gold * 1.2, smoothstep(.4, .0, x)), min(1., a * 1.25) * beat * vK.z); // more orange at its edge, or it turns green before the blue sky
        }
        if (c.a < .01) discard; gl_FragColor = vec4(shadeGrade(c.rgb), c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 25; mesh.name = "guide"; mesh.visible = false;
  const a = new Vector3(), b = new Vector3(), t = new Vector3(), p = new Vector3(); let on = 0, last = -1;
  return {
    mesh,
    /** `next`: the light that is asked for, or -1. */
    update(s: LevelState, next: number, dt: number) {
      a.set(...s.rocket.pos).normalize(); if (next >= 0 && next !== last && on < 0.05) last = next;
      if (last < 0) return; b.copy(signals[last]).normalize(); const far = a.angleTo(b) * GLOBE_R, want = next === last && s.phase === "planet" ? Math.min(1, Math.max(0, (far - FROM) / (WHOLE - FROM))) : 0;
      on += (want - on) * (1 - Math.exp(-6 * dt)); mesh.visible = on > 0.02; if (!mesh.visible) { shape.instanceCount = 0; return; }
      t.crossVectors(a, b).normalize(); let k = 0; at.setXYZ(k, signals[last].x, signals[last].y, signals[last].z); kind.setXYZ(k++, 1, 0, on);
      for (let i = 0; i < ARROWS; i++) {
        const m = FIRST + i * STEP; if (m > far - 2.5) break; p.copy(a).applyAxisAngle(t, m / GLOBE_R); const r = drawnRadius(place, p.toArray() as Dir) + 0.14; at.setXYZ(k, p.x * r, p.y * r, p.z * r);
        p.cross(t).negate(); way.setXYZ(k, p.x, p.y, p.z); kind.setXYZ(k++, 0, i, on * Math.min(1, (far - 2.5 - m) / 2) * Math.min(1, 1.3 - i * 0.09));
      }
      shape.instanceCount = k; at.needsUpdate = way.needsUpdate = kind.needsUpdate = true;
    },
    dispose() { quad.dispose(); shape.dispose(); mesh.material.dispose(); },
  };
}
