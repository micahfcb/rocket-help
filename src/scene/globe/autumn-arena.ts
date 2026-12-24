/**
 * The fight with the boot in a clearing of the autumn wood. The low sun stands on the left outside of the picture, and its light falls in long bands between the trunks over moss and leaves.
 * Behind the boot the wood is pale gold mist, so that the dark leather and its leaves can always be read. Children watch from behind the piles. Only pictures: the rules know nothing of all this.
 */
import { AdditiveBlending, BufferAttribute, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4, type InstancedMesh } from "three";
import type { Tier } from "../../contract.ts";
import { createKids } from "../cast/kids.ts";
import { has, many } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { FALL } from "./autumn-air.ts";
import { createDrift } from "./autumn-open.ts";
import { LAND_AT } from "./autumn-sizes.ts";
import type { Arena } from "./honey-arena.ts";
import { randomFrom } from "./layout.ts";
import { leafCrown } from "./leaf-crown.ts";
import type { SeaPiece } from "./sea-props.ts";
import { seaSet } from "./sea-real.ts";
import { seaHero } from "../hero-hole.ts";

/** The ground under the boot, see run/notes/boot.md. The sun: x and z its side, w its height in radians. */
export const CLEARING = -4.9, ARENA_SUN = new Vector4(-0.66, 0, -0.75, 0.17);
const Y = new Vector3(0, 1, 0);

