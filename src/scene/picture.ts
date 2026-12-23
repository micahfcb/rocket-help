/**
 * The drawing machine: renderer, pixel size, and for the high tier a glow pass.
 *
 * Low and mid draw straight to the screen, with the grade and the tone curve inside every material.
 * High draws into a wide-range picture first, adds a soft glow around real light sources, and applies
 * the same tone curve at the end, so all tiers have the same colours.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Camera, CustomToneMapping, HalfFloatType, LinearFilter, Mesh,
  NoBlending, NoToneMapping, Scene, ShaderMaterial, SRGBColorSpace, Vector2, WebGLRenderer, WebGLRenderTarget,
} from "three";
import type { Tier } from "../contract.ts";
import { look, TONE } from "./shade.ts";

const LEVELS = 5;
/** The longest edge that a tier draws, and its largest pixel ratio. */
const DRAW: Record<Tier, { edge: number; ratio: number }> = {
  low: { edge: 1040, ratio: 1 }, mid: { edge: 1440, ratio: 1.5 }, high: { edge: 2560, ratio: 2 },
};

const VERTEX = "varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";

export type Picture = {
  renderer: WebGLRenderer;
  /** True when materials draw into the wide-range picture. Programs differ, so it is fixed between two loads. */
  wide: boolean;
  resize(width: number, height: number, ratio: number): void;
  setTier(tier: Tier, rebuild: boolean): void;
  draw(scene: Scene, camera: Camera): void;
  /** Glow strength of the current moment. */
  glow: number;
  dispose(): void;
};

export function createPicture(canvas: HTMLCanvasElement, first: Tier): Picture {
  const renderer = new WebGLRenderer({ canvas, antialias: first !== "high", alpha: false, stencil: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = CustomToneMapping;
  renderer.autoClear = true;
  renderer.info.autoReset = false;

  let tier = first, width = 1, height = 1, ratio = 1;
  let main: WebGLRenderTarget | null = null;
  const small: WebGLRenderTarget[] = [];
  const drawSize = new Vector2();

  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const make = (fragment: string, uniforms: Record<string, { value: unknown }>, add = false) => new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false,
    blending: add ? AdditiveBlending : NoBlending, transparent: add, toneMapped: false,
  });
  const pick = make(`varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep;
    vec3 get(vec2 o) { vec3 c = min(texture2D(uMap, vUv + o * uStep).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.1, 2.6, l) / (1. + l * .12); }
    void main() { gl_FragColor = vec4((get(vec2(-1., -1.)) + get(vec2(1., -1.)) + get(vec2(-1., 1.)) + get(vec2(1., 1.))) * .25, 1.); }`,
    { uMap: { value: null }, uStep: { value: new Vector2() } });
  const down = make(`varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep;
    void main() { vec3 c = texture2D(uMap, vUv).rgb * 4.;
      c += texture2D(uMap, vUv + uStep * vec2(-1.5, -1.5)).rgb + texture2D(uMap, vUv + uStep * vec2(1.5, -1.5)).rgb
         + texture2D(uMap, vUv + uStep * vec2(-1.5, 1.5)).rgb + texture2D(uMap, vUv + uStep * vec2(1.5, 1.5)).rgb;
      gl_FragColor = vec4(c / 8., 1.); }`, { uMap: { value: null }, uStep: { value: new Vector2() } });
  const up = make(`varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; uniform float uGain;
    void main() { vec3 c = texture2D(uMap, vUv).rgb * 2.;
      c += texture2D(uMap, vUv + uStep * vec2(1., 0.)).rgb + texture2D(uMap, vUv - uStep * vec2(1., 0.)).rgb
         + texture2D(uMap, vUv + uStep * vec2(0., 1.)).rgb + texture2D(uMap, vUv - uStep * vec2(0., 1.)).rgb;
      gl_FragColor = vec4(c / 6. * uGain, 1.); }`, { uMap: { value: null }, uStep: { value: new Vector2() }, uGain: { value: 1 } }, true);
  const last = make(`varying vec2 vUv; uniform sampler2D uMap, uGlow; uniform float uGlowGain; ${TONE}
    float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main() { vec3 c = texture2D(uMap, vUv).rgb + texture2D(uGlow, vUv).rgb * uGlowGain;
      c = filmCurve(c);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
      gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) - .5) / 255., 1.); }`,
    { uMap: { value: null }, uGlow: { value: null }, uGlowGain: { value: 0.12 } });
  const quad = new Mesh(shape, last), stage = new Scene(), eye = new Camera();
  quad.frustumCulled = false; stage.add(quad); stage.matrixWorldAutoUpdate = false;
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, eye); };

  const freeTargets = () => { main?.dispose(); main = null; for (const t of small) t.dispose(); small.length = 0; };
  const layout = () => {
    const d = DRAW[tier];
    const r = Math.min(ratio, d.ratio, d.edge / Math.max(width, height));
    renderer.setPixelRatio(r);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(drawSize);
    look.uPixel.value.set(1 / drawSize.x, 1 / drawSize.y);
    freeTargets();
    if (!picture.wide) return;
    main = new WebGLRenderTarget(drawSize.x, drawSize.y, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter });
    let w = drawSize.x, h = drawSize.y;
    for (let i = 0; i < LEVELS; i++) {
      w = Math.max(2, w >> 1); h = Math.max(2, h >> 1);
      small.push(new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
    }
  };

  const picture: Picture = {
    renderer, wide: first === "high", glow: 0.12,
    resize(w, h, r) { width = w; height = h; ratio = r; layout(); },
    setTier(t, rebuild) { tier = t; if (rebuild) picture.wide = t === "high"; layout(); },
    draw(scene, camera) {
      renderer.info.reset();
      if (!main) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      const tone = renderer.toneMapping; renderer.toneMapping = NoToneMapping;
      renderer.autoClear = false;
      const glowing = tier === "high" && picture.glow > 0;
      if (glowing) {
        pick.uniforms.uMap.value = main.texture; pick.uniforms.uStep.value.set(0.5 / small[0].width, 0.5 / small[0].height); pass(pick, small[0]);
        for (let i = 1; i < LEVELS; i++) {
          down.uniforms.uMap.value = small[i - 1].texture;
          down.uniforms.uStep.value.set(1 / small[i - 1].width, 1 / small[i - 1].height); pass(down, small[i]);
        }
        for (let i = LEVELS - 1; i > 0; i--) {
          up.uniforms.uMap.value = small[i].texture; up.uniforms.uGain.value = 0.85;
          up.uniforms.uStep.value.set(1 / small[i].width, 1 / small[i].height); pass(up, small[i - 1]);
        }
      }
      last.uniforms.uMap.value = main.texture; last.uniforms.uGlow.value = small[0].texture;
      last.uniforms.uGlowGain.value = glowing ? picture.glow : 0;
      pass(last, null);
      renderer.autoClear = true; renderer.toneMapping = tone;
    },
    dispose() { freeTargets(); for (const m of [pick, down, up, last]) m.dispose(); shape.dispose(); renderer.dispose(); },
  };
  return picture;
}
