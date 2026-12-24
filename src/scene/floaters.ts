/** Everything that floats or flies: found things, sprinkles, presents, shots. All come from pools. */
import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, CapsuleGeometry, Mesh, Object3D, Quaternion, SphereGeometry, Vector3, Euler, type Camera } from "three";
import type { LevelState, Shot, Thing } from "../contract.ts";
import { createMonster, type Monster } from "./cast/monster.ts";
import { UPSCREEN } from "./fx/fires.ts";
import { createHeart } from "./heart.ts";
import { has, many, spin as spinWheels, thing } from "./kit.ts";
import { createHalos, dress, ROLES, undress, type Role } from "./prize.ts";
import { finish } from "./shade.ts";
import { createSnapper, type Snapper } from "./snapper.ts";
import { createWaxLump, type WaxLump } from "./waxlump.ts";

const SWEETS = ["#ff4d6a", "#ffc928", "#38c8ff", "#5fe07a", "#ff86d0", "#ffffff"].map((c) => new Color(c));
/** Model for a kind and its look. */
const LOOKS: Record<string, number> = { land: 3, ornament: 3, present: 3, shell: 3, block: 4 };
const nameOf = (kind: string, skin: number) => (LOOKS[kind] ? kind + (skin % LOOKS[kind]) : kind === "plant" ? "spaceplant" : kind);
/** How many of each can be in sight. They are made while loading. */
const READY: Record<string, number> = { land0: 4, land1: 6, land2: 4, ornament0: 2, ornament1: 2, ornament2: 2, present0: 5, present1: 5, present2: 5, shell0: 2, shell1: 2, shell2: 2, wheel: 4, star: 4, racecar: 2, monster: 2, icechunk: 3, heart: 1 };
/** Instead of eggshells, on the way to the ice planet. */
const READY_ICE: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, icechunk: 5, block0: 1, block1: 1, block2: 1, block3: 1, plant: 2 };
/** On the way to the red planet: the dark feather of the clue. */
const READY_RED: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, feather: 2, drop: 1 };
const READY_GREEN: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, drop: 1 };
/** On the way to the orange planet: what the hungry teeth have left. */
const READY_ORANGE: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, apple: 2, landbite: 2, snapper: 1, drop: 1 };
/** On the way to the honey planet: lumps of wax with a lid. */
const READY_HONEY: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, waxlump: 5, drop: 1 };
/** On the way to the sea, the autumn and the vegetable planet there is nothing more: sea-floats.ts, autumn-floats.ts and farm-floats.ts have their own. */
const READY_SEA: Record<string, number> = { ...READY, shell0: 0, shell1: 0, shell2: 0, drop: 1 };
const SPIN: Record<string, number> = { apple: 0.25, landbite: 0, snapper: 0, wheel: 0.7, star: 1.1, ornament: 0.35, land: 0.12, present: 0.4, racecar: 0, monster: 0.1, icechunk: 0.2, shell: 0.3, heart: 0, block: 0.22, plant: 0, feather: 0, drop: 0 };
/** The big piece of land is in the way, the small ones can be carried. */
const roleOf = (kind: string, skin: number): Role | null => (kind === "block" || kind === "plant" || kind === "feather" || kind === "drop" || kind === "apple" || kind === "landbite" || kind === "snapper" || kind === "waxlump" ? null : kind === "icechunk" || kind === "monster" || (kind === "land" && skin % 3 === 1) ? "dodge" : kind === "shell" ? "clue" : "catch");
/** Drawn larger than the rules count them, so that small prizes can be read. Things to dodge keep their true size. */
const DRAWN: Record<string, number> = { wheel: 1.4, star: 1.45, ornament: 1.35, land: 1.25, present: 1.15, shell: 1.5, heart: 1.3, feather: 2.6, apple: 1.6, waxlump: 0.75 };
const GOLD = new Color("#ffc23a"), GO = new Color("#58ffb0"), AMBER = new Color("#ffab4a"), ROSE = new Color("#ff5a78"), ALARM = new Color("#ff2a12"), PETAL = new Color("#e07aff"), DOWN = new Color("#fff4ff"), DARK = new Color("#2a2140"), WHITE = new Color("#fffaf4"), WATER = new Color("#7fe4ff");
/** Strength of the halos where the game is: strongest in the deep sky. */
export type Place = "climb" | "globe" | "inside" | "boss";
const GLOW: Record<Place, number> = { climb: 0.95, globe: 0.3, inside: 0.7, boss: 0.7 };
const SWEET_MOST = 90, OTHERS = new Set<string>(["lamp", "honeydrop", "buoy", "parasol", "puffball", "sprout", "signal", "mirrorball"]);

