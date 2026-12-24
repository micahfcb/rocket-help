/**
 * The last party: all eleven bosses are back as friends. Together they cost one skinned mesh and one sheet for shadows, tears and glitter.
 *
 * The world says where each one stands with `place`. The rules say `tap(i)` when the player taps one, and it plays its joke.
 * art/friends.py writes the file. friends-pose.ts holds the dances and the jokes.
 */
import { Bone, BufferAttribute, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Object3D, OneFactor, OneMinusSrcAlphaFactor, Quaternion, Euler, ShaderMaterial, Skeleton, SkinnedMesh, Vector2, Vector3, Vector4 } from "three";
import type { Tier, V3 } from "../../contract.ts";
import { look, SHADE } from "../shade.ts";
import { bossFiles, bossLook, bossMaterial, clamp, hash, ramp, smooth, type Files } from "./boss-kit.ts";
import { ACTS, face, FRIENDS, type FriendId, JOKES, Joints, LOOPS, N, RED, second, setWord, type Throw, type Tune } from "./friends-pose.ts";

const files = bossFiles("friends"), COUNT = FRIENDS.length;
export const loadFriends = files.load, freeFriends = files.free;
export { FRIENDS, JOKES, type FriendId };

type Who = { name: FriendId; min: V3; max: V3; tris: number };
/** Colour of the iris, of the left and the right lid, and the size of the iris. The left lid of the letters is the one of the S. */
const LOOKS: Record<FriendId, [string, string, string, number]> = {
  egg: ["#150a06", "#e39a2c", "#e39a2c", 1.25], letters: ["#1f9c97", "#1f7a4c", "#c23a2b", 0.60], unicorn: ["#7a4fc0", "#cdbbe6", "#cdbbe6", 0.64], hose: ["#1f9c8a", "#e06a1c", "#e06a1c", 0.58], teeth: ["#000000", "#c01818", "#c01818", 0.5], clock: ["#2aa39b", "#dcb266", "#dcb266", 0.60],
  umbrella: ["#c9781a", "#c4442c", "#c4442c", 0.58], boot: ["#2f86c0", "#1d5a40", "#1d5a40", 0.56], pot: ["#c97a16", "#b0301e", "#b0301e", 0.56], light: ["#cc8414", "#0f5b52", "#0f5b52", 0.58], glove: ["#cc7a14", "#15713f", "#15713f", 0.56],
};

export const friendsLook = { ...bossLook(), uLid: { value: FRIENDS.map(() => new Vector4()) }, uGaze: { value: FRIENDS.map(() => new Vector4()) }, uIris: { value: FRIENDS.map((n) => new Color(LOOKS[n][0])) }, uSkinL: { value: FRIENDS.map((n) => new Color(LOOKS[n][1])) }, uSkinR: { value: FRIENDS.map((n) => new Color(LOOKS[n][2])) }, uLamp: { value: FRIENDS.map(() => new Vector2()) }, uSize: { value: FRIENDS.map((n) => LOOKS[n][3]) } };
friendsLook.uFace.value.set("#fff2e8").multiplyScalar(1.45);

