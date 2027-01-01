import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { rod, castPose } from '../src/angling.js'
import {
  banks,
  bridges,
  crossings,
  deckPoint,
  stationAt,
  deckHeight,
  blocked,
  places,
  sites,
  river,
  fountain,
  stage,
  ride,
  wheel,
  coast,
  seaLevel,
} from '../src/town.js'

const { actors, physics, Plaza, dt } = await harness()
after(() => physics.clear())

test('The central lighthouse and waterfront landmarks have usable foundations', () => {
  const lighthouse = sites.find((p) => p.model === 'Light')
  assert.deepEqual([lighthouse.x, lighthouse.z], [0, -115])
  assert.equal(crossings.length, 2)
  assert.equal(river.half * 2, 58)
  for (const side of [-1, 1])
    for (const dir of [-1, 1])
      for (let x = 18; x <= 38; x++)
        for (let z = 7; z <= 22; z++) assert(coast(x * side, river.z + z * dir) > 0)
  for (const [p, w, h] of [
    [stage, 6.6, 3.5],
    [ride, 5.4, 5.4],
    [wheel, 6.7, 6.72],
  ]) {
    for (const dx of [-w, w])
      for (const dz of [-h, h]) assert(coast(p.x + dx, p.z + dz) < -0.15, JSON.stringify(p))
  }
  assert(sites.filter((p) => p.hall !== undefined).every((p) => p.z >= 32))
  assert(sites.filter((p) => p.model === 'Noel').length >= 5)
})
test('A continuous path between the parapet and each seat, facing the channel in both rows', () => {
  for (const b of banks) {
    for (let x = b.left; x <= b.right; x += 0.1) {
      if (Math.abs(x) < 5.1) assert(!blocked(x, b.z + 0.24 * b.side))
      if (Math.abs(x) >= 14.5) assert(blocked(x, b.z + 0.24 * b.side))
    }
    for (const x of b.seats) {
      const seat = places.find((q) => q.id === 'bench' && q.x === x && (q.z - river.z) * b.side > 0)
      assert.equal(Math.cos(seat.yaw), -b.side)
      for (let dx = -3; dx < 3; dx += 0.1)
        assert(!blocked(x + dx, seat.at.z, 0.23), [x + dx, seat.at.z].join())
      const g = new Plaza()
      Object.assign(g.hero, seat.at)
      g.step({}, dt)
      g.use()
      for (let j = 0; j < 90; j++) g.step({}, dt)
      assert.equal(places[g.active], seat)
      assert.equal(g.hero.a, seat.yaw)
      g.use()
      for (let j = 0; j < 50; j++) g.step({}, dt)
      assert(!blocked(g.hero.x, g.hero.z))
      assert.equal(g.exitTime, 0)
    }
  }
})
test('The physical torso climbs and descends the curved deck without reinitialisation or false landings', (t) => {
  for (const b of bridges) {
    const g = new Plaza()
    const h = g.hero
    const [x, z] = deckPoint(b, b.start + 1.2)
    Object.assign(h, { x, z, a: b.east ? -Math.PI / 2 : Math.PI })
    const ids = [3, 0, 1, 2]
    let high = 0,
      deviation = 0
    for (let j = 0; j < 650; j++) {
      g.step(j < 28 ? {} : b.east ? { x: -1, sprint: true } : { z: -1, sprint: true }, dt)
      physics.step(g, ids, dt)
      if (j === 1) h.physical.reset = () => assert.fail('rig reset on ' + b.model)
      const height = deckHeight(h.x, h.z)
      assert(h.on && Math.abs(h.y - height) < 1e-5)
      assert(!h.contacts.some((c) => c.type === 'floor'))
      const torso = h.physical.bodies.Tummy.p
      deviation = Math.max(deviation, Math.abs(torso.y - height - 1.38 * 1.118))
      high = Math.max(high, height)
      if (stationAt(b, h.x, h.z) < b.end - 0.5) break
    }
    t.diagnostic([b.model, high, deviation].join(' '))
    assert(high === b.crown && stationAt(b, h.x, h.z) < b.end && deviation < 0.45)
  }
})
test('A live cast and stow keep the same rig, align the bent rod and bobber and blend both arms', (t) => {
  const root = new Group(),
    line = rod(root, 0)
  const grip = root.getObjectByName('Rod grip'),
    eye = root.getObjectByName('Rod tip'),
    float = root.getObjectByName('Fishing float')
  const wp = (n) => n.getWorldPosition(new Vector3())
  for (const [id, x, z] of [
    [0, -17.6, 20.65],
    [1, -19, -40.6],
    [2, 22, -69],
    [3, -76, 32],
  ]) {
    const g = new Plaza(),
      h = g.hero,
      m = actors[id]
    const ids = [id, (id + 1) % 4, (id + 2) % 4, (id + 3) % 4]
    Object.assign(h, { x, z })
    let body,
      prev,
      drift = 0,
      step = 0,
      entry = 0,
      rest = 0,
      aligned = 0
    for (let j = -45; j < 290; j++) {
      if (j === 0) {
        g.bag.equip(0)
        g.cast()
        g.fishing.down(h)
        g.fishing.up(h, { period: 1, sky: 0 })
        assert.equal(g.fishing.state, 'wait')
        g.fishing.wait = 2.14
      }
      if (j === 212) g.stop()
      g.step({}, dt)
      physics.step(g, ids, dt)
      body ??= h.physical
      assert.equal(h.physical, body)
      physics.interpolate(1)
      m.pose(h, g.time, dt)
      m.root.scale.setScalar(1.118)
      const f = g.fishing || g.stowing
      if (f) line(m, castPose(h, f), g.time)
      m.skin()
      m.root.updateMatrixWorld(true)
      if (f && f.weight === 1 && f.age > 1.5 && !g.stowing) {
        const v = wp(eye).sub(wp(grip)),
          q = wp(float).sub(wp(grip))
        drift = Math.max(drift, Math.abs(v.x * q.z - v.z * q.x) / Math.hypot(v.x, v.z))
        assert(q.x * v.x + q.z * v.z > 0)
        assert(wp(grip).distanceTo(wp(m.parts['Paw-1'])) < 0.001)
        if (f.depth < 0) assert(Math.abs(wp(float).y - seaLevel) < 0.27)
        aligned++
      }
      const now = [wp(m.parts['Paw-1']), wp(m.parts.Paw1)]
      if (prev) {
        const delta = Math.max(...now.map((p, i) => p.distanceTo(prev[i])))
        if (j >= 0 && j <= 38) entry = Math.max(delta, entry)
        if (j >= 212) rest = Math.max(delta, rest)
        if (j >= 0) step = Math.max(step, delta)
      }
      prev = now
    }
    t.diagnostic(JSON.stringify({ id, drift, entry, rest, step, aligned }))
    assert(aligned >= 70 && drift < 0.002)
    assert(!g.fishing && !g.stowing)
    assert(entry < 0.18 && rest < 0.18 && step < 0.26)
  }
})

test('Cancelling during launch, while waiting or during a bite winds in while moving and respects a manual view', () => {
  const g = new Plaza()
  for (const hold of [6, 43, 80, 164, 225]) {
    g.reset()
    Object.assign(g.hero, { x: 17, z: 20.6, a: Math.PI })
    g.step({}, dt)
    g.bag.equip(0)
    g.cast()
    const l = g.fishing
    assert(l)
    l.down(g.hero)
    l.up(g.hero, { period: 1, sky: 0 })
    l.wait = 2.22
    for (let i = 0; i < hold; i++) g.step({}, dt)
    l.manual = true
    g.orbit = 0.77
    g.pitchGoal = 0.31
    const { weight, frame } = l
    g.step({ x: 1 }, dt)
    assert(!g.fishing)
    assert.equal(g.stowing.weight, weight)
    assert.equal(g.stowing.frame, frame)
    let last = weight
    for (let i = 0; i < 56; i++) {
      g.step({ x: 1 }, dt)
      const next = g.stowing?.weight || 0
      assert(next <= last && last - next < 0.04)
      last = next
    }
    assert(!g.stowing && g.hero.x > 18.25)
    assert.equal(g.orbit, 0.77)
    assert.equal(g.pitchGoal, 0.31)
  }
})
