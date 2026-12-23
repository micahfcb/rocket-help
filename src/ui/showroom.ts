/**
 * A small stage for one rocket: its own view, light and stand. It uses the game's own model and pictures,
 * but not the scene's light, because nothing of the scene runs while a rocket is chosen.
 */
import {
  AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SkinnedMesh, SphereGeometry, SRGBColorSpace, Vector2, WebGLRenderer, AgXToneMapping,
  type Material, type Object3D,
} from "three";
import type { RocketId } from "../contract.ts";
import { loadModels, materialOf, model } from "../scene/models.ts";

export type Showroom = ReturnType<typeof createShowroom>;

/** The same light as the interface pictures (art/ui/kit.py): a warm window upper left, blue space from the right. */
function surroundings(gl: WebGLRenderer) {
  const s = new Scene();
  s.background = new Color(.010, .014, .034);
  const add = (x: number, y: number, z: number, w: number, h: number, color: [number, number, number]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(...color), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  add(-5, 5, 4, 4, 5, [9, 7.4, 5.6]); add(0, 7, 0, 7, 2, [4, 3.8, 3.5]); add(7, 0, 1, 2, 7, [1.2, 2.6, 6]); add(-2, -6, 2, 6, 2, [1.6, .6, .2]); add(-7, 0, -3, 1.5, 6, [1.6, 2, 3]);
  const gen = new PMREMGenerator(gl), tex = gen.fromScene(s, .03).texture;
  gen.dispose();
  s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } });
  return tex;
}

export function createShowroom(canvas: HTMLCanvasElement) {
  // Right after another 3D view has closed, a browser may hand out a view that is already lost.
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!context || context.isContextLost()) throw new Error("no 3D view");
  const gl = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  gl.toneMapping = AgXToneMapping; gl.toneMappingExposure = 1.35; gl.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, .1, 40), stand = new Group();
  scene.environment = surroundings(gl);
  const key = new DirectionalLight(new Color(1, .86, .68), 2.4), rim = new DirectionalLight(new Color(.35, .55, 1), 2.2);
  key.position.set(-4, 5, 5); rim.position.set(5, 1.5, -3);
  scene.add(key, rim, new AmbientLight(new Color(.3, .4, .8), .25), stand);

  // The stand: a turned steel plate with an enameled ring and small lamps.
  const metal = new MeshStandardMaterial({ color: 0x8c929b, metalness: 1, roughness: .34, side: 2 }), blue = new MeshStandardMaterial({ color: 0x101c3a, metalness: .1, roughness: .32, side: 2 });
  const turned = (pts: [number, number][], m: MeshStandardMaterial) => new Mesh(new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 96), m);
  const disc = new Group();
  disc.add(turned([[0, 0], [.62, 0], [.66, -.012], [.68, -.012]], metal), turned([[.68, -.010], [.70, .012], [.88, .012], [.90, -.004]], blue), turned([[.90, -.02], [.905, .016], [.99, .010], [1.02, -.02], [1.02, -.12], [.9, -.2]], metal));
  const bulb = new SphereGeometry(.018, 12, 8), lit = new MeshBasicMaterial({ color: new Color(2.6, 1.5, .45) });
  for (let i = 0; i < 16; i++) { const b = new Mesh(bulb, lit), a = (i / 16) * Math.PI * 2; b.position.set(Math.cos(a) * .79, .014, Math.sin(a) * .79); disc.add(b); }
  disc.position.y = -1; stand.add(disc);
  const shade = new Mesh(blob(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); shade.position.y = -.984; stand.add(shade);

  let rocket: Object3D | null = null, own: MeshStandardMaterial | null = null, spin = .55, push = 0, enter = 0, asked = 0;

  function dress(id: RocketId): MeshStandardMaterial {
    const base = materialOf(`rocket${id}`) as MeshStandardMaterial;
    const m = new MeshStandardMaterial({ map: base.map, normalMap: base.normalMap });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec4 aFlag; varying vec4 vFlag;\nvoid main() {\n vFlag = aFlag;");
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", "varying vec4 vFlag;\nvoid main() {")
        .replace("#include <map_fragment>", "vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(1. - tex.a, .05, 1.);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFlag.x;")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * vFlag.y * 1.7;");
    };
    return m;
  }

  return {
    async show(id: RocketId) {
      const mine = ++asked, name = `rocket${id}`;
      await loadModels([name], "mid");
      if (mine !== asked) throw new Error("another rocket was asked for");
      if (rocket) stand.remove(rocket);
      own?.dispose();
      rocket = model(name); own = dress(id);
      rocket.traverse((o) => { if (o instanceof SkinnedMesh || o instanceof Mesh) o.material = own!; });
      stand.add(rocket); enter = 0; spin = .55;
    },
    turn(by: number) { spin += by; push = by * 24; },
    resize() {
      gl.setSize(canvas.width, canvas.height, false);
      camera.aspect = canvas.width / canvas.height;
      camera.position.set(0, .55, 7.1); camera.lookAt(0, -.06, 0); camera.updateProjectionMatrix();
    },
    render(dt: number) {
      if (!rocket || canvas.width < 2) return;
      push *= Math.exp(-2.4 * dt); enter = Math.min(1, enter + dt / .55);
      spin += (.42 + push) * dt;
      stand.rotation.y = spin;
      rocket.position.y = (1 - enter) ** 3 * .5; // it lands on its legs
      gl.render(scene, camera);
    },
    dispose() {
      own?.dispose(); scene.environment?.dispose();
      scene.traverse((o) => { if (o instanceof Mesh && !(o instanceof SkinnedMesh)) { o.geometry.dispose(); (o.material as Material).dispose(); } });
      gl.dispose(); gl.forceContextLoss();
    },
  };
}

/** A soft round shade under the rocket, from vertex colours. */
function blob(): BufferGeometry {
  const g = new BufferGeometry(), pos: number[] = [], col: number[] = [], idx: number[] = [], n = 40;
  pos.push(0, 0, 0); col.push(0, 0, 0, .72);
  for (const [r, a] of [[.32, .55], [.62, 0]] as const) for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pos.push(Math.cos(t) * r, 0, Math.sin(t) * r); col.push(0, 0, 0, a); }
  for (let i = 0; i < n; i++) { const k = (i + 1) % n; idx.push(0, 1 + k, 1 + i, 1 + i, 1 + k, 1 + n + k, 1 + i, 1 + n + k, 1 + n + i); }
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("color", new Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return g;
}
