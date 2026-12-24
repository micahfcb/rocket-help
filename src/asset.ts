declare const ASSET_VERSION: string;
/** One version for all files of public/, made from their content at build time (vite.config.ts). So files of two builds never mix. */
const VERSION = typeof ASSET_VERSION === "string" ? `?v=${ASSET_VERSION}` : "";
/** The address of a file in public/. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}${VERSION}`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Downloads a whole file, and tries again by itself. A tablet at the edge of the Wi-Fi loses single files, and one lost file
 * would leave the loading ring standing for ever. It gives up only when the server says that there is no such file.
 */
export async function get(url: string, pause = 500): Promise<Response> {
  for (let n = 1; ; n++) {
    let status = 0;
    const stop = new AbortController(), clock = setTimeout(() => stop.abort(), 60000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      status = r.status;
      // The body is read here, because a download can also break off in the middle.
      if (r.ok) return new Response(await r.arrayBuffer(), { headers: { "content-type": r.headers.get("content-type") ?? "" } });
    } catch { status = 0; } finally { clearTimeout(clock); }
    if (status >= 400 && status < 500 && status !== 408 && status !== 429 && n >= 3) throw new Error(`${url} ${status}`);
    await wait(Math.min(pause * 2 ** (n - 1), pause * 10));
  }
}
