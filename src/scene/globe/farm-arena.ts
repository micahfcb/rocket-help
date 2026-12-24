/**
 * The fight with the pot: an open field kitchen between the beds, at noon. A round yard of pale trampled earth, striped awnings with tables at both sides, rows of vegetables that run to the horizon, and the greenhouse far behind.
 * The yard is calm and pale for one reason: the three rings on it must read at once. Here each ring gets a dark bed under it and a curtain of light over it, because the eye looks along the ground and a flat ring would be a thin line.
 * Children watch from behind the tables, and three come to the pot at the end. Only pictures: the rules know nothing of all this.
 */
import { AddEquation, BufferAttribute, CustomBlending, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, Vector4 } from "three";
import type { Tier } from "../../contract.ts";
import { createKids } from "../cast/kids.ts";
import type { PotActor } from "../cast/pot.ts";
import { RING_R } from "../../sim/bosses/pot.ts";
import { seaHero } from "../hero-hole.ts";
import { has, many } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { createNoonAir, NOON } from "./farm-air.ts";
import type { Arena } from "./honey-arena.ts";
import { randomFrom } from "./layout.ts";
import { box, put, round, sewBits, type Bit, type SeaPiece } from "./sea-props.ts";
import { seaSet } from "./sea-real.ts";

/** The ground under the pot, see run/notes/pot.md. */
export const FIELD = -4.9;
const Y = new Vector3(0, 1, 0), RED = "#d8402c", CREAM = "#fff2d8", WOOD = "#a87a4c", DARK = "#6a4630";

