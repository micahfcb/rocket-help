/** The picture of the game. It follows the rules and never changes them. See SceneApi in src/contract.ts. */
import { Color, Group, Scene, Vector3, type Object3D, type Texture, type WebGLRenderTarget } from "three";
import type { Ev, LevelSetup, LevelState, PlaceDef, SceneApi, Tier, V3 } from "../contract.ts";
import { GLOBE_R } from "../contract.ts";
import { pink } from "../places/pink.ts";
import { surfacePoint } from "../sim/ground.ts";
import { CLIMB_SPEED, tune } from "../sim/tuning.ts";
import { createCave, type Cave } from "./cave/index.ts";
import { createEgg, loadEgg, type EggActor } from "./cast/egg.ts";
import { createEye, spaceOf, type SpaceName } from "./camera.ts";
import { createArenaDrift, type Drift } from "./drift.ts";
import { createFar, type Far } from "./far.ts";
import { createFloaters } from "./floaters.ts";
import { above, threatAt } from "./globe/burns.ts";
import { createGlobe, type Globe } from "./globe/index.ts";
import { createJourney } from "./journey.ts";
import { loadFx, loadKit, type Fx } from "./kit.ts";
import { createMark } from "./mark.ts";
import { applyMood, MOODS, type Mood } from "./moods.ts";
import { createPad } from "./pad.ts";
import { createPick } from "./pick.ts";
import { createPicture } from "./picture.ts";
import { createHero } from "./rocket.ts";
import { createLights } from "./lights.ts";
import { look, setEnv, setShadeDetail } from "./shade.ts";
import { createCrack, createRing } from "./signs.ts";
import { createSpace } from "./space.ts";

const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** Phases in which the player aims. In all others there is no ring on the ground. */
const AIMS = new Set(["climb", "planet", "inside", "boss"]);
const UP: V3 = [0, 1, 0], PAD_FLOOR: V3 = [0, -1.2, 0], engineAt: V3 = [0, 0, 0], engineBack: V3 = [0, -1, 0], sick: V3 = [0, 0, 0];
const tuple = (v: Vector3, out: V3): V3 => { out[0] = v.x; out[1] = v.y; out[2] = v.z; return out; };
/** The rules may give a place on the ground instead of a direction. */
const unit = (p: V3): V3 => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const PLACES: Partial<Record<string, PlaceDef>> = { pink };
const MODELS = ["house0", "house1", "house2", "house0burned", "house1burned", "house2burned", "lamp", "fence", "bridge", "well", "tree0", "tree1", "tree2", "tree0far", "tree1far", "tree2far", "bush0", "bush1", "rock0", "rock1", "rock2", "rim0", "rim1", "rim2", "flower0", "flower1",
  "land0", "land1", "land2", "wheel", "star", "ornament0", "ornament1", "ornament2", "present0", "present1", "present2", "racecar", "icechunk", "shell0", "shell1", "shell2", "monster", "kid0", "kid1"];
/** How the painted sky is turned in each space, so that its best part stands in the frame. */
export const SKY_TURN: Record<SpaceName, V3> = { climb: [1.2, 0.3, 0], globe: [0, 0, 0], inside: [0, 0, 0], boss: [0.2, 2.2, 0] };

export type StageScene = SceneApi & { frame: { camera: ReturnType<typeof createEye>["camera"]; scene: Scene }; missing: string[]; skyTurn: typeof SKY_TURN; enter(space: SpaceName): void; /** Reflections of all spaces, for the size check. */ pictures(): Texture[] };

