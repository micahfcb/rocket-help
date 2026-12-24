/**
 * The giant present of the green planet, and how its three layers open. Load the model "giftribbon" first (pack `green`).
 * Every layer has a value from 0 (closed) to 1 (open). The scene drives them: `gift.pose({ ribbon: 0.4, paper: 0, box: 0 })`.
 *
 * Ribbon and paper are strips. art/gift.py stores every moment as angles along a strip. They are blended here, so nothing gets longer while it rolls.
 */
import { AdditiveBlending, BufferAttribute, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Object3D } from "three";
import { GLOBE_R } from "../../contract.ts";
import { changedMaterial, geometryOf, model } from "../models.ts";

export type GiftPose = { ribbon: number; paper: number; box: number };
export type Gift = {
  /** Origin on the ground, front +z. It fits a ball of 16 m without bumps. */
  root: Group;
  /** Values from 0 to 1. A layer that does not change costs nothing. */
  pose(p: Partial<GiftPose>): void;
  dispose(): void;
};
/** Good times in seconds for a whole layer, from 0 to 1 at even speed. */
export const GIFT_SECONDS: GiftPose = { ribbon: 3.4, paper: 3.6, box: 2.6 };
/** The middle of the gate in the open box, and the radius of its ring, in the space of `root`. */
export const GIFT_GATE = { at: new Vector3(0.09, 0.57, 0.06), radius: 2.3 };

const SEG = 72, KEYS = 25;                                              // as in art/gift.py
const DEPTH = 3.95, TOP = 5.9, FOOT = 0.8, HIGH = 3.7, KNOT = new Vector3(0, 6.9, 0.05);
const rad = Math.PI / 180, clamp = (x: number) => Math.min(1, Math.max(0, x)), part = (u: number, a: number, b: number) => clamp((u - a) / (b - a)), ease = (x: number) => x * x * (3 - 2 * x);
/** The present leans. Everything below is worked out as if it stood straight. */
const LEAN = new Matrix4().makeTranslation(0, -0.25, 0).multiply(new Matrix4().makeRotationZ(-6 * rad)).multiply(new Matrix4().makeRotationX(4.5 * rad));
const TURN = new Quaternion().setFromRotationMatrix(LEAN), BALL = new Vector3(0, -GLOBE_R, 0).applyMatrix4(LEAN.clone().invert());
/** Height of the ground in the space of the straight present, without the moss at its foot. */
const land = (x: number, z: number) => BALL.y + Math.sqrt(GLOBE_R ** 2 - (x - BALL.x) ** 2 - (z - BALL.z) ** 2);

