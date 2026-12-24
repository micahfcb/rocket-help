/**
 * Gift ribbons that lie over the land, one for each fire that runs like along a fuse (`way.kind` "fuse"). The part behind the
 * fire is black and curls up, the front glows, and small lights run ahead of it: they show where it goes next. All in one mesh.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, Mesh, MeshLambertMaterial, Vector3 } from "three";
import type { LevelState, PlaceDef, V3 } from "../../contract.ts";
import { finish } from "../shade.ts";
import { drawnPoint } from "./shape.ts";

const HALF = 0.46, STEP = 0.3, MOST = 4;
export type Ribbons = { group: Group; update(state: LevelState): void; /** Where the burning front of ribbon `i` is, or null when nothing runs. */ front(state: LevelState, i: number, out: V3): boolean; count: number; dispose(): void };

export function createRibbons(place: PlaceDef): Ribbons {
  const group = new Group(), fuses = place.fires.flatMap((f, fire) => (f.way?.kind === "fuse" ? [{ fire, path: f.way.path }] : [])).slice(0, MOST), burnt = { value: Array.from({ length: MOST }, () => new Vector3(0, 0, -9)) }; group.name = "ribbons";
  const at: number[] = [], where: number[] = [], index: number[] = [], lines: Vector3[][] = [], p = new Vector3(), up = new Vector3(), way = new Vector3(), side = new Vector3();
  /** A strip of three points across. `lift` for its edges and its middle. */
  const strip = (points: Vector3[], ups: Vector3[], sides: Vector3[], along: (k: number) => number, half: (k: number) => number, i: number, bow: number) => points.forEach((q, k) => {
    const n = at.length / 3, h = half(k); for (const u of [-1, 0, 1]) { p.copy(q).addScaledVector(sides[k], u * h).addScaledVector(ups[k], u ? 0 : bow); at.push(p.x, p.y, p.z); where.push(u, along(k), i); }
    if (k) for (const a of [0, 1]) index.push(n - 3 + a, n - 2 + a, n + a, n + a, n - 2 + a, n + 1 + a);
  });
  fuses.forEach(({ path }, i) => {
    const curve = new CatmullRomCurve3(path.map((d) => drawnPoint(place, d)), false, "centripetal"), n = Math.max(4, Math.round(curve.getLength() / STEP)), line: Vector3[] = [], ups: Vector3[] = [], sides: Vector3[] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n; curve.getPoint(t, p); curve.getTangent(t, way); up.copy(p).normalize(); side.crossVectors(way, up).normalize();
      // It was thrown over the grass: it swings a little, and lies in waves.
      p.addScaledVector(side, 0.34 * Math.sin(k * 0.42 + i * 2) * Math.min(1, t * 6, (1 - t) * 6)); up.copy(p).normalize(); p.copy(drawnPoint(place, up.toArray(), 0.13 + 0.09 * Math.sin(k * 0.9 + i) + (k > n - 3 ? 0.12 * (k - n + 3) : 0)));
      line.push(p.clone()); ups.push(up.clone().addScaledVector(side, 0.22 * Math.sin(k * 0.63 + i)).normalize()); sides.push(side.clone().addScaledVector(up, -0.22 * Math.sin(k * 0.63 + i)).normalize());
    }
    lines.push(line); strip(line, ups, sides, (k) => k * STEP, () => HALF, i, 0.05);
    // A bow at every place between the first and the last: two loops, two tails and a knot.
    path.slice(1, -1).forEach((d) => {
      const foot = drawnPoint(place, d, 0.12); let near = 0; line.forEach((q, k) => { if (q.distanceTo(foot) < line[near].distanceTo(foot)) near = k; }); foot.copy(line[near]); const u = ups[near].clone(), s = sides[near].clone(), f = new Vector3().crossVectors(s, u).normalize(), s0 = near * STEP;
      const put = (x: number, y: number) => foot.clone().addScaledVector(s, x).addScaledVector(u, y);
      for (const w of [-1, 1]) {
        const loop = Array.from({ length: 13 }, (_, k) => { const t = k / 12, r = Math.sin(Math.PI * t) ** 0.8, a = (0.5 - t) * 1.7 + 0.62; return put(w * 1.35 * r * Math.cos(a) + w * 0.04, 0.16 + 1.35 * r * Math.sin(a)); });
        strip(loop, loop.map(() => u), loop.map(() => f), () => s0, (k) => 0.22 + 0.26 * Math.sin((Math.PI * k) / 12), i, 0);
        const tail = Array.from({ length: 6 }, (_, k) => put(w * (0.1 + k * 0.26), 0.16 + 0.10 * Math.sin(k * 1.5) - k * 0.012).addScaledVector(f, 0.10 * k)); strip(tail, tail.map(() => u), tail.map(() => f), () => s0, (k) => 0.18 + k * 0.03, i, 0.02);
      }
      const knot = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return put(0.21 * Math.cos(a), 0.24 + 0.2 * Math.sin(a)); }); strip(knot, knot.map(() => u), knot.map(() => f), () => s0, () => 0.27, i, 0);
    });
  });
  const shape = new BufferGeometry(); shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); shape.setAttribute("aRib", new BufferAttribute(new Float32Array(where), 3)); shape.setIndex(index); shape.computeVertexNormals();
  const cloth = finish(new MeshLambertMaterial({ side: DoubleSide }), { rim: 0.35, thin: 0.35, extra: { name: "fuse", change(s) {
    s.uniforms.uBurnt = burnt;
    s.vertexShader = s.vertexShader.replace("void main() {", `attribute vec3 aRib; uniform vec3 uBurnt[${MOST}]; varying vec4 vRib; varying float vCut;\nvoid main() { vec3 b = uBurnt[int(aRib.z + .5)]; vRib = vec4(aRib.xy, b.xy); vCut = b.z;`)
      // Ash is thin and lies flat.
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed -= normalize(position) * .05 * smoothstep(0., .6, vRib.z - vRib.y);");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vRib; varying float vCut;\nvoid main() {").replace("#include <map_fragment>", `
      float gone = vRib.z - vRib.y, out1 = abs(vRib.x); vec4 cloud = texture2D(uNoise, vec2(vRib.x * .11, vRib.y * .19)); float ash = smoothstep(-.10, .12, gone + (cloud.g - .5) * .5) * step(.001, vRib.z);
      if (ash > .5 && out1 > .62 + cloud.r * .55) discard;
      vec3 satin = mix(vec3(.44, .018, .016), vec3(.80, .075, .050), .35 + .65 * smoothstep(.2, .8, cloud.r + .12 * sin(vRib.x * 5.))); satin = mix(satin, vec3(.86, .55, .15), smoothstep(.66, .70, out1) * smoothstep(.93, .89, out1));
      diffuseColor.rgb = mix(satin * (1. - .7 * smoothstep(-.7, 0., gone) * step(.001, vRib.z)), vec3(.020, .017, .016) + .05 * cloud.g * cloud.g, ash);
      // Where water has cut it: dark wet cloth with a bright edge of light.
      float wet = step(-1., vCut) * smoothstep(1.35, .75, abs(vRib.y - vCut) + (cloud.g - .5) * .7) * (1. - ash); diffuseColor.rgb *= 1. - .62 * wet;`)
      .replace("#include <emissivemap_fragment>", `
      float hot1 = smoothstep(-.22, .02, gone) * exp(-max(gone, 0.) * 2.6) * step(.001, vRib.z), coal = ash * exp(-max(gone, 0.) * .55) * smoothstep(.62, .82, cloud.b);
      totalEmissiveRadiance += vRib.w * hot1 * mix(vec3(3.4, .75, .06), vec3(4.4, 2.6, .7), hot1 * hot1) + coal * vec3(2.2, .32, .03) * (.35 + .65 * vRib.w);
      totalEmissiveRadiance += wet * vec3(.30, .46, .52) * smoothstep(.70, .80, cloud.b + .22 * sin(vRib.y * 9. + vRib.x * 4.));
      // Small lights run ahead: there it will go.
      float ahead = -gone, run = fract(vRib.y / 2.4 - uTime * 1.1); totalEmissiveRadiance += vRib.w * step(0., ahead) * smoothstep(9., 2., ahead) * smoothstep(.84, .97, run) * step(run, .985) * smoothstep(.55, .2, abs(out1 - (1. - run) * 1.6)) * vec3(1.9, 1.1, .3);`);
  } } });
  const mesh = new Mesh(shape, cloth); mesh.name = "ribbons"; if (fuses.length) group.add(mesh);
  const now = (state: LevelState, i: number) => state.ribbons?.find((r) => r.fire === fuses[i]?.fire);
  return {
    group, count: fuses.length,
    update(state) { for (let i = 0; i < fuses.length; i++) { const r = now(state, i), b = burnt.value[i]; b.x = r?.burnt ?? 0; b.y += ((r?.front ? 1 : 0) - b.y) * 0.12; const cut = (r as { cut?: number | null } | undefined)?.cut; b.z = cut ?? -9; } },
    front(state, i, out) { const r = now(state, i); if (!r?.front) return false; const line = lines[i], k = Math.min(line.length - 1.001, r.burnt / STEP), a = line[Math.floor(k)], b = line[Math.floor(k) + 1], t = k % 1; out[0] = a.x + (b.x - a.x) * t; out[1] = a.y + (b.y - a.y) * t; out[2] = a.z + (b.z - a.z) * t; return true; },
    dispose() { shape.dispose(); cloth.dispose(); },
  };
}
