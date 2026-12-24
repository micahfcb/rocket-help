/**
 * The nine holes with their giant carrots, and what happens there: the carrot of the next hole wiggles, it pops out and lands beside the hole, water stands in the hole, a fountain ends the fire, and a mole looks out and cheers.
 * The wiggle is the only sign of this planet. So it is large, it hops, its leaves whip, earth jumps around it, and it gets a warm light of its own. Nothing else moves like it.
 */
import { BufferGeometry, CircleGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, type Material, type Object3D } from "three";
import type { LevelState, PlaceDef, V3 } from "../../contract.ts";
import { changed, has, many, thing } from "../kit.ts";
import { finish, look, SHADE, type Finish } from "../shade.ts";
import { NOON } from "./farm-air.ts";
import { stand } from "./stand.ts";

const Y = new Vector3(0, 1, 0), LAND = 1.25, CRUMBS = 14;
/** x wiggle 0 to 1, y seconds of it as an angle, z seed. The leaves come later than the root, and whip. */
export const SHAKE: NonNullable<Finish["extra"]> = { name: "farm carrot", change(s) {
  s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec3 aShake; varying float vPull;\nvoid main() { vPull = aShake.x;").replace("#include <project_vertex>", `{
      float high = max(transformed.y - 1.45, 0.), late = aShake.y - high * .55; transformed.xz += vec2(sin(late), cos(late * .83 + 1.)) * high * .24 * aShake.x; transformed.y += sin(late * 2.) * high * .05 * aShake.x;
    }
    #include <project_vertex>`);
  s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vPull;\nvoid main() {").replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vPull * (.34 + .14 * sin(uTime * 14.)) * vec3(1.2, 1., .7);\n#include <opaque_fragment>");
} };

