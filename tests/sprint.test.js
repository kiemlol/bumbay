import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { initControls, readInputs, clearInput } from '../src/input.js'
import { harness } from '../tools/headless.mjs'
const { Plaza, Match, physics, dt, draw } = await harness()
after(() => physics.clear())

test('Virtual stick distinguishes full run from sprint and ignores edge jitter, secondary touches and cancelled gestures', () => {
  const old = globalThis.document,
    previous = globalThis.window
  let glow = false,
    allow = true,
    w = 100
  const stick = {
    firstElementChild: { style: {} },
    setPointerCapture() {},
    getBoundingClientRect: () => ({ x: 12, y: 7, width: w, height: w }),
    classList: {
      toggle(k, v) {
        assert.equal(k, 'sprinting')
        glow = v
      },
      remove() {
        glow = false
      },
    },
  }
  globalThis.document = { querySelectorAll: () => [], getElementById: () => stick }
  globalThis.window = { addEventListener() {} }
  try {
    initControls(
      () => 2,
      () => false,
      () => allow
    )
    const drag = (radius, angle = 0, id = 5, event = 'move') => {
      stick['onpointer' + event]({
        pointerId: id,
        clientX: 12 + w * (0.5 + 0.5 * radius * Math.cos(angle)),
        clientY: 7 + w * (0.5 + 0.5 * radius * Math.sin(angle)),
      })
      const [k, b] = readInputs(2)
      assert.equal(k.sprint, glow)
      assert(!k.dash && !b.sprint && !b.x && !b.z)
      return k
    }
    for (w of [100, 123.25, 78, 166]) {
      assert.equal(drag(0, 0, 5, 'down').x, 0)
      const run = drag(0.76)
      assert.equal(run.x, 1)
      assert(!run.sprint)
      assert(drag(0.821).sprint)
      assert(drag(0.75).sprint)
      assert(drag(0, 0, 3, 'down').sprint)
      stick.onlostpointercapture({ pointerId: 3 })
      assert(drag(0.72, -2.1).sprint)
      assert(!drag(0.695, -2.1).sprint)
      assert(!drag(0.808, -2.1).sprint)
      const far = drag(1.67, Math.PI / 4)
      assert(far.sprint && Math.abs(Math.hypot(far.x, far.z) - 1) < 1e-10)
      stick.onpointercancel({ pointerId: 5 })
      assert(!drag(0.98).x && !glow)
      assert(drag(0.92, 0, 5, 'down').sprint)
      clearInput()
      assert(!drag(0.96).x && !glow)
      allow = false
      assert(!drag(0.96, 0, 5, 'down').sprint)
      allow = true
      stick.onpointerup({ pointerId: 5 })
    }
  } finally {
    clearInput()
    globalThis.document = old
    globalThis.window = previous
  }
})

test('The plaza blends a 9 m/s sustained sprint into actual stride and stops on release for all four pets', () => {
  for (const id of [3, 0, 1, 2]) {
    const g = new Plaza(),
      f = g.hero,
      order = [id, ...[0, 1, 2, 3].filter((i) => i !== id)]
    Object.assign(f, { x: -24, z: 31.5, a: Math.PI / 2 })
    let cadence,
      cycle,
      before = 0,
      planted = 0
    for (let i = 0; i < 266; i++) {
      const sprint = i >= 80 && i < 176
      g.step({ x: i < 210 ? 1 : 0, sprint }, dt)
      physics.step(g, order, dt, true)
      const a = draw(f, id, g.time)
      assert(Number.isFinite(a.pivot.position.y))
      assert(!f.tumble && f.physical.support.up > 0.52)
      assert.equal(f.sprinting, sprint)
      if (i === 77) {
        assert(Math.abs(f.vx - 6.4) < 0.002)
        cadence = f.steps.phase - before
        cycle = f.steps.cycle
      }
      if (i === 80) assert(f.vx > 6.4 && f.vx < 7.2)
      if (i > 120 && sprint) {
        assert(f.steps.sprint > 0.987 && Math.abs(f.vx - 9) < 0.008)
        assert(f.steps.phase - before > cadence * 1.1 && f.steps.cycle > cycle)
        if (f.physical.feet.some((p) => p.fixed)) planted++
      }
      if (i === 209) assert(f.vx > 6.39 && f.vx < 6.44 && f.steps.sprint < 0.001)
      before = f.steps.phase
    }
    assert(planted > 18 && f.vx < 0.01 && f.run < 0.02)
  }
})

test('Seven on-foot modes accept a held sprint without consuming dash, stacking pads, or bypassing grip load', () => {
  for (const mode of [0, 1, 2, 3, 4, 5, 8]) {
    function simulate(keys, props = {}) {
      const m = new Match(mode, 4),
        f = m.fighters[0]
      Object.assign(f, { x: -3, z: 0, a: Math.PI / 2, ...props })
      for (let i = 0; i < 60; i++) m.move(f, keys, false)
      return f
    }
    const regular = simulate({ x: 1 }),
      fast = simulate({ x: 1, sprint: true })
    assert(fast.sprinting && Math.abs(fast.vx / regular.vx - 1.25) < 0.002, 'mode ' + mode)
    assert.equal(fast.dashCD, 0)
    const stunned = simulate({ x: 1, sprint: true }, { stun: 1 })
    assert(!stunned.sprinting)
    if (mode === 3) {
      const pad = simulate({ x: 1, sprint: true }, { surge: 1 })
      assert(!pad.sprinting && pad.vx < 10.29 && pad.vx > 10.21)
    }
    if (mode === 0) {
      const m = new Match(mode, 4),
        [p, q] = m.fighters
      Object.assign(p, { x: 0, z: 0 })
      Object.assign(q, { x: 1.24, z: 0 })
      m.move(p, { x: 1, grab: true, sprint: true }, false)
      assert(p.held === q && !p.sprinting)
      const dash = simulate({ x: 1, dash: true, sprint: true })
      assert(dash.dashCD > 0 && dash.sprinting)
    }
  }
})
