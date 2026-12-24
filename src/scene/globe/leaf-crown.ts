/** A crown of autumn leaves for a child: two rings of folded leaves around the head. It bows and hops with the head, see `createKids`. */
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshLambertMaterial, Vector3 } from "three";
import type { KidHat } from "../cast/kids.ts";
import { finish } from "../shade.ts";

const TONES = ["#f2a51e", "#d8481c", "#f7c93a", "#b8321a", "#e8741c"];
/** Half of a leaf with three points, from the stem up. The other half is its mirror. */
const HALF: [number, number][] = [[0.020, 0], [0.066, 0.030], [0.040, 0.062], [0.052, 0.098], [0, 0.150]];

export function leafCrown(): KidHat {
  const at: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [], out = new Vector3(), side = new Vector3(), up = new Vector3(), foot = new Vector3(), n = new Vector3(), c = new Color();
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
    const a = ((i + ring * 0.5) / 7) * Math.PI * 2, lean = ring ? 0.25 : 0.75, size = (ring ? 1.0 : 0.86) * (1 + 0.14 * Math.sin(i * 5.1 + ring)); out.set(Math.sin(a), 0, Math.cos(a)); side.set(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(out, 0.35 * Math.sin(i * 3.7 + ring * 2)); up.set(0, 1, 0).multiplyScalar(Math.cos(lean)).addScaledVector(out, Math.sin(lean)); foot.copy(out).multiplyScalar(ring ? 0.150 : 0.168).setY(ring ? 0.545 : 0.525);
    const first = at.length / 3, put = (x: number, y: number, fold: number, tone: number) => { const p = foot.clone().addScaledVector(side, x * size).addScaledVector(up, y * size).addScaledVector(out, fold); at.push(p.x, p.y, p.z); n.copy(out).multiplyScalar(0.8).addScaledVector(side, Math.sign(x) * 0.5).setY(0.5).normalize(); normal.push(n.x, n.y, n.z); c.set(TONES[(i * 2 + ring * 3) % TONES.length]).multiplyScalar(tone); color.push(c.r, c.g, c.b); };
    // The middle vein lies deeper and is lighter, so the fold catches the light.
    put(0, 0, 0, 0.7); put(0, 0.09, -0.006, 1.15); for (const s of [-1, 1]) for (const [x, y] of HALF) put(s * x, y, 0.014 * (x > 0 ? 1 : 0), 0.82 + y);
    for (const k of [0, 1]) { const b = first + 2 + k * HALF.length; index.push(first, b, first + 1); for (let j = 0; j < HALF.length - 1; j++) index.push(first + 1, b + j, b + j + 1); }
  }
  const shape = new BufferGeometry(); shape.setAttribute("position", new Float32BufferAttribute(at, 3)); shape.setAttribute("normal", new Float32BufferAttribute(normal, 3)); shape.setAttribute("color", new Float32BufferAttribute(color, 3)); shape.setAttribute("aFlag", new Float32BufferAttribute(new Float32Array((at.length / 3) * 4), 4)); shape.setIndex(index);
  return { shape, material: (poses) => finish(new MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: DoubleSide }), { rim: 0.35, thin: 0.5, extra: { name: "leaf crown", change(s) {
    // Only the poses are wanted. The colours of the fur and the scarf belong to the child.
    const own = s.fragmentShader; poses.change(s); s.fragmentShader = own; s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 aFlag;\nvoid main() {");
  } } }) };
}
