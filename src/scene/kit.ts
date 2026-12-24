/**
 * The door to the models and the effects, which other files deliver. While a part is missing, a gray stand-in
 * takes its place, so that the scene always runs.
 */
import { Group, InstancedMesh, Mesh, type BufferGeometry, type Camera, type Material, type Object3D, type Scene, type Texture, type WebGLRenderer } from "three";
import type { Fire, FxApi, LevelSetup, Opening, Shot, Tier, V3 } from "../contract.ts";
import { standIn } from "./standins.ts";
import type { Finish } from "./shade.ts";

type Models = { loadModels(names: string[], tier: Tier): Promise<void>; geometryOf(name: string): BufferGeometry; model(name: string): Object3D; instanced(name: string, count: number): InstancedMesh | InstancedMesh[]; foldLegs?(copy: Object3D, fold: number): void; setTank?(copy: Object3D, level: number): void; spinWheels?(car: Object3D, angle: number): void; disposeModels?(names: string[]): void; restModels?(names: string[], reliefOnly?: boolean): boolean; stateOfModels?(names: string[]): "away" | "ready" | "there"; pourModels?(names: string[], relief: boolean, renderer: WebGLRenderer, show: boolean): boolean; stirModels?(names: string[]): Promise<unknown>; wakeModels?(names: string[], upload: (t: Texture) => void): boolean; changedMaterial?(name: string, change: NonNullable<Finish["extra"]>): Material };
export type Fx = Omit<FxApi, "fires" | "smoke"> & { smoke(opening: Opening | null, call?: number, nose?: readonly V3[] | null, lid?: boolean): void; ailing(pos: V3, amount: number): void; fires(list: readonly Fire[], threat?: (i: number) => number, high?: (p: V3) => number): void; clear(): void; setCalm(on: boolean): void; setSmoke(color: V3): void; rainbow(pos: V3): void; setBlue(on: boolean): void; setDry(on: boolean): void; shots(list: readonly Shot[]): void; wear(wear: LevelSetup["wear"]): void; launchCloud(pos: V3, up: V3, power: number): void; streaks(way: V3, amount: number): void; levels: { jet: number; flame: number; hiss: number; tips: number; splash: number; drips: number }; prewarm(renderer: WebGLRenderer): void; setTier(t: Tier): void; dispose(): void };
type FxModule = { createFx(on: { scene: Scene; camera: Camera; tier: Tier }): Fx };

const modelFile = import.meta.glob<Models>("./models.ts"), fxFile = import.meta.glob<FxModule>("./fx/index.ts");
let models: Models | null = null;
const ready = new Set<string>();

/** Loads what exists. Returns the names that are still missing. */
export async function loadKit(names: string[], tier: Tier): Promise<string[]> {
  models ??= (await modelFile["./models.ts"]?.()) ?? null;
  const missing: string[] = [];
  await Promise.all(names.filter((n) => !ready.has(n)).map(async (name) => {
    try { if (!models) throw new Error("no models yet"); await models.loadModels([name], tier); models.geometryOf(name); ready.add(name); } catch { missing.push(name); }
  }));
  return missing;
}
/** Frees models that the next place does not need. */
export function dropKit(names: string[]): void { const there = names.filter((n) => ready.has(n)); if (there.length) models?.disposeModels?.(there); for (const n of there) ready.delete(n); }
export const has = (name: string) => ready.has(name);
/** Packs that take turns on the graphics card: `restKit` takes one off (or only its reliefs), `stirKit` unpacks one beside the game, `wakeKit` puts it back in one go, and says false while it is not unpacked yet. */
export const restKit = (names: string[], reliefOnly = false) => models?.restModels?.(names.filter(has), reliefOnly) ?? false;
export const stirKit = (names: string[]) => models?.stirModels?.(names.filter(has));
export const wakeKit = (names: string[], upload: (t: Texture) => void): boolean => models?.wakeModels?.(names.filter(has), upload) ?? true;
export const kitState = (names: string[]) => models?.stateOfModels?.(names.filter(has)) ?? "there";
/** Sends the colours, then the reliefs, to the card in strips, one in each frame. True when all are there. `show`: from then on the models wear them. */
export const pourKit = (names: string[], relief: boolean, renderer: WebGLRenderer, show: boolean): boolean => models?.pourModels?.(names.filter(has), relief, renderer, show) ?? true;

/** One posable copy. */
export function thing(name: string): Object3D {
  if (models && ready.has(name)) return models.model(name);
  const g = new Group(); g.name = name; for (const p of standIn(name)) g.add(new Mesh(p.shape, p.material)); return g;
}
/** Legs of a rocket, 0 stands to 1 flies, and the water in its tank, 0 to 1. */
export function poseRocket(copy: Object3D, fold: number, tank: number): void { models?.foldLegs?.(copy, fold); models?.setTank?.(copy, tank); }
/** Turns the wheels of a racing car, in radians. */
export function spin(car: Object3D, angle: number): void { models?.spinWheels?.(car, angle); }
/** The material of a loaded model with one more change, or null while the model is missing. */
export const changed = (name: string, change: NonNullable<Finish["extra"]>): Material | null => (ready.has(name) ? models?.changedMaterial?.(name, change) ?? null : null);
/** Many copies in few draw calls. */
export function many(name: string, count: number): InstancedMesh[] {
  if (models && ready.has(name)) return [models.instanced(name, count)].flat();
  return standIn(name).map((p) => new InstancedMesh(p.shape, p.material, count));
}

export async function loadFx(on: { scene: Scene; camera: Camera; tier: Tier }): Promise<Fx | null> {
  const file = await fxFile["./fx/index.ts"]?.(); return file ? file.createFx(on) : null;
}
