/**
 * The last party, at the foot of the star: a round floor of snow rises out of the branches, with a string of lamps around it. All eleven bosses pop up on it one after the other, in two rows, and dance. Children of all planets stand around it.
 * The places are the ones of the rules (`place.friends`), so a finger finds each friend. A tap plays its joke. Only pictures here.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Matrix4, Mesh, ShaderMaterial, Vector3 } from "three";
import type { Dir, LevelState, PlaceDef, Tier, V3 } from "../../contract.ts";
import { GLOBE_R } from "../../contract.ts";
import { createFriends, type Friends } from "../cast/friends.ts";
import { createKids, KID_ACTS, SCARVES } from "../cast/kids.ts";
import { look, SHADE } from "../shade.ts";
import { createTreeLights } from "../tree.ts";
import { drawnPoint } from "./shape.ts";
import { pressed } from "./tree-props.ts";

/** Drawn size of a friend, as in the rules. Height of the floor over the snow, its half width, and its half depth, metres. Its middle lies `FAR` before the rocket. */
const SIZE = 0.85, HIGH = 0.72, WIDE = 9.2, DEEP = 4.3, FAR = 8.4, POP = 0.5;
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export type TreeParty = { group: Group; update(state: LevelState, dt: number, calm: boolean): void; event(name: string, i: number): void; /** The friends that have just come up: their places on the ground, once. */ fresh(): { pos: V3; up: V3 }[]; dispose(): void };