/** Two bows on each side, as in a comic: they flash on the side to which the carrot swings. So the sign can be read in a still picture too. `space`: up is the way of the climb, not away from a planet. */
export function createBows(count: number, space = false): { mesh: InstancedMesh; aSwing: InstancedBufferAttribute; free(): void } {
  const card = new PlaneGeometry(6.4, 6.4), aSwing = new InstancedBufferAttribute(new Float32Array(count * 2), 2); card.setAttribute("aSwing", aSwing); const mesh = new InstancedMesh(card, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, defines: space ? { SPACE: 1 } : {},
    vertexShader: `${SHADE} attribute vec2 aSwing; varying vec2 vQ, vK;
      void main() {
        vQ = position.xy; vK = aSwing; mat4 at = modelMatrix * instanceMatrix; vec3 foot = at[3].xyz, up = normalize(foot); float size = 1.;
        #ifdef SPACE
          up = normalize(at[1].xyz); size = length(at[1].xyz);
        #endif
        vec3 mid = foot + up * 2.1 * size, eye = normalize(cameraPosition - mid), side = normalize(cross(up, eye)), rise = cross(eye, side); gl_Position = projectionMatrix * viewMatrix * vec4(mid + (side * position.x + rise * position.y) * size + eye * 1.2, 1.);
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ, vK;
      void main() {
        vec2 p = vQ * vec2(1., .82); float r = length(p), a = abs(atan(p.y, abs(p.x))), on = 0., ink = 0.; for (int i = 0; i < 2; i++) { float k = 2.10 + .50 * float(i), w = .105 - .02 * float(i), reach = .50 - .08 * float(i), d = max(abs(r - k) - w, (a - reach) * k); on = max(on, smoothstep(.03, -.03, d)); ink = max(ink, smoothstep(.10, .02, d)); }
        float side = .55 + .45 * smoothstep(-.3, .5, vK.y * sign(p.x)), alpha = max(on, ink * .55) * vK.x * side; if (alpha < .01) discard; gl_FragColor = vec4(shadeGrade(mix(vec3(.10, .05, .02), vec3(1.5, 1.25, .55), on)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), count); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 20;
  return { mesh, aSwing, free() { card.dispose(); (mesh.material as Material).dispose(); mesh.dispose(); } };
}

export type Carrots = { group: Group; update(state: LevelState, dt: number, eye: Vector3): void; /** The greatest fountain: it stands as long as this is called in each frame, `high` metres. */ geyser(at: V3, high: number, k: number): void; event(name: string, hole: number, pos: V3): void; dispose(): void };

/** Holes on a flat ground: the heap in the hall has its own stones, so only the carrots stand there. `out`: the way a popped carrot flies, `drop`: metres down to the floor. */
export type FlatHole = { at: V3; out: V3; drop: number };
/** The buffers of a shape with one more list beside them. `free` lets go of the list only. */
export function borrow(shape: BufferGeometry, name: string, list: InstancedBufferAttribute): { shape: BufferGeometry; free(): void } {
  const g = new BufferGeometry(); for (const [k, a] of Object.entries(shape.attributes)) if (k !== name) g.setAttribute(k, a); g.setIndex(shape.index); g.setAttribute(name, list);
  return { shape: g, free() { for (const k of Object.keys(g.attributes)) if (k !== name) g.deleteAttribute(k); g.setIndex(null); g.dispose(); } };
}

export function createCarrots(place: PlaceDef, low: boolean, flat?: FlatHole[]): Carrots {
  const defs = flat ? [] : place.holes ?? [], n = flat?.length ?? defs.length, group = new Group(); group.name = "carrots";
  const seats = flat ? flat.map((h, i) => new Matrix4().makeRotationY(i * 1.7).setPosition(...h.at)) : defs.map((h, i) => new Matrix4().copy(stand(place, { dir: h.dir, scale: 1, turn: i * 1.7 }, 0.02))), ups = seats.map((_, i) => (flat ? new Vector3(0, 1, 0) : new Vector3(...defs[i].dir))), feet = seats.map((m) => new Vector3().setFromMatrixPosition(m)), turns = seats.map((m) => new Quaternion().setFromRotationMatrix(m));
  const holes = flat ? [] : many("hole", n), roots = many("carrot", n), paint: Material | null = has("carrot") ? changed("carrot", SHAKE) : null, aShake = new InstancedBufferAttribute(new Float32Array(n * 3), 3), frees: (() => void)[] = [];
  for (const h of holes) { h.frustumCulled = false; group.add(h); } for (const r of roots) { r.frustumCulled = false; if (paint) { const b = borrow(r.geometry, "aShake", aShake); frees.push(b.free); r.material = paint; r.geometry = b.shape; } group.add(r); }
  /** Where each carrot flies: to the side that is away from its fire, and then it lies there. */
  const out = flat ? flat.map((h) => new Vector3(...h.out).normalize()) : defs.map((h, i) => { const f = new Vector3(...place.fires[h.fire].dir), away = ups[i].clone().sub(f).projectOnPlane(ups[i]).normalize(); return away.applyAxisAngle(ups[i], i % 2 ? 0.7 : -0.7); });
  const shake = new Float32Array(n), clock = new Float32Array(n), air = new Float32Array(n).fill(-1), was = new Uint8Array(n); let first = true;

  // Water in the hole: a blue ring between the root and the stones, and a round pool when the root is gone.
  const wetShape = new CircleGeometry(1.12, 28).rotateX(-Math.PI / 2), aWet = new InstancedBufferAttribute(new Float32Array(n), 1); wetShape.setAttribute("aWet", aWet);
  const water = new InstancedMesh(wetShape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false,
    vertexShader: `${SHADE} attribute float aWet; varying vec2 vQ; varying float vWet; varying vec3 vW; void main() { vQ = position.xz; vWet = aWet; if (aWet < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 w = modelMatrix * instanceMatrix * vec4(position + vec3(0., mix(.52, .80, smoothstep(0., .55, aWet)) + .03 * sin(uTime * 9. + position.x * 4.), 0.), 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} ${NOON} varying vec2 vQ; varying float vWet; varying vec3 vW;
      void main() {
        float r = length(vQ), t = uTime; vec3 u = upAt(vW), v = normalize(cameraPosition - vW); vec4 a = texture2D(uNoise, vQ * .35 + t * vec2(.05, .03)); float rings = sin(r * 17. - t * 11.) * .5 + .5; vec3 n = normalize(u + vec3(a.r - .5, a.g - .5, a.b - .5) * .7), l = reflect(-v, n);
        vec3 c = mix(vec3(.02, .22, .42), noonSky(asin(clamp(dot(l, u), 0., 1.)) * .7, 0.), .55) + vec3(.16, .22, .24) * rings * .6 + vec3(1.) * pow(max(dot(l, sunAt(vW)), 0.), 40.) * 1.2 + vec3(.6, .7, .75) * smoothstep(.96, 1.08, r) * .7;
        gl_FragColor = vec4(shadeFinish(c, vW), smoothstep(0., .25, vWet) * smoothstep(1.12, 1.04, r) * .93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), n); seats.forEach((m, i) => water.setMatrixAt(i, m)); water.frustumCulled = false; water.renderOrder = 2; group.add(water);

  // Earth that jumps while a carrot wiggles.
  const clod = new IcosahedronGeometry(0.11, 0), crumbs = new InstancedMesh(clod, finish(new MeshLambertMaterial({ color: "#5a3a26", flatShading: true }), { rim: 0.3 }), CRUMBS * 2); crumbs.frustumCulled = false; crumbs.visible = false; group.add(crumbs);

  const { mesh: bows, aSwing, free: freeBows } = createBows(2, !!flat); group.add(bows);

  // The fountain: a column that opens like a palm, once.
  const jet = { at: -1, t: 9 }, uJet = { value: 0 }, tree = new Mesh(new LatheGeometry([[0.62, 0], [0.46, 0.25], [0.42, 0.5], [0.50, 0.72], [0.85, 0.88], [1.5, 0.97], [2.2, 0.94], [2.75, 0.80], [3.0, 0.60]].map(([x, y]) => new Vector2(x, y)), low ? 28 : 40), new ShaderMaterial({
    uniforms: { ...look, uJet }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `${SHADE} uniform float uJet; varying vec2 vQ; varying vec3 vW, vN;
      void main() { vQ = uv; float up = smoothstep(0., .22, uJet) * (1. - smoothstep(1.05, 1.75, uJet)), open = smoothstep(.10, .50, uJet); vec3 p = position; float ball = smoothstep(.35, .9, uv.y); p.xz *= mix(.75, 1., open * ball) * (1. + .10 * sin(uv.x * 43.98 + uTime * 9.) * ball); p.xz *= 1. + .22 * ball * (shNoise(vec3(uv.x * 9., uJet * 3., 2.)) - .5); p.y = p.y * (6.2 + .9 * ball * shNoise(vec3(uv.x * 14., uJet * 4., 7.))) * up - ball * ball * 2.2 * open * (1. - p.y) + .06 * sin(uTime * 23. + uv.x * 25.); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uJet; varying vec2 vQ; varying vec3 vW, vN;
      void main() {
        vec4 a = texture2D(uNoise, vec2(vQ.x * 3., vQ.y * 1.1 - uTime * 1.25)), b = texture2D(uNoise, vec2(vQ.x * 5., vQ.y * 2.1 - uTime * 1.9)); float strands = a.r * .6 + b.g * .5, torn = smoothstep(.42, .75, vQ.y), foam = smoothstep(.46, .74, strands + torn * .08);
        vec3 v = normalize(cameraPosition - vW); float edge = 1. - abs(dot(normalize(vN), v)); vec3 c = mix(vec3(.10, .46, .80), vec3(.95, 1.0, 1.02), clamp(foam + edge * .35 * (1. - torn), 0., 1.)); float rib = smoothstep(.25, .75, .5 + .5 * sin(vQ.x * 6.2832 * 11. + a.b * 3.)), alpha = mix(.80, foam * mix(.35, 1., rib), torn) * smoothstep(1., .72, vQ.y + (b.b - .5) * .3) * (1. - smoothstep(1.25, 1.75, uJet)); if (alpha < .01) discard;
        gl_FragColor = vec4(shadeFinish(c, vW), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); tree.frustumCulled = false; tree.matrixAutoUpdate = false; tree.visible = false; tree.renderOrder = 19; group.add(tree);

  // A mole looks out of the hole where a fire is gone.
  type Mole = { root: Object3D; head: Object3D | null; armL: Object3D | null; armR: Object3D | null; hole: number; up: number; t: number };
  const moles: Mole[] = has("mole") ? Array.from({ length: low ? 1 : 2 }, () => { const root = thing("mole"), bone = (b: string) => root.getObjectByName(b) ?? null; root.matrixAutoUpdate = false; root.visible = false; root.traverse((o) => { o.frustumCulled = false; }); group.add(root); return { root, head: bone("head"), armL: bone("armL"), armR: bone("armR"), hole: -1, up: 0, t: 0 }; }) : []; const guests: number[] = [];
  const invite = (hole: number) => { guests.push(hole); let m = moles.find((x) => x.hole < 0); m ??= [...moles].sort((a, b) => guests.indexOf(a.hole) - guests.indexOf(b.hole))[0]; if (m) { m.hole = hole; m.up = 0; m.t = -1.0; } };

  const p = new Vector3(), q = new Quaternion(), q1 = new Quaternion(), axis = new Vector3(), one = new Vector3(1, 1, 1), size = new Vector3(), m = new Matrix4(), side = new Vector3();
  const lie = (i: number, k: number, high: number) => { // the tip of the root to the outside, half sunk
    axis.crossVectors(ups[i], out[i]).normalize(); q.setFromAxisAngle(axis, k).multiply(turns[i]); p.copy(feet[i]).addScaledVector(ups[i], high); };
  return {
    group,
    update(state, dt, eye) {
      // Behind the edge of the planet nothing is drawn.
      const far = eye.length(), edge = Math.cos(Math.min(3.1, Math.acos(Math.min(1, 15.6 / far)) + Math.acos(15.6 / 20.4) + 0.12)) * far; let seen = 0;
      const now = state.holes, t = look.uTime.value; let shown = 0, drops = 0, signs = 0;
      for (let i = 0; i < n; i++) {
        const h = now?.[i], open = h?.open === 1; if (open && !was[i]) air[i] = first ? 9 : 0; if (!open) air[i] = -1; was[i] = open ? 1 : 0;
        const want = open || !h ? 0 : h.wiggle > 0 ? 0.62 + 0.38 * h.wiggle : 0; shake[i] += (want - shake[i]) * (1 - Math.exp(-(want ? 14 : 6) * dt)); if (shake[i] < 0.004) shake[i] = 0; clock[i] += dt * (15 + 7 * (h?.wiggle ?? 0));
        const s = shake[i], c = clock[i];
        if (air[i] >= 0) { // It shoots up, turns over, and lands on its side.
          air[i] += dt; const a = Math.min(1, air[i] / LAND), away = 3.7 * a, hop = air[i] < LAND ? 11.6 * a * (1 - a) * (1.25 - 0.25 * a) : 0.16 * Math.max(0, Math.sin((air[i] - LAND) * 11)) * Math.exp(-(air[i] - LAND) * 5);
          lie(i, a * (Math.PI * 2 + 1.80), 0.42 * a + hop); p.addScaledVector(out[i], away); p.addScaledVector(ups[i], flat ? -flat[i].drop * a * a : -(away * away) / 34);
        } else { // Around the ground point, with a hop.
          axis.set(Math.sin(c * 0.31), 0, Math.cos(c * 0.31)).applyQuaternion(turns[i]); q.setFromAxisAngle(axis, Math.sin(c) * 0.19 * s).multiply(turns[i]); q.multiply(q1.setFromAxisAngle(Y, Math.sin(c * 0.5) * 0.22 * s)); p.copy(feet[i]).addScaledVector(ups[i], Math.abs(Math.sin(c * 0.5)) * 0.55 * s);
        }
        const beat = 1 + 0.06 * s * Math.sin(c * 1.0 + 1), k = 1 + 0.20 * s; m.compose(p, q, size.set(k / Math.sqrt(beat), k * beat, k / Math.sqrt(beat)));
        if (flat || ups[i].dot(eye) > edge) { for (const r of roots) r.setMatrixAt(seen, m); for (const r of holes) r.setMatrixAt(seen, seats[i]); aShake.setXYZ(seen++, s, c, i); } aWet.setX(i, Math.min(1, h?.wet ?? 0));
        if (s > 0.05 && signs < 2) { bows.setMatrixAt(signs, seats[i]); aSwing.setXY(signs++, Math.min(1, s * 1.3), Math.sin(c)); }
        if (s > 0.05 && drops + CRUMBS <= CRUMBS * 2) for (let j = 0; j < CRUMBS; j++) {
          const life = (t * (1.9 + 0.5 * ((j * 0.618) % 1)) + j * 0.37) % 1, a = j * 2.4 + Math.floor(t * 1.9 + j * 0.37) * 1.3, far = 0.95 + life * (0.5 + 0.7 * ((j * 0.41) % 1)); side.set(Math.sin(a) * far, 0.62 + 5.2 * life * (1 - life) * (0.5 + 0.5 * ((j * 0.77) % 1)) - 0.5 * life, Math.cos(a) * far).applyMatrix4(seats[i]);
          crumbs.setMatrixAt(drops++, m.compose(side, q1.setFromAxisAngle(ups[i], a + t * 5), size.setScalar(s * (0.7 + 0.8 * ((j * 0.29) % 1)) * (1 - life * life)))); shown = 1;
        }
      }
      first = false; for (const r of [...roots, ...holes]) { r.count = seen; r.visible = seen > 0; r.instanceMatrix.needsUpdate = true; } aShake.needsUpdate = aWet.needsUpdate = true; water.visible = !!now?.some((h) => h.wet > 0.01); bows.visible = signs > 0; bows.count = signs; bows.instanceMatrix.needsUpdate = aSwing.needsUpdate = true; crumbs.visible = shown > 0; crumbs.count = drops; crumbs.instanceMatrix.needsUpdate = true;
      if (jet.t < 1.8) { jet.t += dt; uJet.value = jet.t; } tree.visible = jet.t < 1.8;
      for (const g of moles) {
        if (g.hole < 0) { g.root.visible = false; continue; }
        g.t += dt; const busy = state.fires.some((f) => f.size > 0.02 && (f.under ?? 0) < 0.5 && Math.hypot(f.pos[0] - feet[g.hole].x, f.pos[1] - feet[g.hole].y, f.pos[2] - feet[g.hole].z) < 3), want = g.t > 0 && !busy ? 1 : 0; g.up += (want - g.up) * (1 - Math.exp(-7 * dt)); g.root.visible = g.up > 0.02; if (!g.root.visible) continue;
        // It looks at the rocket, cheers for some seconds, then waves now and then.
        side.set(...state.rocket.pos).sub(feet[g.hole]).projectOnPlane(ups[g.hole]).normalize(); axis.crossVectors(ups[g.hole], side); m.makeBasis(axis, ups[g.hole], side); const hop = g.t < 4 ? 0.10 * Math.abs(Math.sin(g.t * 8)) : 0; g.root.matrix.copy(m).scale(one.setScalar(1.12)).setPosition(p.copy(feet[g.hole]).addScaledVector(ups[g.hole], 0.34 - 1.5 * (1 - g.up) + hop)); one.setScalar(1); g.root.matrixWorldNeedsUpdate = true;
        const cheer = g.t < 4 ? 1 : Math.max(0, Math.sin(g.t * 0.7)) > 0.8 ? 0.8 : 0; if (g.armL) g.armL.rotation.x += (-1.9 * cheer + 0.35 * cheer * Math.sin(t * 13) - g.armL.rotation.x) * 0.2; if (g.armR) g.armR.rotation.x += (-1.7 * (g.t < 4 ? 1 : 0) + 0.3 * cheer * Math.sin(t * 13 + 1) - g.armR.rotation.x) * 0.2; if (g.head) g.head.rotation.z = 0.10 * Math.sin(t * 2.1);
      }
    },
    geyser(at, high, k) { jet.t = 9; uJet.value = k; tree.visible = k > 0.01; tree.matrix.makeScale(1.25, high / 6.2, 1.25).setPosition(...at); tree.matrixWorldNeedsUpdate = true; },
    event(name, hole, pos) {
      if (name === "drown" && hole >= 0) { jet.at = hole; jet.t = 0; tree.matrix.copy(seats[hole]); tree.matrix.setPosition(p.set(...pos).addScaledVector(ups[hole], 0.35)); tree.matrixWorldNeedsUpdate = true; invite(hole); }
    },
    dispose() { for (const o of [...holes, ...roots]) o.dispose(); for (const f of frees) f(); paint?.dispose(); wetShape.dispose(); (water.material as Material).dispose(); water.dispose(); freeBows(); clod.dispose(); (crumbs.material as Material).dispose(); crumbs.dispose(); tree.geometry.dispose(); tree.material.dispose(); },
  };
}