/** aFlag: metal, the place on the eye, and 16 times the kind plus the number of the friend. Kinds: 1 left eye, 2 right eye, 3 and 4 lamps. */
const GLSL = {
  rim: 0.42,
  head: `uniform vec4 uLid[${COUNT}], uGaze[${COUNT}]; uniform vec3 uIris[${COUNT}], uSkinL[${COUNT}], uSkinR[${COUNT}]; uniform vec2 uLamp[${COUNT}]; uniform float uSize[${COUNT}];
float rimKeep = 1.;
#define uRimColor (uRimColor * rimKeep)
`,
  color: /* glsl */ `diffuseColor.rgb *= gl_FrontFacing ? 1. : .42; int code = int(vFlag.w * 255. + .5), kind = code / 16, who = code - kind * 16; float isEye = kind == 1 || kind == 2 ? 1. : 0., onLid = 0., shineAt = 0.;
    if (isEye > .5) {
      vec2 p = vFlag.yz * 2. - 1.; float soft = max(fwidth(p.x) + fwidth(p.y), .01), up = kind == 1 ? uLid[who].x : uLid[who].y, low = kind == 1 ? uLid[who].z : uLid[who].w, size = uSize[who]; vec2 q = p - uGaze[who].xy * (1.25 - size) * .75; float d = length(q);
      vec3 iris = uIris[who]; iris *= .55 + .95 * smoothstep(size * .95, size * .45, d) * (1. - .45 * smoothstep(-.2, .5, q.y)); iris *= 1. - .75 * smoothstep(size * .80, size, d);
      vec3 c = mix(vec3(.90, .89, .86), vec3(.60, .58, .62), smoothstep(.62, 1.05, length(p))); c = mix(c, iris, smoothstep(size + soft, size - soft, d)); c = mix(c, vec3(.012, .009, .012), smoothstep(size * .56 + soft, size * .56 - soft, d));
      shineAt = max(smoothstep(.19 + soft, .19 - soft, length(q - vec2(-.20, .24))), .75 * smoothstep(.09 + soft, .09 - soft, length(q - vec2(.20, -.20)))); c = mix(c, vec3(1.), shineAt);
      // Lids are painted. The lower one bulges up, so that a laughing eye becomes a bow.
      float top = mix(1.30, -.42, up) - .22 * p.x * p.x * (1. - up), bottom = mix(-1.30, .16, low) - .62 * p.x * p.x * low, shadow = smoothstep(top - .30, top, p.y); c *= 1. - .45 * shadow; float lid = max(smoothstep(-soft, soft, p.y - top), smoothstep(-soft, soft, bottom - p.y)), edge = top < bottom ? bottom : (p.y - top > bottom - p.y ? top : bottom);
      float joy = smoothstep(.75, 1., low) * smoothstep(.55, .70, up); lid = max(lid, joy); edge = mix(edge, .16 - .78 * p.x * p.x, joy); float line = mix(.10, .115, joy);
      vec3 skin = (kind == 1 ? uSkinL[who] : uSkinR[who]) * (.82 + .30 * p.y); skin = mix(skin, skin * .12, smoothstep(line + soft, line - soft, abs(p.y - edge)) * (joy > .5 ? step(abs(p.x), .80) : 1.)); c = mix(c, skin, lid); onLid = lid; diffuseColor.rgb = c;
    }
    rimKeep = gl_FrontFacing ? mix(.10, 1., smoothstep(.02, .26, dot(diffuseColor.rgb, vec3(.33)))) : .1; // Else the pink light of the tree would shine inside of every dark mouth.`,
  rough: "if (isEye > .5) roughnessFactor = mix(.16, .55, onLid);",
  glow: /* glsl */ `{ float own = step(.01, uFace.x), bright = dot(diffuseColor.rgb, vec3(.3, .55, .15)); totalEmissiveRadiance += own * diffuseColor.rgb * (.08 + .16 * isEye); totalEmissiveRadiance += own * vec3(.9) * shineAt * (1. - onLid) * isEye;
      if (kind == 3 || kind == 4) { float on = kind == 3 ? uLamp[who].x : uLamp[who].y; // The traffic light glows as a whole. On the letters only the bulbs and the tube do.
        totalEmissiveRadiance += own * on * (who == 9 ? (kind == 3 ? vec3(1.9, .07, .03) : vec3(.05, 1.1, .32)) * (.35 + bright) : diffuseColor.rgb * smoothstep(.34, .62, bright) * vec3(1.2, 1., .75)); } }`,
};