/** One layer of strips: `giftribbon` or `giftpaper`. */
function strips(name: string, first: number, count: number) {
  const source = geometryOf(name), geometry: BufferGeometry = source.clone(), n = source.attributes.position.count;
  const at = geometryOf(`${name}.at`).attributes, way = geometryOf(`${name}.way`).attributes.position, moves = geometryOf("gift.moves").attributes;
  const place = new Float32Array(source.attributes.position.array), position = new BufferAttribute(new Float32Array(n * 3), 3), normal = new BufferAttribute(new Float32Array(n * 3), 3), e = LEAN.elements;
  const line = new Float32Array(count * (SEG + 1) * 2), flat = new Float32Array(count), yaw = new Float32Array(count);
  const uniforms = { uWet: { value: 0 }, uPaper: { value: name === "giftpaper" ? 1 : 0 }, uHole: { value: 0 } };
  const material = changedMaterial(name, {
    name: "gift cloth",
    change(s) {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vGift;\nvoid main() { vGift = position.xz;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uWet; uniform float uPaper; uniform float uHole; varying vec2 vGift;\nvoid main() { if (uHole > .5 && distance(vGift, vec2(.09, .06)) < 2.25) discard; // nothing lies over the round gate\n").replace("float lamp = vFlag.y;", `float lamp = vFlag.y;
        // The back of the paper has no print. Rain makes the paper dark from many small spots.
        if (!gl_FrontFacing && uPaper > .5) { float grey = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = vec3(.74, .61, .42) * (.55 + .8 * grey); }
        // Light comes through the cloth, so the inside of a loop stays red.
        if (!gl_FrontFacing && uPaper < .5) diffuseColor.rgb *= vec3(1.7, 1.35, 1.2);
        if (uWet > 0.) { vec4 n = texture2D(uNoise, vMapUv * 4.); float soak = smoothstep(.0, .25, uWet * 1.3 - (n.r * .7 + n.g * .5) * .9); diffuseColor.rgb *= mix(vec3(1.), vec3(.56, .47, .39), soak); }`);
    },
  });
  material.side = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.name = name; geometry.boundingSphere = new Sphere(new Vector3(0, 2, 0), 16);

  const pose = (u: number) => {
    if (u <= 0) { position.array.set(place); position.needsUpdate = true; geometry.setAttribute("position", position); geometry.setAttribute("normal", source.attributes.normal); return; }
    const m = moves.position.array, mu = moves.uv.array, k = Math.min(KEYS - 2, Math.floor(u * (KEYS - 1))), f = u * (KEYS - 1) - k, rows = SEG + 1;
    for (let s = 0; s < count; s++) {
      const a = ((first + s) * KEYS + k) * rows, b = a + rows, step = m[(a + SEG) * 3] / 20, hold = Math.round(mu[a * 2] * SEG), o = s * rows * 2;
      let r = 0, y = 0;
      line[o] = line[o + 1] = 0;
      for (let i = 0; i < SEG; i++) { const t = m[(a + i) * 3] * (1 - f) + m[(b + i) * 3] * f; r += Math.cos(t) * step; y += Math.sin(t) * step; line[o + i * 2 + 2] = r; line[o + i * 2 + 3] = y; }
      const dr = m[a * 3 + 1] * (1 - f) + m[b * 3 + 1] * f - line[o + hold * 2], dy = m[a * 3 + 2] * (1 - f) + m[b * 3 + 2] * f - line[o + hold * 2 + 1];
      for (let i = 0; i <= SEG; i++) { line[o + i * 2] += dr; line[o + i * 2 + 1] += dy; }
      // One more number per moment: how flat the flaps of the paper are, or how far a roll of ribbon has turned aside.
      const more = mu[a * 2 + 1] * (1 - f) + mu[b * 2 + 1] * f; if (name === "giftpaper") flat[s] = more * Math.PI / 2; else yaw[s] = (more - 0.5) * Math.PI;
    }
    const base = at.position.array, along = at.uv.array, dir = way.array, out = position.array;
    for (let i = 0; i < n; i++) {
      const s = Math.round(along[i * 2 + 1] * 64) - first, o = s * rows * 2, q = along[i * 2] * SEG, j = Math.min(SEG - 1, Math.floor(q)), g = q - j, p = o + j * 2;
      const l = o + Math.max(0, j - 1) * 2, h = o + Math.min(SEG, j + 2) * 2; let tr = line[h] - line[l], ty = line[h + 1] - line[l + 1]; const len = Math.hypot(tr, ty) || 1; tr /= len; ty /= len;
      const flap = base[i * 3 + 2], lift = dir[i * 3 + 2] - Math.abs(flap) * Math.cos(flat[s]), aside = flap * Math.sin(flat[s]), dx = dir[i * 3], dz = dir[i * 3 + 1];
      const r = line[p] * (1 - g) + line[p + 2] * g - ty * lift, y = line[p + 1] * (1 - g) + line[p + 3] * g + tr * lift, x0 = base[i * 3] + dx * r + dz * aside, z0 = base[i * 3 + 1] + dz * r - dx * aside, c = Math.cos(yaw[s]), w = Math.sin(yaw[s]), x = x0 * c + z0 * w, z = z0 * c - x0 * w;
      out[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    position.needsUpdate = true; geometry.setAttribute("position", position); geometry.setAttribute("normal", normal); geometry.computeVertexNormals(); normal.needsUpdate = true;
  };
  pose(0);
  return { mesh, pose, uniforms, dispose() { geometry.dispose(); material.dispose(); } };
}

/** Warm light that stands over the open gate, brightest at its foot, with soft sides. */
function shaft(): Mesh<CylinderGeometry, ShaderMaterial> {
  const g = new CylinderGeometry(3.0, 2.1, 7, 28, 1, true).translate(0, 4.3, 0).applyMatrix4(LEAN);
  return new Mesh(g, new ShaderMaterial({
    uniforms: { uLight: { value: 0 } }, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: "varying float vUp; varying vec3 vN, vE; void main() { vUp = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying float vUp; varying vec3 vN, vE; uniform float uLight; void main() { float face = abs(dot(normalize(vN), normalize(vE))), k = pow(max(0., 1. - vUp), 1.6) * face * face * uLight; gl_FragColor = vec4(vec3(1., .66, .30) * k, 1.); }",
  }));
}

export function createGift(): Gift {
  const root = new Group(); root.name = "gift";
  const total = geometryOf("gift.moves").attributes.position.count / (SEG + 1) / KEYS, paperStrips = 4;
  const ribbon = strips("giftribbon", 0, total - paperStrips), paper = strips("giftpaper", total - paperStrips, paperStrips);
  const knot = model("giftknot"), box = model("giftbox"), gate = model("giftgate"), moss = model("giftmoss"), light = shaft();
  root.add(moss, box, gate, paper.mesh, ribbon.mesh, knot, light); gate.visible = false;
  box.traverse((o) => { if (o instanceof SkinnedMesh) { o.boundingSphere = new Sphere(new Vector3(0, 2, 0), 16); } });
  const bone = (n: string) => box.getObjectByName(n)!, sides = [0, 1, 2, 3].map((i) => bone(`side${i}`)), lid = bone("lid");
  const rest = (o: Object3D) => o.userData.rest as { position: Vector3; quaternion: Quaternion }, q = new Quaternion(), v = new Vector3(), axis = new Vector3();

  // The sides of the box press the paper into the moss: see `pose`.
  // How far a side can fall until its edge lies on the moss.
  const reach = [DEPTH - 0.2, 4.4, DEPTH - 0.2, 4.4], falls = reach.map((half, i) => {
    const x = [0, 1, 0, -1][i], z = [1, 0, -1, 0][i];
    let a = 60 * rad, b = 150 * rad;
    for (let k = 0; k < 20; k++) { const m = (a + b) / 2, r = half + HIGH * Math.sin(m); if (FOOT + HIGH * Math.cos(m) > land(x * r, z * r) + 0.34) a = m; else b = m; }
    return a;
  });

  const poseKnot = (u: number) => {
    // It jumps when the ribbon lets go, and rolls off behind the present.
    const f = part(u, 0.02, 0.62), way = 158 * rad, r = 11.2 * ease(f) * (0.4 + 0.6 * f), end = land(Math.sin(way) * 11.2, Math.cos(way) * 11.2) + 0.95, after = part(u, 0.62, 0.8);
    v.set(Math.sin(way) * r, KNOT.y * (1 - f * f) + end * f * f + 3.4 * Math.sin(Math.PI * Math.min(1, f)) * (1 - f * 0.5) + 0.5 * Math.sin(after * Math.PI) * (1 - after), KNOT.z + Math.cos(way) * r);
    knot.position.copy(v.applyMatrix4(LEAN)); knot.quaternion.setFromAxisAngle(axis.set(-0.9, 0.2, -0.38).normalize(), ease(f) * 5.6);
  };
  const poseBox = (u: number) => {
    const shake = u > 0 && u < 0.16 ? Math.sin(u * 190) * 0.012 * (u / 0.16) : 0;
    sides.forEach((s, i) => {
      const t = part(u, 0.20 + [0, 0.10, 0.16, 0.06][i], 0.66 + [0, 0.10, 0.16, 0.06][i]), hit = part(u, 0.66 + [0, 0.10, 0.16, 0.06][i], 0.86 + [0, 0.08, 0.14, 0.06][i]);
      const a = falls[i] * (t < 1 ? t * t * (0.35 + 0.65 * t) : 1 - 0.09 * Math.sin(hit * Math.PI) * (1 - hit * 0.5));
      s.quaternion.copy(rest(s).quaternion).multiply(q.setFromAxisAngle(axis.set(1, 0, 0), a + shake * (i % 2 ? 1 : -1)));
    });
    // The falling sides press the moss down.
    moss.position.y = -1.15 * ease(part(u, 0.2, 0.7)); moss.visible = u < 0.7;
    // The lid flies up and back, turns over, and lies there like a tray.
    const f = part(u, 0.12, 0.78), hit = part(u, 0.78, 1), r = 12.6 * f, end = land(0, -12.6) + 0.72;
    v.set(0.6 * f, (TOP - 0.8) * (1 - f * f) + end * f * f + 4.6 * Math.sin(Math.PI * f) * (1 - f * 0.4) + 0.35 * Math.abs(Math.sin(hit * Math.PI * 2)) * (1 - hit) + (u < 0.12 ? shake * 4 : 0), -r);
    lid.position.copy(v.applyMatrix4(LEAN)); lid.quaternion.copy(TURN).multiply(q.setFromAxisAngle(axis.set(1, 0, 0.06).normalize(), -(Math.PI + 0.78) * ease(f)));
  };

  const now: GiftPose = { ribbon: -1, paper: -1, box: -1 };
  const pose = (p: Partial<GiftPose>) => {
    if (p.ribbon !== undefined && p.ribbon !== now.ribbon) { now.ribbon = p.ribbon; ribbon.pose(clamp(p.ribbon)); poseKnot(clamp(p.ribbon)); }
    if (p.paper !== undefined && p.paper !== now.paper) { now.paper = p.paper; paper.pose(clamp(p.paper)); paper.uniforms.uWet.value = ease(part(p.paper, 0, 0.38)); }
    if (p.box !== undefined && p.box !== now.box) { now.box = p.box; paper.uniforms.uHole.value = p.box > 0.3 ? 1 : 0; poseBox(clamp(p.box)); gate.visible = p.box > 0; light.material.uniforms.uLight.value = 0.30 * ease(part(p.box, 0.3, 0.75)); light.visible = p.box > 0.3; paper.mesh.position.y = -1.0 * ease(part(p.box, 0.45, 0.68)); }
  };
  pose({ ribbon: 0, paper: 0, box: 0 });
  return { root, pose, dispose() { ribbon.dispose(); paper.dispose(); light.geometry.dispose(); light.material.dispose(); root.clear(); } };
}
