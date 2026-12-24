/**
 * The inside of the tall house: a doll's house, cut open. First the stairwell, five floors high, each with its own wallpaper. The fire above shines down through the hole in the attic floor.
 * Then the attic: old toys under a great roof, the moon in the round window, and a tub that catches the rain. The toys sleep until the fire is out.
 * The rules know both as the shaft and the cave of src/sim/cave.ts.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, type Object3D, type WebGLRenderer } from "three";
import type { LevelState, PlaceDef, Tier } from "../../contract.ts";
import { CAVE_FLOOR, caveZ, shaftOf } from "../../sim/cave.ts";
import { createScenery, type Piece } from "../globe/scenery.ts";
import { has, thing } from "../kit.ts";
import { finish, look, SHADE } from "../shade.ts";
import type { Cave } from "./index.ts";
import type { Lamp } from "./plants.ts";
import { ROOF_SIZE, roofEnds } from "./roof.ts";
import { saucerWater } from "./workshop.ts";

/** Height of one floor. */
export const FLOOR = 5.5;
const PAPERS = ["#e0a040", "#5f9ea0", "#e88c86", "#f0a868", "#7fa878"].map((h) => new Color(h));
const TURN = new Quaternion(), UP = new Vector3(0, 1, 0), Z1 = new Vector3(0, 0, 1);

