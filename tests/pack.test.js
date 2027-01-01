import test from 'node:test'
import assert from 'node:assert/strict'
import { journal, rods, species } from '../src/camp/lake.js'
import { Plaza, places } from '../src/plaza.js'

function storage(initial) {
  let value = JSON.stringify(initial)
  return {
    getItem: () => value,
    setItem: (_, data) => {
      value = data
    },
  }
}

test('A new bag has no fish. Each landed specimen keeps its own size, including repeated species', () => {
  const store = storage(null)
  const bag = journal(store)
  const fish = species[3]
  assert.deepEqual(bag.catches, [])
  bag.show({ fish, cm: 46, kg: 1.11 })
  assert.equal(bag.held, null)
  bag.equip(2)
  assert.equal(bag.land({ fish, cm: 46, kg: 1.11 }), true)
  assert.equal(bag.land({ fish, cm: 38, kg: 0.63 }), false)
  assert.equal(bag.held.rod, rods[2])
  bag.show(bag.catches[1])
  assert.equal(bag.held.prize.cm, 38)
  bag.putAway()
  assert.equal(bag.held, null)
  const restored = journal(store)
  assert.equal(restored.book.rod, 2)
  assert.deepEqual(restored.book.fish[3], { count: 2, cm: 46, kg: 1.11 })
  assert.deepEqual(restored.catches, bag.catches)
  restored.show(restored.catches[0])
  assert.equal(restored.held.prize.fish, fish)
  restored.equip(1)
  assert.deepEqual(restored.held, { rod: rods[1] })
})

test('An older save preserves its measured records, with no invented specimens or duplicate migrations', () => {
  const store = storage({ rod: 3, fish: { 1: { count: 8, cm: 31, kg: 0.29 }, 10: { count: 0 } } })
  const old = journal(store)
  assert.deepEqual(old.catches, [{ fish: species[1], cm: 31, kg: 0.29 }])
  old.equip(0)
  const fresh = journal(store)
  fresh.land({ fish: species[1], cm: 30, kg: 0.26 })
  assert.equal(journal(store).book.fish[1].count, 9)
  assert.deepEqual(journal(store).catches, fresh.catches)
  assert.equal(fresh.catches.length, 2)
})

const walk = (g, frames, input = {}) => {
  for (let j = 0; j < frames; j++) g.step(input, 1 / 90)
}
test('The bank action needs an equipped rod. Walking away winds in the line and keeps that rod', () => {
  const g = new Plaza()
  Object.assign(g.hero, { x: -17.6, z: 20.65, a: Math.PI })
  walk(g, 3)
  assert.ok(g.bank)
  g.cast()
  assert.equal(g.fishing, null)
  g.bag.equip(1)
  assert.ok(g.canCast())
  g.cast()
  assert.equal(g.fishing.rod, rods[1])
  g.fishing.down(g.hero)
  walk(g, 90)
  g.fishing.up(g.hero, { period: 1, sky: 0 })
  assert.equal(g.fishing.state, 'wait')
  walk(g, 105, { z: 1 })
  assert.equal(g.fishing, null)
  assert.equal(g.stowing, null)
  assert.equal(g.bag.held.rod, rods[1])
  assert.ok(g.hero.z > 25)
  assert.equal(g.canCast(), false)
  g.bag.land({ fish: species[0], cm: 23, kg: 0.19 })
  g.bag.show(g.bag.catches[0])
  g.reset()
  Object.assign(g.hero, { x: -17.6, z: 20.65 })
  walk(g, 3)
  assert.ok(g.bank)
  assert.equal(g.canCast(), false)
  walk(g, 70, { z: 1, sprint: true })
  assert.ok(g.hero.z > 24)
  assert.equal(g.bag.held.prize, g.bag.catches[0])
})

test('Both banks seat the visitor with the eye behind them, preserving tilt and manual orbit', () => {
  const seats = places.filter((s) => s.id === 'bench')
  assert.equal(seats.length, 15)
  for (const seat of seats) {
    const g = new Plaza()
    Object.assign(g.hero, { x: seat.at.x + 0.5, z: seat.at.z })
    g.orbit = g.viewAngle = 1.6
    g.pitchGoal = g.pitch = 0.16
    g.explore(places.indexOf(seat))
    walk(g, 180)
    assert.equal(places[g.active], seat)
    assert.ok(Math.cos(g.hero.a - g.viewAngle) < -0.99999)
    assert.equal(g.pitch, 0.16)
    g.orbit += 0.62
    walk(g, 100)
    assert.ok(Math.abs(Math.sin(g.orbit - g.viewAngle)) < 0.001)
    g.use()
    walk(g, 65)
    assert.ok(g.active < 0 && !g.exitTime)
  }
})
