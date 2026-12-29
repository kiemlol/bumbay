import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FrameMetrics,
  MAX_DURATION_MS,
  MAX_SAMPLES,
  observeScreenRenders,
  performanceRequested,
  summarize,
} from '../src/performance-probe.js'

const portrait = {
  bufferWidth: 780,
  bufferHeight: 1688,
  viewportCssWidth: 390,
  viewportCssHeight: 844,
  devicePixelRatio: 3,
}
const landscape = {
  ...portrait,
  bufferWidth: 1688,
  bufferHeight: 780,
  viewportCssWidth: 844,
  viewportCssHeight: 390,
}

test('explicit opt-in only', () => {
  for (const query of ['', '?perf', '?perf=0', '?perf=true', '?other=1'])
    assert.equal(performanceRequested(query), false)
  assert.equal(performanceRequested('?perf=1'), true)
  assert.equal(performanceRequested('?other=1&perf=1'), true)
})

test('60 Hz and 120 Hz use count / total elapsed interval, not mean instantaneous FPS', () => {
  for (const hz of [60, 120]) {
    const m = new FrameMetrics(0)
    for (let i = 0; i <= hz; i++) m.record(i * (1000 / hz), 'town:on-foot', portrait)
    const r = m.report(1000, 'user')
    assert.equal(r.renderedFrames, hz + 1)
    assert.equal(r.summary.intervals, hz)
    assert.equal(r.summary.averageFps, hz)
    assert.equal(r.summary.frameTimeMs.min, Math.round((1000 / hz) * 1000) / 1000)
    assert.equal(r.summary.frameTimeMs.p95, Math.round((1000 / hz) * 1000) / 1000)
    assert.equal(r.summary.overBudget.find((v) => v.thresholdMs === 20).frames, 0)
  }
  assert.equal(summarize([10, 30]).averageFps, 50)
})

test('long stalls are measured without the simulation delta clamp, with correct percentiles and strict thresholds', () => {
  const r = summarize([8, 16, 20, 34, 50, 240])
  assert.deepEqual(r.frameTimeMs, { min: 8, mean: 61.333, p50: 20, p95: 240, p99: 240, max: 240 })
  assert.equal(r.overBudget.find((v) => v.thresholdMs === 20).frames, 3)
  assert.equal(r.overBudget.find((v) => v.thresholdMs === 50).frames, 1)
})

test('background and WebGL loss break the interval; changed scene and idle frames do not invent stalls', () => {
  const m = new FrameMetrics(0)
  m.record(0, 'town', portrait)
  m.record(16, 'town', portrait)
  m.interrupt('hidden')
  m.record(5000, 'town', portrait)
  m.record(5016, 'town', portrait)
  m.interrupt('contextLost')
  m.record(9000, 'town', portrait)
  m.record(9016, 'town', portrait)
  m.record(10000, 'cafe', portrait)
  m.record(10020, 'cafe', portrait)
  m.record(12000, 'cafe', null)
  m.record(13000, 'cafe', portrait)
  m.record(13020, 'cafe', portrait)
  const r = m.report(13100, 'user')
  assert.deepEqual(
    r.samples.map((s) => s[1]),
    [16, 16, 16, 20, 20]
  )
  assert.deepEqual(r.interruptions, { hidden: 1, contextLost: 1 })
  assert.equal(r.noRenderCallbacks, 1)
  assert.deepEqual(
    r.byScene.map((s) => [s.scene, s.intervals]),
    [
      ['town', 3],
      ['cafe', 2],
    ]
  )
})

test('intentional phone skipping counts the entire gap between submitted renders, not rAF ticks', () => {
  const m = new FrameMetrics(0)
  const scene = 'phone-browsing-24fps-cap'
  m.record(0, scene, portrait, true)
  m.record(16, scene, null, true)
  m.record(33, scene, null, true)
  m.record(50, scene, portrait, true)
  const r = m.report(50, 'user')
  assert.equal(r.summary.averageFps, 20)
  assert.equal(r.renderedFrames, 2)
  assert.equal(r.noRenderCallbacks, 2)
  assert.equal(r.summary.frameTimeMs.max, 50)
})

test('resolution history represents actual buffer changes and viewport rotation, with deduplicated resolutions', () => {
  const m = new FrameMetrics(0, '2026-12-29T13:00:00.000Z')
  m.record(0, 'town', portrait)
  m.record(16, 'town', portrait)
  const lower = { ...portrait, bufferWidth: 620, bufferHeight: 1342 }
  m.record(32, 'town', lower)
  m.record(48, 'town', landscape)
  m.record(64, 'town', portrait)
  const r = JSON.parse(JSON.stringify(m.report(70, 'user')))
  assert.equal(r.schemaVersion, 1)
  assert.equal(r.startedAt, '2026-12-29T13:00:00.000Z')
  assert.deepEqual(
    r.resolutions.map((v) => v.renderedFrames),
    [3, 1, 1]
  )
  assert.deepEqual(
    r.resolutionChanges.map((v) => v.resolutionId),
    [0, 1, 2, 0]
  )
  assert.deepEqual(
    r.samples.map((v) => v[3]),
    [0, 1, 2, 0]
  )
  assert.equal(r.resolutions[0].devicePixelRatio, 3)
})

