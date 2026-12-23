import{B as e,G as t,J as n,L as r,V as i,W as a,bt as o,d as s,dt as c,j as l,m as u,mt as d,ot as f,p,q as m,r as h,ut as g,yt as _}from"./shade-0fEMIBc2.js";var v=`
vec3 iceColor(vec3 paint, vec3 n, vec3 v, vec2 at, vec2 slide, float dist) {
  float straight = clamp(dot(n, v), 0., 1.), lod = clamp(log2(dist * .22), 0., 5.);
  // Two layers inside. The deeper one slides more when the eye moves, and that reads as depth.
  float deep = textureLod(uNoise, (at - slide * .75) * .22, lod).r, near = textureLod(uNoise, (at - slide * .30) * vec2(.30, .17) + deep * .22, lod).g;
  float cloud = smoothstep(.42, .72, deep), sheet = smoothstep(.45, .85, near) * smoothstep(.40, .75, deep);
  vec3 inside = mix(vec3(.006, .060, .110), vec3(.020, .235, .320), cloud) + vec3(.10, .30, .33) * sheet * .55;
  // Looked at from the side the way through the ice is short and pale. Looked into, it is long and dark.
  // Paint that is nearly black marks the thick middle of a plate: no light comes back from there.
  float light = dot(paint, vec3(.3, .5, .2)), thin = smoothstep(.012, .080, light); inside *= mix(vec3(.18, .30, .48), vec3(1.), thin);
  float side = (1. - straight) * mix(.72, 1., thin); inside = mix(inside, vec3(.26, .62, .70), side * side * .85);
  return mix(inside, paint, smoothstep(.16, .62, light));
}
/** Mirror light of the sky and the sun, for devices without a reflection picture. */
vec3 iceShine(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, float party) {
  vec3 r = reflect(-v, n); float f = 1. - clamp(dot(n, v), 0., 1.); f = .05 + .75 * f * f * f * f;
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; spot *= spot; spot *= spot;
  return skyLight(r, up, party) * f * 1.6 + sunColor * (spot * .55);
}`,y=`?v=1bbaf27e`,b=e=>`./${e}${y}`,x=e=>({names:[`rocket${e}`],hero:!0,look:{rim:.8},glow:[1.7,1.7]}),S={rocket1:x(1),rocket2:x(2),rocket3:x(3),rocket4:x(4),rocket5:x(5),village:{names:`house0.house1.house2.house0burned.house1burned.house2burned.lamp.fence.bridge.well.tree0.tree1.tree2.tree0far.tree1far.tree2far.bush0.bush1.rock0.rock1.rock2.rim0.rim1.rim2.flower0.flower1`.split(`.`),look:{rim:.25,snow:.95,thin:.5},glow:[.3,2.6],village:!0},ice:{names:`cabin0.cabin1.cabin2.cabin0burned.cabin1burned.cabin2burned.icehouse0.icelamp.sledge.fir0.fir1.fir0far.fir1far.crystal0.crystal1.crystal2.slab0.slab1.slab2.slab0far.slab1far.slab2far.drift0.geyser.waterfall.icepillar0.icepillar1.block0.block1.block2.block3.spaceplant`.split(`.`),look:{rim:.25,snow:.6,thin:.5},glow:[1.5,2.6],village:!0,ice:!0},floats:{names:[`land0`,`land1`,`land2`,`wheel`,`star`,`ornament0`,`ornament1`,`ornament2`,`present0`,`present1`,`present2`,`racecar`,`icechunk`,`shell0`,`shell1`,`shell2`,`sprinkle`],look:{rim:.6},hero:!0},red:{names:[`clay0`,`clay1`,`clay2`,`clay0burned`,`clay1burned`,`clay2burned`,`cactus0`,`cactus1`,`cactus0far`,`cactus1far`,`arch0`,`mesa0`,`mesa1`,`mesa2`,`spring`,`jar`,`chime`,`feather`,`rib`,`streetlamp`,`clock`,`comet`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0},green:{names:[`giftribbon`,`giftpaper`,`giftbox`,`giftmoss`,`teapot0`,`clover0`,`fern0`,`fernroll0`,`lantern0`],look:{rim:.3,snow:0,thin:.3},glow:[1.5,2.6],village:!0},sleeper:{names:[`sleeper`],look:{rim:.35,snow:0},glow:[1.8,2.6]},cast:{names:[`kid0`,`kid1`,`monster`],look:{rim:.5},glow:[2,2]}},C=new Map(Object.entries(S).flatMap(([e,t])=>t.names.map(t=>[t,e]))),w=new Map,T=new Map,E=new Map,D=new Map,O=e=>b(`models/${e}`);async function k(e,t){let n=new Set(e.map(e=>{let t=C.get(e);if(!t)throw Error(`No model named ${e}`);return t}));await Promise.all([...n].map(e=>{let n=D.get(e);return n||(n=V(e,t),D.set(e,n),n.catch(()=>D.delete(e))),n}))}function A(e){let n=B(e),r=T.get(n.pack),i=new l;if(i.name=e,!n.bones.length)return i.add(new t(n.geometry,r)),i;let o=new c(n.geometry,r),u=new Map;for(let e of n.bones){let t=new s;t.name=e.name,t.position.fromArray(e.pos),t.quaternion.set(e.rot[1],e.rot[2],e.rot[3],e.rot[0]);let n=e.parent?u.get(e.parent):o;e.parent&&(n.updateMatrixWorld(!0),new a().copy(n.matrixWorld).invert().multiply(new a().compose(t.position,t.quaternion,t.scale)).decompose(t.position,t.quaternion,t.scale)),n.add(t),t.updateMatrixWorld(!0),t.userData.rest={position:t.position.clone(),quaternion:t.quaternion.clone()},u.set(e.name,t)}return o.bind(new g([...u.values()])),o.boundingSphere=n.geometry.boundingSphere.clone(),o.boundingSphere.radius*=1.35,i.add(o),i}function j(e,t){let n=B(e);return[new r(n.geometry,T.get(n.pack),t)]}var M=e=>B(e).geometry,N=e=>T.get(B(e).pack),P=(e,t)=>G(B(e).pack,t);function F(e){for(let t of new Set(e.map(e=>C.get(e)))){for(let[e,n]of w)n.pack===t&&(n.geometry.dispose(),w.delete(e));let e=T.get(t);e?.map?.dispose(),e?.normalMap?.dispose(),e?.dispose(),T.delete(t),E.delete(t),D.delete(t)}}function I(e,t){for(let n=1;n<=3;n++){let r=e.getObjectByName(`leg${n}`),i=e.getObjectByName(`foot${n}`);if(!r||!i)return;r.quaternion.copy(r.userData.rest.quaternion),r.rotateX(.33*t),i.position.copy(i.userData.rest.position).addScaledVector(L.set(0,1,0).applyQuaternion(i.quaternion),.17*t)}}var L=new o;function R(e,t){for(let n=0;n<4;n++){let r=e.getObjectByName(`wheel${n}`);r&&(r.rotation.x=t)}}function z(e,t){for(let n of[`water`,`water2`])e.getObjectByName(n)?.scale.setX(Math.max(.001,t))}function B(e){let t=w.get(e);if(!t)throw Error(`Model ${e} is not loaded`);return t}async function V(e,t){S[e];let n=t===`low`?`-s`:``,[r,i,a]=await Promise.all([fetch(O(`${e}.bin`)).then(H),U(`${e}-color${n}.webp`,t),U(`${e}-relief${n}.webp`,t)]);i.colorSpace=f,W(r,e),E.set(e,{tier:t,color:i,relief:a}),T.set(e,G(e))}async function H(e){if(!e.ok||!e.body)throw Error(`${e.url} ${e.status}`);return new Response(e.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()}async function U(t,n){let r=await fetch(O(t));if(!r.ok)throw Error(`${r.url} ${r.status}`);let a=new d(await createImageBitmap(await r.blob(),{premultiplyAlpha:`none`,colorSpaceConversion:`none`}));return a.flipY=!1,a.magFilter=e,a.minFilter=i,a.anisotropy=n===`high`?8:n===`mid`?4:2,a.needsUpdate=!0,a}function W(e,t){let n=new DataView(e).getUint32(0,!0),r=new Uint8Array(e),i=JSON.parse(new TextDecoder().decode(r.subarray(4,4+n))),a=4+n,o=e=>{let t=new Uint16Array(e);for(let n=0,i=0;n<e;n++){let o=r[a+n]|r[a+e+n]<<8;i=i+(o>>>1^-(o&1))&65535,t[n]=i}return a+=e*2,t},s=e=>{let t=new Uint8Array(e);for(let n=0,i=0;n<e;n++)i=i+r[a+n]&255,t[n]=i;return a+=e,t};for(let e of i.meshes){let n=e.verts,r=new u,i=new Float32Array(n*3),a=new Float32Array(n*2),c=new Int8Array(n*4),l=new Uint8Array(n*4);for(let t=0;t<3;t++){let r=o(n),a=(e.max[t]-e.min[t])/65535;for(let o=0;o<n;o++)i[o*3+t]=e.min[t]+r[o]*a}for(let e=0;e<2;e++){let t=o(n);for(let r=0;r<n;r++)a[r*2+e]=t[r]/65535}for(let e=0;e<3;e++){let t=s(n);for(let r=0;r<n;r++)c[r*4+e]=t[r]}for(let e=0;e<4;e++){let t=s(n);for(let r=0;r<n;r++)l[r*4+e]=t[r]}let d=s(n);if(r.setAttribute(`position`,new p(i,3)),r.setAttribute(`normal`,new p(c,4,!0)),r.setAttribute(`uv`,new p(a,2)),r.setAttribute(`aFlag`,new p(l,4,!0)),e.bones.length){let e=new Uint8Array(n*4),t=new Uint8Array(n*4);for(let r=0;r<n;r++)e[r*4]=d[r],t[r*4]=255;r.setAttribute(`skinIndex`,new p(e,4)),r.setAttribute(`skinWeight`,new p(t,4,!0))}r.setIndex(new p(o(e.tris*3),1)),r.computeBoundingBox(),r.computeBoundingSphere(),w.set(e.name,{geometry:r,bones:e.bones,pack:t})}}function G(e,t){let r=S[e],{tier:i,color:a,relief:o}=E.get(e),s=r.hero||i!==`low`,c=s?new n({map:a,normalMap:o}):new m({map:a,normalMap:o});c.name=e;let l={value:new _(...r.glow??[1,1])};return c.userData.glow=l,h(c,{...r.look,extra:{name:`model ${s} ${r.village??!1} ${r.ice??!1} ${t?.name??``}`,change(e){e.uniforms.uGlow=l,e.vertexShader=e.vertexShader.replace(`void main() {`,`attribute vec4 aFlag; varying vec4 vFlag;
void main() {
 vFlag = aFlag;`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`).replace(`#include <map_fragment>`,`vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(1. - tex.a, .05, 1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor = vFlag.x;`).replace(`#include <emissivemap_fragment>`,`
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`),r.village&&function(e){e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
    if (aFlag.w > .75) {
      vec3 place = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        place += instanceMatrix[3].xyz;
      #endif
      float phase = dot(place, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
      transformed.xz += .02 * h * vec2(sin(uTime * 1.2 + phase), .6 * sin(uTime * 1.6 + phase * 1.3));
      transformed += .012 * sin(uTime * 3.1 + phase + transformed.yzx * 9.);
    }
    #include <project_vertex>`),e.fragmentShader=e.fragmentShader.replace(`uFinish.y * (`,`uFinish.y * step(.75, vFlag.w) * (`).replace(`float lamp = vFlag.y;`,`float lamp = vFlag.y;
      if (vFlag.w > .25 && vFlag.w < .75) {
        vec4 n = texture2D(uNoise, vMapUv * 5.);
        diffuseColor.rgb = mix(diffuseColor.rgb * .55, vec3(.018, .015, .02), smoothstep(.25, .6, n.r * .7 + n.g * .4));
        lamp = 0.;
      }`).replace(`directLight.direction = normalize(`,`
      #ifdef STANDARD
        material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        material.specularColor *= .3; material.specularColorBlended = mix(material.specularColor, material.specularColorBlended, metalnessFactor);
      #endif
      directLight.direction = normalize(`)}(e),r.ice&&function(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${v}
void main() {`).replace(`float lamp = vFlag.y;`,`float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);`).replace(`directLight.direction = normalize(`,`
      if (ice > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn;
        icy = iceColor(diffuseColor.rgb, wN, wV, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        material.diffuseColor = icy;
        // Sun that comes through from behind, and light that wanders around inside.
        float through = max(dot(wV, -vSun), 0.);
        reflectedLight.directDiffuse += icy * (vSunC * (.05 + .30 * through * through) + skyLight(-wV, wUp, vParty) * .45);
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * vec3(1., .36, .07) * (.25 + .75 * clamp(dot(wN, wV), 0., 1.)) * 1.5 * clamp((diffuseColor.r - diffuseColor.b) * 1.6, 0., 1.);
        #ifdef STANDARD
          material.diffuseContribution = icy; material.specularColor = material.specularColorBlended = vec3(.06);
        #else
          reflectedLight.directDiffuse += iceShine(wN, wV, wUp, vSun, vSunC, vParty);
        #endif
      } else {
        // Painted snow gets the tones of the snow on the ground: less white, and turquoise where the light leaves it.
        vec3 d = material.diffuseColor; float white = smoothstep(.42, .62, min(d.r, min(d.g, d.b))), turn = dot(wN, vSun);
        material.diffuseColor = mix(d, d * vec3(.70, .75, .80), white); reflectedLight.directDiffuse += white * vec3(.02, .10, .13) * vSunC.g * .22 * smoothstep(.55, .0, abs(turn - .05));
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor * (1. - metalnessFactor);
        #endif
      }
      directLight.direction = normalize(`)}(e),t?.change(e)}}}),c}export{M as a,N as c,R as d,b as f,I as i,A as l,P as n,j as o,F as r,k as s,S as t,z as u};