import { test } from "node:test";
import assert from "node:assert/strict";

(import.meta as { env?: unknown }).env = { BASE_URL: "/" };
const { get, hurry, lastArrival } = await import("../src/asset.ts");

/** A server that gives these answers one after the other. A number is a status, "lost" is a broken connection. */
function server(answers: (number | "lost" | "half")[]): { asked: () => number } {
  let n = 0;
  globalThis.fetch = (async () => {
    const a = answers[Math.min(n++, answers.length - 1)];
    if (a === "lost") throw new TypeError("Failed to fetch");
    if (a === "half") return new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(3)); c.error(new TypeError("cut off")); } }));
    return new Response(a === 200 ? "file" : "sorry", { status: a });
  }) as typeof fetch;
  return { asked: () => n };
}

test("a file that the server or the Wi-Fi lost is asked for again until it is there", async () => {
  const s = server([503, "lost", "half", 429, 200]);
  assert.equal(await (await get("a", 1)).text(), "file");
  assert.equal(s.asked(), 5);
});

test("a file that does not exist is given up after three tries", async () => {
  const s = server([404]);
  await assert.rejects(get("a", 1), /404/);
  assert.equal(s.asked(), 3);
});

test("who is in a hurry does not wait for the next try", async () => {
  const s = server(["lost", 200]), t = performance.now(), file = get("a", 60000);
  await new Promise((r) => setTimeout(r, 20)); assert.equal(s.asked(), 1); hurry();
  assert.equal(await (await file).text(), "file"); assert.ok(performance.now() - t < 5000);
});

test("every piece that arrives is noticed, so a slow download is not taken for a dead one", async () => {
  globalThis.fetch = (async () => new Response(new ReadableStream({ async start(c) { for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 15)); c.enqueue(new Uint8Array(2)); } c.close(); } }))) as typeof fetch;
  const before = lastArrival(), file = get("a", 1); await new Promise((r) => setTimeout(r, 40)); const half = lastArrival(); assert.ok(half > before);
  assert.equal((await (await file).arrayBuffer()).byteLength, 8); assert.ok(lastArrival() > half);
});
