/**
 * The way to the autumn planet: streams of leaves cross space in long soft bows, and small puffballs sniff, breathe in and sneeze.
 * The rules own both: `state.streams` with the middle line `streamAt` in src/sim/streams.ts (the same formula stands in the shader here), and the things `puffball`.
 * All leaves are one draw call, the pale strokes of wind in the streams a second one.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Object3D } from "three";
import type { LevelState, Tier, V3 } from "../contract.ts";
import { FREE, leafShape, LEAF_TINT } from "./globe/autumn-leaves.ts";
import { randomFrom } from "./globe/layout.ts";
import { put, sewBits, type Bit } from "./globe/sea-props.ts";
import { seaHero } from "./hero-hole.ts";
import { has, thing } from "./kit.ts";
import { posePuffball } from "./puffball.ts";
import { look, SHADE } from "./shade.ts";

/** Streams, puffballs and sneezes that can be in sight. The rules never have more. */
const STREAMS = 3, BALLS = 4, SNEEZES = 3, COUNT: Record<Tier, number> = { low: 170, mid: 300, high: 460 }, SNEEZE = 26, STROKES = 5, STEPS = 26;
export type AutumnFloats = { group: Group; /** A puffball sneezes here. */ sneeze(at: V3): void; update(state: LevelState, time: number, dt: number): void; dispose(): void };

/** The middle of a stream, k from 0 to 1. The same as `streamAt`. */
const LINE = /* glsl */ `uniform vec4 uFrom[${STREAMS}], uTo[${STREAMS}];
      vec4 fromOf(float i) { return i < .5 ? uFrom[0] : i < 1.5 ? uFrom[1] : uFrom[2]; } vec4 toOf(float i) { return i < .5 ? uTo[0] : i < 1.5 ? uTo[1] : uTo[2]; }
      vec3 line(vec3 a, vec3 b, float k) { float s = k * k * (3. - 2. * k); return vec3(mix(a.x, b.x, s) + sin(k * 6.28319) * .9, mix(a.y, b.y, k), mix(a.z, b.z, s) + sin(k * 3.14159) * .8); }`;

const ball = (): Bit[] => [{ shape: put(new SphereGeometry(0.5, 20, 14), 0, 0, 0, 0, 0, 0, 1, 0.92, 1), color: "#e8d8b8" }, { shape: put(new SphereGeometry(0.14, 12, 8), 0, 0, 0.5), color: "#d8906a" }, ...[-1, 1].map((x) => ({ shape: put(new SphereGeometry(0.06, 10, 8), x * 0.2, 0.14, 0.43), color: "#1c1a20" })), ...[0, 1, 2, 3, 4].map((i) => ({ shape: put(new SphereGeometry(0.10, 8, 6), Math.sin(i * 1.26) * 0.36, 0.3, Math.cos(i * 1.26) * 0.36, 0, 0, 0, 1, 0.5, 1), color: "#a8703c" }))];

