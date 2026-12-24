/** Things that never move, sewn together into a few pieces of the planet. All come from one pack, so each piece in sight costs one draw call. */
import { BufferAttribute, BufferGeometry, Group, Matrix3, Matrix4, Mesh, Vector3, type Camera, type Color, type Material } from "three";
import { GLOBE_R } from "../../contract.ts";
import { changed, has, many } from "../kit.ts";

/** `tint`: paint for its walls, only for packs with `paint`. `base`: height of the ground under it, so that the light of the street fades upward from there. */
export type Piece = { name: string; at: Matrix4; tint?: Color; base?: number };
export type Scenery = { group: Group; update(camera: Camera): void; dispose(): void };

/** `cut`: how many parts the ball is cut into, or the middle of each part. 1: no ball, all in one. `rough`: from this many metres a part is drawn with the `far` shapes of its models. */
export function createScenery(pieces: Piece[], cut: number | Vector3[], name = "scenery", rough = 0): Scenery {
  const middles = typeof cut === "number" ? cut : cut.length, group = new Group(), parts = typeof cut !== "number" ? cut : Array.from({ length: middles }, (_, i) => { const y = 1 - (2 * i + 1) / middles, r = Math.sqrt(1 - y * y), a = i * 2.399963; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const v = new Vector3(), n = new Vector3(), n3 = new Matrix3(), sets: Piece[][] = parts.map(() => []), dirs: { mesh: Mesh; far: Mesh | null; middle: Vector3; edge: number; /** How far below the horizon it still shows. */ over: number }[] = []; group.name = name;
  const tinted = pieces.some((p) => p.tint || p.base !== undefined); let own: Material | null = null;
  const shapes = new Map<string, Mesh>(); for (const p of pieces) for (const n of [p.name, `${p.name}far`]) if (!shapes.has(n) && has(n)) shapes.set(n, many(n, 1)[0]);
  for (const p of pieces) { if (!shapes.has(p.name)) continue; v.setFromMatrixPosition(p.at).normalize(); let best = -2, at = 0; if (middles > 1) parts.forEach((c, i) => { const k = c.dot(v); if (k > best) { best = k; at = i; } }); sets[at].push(p); }
  /** One mesh from many pieces. Also gives the reach of the part. */
  const sew = (set: { shape: string; at: Matrix4; tint?: Color; base?: number }[], part: number) => {
    let verts = 0, count = 0; for (const p of set) { const g = shapes.get(p.shape)!.geometry; verts += g.getAttribute("position").count; count += g.index!.count; }
    const position = new Float32Array(verts * 3), normal = new Int8Array(verts * 4), uv = new Float32Array(verts * 2), flag = new Uint8Array(verts * 4), index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count); const paint = tinted ? new Uint8Array(verts * 4) : null; let at = 0, k = 0, edge = 0, top = GLOBE_R;
    for (const p of set) {
      const g = shapes.get(p.shape)!.geometry, a = g.getAttribute("position"), b = g.getAttribute("normal"); n3.getNormalMatrix(p.at);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(p.at).toArray(position, (at + i) * 3); n.set(b.getX(i), b.getY(i), b.getZ(i)).applyMatrix3(n3).normalize(); normal.set([n.x * 127, n.y * 127, n.z * 127, 0], (at + i) * 4); if (middles > 1) { top = Math.max(top, v.length()); edge = Math.max(edge, v.normalize().angleTo(parts[part])); }
        if (paint) { const t = p.tint; paint.set([(t?.r ?? 1) * 255, (t?.g ?? 1) * 255, (t?.b ?? 1) * 255, Math.min(1, Math.max(0, (v.fromArray(position, (at + i) * 3).length() - GLOBE_R - (p.base ?? 0)) / 8)) * 255], (at + i) * 4); } }
      uv.set(g.getAttribute("uv").array as Float32Array, at * 2); flag.set(g.getAttribute("aFlag").array as Uint8Array, at * 4);
      // In the sewn mesh nothing has a foot of its own, so leaves cannot sway.
      if (paint) for (let i = at; i < at + a.count; i++) if (flag[i * 4 + 3] > 190) flag[i * 4 + 3] = 0;
      const from = g.index!; for (let i = 0; i < from.count; i++) index[k++] = from.getX(i) + at; at += a.count;
    }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 4, true)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("aFlag", new BufferAttribute(flag, 4, true));
    g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere(); if (paint) { g.setAttribute("color", new BufferAttribute(paint, 4, true)); if (!own && (own = changed(set[0].shape, { name: "tinted", change() {} }))) (own as Material & { vertexColors: boolean }).vertexColors = true; }
    const mesh = new Mesh(g, own ?? shapes.get(set[0].shape)!.material); mesh.name = name; group.add(mesh); return { mesh, edge, top };
  };
  sets.forEach((set, part) => {
    if (!set.length) return; const near = sew(set.map((p) => ({ ...p, shape: p.name })), part);
    // The lighthouse and the windmill are the landmarks of the first view: they keep their rails and windows.
    const light = (p: Piece) => p.name !== "lighthouse" && p.name !== "mill" && shapes.has(`${p.name}far`), simpler = rough > 0 && set.some(light), far = simpler ? sew(set.map((p) => ({ ...p, shape: light(p) ? `${p.name}far` : p.name })), part).mesh : null; if (far) far.visible = false;
    dirs.push({ mesh: near.mesh, far, middle: parts[part], edge: near.edge, over: Math.acos((GLOBE_R - 0.4) / Math.max(GLOBE_R, near.top)) });
  });
  return {
    group,
    // Behind the horizon nothing is drawn.
    update(camera) { if (middles < 2) return; const far = camera.position.length(), horizon = Math.acos(Math.min(1, (GLOBE_R - 0.4) / far)); for (const d of dirs) {
      const seen = v.copy(camera.position).divideScalar(far).angleTo(d.middle) < horizon + d.over + d.edge; if (!d.far) { d.mesh.visible = seen; continue; }
      // A little slack, so that a part does not jump to and fro between its two shapes.
      const away = v.copy(d.middle).multiplyScalar(GLOBE_R).distanceTo(camera.position) > rough + (d.far.visible ? -0.6 : 0.6); d.mesh.visible = seen && !away; d.far.visible = seen && away;
    } },
    dispose() { own?.dispose(); for (const d of dirs) { d.mesh.geometry.dispose(); d.far?.geometry.dispose(); } },
  };
}
