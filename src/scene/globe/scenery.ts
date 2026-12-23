/** Things that never move, sewn together into a few pieces of the planet. All come from one pack, so each piece in sight costs one draw call. */
import { BufferAttribute, BufferGeometry, Group, Matrix3, Matrix4, Mesh, Vector3, type Camera } from "three";
import { GLOBE_R } from "../../contract.ts";
import { has, many } from "../kit.ts";

export type Piece = { name: string; at: Matrix4 };
export type Scenery = { group: Group; update(camera: Camera): void; dispose(): void };

/** `middles`: how many parts the ball is cut into. 1: no ball, all in one. */
export function createScenery(pieces: Piece[], middles: number, name = "scenery"): Scenery {
  const group = new Group(), parts = Array.from({ length: middles }, (_, i) => { const y = 1 - (2 * i + 1) / middles, r = Math.sqrt(1 - y * y), a = i * 2.399963; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const v = new Vector3(), n = new Vector3(), n3 = new Matrix3(), sets: Piece[][] = parts.map(() => []), dirs: { mesh: Mesh; middle: Vector3; edge: number; /** How far below the horizon it still shows. */ over: number }[] = []; group.name = name;
  const shapes = new Map<string, Mesh>(); for (const p of pieces) if (!shapes.has(p.name) && has(p.name)) shapes.set(p.name, many(p.name, 1)[0]);
  for (const p of pieces) { if (!shapes.has(p.name)) continue; v.setFromMatrixPosition(p.at).normalize(); let best = -2, at = 0; if (middles > 1) parts.forEach((c, i) => { const k = c.dot(v); if (k > best) { best = k; at = i; } }); sets[at].push(p); }
  sets.forEach((set, part) => {
    if (!set.length) return; let verts = 0, count = 0; for (const p of set) { const g = shapes.get(p.name)!.geometry; verts += g.getAttribute("position").count; count += g.index!.count; }
    const position = new Float32Array(verts * 3), normal = new Int8Array(verts * 4), uv = new Float32Array(verts * 2), flag = new Uint8Array(verts * 4), index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count); let at = 0, k = 0, edge = 0, top = GLOBE_R;
    for (const p of set) {
      const g = shapes.get(p.name)!.geometry, a = g.getAttribute("position"), b = g.getAttribute("normal"); n3.getNormalMatrix(p.at);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(p.at).toArray(position, (at + i) * 3); n.set(b.getX(i), b.getY(i), b.getZ(i)).applyMatrix3(n3).normalize(); normal.set([n.x * 127, n.y * 127, n.z * 127, 0], (at + i) * 4); if (middles > 1) { top = Math.max(top, v.length()); edge = Math.max(edge, v.normalize().angleTo(parts[part])); } }
      uv.set(g.getAttribute("uv").array as Float32Array, at * 2); flag.set(g.getAttribute("aFlag").array as Uint8Array, at * 4);
      const from = g.index!; for (let i = 0; i < from.count; i++) index[k++] = from.getX(i) + at; at += a.count;
    }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 4, true)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("aFlag", new BufferAttribute(flag, 4, true));
    g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere(); const mesh = new Mesh(g, shapes.get(set[0].name)!.material); mesh.name = name; group.add(mesh); dirs.push({ mesh, middle: parts[part], edge, over: Math.acos((GLOBE_R - 0.4) / Math.max(GLOBE_R, top)) });
  });
  return {
    group,
    // Behind the horizon nothing is drawn.
    update(camera) { if (middles < 2) return; const far = camera.position.length(), horizon = Math.acos(Math.min(1, (GLOBE_R - 0.4) / far)); for (const d of dirs) d.mesh.visible = v.copy(camera.position).divideScalar(far).angleTo(d.middle) < horizon + d.over + d.edge; },
    dispose() { for (const d of dirs) d.mesh.geometry.dispose(); },
  };
}
