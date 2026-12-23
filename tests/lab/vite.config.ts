/** A second development server beside others: its own cache, and edits never reload a running game. A reload shows them. */
import { mergeConfig, type Plugin } from "vite";
import base from "../../vite.config.ts";

const calm: Plugin = {
  name: "no-reload-while-playing",
  handleHotUpdate({ modules, server }) { for (const m of modules) server.moduleGraph.invalidateModule(m); return []; },
};
export default mergeConfig(base, { cacheDir: "node_modules/.vite-rules", plugins: [calm] });
