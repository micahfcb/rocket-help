/** Small things of the last planet that are not in the pack yet: candles, golden balls, the rim of a bowl. Plain shapes with painted corners. */
import { BufferAttribute, type BufferGeometry, Color, CylinderGeometry, LatheGeometry, type Material, MeshLambertMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { changed } from "../kit.ts";
import { finish } from "../shade.ts";

const paint = (g: BufferGeometry, tone: (x: number, y: number, z: number, c: Color) => void) => { const p = g.attributes.position, out = new Float32Array(p.count * 3), c = new Color(); for (let i = 0; i < p.count; i++) { tone(p.getX(i), p.getY(i), p.getZ(i), c); c.toArray(out, i * 3); } g.setAttribute("color", new BufferAttribute(out, 3)); g.deleteAttribute("uv"); return g; };
const flat = (hex: string) => (_x: number, _y: number, _z: number, c: Color) => { c.set(hex); };
/** Its flame is one of the lamps, at this height. */
export const FLAME = 1.42;

/** A thick candle in a golden dish. Its wax is warm at the top, where the flame shines through it. */
function candle(low: boolean): BufferGeometry {
  const wax = paint(new CylinderGeometry(0.17, 0.20, 1.1, low ? 7 : 10, 3).translate(0, 0.70, 0), (_x, y, _z, c) => { const k = Math.min(1, Math.max(0, (y - 0.3) / 0.95)); c.set("#f2e6e0").lerp(new Color("#ffb060"), k * k * k); if (y > 1.2) c.set("#ffd890"); });
  const drip = (low ? [] : [0.4, 2.3, 4.4]).map((a, i) => paint(new SphereGeometry(0.075, 6, 5).scale(1, 3.2 - i * 0.7, 1).translate(Math.cos(a) * 0.17, 1.02 - i * 0.05, Math.sin(a) * 0.17), flat("#ffc878")));
  const dish = paint(new LatheGeometry([[0, 0.10], [0.30, 0.08], [0.46, 0.20], [0.50, 0.20], [0.34, 0.02], [0, 0]].map(([x, y]) => new Vector2(x, y)), low ? 8 : 12).translate(0, 0.1, 0), flat("#d89a30")); return mergeGeometries([wax, ...drip, dish])!;
}
/** Three balls of glass in the snow: gold, ice blue, and a small red one. */
function balls(low: boolean): BufferGeometry {
  const ball = (r: number, x: number, z: number, hex: string) => [paint(new SphereGeometry(r, low ? 10 : 14, low ? 6 : 9).translate(x, r * 0.8, z), (px, py, pz, c) => { const h = (py - r * 0.8) / r; c.set(hex).multiplyScalar(0.62 + 0.38 * h); if (Math.abs(h) < 0.16) c.lerp(new Color("#fff0d0"), 0.6); void px; void pz; }), paint(new CylinderGeometry(r * 0.2, r * 0.2, r * 0.22, 6).translate(x, r * 1.88, z), flat("#e0a83c"))];
  return mergeGeometries([...ball(0.46, 0, 0, "#e8a020"), ...ball(0.34, 0.62, 0.28, "#5aa0e8"), ...ball(0.26, 0.12, 0.66, "#d02848")])!;
}
/** Rim of hammered gold around the melted snow, with snow on its back. */
export function bowlRim(r: number): BufferGeometry { return paint(new TorusGeometry(r, 0.17, 6, 32).rotateX(Math.PI / 2).scale(1, 0.8, 1), (x, y, z, c) => { const a = Math.atan2(z, x); c.set("#d8982c").multiplyScalar(0.8 + 0.2 * Math.sin(a * 22)); if (y > 0.05 && Math.sin(a * 3 + 1) + 0.5 * Math.sin(a * 7) > 0.1) c.set("#c4d2f6"); }); }

export function bitShape(kind: number, low = false): { geometry: BufferGeometry; material: MeshLambertMaterial } { return { geometry: kind ? balls(low) : candle(low), material: finish(new MeshLambertMaterial({ vertexColors: true }), { rim: 0.5 }) }; }

/** Branches lie over each other: low down and near the trunk they are in the shade of the row above. */
/** The dance floor of the last party presses the branches under it down: up, ahead, right, and (radius of its surface, how far it is up). */
export const pressed = { uFloorUp: { value: new Vector3(0, 1, 0) }, uFloorOn: { value: new Vector3(0, 0, 1) }, uFloorSide: { value: new Vector3(1, 0, 0) }, uFloor: { value: new Vector2(100, 0) }, uFloorSize: { value: new Vector3(1, 1, 0) } };
export const shadedBranch = (name: string): Material | null => changed(name, { name: "deep branch", change(s) {
  Object.assign(s.uniforms, pressed);
  s.vertexShader = s.vertexShader.replace("void main() {", "varying float vDeep; uniform vec3 uFloorUp, uFloorOn, uFloorSide, uFloorSize; uniform vec2 uFloor;\nvoid main() {").replace("#include <begin_vertex>", `#include <begin_vertex>\nvDeep = smoothstep(-.10, .62, transformed.y) * mix(.45, 1., smoothstep(.1, 1.9, transformed.z)) * mix(1., .62, smoothstep(1.2, 2.3, abs(transformed.x)));
#ifdef USE_INSTANCING
if (uFloor.y > 0.) { mat3 turn1 = mat3(instanceMatrix); vec3 w1 = (instanceMatrix * vec4(transformed, 1.)).xyz; float r1 = length(w1); vec3 d1 = w1 / r1; vec2 f1 = vec2(asin(clamp(dot(d1, uFloorSide), -1., 1.)), atan(dot(d1, uFloorOn), dot(d1, uFloorUp))) * 16.; f1 = abs(vec2(f1.x, f1.y - uFloorSize.z) / uFloorSize.xy);
  float in1 = 1. - smoothstep(.90, 1.10, f1.x * f1.x * f1.x + f1.y * f1.y * f1.y); w1 = d1 * (min(r1, uFloor.x) - r1) * uFloor.y * in1; transformed += w1 * turn1 / dot(turn1[0], turn1[0]); }
#endif`);
  s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vDeep;\nvoid main() {").replace("diffuseColor.rgb *= 1. - .75 * lamp;", "diffuseColor.rgb *= 1. - .75 * lamp;\nfloat cold1 = smoothstep(.0, .12, diffuseColor.b - diffuseColor.r); float white1 = dot(diffuseColor.rgb, vec3(.34, .38, .28)); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.22, 1.16, 1.12) * (.18 + .82 * vDeep), white1 * vec3(1.46, 1.36, 1.12) * (.42 + .58 * vDeep), cold1);");
} });