function ground(low: boolean, boot: { value: Vector4 }): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(new PlaneGeometry(260, 190).rotateX(-Math.PI / 2).translate(0, CLEARING, -62), new ShaderMaterial({
    uniforms: { ...look, uSunAt: { value: ARENA_SUN }, uSeaHero: seaHero, uBoot: boot }, defines: low ? { PLAIN: 1 } : {}, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${FALL} varying vec3 vW; uniform vec4 uSunAt, uSeaHero, uBoot;
      /** One layer of lying leaves: rgb colour, a cover. */
      vec4 leavesAt(vec2 p, float scale, float seed, float thick) {
        vec2 g = p * scale + seed * 17., i = floor(g), f = fract(g) - .5; float pick = shHash(vec3(i, seed)), turn = pick * 40., size = .34 + .13 * shHash(vec3(i, seed + 5.)); f -= (vec2(shHash(vec3(i, seed + 1.)), shHash(vec3(i, seed + 2.))) - .5) * .30; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f;
        float body = length(f * vec2(1.75 + .7 * f.y, 1.)), cover = smoothstep(size, size * .86, body) * step(1. - thick, shHash(vec3(i, seed + 9.))); vec3 c = pick < .34 ? vec3(.70, .37, .060) : pick < .62 ? vec3(.56, .185, .036) : pick < .84 ? vec3(.78, .50, .11) : vec3(.33, .080, .036); return vec4(c * (.72 + .5 * smoothstep(.0, .05, abs(f.x)) - .35 * smoothstep(size * .6, size, body)), cover); }
      void main() {
        vec3 to = vW - cameraPosition, up = vec3(0., 1., 0.), way = normalize(vec3(uSunAt.x, 0., uSunAt.z)); float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 a = texture2D(uNoise, p * .040), b = texture2D(uNoise, p * .19);
        float open = smoothstep(1.15, .70, length((p - vec2(0., -9.)) / vec2(12.5, 9.)) + (a.r - .5) * .5), bed = clamp(.80 + (a.g - .5) * 1.3 - .68 * open, .10, .95), fine = smoothstep(75., 34., dist);
        vec3 moss = mix(vec3(.120, .135, .030), vec3(.270, .255, .052), smoothstep(.25, .75, b.g * .6 + a.r * .5)); moss = mix(moss, vec3(.300, .190, .085), open * .55 * smoothstep(.35, .65, b.r + .2)); vec3 c = mix(moss * (.80 + .4 * b.g), vec3(.50, .215, .050) * (.8 + .5 * b.r), bed * (1. - .75 * fine) );
        vec4 l1 = leavesAt(p, 1.35, 3., bed); c = mix(c * (1. - .35 * l1.a), l1.rgb, l1.a * fine);
        #ifndef PLAIN
          vec4 l2 = leavesAt(p + 3.3, 1.9, 21., bed * .85); c = mix(c * (1. - .25 * l2.a), l2.rgb, l2.a * fine);
        #endif
        // Light between the trunks: long bands away from the sun, sharp near the trees and soft in the middle.
        vec2 along = -way.xz, side = vec2(along.y, -along.x); float s = dot(p, side), t = dot(p, along); float trunks = texture2D(uNoise, vec2(s * .030 + .11, t * .0040)).r * .65 + texture2D(uNoise, vec2(s * .070, .43 + t * .007)).g * .45, lit = smoothstep(.36, .64, trunks + (b.g - .5) * .16);
        vec2 o = p - uSeaHero.xz - along * (uSeaHero.y - ${CLEARING.toFixed(1)}) * .55; lit *= 1. - .85 * smoothstep(2.1, .7, length(o)) * uSeaHero.w; float foot = length((p - uBoot.xz - along * 1.6) / vec2(4.2, 2.5)); lit *= 1. - .9 * smoothstep(1.15, .55, foot);
        vec3 col = c * (uSunColor * lit * .34 + skyLight(up, up, 0.) * mix(1., .55, smoothstep(1.1, .3, length((p - uBoot.xz) / vec2(3.4, 2.2)))) * 1.1) + spotLight(vW, up) * c; float graze = pow(max(dot(rd, way), 0.), 2.); col += c * uSunColor * lit * graze * .5;
        float s1 = pow(.5 + .5 * dot(normalize(vec3(rd.x, 0., rd.z)), way), 5.); vec3 air = fallSky(rd, up, way, .02, 0.) * 1.06; col = mix(col, air, smoothstep(34., 96., dist) * .97); gl_FragColor = vec4(shadeGrade(col + vec3(.03, .018, .006) * s1), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.frustumCulled = false; return m;
}

/** Long slanting shafts of light from the left, behind the boot and at the sides. One draw call. */
function shafts(low: boolean): Mesh {
  const n = low ? 9 : 16, at = new Float32Array(n * 4), rnd = randomFrom(71); for (let i = 0; i < n; i++) at.set([-34 + (62 * (i + 0.5)) / n + rnd() * 3, 11 + rnd() * 5, -19 - rnd() * 26, rnd()], i * 4);
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); g.instanceCount = n;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: look, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `uniform float uTime; attribute vec4 aAt; varying vec2 vQ; varying float vOn; void main() { vec3 way = normalize(vec3(.60, -.72, .16)), p = aAt.xyz + way * position.y * 27., side = normalize(cross(way, cameraPosition - p)); p += side * position.x * (.7 + 1.5 * fract(aAt.w * 7.)) * (1. + .7 * position.y); vQ = position.xy; vOn = .65 + .35 * sin(uTime * .3 + aAt.w * 30.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying float vOn; void main() { float x = 1. - abs(vQ.x), a = x * x * (3. - 2. * x) * smoothstep(0., .2, vQ.y) * smoothstep(1., .45, vQ.y) * vOn; gl_FragColor = vec4(shadeGrade(vec3(1., .66, .28) * a * ${low ? ".09" : ".20"}), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.frustumCulled = false; m.renderOrder = 16; return m;
}

export function createWoodArena(tier: Tier): Arena {
  const group = new Group(), low = tier === "low", rnd = randomFrom(43), boot = { value: new Vector4(0, CLEARING, -12, 1) }, floor = ground(low, boot), light = shafts(low); group.name = "arena"; group.add(floor, light);
  const at = (x: number, z: number, size: number, turn: number, y = 0) => new Matrix4().compose(new Vector3(x, CLEARING + y, z), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(size, size, size));
  // Trees: a frame at both sides, and rows that get paler. The middle behind the boot stays open.
  const trees: { kind: number; far: boolean; at: Matrix4 }[] = [], tree = (x: number, z: number, s: number) => trees.push({ kind: trees.length % 3, far: low ? z < -20 : z < -40, at: at(x, z, s, rnd() * 6, -0.15) });
  for (const [x, z, s] of [[-15.5, -13, 2.3], [-18.5, -19, 2.4], [-15.2, -26, 2.2], [15.2, -14, 2.2], [18.8, -18, 2.5], [15.8, -27, 2.1], [22, -24, 2.4], [-23, -25, 2.5]]) tree(x, z, s);
  const rows = low ? [[-34, 9], [-46, 10]] : [[-33, 11], [-41, 12], [-52, 15]]; for (const [z, n] of rows) for (let i = 0; i < n; i++) { const x = (((i + 0.2 + 0.6 * rnd()) / n) * 2 - 1) * (30 - z * 0.25); if (Math.abs(x) < (z > -40 ? 11 : z > -50 ? 7.5 : 3)) continue; tree(x, z + rnd() * 5, 2.0 + rnd() * 0.8); }
  const crowns: InstancedMesh[] = []; for (const far of [false, true]) for (let k = 0; k < 3; k++) { const list = trees.filter((t) => t.far === far && t.kind === k), name = far && (has(`tall${k}far`) || !has(`tall${k}`)) ? `tall${k}far` : `tall${k}`; if (list.length) for (const p of many(name, list.length)) { list.forEach((t, i) => p.setMatrixAt(i, t.at)); p.frustumCulled = false; group.add(p); crowns.push(p); } }
  // Houses with warm windows, piles where the children hide, lanterns, and the mill on its hill far behind.
  const pieces: SeaPiece[] = [], put = (name: string, m: Matrix4, far = false) => pieces.push({ name: far && has(`${name}far`) ? `${name}far` : name, at: m });
  put("mush0", at(-10.8, -27, 1.9, 0.5)); put("mush1", at(11.6, -30, 1.9, -0.5), low); put("mush2", at(-19.5, -36, 1.9, 0.6), true); put("mush0", at(22, -37, 1.9, -0.6), true);
  const hides = [[-10.6, -15.5, 1.45], [10.9, -16.5, 1.45], [16.5, -23, 1.5], [-15.6, -21, 1.4]] as const; for (const [x, z, s] of hides) put("pile0", at(x, z, s, x)); put("lantern", at(-8.4, -14.2, 1.9, 0.4)); put("lantern", at(8.7, -15.2, 1.9, 2.8)); put("rake", at(-12.9, -14.0, 1.7, 0.8)); put("rake", at(13.0, -15.6, 1.7, -0.9));
  const hill = at(24, -84, 3.6, -0.45, 1.2); put("mill", hill); const cap = hill.clone().multiply(new Matrix4().makeTranslation(0, LAND_AT.cap, 0)); put("mill-cap", cap); const props = seaSet(pieces, "wood"); group.add(props.group);
  const sails = many("mill-sail", 4), axle = cap.clone().multiply(new Matrix4().makeTranslation(0, LAND_AT.axle, LAND_AT.front + 0.12)); for (const s of sails) { s.frustumCulled = false; group.add(s); }

  const drift = createDrift(tier, new Vector3(0, 1.4, -14), new Vector3(64, 14, 34), new Vector3(3.0, -0.25, 0.2), 1.35); group.add(drift.mesh);
  // Children: two behind each near pile.
  const SIZE = 1.9, seats = [[-9.6, -17.4], [-12.2, -17.2], [9.9, -18.4], [12.5, -18.2]] as const, kids = createKids(seats.map(([x, z], i) => ({ matrix: at(x, z, SIZE, Math.atan2(-x, 14)), body: (i % 2) as 0 | 1, color: i % 3, hat: i !== 1 })), leafCrown()); group.add(kids.root);
  const mist = look.uMist.value, was = [look.uMistColor.value.clone(), look.uMistMoon.value.clone()], cool = new Color(0.150, 0.250, 0.235), warm = new Color(0.62, 0.35, 0.17), m = new Matrix4(); let act = "";
  return {
    group,
    update(state, time, dt) {
      const b = state.boss, now = b?.act ?? "", r = state.rocket.pos; look.uMistColor.value.copy(cool); look.uMistMoon.value.copy(warm); mist.set(0.018, 1.5, CLEARING, 1); seaHero.value.set(r[0], r[1], r[2], 1); if (b) boot.value.set(b.pos[0], CLEARING, b.pos[2], 1);
      const want = now === "hurt" || now === "back" || now === "friend" || now === "out" ? "cheer" : now === "sniff" || now === "sneeze" || now === "angry" ? "hide" : "idle"; if (want !== act) { act = want; seats.forEach((_, i) => kids.act(i, want, i * 0.17)); } kids.update(dt);
      for (const s of sails) { for (let i = 0; i < 4; i++) s.setMatrixAt(i, m.makeRotationZ(-time * 0.5 + (i * Math.PI) / 2).premultiply(axle)); s.instanceMatrix.needsUpdate = true; }
      drift.clear[0].set(b?.pos[0] ?? 0, -1.2, b?.pos[2] ?? -12, 3.6); drift.step(dt, now === "sneeze" ? 2.2 : now === "friend" || now === "out" ? 1.4 : 1);
    },
    dispose() { mist.w = 0; seaHero.value.w = 0; look.uMistColor.value.copy(was[0]); look.uMistMoon.value.copy(was[1]); kids.dispose(); drift.dispose(); for (const x of [floor, light]) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } props.dispose(); for (const c of [...crowns, ...sails]) c.dispose(); },
  };
}
