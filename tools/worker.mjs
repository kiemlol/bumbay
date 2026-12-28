// Run after the Vite client build. Keep the larger Blender archives on the
// asset binding. Only the rules, room and API endpoint run inside the worker.
import { build } from 'vite'
import { mkdir, cp, readdir, rename, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { localCafe } from '../server/local.js'

const files = await readdir('dist')
assert(files.includes('cafe.bin') && files.includes('index.html'))
await mkdir('dist/client')
for (const file of files) {
  if (file !== 'BumpBay.html') await rename('dist/' + file, 'dist/client/' + file)
}
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: 'server/worker.js',
    outDir: 'dist/server',
    rollupOptions: { output: { entryFileNames: 'index.js', format: 'es', inlineDynamicImports: true } },
  },
})
await cp('drizzle', 'dist/drizzle', { recursive: true })
const js = await readFile('dist/server/index.js', 'utf8')
const worker = (await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))).default
const api = 'http://localhost/api/cafe'
const reply = await worker.fetch(
  new Request(api, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'a'.repeat(48), pose: {}, type: 'sync' }),
  }),
  { DB: localCafe() }
)
assert.equal((await reply.json()).tables.length, 8)
console.log('Verified the worker and local café schema')