test('empty sessions serialize null measurements, not zero FPS or NaN', () => {
  const m = new FrameMetrics(0)
  m.record(10, 'town', portrait)
  const r = m.report(11, 'user')
  assert.equal(r.summary.averageFps, null)
  assert.deepEqual(Object.values(r.summary.frameTimeMs), Array(6).fill(null))
  assert.equal(r.summary.overBudget[2].percent, null)
})

test('limits bound session time and number of callbacks; a new session resets measurements', () => {
  const m = new FrameMetrics(10)
  assert.equal(m.limitReached(10 + MAX_DURATION_MS - 1), false)
  assert.equal(m.limitReached(10 + MAX_DURATION_MS), true)
  for (let i = 0; i < MAX_SAMPLES; i++) m.record(i, 'static', null)
  assert.equal(m.limitReached(100), true)
  assert.equal(new FrameMetrics(10).limitReached(100), false)
})

test('screen render observer ignores offscreen targets, preserves this, arguments, return and exceptions, and restores renderer', () => {
  const calls = []
  let observed = 0
  const renderer = {
    target: null,
    getRenderTarget() {
      return this.target
    },
    render(scene, camera) {
      assert.equal(this, renderer)
      calls.push([scene, camera])
      if (scene === 'error') throw new Error('render failed')
      return 'return value'
    },
  }
  const original = renderer.render
  const restore = observeScreenRenders(renderer, () => observed++)
  renderer.target = {}
  renderer.render('thumbnail', 'cam')
  renderer.target = null
  assert.equal(renderer.render('screen', 'cam2'), 'return value')
  assert.throws(() => renderer.render('error', 'cam3'), /render failed/)
  assert.equal(observed, 1)
  assert.deepEqual(calls, [
    ['thumbnail', 'cam'],
    ['screen', 'cam2'],
    ['error', 'cam3'],
  ])
  restore()
  assert.equal(renderer.render, original)
  renderer.render('after', 'cam')
  assert.equal(observed, 1)
})

test('opt-in UI starts/stops recording, exports valid JSON, skips multiple/offscreen renders and resets', async () => {
  const { createPerformanceProbe } = await import('../src/performance-probe.js')
  class Element extends EventTarget {
    constructor(tag) {
      super()
      this.tag = tag
      this.hidden = false
      this.style = {}
      this.children = []
    }
    append(...children) {
      this.children.push(...children)
    }
    setAttribute() {}
    removeAttribute(name) {
      delete this[name]
    }
    click() {
      this.onclick?.()
    }
  }
  const document = new EventTarget()
  document.hidden = false
  document.body = new Element('body')
  document.createElement = (tag) => new Element(tag)
  const window = new EventTarget()
  Object.assign(window, { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3 })
  const originalGlobals = ['document', 'window'].map((key) => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key),
  ])
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document })
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window })
  const ctx = { drawingBufferWidth: 780, drawingBufferHeight: 1688 }
  const renderer = {
    domElement: new Element('canvas'),
    target: null,
    getContext: () => ctx,
    getRenderTarget() {
      return this.target
    },
    render() {},
  }
  const original = renderer.render
  const probe = createPerformanceProbe()
  let link
  try {
    probe.attach(renderer)
    probe.mount()
    const [root] = document.body.children
    const [status, toggle, , download] = root.children
    link = download
    assert.equal(toggle.textContent, 'Bắt đầu đo')
    assert.equal(link.hidden, true)
    assert.equal(renderer.render, original)
    const time = performance.now()
    let called = 0
    probe.frame(
      time,
      (t) => {
        assert.equal(t, time)
        called++
      },
      () => assert.fail('recording disabled'),
      false
    )
    assert.equal(called, 1)
    toggle.click()
    const offscreen = () => {
      renderer.target = {}
      renderer.render()
      renderer.target = null
    }
    const screen = () => renderer.render()
    probe.frame(time + 10, screen, () => 'town', false)
    probe.frame(time + 26, screen, () => 'town', false)
    probe.frame(time + 42, offscreen, () => 'town', false)
    probe.frame(time + 58, screen, () => 'town', false)
    ctx.drawingBufferWidth = 585
    ctx.drawingBufferHeight = 1266
    probe.frame(
      time + 98,
      () => {
        offscreen()
        screen()
        screen()
      },
      () => 'town',
      false
    )
    document.hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    probe.frame(time + 500, screen, () => 'town', false)
    document.hidden = false
    probe.frame(time + 1000, screen, () => 'town', false)
    toggle.click()
    assert.equal(renderer.render, original)
    assert.equal(link.hidden, false)
    assert.match(link.download, /^bump-bay-v10-perf-.*\.json$/)
    const r = await fetch(link.href).then((response) => response.json())
    assert.equal(r.renderedFrames, 5)
    assert.equal(r.noRenderCallbacks, 1)
    assert.equal(r.summary.intervals, 2)
    assert.equal(r.summary.averageFps, 35.714)
    assert.deepEqual(
      r.resolutions.map((v) => v.bufferWidth),
      [780, 585]
    )
    assert.equal(r.interruptions.hidden, 1)
    assert.match(status.textContent, /Đã đo/)
    toggle.click()
    assert.equal(link.hidden, true)
    toggle.click()
    const empty = await fetch(link.href).then((response) => response.json())
    assert.equal(empty.renderedFrames, 0)
    assert.equal(empty.summary.averageFps, null)
  } finally {
    if (link?.href) URL.revokeObjectURL(link.href)
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
})
