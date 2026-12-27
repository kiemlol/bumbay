import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Plaza, pads, bounds } from '../src/plaza.js'
import { dt, modes } from '../src/rules.js'

function move(p, keys, n) {
  for (let i = 0; i < n; i++) {
    const entered = p.step(keys, dt)
    if (entered >= 0) return entered
  }
  return -1
}
test('The first scene is clear of all nine entrances and stationary until input', () => {
  const p = new Plaza()
  assert.equal(pads.length, 9)
  assert.equal(pads.length, modes.length)
  assert.equal(move(p, {}, 2000), -1)
  assert.equal(p.hero.x, 0)
  assert.equal(p.hero.z, 5)
})
test('Walking straight from spawn enters survival, returning does not retrigger it', () => {
  const p = new Plaza()
  assert.equal(move(p, { z: -1 }, 240), 0)
  p.reset(0)
  assert.equal(move(p, {}, 1000), -1)
  assert.equal(move(p, { z: -1, dash: true }, 100), 0)
})
test('Every map shortcut goes to its own physical pad from every spawn', () => {
  for (let from = -1; from < 9; from++)
    for (let i = 0; i < 9; i++) {
      const p = new Plaza()
      p.reset(from)
      p.visit(i)
      assert.equal(move(p, {}, 850), i, 'from ' + from + ' to ' + i)
      assert(Math.hypot(pads[i].x - p.hero.x, pads[i].z - p.hero.z) < 1.43)
    }
})
test('The player can walk to all modes without using shortcuts', () => {
  for (const [i, pad] of pads.entries()) {
    const p = new Plaza()
    move(p, { x: Math.sign(pad.x) }, Math.round(Math.abs(pad.x) / 6.4 / dt))
    assert.equal(move(p, { z: -1 }, 240), i)
  }
})
test('Manual input cancels auto-walk. Both axes stay within the waterfront railings.', () => {
  const p = new Plaza()
  p.visit(8)
  move(p, {}, 11)
  move(p, { x: 1, z: 1 }, 1200)
  assert.equal(p.destination, -1)
  assert.equal(p.hero.x, bounds.x)
  assert.equal(p.hero.z, bounds.maxZ)
})
test('The player can jump past a pad without entering during the jump', () => {
  const p = new Plaza()
  p.reset(0)
  move(p, { z: -1 }, 65)
  assert.equal(move(p, { z: -1, jump: true, dash: true }, 52), -1)
  assert(p.hero.y > 0)
  move(p, {}, 50)
  assert.equal(p.hero.y, 0)
})

import { places } from '../src/plaza.js'
test('Every attraction can be reached from every other, used, left and followed by a game', () => {
  for (let i = 0; i < places.length; i++)
    for (let j = 0; j < places.length; j++) {
      const p = new Plaza()
      for (const k of [i, j]) {
        p.explore(k)
        for (let tick = 0; tick < 1600 && p.active < 0; tick++) assert.equal(p.step({}, dt), -1)
        assert.equal(p.active, k, 'from ' + i + ' to ' + k + ' at ' + [p.hero.x, p.hero.z])
        p.use()
        assert.equal(p.active, -1)
      }
      p.visit((i + j) % 9)
      assert.equal(move(p, {}, 1500), (i + j) % 9)
    }
})
