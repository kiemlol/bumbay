import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { actor, friends, names } from '../src/actors.js'
import { places } from '../src/plaza.js'

const { Plaza, Match, dt, physics, draw, scene, style } = await harness()
const order = [3, 1, 2, 0]
const taps = [0, 30, 60, 90]
function openSquare() {
  const g = new Plaza()
  Object.assign(g.hero, { x: -5, z: -10, a: 0 })
  return g
}

test('Four quick taps with nobody nearby load the back shoulder, swing across and turn through 360 degrees once', () => {
  const g = openSquare(),
    f = g.hero
  const up = new Vector3(),
    palm = new Vector3(),
    hands = []
  let start = 0,
    turn = 0,
    last = 0,
    minUp = 1,
    peak = 0,
    floors = 0
  for (let i = -30; i < 316; i++) {
    g.step({ tap: [0, 9, 18, 27].includes(i) }, dt)
    physics.step(g, order, dt, true)
    physics.interpolate(1)
    const a = draw(f, 3, g.time)
    if (f.punch === 1) hands.push([i, f.hand])
    if (i === 10 || i === 23) {
      a.parts.Paw1.getWorldPosition(palm)
      if (i === 10) assert(a.pivot.rotation.y > 0.46 && palm.z - f.z < -1)
      else assert(a.pivot.rotation.y < -0.58 && palm.z - f.z > 1.3)
    }
    if (f.flip) {
      if (!start) start = i
      up.set(0, 1, 0).applyQuaternion(a.pivot.quaternion)
      const pitch = Math.atan2(up.z, up.y)
      turn += Math.atan2(Math.sin(pitch - last), Math.cos(pitch - last))
      last = pitch
      minUp = Math.min(minUp, f.physical.support.up)
      peak = Math.max(peak, f.y)
      assert(!f.flip.hit)
    }
    if (f.contacts.some((c) => c.type === 'floor')) floors++
  }
  assert.deepEqual(hands, [
    [0, 1],
    [46, -1],
    [92, 1],
    [138, -1],
  ])
  assert.equal(start, 184)
  assert(Math.abs(turn + Math.PI * 2) < 0.11 && minUp < -0.85)
  assert(peak > 1.9 && peak < 2.2)
  assert.equal(floors, 1)
  assert(f.on && !f.flip && !f.punch && !f.chain && !f.pending && f.physical.support.up > 0.99)
  physics.clear()
})

test('Holding attack gives four alternating contacts followed by one upward kick and a tumble', () => {
  const g = new Plaza(),
    f = g.hero,
    other = g.friends[0],
    events = []
  Object.assign(f, { x: -1.82, z: 4.35, a: -1.92 })
  for (let i = -30; i < 310; i++) {
    g.step({ hit: i >= 0 && i < 180 }, dt)
    physics.step(g, order, dt, true)
    const c = other.contacts.find((c) => c.type === 'punch' || c.type === 'kick')
    if (c) events.push([i, c.type, c.side, !!other.tumble])
  }
  assert.deepEqual(events, [
    [23, 'punch', 1, false],
    [69, 'punch', -1, false],
    [115, 'punch', 1, false],
    [161, 'punch', -1, false],
    [203, 'kick', 1, true],
  ])
  physics.clear()
})

test('A tap exactly at the end of a swing still counts when the next hand was already queued', () => {
  const g = openSquare()
  for (let i = 0; i < 212; i++) g.step({ tap: [0, 26, 46, 80].includes(i) }, dt)
  assert(g.hero.flip && !g.hero.on)
})

test('Pausing after two swings or jumping cancels the existing count and buffered taps', () => {
  const g = openSquare(),
    starts = []
  for (let i = 0; i < 360; i++) {
    g.step({ tap: [0, 13, 155, 198].includes(i) }, dt)
    if (g.hero.punch === 1) starts.push(g.hero.chain)
    assert(!g.hero.flip)
  }
  assert.deepEqual(starts, [1, 2, 1, 2])
  for (let i = 0; i < 250; i++) {
    g.step({ tap: [0, 6, 11, 15].includes(i), jump: i === 21 }, dt)
    if (i > 21) assert(!g.hero.flip && !g.hero.pending && !g.hero.chain)
  }
})

function ring(index = 0) {
  const g = new Match(index, 4)
  g.fighters.slice(1).forEach((q) => (q.out = true))
  Object.assign(g.fighters[0], { x: -3, z: 0, a: 0, grace: 0 })
  return g
}

