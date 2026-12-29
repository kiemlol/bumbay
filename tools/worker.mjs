// Run after the Vite client build. Keep the larger Blender archives on the
// asset binding. Only the rules, room and API endpoint run inside the worker.
import { build } from 'vite'
import { mkdir, cp, readdir, rename, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { localCafe } from '../server/local.js'

const files = await readdir('dist')
assert(
  [
    'cafe.bin',
    'palace.bin',
    'lake.bin',
    'manta.bin',
    'salon.bin',
    'safari.bin',
    'roadster.bin',
    'satria.bin',
    'lime.bin',
    'index.html',
  ].every((file) => files.includes(file))
)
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
const env = { DB: localCafe() }
async function post(floor, type) {
  const reply = await worker.fetch(
    new Request(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: String(floor).repeat(48),
        floor,
        pose: { pet: floor },
        type,
        table: 0,
        stake: 10,
        game: floor === 2 ? 'xi' : 'tien',
      }),
    }),
    env
  )
  assert.equal(reply.status, 200)
  const room = await reply.json()
  assert.equal(room.tables.length, 8)
  assert.equal(room.visitors.length, 1)
  assert(!room.error, room.error)
  return room.tables[0]
}
for (const floor of [1, 2]) {
  assert.equal(await post(floor, 'sync'), null)
  await post(floor, 'sit')
  await post(floor, 'create')
  await post(floor, 'bot')
  await post(floor, 'start')
}
assert.equal((await post(1, 'sync')).game, 'tien')
assert.equal((await post(2, 'sync')).game, 'xi')
console.log('Verified the worker and separate casino floors with the local schema')

// Verify that the production bundle, including the trusted identity boundary,
// still works with the previous casino schema plus the phone migration.
const social = new Request('https://bay.local/api/phone', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'oai-authenticated-user-id': 'phone-test' },
  body: JSON.stringify({ type: 'sync', pet: 3 }),
})
const user = await worker.fetch(social, env)
assert.equal(user.status, 200)
const { hub, me } = await user.json()
assert.equal(hub.users[me].pet, 3)
assert.equal(hub.posts.length, 2)
console.log('Verified phone route, migration and authenticated profile')
for (const type of ['buyCar', 'buyCar', 'fleet']) {
  const response = await worker.fetch(
    new Request(social.url, {
      method: 'POST',
      headers: social.headers,
      body: JSON.stringify({ type, kind: 5, owner: me }),
    }),
    env
  )
  assert.equal(response.status, 200)
  const inventory = await response.json()
  assert.deepEqual(inventory.owned, [0, 1, 2, 3, 4, 5])
  assert.equal(inventory.coins, 12100)
}
console.log('Verified garage ownership and idempotent payment on the Worker')
