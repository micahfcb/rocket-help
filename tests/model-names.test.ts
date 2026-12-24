// The models of all packs share one list of names. A name in two packs takes the model away from a planet that is done, without any error.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import { PACKS } from "../src/scene/models.ts";

const root = new URL("..", import.meta.url), folder = new URL("public/models/", root);
/** Every name that more than one owner has. */
function twice(list: [owner: string, names: string[]][]): string[] {
  const owners = new Map<string, string[]>();
  for (const [owner, names] of list) for (const n of names) owners.set(n, [...(owners.get(n) ?? []), owner]);
  return [...owners].filter(([, o]) => o.length > 1).map(([n, o]) => `${n}: ${o.join(", ")}`);
}
/** The file names of the bosses and friends, who have loaders of their own: `bossFiles("light")` or `bytes(`egg...`)`. */
function ownLoaders(): string[] {
  const cast = new URL("src/scene/cast/", root), found = new Set<string>();
  for (const f of readdirSync(cast)) if (f.endsWith(".ts")) for (const m of readFileSync(new URL(f, cast), "utf8").matchAll(/(?:bossFiles\("|bytes\(`)([a-z]+)/g)) found.add(m[1]);
  return [...found];
}
/** The meshes in a file of the packs. */
function meshes(file: string): string[] {
  const data = inflateSync(readFileSync(new URL(file, folder))), size = data.readUInt32LE(0);
  return (JSON.parse(data.subarray(4, 4 + size).toString()) as { meshes: { name: string }[] }).meshes.map((m) => m.name);
}

test("every model name is in one pack only", () => {
  assert.deepEqual(twice(Object.entries(PACKS).map(([pack, def]) => [pack, def.names])), []);
});
test("no pack has the file name of a boss or a friend", () => {
  const own = ownLoaders(); assert.ok(own.length >= 5, `only ${own} found`);
  assert.deepEqual(own.filter((n) => n in PACKS), []);
});
test("every mesh in the files belongs to one pack, and every listed name is in its file", () => {
  const there = Object.keys(PACKS).filter((p) => readdirSync(folder).includes(`${p}.bin`)), files = there.map((p): [string, string[]] => [p, meshes(`${p}.bin`)]);
  assert.ok(there.length >= 15); assert.deepEqual(twice(files), []);
  for (const [pack, names] of files) assert.deepEqual(PACKS[pack].names.filter((n) => !names.includes(n)), [], `${pack}.bin has not all names`);
});