export function createAutumnFloats(tier: Tier): AutumnFloats {
  const group = new Group(), rnd = randomFrom(88), each = COUNT[tier], n = STREAMS * each + SNEEZES * SNEEZE, home = new Float32Array(n * 4), kind = new Float32Array(n * 2); group.name = "autumn floats";
  // x along the stream, y around it, z across it, w seed. kind x: the stream, or 10 and more for a sneeze.
  for (let i = 0; i < n; i++) { const s = i - STREAMS * each; home.set([rnd(), rnd() * 6.283, Math.sqrt(rnd()), rnd()], i * 4); kind.set([s < 0 ? Math.floor(i / each) : 10 + Math.floor(s / SNEEZE), rnd()], i * 2); }
  const shape = new InstancedBufferGeometry(); leafShape(shape); shape.setAttribute("aHome", new InstancedBufferAttribute(home, 4)); shape.setAttribute("aKind", new InstancedBufferAttribute(kind, 2)); shape.instanceCount = n;
  const from = Array.from({ length: STREAMS }, () => new Vector4()), to = Array.from({ length: STREAMS }, () => new Vector4()), puffs = Array.from({ length: SNEEZES }, () => new Vector4(0, 0, 0, 9)), lines = { uFrom: { value: from }, uTo: { value: to } };
  const leaves = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, ...lines, uPuff: { value: puffs }, uSeaHero: seaHero, uLarge: { value: tier === "low" ? 0.44 : 0.36 } }, side: DoubleSide, dithering: true,
    vertexShader: `${SHADE} ${FREE} ${LINE} attribute vec4 aHome; attribute vec2 aKind; uniform vec4 uPuff[${SNEEZES}], uSeaHero; uniform float uLarge; varying vec3 vC, vW;
      void main() {
        float seed = aHome.w, t = uTime * (.7 + .6 * seed) + seed * 40., size = uLarge * (.6 + .8 * aKind.y), lift = 0.; vec3 at, way, up = vec3(0., .42, .908);
        if (aKind.x < 9.) {
          vec4 a = fromOf(aKind.x), b = toOf(aKind.x); if (a.w < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
          // They run up the stream and wind around its middle. Where the rocket is in it they run faster.
          float k = fract(aHome.x + uTime * (.20 + .05 * seed)), turn = aHome.y + k * 9. + uTime * .5, r = b.w * (.25 + .75 * aHome.z) * (.88 + .12 * sin(t)); vec3 mid = line(a.xyz, b.xyz, k), next = line(a.xyz, b.xyz, k + .012); way = normalize(next - mid); vec3 e = normalize(cross(way, vec3(0., 0., 1.))), g = cross(e, way);
          at = mid + (e * cos(turn) + g * sin(turn)) * r; way = normalize(way * 1.6 + (g * cos(turn) - e * sin(turn)) * .8); size *= a.w * smoothstep(0., .06, k) * smoothstep(1., .93, k); lift = .30 + .5 * smoothstep(1., 2., a.w);
        } else {
          vec4 p = aKind.x < 10.5 ? uPuff[0] : aKind.x < 11.5 ? uPuff[1] : uPuff[2]; if (p.w > 2.2) { gl_Position = vec4(2., 2., 2., 1.); return; }
          // Out of the hole in the head, wide, and slower and slower.
          float far = 4.4 * (1. - exp(-p.w * (1.6 + seed))); vec3 out1 = normalize(vec3(cos(aHome.y) * (.3 + aHome.z), 1.1 + .6 * seed, sin(aHome.y) * .7 + .4)); at = p.xyz + out1 * far + vec3(sin(t * 3.), 0., 0.) * .25; way = normalize(out1 + vec3(cos(t * 3.), 0., 0.) * .5); size *= 1.25 * smoothstep(0., .06, p.w) * smoothstep(2.2, 1.2, p.w); lift = .5;
        }
        { float d = distance(at, cameraPosition); size = min(size, d * .036) * smoothstep(3., 6., d); size *= mix(1., free(at, uSeaHero.xyz, 1.7), uSeaHero.w); if (size < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } }
        vec3 side = normalize(cross(way, up)), top = cross(side, way); float roll = t * (aKind.y > .5 ? 3.2 : -2.7), c1 = cos(roll), s1 = sin(roll); vec3 p = position * vec3(1., 1., 1.25) * size, x = side * c1 + top * s1, y = top * c1 - side * s1; vW = at + x * p.x + y * p.y + way * p.z;
        ${LEAF_TINT} vC += tint * lift * (.7 + .5 * abs(y.z)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vC, vW;
      void main() { gl_FragColor = vec4(shadeGrade(vC), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); leaves.frustumCulled = false; group.add(leaves);

  // The strokes: they draw themselves from the start of the stream to its end.
  const strip: number[] = [], index: number[] = []; for (let i = 0; i <= STEPS; i++) { strip.push(-1, i / STEPS, 0, 1, i / STEPS, 0); if (i < STEPS) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const thread = new InstancedBufferGeometry(), seeds = new Float32Array(STREAMS * STROKES * 2); for (let i = 0; i < STREAMS * STROKES; i++) seeds.set([Math.floor(i / STROKES), (i % STROKES) / STROKES], i * 2); thread.setAttribute("position", new BufferAttribute(new Float32Array(strip), 3)); thread.setIndex(index); thread.setAttribute("aHome", new InstancedBufferAttribute(seeds, 2)); thread.instanceCount = STREAMS * STROKES;
  const strokes = new Mesh(thread as BufferGeometry, new ShaderMaterial({
    uniforms: { ...look, ...lines }, side: DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `${SHADE} ${LINE} attribute vec2 aHome; varying vec3 vK;
      vec3 winding(vec3 a, vec3 b, float k, float wide) { float turn = aHome.y * 6.283 + k * 9. + uTime * .5; vec3 m = line(a, b, k), w = normalize(line(a, b, k + .012) - m), e = normalize(cross(w, vec3(0., 0., 1.))), g = cross(e, w); return m + (e * cos(turn) + g * sin(turn)) * wide * .95; }
      void main() {
        vec4 a = fromOf(aHome.x), b = toOf(aHome.x); if (a.w < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float head = fract(uTime * .22 + aHome.y * 1.7), s = position.y, k = clamp(head * 1.35 - .35 + s * .35, 0., 1.); vec3 p = winding(a.xyz, b.xyz, k, b.w), q = winding(a.xyz, b.xyz, k + .01, b.w), eye = normalize(cameraPosition - p), side = normalize(cross(q - p, eye)); p += side * position.x * min(.07, distance(p, cameraPosition) * .0034) * smoothstep(0., .6, s);
        vK = vec3(position.x, smoothstep(0., .5, s) * smoothstep(1., .92, s) * smoothstep(0., .05, k) * smoothstep(1., .95, k) * min(a.w, 1.5), distance(p, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vK;
      void main() { float a = vK.y * smoothstep(1., .2, abs(vK.x)) * .62 * smoothstep(4., 9., vK.z); if (a < .01) discard; gl_FragColor = vec4(shadeGrade(vec3(1.25, 1.02, .66)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); strokes.frustumCulled = false; strokes.renderOrder = 17; group.add(strokes);

  const plain = has("puffball") ? null : sewBits([{ bits: ball(), at: new Matrix4() }]), balls = Array.from({ length: BALLS }, () => { const root: Object3D = plain ? new Mesh(plain.geometry, plain.material) : thing("puffball"); root.visible = false; root.traverse((o) => { o.frustumCulled = false; }); group.add(root); return { root, id: -1, was: 0, puff: 0 }; }), slots: number[] = Array(STREAMS).fill(-1), hero = new Vector3(); let next = 0;
  return {
    group,
    sneeze(at) { puffs[next].set(at[0], at[1] + 0.6, at[2] + 0.5, 0); next = (next + 1) % SNEEZES; },
    update(state, time, dt) {
      // A stream keeps its place in the list, so its leaves never jump to another one.
      const list = state.streams ?? []; for (let i = 0; i < STREAMS; i++) if (!list.some((s) => s.id === slots[i])) slots[i] = -1;
      for (const s of list) if (!slots.includes(s.id)) { const i = slots.findIndex((id, k) => id === -1 && from[k].w < 0.02); if (i < 0) continue; slots[i] = s.id; from[i].set(...s.from, 0.02); to[i].set(...s.to, s.wide); }
      for (let i = 0; i < STREAMS; i++) { const s = list.find((x) => x.id === slots[i]), want = s ? 1 + s.in : 0; from[i].w += (want - from[i].w) * (1 - Math.exp(-4 * dt)); if (!s && from[i].w < 0.03) from[i].w = 0; }
      for (const p of puffs) p.w = Math.min(9, p.w + dt);
      seaHero.value.set(...state.rocket.pos, 1); hero.set(...state.rocket.pos); let k = 0;
      for (const t of state.things) if (t.kind === "puffball" && k < BALLS) {
        const b = balls[k++]; if (b.id !== t.id) { b.id = t.id; b.was = t.alert; b.puff = 0; } if (t.alert < b.was - 1e-4 && b.was > 0.99) b.puff = 1; b.was = t.alert; b.puff = Math.max(0, b.puff - dt * 1.5); b.root.visible = true;
        const dx = hero.x - t.pos[0]; b.root.position.set(t.pos[0], t.pos[1] + 0.15 * Math.sin(time * 1.4 + t.id), t.pos[2]); b.root.rotation.set(0.85, Math.max(-0.6, Math.min(0.6, dx * 0.1)), Math.sin(time * 0.7 + t.id) * 0.16); b.root.scale.setScalar(t.r * 1.65);
        if (!plain) posePuffball(b.root, { alert: t.alert * (1 - b.puff), puff: b.puff, t: time + t.id }); else b.root.scale.multiplyScalar(1 + 0.2 * t.alert);
      }
      for (; k < BALLS; k++) balls[k].root.visible = false;
    },
    dispose() { seaHero.value.w = 0; shape.dispose(); thread.dispose(); (leaves.material as ShaderMaterial).dispose(); (strokes.material as ShaderMaterial).dispose(); plain?.geometry.dispose(); },
  };
}
