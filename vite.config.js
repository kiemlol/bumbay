import { fileURLToPath } from 'node:url'
import { installCafe } from './server/local.js'
import { collisionVersion } from './server/collision-version.js'
export default ({ mode }) => ({
  define: { __BAY_COLLISION__: JSON.stringify(collisionVersion) },
  plugins: [{ name: 'bump-bay-cafe', configureServer: installCafe, configurePreviewServer: installCafe }],
  // In a single file, Rollup inlines entry.js's dynamic import and tries to
  // read main's namespace while its top-level WebGL initialization is pending.
  // main.js already imports startup.js, and file:// has no station to wait for.
  resolve: {
    alias:
      mode === 'offline' ? { '/src/entry.js': fileURLToPath(new URL('./src/main.js', import.meta.url)) } : {},
  },
  // The VM can stream the game independently of the small welcome module.
  // Keep the portable build self-contained for file:// play.
  build: { rollupOptions: { output: { inlineDynamicImports: mode !== 'vm' } } },
})
