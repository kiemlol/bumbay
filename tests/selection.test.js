import test from 'node:test'
import assert from 'node:assert/strict'
import { PetSelection } from '../src/selection.js'
import { pets } from '../src/pets.js'

test('The closest animal is one slot away across both ends of the strip', () => {
  const pick = new PetSelection([0, 1, 2, 3])
  const last = pets.length - 1
  assert.equal(pick.offset(last), -1)
  pick.choose(last)
  assert.equal(pick.target, -1)
  assert.equal(pick.id, last)
  pick.tick(0.06)
  assert(pick.position < 0 && pick.position > -1)
  assert(Math.abs(pick.offset(last) + 1 - pick.offset(0)) < 1e-6)
  for (let i = 0; i < 50; i++) pick.tick(1 / 60)
  assert.equal(pick.position, -1)
  pick.choose(0)
  assert.equal(pick.target, 0)
  pick.seek(-2 * pets.length + 4)
  assert.equal(pick.id, 4)
})

test('Selecting both players preserves four distinct slots without mutating the saved team', () => {
  const original = [10, 1, 6, 3]
  const pick = new PetSelection(original)
  pick.choose(1)
  pick.pickPlayer(1)
  assert.deepEqual(pick.team, [1, 10, 6, 3])
  assert.equal(pick.id, 10)
  pick.choose(6)
  pick.pickPlayer(0)
  assert.equal(pick.id, 1)
  assert.deepEqual(pick.team, [1, 6, 10, 3])
  pick.choose(8)
  pick.assign()
  assert.deepEqual(original, [10, 1, 6, 3])
  assert.deepEqual(pick.team, [8, 6, 10, 3])
})

test('A drag suspends snapping and choosing a new pet restarts its greeting facing forward', () => {
  const pick = new PetSelection([0, 1, 2, 3])
  pick.turn()
  pick.tick(0.445)
  assert.equal(pick.spin, Math.PI)
  pick.tick(0.445)
  assert.equal(pick.spin, 0)
  pick.dragging = true
  pick.position = 2.63
  pick.tick(0.1)
  assert.equal(pick.position, 2.63)
  pick.seek(3)
  assert.equal(pick.wave, 0)
  pick.tick(0.1)
  assert(pick.position > 2.63)
  assert(pick.wave > 0)
  pick.turn()
  pick.tick(0.2)
  pick.choose(7)
  assert.equal(pick.spin, 0)
  assert.equal(pick.wave, 0)
})
