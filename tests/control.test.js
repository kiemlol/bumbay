import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { initControls, readInputs } from '../src/input.js'
import { swing, stepTumble, topple } from '../src/balance.js'
const { Match, Plaza, draw, physics, dt } = await harness()
const order = [3, 0, 1, 2]

test('Touch travel beyond dead zone controls speed, cycle and braking without changing the stick size', () => {
  const previous = globalThis.document
  const stick = {
    firstElementChild: { style: {} },
    getBoundingClientRect: () => ({ width: 100, height: 100, x: 0, y: 0 }),
    setPointerCapture() {},
  }
  globalThis.document = { querySelectorAll: () => [], getElementById: () => stick }
  globalThis.window = { addEventListener() {} }
  try {
    initControls(
      () => 1,
      () => {}
    )
    const drag = (x) => {
      stick.onpointerdown({ clientX: 50 + x, clientY: 50, pointerId: 1 })
      return readInputs(1)[0]
    }
    const half = drag(19),
      full = drag(38)
    assert.equal(half.x, 0.5)
    assert.equal(full.x, 1)
    assert.equal(drag(5).x, 0)
    const trial = (keys) => {
      const g = new Plaza(),
        man = g.hero
      Object.assign(man, { x: -5, z: 9, a: Math.PI / 2 })
      for (let j = 0; j < 65; j++) g.step(keys, dt)
      const snapshot = { speed: man.vx, phase: man.steps.phase, bend: man.run }
      for (let j = 0; j < 55; j++) g.step({}, dt)
      assert(man.run < 0.02 && Math.abs(man.vx) < 0.01)
      return snapshot
    }
    const a = trial(half),
      b = trial(full)
    assert(Math.abs(a.speed * 2 - b.speed) < 0.005 && b.bend > a.bend + 0.25 && b.phase > a.phase)
    const m = new Match(0, 4)
    const f = m.fighters[0]
    Object.assign(f, { x: -3, z: 0 })
    m.fighters.slice(1).forEach((f) => (f.out = true))
    // Exercise the match controller directly to avoid ending the match.
    for (let i = 0; i < 38; i++) m.move(f, half, false)
    assert(f.vx > 3 && f.vx < 3.12)
    stick.onlostpointercapture()
  } finally {
    globalThis.document = previous
    delete globalThis.window
  }
})
test('Force sequencing and live surface anchors alternate across three separate plaza blows', () => {
  const seq = ['foot', 'hip', 'waist', 'chest', 'drive']
  const timing = seq.map((k) =>
    Array.from({ length: 100 }, (_, i) => swing(1 - i / 100)[k]).findIndex((x) => x > 0.015)
  )
  assert(timing.every((x, i) => !i || x > timing[i - 1]))
  const g = new Plaza()
  Object.assign(g.hero, { x: -1.82, z: 4.35, a: -1.92 })
  const hits = [],
    hand = new Vector3()
  for (let i = 0; i < 158; i++) {
    g.step({ tap: [30, 60, 90].includes(i) }, dt)
    physics.step(g, order)
    const f = g.hero,
      o = g.friends[0],
      a = draw(f, 3, g.time)
    if (g.sound === 'hit') {
      const p = o.contacts.find((c) => c.type === 'punch')
      const b = o.rigContacts.find((b) => b.name === p.part)
      const end = a.parts['Paw' + f.hand].getWorldPosition(hand)
      assert(Math.abs(end.distanceTo(b) - b.r - 0.19) < 0.082)
      assert(end.distanceTo(new Vector3(f.palm.px, f.palm.py, f.palm.pz)) < 0.08)
      assert(f.contacts.some((c) => c.type === 'recoil'))
      assert.equal(p.part, f.palm.part)
      hits.push([i, f.hand, p.strength, !!o.tumble])
    }
    g.sound = null
  }
  assert.deepEqual(
    hits.map((h) => [h[0], h[1], h[3]]),
    [
      [53, 1, false],
      [99, -1, false],
      [145, 1, true],
    ]
  )
  assert(hits[0][2] < hits[1][2] && hits[1][2] < hits[2][2])
  physics.clear()
})
test('Spinning, sliding or leaving support restarts the quiet interval even after a long fall', () => {
  const f = {
    on: true,
    physical: {
      support: { speed: 0, spin: 3, contact: true },
      bodies: { Tummy: { q: { clone: () => ({}) } } },
    },
  }
  topple(f, false, 0.99)
  const a = f.physical.support
  for (let k = 0; k < 400; k++) stepTumble(f, dt)
  assert.equal(f.tumble.phase, 'roll')
  a.spin = 0.05
  a.speed = 1
  for (let k = 0; k < 130; k++) stepTumble(f, dt)
  assert.equal(f.tumble.phase, 'slide')
  a.speed = 0.04
  for (let k = 0; k < 40; k++) stepTumble(f, dt)
  assert.equal(f.tumble.phase, 'rest')
  a.contact = false
  for (let k = 0; k < 21; k++) stepTumble(f, dt)
  assert.equal(f.tumble.quiet, 0)
  a.contact = true
  for (let k = 0; k < 56; k++) stepTumble(f, dt)
  assert.equal(f.tumble.phase, 'rest')
  for (let k = 0; k < 30; k++) stepTumble(f, dt)
  assert.equal(f.tumble.phase, 'rise')
})
test('Live ragdoll re-hit during push-up preserves joint transforms, releases control and recovers on support', () => {
  const g = new Match(1, 4),
    [f, q, c, d] = g.fighters
  Object.assign(f, { x: -2, z: 0, a: 0 })
  Object.assign(q, { x: -8, z: 3 })
  c.out = d.out = true
  q.team = 1
  let twice = false,
    stood = false
  const phases = new Set()
  let ticks = 0
  for (let i = 0; i < 806; i++) {
    g.step([])
    if (i === 18) g.knock(f, Math.PI / 2, 7.8, true, 'punch', 1)
    const fall = f.tumble
    if (fall) phases.add(fall.phase)
    if (!twice && fall?.phase === 'rise' && fall.progress > 0.36) {
      assert.equal(f.grace, 0)
      assert(fall.quiet >= fall.duration && fall.duration >= 0.6)
      const root = f.physical.bodies.Tummy,
        old = root.p.clone(),
        quat = root.q.clone()
      // Check the real target filter and its original grace period.
      assert(g.inReach(q, 40) === f)
      g.knock(f, -Math.PI / 2, 5.4, false, 'punch', -1)
      assert(f.tumble.repeat)
      physics.step(g, order)
      assert(old.distanceTo(root.p) < 0.22 && quat.angleTo(root.q) < 0.36)
      assert.equal(f.physical.gain, 0)
      twice = true
      continue
    }
    physics.step(g, order)
    if (fall?.phase === 'rest') {
      ticks++
      assert.equal(f.physical.gain, 0)
    }
    if (twice && !f.tumble && f.physical.support.up > 0.98) {
      stood = true
      break
    }
  }
  assert(steadied(phases, stood, twice, ticks), JSON.stringify([...phases]))
  physics.clear()
})
function steadied(phases, stood, twice, ticks) {
  return (
    stood &&
    twice &&
    ticks >= 80 &&
    ['launch', 'flight', 'impact', 'rest', 'rise'].every((s) => phases.has(s))
  )
}
test('All rigs skin both spine intervals and carry each outfit across a moving shoulder', () => {
  for (const id of order) {
    const p = new Plaza()
    const a = draw(p.hero, id, p.time)
    const skin = a.parts.Tummy.children.find((x) => x.isSkinnedMesh)
    for (const name of ['Pelvis', 'Waist', 'Chest', 'Belly', 'Neck', 'Face'])
      assert(skin.skeleton.bones.includes(a.parts[name]))
    const f = p.hero
    for (let k = 0; k < 4; k++) {
      Object.assign(f, { hand: k % 2 ? 1 : -1, punch: 0.5 })
      a.pose(f, 1 + k, 0.016, false, { wear: [k + 1, k + 1, 1, 2], colors: [3, 1, 4, 6] })
      a.skin()
      a.root.updateMatrixWorld(true)
      assert(Math.abs(a.parts.Waist.rotation.y - a.parts.Pelvis.rotation.y) > 0.04)
      const panels = []
      a.parts.Tummy.traverseVisible((n) => {
        if (n.isSkinnedMesh && n !== skin) panels.push(n)
      })
      assert(panels.length >= 1 && panels.every((n) => n.skeleton === skin.skeleton))
      for (const panel of panels) {
        const attrs = panel.geometry.attributes
        for (let i = 0; i < attrs.skinWeight.count; i += 29) {
          let w = 0
          for (let j = 0; j < 4; j++) {
            assert(attrs.skinIndex.getComponent(i, j) < skin.skeleton.bones.length)
            w += attrs.skinWeight.getComponent(i, j)
          }
          assert(Math.abs(w - 1) < 0.0001)
        }
      }
    }
  }
})
