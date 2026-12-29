import { phoneEndpoint } from './phone.js'
import { endpoint } from './cafe.js'
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/phone') return phoneEndpoint(request, env.DB)
    if (new URL(request.url).pathname === '/api/cafe') return endpoint(request, env.DB)
    return env.ASSETS.fetch(request)
  },
}
