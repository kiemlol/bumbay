import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Plaza, places } from '../src/plaza.js'
import { river, fountain, blocked } from '../src/town.js'
import { dt } from '../src/rules.js'
import { speaker, nearSpeaker, trackTime } from '../src/station.js'
import { destinations, lakeRoute } from '../src/camp/map.js'
import { passable } from '../src/camp/geography.js'

test('The cabinet faces the river and players walk to the front of it to choose a song', () => {
  const g = new Plaza()
  const i = places.findIndex((p) => p.id === 'radio')
  const { x, z, yaw } = speaker
  assert.ok(Math.hypot(x - fountain.x, z - fountain.z) < 10)
  assert.ok((river.z - z) * Math.cos(yaw) > 0)
  assert.ok(blocked(x, z))
  g.explore(i)
  for (let n = 0; n < 1600 && g.active < 0; n++) g.step({}, dt)
  assert.equal(g.active, i)
  assert.ok((g.hero.z - z) * Math.cos(yaw) > 1.4)
  assert.ok(nearSpeaker({ ...g.hero, zone: 'port' }))
})

test('The same shared clock rolls over even after many loops and skips unready media', () => {
  assert.equal(trackTime(1000, 2000, 10), 0)
  assert.equal(trackTime(1000, 0, Infinity), 0)
  assert.equal(trackTime(1000, 0, NaN), 0)
  assert.equal(trackTime(32001000, 500, 10), 0.5)
})

test('All eight camp shortcuts are reachable on the same collision field as the joystick', () => {
  for (const [name, x, z, a] of destinations) {
    let p = { x: 0, z: 8 }
    for (const v of lakeRoute(p, x, z, a)) {
      const n = Math.ceil(Math.hypot(v.x - p.x, v.z - p.z) * 5)
      for (let i = 1; i <= n; i++)
        assert.ok(passable(p.x + ((v.x - p.x) * i) / n, p.z + ((v.z - p.z) * i) / n), name)
      p = v
    }
    assert.deepEqual([p.x, p.z, p.a], [x, z, a], name)
  }
})

test('A delayed frame does not replay the dance. A deliberate pause resumes at the right offset', async (t) => {
  const { soundOn, unlock, danceAudio } = await import('../src/effects.js')
  const offsets = []
  const node = {
    connect() {
      return node
    },
    start(_, offset) {
      offsets.push(offset)
    },
    stop() {},
    gain: { setTargetAtTime() {} },
  }
  let context
  class Context {
    state = 'running'
    currentTime = 0
    constructor() {
      context = this
    }
    createBufferSource() {
      return { ...node }
    }
    createGain() {
      return { ...node }
    }
    async decodeAudioData() {
      return { duration: 14.517 }
    }
  }
  globalThis.window = { AudioContext: Context }
  globalThis.AudioContext = Context
  t.after(() => {
    delete globalThis.window
    delete globalThis.AudioContext
  })
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('audio'))
  soundOn(true)
  const dance = { age: 0.25 }
  assert.equal(danceAudio(dance), 0)
  unlock()
  assert.equal(request.mock.callCount(), 0)
  assert.equal(danceAudio(dance), 0)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(request.mock.callCount(), 1)
  assert.equal(request.mock.calls[0].arguments[0], './radio/dance.m4a')
  assert.ok(danceAudio(dance))
  context.currentTime = 0.8
  dance.age = 0.45
  assert.ok(danceAudio(dance))
  assert.deepEqual(offsets, [0.25])
  assert.equal(danceAudio(dance, true), 0)
  context.currentTime += 7
  assert.ok(danceAudio(dance))
  assert.deepEqual(offsets, [0.25, 0.45])
  dance.stopping = true
  assert.equal(danceAudio(dance), 0)
})
