// Dev server for models.html only. It has its own cache, so it can run beside the server of the game:
//   npx vite --config art/viewer.vite.ts --port 5202 --strictPort --bypass-lock
import { defineConfig, type Plugin } from 'vite'
import game from '../vite.config.ts'

// Pages on this computer stay silent. The rule lives in the config of the game, and this server follows it too.
const quiet = (game.plugins as (Plugin | Plugin[])[]).flat().find((p) => p.name === 'quiet-tests')
if (!quiet) throw new Error('vite.config.ts has no quiet-tests plugin, so pages of this server could make sound')

export default defineConfig({
  root: new URL('..', import.meta.url).pathname,
  base: './',
  cacheDir: 'node_modules/.vite-viewer',
  plugins: [quiet],
  server: { host: '127.0.0.1', watch: { ignored: ['**/art/**', '**/docs/**'] } },
})
