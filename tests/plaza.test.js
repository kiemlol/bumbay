import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocked, bridge, wharf, coast, cafePad, cafePlace, garagePad, garagePlace } from '../src/town.js'
import { Plaza, pads, places } from '../src/plaza.js'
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
test('Walking south from the square enters survival, returning does not retrigger it', () => {
  const p = new Plaza()
  p.hero.x = pads[0].x
  assert.equal(move(p, { z: 1 }, 880), 0)
  p.leaveHall(0)
  assert.equal(move(p, {}, 1000), -1)
  assert.equal(move(p, { z: -1, dash: true }, 430), 0)
})
test('Every map shortcut goes to its own physical pad from every spawn', () => {
  for (let from = -1; from < 9; from++)
    for (let i = 0; i < 9; i++) {
      const p = new Plaza()
      p.reset(from)
      p.visit(i)
      assert.equal(move(p, {}, 2100), i, 'from ' + from + ' to ' + i)
      assert(Math.hypot(pads[i].x - p.hero.x, pads[i].doorZ - 2.53 * pads[i].front - p.hero.z) < 0.02)
    }
})
test('The player can walk to all modes without using shortcuts', () => {
  // Follow real streets with only stick input. Each turn is independent of
  // walk.js so this also exercises the passage widths around the new blocks.
  // Cross behind the relocated basin on the west, before the spruce on the east.
  const streets = pads.map((p) => {
    const z = p.x < 0 ? 31 : 27.3
    return [
      [0, z],
      [p.x, z],
    ]
  })
  for (const [i, pad] of pads.entries()) {
    const p = new Plaza()
    const corners = [...streets[i], [pad.x, pad.z]]
    let goal = -1
    for (let tick = 0; tick < 2000 && goal === -1; tick++) {
      const [x, z] = corners[0],
        dx = x - p.hero.x,
        dz = z - p.hero.z
      const d = Math.hypot(dx, dz)
      if (d < 0.18 && corners.length > 1) corners.shift()
      goal = p.step(
        d < 0.18 && corners.length === 1 ? {} : { x: dx / Math.max(0.9, d), z: dz / Math.max(0.9, d) },
        dt
      )
      if (!p.door) assert(!blocked(p.hero.x, p.hero.z))
    }
    assert.equal(goal, i, 'walking to ' + i + ' near ' + [p.hero.x, p.hero.z])
  }
})
test('Manual input cancels auto-walk and cannot leave the waterfront', () => {
  const p = new Plaza()
  p.visit(8)
  move(p, {}, 11)
  move(p, { x: 1, z: 1 }, 20)
  assert.equal(p.destination, -1)
  for (const [x, z, dx, dz] of [
    [31.5, 45, 0, 1],
    [69, 10.73, 1, 0],
    [-44, -57, 0, -1],
    [-35, -120, 0, -1],
  ]) {
    p.reset()
    Object.assign(p.hero, { x, z })
    move(p, { x: dx, z: dz, sprint: true }, 200)
    const d = coast(p.hero.x, p.hero.z)
    assert(d <= -1.18 && d > -1.37, 'shore ' + [x, z, d])
  }
})
test('Bridge and fishing pier are continuous paths with side rails. The water between requires swimming.', () => {
  for (const { x, start, end } of [bridge, wharf]) {
    for (let z = start; z > end + 1; z -= 0.15) assert(!blocked(x, z))
    const z = (start + end) / 2
    for (const s of [-1, 1]) {
      const p = new Plaza()
      Object.assign(p.hero, { x, z })
      move(p, { x: s, sprint: true }, 160)
      assert(Math.abs(p.hero.x - x) < 2.6)
    }
  }
  assert(blocked(0, -72))
  assert(blocked(wharf.x, wharf.end))
})
test('Returning from the island does not activate a game en route', () => {
  const p = new Plaza()
  p.explore(places.findIndex((p) => p.id === 'look'))
  assert.equal(move(p, {}, 1250), -1)
  assert.equal(places[p.active].id, 'look')
  p.walkTo(0, 5)
  assert.equal(move(p, {}, 1250), -1)
  assert(Math.hypot(p.hero.x, p.hero.z - 5) < 0.02)
})
test('The player can jump past a pad without entering during the jump', () => {
  const p = new Plaza()
  p.reset(0)
  p.viewAngle = p.orbit = Math.PI
  move(p, { z: -1 }, 65)
  assert.equal(move(p, { z: -1, jump: true, dash: true }, 52), -1)
  assert(p.hero.y > 0)
  move(p, {}, 50)
  assert.equal(p.hero.y, 0)
})

test('Every attraction can be reached from every other, used, left and followed by a game', () => {
  for (let i = 0; i < places.length; i++)
    for (let j = 0; j < places.length; j++) {
      const p = new Plaza()
      for (const k of [i, j]) {
        p.explore(k)
        if (k === cafePlace || k === garagePlace) {
          const pad = k === cafePlace ? cafePad : garagePad
          assert.equal(move(p, {}, 2350), pad)
          p.leaveHall(pad)
          move(p, {}, 230)
          assert.equal(p.door, null)
          continue
        }
        for (let tick = 0; tick < 2350 && p.active < 0; tick++) assert.equal(p.step({}, dt), -1)
        assert.equal(p.active, k, 'from ' + i + ' to ' + k + ' at ' + [p.hero.x, p.hero.z])
        p.use()
        assert.equal(p.active, -1)
      }
      p.visit((i + j) % 9)
      assert.equal(
        move(p, {}, 2500),
        (i + j) % 9,
        'from ' + j + ' to hall ' + ((i + j) % 9) + ' at ' + [p.hero.x, p.hero.z]
      )
    }
})
