// The viewer's own dev server: the same setup with a separate cache, so that several servers can run side by side.
// With PICTURES=<folder> it also takes the pictures that pictures.html sends, and writes them there as PNG files.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mergeConfig, type Plugin } from "vite";
import base from "../../../vite.config.ts";

const folder = process.env.PICTURES;
const savePictures = (): Plugin => ({
  name: "save-pictures",
  configureServer(server) {
    // A busy computer reports changed files late. The picture page always gets the files as they are now.
    server.middlewares.use((req, _res, next) => { if (req.url?.includes("/dev/pictures.html")) server.moduleGraph.invalidateAll(); next(); });
    server.middlewares.use("/__save/", (req, res) => {
      const name = /^\/([a-z0-9-]+)\.png$/.exec(req.url ?? "")?.[1], parts: Buffer[] = [];
      if (!folder || !name || req.method !== "POST") { res.statusCode = 400; res.end("Start the server with PICTURES=<folder>."); return; }
      req.on("data", (d: Buffer) => parts.push(d));
      req.on("end", () => { mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, `${name}.png`), Buffer.concat(parts)); res.end("saved"); });
    });
  },
});

// While pictures are made, a changed file must not load the page again.
export default mergeConfig(base, { root: join(import.meta.dirname, "../../.."), cacheDir: join(tmpdir(), "rocket-help-ui-vite"), server: folder ? { hmr: false } : {}, plugins: [savePictures()] });
