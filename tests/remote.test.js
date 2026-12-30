import { test } from 'node:test'
import assert from 'node:assert/strict'
import { motionBuffer, peerFrames } from '../src/remote.js'
import { PerspectiveCamera, Fog, Vector3 } from 'three'
import { townHorizon } from '../src/framing.js'

test('Walking and jumping use server time between jittered samples and yaw wraps through pi', () => {
  const track = motionBuffer(130)
  const frame = (time) => [
    { id: 'guest', x: time * 0.006, z: -time * 0.002, y: time * 0.001, a: time === 0 ? 3.1 : -3.1, pet: 0 },
  ]
  const values = []
  let packet = 0
  for (let ms = 0; ms <= 980; ms += 10) {
    const arrival = packet + [0, 31, 12, 29][(packet / 70) % 4]
    if (ms >= arrival) {
      track.push(frame(packet), packet, arrival)
      packet += 70
    }
    const p = track.sample(ms)[0]
    if (ms === 170) assert.ok(Math.abs(p.a) > 3)
    if (ms >= 130) values.push(p)
  }
  for (let i = 1; i < values.length; i++) {
    assert.ok(Math.abs(values[i].x - values[i - 1].x - 0.06) < 0.003)
    assert.ok(Math.abs(values[i].y - values[i - 1].y - 0.01) < 0.001)
  }
  assert.equal(track.sample(1900)[0].x, 5.46)
  track.clear()
  assert.deepEqual(track.sample(2000), [])
})
test('Room deltas keep outfits, idle guests and discontinuities separate across floors', () => {
  const unpack = peerFrames()
  const enter = {
    wire: 2,
    reset: true,
    peers: [
      { slot: 3, id: 'x', zone: 'casino1', pet: 4, wear: [1, 2, 3, 0] },
      { slot: 4, id: 'y' },
    ],
    moves: [],
    gone: [],
  }
  const initial = unpack(enter)
  const next = unpack({ ...enter, reset: false, peers: [], moves: [[3, 2, 0, 4, 1, 0.2, 0.8]] })
  assert.equal(next.length, 2)
  assert.equal(next[0].look, 0.8)
  assert.deepEqual(next[0].wear, [1, 2, 3, 0])
  assert.equal(initial[0].x, undefined)
  assert.equal(unpack({ ...enter, reset: false, gone: [4], peers: [] }).length, 1)
  assert.equal(unpack({ ...enter, peers: [] }).length, 0)
})
test('Actual camera frustum admits overlapping players, crowds and distant avatars until opaque fog', async () => {
  const c = new Proxy({}, { get: (o, k) => o[k] ?? (() => c) })
  globalThis.document = { createElement: () => ({ getContext: () => c }) }
  try {
    const { visitorView } = await import('../src/phone/rig.js')
    const visible = visitorView()
    for (const aspect of [390 / 844, 844 / 390]) {
      const camera = new PerspectiveCamera(66, aspect, 0.18, 106)
      camera.position.set(0, 5.7, 15)
      camera.lookAt(0, 1.7, 0)
      camera.updateMatrixWorld()
      const fog = new Fog(0xffffff)
      const hero = new Vector3(0, 1.7, 0)
      townHorizon(fog, -hero.applyMatrix4(camera.matrixWorldInverse).z)
      const crowd = Array.from({ length: 39 }, (_, i) => ({
        x: 0,
        y: 0,
        z: i === 0 ? 0 : i === 1 ? -0.01 : -i * 1.3,
        id: i,
      }))
      const other = [
        { x: 0, y: 0, z: -90 },
        { x: 0, y: 0, z: 30 },
      ]
      assert.deepEqual(visible(camera, fog, [...crowd, ...other]), crowd)
      camera.lookAt(0, 1.7, 30)
      camera.updateMatrixWorld()
      assert.deepEqual(visible(camera, fog, [...crowd, ...other]), [other[1]])
    }
  } finally {
    delete globalThis.document
  }
})
