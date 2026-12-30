import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startupProgress } from '../src/launch.js'
import { readBytes } from '../src/load-bytes.js'

test('Concurrent downloads only advance the welcome meter and the first frame completes it', () => {
  const reported = []
  const load = startupProgress((value, label) => reported.push({ value, label }))
  load('client', 1 / 6)
  load('client')
  load('town', 0.5)
  load('crew', 0.4)
  load('fleet', 0.7)
  load('town', 0.1)
  load('town')
  load('crew')
  load('physics')
  load('scene')
  load('fleet', 1.1)
  load('models')
  load('chart')
  load('draw')
  assert.equal(reported[0].value, 1)
  assert.equal(reported.at(-1).value, 97)
  load('frame')
  load('frame')
  assert.deepEqual(reported.at(-1), { value: 100, label: 'Sẵn sàng!' })
  for (let i = 1; i < reported.length; i++) assert.ok(reported[i].value > reported[i - 1].value)
})

test('Compressed and unknown byte counts do not produce misleading progress or truncate the asset', async () => {
  for (const headers of [{}, { 'Content-Length': '1', 'Content-Encoding': 'br' }]) {
    const bytes = await readBytes(new Response('Bump Bay', { headers }), () => assert.fail())
    assert.equal(new TextDecoder().decode(bytes), 'Bump Bay')
  }
})
