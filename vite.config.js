import { installCafe } from './server/local.js'
export default {
  plugins: [{ name: 'bump-bay-cafe', configureServer: installCafe, configurePreviewServer: installCafe }],
}
