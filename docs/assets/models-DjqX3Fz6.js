import{G as e,H as t,J as n,K as r,M as i,R as a,V as o,Y as s,bt as c,d as l,dt as u,ft as d,ht as f,m as p,p as m,r as ee,st as h,xt as g}from"./shade-PWXSN_0o.js";var te=`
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
}`,ne=`?v=7bc0ef78`,_=e=>`./${e}${ne}`,v={uBreath:{value:0},uDrift:{value:0},uNose:{value:new g(0,0,1)}},y=`
uniform float uBreath, uDrift; uniform vec3 uNose;
/** The way of the air when it breathes out, along the ground at the direction u. */
vec3 awayAt(vec3 u) { return normalize(u - uNose * dot(u, uNose) * 1.0001 + 1e-5); }`,b=`
${y}
float driftAt(vec3 u, float lod) {
  vec3 e = normalize(cross(vec3(.02, 1., .01), uNose)), f = cross(uNose, e); float far = acos(clamp(dot(u, uNose), -1., 1.)), a = atan(dot(u, f), dot(u, e)) * .1591549;
  vec4 n = textureLod(uNoise, vec2(a * 5. + sin(far * 5.) * .06, far * .42 - uDrift * .035), lod); return smoothstep(.46, .80, n.r * .55 + n.g * .5) * sin(far);
}`,x=9;function S(e,t,n){let r=e.breath??0;v.uBreath.value=r,v.uDrift.value=(v.uDrift.value+(r*x*(n?.4:1)+.8)*t)%1e4}var C=e=>({names:[`rocket${e}`],hero:!0,look:{rim:.8},glow:[1.7,1.7]}),w={rocket1:C(1),rocket2:C(2),rocket3:C(3),rocket4:C(4),rocket5:C(5),village:{names:`house0.house1.house2.house0burned.house1burned.house2burned.lamp.fence.bridge.well.tree0.tree1.tree2.tree0far.tree1far.tree2far.bush0.bush1.rock0.rock1.rock2.rim0.rim1.rim2.flower0.flower1`.split(`.`),look:{rim:.25,snow:.95,thin:.5},glow:[.3,2.6],village:!0},ice:{names:`cabin0.cabin1.cabin2.cabin0burned.cabin1burned.cabin2burned.icehouse0.icelamp.sledge.fir0.fir1.fir0far.fir1far.crystal0.crystal1.crystal2.slab0.slab1.slab2.slab0far.slab1far.slab2far.drift0.geyser.waterfall.icepillar0.icepillar1.block0.block1.block2.block3.spaceplant`.split(`.`),look:{rim:.25,snow:.6,thin:.5},glow:[1.5,2.6],village:!0,ice:!0},floats:{names:[`land0`,`land1`,`land2`,`wheel`,`star`,`ornament0`,`ornament1`,`ornament2`,`present0`,`present1`,`present2`,`racecar`,`icechunk`,`shell0`,`shell1`,`shell2`,`sprinkle`],look:{rim:.6},hero:!0},red:{names:[`clay0`,`clay1`,`clay2`,`clay0burned`,`clay1burned`,`clay2burned`,`cactus0`,`cactus1`,`cactus0far`,`cactus1far`,`arch0`,`mesa0`,`mesa1`,`mesa2`,`spring`,`jar`,`chime`,`feather`,`rib`,`streetlamp`,`clock`,`comet`,`drop`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,breath:!0},green:{names:`giftribbon.giftknot.giftpaper.giftbox.giftgate.giftmoss.teapot0.gourd0.gourd1.teapot0burned.gourd0burned.gourd1burned.clover0.clover1.clover0far.clover1far.fern0.fern0far.fernroll0.toadstool0.toadstool0far.lantern0.lantern0far.mossrock0.mossrock1.mossrock2.ribbonpath.ribbonpathburned.leafhat`.split(`.`),look:{rim:.3,snow:0,thin:.3},glow:[1.5,2.6],village:!0,light:!0,swaps:`awake`},orange:{names:`town0.town1.town2.town3.town0burned.town1burned.town2burned.town3burned.town0far.town1far.town2far.town3far.clocktower.stairs.skybridge.skybridgefar.bay.curtainL.curtainR.burnedL.burnedR.cat.bather.baker.stall.stallfar.lamppost.lamppostfar.washline.washlinefar.apple.landbite`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[2.1,3],village:!0,paint:!0},attic:{names:[`storey0`,`storey1`,`atticbay`,`atticfloor`,`atticwall`,`horse`,`bear`,`blocks`,`toydrum`,`spintop`,`chest`,`hanglamp`],look:{rim:.35,snow:0,thin:.35},glow:[2.1,3],village:!0,paint:!0},workshop:{names:[`dollhouse`,`jackbox`,`boxstack`,`toyspring`,`papertree`,`clockwheel`],look:{rim:.35,snow:0},glow:[1.6,2.2],village:!0,swaps:`asleep`},sleeper:{names:[`sleeper`],look:{rim:.35,snow:0},glow:[1.8,2.6]},cast:{names:[`kid0`,`kid1`,`monster`],look:{rim:.5},glow:[2,2]}},T=new Map(Object.entries(w).flatMap(([e,t])=>t.names.map(t=>[t,e]))),E=new Map,D=new Map,O=new Map,k=new Map,A=new Map,j=e=>_(`models/${e}`);async function M(e,t){let n=new Set(e.map(e=>{let t=T.get(e);if(!t)throw Error(`No model named ${e}`);return t}));await Promise.all([...n].map(e=>{let n=k.get(e);return n||(n=q(e,t),k.set(e,n),n.catch(()=>k.delete(e))),n}))}function re(t){let n=K(t),a=D.get(n.pack),o=new i;if(o.name=t,!n.bones.length)return o.add(new r(n.geometry,a)),o;let s=new d(n.geometry,a),c=new Map;for(let t of n.bones){let n=new l;n.name=t.name,n.position.fromArray(t.pos),n.quaternion.set(t.rot[1],t.rot[2],t.rot[3],t.rot[0]);let r=t.parent?c.get(t.parent):s;t.parent&&(r.updateMatrixWorld(!0),new e().copy(r.matrixWorld).invert().multiply(new e().compose(n.position,n.quaternion,n.scale)).decompose(n.position,n.quaternion,n.scale)),r.add(n),n.updateMatrixWorld(!0),n.userData.rest={position:n.position.clone(),quaternion:n.quaternion.clone()},c.set(t.name,n)}return s.bind(new u([...c.values()])),s.boundingSphere=n.geometry.boundingSphere.clone(),s.boundingSphere.radius*=1.35,o.add(s),o}function ie(e,t){let n=K(e);return[new a(n.geometry,D.get(n.pack),t)]}var N=e=>K(e).geometry,P=e=>D.get(K(e).pack),F=(e,t)=>$(K(e).pack,t);function I(e){for(let t of new Set(e.map(e=>T.get(e)))){for(let[e,n]of E)n.pack===t&&(n.geometry.dispose(),E.delete(e));let e=D.get(t);e?.map?.dispose(),e?.normalMap?.dispose(),e?.dispose(),D.delete(t),O.delete(t),k.delete(t),A.get(t)?.ready?.forEach(e=>e.close()),A.delete(t)}}function L(e){for(let t of new Set(e.map(e=>T.get(e)))){let e=A.get(t),n=O.get(t);if(e?.awake&&n){e.awake=!1;for(let e of[n.color,n.relief])e.dispose(),e.image.close?.(),e.image=V(e===n.color),e.needsUpdate=!0}}}function R(e){return Promise.all([...new Set(e.map(e=>T.get(e)))].map(e=>{let t=A.get(e);return!t||t.awake||t.ready?null:t.next??=B(e,t).then(n=>{t.next=null,A.get(e)===t&&!t.awake?t.ready=n:n.forEach(e=>e.close())},()=>{t.next=null,t.awake=!0})}))}function z(e,t){let n=!0;for(let r of new Set(e.map(e=>T.get(e)))){let i=A.get(r),a=O.get(r);i&&!i.awake&&a&&(i.ready?([a.color,a.relief].forEach((e,n)=>{e.dispose(),e.image.close?.(),e.image=i.ready[n],e.needsUpdate=!0,t(e)}),i.ready=null,i.awake=!0):(n=!1,R(e)))}return n}var B=(e,t)=>Promise.all([X(t.files[0]),X(t.files[1],!!w[e].light&&t.tier===`mid`)]);function V(e){let t=new OffscreenCanvas(4,4),n=t.getContext(`2d`);return n.fillStyle=e?`#8a8070`:`#8080ff`,n.fillRect(0,0,4,4),t.transferToImageBitmap()}function H(e,t){for(let n=1;n<=3;n++){let r=e.getObjectByName(`leg${n}`),i=e.getObjectByName(`foot${n}`);if(!r||!i)return;r.quaternion.copy(r.userData.rest.quaternion),r.rotateX(.33*t),i.position.copy(i.userData.rest.position).addScaledVector(U.set(0,1,0).applyQuaternion(i.quaternion),.17*t)}}var U=new g;function W(e,t){for(let n=0;n<4;n++){let r=e.getObjectByName(`wheel${n}`);r&&(r.rotation.x=t)}}function G(e,t){for(let n of[`water`,`water2`])e.getObjectByName(n)?.scale.setX(Math.max(.001,t))}function K(e){let t=E.get(e);if(!t)throw Error(`Model ${e} is not loaded`);return t}async function q(e,t){let n=w[e],r=t===`low`?`-s`:``,i=[`${e}-color${r}.webp`,`${e}-relief${r}.webp`],[a,o,s]=n.swaps?await ae(e,i,t):await Promise.all([fetch(j(`${e}.bin`)).then(J),Z(i[0],t),Z(i[1],t,n.light&&t===`mid`)]);o.colorSpace=h,oe(a,e),O.set(e,{tier:t,color:o,relief:s}),D.set(e,$(e))}async function J(e){if(!e.ok||!e.body)throw Error(`${e.url} ${e.status}`);return new Response(e.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()}async function ae(e,t,n){let r=w[e].swaps===`awake`,[i,...a]=await Promise.all([fetch(j(`${e}.bin`)).then(J),...t.map(Y)]),o={files:a,tier:n,awake:r,next:null,ready:null};A.set(e,o);let[s,c]=r?await B(e,o):[V(!0),V(!1)];return[i,Q(s,n),Q(c,n)]}async function Y(e){let t=await fetch(j(e));if(!t.ok)throw Error(`${t.url} ${t.status}`);return t.blob()}async function X(e,t=!1){let n={premultiplyAlpha:`none`,colorSpaceConversion:`none`},r=await createImageBitmap(e,n);if(t){let e=r;r=await createImageBitmap(e,{...n,resizeWidth:e.width/2,resizeHeight:e.height/2,resizeQuality:`high`}),e.close()}return r}var Z=async(e,t,n=!1)=>Q(await X(await Y(e),n),t);function Q(e,n){let r=new f(e);return r.flipY=!1,r.magFilter=o,r.minFilter=t,r.anisotropy=n===`high`?8:n===`mid`?4:2,r.needsUpdate=!0,r}function oe(e,t){let n=new DataView(e).getUint32(0,!0),r=new Uint8Array(e),i=JSON.parse(new TextDecoder().decode(r.subarray(4,4+n))),a=4+n,o=e=>{let t=new Uint16Array(e);for(let n=0,i=0;n<e;n++){let o=r[a+n]|r[a+e+n]<<8;i=i+(o>>>1^-(o&1))&65535,t[n]=i}return a+=e*2,t},s=e=>{let t=new Uint8Array(e);for(let n=0,i=0;n<e;n++)i=i+r[a+n]&255,t[n]=i;return a+=e,t};for(let e of i.meshes){let n=e.verts,r=new p,i=new Float32Array(n*3),a=new Float32Array(n*2),c=new Int8Array(n*4),l=new Uint8Array(n*4);for(let t=0;t<3;t++){let r=o(n),a=(e.max[t]-e.min[t])/65535;for(let o=0;o<n;o++)i[o*3+t]=e.min[t]+r[o]*a}for(let e=0;e<2;e++){let t=o(n);for(let r=0;r<n;r++)a[r*2+e]=t[r]/65535}for(let e=0;e<3;e++){let t=s(n);for(let r=0;r<n;r++)c[r*4+e]=t[r]}for(let e=0;e<4;e++){let t=s(n);for(let r=0;r<n;r++)l[r*4+e]=t[r]}let u=s(n);if(r.setAttribute(`position`,new m(i,3)),r.setAttribute(`normal`,new m(c,4,!0)),r.setAttribute(`uv`,new m(a,2)),r.setAttribute(`aFlag`,new m(l,4,!0)),e.bones.length){let e=new Uint8Array(n*4),t=new Uint8Array(n*4);for(let r=0;r<n;r++)e[r*4]=u[r],t[r*4]=255;r.setAttribute(`skinIndex`,new m(e,4)),r.setAttribute(`skinWeight`,new m(t,4,!0))}r.setIndex(new m(o(e.tris*3),1)),r.computeBoundingBox(),r.computeBoundingSphere(),E.set(e.name,{geometry:r,bones:e.bones,pack:t})}}function $(e,t){let r=w[e],{tier:i,color:a,relief:o}=O.get(e),l=r.hero||i!==`low`,u=l?new s({map:a,normalMap:o}):new n({map:a,normalMap:o});u.name=e;let d={value:new c(...r.glow??[1,1])};return u.userData.glow=d,ee(u,{...r.look,extra:{name:`model ${l} ${r.village??!1} ${r.ice??!1}${r.breath?` breath`:``}${r.paint?` paint`:``} ${t?.name??``}`,change(e){e.uniforms.uGlow=d,e.vertexShader=e.vertexShader.replace(`void main() {`,`attribute vec4 aFlag; varying vec4 vFlag;
void main() {
 vFlag = aFlag;`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`).replace(`#include <map_fragment>`,`vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(1. - tex.a, .05, 1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor = vFlag.x;`).replace(`#include <emissivemap_fragment>`,`
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`),r.village&&se(e,!!r.breath),r.paint&&function(e){e.fragmentShader=e.fragmentShader.replace(`#include <color_fragment>`,`
      float paint = step(.1, vFlag.w) * step(vFlag.w, .6), spill = paint * step(vFlag.w, .25) * step(vFlag.y, .02) * smoothstep(.12, .75, tex.r - tex.b);
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, paint);
      #endif`).replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += vec3(1., .40, .09) * (spill * .30 * mix(uGlow.x, uGlow.y, vParty));`)}(e),r.ice&&function(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${te}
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
      directLight.direction = normalize(`)}(e),t?.change(e)}}}),u}function se(e,t){t&&(Object.assign(e.uniforms,v),e.vertexShader=e.vertexShader.replace(`void main() {`,`${y}
void main() {`)),e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
    if (aFlag.w > .75) {
      vec3 place = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        place += instanceMatrix[3].xyz;
      #endif
      float phase = dot(place, vec3(.7, .9, .5)), h = max(transformed.y, 0.);
      transformed.xz += .02 * h * vec2(sin(uTime * 1.2 + phase), .6 * sin(uTime * 1.6 + phase * 1.3));
      transformed += .012 * sin(uTime * 3.1 + phase + transformed.yzx * 9.);${t?`
      // Cloth leans away from the breath and flaps in it.
      #ifdef USE_INSTANCING
        transformed += (awayAt(normalize(place)) * mat3(instanceMatrix)) * h * (.045 * uBreath + .022 * abs(uBreath) * sin(uTime * 11. + transformed.y * 5. + transformed.x * 4. + phase));
      #endif`:``}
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
      directLight.direction = normalize(`)}export{v as _,N as a,P as c,G as d,W as f,b as g,y as h,H as i,re as l,z as m,F as n,ie as o,R as p,I as r,M as s,w as t,L as u,S as v,_ as y};