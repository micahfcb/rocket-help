import{$ as e,Et as t,It as n,Lt as r,Rt as i,S as a,St as o,T as s,Tt as c,W as l,X as u,bt as d,et as ee,f,i as p,it as m,k as h,kt as g,l as te,ot as ne,r as _,rt as v,s as re,st as ie,t as y,w as b}from"./shade-Dmeh24a7.js";var x=`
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
}`,ae=`?v=435f38ca`,S=e=>`./${e}${ae}`,oe=e=>new Promise(t=>setTimeout(t,e));async function C(e,t=500){for(let n=1;;n++){let r=0,i=new AbortController,a=setTimeout(()=>i.abort(),6e4);try{let t=await fetch(e,{signal:i.signal});if(r=t.status,t.ok)return new Response(await t.arrayBuffer(),{headers:{"content-type":t.headers.get(`content-type`)??``}})}catch{r=0}finally{clearTimeout(a)}if(r>=400&&r<500&&r!==408&&r!==429&&n>=3)throw Error(`${e} ${r}`);await oe(Math.min(t*2**(n-1),t*10))}}var w={uLamps:{value:null},uLampOn:{value:0}},T=`
uniform samplerCube uLamps; uniform float uLampOn; varying float vLamp;
/** high: metres over the street. */
float lampAt(vec3 p, vec3 n, float high) { if (uLampOn < .5 || uGlobe < .5) return 0.; vec3 u = normalize(p), side = n - u * dot(n, u); return textureLod(uLamps, normalize(p / 16. + side * .055), 3.).a * exp(-high * high * .16) * (.55 + .45 * clamp(dot(n, u) + .6, 0., 1.)); }`,E=`vec3(2.9, 1.42, .44)`,D={value:new i},O=`
  if (uSeaHero.w > .5) { vec3 eye = (viewMatrix * vec4(uSeaHero.xyz, 1.)).xyz, here = -vViewPosition; float far = length(eye), along = dot(here, eye) / far, off = length(here - eye * along / far), hole = smoothstep(far - .8, far - 2., along) * (1. - smoothstep(1.0, 2.1, off * far / max(along, 1.))); if (hole > .04 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }`,se=`
vec4 paneSky(vec3 n, vec3 v, vec3 up, vec3 sun, vec3 sunColor, vec2 at, float dist) {
  // Old glass is a little wavy. Far away the waves are too small to see.
  vec4 wave = textureLod(uNoise, at * .11, clamp(log2(dist * .3), 1., 5.)); n = normalize(n + (vec3(wave.r, wave.g, wave.b) - .5) * .16);
  float nv = clamp(dot(n, v), 0., 1.), f = 1. - nv, much = .13 + .77 * f * f * f; vec3 r = reflect(-v, n); float h = dot(r, up);
  vec3 sky = mix(vec3(.55, .82, .98), vec3(.045, .22, .78), smoothstep(.0, .75, h)); vec3 side = r - up * h;
  float cloud = textureLod(uNoise, (side.xz + side.yx * .4) / (max(h, 0.) + .35) * .16, 2.).r; sky = mix(sky, vec3(1.05, 1.08, 1.1), smoothstep(.50, .66, cloud) * smoothstep(.0, .3, h) * .85);
  sky = mix(vec3(.05, .10, .035), sky, smoothstep(-.12, .06, h));
  float spot = max(dot(r, sun), 0.); spot *= spot; spot *= spot; spot *= spot; float wide = spot; spot *= spot; spot *= spot; spot *= spot;
  return vec4(sky * much + sunColor * (spot * 1.1 + wide * .05), much);
}`;function ce(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;`,`varying vec4 vFlag; uniform vec2 uGlow;
${se}`).replace(`directLight.direction = normalize(`,`
      if (vFlag.z > .2 && vFlag.z < .45) {
        vec3 toEye = normalize(cameraPosition - vW); float glass = smoothstep(.68, .86, tex.a);
        vec4 pane = paneSky(wN, toEye, wUp, vSun, vSunC, vMapUv * 16., length(vViewPosition)) * glass;
        // Plants inside have light around them, also where the wall is in the shade.
        totalEmissiveRadiance += pane.rgb + diffuseColor.rgb * glass * (.22 * (1. - pane.a));
        material.diffuseColor *= 1. - pane.a;
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; material.specularColor = mix(material.specularColor, vec3(0.), glass); material.specularColorBlended = mix(material.specularColorBlended, vec3(0.), glass); material.specularF90 *= 1. - glass;
        #endif
      }
      directLight.direction = normalize(`)}var k=`
vec3 hallSky(vec3 d, vec3 sun, vec3 sunColor) {
  float h = max(d.y, 0.); vec3 sky = mix(vec3(.060, .235, .56), vec3(.018, .105, .46), smoothstep(.0, .7, h));
  float cloud = textureLod(uNoise, d.xz / (h + .35) * .14 + .3, 1.).r; sky = mix(sky, vec3(.40, .56, .78), smoothstep(.52, .70, cloud) * smoothstep(.06, .45, h) * .8);
  float spot = max(dot(d, sun), 0.); spot *= spot; spot *= spot; spot *= spot; spot *= spot; return sky + sunColor * (spot * .10 + spot * spot * spot * .5);
}`;function le(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;`,`varying vec4 vFlag; uniform vec2 uGlow;
${k}`).replace(`directLight.direction = normalize(`,`
      if (vFlag.z > .2 && vFlag.z < .45) {
        float open = smoothstep(.70, .90, tex.a); totalEmissiveRadiance += hallSky(normalize(vW - cameraPosition), vSun, vSunC) * open + diffuseColor.rgb * (.20 * (1. - open)); material.diffuseColor *= 1. - open;
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; material.specularColor *= 1. - open; material.specularColorBlended *= 1. - open; material.specularF90 *= 1. - open;
        #endif
      }
      directLight.direction = normalize(`)}var A=Math.PI/180,j={wall:13.9*Math.cos(15*A),eave:6.6,open:62*A,sides:12,heap:[0,-8],barrel:[-7,-1],floor:28.4},M=(e,t,n,i=0,a=1,o=0)=>({name:e,at:new v().makeRotationY(i*A).scale(new r(a,a,a)).setPosition(t,o,n)});function ue(e,t,n=new v){let r=(30*e+15)*A;return n.makeRotationY(r).multiply(de.makeRotationX(j.open*t)).setPosition(Math.sin(r)*j.wall,j.eave,Math.cos(r)*j.wall)}var de=new v;function et(){let[e,t]=j.barrel,n=[];for(let e=0;e<12;e++)n.push(M(e>3&&e<8?`hallwall0`:`hallwall1`,0,0,30*e+15),M(`hallcolumn`,0,0,30*e)),e%2==0&&e!==6&&n.push(M(`hangpot${e/2%2}`,Math.sin(30*e*A)*11.8,Math.cos(30*e*A)*11.8,40*e,1,5.55));n.push(M(`heap`,...j.heap),M(`tomatorack`,9.3,-2,-40),M(`pottingtable`,9.9,2.6,-80),M(`potstack`,-9.6,-3.6,35),M(`rainbarrel`,e,t,25),M(`barrelwater`,e,t),M(`waterrun`,e,t),M(`waterstream`,e,t),M(`wheelbarrow`,6.6,-.9,150),M(`can`,-8.3,.7,70));for(let[e,t,r]of[[-3.4,-2.6,0],[4.6,-1.9,70],[-8.4,5.2,140],[8.2,6.6,200],[1.4,9.6,260],[-4.6,8.8,320]])n.push(M(`leafscatter`,e,t,r));return n}function N(e){e.flipY=!1,e.needsUpdate=!0;let t=new o({uniforms:{...p,uFloor:{value:e},uOpen:{value:0},uBarrel:{value:new n(...j.barrel)}},dithering:!0,vertexShader:`varying vec3 vW; varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = position.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`#define SHADE_FRAGMENT
      #include <common>
      #include <dithering_pars_fragment>
      ${y} ${k} varying vec3 vW; varying vec2 vP; uniform sampler2D uFloor; uniform float uOpen; uniform vec2 uBarrel;
      void main() {
        vec3 on = texture2D(uFloor, vP / ${j.floor.toFixed(1)} + .5).rgb, up = vec3(0., 1., 0.), v = normalize(cameraPosition - vW); vec4 n = texture2D(uNoise, vP * .17), fine = texture2D(uNoise, vP * .71 + .4);
        // Tiles of 1.1 m, laid across. Each has its own tone, but all are near to each other: the floor is calm.
        vec2 t = mat2(.7071, -.7071, .7071, .7071) * vP / 1.1, id = floor(t), q = abs(fract(t) - .5); float edge = .5 - max(q.x, q.y), wide = length(fwidth(t)), tone = shHash(vec3(id, 5.));
        float joint = (1. - smoothstep(.016, .016 + max(wide, .02), edge)) * smoothstep(.5, .12, wide), worn = smoothstep(.10, .0, edge) * .5;
        vec3 c = mix(vec3(.43, .185, .078), vec3(.54, .255, .115), tone); c = mix(c, vec3(.60, .33, .165), smoothstep(.45, .75, n.r) * .5); c *= .88 + .24 * fine.g; c *= 1. - .16 * worn; c = mix(c, vec3(.17, .080, .042), joint * .5);
        float earth = smoothstep(.34, .66, on.g + (fine.g - .5) * .7 + (n.g - .5) * .3); c = mix(c, mix(vec3(.075, .036, .018), vec3(.155, .080, .040), fine.r), earth);
        float pool = length(vP - uBarrel - vec2(.35, .75)) + (n.r - .5) * 2.4 + (n.g - .5) * .6, wet = smoothstep(2.5, 1.6, pool), water = smoothstep(1.55, 1.05, pool); c *= 1. - .48 * wet;
        float sun = mix(.26 + .74 * on.r, smoothstep(.45, .9, on.b), uOpen * .85); vec3 light = uSunColor * (uSun.y * sun * RECIPROCAL_PI) + skyLight(up, up, 0.) * (.30 + .52 * on.b); c = c * light + c * spotLight(vW, up);
        // Water on the tiles mirrors the blue roof, and rings run out from the drops.
        float far = length(vP - uBarrel - vec2(.35, 1.0)), ring = sin(far * 17. - uTime * 5.) * smoothstep(1.4, .1, far) * water; vec3 m = reflect(-v, normalize(up + vec3((n.r - .5) * .10 + ring * .10, 0., (n.g - .5) * .10 + ring * .06))); float f = 1. - max(v.y, 0.); f = .10 + .90 * f * f * f;
        c = mix(c, hallSky(m, uSun, uSunColor) * vec3(.6, 1.35, 1.2) + vec3(.01, .16, .18), clamp(f * wet, 0., .2) + water * (.22 + .5 * f)); c += vec3(.55, .8, .9) * max(ring, 0.) * .5;
        gl_FragColor = vec4(shadeFinish(c, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`}),r=new m(new h(12.9,36).rotateX(-Math.PI/2),t);return r.name=`hallfloor`,r.renderOrder=1,r}var P=e=>({names:[`rocket${e}`],hero:!0,look:{rim:.8},glow:[1.7,1.7]}),F={rocket1:P(1),rocket2:P(2),rocket3:P(3),rocket4:P(4),rocket5:P(5),village:{names:`house0.house1.house2.house0burned.house1burned.house2burned.lamp.fence.bridge.well.tree0.tree1.tree2.tree0far.tree1far.tree2far.bush0.bush1.rock0.rock1.rock2.rim0.rim1.rim2.flower0.flower1`.split(`.`),look:{rim:.25,snow:.95,thin:.5},glow:[.3,2.6],village:!0},ice:{names:`cabin0.cabin1.cabin2.cabin0burned.cabin1burned.cabin2burned.icehouse0.icelamp.sledge.fir0.fir1.fir0far.fir1far.crystal0.crystal1.crystal2.slab0.slab1.slab2.slab0far.slab1far.slab2far.drift0.geyser.waterfall.icepillar0.icepillar1.block0.block1.block2.block3.spaceplant`.split(`.`),look:{rim:.25,snow:.6,thin:.5},glow:[1.5,2.6],village:!0,ice:!0},floats:{names:[`land0`,`land1`,`land2`,`wheel`,`star`,`ornament0`,`ornament1`,`ornament2`,`present0`,`present1`,`present2`,`racecar`,`icechunk`,`shell0`,`shell1`,`shell2`,`sprinkle`],look:{rim:.6},hero:!0},red:{names:[`clay0`,`clay1`,`clay2`,`clay0burned`,`clay1burned`,`clay2burned`,`cactus0`,`cactus1`,`cactus0far`,`cactus1far`,`arch0`,`mesa0`,`mesa1`,`mesa2`,`spring`,`jar`,`chime`,`feather`,`rib`,`streetlamp`,`clock`,`comet`,`drop`],look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,breath:!0},green:{names:`giftribbon.giftknot.giftpaper.giftbox.giftgate.giftmoss.teapot0.gourd0.gourd1.teapot0burned.gourd0burned.gourd1burned.clover0.clover1.clover0far.clover1far.fern0.fern0far.fernroll0.toadstool0.toadstool0far.lantern0.lantern0far.mossrock0.mossrock1.mossrock2.ribbonpath.ribbonpathburned.leafhat`.split(`.`),look:{rim:.3,snow:0,thin:.3},glow:[1.5,2.6],village:!0,light:!0,swaps:`awake`},orange:{names:`town0.town1.town2.town3.town0burned.town1burned.town2burned.town3burned.town0far.town1far.town2far.town3far.clocktower.stairs.skybridge.skybridgefar.bay.curtainL.curtainR.burnedL.burnedR.cat.bather.baker.stall.stallfar.lamppost.lamppostfar.washline.washlinefar.apple.landbite`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.25,2.6],village:!0,paint:!0,swaps:`awake`},honey:{names:`hive0.hive1.hive2.hive0burned.hive1burned.hive2burned.hive0far.hive1far.hive2far.combhill.comb0.comb1.lid.lidhot.lidopen.drip.driphot.bee.beefly.beeyawn.beefar.lampflower0.lampflower1.lampflower0far.cellfloor0.cellfloor1.cellfloor2.cellfloor0far.cellfloor1far.cellfloor2far.dewdrop.landwax`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.8,2.8],village:!0,honey:!0,light:!0,swaps:`awake`},honeycomb:{names:[`domewall0`,`domewall1`,`domecrown`,`domefloor0`,`domefloor1`,`waxcone`,`waxicicle`,`hangcomb0`,`hangcomb1`,`honeydrop`,`splash`,`cradle`,`honeypot`,`domegate`],look:{rim:.3,snow:0},glow:[1.6,2.6],village:!0,honey:!0,light:!0,swaps:`asleep`},sea:{names:`lighthouse.lighthousefar.sealamp.isle0.isle1.isle2.stilt0.stilt1.stilt2.stilt0burned.stilt1burned.stilt2burned.stilt0far.stilt1far.stilt2far.ferry.ferryfar.pier.boat0.boat1.boat0far.boat1far.barge.buoy.buoylit.sealantern0.sealantern1.sealantern2.cord.post.net.searock0.searock1.gull.gullfly.fish.paperboat.parasol.parasolhat0.parasolhat1`.split(`.`),look:{rim:.35,snow:0,thin:.35},glow:[1.5,2.6],village:!0,fill:[.3,.23,.19],hole:!0,light:!0,swaps:`awake`},seadeck:{names:[`deckship`,`decklantern0`,`decklantern1`,`decklantern2`],look:{rim:.35,snow:0},glow:[1.5,2.6],village:!0,fill:[.3,.23,.19],light:!0,swaps:`asleep`},autumn:{names:`mill.millfar.mill-cap.mill-sail.gallery.barrel.mush0.mush1.mush2.mush0burned.mush1burned.mush2burned.mush0far.mush1far.mush2far.tall0.tall1.tall2.tall0far.tall1far.tall2far.pile0.pile1.pile2.plank.lantern.rake.basket.kite.hedgehog.snail.puffball`.split(`.`),look:{rim:.35,snow:0,thin:.45},glow:[1.5,2.6],village:!0,fill:[.2,.16,.13],hole:!0,cut:!0,light:!0,swaps:`awake`,lowFar:[`tall0`,`tall1`,`tall2`]},farm:{names:`greenhouse.greenhousefar.pumpkin0.pumpkin1.pumpkin2.pumpkin0far.pumpkin1far.pumpkin2far.cabbage0.cabbage0far.cabbage1.corn.cornfar.beans.beansfar.hole.carrot.mole.hump.heap.rainbarrel.sprout.bed.scarecrow.can.wheelbarrow.gardenfence`.split(`.`),look:{rim:.35,snow:0,thin:.55},glow:[1.5,2.6],village:!0,fill:[.1,.12,.13],hole:!0,cut:!0,panes:!0,light:!0,swaps:`awake`},glasshall:{names:[`hallwall0`,`hallwall1`,`hallcolumn`,`hallpetal`,`hangpot0`,`hangpot1`,`potstack`,`tomatorack`,`pottingtable`,`waterrun`,`waterstream`,`barrelwater`,`tapdrop`,`leafscatter`],look:{rim:.3,snow:0,thin:.45},glow:[1.5,2.6],village:!0,fill:[.1,.12,.13],hole:!0,cut:!0,panes:`inside`,light:!0,swaps:`asleep`},tree:{names:[`branch0`,`branch1`,`branch2`,`top`,`topstar`,`home0`,`mirror`,`ball`,`cap`,`garlandlamp`],look:{rim:.35,snow:0,thin:.4},glow:[2.2,3],village:!0,fill:[.12,.08,.12],hole:!0,cut:!0,lit:!0,light:!0,swaps:`awake`},race:{names:`looping.pit.pit-gate.garage0.bow.signal.signal-red.signal-green.signal-hand.car.racewheel.carno0.carno1.carno2.racer.racer-arm.tanker.tanker-lid.garage1.stand.racerfar.racerock0.racerock1.racerock2.flags.cactus.pump.mechanic.cone.tyres.racebridge.loopingfar.pitfar.garage0far.garage1far.standfar.carfar.tankerfar`.split(`.`),look:{rim:.35,snow:0},glow:[1.5,2.6],village:!0,tint:!0,fill:[.13,.12,.12],hole:!0,cut:!0,light:!0,swaps:`awake`},attic:{names:[`storey0`,`storey1`,`atticbay`,`atticfloor`,`atticwall`,`horse`,`bear`,`blocks`,`toydrum`,`spintop`,`chest`,`hanglamp`],look:{rim:.35,snow:0,thin:.35},glow:[2.1,3],village:!0,paint:!0,swaps:`asleep`},workshop:{names:[`dollhouse`,`jackbox`,`boxstack`,`toyspring`,`papertree`,`clockwheel`],look:{rim:.35,snow:0},glow:[1.6,2.2],village:!0,light:!0,swaps:`asleep`},sleeper:{names:[`sleeper`],look:{rim:.35,snow:0},glow:[1.8,2.6]},cast:{names:[`kid0`,`kid1`,`monster`],look:{rim:.5},glow:[2,2]}},I=new Map(Object.entries(F).flatMap(([e,t])=>t.names.map(t=>[t,e]))),L=new Map,R=new Map,z=new Map,B=new Map,V=new Map,H=e=>S(`models/${e}`);async function tt(e,t){let n=new Set(e.map(e=>{let t=I.get(e);if(!t)throw Error(`No model named ${e}`);return t}));await Promise.all([...n].map(e=>{let n=B.get(e);return n||(n=tn(e,t),B.set(e,n),n.catch(()=>B.delete(e))),n}))}function U(e){let n=q(e),r=R.get(n.pack),i=new l;if(i.name=e,!n.bones.length)return i.add(new m(n.geometry,r)),i;let o=new t(n.geometry,r),s=new Map;for(let e of n.bones){let t=new a;t.name=e.name,t.position.fromArray(e.pos),t.quaternion.set(e.rot[1],e.rot[2],e.rot[3],e.rot[0]);let n=e.parent?s.get(e.parent):o;e.parent&&(n.updateMatrixWorld(!0),new v().copy(n.matrixWorld).invert().multiply(new v().compose(t.position,t.quaternion,t.scale)).decompose(t.position,t.quaternion,t.scale)),n.add(t),t.updateMatrixWorld(!0),t.userData.rest={position:t.position.clone(),quaternion:t.quaternion.clone()},s.set(e.name,t)}return o.bind(new c([...s.values()])),o.boundingSphere=n.geometry.boundingSphere.clone(),o.boundingSphere.radius*=1.35,i.add(o),i}function nt(e,t){let n=q(e);return[new u(n.geometry,R.get(n.pack),t)]}var rt=e=>q(e).geometry,it=e=>R.get(q(e).pack),at=(e,t)=>$(q(e).pack,t);function ot(e){for(let t of new Set(e.map(e=>I.get(e)))){for(let[e,n]of L)n.pack===t&&(n.geometry.dispose(),L.delete(e));let e=R.get(t);e?.map?.dispose(),e?.normalMap?.dispose(),e?.dispose(),R.delete(t),z.delete(t),B.delete(t),V.get(t)?.ready?.forEach(e=>e.close()),V.delete(t)}}function st(e){for(let t of new Set(e.map(e=>I.get(e)))){let e=V.get(t),n=z.get(t);if(e?.awake&&n){e.awake=!1;for(let e of[n.color,n.relief])e.dispose(),e.image.close?.(),e.image=K(e===n.color),e.needsUpdate=!0}}}function W(e){return Promise.all([...new Set(e.map(e=>I.get(e)))].map(e=>{let t=V.get(e);return!t||t.awake||t.ready?null:t.next??=G(e,t).then(n=>{t.next=null,V.get(e)===t&&!t.awake?t.ready=n:n.forEach(e=>e.close())},()=>{t.next=null,t.awake=!0})}))}function ct(e,t){let n=!0;for(let r of new Set(e.map(e=>I.get(e)))){let i=V.get(r),a=z.get(r);i&&!i.awake&&a&&(i.ready?([a.color,a.relief].forEach((e,n)=>{e.dispose(),e.image.close?.(),e.image=i.ready[n],e.needsUpdate=!0,t(e)}),i.ready=null,i.awake=!0):(n=!1,W(e)))}return n}var G=(e,t)=>Promise.all([X(t.files[0]),X(t.files[1],!!F[e].light&&t.tier===`mid`)]);function K(e){let t=new OffscreenCanvas(4,4),n=t.getContext(`2d`);return n.fillStyle=e?`#8a8070`:`#8080ff`,n.fillRect(0,0,4,4),t.transferToImageBitmap()}function lt(e,t){for(let n=1;n<=3;n++){let r=e.getObjectByName(`leg${n}`),i=e.getObjectByName(`foot${n}`);if(!r||!i)return;r.quaternion.copy(r.userData.rest.quaternion),r.rotateX(.33*t),i.position.copy(i.userData.rest.position).addScaledVector(ut.set(0,1,0).applyQuaternion(i.quaternion),.17*t)}}var ut=new r;function dt(e,t){for(let n=0;n<4;n++){let r=e.getObjectByName(`wheel${n}`);r&&(r.rotation.x=t)}}function en(e,t){for(let n of[`water`,`water2`])e.getObjectByName(n)?.scale.setX(Math.max(.001,t))}function q(e){let t=L.get(e);if(!t)throw Error(`Model ${e} is not loaded`);return t}async function tn(e,t){let n=F[e],r=t===`low`?`-s`:``,i=[`${e}-color${r}.webp`,`${e}-relief${r}.webp`],[a,o,s]=n.swaps?await nn(e,i,t):await Promise.all([C(H(`${e}.bin`)).then(J),Z(i[0],t),Z(i[1],t,n.light&&t===`mid`)]);if(o.colorSpace=d,rn(a,e),t===`low`)for(let e of n.lowFar??[]){let t=L.get(`${e}far`);t&&(L.get(e)?.geometry.dispose(),L.set(e,t))}z.set(e,{tier:t,color:o,relief:s}),R.set(e,$(e))}async function J(e){if(!e.ok||!e.body)throw Error(`${e.url} ${e.status}`);return new Response(e.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()}async function nn(e,t,n){let r=F[e].swaps===`awake`,[i,...a]=await Promise.all([C(H(`${e}.bin`)).then(J),...t.map(Y)]),o={files:a,tier:n,awake:r,next:null,ready:null};V.set(e,o);let[s,c]=r?await G(e,o):[K(!0),K(!1)];return[i,Q(s,n),Q(c,n)]}async function Y(e){return(await C(H(e))).blob()}async function X(e,t=!1){let n={premultiplyAlpha:`none`,colorSpaceConversion:`none`},r=await createImageBitmap(e,n);if(t){let e=r;r=await createImageBitmap(e,{...n,resizeWidth:e.width/2,resizeHeight:e.height/2,resizeQuality:`high`}),e.close()}return r}var Z=async(e,t,n=!1)=>Q(await X(await Y(e),n),t);function Q(t,n){let r=new g(t);return r.flipY=!1,r.magFilter=e,r.minFilter=ee,r.anisotropy=n===`high`?8:n===`mid`?4:2,r.needsUpdate=!0,r}function rn(e,t){let n=new DataView(e).getUint32(0,!0),r=new Uint8Array(e),i=JSON.parse(new TextDecoder().decode(r.subarray(4,4+n))),a=4+n,o=e=>{let t=new Uint16Array(e);for(let n=0,i=0;n<e;n++){let o=r[a+n]|r[a+e+n]<<8;i=i+(o>>>1^-(o&1))&65535,t[n]=i}return a+=e*2,t},c=e=>{let t=new Uint8Array(e);for(let n=0,i=0;n<e;n++)i=i+r[a+n]&255,t[n]=i;return a+=e,t};for(let e of i.meshes){let n=e.verts,r=new s,i=new Float32Array(n*3),a=new Float32Array(n*2),l=new Int8Array(n*4),u=new Uint8Array(n*4);for(let t=0;t<3;t++){let r=o(n),a=(e.max[t]-e.min[t])/65535;for(let o=0;o<n;o++)i[o*3+t]=e.min[t]+r[o]*a}for(let e=0;e<2;e++){let t=o(n);for(let r=0;r<n;r++)a[r*2+e]=t[r]/65535}for(let e=0;e<3;e++){let t=c(n);for(let r=0;r<n;r++)l[r*4+e]=t[r]}for(let e=0;e<4;e++){let t=c(n);for(let r=0;r<n;r++)u[r*4+e]=t[r]}let d=c(n);if(r.setAttribute(`position`,new b(i,3)),r.setAttribute(`normal`,new b(l,4,!0)),r.setAttribute(`uv`,new b(a,2)),r.setAttribute(`aFlag`,new b(u,4,!0)),e.bones.length){let e=new Uint8Array(n*4),t=new Uint8Array(n*4);for(let r=0;r<n;r++)e[r*4]=d[r],t[r*4]=255;r.setAttribute(`skinIndex`,new b(e,4)),r.setAttribute(`skinWeight`,new b(t,4,!0))}r.setIndex(new b(o(e.tris*3),1)),r.computeBoundingBox(),r.computeBoundingSphere(),L.set(e.name,{geometry:r,bones:e.bones,pack:t})}}function $(e,t){let r=F[e],{tier:i,color:a,relief:o}=z.get(e),s=r.hero||i!==`low`,c=s?new ie({map:a,normalMap:o}):new ne({map:a,normalMap:o});c.name=e,r.cut&&(c.side=2);let l={value:new n(...r.glow??[1,1])};return c.userData.glow=l,_(c,{...r.look,extra:{name:`model ${s} ${r.village??!1} ${r.ice??!1}${r.breath?` breath`:``}${r.paint?` paint`:``}${r.honey?` honey`:``}${r.fill?` fill`:``}${r.hole?` hole`:``}${r.cut?` cut`:``}${r.panes?` panes ${r.panes}`:``}${r.tint?` tint`:``}${r.lit?` lit`:``} ${t?.name??``}`,change(e){e.uniforms.uGlow=l,e.vertexShader=e.vertexShader.replace(`void main() {`,`attribute vec4 aFlag; varying vec4 vFlag;
void main() {
 vFlag = aFlag;`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`).replace(`#include <map_fragment>`,`vec4 tex = texture2D(map, vMapUv); diffuseColor.rgb *= tex.rgb; float lamp = vFlag.y;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(1. - tex.a, .05, 1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor = vFlag.x;`).replace(`#include <emissivemap_fragment>`,`
            totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (lamp * mix(uGlow.x, uGlow.y, vParty));
            diffuseColor.rgb *= 1. - .75 * lamp;`),r.village&&an(e,!!r.breath),r.paint&&on(e),r.tint&&(e.fragmentShader=e.fragmentShader.replace(`#include <color_fragment>`,`
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, step(.1, vFlag.w) * step(vFlag.w, .25) * (1. - smoothstep(.28, .45, (tex.r - tex.b) / max(tex.r, .004))));
          #endif`)),r.fill&&(e.fragmentShader=e.fragmentShader.replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += diffuseColor.rgb * vec3(${r.fill.map(e=>e.toFixed(3)).join(`, `)});`).replace(`(lamp * mix(uGlow.x`,`(lamp * (lamp > .5 && lamp < .95 ? mix(.30, 1.45, pow(max(dot(normal, normalize(vViewPosition)), 0.), 1.6)) : 1.) * mix(uGlow.x`)),r.hole&&(e.uniforms.uSeaHero=D,e.fragmentShader=e.fragmentShader.replace(`void main() {`,`uniform vec4 uSeaHero;
void main() {${O}`)),r.cut&&(e.fragmentShader=e.fragmentShader.replace(`float lamp = vFlag.y;`,`float lamp = vFlag.y; if (vFlag.z > .5) { vec2 wide = fwidth(vMapUv) * vec2(textureSize(map, 0)); vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (tex.a < .5 - .08 * clamp(log2(max(wide.x, wide.y)), 0., 4.) + .7 * smoothstep(.34, .08, abs(dot(flat_, normalize(vViewPosition))))) discard; tex.a = .22; }`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
if (vFlag.z > .5) normal = normalize(normal * faceDirection + normalize(vNormal));`)),r.honey&&function(e){e.vertexShader=e.vertexShader.replace(`#include <project_vertex>`,`
    if (aFlag.z > .15 && aFlag.z < .45) {
      float beat = modelMatrix[3].x * 3.;
      #ifdef USE_INSTANCING
        beat += instanceMatrix[3].x * 3. + instanceMatrix[3].z * 5.;
      #endif
      transformed.y += .42 * max(abs(transformed.x) - .17, 0.) * sin(uTime * 34. + beat);
    }
    // A string of honey swells where more of it runs down. Hot honey (it has a glow) runs four times as fast.
    if (aFlag.z > .5 && aFlag.w > .75) transformed.xz *= 1. + .34 * smoothstep(.2, 1., sin(transformed.y * 7. + uTime * (aFlag.y > .1 ? 7. : 1.6)));
    #include <project_vertex>`),e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${f}
void main() {`).replace(`float lamp = vFlag.y;`,`float amber = step(.5, vFlag.z) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)), warm = vFlag.y * amber, lamp = vFlag.y * (1. - amber);
      // Straw is golden: the violet sky would turn its brown into stone. Pale strands get less of it, or straw looks like split wood.
      float straw = (1. - amber) * (1. - step(.1, vFlag.y)) * (1. - step(.4, vFlag.x)) * (1. - step(.25, vFlag.w) * step(vFlag.w, .75)) * smoothstep(1.25, 1.9, tex.r / max(tex.b, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.50, 1.42, .58) * (1. - .16 * smoothstep(.10, .60, tex.g)), straw);`).replace(`directLight.direction = normalize(`,`
      if (amber > .5) {
        vec3 toEye = normalize(vViewPosition), wV = transformNormalByInverseViewMatrix(toEye, viewMatrix), along = toEye * tbn, paint = honeyThrough(honeyDepth(diffuseColor.rgb)); // the baked shade has blue in it, and blue on amber looks like plums
        float clear = smoothstep(.62, .86, tex.a);
        reflectedLight.directDiffuse += honeyLight(paint, clear, wN, wV, vSun, vSunC, wUp, vParty, vMapUv * 16., along.xy / (max(along.z, 0.) + .35), length(vViewPosition));
        // Fire behind it: only thin places and cracks let it out.
        totalEmissiveRadiance += warm * mix(uGlow.x, uGlow.y, vParty) * (paint * paint * vec3(1.7, 1.25, .8) + paint * vec3(.10, .03, .0));
        // Wax has a pale bloom on its skin, most where the paint is thin. Without it the yellow looks like plastic.
        material.diffuseColor = mix(mix(paint, vec3(.80, .66, .50), .22 * smoothstep(.15, .6, paint.g)) * .60, paint * .10, clear);
        #ifdef STANDARD
          material.diffuseContribution = material.diffuseColor; // The violet sky must not shine back from a deep cell, or the hole looks like a plum.
          material.specularColor = material.specularColorBlended = mix(vec3(.03, .024, .014) * smoothstep(.06, .45, paint.g), vec3(.012), clear); material.specularF90 = mix(.25, 1., clear); material.roughness = mix(material.roughness, .42, clear);
        #endif
        reflectedLight.directDiffuse += honeyShine(wN, wV, wUp, vSun, vSunC, vParty, clear);
      } else if (straw > .01) { // Light comes through loose stalks at the edge.
        float brim = 1. - abs(dot(wN, normalize(cameraPosition - vW))); totalEmissiveRadiance += diffuseColor.rgb * vSunC * straw * (brim * brim * brim * .30 + .035);
      }
      directLight.direction = normalize(`)}(e),r.ice&&function(e){e.fragmentShader=e.fragmentShader.replace(`varying vec4 vFlag; uniform vec2 uGlow;
void main() {`,`varying vec4 vFlag; uniform vec2 uGlow;
${x}
void main() {`).replace(`float lamp = vFlag.y;`,`float ice = step(.5, vFlag.z), warm = vFlag.y * ice, lamp = vFlag.y * (1. - ice); vec3 icy = vec3(0.);
      // A crystal between the eye and the rocket dissolves before it fills the picture.
      if (ice > .5 && smoothstep(4.8, 3.6, length(vViewPosition)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`).replace(`directLight.direction = normalize(`,`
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
      directLight.direction = normalize(`)}(e),r.lit&&function(e){e.fragmentShader=e.fragmentShader.replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp;
    if (vFlag.x < .1 && lamp < .05) { float warm = smoothstep(.02, .30, tex.g - tex.b); totalEmissiveRadiance += tex.rgb * tex.rgb * vec3(1.5, 1.05, .8) * warm; }`)}(e),r.panes&&(r.panes===`inside`?le:ce)(e),t?.change(e)}}}),c}function an(e,t){t&&(Object.assign(e.uniforms,te),e.vertexShader=e.vertexShader.replace(`void main() {`,`${re}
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
      directLight.direction = normalize(`)}function on(e){Object.assign(e.uniforms,w),e.vertexShader=e.vertexShader.replace(`void main() {`,`${T}
void main() {`).replace(`vSun = sunAt(vW);`,`vSun = sunAt(vW);
    #ifdef USE_COLOR_ALPHA
      float high = color.a * 8.;
    #else
      float high = max(position.y, 0.);
    #endif
    vLamp = lampAt(vW, transformNormalByInverseViewMatrix(transformedNormal, viewMatrix), high);`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying float vLamp; uniform float uLampOn;
void main() {`),e.fragmentShader=e.fragmentShader.replace(`#include <color_fragment>`,`
      float paint = step(.1, vFlag.w) * step(vFlag.w, .6), spill = paint * step(vFlag.w, .25) * step(vFlag.y, .02) * smoothstep(.12, .75, tex.r - tex.b);
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, paint);
        // Most slate roofs of the city are tiles of burnt orange. Which ones, the tint decides.
        if (uLampOn > .5 && paint < .5 && lamp < .02) { float slate = smoothstep(1.02, 1.35, tex.b / max(tex.r, .004)), l = dot(tex.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.9, .62, .26) * l * 1.5, slate * step(vColor.b, .3) * step(.002, abs(vColor.b - .0394)));
          // Awnings: orange and cream.
          float red = smoothstep(1.35, 2., tex.r / max(tex.g, .004)) * step(.12, tex.r); if (vColor.b < .048 && vColor.b > .0415 && vColor.g > .36) diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1., .90, .70), vec3(1., .33, .035) * max(tex.r, .3), red); }
      #endif`).replace(`diffuseColor.rgb *= 1. - .75 * lamp;`,`diffuseColor.rgb *= 1. - .75 * lamp; totalEmissiveRadiance += vec3(1., .40, .09) * (spill * .30 * mix(uGlow.x, uGlow.y, vParty)) + diffuseColor.rgb * (${E} * vLamp * .95 + vec3(.62, .36, .20) * uLampOn * (.55 + .45 * paint));`)}export{w as C,E as S,C as T,N as _,rt as a,O as b,it as c,en as d,dt as f,k as g,j as h,lt as i,U as l,ct as m,at as n,nt as o,W as p,ot as r,tt as s,F as t,st as u,ue as v,S as w,D as x,et as y};