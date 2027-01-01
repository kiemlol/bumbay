import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { runs, start, keys } from '../tools/obstructions.mjs'
import { overlap } from '../tools/surface-check.mjs'
import { PoseClock } from '../src/display.js'

const { Plaza, physics, dt, draw, style } = await harness()
after(() => physics.clear())
const order = [3, 0, 1, 2]

test('Walk, run and sprint cover longer arcs on alternating sides without increasing travel time', () => {
  for (const [x, sprint, min, max, angle, span] of [
    [0.36, false, 0.9, 1.1, 31, 0.57],
    [1, false, 1.6, 1.83, 39, 0.91],
    [1, true, 1.88, 2.13, 42, 1.05],
  ]) {
    const g = new Plaza(),
      f = g.hero
    style.legs = 0
    Object.assign(f, { x: -17, z: 31.5, a: Math.PI / 2 })
    let initial,
      opposed = 0,
      loaded = 0
    const ranges = [-1, 1].map(() => ({ front: 0, back: 0, far: 0, near: 0 }))
    const hand = new Vector3(),
      other = new Vector3(),
      shoulder = new Vector3()
    for (let i = -32; i < 226; i++) {
      g.step(i < 0 ? {} : { x, sprint }, dt)
      physics.step(g, order, dt)
      const a = draw(f, 3, g.time)
      if (i === 75) initial = f.steps.phase
      if (i < 76) continue
      const p = a.parts
      for (const s of [-1, 1]) {
        const arm = p['Paw' + s].getWorldPosition(hand).sub(p['Arm' + s].getWorldPosition(shoulder))
        const swing = (Math.atan2(arm.x, -arm.y) * 180) / Math.PI
        const tip = p['Leg' + s].localToWorld(other.set(0.017 * s, -0.477, 0.107))
        const hip = p.Pelvis.localToWorld(shoulder.set(s * 0.32, -0.062, 0))
        const step = (tip.x - hip.x) / f.physical.size
        const r = ranges[(s + 1) / 2]
        r.front = Math.max(r.front, swing)
        r.back = Math.min(r.back, swing)
        r.near = Math.min(r.near, step)
        r.far = Math.max(r.far, step)
        if (Math.abs(step) > 0.111) {
          loaded++
          if (swing * step < 0) opposed++
        }
      }
    }
    const hz = (f.steps.phase - initial) / 2 / Math.PI / (150 * dt)
    assert(hz > min && hz < max)
    assert(Math.abs(f.vx - (sprint ? 9 : x * 6.4)) < 0.002)
    assert(opposed / loaded > 0.76, 'Opposite arm and leg phase ' + opposed / loaded)
    for (const r of ranges) {
      assert(r.front > angle && r.back < -angle && r.far - r.near > span, JSON.stringify(r))
    }
  }
})
test('One normal impact while pushing and sliding along a shop, then another after backing away', () => {
  const g = new Plaza(),
    f = g.hero
  start(g, runs.house)
  f.vx = 6.4
  f.vz = 4.8
  Object.assign(f, { x: 65.264, z: 6.1 })
  let hits = 0
  for (let i = 0; i < 172; i++) {
    g.step({ z: i < 31 ? 0.6 : 0, x: i < 80 ? 0.8 : i < 102 ? -1 : 1, sprint: true }, dt)
    for (const event of f.contacts) {
      if (event.type !== 'wall') continue
      hits++
      if (hits === 1) {
        assert(event.strength > 6.3 && event.strength < 6.7)
        assert(Math.abs(event.nz) < 0.001)
      }
    }
  }
  assert.equal(hits, 2)
})
test('Slide along the blossom tree, hit the bench and pass a visitor with both skins. Test actual surface overlap on both dolls', () => {
  for (const leg of [0, 1]) {
    style.legs = leg
    for (const key of ['diagonal', 'bench', 'pair', 'stage']) {
      const g = new Plaza(),
        route = runs[key]
      const ids = key === 'stage' ? [2, 0, 3, 1] : [0, 1, 2, 3]
      start(g, route)
      const people = key === 'pair' ? [g.hero, g.friends[0]] : [g.hero]
      let hitWall = false
      for (let i = -32; i < 253; i++) {
        g.step(keys(route, i), dt)
        hitWall ||= g.hero.contacts.some((e) => e.type === 'wall')
        physics.step(g, ids, dt, !leg)
        if (i === -32)
          for (const f of people) f.physical.reset = () => assert.fail('Unexpected relocation at ' + key)
        for (const f of people) {
          const p = f.physical,
            root = p.bodies.Tummy
          const drift = Math.hypot(root.p.x - f.x, root.p.z - f.z) / p.size
          assert(drift < 1.05, key + ' ' + i + ' ' + drift)
          if (p.support.up < 0.55) assert(!p.feet.some((k) => k.fixed))
          if (i < 0 || i % 4) continue
          physics.interpolate((i % 20) / 16)
          const a = draw(f, ids[f.i], g.time, dt * 4)
          for (const depth of overlap(a)) assert(depth > 0, [key, leg, i, f.i, depth].join(' '))
        }
      }
      if (key !== 'pair') assert(hitWall, 'Missed obstacle on ' + key)
    }
  }
  style.legs = 0
})
test('Camera and gait share the interpolated root at 60, 120 and irregular presentation rates', () => {
  for (const samples of [[1 / 60], [1 / 120], [0.009, 0.017, 0.013, 0.025, 0.012, 0.016]]) {
    const g = new Plaza(),
      f = g.hero
    Object.assign(f, { x: -21, z: 31.5, a: Math.PI / 2 })
    g.camX = f.x
    g.camZ = f.z
    let acc = 0,
      time = 0,
      last = null,
      i = 0
    while (time < 2.15) {
      const delta = samples[i++ % samples.length]
      acc += delta
      time += delta
      while (acc >= dt) {
        g.step({ x: 1, sprint: true }, dt)
        physics.step(g, order, dt)
        acc -= dt
      }
      physics.interpolate(acc / dt)
      const phase = f.steps?.phase
      const a = draw(f, 3, time, delta)
      assert.equal(f.steps?.phase, phase)
      if (time < 1.22) continue
      const [cx] = g.cameraAt(acc / dt)
      const x = a.root.position.x - cx
      if (last) {
        assert(Math.abs(x - last.x) < 0.0001)
        const cadence = (a.inertia.phase - last.phase) / (2 * Math.PI * delta)
        assert(cadence > 1.96 && cadence < 2.01)
      }
      last = { x, phase: a.inertia.phase }
    }
  }
})
test('A wrapped stride still interpolates forward without changing gameplay state', () => {
  const steps = { phase: 100 * Math.PI - 0.044, run: 1 }
  const f = { steps, run: 1 },
    display = new PoseClock(f)
  display.capture(f, 3.08)
  steps.phase = 0.096
  display.capture(f, 3.22)
  const p = { f, previous: new Vector3(), base: new Vector3(), alpha: 0.5 }
  assert(Math.abs(display.read(p).steps.phase - 100 * Math.PI - 0.026) < 1e-9)
  assert.equal(steps.phase, 0.096)
  assert(Math.abs(display.heading(p) - 3.15) < 1e-8)
})
