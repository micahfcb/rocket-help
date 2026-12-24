/**
 * The fight on the great comb: a bowl of wax cells that grew out over the planet. In the middle the lids are shut and flat, there the clock stomps. To the sides and behind it rises in steps, open cells hold honey, and flowers and hives stand on the rim.
 * Bees and children watch from there. Only pictures: the rules know nothing of all this.
 */
import { BufferAttribute, BufferGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from "three";
import type { LevelState, Tier } from "../../contract.ts";
import { createKids } from "../cast/kids.ts";
import { HONEY } from "../honey.ts";
import { has, many } from "../kit.ts";
import { look, SHADE } from "../shade.ts";
import { randomFrom } from "./layout.ts";
import { createScenery, type Piece } from "./scenery.ts";

/** Height of the flat middle: 6.81 m below the middle of the clock's face, see run/notes/clock.md. */
export const COMB = -5.71;
const CELL = 1.55, ROW = Math.sqrt(3);
const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** Height of the comb over its middle. Flat where the foot comes down. */
const rise = (x: number, z: number) => 4.6 * ease((Math.abs(x) - 10.5) / 13) + 5.2 * ease((-z - 13) / 15) - 1.6 * ease((z - 2) / 9);

function combShape(low: boolean): { geometry: BufferGeometry; tops: Vector3[] } {
  const rnd = randomFrom(61), position: number[] = [], normal: number[] = [], local: number[] = [], kind: number[] = [], index: number[] = [], tops: Vector3[] = [], far = low ? 26 : 31;
  const corner = Array.from({ length: 6 }, (_, i) => [Math.cos(((i * 60 + 30) * Math.PI) / 180), Math.sin(((i * 60 + 30) * Math.PI) / 180)]);
  type Cell = { x: number; y: number; z: number; type: number; tone: number; deep: number };
  const cells = new Map<string, Cell>(), next = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] as const;
  for (let a = -20; a <= 20; a++) for (let b = -20; b <= 12; b++) {
    const x = CELL * 2 * (a + b / 2), z = CELL * ROW * b, reach = Math.hypot(x / far, (z + 12) / 21), ragged = 0.13 * Math.sin(a * 1.9 + b) + 0.08 * Math.sin(b * 2.7 - a); if (reach > 1 + ragged) continue;
    const middle = Math.abs(x) < 10.5 && z > -11, y = COMB + rise(x, z) + (middle ? 0 : (rnd() - 0.4) * 0.95), pick = rnd(), type = middle ? (pick < 0.80 ? 1 : 2) : pick < 0.42 ? 0 : pick < 0.86 ? 1 : 2, tone = rnd(), deep = reach > 0.86 + ragged ? 3.5 + rnd() * 3.5 : 2.4; if (type === 1 && !middle) tops.push(new Vector3(x, y, z));
    cells.set(`${a},${b}`, { x, y, z, type, tone, deep });
  }
  const around = (a: number, b: number) => next.flatMap(([i, j]) => cells.get(`${a + i},${b + j}`) ?? []);
  // The ragged edge may leave a hole in the middle of the comb. The bright sky would shine through it.
  for (let a = -20; a <= 20; a++) for (let b = -20; b <= 12; b++) {
    if (cells.has(`${a},${b}`)) continue;
    const all = around(a, b); if (all.length === 6) cells.set(`${a},${b}`, { x: CELL * 2 * (a + b / 2), y: all.reduce((sum, c) => sum + c.y, 0) / 6, z: CELL * ROW * b, type: 1, tone: 0.5, deep: 2.4 });
  }
  for (const [key, c] of cells) {
    // Every wall reaches below the rim of its lowest neighbour, or the sky shines through the gap under it.
    const [a, b] = key.split(",").map(Number), { x, y, z, type, tone } = c, middle = Math.abs(x) < 10.5 && z > -11, deep = Math.max(c.deep, ...around(a, b).map((o) => y - o.y + 0.3));
    // Rings of one cell: its middle, the edge of the honey or the lid, the inner and outer edge of the wall, and the side below.
    const dip = type === 1 ? 0.10 : type === 0 ? -0.10 : -0.55, rings = [[0.86, type === 1 ? -0.03 : dip, 0], [0.89, 0, 1], [0.985, 0, 1], [1.0, -0.05, 1], [1.0, -deep, 1]] as const, from = position.length / 3;
    position.push(x, y + dip, z); normal.push(0, 1, 0); local.push(0, 0); kind.push(type, tone);
    rings.forEach(([r, h], j) => { for (let i = 0; i < 6; i++) { const [c, s] = corner[i], R = (CELL * 2) / ROW * r; position.push(x + c * R, y + h, z + s * R); if (j < 3) normal.push(j === 0 && type === 1 ? c * 0.3 : 0, 1, j === 0 && type === 1 ? s * 0.3 : 0); else normal.push(c, j === 3 ? 0.5 : 0, s); local.push(c * r, s * r); kind.push(type, tone); } });
    for (let i = 0; i < 6; i++) { const n = (i + 1) % 6; index.push(from, from + 1 + n, from + 1 + i); for (let j = 0; j < 4; j++) { const p = from + 1 + j * 6; index.push(p + i, p + n, p + i + 6, p + i + 6, p + n, p + n + 6); } }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3)); g.setAttribute("aLocal", new BufferAttribute(new Float32Array(local), 2)); g.setAttribute("aKind", new BufferAttribute(new Float32Array(kind), 2)); g.setIndex(index); g.computeBoundingSphere(); return { geometry: g, tops };
}

function combMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: look, dithering: true,
    vertexShader: "attribute vec2 aLocal, aKind; varying vec3 vW, vN; varying vec2 vL, vK; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vL = aLocal; vK = aKind; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} ${HONEY} varying vec3 vW, vN; varying vec2 vL, vK;
      void main() {
        vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 v = toEye / dist, up = vec3(0., 1., 0.), n = normalize(vN); vec2 q = abs(vL); float r = max(q.x, q.x * .5 + q.y * .8660254) * 1.1547;
        vec4 fine = texture2D(uNoise, vW.xz * .16 + vW.y * .05), wide = texture2D(uNoise, vW.xz * .035); float side = smoothstep(.55, .25, n.y), rim = max(smoothstep(.86, .90, r), side), sunk = step(1.5, vK.x), wet = (1. - step(.5, vK.x)) * (1. - rim), below = smoothstep(0., -4., vW.y - (${COMB.toFixed(2)}));
        // The skin of the wax is never flat: dents, and a fold around each lid.
        vec2 bend = (texture2D(uNoise, vW.xz * .23 + vK.y).rg - .5) * mix(.34, .10, wet) * (1. - side); bend += vL * smoothstep(.62, .84, r) * (1. - rim) * .35 * (1. - wet); n = normalize(n + vec3(bend.x, 0., bend.y));
        float d = mix(mix(1.5, 3.6, vK.y * vK.y) + (fine.g - .5) * .9, 5.2, sunk); d = mix(d, 1.9 + wide.r * 1.6, wet); d = mix(d, .85 + fine.g * .9, rim * (1. - side)); d += side * (1.0 + 3.0 * below);
        vec3 c = honeyLight(honeyThrough(d), wet, n, v, uSun, uSunColor, up, 0., vW.xz * 1.5, v.xz / (max(v.y, 0.) + .35), dist) * mix(1.20, 1.35, wet);
        // Soft shade where a cell is deep, along the walls, and under the rim.
        float shut = smoothstep(.55, .87, r) * (1. - rim); c *= 1. - shut * mix(.35, .65, sunk) ; c *= 1. - .55 * sunk * (1. - rim); c *= mix(1., .40, below * side) * mix(1., .72, side);
        // Behind the rocket the comb is calmer and darker: its walls and lids come close to one dark amber, so that the small cream rocket can be read.
        float back = smoothstep(-9., -19., vW.z) * .75 + smoothstep(9., 16., abs(vW.x)) * .4; c = mix(c, vec3(dot(c, vec3(.4, .5, .1))) * vec3(1.02, .48, .16), min(back, .8) * .55);
        c += honeyThrough(d * .5) * spotLight(vW, n) * .55 + honeyShine(n, v, up, uSun, uSunColor, 0., max(wet, .25)) * mix(.6, 1.2, wet);
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

export type Arena = { group: Group; update(state: LevelState, time: number, dt: number): void; dispose(): void };

export function createArena(tier: Tier): Arena {
  const group = new Group(), low = tier === "low", rnd = randomFrom(18), { geometry, tops } = combShape(low), comb = new Mesh(geometry, combMaterial()), pieces: Piece[] = [], q = new Quaternion(), e = new Euler(), m = new Matrix4(), p = new Vector3(), s = new Vector3(), v = new Vector3(); group.name = "arena"; group.add(comb);
  /** Puts a thing on the nearest shut cell, so that nothing stands in a hole. */
  const spot = (x: number, z: number) => tops.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a), tops[0]);
  const stand = (name: string, x: number, z: number, size: number, turn: number, lean = 0) => { const at = spot(x, z), far = low && has(`${name}far`) ? `${name}far` : name; pieces.push({ name: far, at: new Matrix4().compose(new Vector3(at.x, at.y, at.z), new Quaternion().setFromEuler(new Euler(0, turn, lean)), new Vector3(size, size, size)) }); };
  for (const [name, x, z, size, turn] of [["hive0", -17, -22, 1.5, 0.5], ["hive1", 17.5, -20, 1.5, -0.55], ["hive2", -22, -12, 1.35, 0.9], ["hive0", 23, -10, 1.3, -0.9], ["comb0", -10, -27, 1.6, 0.3], ["comb1", 9.5, -28, 1.8, -0.2], ["comb1", -26, -19, 1.7, 0.7], ["comb0", 26, -18, 1.7, -0.8], ["comb0", 2, -31, 1.4, 0.1]] as const) stand(name, x, z, size, turn);
  for (const [x, z, size, turn] of [[-13, -19, 1.25, 0.4], [13, -18, 1.2, -0.4], [-20, -8, 1.1, 0.8], [19.5, -6, 1.15, -0.8], [-6, -25, 1.3, 0.2], [6.5, -25.5, 1.2, -0.2]] as const) stand(pieces.length % 2 ? "lampflower0" : "lampflower1", x, z, size, turn + rnd() * 0.3, (rnd() - 0.5) * 0.12);
  const scenery = createScenery(pieces, 1, "comb garden"); group.add(scenery.group);

  // Bees sail through the evening, far from the clock. At the end they come nearer and dance.
  const count = low ? 7 : 12, bees = has("beefly") ? many("beefly", count) : []; for (const x of bees) { x.frustumCulled = false; group.add(x); }
  const flight = Array.from({ length: count }, (_, i) => ({ turn: (i / count) * 6.283 + rnd(), far: 13 + rnd() * 7, high: -1 + rnd() * 7.5, pace: (0.07 + rnd() * 0.06) * (i % 2 ? 1 : -1) }));
  // The children have come up to watch. They jump when the clock sleeps at last.
  const seats = ([[-11.5, -14.5], [-14.4, -13.0], [11.6, -14.5], [14.6, -12.6], [16.8, -9.0], [-17.0, -9.4]] as const).slice(0, low ? 4 : 6).map(([x, z]) => { const at = spot(x, z); return new Matrix4().compose(new Vector3(at.x, at.y + 0.1, at.z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-at.x, 4 - at.z)), new Vector3(1.7, 1.7, 1.7)); });
  const kids = createKids(seats.map((matrix, i) => ({ matrix, body: (i % 2) as 0 | 1, color: i % 3 }))); group.add(kids.root); let act = "", glad = 0;
  return {
    group,
    update(state, time, dt) {
      const now = state.boss?.act ?? "", over = now === "out" && (state.boss?.t ?? 0) > 3 || now === "friend" || now === "sleep"; glad += ((over ? 1 : 0) - glad) * (1 - Math.exp(-1.5 * dt)); const want = over ? "cheer" : now === "hurt" ? "cheer" : now === "sign" || now === "stomp" ? "hide" : "idle"; if (want !== act) { act = want; seats.forEach((_, i) => kids.act(i, want)); } kids.update(dt);
      flight.forEach((b, i) => {
        const a = b.turn + time * b.pace * (1 + glad * 1.5), far = b.far * (1 - 0.25 * glad); p.set(Math.sin(a) * far * 1.25, b.high + 0.5 * Math.sin(time * 0.6 + i * 2) + glad, -10 - Math.cos(a) * far * 0.75); if (p.z > -5) p.y += (p.z + 5) * 0.6;
        const way = b.pace > 0 ? 1 : -1; v.set(Math.cos(a) * 1.25 * way, 0, Math.sin(a) * 0.75 * way); q.setFromEuler(e.set(0.1 * Math.sin(time * 1.1 + i), Math.atan2(v.x, v.z), 0.2 * Math.sin(time * 0.9 + i))); m.compose(p, q, s.setScalar(1.3 + 0.2 * (i % 3))); for (const x of bees) x.setMatrixAt(i, m);
      });
      for (const x of bees) x.instanceMatrix.needsUpdate = true;
    },
    dispose() { scenery.dispose(); kids.dispose(); geometry.dispose(); (comb.material as ShaderMaterial).dispose(); for (const x of bees) x.dispose(); },
  };
}
