/**
 * How a child tells at a glance what to catch from what to dodge.
 *
 *  - Catch: lit from inside, a warm edge, and a soft golden halo with a small sparkle.
 *  - Dodge: dark slate or ice with a clear lit side and a hard cool edge. Never a halo.
 *
 * All halos are one draw call.
 */
import { AddEquation, Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Material, type Object3D } from "three";
import { changed } from "./kit.ts";
import { look, SHADE, type Finish } from "./shade.ts";

export type Role = "catch" | "dodge";
const END = "gl_FragColor.rgb = shadeFinish(gl_FragColor.rgb, vW);";
/** Added to the shared material, before the haze and the grade. */
export const ROLES: Record<Role, NonNullable<Finish["extra"]>> = {
  catch: {
    name: "catch",
    change(s) {
      s.fragmentShader = s.fragmentShader.replace(END, `{
        float edge = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))), calm = 1. - .85 * uGlobe;
        gl_FragColor.rgb += (diffuseColor.rgb * (.75 + .12 * sin(uTime * 3.)) + vec3(1.5, 1., .42) * (pow(edge, 2.5) * .75 + .035)) * calm;
      }
      ${END}`);
    },
  },
  dodge: {
    name: "dodge",
    change(s) {
      s.fragmentShader = s.fragmentShader
        .replace("float lamp = vFlag.y;", "float lamp = vFlag.y; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))), diffuseColor.rgb, .45) * vec3(.66, .86, 1.22);")
        .replace(END, `{
        float edge = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
        gl_FragColor.rgb += (uRimColor * .34 + vec3(.02, .06, .14)) * smoothstep(.55, .97, edge);
      }
      ${END}`);
    },
  },
};
const made = new Map<string, Material>();
/** Gives a copy of a model the look of its role. Stand-ins keep their own material. */
export function dress(name: string, o: Object3D, role: Role): void {
  const key = role; let m = made.get(key);
  if (!m) { const x = changed(name, ROLES[role]); if (!x) return; made.set(key, m = x); }
  o.traverse((x) => { if ((x as Mesh).isMesh) (x as Mesh).material = m!; });
}
export function undress(): void { for (const m of made.values()) m.dispose(); made.clear(); }

const MOST = 130;
export type Halos = { mesh: Mesh; begin(): void; add(x: number, y: number, z: number, size: number, color: Color, strength: number, seed: number, big: boolean): void; end(): void };
export function createHalos(): Halos {
  const shape = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); shape.index = quad.index; shape.setAttribute("position", quad.getAttribute("position"));
  const at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4), tint = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); shape.setAttribute("aAt", at); shape.setAttribute("aTint", tint); shape.instanceCount = 0;
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt, aTint; varying vec2 vQ; varying vec4 vC; varying vec3 vW;
      void main() {
        vec3 c = aAt.xyz, back = normalize(c - cameraPosition); float d = distance(c, cameraPosition);
        // Far things keep a glow that can be seen, and the glow hangs behind its thing.
        float size = aAt.w * (1. + min(max(d - 14., 0.) * .02, .8));
        vec4 mv = viewMatrix * vec4(c + back * aAt.w * .3, 1.); mv.xy += position.xy * size;
        vQ = position.xy; vC = aTint; vW = c; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE} varying vec2 vQ; varying vec4 vC; varying vec3 vW;
      void main() {
        float r = length(vQ); if (r > 1.) discard;
        float seed = abs(vC.a), out1 = smoothstep(1., .55, r), soft = (exp(-r * r * 5.) * .8 + exp(-r * r * 26.) * .5) * out1, big = step(0., vC.a);
        // A slow star of light behind the large ones, and one thin ring.
        float turn = uTime * .35 + seed * 6.; vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vQ;
        float rays = pow(abs(cos(atan(q.y, q.x) * 4.)), 14.) * exp(-r * 3.2) * out1 * .42 * big;
        float beat = .5 + .5 * sin(uTime * 2.6 + seed * 6.28), ring = smoothstep(.035, .0, abs(r - (.60 + .03 * beat))) * .26 * big;
        vec3 c = vC.rgb * (soft * (.85 + .25 * beat) + rays + ring);
        gl_FragColor = vec4(shadeGrade(c * (1. - .6 * hazeAt(vW))), min(soft * .55, 1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = "halos"; let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(x, y, z, size, c, k, seed, big) { if (n >= MOST) return; at.setXYZW(n, x, y, z, size); tint.setXYZW(n, c.r * k, c.g * k, c.b * k, (big ? 1 : -1) * (0.05 + (seed % 0.9))); n++; },
    end() { shape.instanceCount = n; at.needsUpdate = true; tint.needsUpdate = true; mesh.visible = n > 0; },
  };
}