export async function createAttic(_renderer: WebGLRenderer, place: PlaceDef, tier: Tier, pause: () => Promise<void>): Promise<Cave> {
  const group = new Group(), low = tier === "low", shaft = shaftOf(place), Z = caveZ(place), floors = Math.max(1, Math.round((shaft.high - shaft.low) / FLOOR)), { back, front: end } = roofEnds(place); group.name = "cave";
  const lamps: Lamp[] = [], amber = new Color("#ffb060"), blue = new Color("#6f9cff"), ember = new Color("#ff6a20");

  const well: Piece[] = [];
  for (let i = 0; i < floors; i++) {
    const y = shaft.low + i * FLOOR, odd = i % 2; well.push({ name: `storey${odd}`, at: new Matrix4().makeTranslation(0, y, shaft.z), tint: PAPERS[i % PAPERS.length] });
    for (const [x, h] of odd ? [[3.3, 2.7], [-3.5, 2.5]] : [[-3.3, 2.9], [3.6, 2.6]]) lamps.push({ at: new Vector3(x, y + h, shaft.z - 2), color: amber, power: 4.2 });
  }
  const stairs = createScenery(well, 1, "stairwell"); group.add(stairs.group); await pause();

  // The attic: roof frames, the wall with the moon, the floor with its hole.
  const big = new Vector3(ROOF_SIZE, ROOF_SIZE, ROOF_SIZE), wall = (z: number, turn: number) => new Matrix4().compose(new Vector3(0, CAVE_FLOOR, z), new Quaternion().setFromAxisAngle(UP, turn), big);
  const roof: Piece[] = [{ name: "atticwall", at: wall(back, 0) }, { name: "atticwall", at: wall(end, Math.PI) }], rows: number[] = []; // rows: where the floor opens over the stairwell
  const deep = (end - back) / Math.round((end - back) / (3 * ROOF_SIZE)); for (let z = back + deep / 2; z < end; z += deep) roof.push({ name: "atticbay", at: new Matrix4().makeScale(ROOF_SIZE, ROOF_SIZE, deep / 3).setPosition(0, CAVE_FLOOR, z) });
  for (let z = back + 1.5; z < end; z += 3) {
    if (z + 1.4 < shaft.z - 3.4 || z - 1.4 > shaft.z + 1) for (let x = -15.6; x < 16; x += 5.2) roof.push({ name: "atticfloor", at: new Matrix4().makeTranslation(x, CAVE_FLOOR, z) }); else { rows.push(z); for (const x of [-8.675, 8.675, -15.025, 15.025]) roof.push({ name: "atticfloor", at: new Matrix4().makeScale(6.35 / 5.2, 1, 1).setPosition(x, CAVE_FLOOR, z) }); }
  }
  // The hole is as large as the stairwell. Its near edge is a hatch: it slides away while the rocket comes up, so that the eye can look in.
  const strip = (from: number, to: number) => [-2.75, 2.75].map((x) => new Matrix4().makeScale(5.5 / 5.2, 1, (to - from) / 3).setPosition(x, CAVE_FLOOR, (from + to) / 2)), rowFrom = Math.min(...rows) - 1.5, rowTo = Math.max(...rows) + 1.5;
  if (rowFrom < shaft.z - 3.4) for (const at of strip(rowFrom, shaft.z - 3.4)) roof.push({ name: "atticfloor", at });
  const put = (name: string, x: number, z: number, size: number, turn = 0, y = 0) => roof.push({ name, at: new Matrix4().compose(new Vector3(x, CAVE_FLOOR + y, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(size, size, size)) });
  put("chest", -4.2, back + 2.6, 1.6, 0.25); put("bear", 4.6, back + 2.4, 1.75, -0.35); put("blocks", 1.6, back + 1.6, 1.35, 0.2); put("toydrum", 7.2, back + 4.6, 1.4, 0.4); put("blocks", -9, Z - 3.4, 1.4, 0.9); put("chest", 9.4, Z + 1.6, 1.5, -1.3); put("bear", 9.2, Z - 4.6, 1.3, -1.0); put("toydrum", -8.6, back + 3.2, 1.2, 0.1); put("toydrum", 8.4, Z + 6.6, 1.15, 0.8); put("blocks", -8.4, Z + 9, 1.3, 2.4);
  const attic = createScenery(roof, 1, "attic"); group.add(attic.group); await pause();

  // These toys move.
  const own = new Group(); own.name = "toys"; group.add(own);
  const toy = (name: string, x: number, z: number, size: number, turn: number): Object3D | null => { if (!has(name)) return null; const o = thing(name); o.position.set(x, CAVE_FLOOR, z); o.scale.setScalar(size); o.rotation.y = turn; own.add(o); return o; };
  const hatch = has("atticfloor") ? strip(shaft.z + 1, rowTo).map((at) => { const o = thing("atticfloor"); at.decompose(o.position, o.quaternion, o.scale); o.position.y -= 0.004; own.add(o); return o; }) : [], shut = hatch[0]?.position.z ?? 0;
  const horse = toy("horse", 7.4, Z - 1.2, 1.5, -2.3), top = toy("spintop", -3.6, Z - 1.6, 1.4, 0), top2 = toy("spintop", 5.2, Z + 4.4, 1.1, 1);
  const hung = ([[-10.6, 3.2, Z - 4], [10.4, 3.2, Z + 3.2]] as const).flatMap(([x, y, z]) => { if (!has("hanglamp")) return []; const o = thing("hanglamp"); o.position.set(x, y, z); own.add(o); lamps.push({ at: new Vector3(x, y - 2.7, z), color: amber, power: 3.4 }); return [o]; });
  lamps.push({ at: new Vector3(0, 1.6, back + 3), color: blue, power: 3 });

  // Around the open side of the house: its cut edge in brick, and dark earth below it, so that nothing ends in black. One flat piece.
  const front = new Mesh(new PlaneGeometry(90, 70), new ShaderMaterial({
    uniforms: { ...look, uWell: { value: new Vector2(shaft.low, shaft.high) } }, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW; uniform vec2 uWell;
      void main() {
        float x = abs(vW.x) - 5.86, y = vW.y; if (x < 0. && y > uWell.x - .25) discard; vec4 n = texture2D(uNoise, vW.xy * .07), g = texture2D(uNoise, vW.xy * .31); float d = max(x, 0.);
        // Bricks of the house, lit at the cut, and cellar earth below.
        float row = floor(y / .42); vec2 b = vec2(vW.x / 1.05 + .5 * mod(row, 2.), y / .42), q = abs(fract(b) - .5), id = floor(b); float joint = max(smoothstep(.45, .49, q.x), smoothstep(.40, .47, q.y));
        vec3 brick = mix(vec3(.42, .13, .070), vec3(.62, .24, .11), shHash(vec3(id, 1.))) * (.6 + .7 * g.g); brick = mix(brick, vec3(.16, .10, .12), joint); vec3 c = brick * (exp(-d * .55) * .85 + .10);
        c = mix(c, vec3(.60, .42, .26) * (.6 + .6 * g.r), smoothstep(.28, .22, d) * step(uWell.x - .25, y)); c *= mix(vec3(.45, .52, 1.), vec3(1.25, .86, .55), exp(-d * .8));
        if (y < uWell.x - .25) c = mix(vec3(.26, .15, .10), vec3(.050, .034, .055), smoothstep(0., 5., uWell.x - y)) * (.5 + n.r);
        c += spotLight(vW, vec3(0., 0., 1.)) * brick * .35; gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); front.position.set(0, CAVE_FLOOR - 35.02, shaft.z + 1.02); group.add(front);
  // Who looks back from the attic sees the fourth wall of the stairwell. From the front it is not there.
  const fourth = new Mesh(new PlaneGeometry(11.7, FLOOR * 2), finish(new MeshLambertMaterial({ color: "#8a9a48" }), { rim: 0.2 })); fourth.rotation.y = Math.PI; fourth.position.set(0, CAVE_FLOOR - FLOOR - 0.1, shaft.z + 1); own.add(fourth);

  // Light falls: from the fire down into the stairwell, and the moon through the round window.
  const beam = { value: 1 }, at: number[] = [], where: number[] = [], tint: number[] = [], index: number[] = [];
  const sheet = (a: Vector3, b: Vector3, wideA: Vector3, wideB: Vector3, c: number[], kind: number) => { const k = at.length / 3; for (const [p, w, s, t] of [[a, wideA, -1, 0], [a, wideA, 1, 0], [b, wideB, -1, 1], [b, wideB, 1, 1]] as const) { at.push(p.x + w.x * s, p.y + w.y * s, p.z + w.z * s); where.push(s * 0.5 + 0.5, t, kind); tint.push(...c); } index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); };
  for (const [x, z, w] of low ? [[-1.2, 0.2, 2.4], [1.6, -0.6, 2]] : [[-2.4, 0.3, 1.7], [-0.6, -0.8, 2], [1.4, 0.1, 1.8], [2.9, -1, 1.3]]) sheet(new Vector3(x * 0.55, shaft.high + 1, shaft.z + z), new Vector3(x * 1.35, shaft.high - 17, shaft.z + z), new Vector3(w * 0.55, 0, 0), new Vector3(w * 1.25, 0, 0), [2.1, 0.78, 0.20], 1);
  for (const dx of low ? [0] : [-0.8, 0.8]) sheet(new Vector3(dx, CAVE_FLOOR + 8.8 * ROOF_SIZE, back + 0.5), new Vector3(dx * 1.6 - 3.4, CAVE_FLOOR + 0.1, back + 10), new Vector3(1.6, 0.3, 0), new Vector3(2.8, 0, 0.6), [0.34, 0.50, 1.05], 0);
  const beams = new BufferGeometry(); beams.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); beams.setAttribute("aWhere", new BufferAttribute(new Float32Array(where), 3)); beams.setAttribute("aTint", new BufferAttribute(new Float32Array(tint), 3)); beams.setIndex(index);
  const rays = new Mesh(beams, new ShaderMaterial({
    uniforms: { ...look, uBurn: beam }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: "attribute vec3 aWhere, aTint; varying vec3 vK, vW, vC; void main() { vK = aWhere; vC = aTint; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec3 vK, vW, vC; uniform float uBurn;
      void main() { float body = smoothstep(0., .35, vK.x) * smoothstep(1., .65, vK.x) * smoothstep(1., .15, vK.y) * smoothstep(0., .05, vK.y) * smoothstep(2., 6., distance(vW, cameraPosition)), n = texture2D(uNoise, vec2(vW.x * .16 + vK.z * uTime * .01, vW.y * .035 - uTime * .012)).r;
        gl_FragColor = vec4(shadeGrade(vC * body * (.25 + n) * mix(.16, .13 * uBurn * (.85 + .15 * sin(uTime * 7.3) * sin(uTime * 4.1)), vK.z)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); rays.renderOrder = 3; rays.name = "beams"; group.add(rays);

  // An old tub under a leak: here the tank fills. White enamel, a brass rim and four feet.
  const cup = finish(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { rim: 0.3 }), rim = new LatheGeometry([[0.1, 0.42], [1.9, 0.42], [2.8, 0.62], [3.35, 1.15], [3.55, 1.75], [3.75, 1.82], [3.7, 1.68], [3.4, 1.05], [2.8, 0.48], [1.9, 0.26], [0.1, 0.24]].map(([x, y]) => new Vector2(x, y)), low ? 28 : 44), rp = rim.getAttribute("position"), hue = new Color(), paint = new Float32Array(rp.count * 3);
  for (let i = 0; i < rp.count; i++) { const r = Math.hypot(rp.getX(i), rp.getZ(i)); hue.set(r > 3.52 ? "#d09a3c" : i % 11 > 5 ? "#e07a3a" : "#f2ead8").toArray(paint, i * 3); } rim.setAttribute("color", new BufferAttribute(paint, 3));
  const room = { value: { x: 0, y: 0, z: 0, w: 0 } }, water = saucerWater(room, low), foot = new IcosahedronGeometry(0.42, 1), fp = new Float32Array(foot.getAttribute("position").count * 3); for (let i = 0; i < fp.length; i += 3) hue.set("#d09a3c").toArray(fp, i); foot.setAttribute("color", new BufferAttribute(fp, 3));
  for (const p of place.inside.pools) {
    const tub = new Mesh(rim, cup), face = new Mesh(new CircleGeometry(3.3, 40).rotateX(-Math.PI / 2), water), feet = new InstancedMesh(foot, cup, 4); tub.position.set(p[0], CAVE_FLOOR, p[2]); face.position.set(p[0], CAVE_FLOOR + 1.32, p[2]); for (const o of [tub, face]) o.scale.set(0.98, 1, 0.74); face.renderOrder = 1;
    for (let i = 0; i < 4; i++) feet.setMatrixAt(i, new Matrix4().makeTranslation(p[0] + (i % 2 ? 1.7 : -1.7), CAVE_FLOOR + 0.3, p[2] + (i < 2 ? 1.15 : -1.15))); feet.frustumCulled = false; group.add(tub, face, feet);
  }

  const v = new Vector3(), glowAt: Lamp = { at: new Vector3(0, shaft.high - 0.5, shaft.z), color: ember, power: 0 }; lamps.push(glowAt); const sorted = [...lamps], score = new Map<Lamp, number>();
  const dusk = new Color("#8a94e0").multiplyScalar(1.05), wood = new Color("#c07a50").multiplyScalar(0.75); let old = 0, calm = 0, spin = 0;
  return {
    group,
    lamps(eye, ahead) { for (const l of lamps) { const d = v.copy(l.at).sub(eye).length(); score.set(l, (1 - Math.min(1, d / 26)) * (0.45 + 0.55 * Math.max(-0.4, v.dot(ahead) / d)) + (l === glowAt && l.power > 0 ? 1 : 0)); } return sorted.sort((a, b) => score.get(b)! - score.get(a)!); },
    update(state: LevelState) {
      const time = look.uTime.value, dt = Math.min(0.1, Math.max(0, time - old)), burning = state.fires.some((x) => x.size > 0.02), y = state.rocket.pos[1], under = Math.min(1, Math.max(0, (CAVE_FLOOR - 0.5 - y) / 3)); old = time;
      calm += ((burning ? 0 : 1) - calm) * (1 - Math.exp(-2.6 * dt)); beam.value += ((burning ? 1 : 0.12) - beam.value) * (1 - Math.exp(-2 * dt)); room.value.w = calm;
      // The nearer to the attic, the hotter the light from above.
      glowAt.power = burning ? under * (3 + 9 * Math.min(1, Math.max(0, (y - shaft.low) / (shaft.high - shaft.low)))) * (0.85 + 0.15 * Math.sin(time * 9) * Math.sin(time * 5.3)) : 0; glowAt.at.y = Math.min(shaft.high - 0.6, y + 6.5);
      attic.group.visible = own.visible = y > CAVE_FLOOR - 21; stairs.group.visible = front.visible = y < CAVE_FLOOR + 9;
      look.uSky.value.lerp(dusk, 0.35 + 0.4 * calm * (1 - under)); look.uBounce.value.lerp(wood, 0.5 + 0.3 * calm);
      const slide = 1 - Math.min(1, Math.max(0, (y - CAVE_FLOOR - 1.2) / 2.2)); for (const o of hatch) o.position.z = shut + 3 * slide * slide * (3 - 2 * slide);
      // When the fire is out, the toys wake.
      if (horse) horse.rotation.z = (0.03 + 0.17 * calm) * Math.sin(time * (1.1 + 1.6 * calm)); spin += dt * (0.4 + 11 * calm); for (const [i, t] of [top, top2].entries()) if (t) { t.quaternion.setFromAxisAngle(Z1, 0.22 * (1 - calm) + 0.05 * Math.sin(time * 3 + i)).premultiply(TURN.setFromAxisAngle(UP, spin * (i ? -1 : 1))); }
      hung.forEach((o, i) => { o.rotation.z = (0.05 + 0.10 * calm) * Math.sin(time * 1.5 + i * 2); });
    },
    dispose() { stairs.dispose(); attic.dispose(); rim.dispose(); foot.dispose(); cup.dispose(); fourth.geometry.dispose(); fourth.material.dispose(); group.traverse((o) => { const m = o as Mesh; if (m.geometry && (m.material as ShaderMaterial).isShaderMaterial) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); },
  };
}
