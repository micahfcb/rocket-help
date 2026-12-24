declare const ASSET_VERSION: string;
/** One version for all files of public/, made from their content at build time (vite.config.ts). So files of two builds never mix. */
const VERSION = typeof ASSET_VERSION === "string" ? `?v=${ASSET_VERSION}` : "";
/** The address of a file in public/. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}${VERSION}`;

/** When something last arrived from the server, on the clock of `performance.now()`. The loading page tells a slow connection from a dead one by it. */
let arrived = 0;
export const lastArrival = (): number => arrived;

/** Everything that waits for its next try, or for a server that is silent. */
const waiting = new Set<() => void>();
/** Asks again now for all that is lost or stands still. The big button on the loading page does it. */
export function hurry(): void { for (const f of [...waiting]) f(); }

/** Ends after `ms`, or as soon as somebody is in a hurry. */
export const wait = (ms: number): Promise<void> => new Promise((done) => {
  const end = () => { clearTimeout(clock); waiting.delete(end); done(); }, clock = setTimeout(end, ms);
  waiting.add(end);
});

/** A server that sends nothing for so long, in milliseconds, has lost us. A slow one that still sends is never cut off. */
const SILENT = 20000, HURRIED = 3000;

/** One try. The body is read here, because a download can also break off in the middle. */
async function once(url: string): Promise<{ status: number; answer?: Response }> {
  const stop = new AbortController(); let last = performance.now(), clock = setTimeout(() => stop.abort(), SILENT);
  const heard = () => { last = arrived = performance.now(); clearTimeout(clock); clock = setTimeout(() => stop.abort(), SILENT); };
  const pushed = () => { if (performance.now() - last > HURRIED) stop.abort(); };
  waiting.add(pushed);
  try {
    const r = await fetch(url, { signal: stop.signal }), parts: Uint8Array<ArrayBuffer>[] = [];
    if (!r.ok) return { status: r.status };
    heard();
    for (const reader = r.body!.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); heard(); }
    return { status: r.status, answer: new Response(new Blob(parts), { headers: { "content-type": r.headers.get("content-type") ?? "" } }) };
  } catch { return { status: 0 }; } finally { clearTimeout(clock); waiting.delete(pushed); }
}

/**
 * Downloads a whole file, and tries again by itself. A tablet at the edge of the Wi-Fi loses single files, and one lost file
 * would leave the loading ring standing for ever. It gives up only when the server says that there is no such file.
 */
export async function get(url: string, pause = 500): Promise<Response> {
  for (let n = 1; ; n++) {
    const { status, answer } = await once(url);
    if (answer) return answer;
    if (status >= 400 && status < 500 && status !== 408 && status !== 429 && n >= 3) throw new Error(`${url} ${status}`);
    await wait(Math.min(pause * 2 ** (n - 1), pause * 10));
  }
}
