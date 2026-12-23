/** Simple shapes in gray with one signal colour per meaning. Good in gray stays good. */
import {
  AmbientLight, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, IcosahedronGeometry, Line, LineBasicMaterial,
  Mesh, MeshLambertMaterial, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, BackSide, type Material,
} from "three";
import { ARENA_X, GLOBE_R, type LevelState, type PlaceDef, type SceneApi, type V3 } from "../../contract.ts";
import { createEye, spaceOf, type SpaceName } from "../../scene/camera.ts";
import { createPick } from "../../scene/pick.ts";
import { CAVE_FLOOR, TUNNEL_R, caveZ, tunnelCentre } from "../../sim/cave.ts";
import { groundHeight, overLake, surfacePoint } from "../../sim/ground.ts";
import { LAND_BIG } from "../../sim/phases/climb-plan.ts";
import { placeRules } from "../../sim/places.ts";

const mat = (color: string, more = {}) => new MeshLambertMaterial({ color, ...more });
const M: Record<string, Material> = {
  rocket: mat("#e8e8f0"), nose: mat("#58a8ff"), ground: mat("#888890", { vertexColors: true }), house: mat("#c8c0b0"), kid: mat("#ffd060"), fire: mat("#ff6a20", { emissive: "#c03000" }),
  water: mat("#50b0ff", { emissive: "#104070" }), rock: mat("#5a5650"), wheel: mat("#303038"), star: mat("#e0e0ff"), ornament: mat("#d04060"), land: mat("#70a060"),
  sprinkle: mat("#ff90d0", { emissive: "#803060" }), present: mat("#a060ff", { emissive: "#301060" }), racecar: mat("#f0c020"), monster: mat("#a050c0"), shell: mat("#f0e8d0"), icechunk: mat("#b0e0ff"),
  egg: mat("#e8dcc0"), horn: mat("#403028"), cave: mat("#4a4a58", { side: BackSide }), mark: mat("#ffffff", { emissive: "#808080" }), smoke: mat("#303036", { transparent: true, opacity: 0.6 }), aim: mat("#ff3030", { emissive: "#a00000", transparent: true, opacity: 0.5 }),
};
const ball = new SphereGeometry(1, 14, 10), cone = new ConeGeometry(1, 1, 10), box = new BoxGeometry(1, 1, 1), ring = new TorusGeometry(1, 0.12, 6, 28);
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), v = new Vector3(), u = new Vector3(), q = new Quaternion();
const mesh = (g: BufferGeometry, m: string, sx = 1, sy = sx, sz = sx) => { const o = new Mesh(g, M[m]); o.scale.set(sx, sy, sz); return o; };