export function createTreeParty(place: PlaceDef, tier: Tier): TreeParty {
  const group = new Group(), low = tier === "low", up0 = new Vector3(...place.party!.dir).normalize(), ahead = new Vector3(...place.party!.heading).addScaledVector(up0, -new Vector3(...place.party!.heading).dot(up0)).normalize(), side = new Vector3().crossVectors(ahead, up0); group.name = "last party";
  /** A place `x` metres to the right and `z` metres ahead of the rocket. */
  const dirAt = (x: number, z: number): Dir => { const a = z / GLOBE_R, d = up0.clone().multiplyScalar(Math.cos(a)).addScaledVector(ahead, Math.sin(a)), b = x / GLOBE_R; return d.multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b)).normalize().toArray() as Dir; };
  const round = (a: number, r: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3); return [c * k * WIDE * r, FAR + s * k * DEEP * r]; };

  // The floor: rings from the middle to the edge, then a soft wall of snow down into the branches.
  const N = low ? 40 : 64, rings: [number, number][] = [[0.02, 0], [0.3, 0], [0.6, 0], [0.85, 0], [0.955, -0.02], [0.99, -0.10], [1.012, -0.30], [1.03, -1.25]], at: number[] = [], flat: number[] = [], index: number[] = [];
  rings.forEach(([r, drop], j) => { for (let i = 0; i <= N; i++) { const [x, z] = round((i / N) * Math.PI * 2, r), p = drawnPoint(place, dirAt(x, z), HIGH + drop); at.push(p.x, p.y, p.z); flat.push(x, z - FAR, r); if (i < N && j) { const a = (j - 1) * (N + 1) + i, b = j * (N + 1) + i; index.push(a, a + 1, b, a + 1, b + 1, b); } } });
  const shape = new BufferGeometry(); shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); shape.setAttribute("aFlat", new BufferAttribute(new Float32Array(flat), 3)); shape.setIndex(index); shape.computeVertexNormals();
  const rise = { value: 0 }, floor = new Mesh(shape, new ShaderMaterial({
    uniforms: { ...look, uUp: rise }, side: DoubleSide, defines: low ? { PLAIN: 1 } : {}, dithering: true,
    vertexShader: `${SHADE} attribute vec3 aFlat; uniform float uUp; varying vec3 vW, vF, vN, vSun; void main() { vF = aFlat; vN = normalize(normal); vec4 w = modelMatrix * vec4(position, 1.); w.xyz -= normalize(w.xyz) * (1. - uUp) * 1.5; vW = w.xyz; vSun = sunAt(vW); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${SHADE} varying vec3 vW, vF, vN, vSun;
      void main() {
        vec3 u = normalize(vW), n = normalize(vN); if (dot(n, u) < 0.) n = -n; vec2 p = vF.xy; vec4 a = texture2D(uNoise, p * .11), b = texture2D(uNoise, p * .43); float party = partyAt(vW);
        vec3 e = normalize(cross(vec3(.31, .85, .42), u)), g = cross(u, e); n = normalize(n + (e * (b.r - .5) + g * (b.g - .5)) * .30); vec3 c = mix(vec3(.66, .64, .74), vec3(.86, .83, .86), smoothstep(.3, .7, a.g * .6 + b.b * .4));
        vec3 col = c * (sunColorAt(vW, party) * max(dot(n, normalize(vSun)), 0.) * .26 + skyLight(n, u, party) * .62) + spotLight(vW, n) * c;
        // Lights in the colours of the planets wander over the floor, as on a dance floor.
        for (int i = 0; i < 5; i++) { float k = float(i), t = uTime * (.35 + .07 * k) + k * 1.9; vec2 q = p - vec2(sin(t) * 7.2, cos(t * 1.31 + k) * 2.9); vec3 tone = i == 0 ? vec3(1.5, .35, .75) : i == 1 ? vec3(.25, .95, 1.4) : i == 2 ? vec3(1.6, .95, .22) : i == 3 ? vec3(.40, 1.25, .40) : vec3(.80, .45, 1.5); col += c * tone * smoothstep(1.75, .9, length(q * vec2(1., 1.15))) * .42 * (.75 + .25 * sin(uTime * 11.7 + k * 2.)); }
        // Warm light of the lamps along the edge.
        col += c * vec3(1.5, .80, .28) * smoothstep(.80, 1., vF.z) * .42;
        #ifndef PLAIN
          vec3 s = floor(vec3(p * 9., 2.)); float gl = shHash(s); col += vec3(1.6, 1.6, 2.) * step(.965, gl) * smoothstep(.30, .0, length(fract(p * 9.) - .5)) * pow(.5 + .5 * sin(uTime * 2.6 + gl * 900.), 4.);
        #endif
        gl_FragColor = vec4(shadeFinish(col, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  })); floor.name = "dance floor"; floor.frustumCulled = false; group.add(floor);
  pressed.uFloorUp.value.copy(up0); pressed.uFloorOn.value.copy(ahead); pressed.uFloorSide.value.copy(side); pressed.uFloorSize.value.set(WIDE, DEEP, FAR); pressed.uFloor.value.set(drawnPoint(place, dirAt(0, FAR), HIGH - 0.35).length(), 0);
  const rim: number[] = [], many = low ? 46 : 70; for (let i = 0; i < many; i++) { const [x, z] = round((i / many) * Math.PI * 2, 1.0); rim.push(...drawnPoint(place, dirAt(x, z), HIGH + 0.10 + 0.07 * Math.sin(i * 2.1)).toArray()); } const lamps = createTreeLights(rim, tier); lamps.points.name = "lamps of the floor"; group.add(lamps.points);

  // Children of all planets, in all their colours: a row in front on the floor that looks at the player, and some around it.
  const spots: [number, number][] = [[-7.7, 6.0], [-5.1, 4.62], [-3.5, 4.5], [-1.85, 4.7], [-0.1, 4.62], [1.7, 4.7], [3.4, 4.8], [7.3, 5.9], ...(low ? [] : ([[-10.4, 5.4], [10.4, 5.4], [-10.9, 8.0], [10.9, 8.0]] as [number, number][]))], one = new Matrix4(), X = new Vector3(), Z = new Vector3(), U = new Vector3();
  const middle = drawnPoint(place, dirAt(0, FAR)), coats = [...SCARVES, "#ff9a10", "#2f8a3c", "#e8508a", "#f2c21a", "#3a6ae0"];
  const toward = (q: Vector3, i: number) => { if (i < 8) Z.copy(up0).multiplyScalar(GLOBE_R + 4).addScaledVector(side, (i % 3 - 1) * 2.4).sub(q); else Z.copy(middle).sub(q); };
  const crowd = createKids(spots.map(([x, z], i) => { const d = dirAt(x, z), q = drawnPoint(place, d, i < 8 ? HIGH : 0.42); U.set(...d); toward(q, i); Z.addScaledVector(U, -Z.dot(U)).normalize(); X.crossVectors(U, Z); return { matrix: new Matrix4().makeBasis(X, U, Z).scale(new Vector3(KID, KID, KID)).setPosition(q), body: (i % 2) as 0 | 1, color: i % 3, scarf: coats[i % coats.length] }; }));
  const homes = spots.map(([x, z], i) => { const d = dirAt(x, z), q = drawnPoint(place, d, i < 8 ? HIGH : 0.42); U.set(...d); toward(q, i); Z.addScaledVector(U, -Z.dot(U)).normalize(); X.crossVectors(U, Z); return { at: q, m: new Matrix4().makeBasis(X.clone(), U.clone(), Z.clone()), late: i * 0.12 }; }); group.add(crowd.root);

  const friends: Friends = createFriends(), stand = place.friends!.map((d) => ({ at: drawnPoint(place, d, HIGH - 0.02).toArray() as V3, up: d as V3, to: up0.clone().multiplyScalar(GLOBE_R).sub(drawnPoint(place, d)).toArray() as V3 })), age = stand.map(() => -1); group.add(friends.root); let news: { pos: V3; up: V3 }[] = [], first = true, clock = 0;
  stand.forEach((s, i) => { friends.place(i, s.at, s.to, s.up, SIZE); friends.show(i, false); }); group.visible = false;

  return {
    group, event(name, i) { if (name === "friend" && i >= 0) friends.tap(i); },
    fresh() { const out = news; if (out.length) news = []; return out; },
    update(state, dt, calm) {
      const after = state.phase === "gift" || state.phase === "won", on = !!state.friends || after || state.party > 0; if (!on) { group.visible = false; rise.value = 0; pressed.uFloor.value.y = 0; clock = 0; if (age[0] >= 0) age.forEach((_, i) => { age[i] = -1; friends.show(i, false); }); first = false; return; }
      group.visible = true; clock += dt; friends.setCalm(calm); rise.value = after && first ? 1 : smooth((clock - 0.7) / 1.4); pressed.uFloor.value.y = rise.value; lamps.power.value = smooth((clock - 1.8) / 0.6) * 1.2; lamps.points.visible = lamps.power.value > 0.01;
      const shown = after ? stand.length : state.friends?.shown ?? 0;
      stand.forEach((s, i) => {
        if (i >= shown) return; if (age[i] < 0) { age[i] = after && first ? 9 : 0; friends.show(i, true); if (!after) news.push({ pos: s.at, up: s.up }); } if (age[i] > POP + 0.1) return;
        // They jump up out of the snow, a little too large, and land.
        age[i] += dt; const k = Math.min(1, age[i] / POP), grow = 1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2, hop = Math.sin(Math.min(1, k * 1.1) * Math.PI) * 0.9; friends.place(i, [s.at[0] + s.up[0] * hop, s.at[1] + s.up[1] * hop, s.at[2] + s.up[2] * hop], s.to, s.up, SIZE * Math.max(0.02, grow));
      });
      homes.forEach((h, i) => { const k = after && first ? 1 : smooth((clock - 1.2 - h.late) / 0.5); if (k < 1 || first || clock < 4) crowd.place(i, one.copy(h.m).scale(U.setScalar(Math.max(0.001, KID * k))).setPosition(h.at)); }); if (first || clock < 4) spots.forEach((_, i) => crowd.act(i, ACT[i % ACT.length], i * 0.1)); crowd.update(dt);
      friends.update(dt, state.rocket.pos); first = false;
    },
    dispose() { pressed.uFloor.value.y = 0; friends.dispose(); crowd.dispose(); lamps.dispose(); shape.dispose(); floor.material.dispose(); },
  };
}
const KID = 1.5, ACT: (typeof KID_ACTS)[number][] = ["cheer", "wave", "cheer", "cheer", "wave"];