const POOL = 72, TAU = Math.PI * 2;
/** Shadows on the ground, drops, stars and dust in one draw call. */
function createBits() {
  const g = new InstancedBufferGeometry(), all = COUNT + POOL + 2, spot = new InstancedBufferAttribute(new Float32Array(all * 4), 4), kind = new InstancedBufferAttribute(new Float32Array(all * 4), 4), up = new InstancedBufferAttribute(new Float32Array(all * 3), 3);
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aSpot", spot); g.setAttribute("aKind", kind); g.setAttribute("aUp", up); g.instanceCount = all;
  const m = new ShaderMaterial({
    uniforms: look as never, transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    // aSpot: place and size. aKind: 0 shadow, 1 drop, 2 star, 3 dust, 4 light around a lamp; how much; turn; colour.
    vertexShader: `attribute vec4 aSpot, aKind; attribute vec3 aUp; varying vec2 vP; varying vec4 vKind; void main() { vP = position.xy; vKind = aKind; vec4 v;
      if (aKind.x < .5) { vec3 a = normalize(abs(aUp.y) > .9 ? cross(aUp, vec3(0., 0., 1.)) : cross(aUp, vec3(0., 1., 0.))), b = cross(aUp, a); v = viewMatrix * modelMatrix * vec4(aSpot.xyz + (a * position.x + b * position.y) * aSpot.w + aUp * .02, 1.); }
      else { float c = cos(aKind.z), s = sin(aKind.z); vec2 q = position.xy * (aKind.x < 1.5 ? vec2(.72, 1.15) : vec2(1.)); v = viewMatrix * modelMatrix * vec4(aSpot.xyz, 1.); v.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * aSpot.w; }
      gl_Position = aKind.y < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      varying vec2 vP; varying vec4 vKind;
      void main() { float d = length(vP), a, w = fwidth(d) + .01; vec3 c;
        if (vKind.x < .5) { a = smoothstep(1., .15, d) * .62; c = vec3(.05, .025, .09); }
        else if (vKind.x < 1.5) { float y = vP.y * .5 + .5, r = mix(.80, .10, smoothstep(.35, 1., y)); vec2 q = vec2(vP.x, vP.y + .22); float e = length(vec2(q.x / max(r, .05), q.y * mix(1.25, .85, y))); a = smoothstep(1., .9, e); c = mix(vec3(.12, .48, 1.05), vec3(.55, 1.05, 1.5), smoothstep(.2, .95, e)); c = mix(c, vec3(1.9), smoothstep(.24, .16, length(q - vec2(-.24, .12)))); a *= .92; }
        else if (vKind.x < 2.5) { float an = atan(vP.x, vP.y), th = (.5 - abs(fract(an * .79577) - .5)) * 1.25664, r = .2345 / (.95 * sin(th) + .42 * sin(.62832 - th)); a = smoothstep(r + w, r - w, d); float h = vKind.w; c = h < .33 ? vec3(1.7, 1.05, .16) : h < .66 ? vec3(1.6, .32, .72) : vec3(.35, 1.15, 1.45); c = mix(c, vec3(1.9, 1.8, 1.6), smoothstep(r * .55, 0., d) * .8); }
        else if (vKind.x > 3.5) { float core = smoothstep(.42, .30, d); a = max(pow(max(1. - d, 0.), 1.5), core * .95); c = (vKind.w < .5 ? vec3(2.2, .05, .03) : vec3(.04, 1.7, .42)) * (1. + .5 * core); }
        else { float n = shFbm(vec3(vP * 1.6, vKind.w * 9.)); a = smoothstep(.95, .25, d + (n - .5) * .7) * .75; c = mix(vec3(.62, .60, .80), vec3(1.1, 1.05, 1.15), smoothstep(-.6, .7, vP.y + (n - .5))); }
        a *= vKind.y; if (a < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "friends effects"; return { mesh, spot, kind, up, dispose() { g.dispose(); m.dispose(); } };
}

export type Friends = {
  root: Object3D; /** What the file knows: names and sizes in metres, before `size`. */ who: readonly Who[];
  /** Puts a friend on the ground at `at`. `up`: away from the ground. `to`: the direction of its face. Without `up` the ground is flat. */
  place(i: number, at: V3, to?: V3, up?: V3, size?: number): void;
  show(i: number, on: boolean): void;
  /** Starts the joke. Returns false while the last one still runs. */ tap(i: number): boolean;
  /** Time of the joke that runs, or -1. */ joke(i: number): number;
  /** The nearest friend that a ray hits, or -1. The hit area is a generous egg, for small fingers. */ hit(from: Vector3, way: Vector3): number;
  /** beat: the running beat of the music. Without it the friends count for themselves, 112 in a minute. */
  update(dt: number, rocket?: V3, beat?: number): void;
  setCalm(on: boolean): void; dispose(): void;
};

export function createFriends(): Friends {
  const f = files.now() as Files; if (!f) throw new Error("loadFriends first");
  const who = (f.head as unknown as { who: Who[] }).who, material = bossMaterial("friends", f, friendsLook, GLSL), mesh = new SkinnedMesh(f.geometry, material), root = new Object3D(), bits = createBits(); root.name = "friends"; mesh.name = "friends"; mesh.frustumCulled = false; root.add(mesh, bits.mesh);
  const bones: Bone[] = [], inverses: Matrix4[] = [], names = new Map<string, number>(), rest: Vector3[] = [], own = FRIENDS.map(() => ({ seat: new Object3D(), at: new Map<string, number>(), first: -1, list: [] as number[] }));
  for (const [n, p, parent] of f.head.bones) {
    const b = new Bone(), id = n.slice(0, n.indexOf(".")) as FriendId, w = own[FRIENDS.indexOf(id)], up = parent ? bones[names.get(parent)!] : w.seat, i = bones.length, base = parent ? f.head.bones[names.get(parent)!][1] : [0, 0, 0];
    b.name = n; names.set(n, i); b.position.set(p[0] - base[0], p[1] - base[1], p[2] - base[2]); b.rotation.order = "YZX"; rest.push(b.position.clone()); up.add(b); bones.push(b); inverses.push(new Matrix4().makeTranslation(-p[0], -p[1], -p[2])); w.at.set(n.slice(id.length + 1), w.list.length * N); w.list.push(i);
  }
  // The file has the word of the fight, S O B S. As friends they read B O S S: the first S and the B change places.
  { const S = rest[names.get("letters.S")!], B = rest[names.get("letters.B")!], x = S.x; S.x = B.x; B.x = x; }
  for (const w of own) mesh.add(w.seat);
  mesh.bind(new Skeleton(bones, inverses), new Matrix4()); const word = (n: string) => f.head.bones[names.get(`letters.${n}`)!][1][0]; setWord(word("B") - word("S"));

  const state = own.map((w, i) => ({ loop: new Float32Array(w.list.length * N), act: new Float32Array(w.list.length * N), faceA: face(), faceB: face(), joints: new Joints(w.at), joke: -1, blink: 1.2 + i * 0.73, shown: true, near: 0, x: 0, y: 0, beat: 0, size: 1, up: new Vector3(0, 1, 0) }));
  const pool = Array.from({ length: POOL }, () => ({ life: 0, all: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, up: new Vector3(0, 1, 0), size: 0, kind: 0, spin: 0, hue: 0 })); let next = 0, dice = 1, clock = 0, calm = false, beats = 0, stopped = 0, holder = -1;
  const v = new Vector3(), w3 = new Vector3(), q = new Quaternion(), e = new Euler(), m = new Matrix4(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
  const random = (): number => hash(dice++ * 0.713);
  let current = 0;
  /** `n` may be less than one: then it is a chance. */
  const toss: Throw = (kind, bone, n, x, y, z, speed, up) => {
    let many = Math.floor(n * (calm ? 0.5 : 1)); if (random() < n * (calm ? 0.5 : 1) - many) many++; if (!many) return; const s = state[current], w = own[current], b = bones[w.list[w.at.get(bone)! / N]]; b.updateWorldMatrix(true, false); v.set(x, y, z).applyMatrix4(b.matrixWorld); m.copy(root.matrixWorld).invert(); v.applyMatrix4(m);
    for (; many > 0; many--) {
      const p = pool[next = (next + 1) % POOL], a = random() * TAU, r = 0.35 + 0.65 * random(); w3.set(Math.cos(a) * speed * r, up * (0.75 + 0.5 * random()), Math.sin(a) * speed * r * 0.7 + 0.25 * speed).applyQuaternion(w.seat.quaternion).multiplyScalar(s.size);
      p.kind = kind === "drop" ? 1 : kind === "star" ? 2 : 3; p.all = p.life = p.kind === 1 ? 1.5 : p.kind === 2 ? 1.0 + 0.3 * r : 0.8; p.x = v.x; p.y = v.y; p.z = v.z; p.vx = w3.x; p.vy = w3.y; p.vz = w3.z; p.up.copy(s.up); p.size = s.size * (p.kind === 1 ? 0.075 + 0.05 * random() : p.kind === 2 ? 0.13 + 0.07 * random() : 0.26 + 0.16 * random()); p.spin = random() * TAU; p.hue = random();
    }
  };
  const near = (a: number, b: number): number => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

  const place: Friends["place"] = (i, at, to = [0, 0, 1], up = [0, 1, 0], size = 1) => { const { seat } = own[i], s = state[i]; Y.set(...up).normalize(); Z.set(...to); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); seat.position.set(...at); seat.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z)); seat.scale.setScalar(s.shown ? size : 0.0001); s.size = size; s.up.copy(Y); };
  FRIENDS.forEach((_, i) => place(i, [(i - 5) * 3.2, 0, 0]));

  const tune: Tune = { b: 0, two: 0, e: 1, dt: 0, throw: toss };
  const update: Friends["update"] = (dt, rocket, beat) => {
    clock += dt; root.updateWorldMatrix(true, false); const red = holder >= 0 && state[holder].joke >= RED.from && state[holder].joke < RED.to; stopped = clamp(stopped + dt * (red ? 9 : -6)); const slow = 1 - smooth(stopped); beats += dt * (112 / 60) * (calm ? 0.6 : 1);
    for (let i = 0; i < COUNT; i++) {
      const s = state[i], w = own[i], id = FRIENDS[i]; if (!s.shown) continue; current = i; const run = i === holder ? 1 : slow, step = dt * run;
      // After a red light everyone finds back to the beat a little faster.
      const goal = (beat ?? beats) + (i % 3) * 0.02; if (i === holder || (!stopped && Math.abs(goal - s.beat) > 6)) s.beat = goal; else if (run > 0.02) { const gap = goal - s.beat; s.beat += dt > 0 ? Math.min(gap, step * (112 / 60) * (gap > 0.1 ? 2.2 : 1) + Math.max(0, gap - 4)) : gap; }
      tune.b = s.beat; tune.two = second(s.beat, i); tune.e = calm ? 0.45 : 1; tune.dt = step;
      s.joints.reset(s.loop, s.faceA); LOOPS[id](s.joints, tune); let k = 0, sit: Float32Array = s.loop, f0 = s.faceA;
      if (s.joke >= 0) {
        s.joke += step; const all = JOKES[id].len; if (s.joke >= all) { s.joke = -1; if (holder === i) holder = -1; }
        else { s.joints.reset(s.act, s.faceB); if (id === "pot") s.joints.s("dumpling", 1); ACTS[id](s.joints, s.joke, tune); k = Math.min(ramp(s.joke, 0, 0.22), 1 - ramp(s.joke, all - 0.3, all)); sit = s.act; f0 = s.faceB; }
      }
      for (let n = 0; n < w.list.length; n++) {
        const b = bones[w.list[n]], r = rest[w.list[n]], o = n * N, A = s.loop, B = sit, mix = (c: number) => A[o + c] + (B[o + c] - A[o + c]) * k, turn = (c: number) => A[o + c] + (k ? near(A[o + c], B[o + c]) * k : 0);
        b.position.set(r.x + mix(0), r.y + mix(1), r.z + mix(2)); b.quaternion.setFromEuler(e.set(turn(3), turn(4), turn(5), "YZX")); b.scale.set(mix(6), mix(7), mix(8));
      }
      // Eyes: they follow the rocket when it is near, else the others.
      let gx = 0.35 * Math.sin(clock * 0.7 + i * 2.1), gy = 0.12 * Math.sin(clock * 0.9 + i); if (rocket) { const h = (who[i].max[1] - who[i].min[1]) * s.size; v.set(...rocket).sub(w3.copy(w.seat.position).addScaledVector(s.up, h * 0.7)); const far = v.length(); v.applyQuaternion(q.copy(w.seat.quaternion).invert()); s.near += ((far < 12 && v.z > -0.3 * far ? 1 : 0) - s.near) * Math.min(1, dt * 4); gx += (clamp((v.x / Math.max(1, far)) * 1.3, -0.8, 0.8) - gx) * s.near; gy += (clamp((v.y / Math.max(1, far)) * 1.2, -0.6, 0.7) - gy) * s.near; } else s.near = 0;
      const quick = dt > 0 ? 1 - Math.exp(-dt * 14) : 1; if (run > 0.5) { s.x += (gx - s.x) * quick; s.y += (gy - s.y) * quick; } s.blink -= step; const shut = s.blink < 0 ? clamp(1 - Math.abs(s.blink + 0.08) / 0.08) : 0; if (s.blink < -0.17) s.blink = 1.6 + 3.2 * hash(clock * 3.1 + i);
      const a = s.faceA, L = (n: keyof typeof a) => a[n] + (f0[n] - a[n]) * k, blink = 1.05 * shut; friendsLook.uLid.value[i].set(Math.max(L("uL") - (i ? 0 : 0.14 * (1 - L("dL"))), blink), Math.max(L("uR") - (i ? 0 : 0.14 * (1 - L("dR"))), blink), L("dL"), L("dR")); friendsLook.uGaze.value[i].set(clamp(s.x * (1 - k) + L("x"), -1, 1), clamp(s.y * (1 - k) + L("y"), -1, 1), 0, 0); friendsLook.uLamp.value[i].set(L("a"), L("b"));
    }
    root.updateMatrixWorld(true); draw(dt);
  };
  const draw = (dt: number) => {
    m.copy(root.matrixWorld).invert();
    for (let i = 0; i < COUNT; i++) { const s = state[i], w = own[i], [x0, , z0] = who[i].min, [x1, , z1] = who[i].max; v.setFromMatrixPosition(bones[w.list[0]].matrixWorld).applyMatrix4(m); const high = Math.max(0, w3.copy(v).sub(w.seat.position).dot(s.up) - rest[w.list[0]].y * s.size); v.addScaledVector(s.up, -high); bits.spot.setXYZW(i, v.x, v.y, v.z, s.size * (0.30 * Math.max(x1 - x0, z1 - z0) + 0.35)); bits.kind.setXYZW(i, 0, s.shown ? 1 / (1 + 1.6 * high) : 0, 0, 0); bits.up.setXYZ(i, s.up.x, s.up.y, s.up.z); }
    for (let i = 0; i < POOL; i++) {
      const p = pool[i], n = COUNT + i; if (p.life <= 0) { bits.kind.setY(n, 0); continue; } p.life -= dt; const pull = (p.kind === 1 ? 7.5 : p.kind === 2 ? 2.4 : 0) * dt, drag = p.kind === 1 ? 1 : Math.exp(-dt * 2.4); p.vx = p.vx * drag - p.up.x * pull; p.vy = p.vy * drag - p.up.y * pull; p.vz = p.vz * drag - p.up.z * pull; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = clamp(p.life / p.all), grow = p.kind === 3 ? 1.5 - 0.8 * t : Math.min(1, (1 - t) * 9 + 0.3);
      bits.spot.setXYZW(n, p.x, p.y, p.z, p.size * grow); bits.kind.setXYZW(n, p.kind, t <= 0 ? 0 : clamp(t * (p.kind === 3 ? 1.6 : 5)), p.kind === 2 ? p.spin + clock * 2 : p.kind === 1 ? 0 : p.spin, p.hue);
    }
    // Low and mid have no glow in the picture, so the lamps of the traffic light bring their own.
    for (let i = 0; i < 2; i++) { const L = FRIENDS.indexOf("light"), n = COUNT + POOL + i, on = i ? friendsLook.uLamp.value[L].y : friendsLook.uLamp.value[L].x; v.set(0, i ? 0.30 : 1.26, 0.42).applyMatrix4(bones[names.get("light.board")!].matrixWorld).applyMatrix4(m); bits.spot.setXYZW(n, v.x, v.y, v.z, state[L].size * 0.80); bits.kind.setXYZW(n, 4, state[L].shown ? clamp((on - 0.75) * 0.6, 0, 0.92) : 0, 0, i); }
    bits.spot.needsUpdate = bits.kind.needsUpdate = bits.up.needsUpdate = true;
  };
  return {
    root, who, place, update, show(i, on) { state[i].shown = on; own[i].seat.scale.setScalar(on ? state[i].size : 0.0001); },
    tap(i) { const s = state[i]; if (s.joke >= 0 || !s.shown) return false; const isLight = FRIENDS[i] === "light"; if (!isLight && stopped > 0.5) return false; s.joke = 0; if (isLight) holder = i; return true; },
    joke: (i) => state[i].joke,
    hit(from, way) {
      let best = -1, dist = Infinity; m.copy(root.matrixWorld).invert(); const o = w3.copy(from).applyMatrix4(m), d = Z.copy(way).transformDirection(m);
      for (let i = 0; i < COUNT; i++) { if (!state[i].shown) continue; const s = state[i], a = who[i], h = (a.max[1] * s.size) / 2, wide = Math.max(0.9, ((a.max[0] - a.min[0]) / 2) * s.size * 1.15), tall = Math.max(0.9, h * 1.15); v.copy(own[i].seat.position).addScaledVector(s.up, h).sub(o); const t = v.dot(d); if (t < 0 || t > dist) continue; v.addScaledVector(d, -t); const y = v.dot(s.up), x2 = v.lengthSq() - y * y; if (x2 / (wide * wide) + (y * y) / (tall * tall) < 1) { best = i; dist = t; } }
      return best;
    },
    setCalm(on) { calm = on; }, dispose() { material.dispose(); mesh.skeleton.dispose(); bits.dispose(); root.removeFromParent(); },
  };
}
