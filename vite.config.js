import { installCafe } from './server/local.js'
export default ({ mode }) => ({
  plugins: [{ name: 'bump-bay-cafe', configureServer: installCafe, configurePreviewServer: installCafe }],
  // The VM can stream the game independently of the small welcome module.
  // Keep the portable build self-contained for file:// play.
  build: { rollupOptions: { output: { inlineDynamicImports: mode !== 'vm' } } },
})
