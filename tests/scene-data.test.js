import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTown, roomMeshes, packGeometry, restoreGeometry } from '../src/scene-data.js'

const base = 'https://test.invalid/'
test('Town requests only exteriors. Room progress measures streamed bytes and transfers real meshes', async (t) => {
  const names = []
  const lake = readFileSync('public/lake.bin')
  const empty = new Uint8Array([2, 0, 0, 0, 123, 125])
  t.mock.method(globalThis, 'fetch', async (url) => {
    names.push(url.pathname)
    const bytes = url.pathname === '/lake.bin' ? lake : empty
    const body = new ReadableStream({
      start(controller) {
        const half = Math.floor(bytes.byteLength / 2)
        controller.enqueue(bytes.subarray(0, half))
        controller.enqueue(bytes.subarray(half))
        controller.close()
      },
    })
    return new Response(body, { headers: { 'Content-Length': String(bytes.byteLength) } })
  })
  const town = []
  await loadTown(base, (part) => town.push(part))
  assert.ok(town[0] > 0 && town[0] < 1)
  assert.equal(town.at(-1), 1)
  assert.deepEqual(
    town,
    town.toSorted((a, b) => a - b)
  )
  assert.deepEqual(names, ['/bay.bin', '/palace.bin'])
  const progress = []
  const library = await roomMeshes('camp', base, (n) => progress.push(n))
  assert.deepEqual(names, ['/bay.bin', '/palace.bin', '/lake.bin'])
  assert.ok(progress[0] >= 27 && progress[0] <= 28)
  assert.deepEqual(progress.slice(1), [48, 50])
  const { shapes, buffers } = packGeometry(library)
  const name = Object.keys(library)[0]
  const source = library[name]
  const expected = source.attributes.position.getX(0)
  const restored = restoreGeometry(structuredClone(shapes, { transfer: buffers }))[name]
  assert.equal(source.attributes.position.array.byteLength, 0)
  assert.equal(restored.attributes.position.getX(0), expected)
  assert.equal(restored.attributes.color.normalized, true)
  assert.deepEqual(restored.boundingBox, source.boundingBox)
  assert.deepEqual(restored.boundingSphere, source.boundingSphere)
  assert.ok(restored.index.count > 0)
  await roomMeshes('casino', base, () => {})
  assert.equal(names.at(-1), '/cafe.bin')
  await roomMeshes('garage', base, () => {})
  assert.equal(names.at(-1), '/salon.bin')
})
test('Incomplete room responses reject before a scene can be cached', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('partial', { headers: { 'Content-Length': '1024' } })
  )
  await assert.rejects(
    roomMeshes('camp', base, () => {}),
    /chưa đầy đủ/
  )
})