test('Match finishers require an actual opponent in the forward sweep, can be dodged and are interruptible', () => {
  for (const [side, z, interrupt, expected] of [
    [0, 1.74, false, 1],
    [0, -1.4, false, 0],
    [1.37, 1.3, false, 0],
    [0, 3.8, false, 0],
    [0, 1.74, true, 0],
  ]) {
    const g = ring(),
      [f, q] = g.fighters
    for (let i = 0; i < 267; i++) {
      if (i === 196) {
        assert(f.flip && !f.on)
        Object.assign(q, { out: false, x: f.x + side, z: f.z + z, grace: 0 })
        if (interrupt) g.knock(f, 1.3, 5.6, true)
      }
      g.move(f, { tap: taps.includes(i) }, false)
      if (i >= 196 && interrupt) assert(!f.flip)
    }
    assert.equal(q.contacts.filter((c) => c.type === 'kick').length, expected)
    if (expected) assert(q.vy > 3 && q.tumble && q.vz > 0)
  }
})

test('On the raft, pitch, gem field and crab beach, a targetless combo lands and yields control', () => {
  for (const index of [0, 1, 2, 8]) {
    const g = ring(index),
      f = g.fighters[0]
    for (let i = 0; i < 306; i++) {
      g.move(f, { tap: taps.includes(i), x: i >= 295 ? 1 : 0 }, false)
      if (i === 222) assert(f.flip && f.y > 1.7, g.id)
    }
    assert(f.on && !f.flip && !f.chain && f.vx > 2, g.id)
  }
})

test('Town dance keeps its choreography while steering, stops on command and the shell stage fits the full second refrain', () => {
  const g = openSquare(),
    f = g.hero
  g.dance()
  for (let i = 0; i < 145; i++) g.step({}, dt)
  assert.equal(f.dance.weight, 1)
  const start = f.x,
    age = f.dance.age
  for (let i = 0; i < 55; i++) g.step({ x: 1 }, dt)
  assert(f.dance.age > age + 0.55 && f.dance.weight === 1 && f.x > start + 2)
  for (let i = 0; i < 30; i++) g.step({ z: -1, sprint: true }, dt)
  assert(f.dance && f.vz < -6)
  g.dance()
  g.step({ x: 1 }, dt)
  assert(f.dance.weight < 1 && f.dance.weight > 0.9)
  for (let i = 0; i < 30; i++) g.step({ x: 1 }, dt)
  assert(!f.dance && f.vx > 3)
  g.dance()
  for (let i = 0; i < 1370; i++) g.step({}, dt)
  assert(!f.dance)
  const show = places.findIndex((p) => p.id === 'show')
  g.active = show
  for (let i = 0; i < 1320; i++) g.step({}, dt)
  assert.equal(g.active, show)
  for (let i = 0; i < 50; i++) g.step({}, dt)
  assert.equal(g.active, -1)
})

test('Both leg styles on all pets retain a finite skeleton through the doubled step, arm circle and flip', async () => {
  scene.add(await friends(readFileSync('public/friends.bin')))
  const stage = new Scene()
  const roster = names.map((_, i) => actor(scene, stage, i)),
    g = openSquare()
  const previous = style.legs
  try {
    for (const legs of [0, 1]) {
      style.legs = legs
      for (const a of roster) {
        const f = g.hero
        for (const age of [1.25, 2.116, 2.557, 5.02, 7.16, 10.34, 13.15, 14.65, -0.1, -0.43, -0.74]) {
          f.dance = age > 0 ? { age, weight: 1 } : null
          f.flip = age < 0 ? { side: 1, age: 0.13 - age, flight: -age, landed: -1 } : null
          a.pose(f, 10 + age, dt)
          a.skin()
          a.root.updateMatrixWorld(true)
          for (const name of ['Paw1', 'Paw-1', 'Leg1', 'Leg-1', 'Face', 'Tummy']) {
            const part = a.parts[name]
            assert(part.matrixWorld.elements.every(Number.isFinite), names[a.id] + name)
          }
        }
      }
    }
  } finally {
    style.legs = previous
  }
})

test('The dance crosses the wrists in two layers, doubles a foot, turns and circles the raised paw without a wrist swap discontinuity', () => {
  const g = openSquare(),
    f = g.hero
  const lifted = []
  g.dance()
  let previous
  for (let i = 0; i < 1150; i++) {
    g.step({}, dt)
    if (![113, 150, 190, 230, 273, 909, 1112].includes(i) && (i < 395 || i > 502)) continue
    const a = draw(f, 3, g.time)
    const point = (name) => a.parts[name].getWorldPosition(new Vector3()).sub(a.root.position)
    const right = point('Paw1'),
      left = point('Paw-1')
    if (i < 300) {
      assert(right.x < left.x && right.y > left.y + 0.23)
      lifted.push(Math.sign(point('Leg1').y - point('Leg-1').y))
    }
    if (i >= 395 && i <= 502) {
      if (previous) assert(previous.distanceTo(right) < 0.22)
      previous = right
    }
    if (i === 450) assert(a.pivot.rotation.y < -1 && right.y > 2.4)
    if (i === 909) assert(left.y > right.y + 0.2)
    if (i === 1112) assert(right.y > left.y + 0.85)
  }
  assert.deepEqual(lifted, [-1, 1, -1, -1, 1])
})
