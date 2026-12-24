/** Loose things around the egg boss: crumbs of shell, dust and steam. Fixed pools in world space, no garbage. */
import { Color, CustomBlending, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, OctahedronGeometry, Object3D, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from "three";
import { finish, look, SHADE } from "../shade.ts";

const CRUMBS = 30, PUFFS = 18, STEP = 9; // numbers per piece
export type Bits = {
  group: Group;
  crumb(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number): void;
  /** `warm` 0 dust, 1 hot steam. */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, warm: number): void;
  update(dt: number): void; clear(): void; dispose(): void;
};

/** `steam`: an own colour for hot steam, for places with a coloured light, where it would look like fire. */
export function createBits(chip: string | Color = "#efdcbd", steam?: string): Bits {
  const group = new Group(); group.name = "egg bits";
  const shard = new OctahedronGeometry(1, 0).scale(1, 0.28, 0.8), crumbs = new InstancedMesh(shard, finish(new MeshLambertMaterial({ color: chip }), { rim: 0.5 }), CRUMBS);
  const sheet = new PlaneGeometry(1, 1), fade = new InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3); fade.setUsage(DynamicDrawUsage); sheet.setAttribute("aFade", fade);
  const smoke = new ShaderMaterial({
    uniforms: (steam ? { ...look, uSteam: { value: new Color(steam) } } : look) as never, defines: steam ? { STEAM: 1 } : {}, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aFade; varying vec3 vFade, vW; varying vec2 vUv;
      void main() { vUv = uv; vFade = aFade; vec4 mid = instanceMatrix * vec4(0., 0., 0., 1.); float size = length(instanceMatrix[0].xyz), a = aFade.y * 6.28 + aFade.x; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * size;
        vec4 v = viewMatrix * modelMatrix * mid; v.xy += q; vW = (modelMatrix * mid).xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `#define SHADE_FRAGMENT
      ${SHADE}
      #ifdef STEAM
      uniform vec3 uSteam;
      #endif
      varying vec3 vFade, vW; varying vec2 vUv;
      void main() { vec2 p = vUv - .5; float n = texture2D(uNoise, vUv * .45 + vFade.y).r, d = 1. - length(p) * 2.; float a = smoothstep(.05, .75, d - (1. - n) * .55 - vFade.x * .25) * (1. - vFade.x) * (1. - vFade.x);
        vec3 light = mix(uSky * 1.3 + uBounce * .5 + .25, vec3(1.1, .95, .85), .4), c = mix(light * vec3(.72, .62, .52), light * vec3(1., .96, .93), vFade.z);
        a *= mix(.55, .75, vFade.z); 
        #ifdef STEAM
          if (a < .004) discard; gl_FragColor = vec4(mix(c, uSteam, vFade.z), 1.);
        #else
          gl_FragColor = shadeBlend(vec4(c * a, a), vW);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef STEAM
          gl_FragColor *= a;
        #endif
      }`,
  });
  const puffs = new InstancedMesh(sheet, smoke, PUFFS);
  crumbs.frustumCulled = puffs.frustumCulled = false; puffs.renderOrder = 6; group.add(crumbs, puffs);
  // x y z, speed x y z, size, age, life
  const a = new Float32Array(CRUMBS * STEP), b = new Float32Array(PUFFS * STEP), o = new Object3D(); let na = 0, nb = 0;
  const put = (to: Float32Array, i: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) => { i *= STEP; to[i] = x; to[i + 1] = y; to[i + 2] = z; to[i + 3] = vx; to[i + 4] = vy; to[i + 5] = vz; to[i + 6] = size; to[i + 7] = 0; to[i + 8] = life; };
  const bits: Bits = {
    group,
    crumb(x, y, z, vx, vy, vz, size) { put(a, na, x, y, z, vx, vy, vz, size, 1.6); na = (na + 1) % CRUMBS; },
    puff(x, y, z, vx, vy, vz, size, life, warm) { put(b, nb, x, y, z, vx, vy, vz, size, life); fade.setXYZ(nb, 0, (nb * 0.618) % 1, warm); nb = (nb + 1) % PUFFS; },
    update(dt) {
      let some = false;
      for (let k = 0; k < CRUMBS; k++) {
        const i = k * STEP, age = (a[i + 7] += dt), on = a[i + 8] > 0 && age < a[i + 8]; some ||= on;
        if (on) { a[i + 4] -= 7 * dt; a[i] += a[i + 3] * dt; a[i + 1] += a[i + 4] * dt; a[i + 2] += a[i + 5] * dt; o.position.set(a[i], a[i + 1], a[i + 2]); o.rotation.set(age * 7 + k, age * 5 + k * 2, k); }
        o.scale.setScalar(on ? a[i + 6] * Math.min(1, (a[i + 8] - age) * 4) : 0); o.updateMatrix(); crumbs.setMatrixAt(k, o.matrix);
      }
      crumbs.visible = some; crumbs.instanceMatrix.needsUpdate = true; some = false; o.rotation.set(0, 0, 0);
      for (let k = 0; k < PUFFS; k++) {
        const i = k * STEP, age = (b[i + 7] += dt), on = b[i + 8] > 0 && age < b[i + 8], slow = Math.exp(-2.2 * dt); some ||= on;
        if (on) { b[i + 3] *= slow; b[i + 4] = b[i + 4] * slow + 0.8 * dt; b[i + 5] *= slow; b[i] += b[i + 3] * dt; b[i + 1] += b[i + 4] * dt; b[i + 2] += b[i + 5] * dt; o.position.set(b[i], b[i + 1], b[i + 2]); fade.setX(k, age / b[i + 8]); }
        o.scale.setScalar(on ? b[i + 6] * (0.45 + 1.1 * Math.sqrt(age / b[i + 8])) : 0); o.updateMatrix(); puffs.setMatrixAt(k, o.matrix);
      }
      puffs.visible = some; puffs.instanceMatrix.needsUpdate = true; fade.needsUpdate = true;
    },
    clear() { a.fill(0); b.fill(0); bits.update(0); },
    dispose() { shard.dispose(); sheet.dispose(); (crumbs.material as MeshLambertMaterial).dispose(); smoke.dispose(); crumbs.dispose(); puffs.dispose(); },
  };
  bits.clear(); return bits;
}
