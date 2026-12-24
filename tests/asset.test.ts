import { test } from "node:test";
import assert from "node:assert/strict";

(import.meta as { env?: unknown }).env = { BASE_URL: "/" };
const { get } = await import("../src/asset.ts");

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