function ground(low: boolean, rings: { value: Vector4[] }, foot: { value: Vector4 }): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(new PlaneGeometry(300, 220).rotateX(-Math.PI / 2).translate(0, FIELD, -70), new ShaderMaterial({
    uniforms: { ...look, uRings: rings, uFoot: foot, uSeaHero: seaHero }, defines: low ? { PLAIN: 1 } : {}, dithering: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${NOON} varying vec3 vW; uniform vec4 uRings[3], uFoot, uSeaHero;
      void main() {
        vec3 to = vW - cameraPosition, up = vec3(0., 1., 0.); float dist = length(to); vec2 p = vW.xz; vec4 a = texture2D(uNoise, p * .035), b = texture2D(uNoise, p * .23);
        // The yard: pale trampled earth with some straw. Around it a rim of grass.
        float yard = length((p - vec2(0., -5.)) / vec2(17., 12.)) + (a.r - .5) * .22 + (b.g - .5) * .05, open = smoothstep(1.03, .97, yard), rim = smoothstep(1.16, 1.10, yard) * (1. - open); vec3 clay = mix(vec3(.50, .365, .215), vec3(.62, .475, .300), smoothstep(.3, .7, a.g)) * (.93 + .16 * b.r);
        #ifndef PLAIN
          { vec2 g = p * 1.5, i = floor(g), f = fract(g) - .5; float turn = shHash(vec3(i, 3.)) * 6.3; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f; clay = mix(clay, vec3(.78, .60, .28), smoothstep(.030, .015, abs(f.x)) * smoothstep(.34, .30, abs(f.y)) * step(.62, shHash(vec3(i, 8.))) * smoothstep(60., 40., dist) * .7); }
        #endif
        // The beds: rows that run to the horizon, 15 m wide, with a grass path between two beds.
        float bed = p.x / 15. + .5, id = floor(bed), in1 = abs(fract(bed) - .5) * 15., kind = shHash(vec3(id, floor((p.y + 26.) / 34.), 2.)), row = p.x / 1.9, wide = fwidth(row) + .001, ridge = abs(fract(row) - .5) * 2.; float plant = smoothstep(.34, .34 + .30, 1. - ridge + (b.g - .5) * .55);
        vec3 crop = kind < .48 ? vec3(.130, .310, .040) : kind < .80 ? vec3(.260, .390, .060) : kind < .90 ? vec3(.190, .100, .200) : vec3(.110, .270, .060), soil = mix(vec3(.115, .066, .040), vec3(.190, .115, .070), smoothstep(.3, .7, b.r)); vec3 rows = mix(soil, crop * (.65 + .8 * b.g), plant); rows = mix(rows, mix(soil, crop, .50), smoothstep(.35, 1.1, wide));
        vec3 grass = mix(vec3(.170, .300, .055), vec3(.270, .400, .080), smoothstep(.3, .7, a.b * .5 + b.g * .5)); float path = max(smoothstep(6.4, 6.9, in1), smoothstep(1.5, 1.1, abs(mod(p.y + 26., 34.) - 1.)) ); vec3 c = mix(rows, grass, path); c = mix(c, grass * .92, rim); c = mix(c, clay, open);
        // Shadows: the pot, the rocket, soft clouds. The sun stands high, so they lie near.
        float lit = 1. - .30 * smoothstep(.52, .68, texture2D(uNoise, p * .0065 + uTime * vec2(.0016, .0007)).r) * smoothstep(20., 40., dist - 10.); vec2 o = p - uSeaHero.xz - vec2(.35, -.35) * (uSeaHero.y - ${FIELD.toFixed(1)}) * .5; lit *= 1. - .55 * smoothstep(1.7, .6, length(o * vec2(1., 1.2))) * uSeaHero.w; lit *= 1. - .62 * smoothstep(1.2, .45, length((p - uFoot.xz - vec2(.5, -.3)) / vec2(2.6, 1.8)));
        vec3 col = c * (uSunColor * max(uSun.y, 0.) * lit * .3183 + skyLight(up, up, 0.)) + spotLight(vW, up) * c;
        // Where a dumpling will land: a dark red bed, wider than the ring, with a white edge. The pot draws the filling on top.
        for (int i = 0; i < 3; i++) { vec4 r = uRings[i]; if (r.w < .01) continue; float d = length(p - r.xz), k = r.w; col = mix(col, vec3(.16, .012, .010), smoothstep(${(RING_R + 0.42).toFixed(2)}, ${(RING_R + 0.30).toFixed(2)}, d) * k * .92); col = mix(col, vec3(1.25, .13, .035) * (.8 + .3 * sin(uTime * 11.)), smoothstep(${RING_R.toFixed(2)}, ${(RING_R - 0.08).toFixed(2)}, d) * k * .85); col = mix(col, vec3(1.9, 1.65, 1.1), smoothstep(.16, .07, abs(d - ${(RING_R + 0.05).toFixed(2)})) * k); }
        vec3 air = noonSky(.015, 0.); col = mix(col, mix(air, vec3(.30, .50, .42), .35), smoothstep(60., 150., dist) * .70); gl_FragColor = vec4(shadeGrade(col), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); m.frustumCulled = false; return m;
}

/** A curtain of light over each ring, as high as the rocket. It pulses faster when the places stand still. */
function curtains(rings: { value: Vector4[] }, lock: { value: number }): InstancedMesh {
  const g = new CylinderGeometry(RING_R, RING_R, 1, 28, 1, true).translate(0, 0.5, 0), n = new InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1); g.setAttribute("aRing", n);
  const m = new InstancedMesh(g, new ShaderMaterial({
    uniforms: { ...look, uRings: rings, uLock: lock }, side: DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec4 uRings[3]; uniform float uLock, uTime; attribute float aRing; varying vec3 vK; varying float vUp; void main() { vec4 r = aRing < .5 ? uRings[0] : aRing < 1.5 ? uRings[1] : uRings[2]; vUp = position.y; vK = vec3(r.w, dot(normal, normalize(cameraPosition - vec3(r.x, r.y, r.z))), uv.x); vec3 p = vec3(r.x + position.x, ${FIELD.toFixed(2)} + position.y * (3.0 + .4 * uLock) * r.w, r.z + position.z); gl_Position = r.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} uniform float uLock; varying vec3 vK; varying float vUp;
      void main() {
        // Small arrows run down on it: something falls here.
        float edge = 1. - abs(vK.y), stripe = fract(vUp * 2.2 + uTime * (1.1 + uLock * 1.2) + abs(fract(vK.z * 7.) - .5) * .9), arrow = smoothstep(.0, .06, stripe) * smoothstep(.34, .28, stripe), a = (.30 + .30 * edge + .42 * arrow) * pow(1. - vUp, 1.15) * vK.x * step(0., vK.y + 2.); a = clamp(a, 0., .85); vec3 c = mix(vec3(1.1, .10, .030), vec3(1.7, .85, .25), arrow * .8);
        gl_FragColor = vec4(shadeGrade(c), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }`,
  }), 3); const one = new Matrix4(); for (let i = 0; i < 3; i++) m.setMatrixAt(i, one); m.frustumCulled = false; m.renderOrder = 15; return m;
}

/** A striped awning on four poles, with a table under it: bowls, a cutting board, loaves, and pans that hang from the bar. 6 m wide, front +z. */
function kitchen(side: number): Bit[] {
  const out: Bit[] = [], w = 3.0, d = 1.5, high = 4.3; for (const x of [-w, w]) for (const z of [-d, d]) out.push({ shape: box(0.16, high + (z < 0 ? 0.7 : 0), 0.16, x, (high + (z < 0 ? 0.7 : 0)) / 2, z), color: WOOD });
  const n = 9, step = (w * 2 + 0.7) / n; for (let i = 0; i < n; i++) { const x = -w - 0.35 + (i + 0.5) * step, c = i % 2 ? CREAM : RED; out.push({ shape: box(step + 0.01, 0.10, 3.9, x, high + 0.38, 0, 0.19), color: c, glow: 0.08 }, { shape: put(new CylinderGeometry(step / 2, step / 2, 0.08, 12, 1, false, 0, Math.PI), x, high - 0.05, 1.93, Math.PI / 2, 0, Math.PI / 2), color: c, glow: 0.08 }); }
  out.push({ shape: box(5.4, 0.16, 1.5, 0, 1.62, 0.2), color: "#b88a58" }, { shape: box(5.1, 0.12, 1.2, 0, 0.55, 0.2), color: WOOD }); for (const x of [-2.4, 2.4]) for (const z of [-0.4, 0.8]) out.push({ shape: box(0.18, 1.6, 0.18, x, 0.8, z), color: DARK });
  const bowl = (x: number, z: number, r: number, color: string, soup: string) => out.push({ shape: put(round([[0, 0], [0.5, 0.02], [0.85, 0.28], [1.0, 0.56], [0.92, 0.56], [0.74, 0.28], [0, 0.12]], 16), x, 1.70, z, 0, 0, 0, r), color }, { shape: put(new CylinderGeometry(0.88, 0.88, 0.02, 16), x, 1.70 + 0.44 * r, z, 0, 0, 0, r), color: soup });
  bowl(-1.9, 0.35, 0.46, "#3f74c8", "#e89030"); bowl(-0.75, 0.5, 0.38, CREAM, "#d85a2c"); bowl(1.95, 0.4, 0.44, "#3f74c8", "#78b040"); out.push({ shape: box(1.1, 0.09, 0.7, 0.65, 1.75, 0.4), color: "#d8b078" }); for (let i = 0; i < 4; i++) out.push({ shape: put(new CylinderGeometry(0.16 - 0.02 * i, 0.16 - 0.02 * i, 0.09, 10), 0.30 + i * 0.24, 1.87, 0.4, 0, 0, 1.2), color: "#f08a30", glow: 0.1 });
  for (let i = 0; i < 4; i++) { const x = -1.95 + i * 1.3; out.push({ shape: box(0.04, 0.5, 0.04, x, high - 0.45, -d + 0.1), color: DARK }, { shape: put(new SphereGeometry(0.34 + 0.05 * (i % 2), 14, 8, 0, 6.283, 1.5708, 1.5708), x, high - 0.65, -d + 0.1), color: ["#c8743c", "#5a626a", "#d8a040", "#5a626a"][i] }); }
  // Firewood and a crate at the outer side.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) out.push({ shape: put(new CylinderGeometry(0.24, 0.24, 1.5, 9), side * 4.2 + (i - (3 - r) / 2) * 0.5, 0.24 + r * 0.42, 0.3, Math.PI / 2), color: ["#8a5a36", "#7a4e30", "#9a6a42"][(i + r) % 3] }); return out;
}
/** Small flags on a cord between two masts, over the far edge of the yard. */
function flags(ax: number, bx: number, z: number, high: number): Bit[] {
  const out: Bit[] = [], n = 16, at = (k: number) => new Vector3(ax + (bx - ax) * k, high - 5.6 * k * (1 - k), z), t = new Matrix4(); for (const x of [ax, bx]) out.push({ shape: put(new CylinderGeometry(0.10, 0.14, high, 8), x, high / 2, z), color: WOOD }, { shape: put(new SphereGeometry(0.24, 10, 8), x, high + 0.1, z), color: "#ffc43a", glow: 0.2 });
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), l = q.distanceTo(p); t.compose(p.clone().add(q).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), q.clone().sub(p).normalize()), new Vector3(1, 1, 1)); out.push({ shape: box(l, 0.04, 0.04).applyMatrix4(t), color: CREAM }, { shape: put(new CylinderGeometry(0, 0.42, 0.72, 3, 1), 0, -0.36, 0, Math.PI, 0, 0, 1, 1, 0.10).applyMatrix4(t), color: ["#d8402c", "#ffc43a", "#3f8ad8", "#58a844"][i % 4], glow: 0.12 }); } return out;
}

export function createPotArena(tier: Tier, pot: PotActor): Arena {
  const group = new Group(), low = tier === "low", rnd = randomFrom(29), rings = { value: [0, 1, 2].map(() => new Vector4(0, FIELD, 0, 0)) }, foot = { value: new Vector4(0, FIELD, -7, 1) }, lock = { value: 0 }, floor = ground(low, rings, foot), light = curtains(rings, lock), air = createNoonAir(FIELD); group.name = "arena"; group.add(air, floor, light);
  const at = (x: number, z: number, size: number, turn = 0, y = 0) => new Matrix4().compose(new Vector3(x, FIELD + y, z), new Quaternion().setFromAxisAngle(Y, turn), new Vector3(size, size, size)), pieces: SeaPiece[] = [], add = (name: string, m: Matrix4, far = false) => { const n = far && has(`${name}far`) ? `${name}far` : name; if (has(n)) pieces.push({ name: n, at: m }); };
  // Far: the greenhouse on the left, homes, cabbages like hills. Near: beds, barrel, barrow. The middle behind the pot stays open and pale.
  add("greenhouse", at(-23, -62, 2.5, 0.35), low); add("pumpkin0", at(18.5, -34, 2.2, -0.5)); add("pumpkin1", at(-18, -36, 2.2, 0.5)); add("pumpkin2", at(33, -52, 2.4, -0.6), true); add("pumpkin0", at(-40, -50, 2.4, 0.7), true);
  for (const [x, z, s] of [[30, -84, 3.6], [-52, -88, 4.2], [9, -98, 3.4], [58, -92, 4.2], [-14, -104, 3.0]]) add("cabbage0", at(x, z, s, x), true);
  add("bed", at(-15.2, -14.5, 1.5, 0.35)); add("bed", at(15.4, -15, 1.5, -0.35)); add("scarecrow", at(20.5, -22, 1.9, -0.5)); add("rainbarrel", at(-13.2, -8.8, 1.45, 0.6)); add("wheelbarrow", at(13.4, -9.4, 1.5, -0.7)); add("can", at(-15.6, -9.6, 1.4, 1.2)); for (const [x, z, s] of [[-24.5, -23, 1.7], [25.5, -27, 1.6]]) { add("hole", at(x, z, s)); add("carrot", at(x, z, s, x)); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add("gardenfence", at(s * (13 + i * 3.3), -27 - i * 0.7, 1.6, -s * 0.2));
  const props = seaSet(pieces, "kitchen garden"); props.group.traverse((o) => { o.frustumCulled = false; }); group.add(props.group);
  const plain = sewBits([{ bits: kitchen(-1), at: at(-9.8, -18.5, 1.0, 0.28) }, { bits: kitchen(1), at: at(9.9, -19, 1.0, -0.28) }, { bits: flags(-13.6, 13.8, -21.5, 8.6), at: at(0, 0, 1) }]); plain.frustumCulled = false; group.add(plain);
  // Corn and beans at both sides, in rows. On low most of them are crossed sheets.
  const stalks: InstancedMesh[] = [], list: { kind: string; far: boolean; at: Matrix4 }[] = []; for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) list.push({ kind: r === 1 ? "beans" : "corn", far: r > 0 || low, at: at(s * (21 + i * 2.7 + r * 3), -31 - r * 7 + rnd() * 1.2, 1.5 + 0.35 * rnd(), rnd() * 6) });
  for (const kind of ["corn", "beans"]) for (const far of [false, true]) { const mine = list.filter((x) => x.kind === kind && x.far === far), name = far ? `${kind}far` : kind; if (mine.length && has(name)) for (const c of many(name, mine.length)) { mine.forEach((x, i) => c.setMatrixAt(i, x.at)); c.frustumCulled = false; group.add(c); stalks.push(c); } }

  const SIZE = 1.9, seats = [[-11.2, -20.6], [-8.2, -20.9], [8.4, -21.2], [11.4, -20.8]] as const, kids = createKids([...seats.map(([x, z], i) => ({ matrix: at(x, z, SIZE, Math.atan2(-x, 16), 0.55), body: (i % 2) as 0 | 1, color: i % 3 })), ...[0, 1, 2].map((i) => ({ matrix: new Matrix4().makeScale(0, 0, 0), body: (i % 2) as 0 | 1, color: i }))]); group.add(kids.root);
  let act = ""; const seat = new Matrix4();
  return {
    group,
    update(state, _time, dt) {
      const b = state.boss, now = b?.act ?? "", r = state.rocket.pos, v = b?.v ?? {}; seaHero.value.set(r[0], r[1], r[2], 1); if (b) foot.value.set(b.pos[0], FIELD, b.pos[2], 1);
      // The rings of the rules: they come with the sign and go when the last dumpling is down.
      const on = b && (now === "sign" || (now === "toss" && b.t < 1.34)) ? 1 : 0; lock.value = now === "toss" ? 1 : v.locked ?? 0; [v.ax, v.bx, v.cx].forEach((x, i) => { const k = rings.value[i], want = on && x !== undefined && !(now === "toss" && b!.t > [1.06, 1.2, 1.34][i]) ? 1 : 0; if (x !== undefined && b) { k.x = b.pos[0] + x; k.z = b.pos[2] + ([v.az, v.bz, v.cz][i] ?? 7); } k.w += (want - k.w) * (1 - Math.exp(-(want ? 14 : 18) * dt)); }); light.visible = rings.value.some((k) => k.w > 0.01);
      const want = now === "hurt" || now === "friend" || now === "out" || now === "open" ? "cheer" : now === "sign" || now === "toss" || now === "angry" ? "hide" : "idle"; if (want !== act) { act = want; seats.forEach((_, i) => kids.act(i, want, i * 0.17)); }
      const there = now === "out" || now === "friend"; for (let i = 0; i < 3; i++) { kids.place(4 + i, there ? seat.multiplyMatrices(pot.root.matrixWorld, pot.seats[i]) : seat.makeScale(0, 0, 0)); if (there) kids.act(4 + i, pot.acts[i]); } kids.update(dt);
    },
    dispose() { seaHero.value.w = 0; kids.dispose(); air.release(); for (const x of [floor, light]) { x.geometry.dispose(); (x.material as ShaderMaterial).dispose(); } light.dispose(); props.dispose(); plain.geometry.dispose(); for (const c of stalks) c.dispose(); },
  };
}
