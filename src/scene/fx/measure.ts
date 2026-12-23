/** Counts see-through layers. Only the viewer loads this file. */
import { AddEquation, CustomBlending, FloatType, OneFactor, RedFormat, ShaderMaterial, WebGLRenderTarget, type Camera, type Group, type Mesh, type WebGLRenderer } from "three";

const copies = new Map<ShaderMaterial, ShaderMaterial>();
/** Every covered pixel adds 1, also where the picture is empty, because the chip pays for those too. */
function counter(m: ShaderMaterial): ShaderMaterial {
  let c = copies.get(m);
  if (!c) {
    c = new ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: "void main() { gl_FragColor = vec4(1.); }", uniforms: m.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: m.side, toneMapped: false });
    copies.set(m, c);
  }
  return c;
}

export type Cover = { screens: number; deepest: number; parts: Record<string, number>; calls: number; triangles: number };

export function measureCover(renderer: WebGLRenderer, group: Group, camera: Camera): Cover {
  const W = 320, H = 200, target = new WebGLRenderTarget(W, H, { type: FloatType, format: RedFormat, depthBuffer: false }), data = new Float32Array(W * H), out: Cover = { screens: 0, deepest: 0, parts: {}, calls: 0, triangles: 0 };
  const meshes = group.children as Mesh[], seen = meshes.map((m) => m.visible), whole = new Float32Array(W * H), old = renderer.autoClear;
  renderer.autoClear = true;
  meshes.forEach((m, i) => {
    if (!seen[i]) return;
    const mat = m.material as ShaderMaterial; for (const o of meshes) o.visible = o === m;
    m.material = counter(mat); renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.info.reset(); renderer.render(group, camera);
    out.calls += renderer.info.render.calls; out.triangles += renderer.info.render.triangles;
    renderer.readRenderTargetPixels(target, 0, 0, W, H, data); m.material = mat;
    let sum = 0; for (let k = 0; k < W * H; k++) { const v = data[k]; sum += v; if (mat.transparent) whole[k] += v; }
    if (mat.transparent) out.screens += sum / (W * H); const name = `${mat.name} ${m.renderOrder}`; out.parts[name] = (out.parts[name] ?? 0) + Math.round((sum / (W * H)) * 1000) / 1000;
  });
  for (const v of whole) out.deepest = Math.max(out.deepest, v);
  meshes.forEach((m, i) => { m.visible = seen[i]; }); renderer.setRenderTarget(null); renderer.autoClear = old; target.dispose();
  out.screens = Math.round(out.screens * 1000) / 1000;
  return out;
}