/** A ball of lake water, for as long as the pack has no model of it. */
let ball: Mesh | null = null;
const waterBall = () => (ball ??= new Mesh(new SphereGeometry(1, 28, 18), finish(new MeshStandardMaterial({ color: "#38b4ea", roughness: 0.06, emissive: "#0a4a78", emissiveIntensity: 0.7 }), { extra: ROLES.catch }))).clone();

export type Floaters = { group: Group; /** Makes the pools. Call when the models are loaded. */ fill(kind?: { cold?: boolean; dry?: boolean; wet?: boolean; town?: boolean; honey?: boolean; sea?: boolean; fall?: boolean; farm?: boolean; tree?: boolean }): void; /** Lets go of all models. */ empty(): void; update(state: LevelState, time: number, place: Place, camera: Camera): void };

export function createFloaters(): Floaters {
  const group = new Group(); group.name = "floaters";
  const pools = new Map<string, Object3D[]>(), used = new Map<string, number>(), halos = createHalos(); group.add(halos.mesh);
  const sweets = new InstancedMesh(new CapsuleGeometry(0.085, 0.27, 4, 10), finish(new MeshStandardMaterial({ roughness: 0.25 }), { extra: ROLES.catch }), SWEET_MOST);
  sweets.frustumCulled = false; for (let i = 0; i < SWEET_MOST; i++) sweets.setColorAt(i, SWEETS[i % 6]); group.add(sweets);
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(), lit = SWEETS.map((c) => c.clone().lerp(new Color("#fff2d0"), 0.35));
  /** Up, away from the planet, and a little toward the eye, so that the top is seen and not the belly. */
  const lean = (x: number, y: number, z: number, eye: Camera) => { const c = eye.position, l = Math.hypot(x, y, z) || 1, d = Math.hypot(c.x - x, c.y - y, c.z - z) || 1; return p.set(x / l + (0.9 * (c.x - x)) / d, y / l + (0.9 * (c.y - y)) / d, z / l + (0.9 * (c.z - z)) / d).normalize(); };
  const cinders: Object3D[] = [], tone = new Color();
  const monsters = new Map<Object3D, Monster>(), snappers = new Map<Object3D, Snapper>(), lumps = new Map<Object3D, WaxLump>();
  /** On the way to the pink tree soft lumps of snow fly instead of rocks. */
  let snowy = false; const lump = (skin: number) => { const o = new Group(), x = thing(`snow${skin % 2}`); x.position.y = -0.35; o.add(x); return o; };
  const take = (kind: string, skin: number) => {
    const name = nameOf(kind, skin), n = used.get(name) ?? 0; used.set(name, n + 1);
    let pool = pools.get(name); if (!pool) { pool = []; pools.set(name, pool); }
    if (!pool[n]) {
      if (kind === "monster" && has(name)) { const x = createMonster(); pool[n] = x.root; monsters.set(x.root, x); } else if (kind === "snapper") { const x = createSnapper(); pool[n] = x.root; snappers.set(x.root, x); } else if (kind === "waxlump") { const x = createWaxLump(); pool[n] = x.root; lumps.set(x.root, x); } else pool[n] = kind === "heart" ? createHeart() : kind === "feather" ? painted(name) : kind === "drop" && !has("drop") ? waterBall() : kind === "land" && snowy ? lump(skin) : thing(name);
      const role = roleOf(kind, skin); if (role && kind !== "monster" && kind !== "heart") dress(kind === "land" && snowy ? `snow${skin % 2}` : name, pool[n], role); group.add(pool[n]); }
    pool[n].visible = true; return pool[n];
  };
  /** One copy with a colour of its own. */
  const painted = (name: string) => { const o = new Group(); for (const x of many(name, 1)) { x.setMatrixAt(0, m.identity()); x.setColorAt(0, WHITE); x.frustumCulled = false; o.add(x); } return o; };
  const put = (t: Thing | Shot, skin: number, spin: number, time: number) => {
    const o = take(t.kind, skin); o.position.set(t.pos[0], t.pos[1], t.pos[2]);
    o.rotation.set(Math.sin(t.id * 7.1) * 0.6 + time * spin * 0.6 * (t.id % 2 ? 1 : -1), t.id * 2.4 + time * spin, Math.cos(t.id * 3.3) * 0.5 + time * spin * 0.3);
    return o;
  };
  const empty = () => { monsters.clear(); snappers.clear(); for (const x of lumps.values()) x.dispose(); lumps.clear(); for (const pool of pools.values()) for (const o of pool) group.remove(o); pools.clear(); undress(); for (const o of cinders) group.remove(o); cinders.length = 0; };
  return {
    group, empty,
    fill({ cold, dry, wet, town, honey, sea, fall, farm, tree } = {}) {
      empty(); snowy = !!tree && has("snow0");
      for (let i = 0; i < 3; i++) { const o = thing("land2"); dress("land2", o, "dodge"); o.scale.setScalar(0.85); o.visible = false; cinders.push(o); group.add(o); }
      for (const [name, count] of Object.entries(cold ? READY_ICE : dry ? READY_RED : wet ? READY_GREEN : town ? READY_ORANGE : honey ? READY_HONEY : sea || fall || farm || tree ? READY_SEA : READY)) { used.clear(); const kind = name.replace(/\d$/, ""), skin = kind === name ? 0 : Number(name.slice(-1)); for (let i = 0; i < count; i++) take(kind, skin).visible = false; }
    },
    update(state, time, place, camera) {
      used.clear(); halos.begin(); let n = 0; const glow = GLOW[place];
      for (const t of state.things) {
        const [x, y, z] = t.pos; if (OTHERS.has(t.kind) || (t.kind === "racecar" && t.skin === 1)) continue; // bounce.ts draws the lamp with its beam, cave/dome.ts the honey rain, sea-floats.ts the buoys and the shy umbrellas, autumn-floats.ts the puffballs, farm-floats.ts the carrots in balls of earth, race-floats.ts the traffic lights and the row of cars
        if (t.kind === "sprinkle") {
          if (n >= SWEET_MOST) continue;
          const big = place === "climb" ? 2.1 : 1.5;
          sweets.setMatrixAt(n, m.compose(p.set(x, y, z), q.setFromEuler(e.set(t.id + time * 0.9, t.id * 2.1 + time * 0.6, t.id)), s.setScalar(big))); sweets.setColorAt(n, SWEETS[t.skin % 6]); n++;
          halos.add(x, y, z, 0.8 * big / 2, lit[t.skin % 6], glow * 0.8, t.id * 0.37, false); continue;
        }
        const role = roleOf(t.kind, t.skin), o = put(t, t.skin, SPIN[t.kind] ?? 0.3, time), k = (role === "dodge" ? 1 : DRAWN[t.kind] ?? 1) * t.r; o.scale.setScalar(k);
        if (t.kind === "racecar") {
          // It drives up the path, tail to the player, and leans into its turns.
          if (place === "globe") o.quaternion.setFromUnitVectors(s.set(0, 1, 0), lean(x, y, z, camera)).multiply(q.setFromEuler(e.set(0.1, t.id * 2.4 + time * 0.3, 0.15)));
          else o.rotation.set(-1.25, 0, Math.sin(time * 0.9 + t.id) * 0.25, "YXZ"); if (place !== "globe") o.rotation.y = Math.PI + Math.sin(time * 0.7 + t.id) * 0.2; o.scale.setScalar(t.r * 1.15); spinWheels(o, time * 14);
        }
        if (t.warn) { const k = t.warn * 0.2; o.position.x += Math.sin(time * 61 + t.id) * k; o.position.y += Math.sin(time * 73) * k; o.position.z += Math.sin(time * 67) * k; o.rotation.z += Math.sin(time * 57) * k * 0.4; halos.add(x, y, z, t.r * 2.1, ALARM, t.warn * (0.9 + 0.5 * Math.sin(time * 22)), t.id * 0.37, false); }
        // "Come behind me": a green light breathes around the rock. The alarm above is stronger.
        if (t.glow && !t.warn) { const beat = 0.5 + 0.5 * Math.sin(time * 3.4); o.scale.multiplyScalar(1 + 0.03 * t.glow * beat); halos.add(x, y, z, t.r * (2.15 + 0.2 * beat), GO, t.glow * (0.75 + 0.45 * beat), t.id * 0.37, false); }
        // Water in one piece: it trembles, long while it falls.
        if (t.kind === "drop") { const a = Math.sin(time * 13 + t.id) * 0.09; o.rotation.set(0, 0, Math.sin(time * 7) * 0.12); o.scale.set(k * (0.94 - a), k * (1.12 + a), k * (0.94 - a * 0.5)); halos.add(x, y, z, t.r * 1.7, WATER, 0.7, 0, false); }
        if (t.kind === "heart") { o.rotation.set(0, Math.sin(time * 1.3) * 0.55, Math.sin(time * 0.9) * 0.12); o.scale.multiplyScalar(1 + 0.09 * Math.max(0, Math.sin(time * 6.5))); }
        if (t.kind === "plant") {
          // A star cut it: the upper half springs off and floats away, turning.
          const u = o.userData as { id?: number; at?: number }; if (u.id !== t.id) { u.id = t.id; u.at = 0; } if (t.alert > 0.5 && !u.at) u.at = time;
          const top = o.getObjectByName("top"), rest = top?.userData.rest as { position: Vector3; quaternion: Quaternion } | undefined, gone = u.at ? time - u.at : 0, k = 1 - Math.exp(-gone * 2.2);
          o.rotation.set(place === "climb" ? -0.5 : 0, t.id * 0.7 + Math.sin(time * 0.5 + t.id) * 0.4, Math.sin(time * 0.8 + t.id) * 0.16);
          if (top && rest) { top.position.copy(rest.position); top.position.x += k * 0.75 + gone * 0.05; top.position.y += k * 0.55; top.quaternion.copy(rest.quaternion).multiply(q.setFromEuler(e.set(k * 0.5, gone * 0.5 * k, -k * 0.9 + (u.at ? 0 : Math.sin(time * 1.7 + t.id) * 0.07)))); }
          halos.add(x, y, z, t.r * 1.9, PETAL, glow * (u.at ? 0.35 : 0.8), t.id * 0.37, false);
        }
        if (t.kind === "feather") {
          // It rocks like something light. Where water touches it, the dark paint runs off, and under it is white fluff.
          const k = Math.min(1, t.alert), puff = 1 + 0.35 * k + 0.06 * k * Math.sin(time * 9); for (const x of (o as Group).children as InstancedMesh[]) { x.setColorAt(0, tone.copy(DARK).lerp(WHITE, k)); x.instanceColor!.needsUpdate = true; }
          o.rotation.set(-0.5 + Math.sin(time * 1.9 + t.id) * 0.25, Math.sin(time * 1.1 + t.id) * 0.5, 0.5 + Math.sin(time * 1.5) * 0.35); o.scale.set(o.scale.x * puff, o.scale.y * (1 + 0.1 * k), o.scale.z * (1 + 0.8 * k)); halos.add(x, y, z, t.r * 2, k > 0.5 ? DOWN : PETAL, glow * (0.35 + 0.5 * k), t.id * 0.37, false);
        }
        if (t.kind === "shell") {
          // The outside with the tracks is turned to the player, and sways a little.
          s.set(camera.position.x - x, camera.position.y - y, camera.position.z - z).normalize();
          o.quaternion.setFromUnitVectors(p.set(0, 1, 0), s).multiply(q.setFromEuler(e.set(Math.sin(time * 0.8 + t.id) * 0.22, 0.5 + Math.sin(time * 0.5 + t.id) * 0.3, Math.cos(time * 0.7) * 0.2)));
        }
        if (t.kind === "landbite" || t.kind === "snapper" || t.kind === "apple") {
          // The tooth marks, or the open mouth, look at the player. The shell bobs, and shakes when it cannot close.
          s.set(camera.position.x - x, camera.position.y - y, camera.position.z - z).normalize(); const hungry = t.kind === "snapper";
          o.quaternion.setFromUnitVectors(p.set(0, 0, 1), s).multiply(q.setFromEuler(e.set((hungry ? 0.22 : t.kind === "apple" ? 0.25 : 0.5) + Math.sin(time * 0.8 + t.id) * 0.12, Math.sin(time * 0.6 + t.id) * (hungry ? 0.3 : 0.5), Math.sin(time * 0.9) * 0.14)));
          if (hungry) { snappers.get(o)?.pose(t.alert, time); halos.add(x, y, z, t.r * 1.9, PETAL, glow * 0.6, t.id * 0.37, false); }
        }
        if (t.kind === "waxlump") {
          // Its lid looks at the player. The hot one trembles.
          s.set(camera.position.x - x, camera.position.y - y, camera.position.z - z).normalize(); const shake = t.skin === 1 ? 0.03 * Math.sin(time * 23) : 0;
          o.quaternion.setFromUnitVectors(p.set(0, 0, 1), s).multiply(q.setFromEuler(e.set(0.10 + Math.sin(time * 0.7 + t.id) * 0.10, Math.sin(time * 0.5 + t.id) * 0.28, Math.sin(time * 0.8) * 0.12 + shake))); lumps.get(o)?.pose(t.skin === 1, t.alert, t.steam ?? 0, time);
        }
        if (t.kind === "monster") {
          // Its face is turned to the rocket below. It floats, and never tumbles.
          const dx = state.rocket.pos[0] - x, dy = state.rocket.pos[1] - y; o.rotation.set(place === "climb" ? 1.0 : 0, Math.max(-0.7, Math.min(0.7, dx * 0.1)), Math.sin(time * 0.6 + t.id) * 0.1);
          monsters.get(o)?.pose(t.alert, time + t.id * 3.1, [Math.max(-1, Math.min(1, dx / 6)), Math.max(-1, Math.min(1, dy / 12))]);
        }
        // Over a planet only what is near glows. The rest is a part of the view.
        const eye = camera.position, near = place === "globe" ? Math.min(1, Math.max(0, (20 - Math.hypot(x - eye.x, y - eye.y, z - eye.z)) / 6)) : 1;
        if (role === "catch" && near > 0) halos.add(x, y, z, k * (t.kind === "racecar" ? 2 : 2.1), t.kind === "racecar" ? GO : t.kind === "heart" ? ROSE : place === "boss" ? AMBER : GOLD, near * glow * (t.kind === "racecar" ? 0.6 : 1) * (place === "boss" ? 0.6 : 1), t.id * 0.37, true, t.hold ?? 0);
      }
      for (const b of state.shots) { if (b.kind === "water" || b.kind === "fire" || b.kind === "gunk" || b.kind === "laser" || b.kind === "rainbow") continue; const held = (b as { held?: number }).held; put(b, 0, held === undefined ? 9 : 0, time).scale.setScalar(held === undefined ? 0.62 : 0.95 * held); }
      // A burning lump on the way up: the rock under the flames.
      let c = 0; if (place === "climb") for (const f of state.fires) if (f.size > 0.02 && cinders[c]) { const o = cinders[c++], n = UPSCREEN; o.visible = true; o.position.set(f.pos[0] - n[0] * 0.55, f.pos[1] - n[1] * 0.55, f.pos[2] - n[2] * 0.55); o.rotation.set(0.3 * Math.sin(time * 0.7), time * 0.4, 0.25); }
      for (; c < cinders.length; c++) cinders[c].visible = false;
      halos.end();
      sweets.count = n; sweets.instanceMatrix.needsUpdate = true; if (sweets.instanceColor) sweets.instanceColor.needsUpdate = true;
      for (const [name, pool] of pools) for (let i = used.get(name) ?? 0; i < pool.length; i++) pool[i].visible = false;
    },
  };
}