export function createPlainScene(canvas: HTMLCanvasElement): SceneApi {
  const renderer = new WebGLRenderer({ canvas, antialias: true }), scene = new Scene(), eye = createEye();
  scene.background = new Color("#20242e");
  const sun = new DirectionalLight("#fff", 2.4); sun.position.set(-4, 6, 8);
  scene.add(new AmbientLight("#fff", 1.1), sun);
  const worlds: Record<SpaceName, Group> = { climb: new Group(), globe: new Group(), inside: new Group(), boss: new Group() };
  scene.add(...Object.values(worlds));

  const rocket = new Group(), body = mesh(cone, "rocket", 0.6, 2.2, 0.6), nose = mesh(cone, "nose", 0.3, 0.9, 0.3), flame = mesh(cone, "fire", 0.3, 1, 0.3);
  nose.position.y = 0.8; flame.position.y = -1.6; flame.rotation.x = Math.PI; rocket.add(body, nose, flame);
  for (let i = 0; i < 3; i++) { const leg = mesh(box, "rock", 0.12, 0.9, 0.12); leg.position.set(Math.cos(i * 2.1) * 0.55, -1.2, Math.sin(i * 2.1) * 0.55); rocket.add(leg); }
  const line = new Line(new BufferGeometry(), new LineBasicMaterial({ color: "#60c0ff", linewidth: 3 })), drops = Array.from({ length: 14 }, () => mesh(ball, "water", 0.16));
  const land = mesh(ring, "mark", 0.7), egg = new Group(), target = mesh(ring, "aim", 2.2), smoke = Array.from({ length: 7 }, () => mesh(ball, "smoke"));
  const shell = mesh(ball, "egg", 1.9, 2.5, 1.9), jaw = mesh(box, "mark", 1.2, 0.8, 0.3); jaw.position.set(0, -0.7, 1.7); egg.add(shell, jaw);
  for (const x of [-1, 1]) { const h = mesh(cone, "horn", 0.4, 2.4, 0.4); h.position.set(x * 1.5, 2.2, 0.8); h.rotation.set(0.9, 0, -x * 0.5); egg.add(h); }
  scene.add(rocket, line, land, egg, target, ...drops, ...smoke);

  // One pool of meshes for everything that comes and goes.
  const pools = new Map<string, { list: Mesh[]; used: number }>();
  const show = (key: string, g: BufferGeometry, m: string, p: V3 | Vector3, s: [number, number, number], up?: V3) => {
    let pool = pools.get(key); if (!pool) pools.set(key, pool = { list: [], used: 0 });
    let o = pool.list[pool.used++]; if (!o) { o = mesh(g, m); pool.list.push(o); scene.add(o); }
    o.visible = true; if (p instanceof Vector3) o.position.copy(p); else o.position.set(...p); o.scale.set(...s);
    if (up) o.quaternion.setFromUnitVectors(Y, v.set(...up)); return o;
  };
  let place: PlaceDef = placeRules("pink").def, space: SpaceName = "climb", time = 0, last: LevelState | null = null; const finger = createPick();

  const build = (def: PlaceDef) => {
    place = def; for (const g of Object.values(worlds)) g.clear();
    const globe = new IcosahedronGeometry(1, 40), at = globe.getAttribute("position"), colors: number[] = [];
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).normalize(); const d: V3 = [v.x, v.y, v.z], lake = overLake(def, d), h = groundHeight(def, d);
      v.multiplyScalar(GLOBE_R + (lake ? -0.3 : h)); at.setXYZ(i, v.x, v.y, v.z);
      // Bands every 15 degrees show the motion over plain ground.
      const c = lake ? new Color("#3f78b8") : new Color("#8a8a92").multiplyScalar(0.75 + 0.07 * Math.max(0, h) + (Math.floor(Math.asin(d[1]) * 4) + Math.floor(Math.atan2(d[0], d[2]) * 4) & 1 ? 0.12 : 0));
      colors.push(c.r, c.g, c.b);
    }
    globe.setAttribute("color", at.clone()); const col = globe.getAttribute("color"); colors.forEach((c, i) => { (col.array as Float32Array)[i] = c; }); globe.computeVertexNormals();
    worlds.globe.add(new Mesh(globe, M.ground));
    for (const h of def.houses) { const o = mesh(box, "house", 1.2, 1.2, 1.2); o.position.set(...surfacePoint(def, h.dir)); o.quaternion.setFromUnitVectors(Y, v.set(...h.dir)); o.userData.house = true; worlds.globe.add(o); }
    const hole = mesh(ball, "horn", 1.5); hole.position.set(...surfacePoint(def, def.opening.dir)); worlds.globe.add(hole);
    for (let z = 0; z > -def.inside.length; z -= 3) { const o = mesh(ring, "house", TUNNEL_R, TUNNEL_R, 2); const [x, y] = tunnelCentre(def, z); o.position.set(x, y, z); worlds.inside.add(o); }
    const cave = mesh(ball, "cave", def.inside.caveR); cave.position.set(0, 3, caveZ(def)); const floor = mesh(new CylinderGeometry(1, 1, 0.2, 40), "rock", def.inside.caveR, 1, def.inside.caveR); floor.position.set(0, CAVE_FLOOR - 0.1, caveZ(def)); worlds.inside.add(cave, floor);
    for (const p of def.inside.pools) { const o = mesh(new CylinderGeometry(1, 1, 0.1, 24), "water", 2.4, 1, 2.4); o.position.set(...p); worlds.inside.add(o); }
    for (let i = 0; i < 90; i++) { const o = mesh(ball, "mark", 0.12); o.position.set(Math.sin(i * 7.7) * 34, i * 8, -14 - 12 * Math.abs(Math.cos(i * 3.1))); worlds.climb.add(o); }
    for (let i = -1; i <= 1; i += 2) for (let y = 0; y < 720; y += 24) { const o = mesh(box, "house", 0.2, 1.6, 0.2); o.position.set(i * 9, y, 0); worlds.climb.add(o); }
    for (let i = -1; i <= 1; i += 2) { const o = mesh(box, "house", 0.15, 10, 0.15); o.position.set(i * ARENA_X, 0, 0); worlds.boss.add(o); }
  };
  const COLOR: Record<string, string> = { shell: "shell", icechunk: "icechunk" };

  return {
    async prepare(setup, progress) { build(placeRules(setup.place).def); progress?.(1); },
    render(prev, now, alpha, dt) {
      time += dt; last = now; const s = now, next = spaceOf(s.phase, space); if (next !== space) { space = next; eye.cut(); }
      for (const [k, g] of Object.entries(worlds)) g.visible = k === space;
      scene.fog = space === "inside" ? new Fog("#0a0a12", 8, 46) : null; (scene.background as Color).set(space === "inside" ? "#0a0a12" : s.party > 0 ? "#6a90b8" : "#20242e");
      const cut = prev.phase !== s.phase, mixV = (a: V3, b: V3) => (cut ? v.set(...b) : v.set(...a).lerp(u.set(...b), alpha)), r = s.rocket;
      const at = mixV(prev.rocket.pos, r.pos).toArray() as V3, drawn: LevelState = { ...s, rocket: { ...r, pos: at } };
      if (r.view && prev.rocket.view && !cut) drawn.rocket.view = mixV(prev.rocket.view, r.view).normalize().toArray() as V3;
      rocket.position.set(...at); rocket.quaternion.setFromUnitVectors(Y, v.set(...r.nose)); q.setFromAxisAngle(v.set(...r.nose), r.bank * 0.6); rocket.quaternion.premultiply(q);
      rocket.visible = !(r.safe > 0 && Math.floor(time * 10) % 2); flame.scale.y = 0.3 + r.speed * 0.09;
      eye.place(drawn, place, dt, false);
      for (const p of pools.values()) p.used = 0;
      for (const f of s.fires) if (f.size > 0) {
        const n = f.normal, tall = (0.8 + f.size * 0.75) * (1 + 0.08 * Math.sin(time * 9 + f.id)) + (f.breath ?? 0) * 2;
        show("fire", cone, "fire", v.set(...f.pos).addScaledVector(u.set(...n), tall / 2), [0.4 + f.size * 0.3, tall, 0.4 + f.size * 0.3], n);
        if (f.wet > 0.1 || f.miss > 0.3) for (let i = 0; i < 4; i++) { const k = (time * 1.4 + i / 4) % 1; show("steam", ball, "mark", v.set(...f.pos).addScaledVector(u.set(...n), 0.5 + k * 5 + (f.miss > 0.3 ? 2 : 0)), Array(3).fill((f.miss > 0.3 ? 0.15 : 0.5) * (1.2 - k)) as V3); }
      }
      if (s.goal) show("goal", ring, "aim", s.goal.pos, [1.5, 1.5, 1.5]);
      const op = space === "globe" ? s.opening : null;
      smoke.forEach((o, i) => { o.visible = !!op && op.smoke > 0.05; if (op) { const k = (time * 0.35 + i / 7) % 1; o.position.set(...op.pos).addScaledVector(u.set(...op.normal), 1 + k * 13 * op.smoke); o.scale.setScalar((0.5 + k * 1.4) * op.smoke); } });
      for (const t of s.things) {
        const old = prev.things.find((o) => o.id === t.id), p = old ? mixV(old.pos, t.pos).clone() : v.set(...t.pos).clone(), big = t.kind === "land" && t.skin === LAND_BIG;
        const key = big ? "rock" : COLOR[t.kind] ?? t.kind, g = t.kind === "wheel" ? ring : t.kind === "sprinkle" || t.kind === "monster" || t.kind === "ornament" ? ball : t.kind === "star" ? cone : box;
        const o = show(key, g, key, p, [t.r, t.kind === "land" ? t.r * 0.6 : t.r, t.r]); o.rotation.set(time * 0.5 + t.id, t.id, t.kind === "monster" ? t.alert : 0);
      }
      for (const b of s.shots) show(`shot ${b.kind}`, b.kind === "wheel" ? ring : ball, M[b.kind] ? b.kind : "fire", b.pos, [0.6, 0.6, 0.6]);
      if (space === "globe") {
        for (const [i, k] of place.kids.entries()) show(s.kidsGiven?.includes(i) ? "happy" : "kid", box, s.kidsGiven?.includes(i) ? "present" : "kid", surfacePoint(place, k.dir), [0.35, 0.9 + 0.2 * Math.sin(time * 6 + i), 0.35], k.dir);
        worlds.globe.children.filter((o) => o.userData.house).forEach((o, i) => { (o as Mesh).material = s.housesLost.includes(i) ? M.horn : (s.houseHeat?.[i] ?? 0) > 0.15 && Math.floor(time * 5) % 2 ? M.fire : M.house; });
      }
      for (const p of pools.values()) for (let i = p.used; i < p.list.length; i++) p.list[i].visible = false;

      const j = s.jet, ground = space === "globe" ? u.set(...at).normalize().clone() : new Vector3(0, 1, 0);
      drops.forEach((d, i) => {
        d.visible = j.on && j.pressure > 0.15; if (!d.visible) return; const k = (i + (time * 5) % 1) / drops.length;
        d.material = j.kind === "fire" ? M.fire : M.water; d.position.set(...j.from).lerp(u.set(...j.to), k).addScaledVector(ground, Math.sin(k * Math.PI) * 0.9); d.scale.setScalar(0.12 + 0.18 * j.pressure * (0.6 + k));
      });
      line.visible = false;
      land.visible = !!j.aim && (s.phase === "planet" || (s.phase === "inside" && !!j.aimOn) || s.phase === "boss");
      if (j.aim) { land.position.set(...j.aim).addScaledVector(ground, space === "boss" ? 0 : 0.25); land.quaternion.setFromUnitVectors(Z, space === "boss" ? Z : ground); land.scale.setScalar(j.aimOn ? 1 : 0.55); }

      const b = s.boss; egg.visible = !!b; target.visible = !!b && b.act === "sign" && !b.v.fake;
      if (b) {
        egg.position.copy(mixV(prev.boss?.pos ?? b.pos, b.pos)); egg.rotation.set(b.act === "sign" ? 0.5 : b.act === "open" ? 1.1 : b.act === "out" ? time * 6 : b.v.fake ? -0.3 : 0, 0, b.act === "hurt" ? Math.sin(b.t * 20) * 0.4 : b.v.wrong * Math.sin(time * 40) * 0.2);
        shell.material = b.v.hard > 0 ? M.rock : b.act === "open" ? M.kid : b.v.angry ? M.ornament : M.egg; shell.scale.setScalar(1).set(1.9 - b.stage * 0.12, 2.5 - b.stage * 0.2, 1.9);
        target.position.set(b.v.tx, b.v.ty, 0); target.scale.setScalar(b.v.locked ? 2.3 : 1.6 + 0.3 * Math.sin(time * 12));
      }
      renderer.render(scene, eye.camera);
    },
    event(ev) { if (ev.e === "hurt") eye.kick(0.5, 1); if (ev.e === "bossHit") eye.kick(1, 0.7); },
    project(p) { v.set(...p).project(eye.camera); return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : [v.x / 2 + 0.5, 0.5 - v.y / 2]; },
    pick(x, y, reach) { return (reach && last ? finger.thing(x, y, reach, eye.camera, space, last, place) : null) ?? finger.at(x, y, eye.camera, space, last, place); },
    resize(w, h, ratio) { renderer.setPixelRatio(Math.min(ratio, 2)); renderer.setSize(w, h, false); eye.camera.aspect = w / h; eye.camera.updateProjectionMatrix(); },
    setTier() {}, setCalm() {}, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: 0, programs: 0 }), dispose() { renderer.dispose(); },
  };
}