export function createScene(canvas: HTMLCanvasElement, options: { tier: Tier }): StageScene {
  let tier = options.tier, calm = false, time = 0, place: PlaceDef = pink, space: SpaceName = "climb", live = false;
  setShadeDetail(tier === "low");
  const picture = createPicture(canvas, tier), { renderer } = picture, scene = new Scene(), eye = createEye(), finger = createPick();
  const sky = createSpace(tier), hero = createHero(), floaters = createFloaters(), mark = createMark(), ring = createRing(), crack = createCrack(), worlds: Record<SpaceName, Group> = { climb: new Group(), globe: new Group(), inside: new Group(), boss: new Group() };
  scene.add(sky.group, hero.group, floaters.group, mark.mesh, ring.mesh, crack.mesh, ...Object.values(worlds));
  let globe: Globe | null = null, fx: Fx | null = null, cave: Cave | null = null, far: Far | null = null, drifts: Partial<Record<SpaceName, Drift>> = {}, pad: ReturnType<typeof createPad> | null = null, egg: EggActor | null = null;
  const envs = {} as Record<SpaceName, WebGLRenderTarget>;
  let mood: Mood = MOODS.climb, dark = 0, flakes = 0, cheer = 1, call = 0, shown = false;
  const v = new Vector3(), fire = new Color("#ff7a26"), engineGlow = new Color("#ffb060"), windowGlow = new Color("#ffb45a"), lights = createLights(), pause = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

  let now1: LevelState | null = null;
  const threat = (i: number) => (space === "globe" && now1 ? threatAt(now1, place, i) : 0), high = (p: V3) => (space === "globe" ? above(place, p) : space === "climb" ? 99 : 0);

  const enter = (next: SpaceName) => {
    space = next; for (const [name, g] of Object.entries(worlds)) g.visible = name === next;
    sky.group.visible = true; sky.turn(...SKY_TURN[next]); setEnv(envs[next]?.texture ?? null);
    look.uGlobe.value = next === "globe" ? 1 : 0; mood = MOODS[next];
    if (far) { far.group.visible = next === "climb" || next === "boss"; }
  };

  /** Draws a space once with everything in it, so that no program, picture or buffer is made while playing. */
  const warm = (name: SpaceName) => {
    enter(name); applyMood(mood, mood, 0, sky.uniforms, null); const hidden: Object3D[] = [], culled: Object3D[] = [];
    scene.traverse((o) => { if (!o.visible && !Object.values(worlds).includes(o as Group)) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    picture.draw(scene, eye.camera);
    for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true;
  };

  /** Fires and lamps for the shared light. */
  const light = (s: LevelState, dt: number) => {
    lights.begin(eye.camera);
    s.fires.forEach((f, i) => {
      if (f.size <= 0.02) return;
      const flicker = 0.88 + 0.12 * Math.sin(time * 11 + f.id * 3) * Math.sin(time * 7.3 + f.id), h = f.size * 0.42, pant = 1 + 0.9 * (f.breath ?? 0) * (0.6 + 0.4 * Math.sin(time * 13)), spark = threat(i) > 0;
      lights.want(f.id, f.pos[0] + f.normal[0] * h, f.pos[1] + f.normal[1] * h, f.pos[2] + f.normal[2] * h, f.size * (space === "inside" ? 6.5 : spark ? 1.6 : 2.6) * flicker * pant, fire);
    });
    lights.want(-2, hero.engine.x + hero.back.x * 0.5, hero.engine.y + hero.back.y * 0.5, hero.engine.z + hero.back.z * 0.5, 0.9, engineGlow, true);
    // The way in to the hidden fire always glows when it can be seen.
    if (space === "globe" && s.opening && s.opening.smoke > 0.05) {
      const g = globe!.glow; v.copy(g).normalize(); const c = eye.camera.position, near = v.dot(c) > GLOBE_R - 1; v.copy(g).project(eye.camera);
      lights.want(-3, g.x, g.y, g.z, 3.2 * s.opening.smoke * (0.9 + 0.1 * Math.sin(time * 5)), fire, near && v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25);
    }
    if (space === "inside") cave!.lamps(eye.camera.position, eye.camera.getWorldDirection(v)).forEach((l) => lights.want(-100 - Math.round(l.at.x * 7 + l.at.z * 131), l.at.x, l.at.y, l.at.z, l.power * Math.min(1, Math.max(0, (24 - l.at.distanceTo(eye.camera.position)) / 8)), l.color));
    if (space === "globe" && s.party > 0) place.houses.forEach((h, i) => {
      // Warm windows of the houses that the party has reached.
      const from = unit(s.partyFrom), far = Math.acos(Math.min(1, h.dir[0] * from[0] + h.dir[1] * from[1] + h.dir[2] * from[2])) / Math.PI;
      lights.want(-10 - i, h.dir[0] * (GLOBE_R + 2), h.dir[1] * (GLOBE_R + 2), h.dir[2] * (GLOBE_R + 2), 2.4 * Math.min(1, Math.max(0, (s.party * 1.1 - far) / 0.07)), windowGlow);
    });
    lights.end(dt);
  };

  /** The ring on what the player tapped: `state.goal` of the rules. */
  const target = (s: LevelState, dt: number) => {
    const goal = s.goal; let n: V3 | null = null, r = 1.5;
    if (goal && space === "globe") {
      const fire = s.fires.find((f) => Math.hypot(f.pos[0] - goal.pos[0], f.pos[1] - goal.pos[1], f.pos[2] - goal.pos[2]) < 1.5);
      if (above(place, goal.pos) < 1.6) { n = fire?.normal ?? (goal.kind === "cave" ? s.opening?.normal : null) ?? unit(goal.pos); r = goal.kind === "cave" ? 4 : fire ? 1.6 + fire.size * 0.5 : goal.kind === "lake" ? 2.6 : goal.kind === "spot" ? 1.1 : 1.5; }
    } else if (goal && space === "inside") { n = UP; r = 2.6; }
    ring.update(goal?.pos ?? null, n, r, eye.camera, dt);
  };

  const api: StageScene = {
    frame: { camera: eye.camera, scene }, missing: [], skyTurn: SKY_TURN, enter, pictures: () => Object.values(envs).map((e) => e.texture),
    async prepare(setup: LevelSetup, progress = () => {}) {
      place = PLACES[setup.place] ?? pink; live = false;
      api.missing = await loadKit([`rocket${setup.rocket}`, ...MODELS], tier); progress(0.35);
      hero.use(setup.rocket); floaters.fill();
      sky.bake(renderer); await pause();
      globe?.dispose(); worlds.globe.clear();
      globe = await createGlobe(renderer, place, tier, { map: sky.sky.texture, turn: (sky.uniforms as unknown as { uTurn: { value: unknown } }).uTurn }, pause); worlds.globe.add(globe.group); progress(0.6);
      far?.dispose(); if (far) scene.remove(far.group);
      far = createFar(globe.painted, globe.faces, place.fires.map((f) => f.dir)); scene.add(far.group);
      cave?.dispose(); worlds.inside.clear(); cave = await createCave(renderer, place, tier, pause); worlds.inside.add(cave.group); progress(0.75);
      worlds.climb.clear(); worlds.boss.clear(); drifts = { climb: createJourney(tier, tune(setup).climbTime * CLIMB_SPEED), boss: createArenaDrift(tier) };
      pad = createPad(); worlds.climb.add(drifts.climb!.group, pad.group); worlds.boss.add(drifts.boss!.group);
      egg?.dispose(); egg = null; if (place.id === "pink") { await loadEgg(tier); egg = createEgg(); egg.setCalm(calm); worlds.boss.add(egg.root); } progress(0.85);
      const ground: Record<SpaceName, string> = { climb: "#2a3a9a", globe: "#a8427c", inside: "#10151c", boss: "#3a1a3a" }, sun: Record<SpaceName, string> = { climb: "#ff9a55", globe: "#ffd09a", inside: "#ff8a3c", boss: "#ff7a5a" };
      for (const name of Object.keys(worlds) as SpaceName[]) { envs[name]?.dispose(); sky.turn(...SKY_TURN[name]); envs[name] = sky.makeEnv(renderer, new Color(ground[name]), new Color(sun[name])); await pause(); }
      fx ??= await loadFx({ scene, camera: eye.camera, tier });
      fx?.prewarm(renderer); progress(0.9); for (const name of Object.keys(worlds) as SpaceName[]) { warm(name); await pause(); }
      enter("climb"); live = true; progress(1);
    },
    render(prev, now, alpha, dt) {
      if (!live) return;
      time += dt; look.uTime.value = time % 3600;
      const s = prev === now || prev.phase !== now.phase ? now : between(prev, now, alpha);
      const next = spaceOf(s.phase, space); if (next !== space) { enter(next); eye.cut(); lights.cut(); fx?.clear(); }
      if (space === "climb") {
        // The light and the sky change with the way: home, ornaments, embers.
        const k = s.phase === "launch" ? 0 : s.climb, late = k > 0.5; picture.glow = applyMood(late ? MOODS.climb2 : MOODS.climb, late ? MOODS.climb3 : MOODS.climb2, smooth(late ? (k - 0.6) / 0.35 : (k - 0.12) / 0.33), sky.uniforms, null);
        const [x, y, z] = SKY_TURN.climb; sky.turn(x + k * 0.25, y + k * 0.9, z - k * 0.35);
      } else picture.glow = applyMood(mood, s.party > 0 && space === "globe" ? MOODS.party : mood, s.party, sky.uniforms, space === "globe" ? MOODS.party : null);
      // Without its fire the cave is lit by the plants alone. The eye gets used to it.
      if (space === "inside") { dark += ((s.fires.some((f) => f.size > 0.05) ? 0 : 1) - dark) * (1 - Math.exp(-1.2 * dt)); look.uSky.value.multiplyScalar(1 + dark * 0.9); }
      const from = unit(s.partyFrom); look.uParty.value.set(from[0], from[1], from[2], space === "globe" ? s.party : 0);
      hero.group.scale.setScalar(space === "boss" ? 1.35 : 1); hero.pose(s, space !== "climb", time, calm); // in the arena the eye is far away
      // All fires outside are out: the way in calls, and the eye turns to it once.
      const calls = s.phase === "planet" && !!s.opening && s.opening.smoke > 0.05 && s.t > 1 && !s.fires.some((f) => f.size > 0.02);
      call += ((calls ? 1 : 0) - call) * (1 - Math.exp(-(calls ? 3.5 : 7) * dt)); if (s.show && s.opening && !shown && !calm) eye.show(s.opening.pos, s.opening.normal, place); shown = !!s.show;
      eye.place(s, place, dt, calm); now1 = s;
      light(s, dt);
      floaters.update(s, time, space, eye.camera); mark.update(s.jet, space === "globe", dt, AIMS.has(s.phase) && s.party <= 0 && s.boss?.act !== "out");
      target(s, dt); crack.update(eye.camera, dt);
      const saved = s.party > 0 || s.phase === "won";
      if (space === "globe") globe!.update(s, eye.camera, dt, call, calm);
      else if (space === "inside") cave!.update(s);
      else if (space === "climb") {
        // The goal stands beside the path, so that nothing on the path is lost in its fire. Near the end it moves over the path. At the end it fills a third of the view.
        pad!.update(s);
        const p = s.rocket.pos, near = s.phase === "launch" ? 0 : s.climb, d = 78 + 210 * (1 - near) ** 1.35;
        far!.set({ middle: [p[0] * 0.8 + (0.04 + 0.24 * smooth((0.92 - near) / 0.5)) * d, p[1] + d * 0.985, p[2] * 0.6 - d * 0.2], scale: 1, flat: false, turn: time * 0.03, crown: saved ? 0 : 1, rim: 0.7, rimColor: "#ff9a5a", light: [-0.5, 0.35, 0.8], dim: 1 }); far!.update(eye.camera);
      } else {
        far!.set({ middle: [5, -47, -72], scale: 2.7, flat: true, turn: 0.6 + time * 0.006, crown: 0, rim: 4, rimColor: "#ff7a4a", light: [0.12, 0.5, -0.86], dim: 0.35 }); far!.update(eye.camera);
      }
      drifts[space]?.update(eye.camera, time);
      if (egg) { egg.root.visible = space === "boss" && !!s.boss; if (egg.root.visible) {
        egg.pose(s.boss!, dt, s.rocket.pos);
        // Far away it is drawn a little larger, so that its face can be read. Beside the rocket it has its true size.
        const b = s.boss!.pos, big = 0.18 * smooth((-b[2] - 3) / 8); egg.root.scale.setScalar(1 + big); egg.root.position.set(-b[0] * big, -b[1] * big, -b[2] * big);
      } }
      if (fx) {
        fx.fires(s.fires, threat, high); fx.jet(hero.jet(s.jet)); fx.smoke(s.opening, call); if (hero.smoke > 0.01) fx.ailing(tuple(v.copy(hero.group.position).addScaledVector(hero.back, 0.5), sick), hero.smoke);
        const start = s.phase === "launch", boost = Math.min(1, (s.boost ?? 0) * 2), power = start ? 0.12 + s.launchRing * 0.6 : 0.42 + s.rocket.speed / 26 + boost * 0.5;
        const [e, b] = [tuple(hero.engine, engineAt), tuple(hero.back, engineBack)]; fx.engine(e, b, power);
        if (space === "climb" && s.rocket.pos[1] < 7) fx.launchCloud(PAD_FLOOR, UP, (start ? s.launchRing * 0.7 : 1) * Math.max(0, 1 - s.rocket.pos[1] / 7));
        if (space === "climb" && !start) fx.streaks(s.rocket.nose, Math.min(1, Math.max(boost, (s.rocket.speed - 13) / 12)));
        if (space === "globe" && s.party > 0.05) {
          // While the planet celebrates: snow around the rocket, and now and then stars over a house.
          flakes -= dt; if (flakes < 0) { flakes = calm ? 1.6 : 0.55; const a = time * 2.4, p = s.rocket.pos, u = unit(p); v.set(...(s.rocket.view ?? s.rocket.nose)); fx.burst("snow", [p[0] + u[0] * 3 + v.x * 5 + Math.sin(a) * 5, p[1] + u[1] * 3 + v.y * 5 + Math.sin(a * 1.7) * 5, p[2] + u[2] * 3 + v.z * 5 + Math.cos(a) * 5], u, 0.8); }
          cheer -= dt; if (cheer < 0 && place.houses.length) { cheer = calm ? 5 : 1.7; const d = place.houses[Math.floor(time * 0.61) % place.houses.length].dir; if (s.party * Math.PI > Math.acos(Math.min(1, d[0] * look.uParty.value.x + d[1] * look.uParty.value.y + d[2] * look.uParty.value.z))) fx.burst("stars", [d[0] * (GLOBE_R + 5.5), d[1] * (GLOBE_R + 5.5), d[2] * (GLOBE_R + 5.5)], d, 1.1); }
        }
        fx.shots(s.shots.filter((x) => x.kind === "laser" || x.kind === "gunk" || x.kind === "rainbow")); fx.update(dt);
      }
      picture.draw(scene, eye.camera);
    },
    event(ev: Ev, state: LevelState) {
      const up = (p: V3): V3 => { return space === "globe" ? unit(p) : UP; }, front: V3 = [0, 0, 1], r = state.rocket;
      switch (ev.e) {
        case "launch": eye.kick(0.6 + ev.good * 0.6, 0.4 + ev.good * 0.4); fx?.burst("shock", PAD_FLOOR, UP, 0.7 + ev.good * 0.6); if (ev.good > 0.8) fx?.burst("stars", r.pos, UP, 1); break;
        case "pickup": fx?.burst("stars", ev.pos, up(ev.pos), ev.kind === "sprinkle" ? 0.35 : 0.9); break;
        case "fireOut": eye.kick(1, 0.25); fx?.burst("steam", ev.pos, up(ev.pos), ev.last ? 1.5 : 1); break;
        case "fireSmaller": eye.kick(0.25, 0); break;
        case "fireFed": eye.kick(0, 0.25); fx?.burst("sparks", ev.pos, up(ev.pos), 0.8); break;
        case "houseLost": { const d = place.houses[ev.house]?.dir; if (d) fx?.burst("poof", surfacePoint(place, d), d, 1.4); break; }
        case "bossHit": eye.kick(1.2, 0.35); crack.start([ev.pos[0], ev.pos[1], ev.pos[2] + 0.6], 3.6); fx?.burst("stars", ev.pos, front, 2.4); fx?.burst("stars", [ev.pos[0], ev.pos[1] + 1.2, ev.pos[2] + 0.5], UP, 1.8); fx?.burst("shell", ev.pos, front, ev.stage > 0 ? 1.2 : 0.7); break;
        case "bossWrong": fx?.burst("poof", ev.pos, front, 0.6); break;
        case "bossDone": eye.kick(1.4, 0.6); if (state.boss) { fx?.burst("shell", state.boss.pos, front, 1.6); fx?.burst("stars", state.boss.pos, front, 1.4); } break;
        case "bump": eye.kick(0, 0.45); fx?.burst("poof", ev.pos, up(ev.pos), 0.5); break;
        case "hurt": eye.kick(0, 2.6); hero.hit(); fx?.burst("sparks", ev.pos, up(ev.pos), 1.5); fx?.burst("shock", ev.pos, up(ev.pos), 0.8); break;
        case "heal": fx?.burst("stars", ev.pos, up(ev.pos), 1.6); break;
        case "wash": fx?.burst("splash", r.pos, r.up, 0.6); break;
        case "give": fx?.burst("confetti", ev.pos, up(ev.pos), 0.8); fx?.burst("stars", ev.pos, up(ev.pos), 0.5); break;
        case "party": { const p = unit(state.partyFrom), at: V3 = [p[0] * (GLOBE_R + 3), p[1] * (GLOBE_R + 3), p[2] * (GLOBE_R + 3)]; eye.kick(0.8, 0); fx?.burst("confetti", at, p, 1.6); fx?.burst("snow", at, p, 1.5); break; }
      }
    },
    project(p) { v.set(...p).project(eye.camera); return v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; },
    pick(x, y, reach) { return !live ? null : (reach && now1 ? finger.thing(x, y, reach, eye.still, space, now1, place) : null) ?? finger.at(x, y, eye.still, space, now1, place); },
    resize(w, h, ratio) { eye.camera.aspect = w / h; picture.resize(w, h, ratio); },
    setSide(side) { eye.setSide(side); },
    setTier(t) { tier = t; picture.setTier(t, false); sky.setTier(t); globe?.setTier(t); fx?.setTier(t); },
    setCalm(on) { calm = on; egg?.setCalm(on); fx?.setCalm(on); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 }),
    levels: () => fx?.levels ?? null,
    dispose() { egg?.dispose(); globe?.dispose(); cave?.dispose(); far?.dispose(); sky.dispose(); fx?.dispose(); for (const e of Object.values(envs)) e.dispose(); setEnv(null); picture.dispose(); },
  };
  return api;
}

/** The state between two steps of the rules. Only what moves is mixed. */
function between(a: LevelState, b: LevelState, t: number): LevelState {
  const m = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t], turn = (x: V3, y: V3): V3 => { const r = m(x, y), l = Math.hypot(...r) || 1; return [r[0] / l, r[1] / l, r[2] / l]; };
  const old = new Map(a.things.map((x) => [x.id, x.pos])), shot = new Map(a.shots.map((x) => [x.id, x.pos]));
  return {
    ...b,
    rocket: { ...b.rocket, pos: m(a.rocket.pos, b.rocket.pos), nose: turn(a.rocket.nose, b.rocket.nose), up: turn(a.rocket.up, b.rocket.up), view: a.rocket.view && b.rocket.view ? turn(a.rocket.view, b.rocket.view) : b.rocket.view, bank: a.rocket.bank + (b.rocket.bank - a.rocket.bank) * t },
    things: b.things.map((x) => (old.has(x.id) ? { ...x, pos: m(old.get(x.id)!, x.pos) } : x)), shots: b.shots.map((x) => (shot.has(x.id) ? { ...x, pos: m(shot.get(x.id)!, x.pos) } : x)),
    jet: { ...b.jet, from: m(a.jet.from, b.jet.from), to: a.jet.on && b.jet.on ? m(a.jet.to, b.jet.to) : b.jet.to },
    boss: a.boss && b.boss ? { ...b.boss, pos: m(a.boss.pos, b.boss.pos), nose: turn(a.boss.nose, b.boss.nose), t: a.boss.act === b.boss.act ? a.boss.t + (b.boss.t - a.boss.t) * t : b.boss.t } : b.boss,
    party: a.party + (b.party - a.party) * t,
  };
}
