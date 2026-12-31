import test from 'node:test'
import assert from 'node:assert/strict'
import { Plaza } from '../src/plaza.js'
import { mount, dismount } from '../src/scooter.js'
import { attachMovement, describePose } from '../src/movement.js'
import { sweep } from '../server/sweep.js'
import { movementGuard } from '../server/movement.js'
import { collisionVersion as map } from '../server/collision-version.js'

// Exercise real 90 Hz physics. Simulate an ordered WebSocket that queues
// multiple samples at the edge and then delivers them microseconds apart.
const tick = 1000 / 90
const batches = [1, 1, 6, 2, 1, 10, 3, 1, 4, 13, 1, 1, 8, 2, 1, 1, 5]
function replay({ frames = [6, 7, 6, 8, 6, 6, 7], groups = batches, limit = 1440, input, setup }) {
  let now = 0,
    seq = 0
  const logs = []
  const c = { key: 'peer', slot: 1, user: 'tester' }
  const guard = movementGuard({
    mode: 'enforce',
    clock: () => now,
    log: (e) => logs.push(e),
    owns: () => true,
  })
  const g = new Plaza()
  const origin = { x: 0, z: 12 }
  Object.assign(g.hero, origin)
  const sample = () => describePose({ ...g.hero, zone: 'port' }, g, null, !!g.bike)
  const send = (pose, i) => {
    const v = guard.validate(c, { pose, map, wire: 2, seq: ++seq }, origin)
    assert.ok(!v.correction, JSON.stringify({ i, seq, now, err: v.correction?.reason, log: logs.at(-1) }))
    assert.equal(v.p.x, pose.x)
    assert.equal(v.p.z, pose.z)
    assert.equal(v.p.y, pose.y)
    assert.ok(v.frame <= now + 1e-6)
    assert.ok(v.queued <= 1100)
  }
  send(sample(), 0)
  setup?.(g)
  if (g.bike) send(sample(), 0)
  let next = frames[0],
    batch = 0,
    n = 0
  const queued = []
  for (let i = 1; i <= limit; i++) {
    g.step(input(i, g), 1 / 90)
    if (i !== next && i !== limit) continue
    next += frames[++n % frames.length]
    queued.push([sample(), i])
    if (queued.length < groups[batch % groups.length] && i !== limit) continue
    now = i * tick
    assert.equal(guard.expire(c), undefined)
    for (const [p, j] of queued) {
      send(p, j)
      now += 0.04
    }
    queued.length = 0
    batch++
  }
  assert.equal(logs.length, 0)
  return g
}
const run = (i) => ({ x: Math.floor((i + 135) / 270) % 2 ? -1 : 1, sprint: true })
test('running and walking through delayed batches do not correct the player', () => {
  replay({ input: (i) => ({ ...run(i), sprint: i > 180 }) })
})
test('dancing while sprinting uses the same physical movement as walking', () => {
  let danced = 0
  replay({
    input: (i, g) => {
      if (i % 270 === 65) g.dance()
      if (g.hero.dance) danced++
      return run(i)
    },
  })
  assert.ok(danced > 400)
})
test('holding jump while sprinting through bursts does not trigger flight checks', () => {
  replay({ input: (i) => ({ ...run(i), jump: true }) })
})
test('successive jumps still land when the ground frame is between samples', () => {
  for (const frames of [[7], [9], [11, 13, 15], [6, 8, 9, 7]])
    replay({ groups: [1], frames, input: (i) => ({ ...run(i), jump: true }) })
})
for (const kind of [0, 1, 4, 6])
  test('accelerating, turning, braking and reversing in batches, kind ' + kind, () => {
    replay({
      limit: 470,
      setup(g) {
        g.viewAngle = -Math.PI / 2
        assert.ok(mount(g, 0, kind))
      },
      input(i, g) {
        if (i === 450) dismount(g)
        if (!g.bike) return { x: 0.25 }
        return {
          jump: i < 232,
          sprint: true,
          x: i < 75 ? 0 : i < 242 ? 0.96 : 0.6,
          hit: i >= 232 && i < 300,
          z: i >= 300 ? 1 : 0,
        }
      },
    })
  })

test('irregular taps and stationary jumps have real landings even in a packet burst', () => {
  replay({ frames: [8, 6, 9, 7, 8, 6], input: (i) => ({ ...run(i), jump: i % 18 === 2 }) })
  replay({ frames: [7, 6, 7], input: () => ({ jump: true }) })
})

test('a burst cannot buy extra time, repeat a warning or change the trusted anchor', () => {
  let now = 0
  const c = { key: 'peer', slot: 1 }
  const guard = movementGuard({ mode: 'enforce', clock: () => now, log: () => {} })
  const start = { x: 0, z: 12, y: 0, zone: 'port', a: 0 }
  const send = (x, extra = {}, single = false) =>
    guard.validate(c, { map, pose: { ...start, x }, ...extra }, start, single)
  send(0)
  now = 900
  send(0.5)
  assert.ok(c.guard.s.queued > 600)
  for (let i = 0; i < 19; i++) {
    const { correction } = send(25, { time: 1e12, wire: 1, type: 'pulse' })
    assert.equal(correction.reason, 'distance')
    assert.equal(correction.warn, false)
    assert.equal(correction.x, 0.5)
    now += 0.05
  }
  assert.equal(c.guard.count, 1)
  assert.ok(send(5, {}, true).correction)
  assert.ok(!send(0.5, {}, true).correction)
  assert.equal(c.guard.s.queued, 0)
  now += 90000
  send(0.5)
  assert.equal(c.guard.s.queued, 0)
  assert.ok(send(4).correction)
})

test('interleaving real batches with continuous extra speed still fails the speed check', () => {
  let now = 0
  const c = { key: 'peer', slot: 1 }
  const guard = movementGuard({ mode: 'enforce', clock: () => now, log: () => {} })
  const p = { x: -25, z: 12, y: 0, zone: 'port', a: 0 }
  const send = (x) => guard.validate(c, { map, pose: { ...p, x } }, p)
  send(-25)
  for (let i = 1; i <= 85; i++) {
    if (i % 5 === 1) now += (5 * 1000) / 15
    const verdict = send(-25 + (i * 9.7) / 15)
    if (verdict.correction) {
      assert.equal(verdict.correction.reason, 'speed')
      return
    }
  }
  assert.fail('sustained excess accepted')
})

test('smoothing a corrected horizontal pivot keeps reporting the live height', () => {
  const g = new Plaza()
  const state = {}
  const update = attachMovement(
    state,
    g,
    () => ({ zone: 'port', hero: g.hero }),
    () => null
  )
  state.correct({ zone: 'port', x: 0.4, y: 0.55, z: 5, a: 0, vy: 6, seq: 3 })
  update(1 / 90)
  for (let i = 0; i < 5; i++) g.step({}, 1 / 90)
  const sample = state.motion({ ...g.hero, zone: 'port' }, false)
  assert.equal(sample.x, 0.4)
  assert.ok(sample.y > 0.55)
  assert.equal(sample.y, g.hero.y)
})

test('a legal car turn at the curb passes while a sweep through a solid still fails', () => {
  const car = { vehicle: { kind: 4, tandem: false } }
  const at = (x, z, a = 0) => ({ x, z, a, y: 0, zone: 'port' })
  assert.ok(sweep(at(9.092, 34.484, -1.383), at(3.485, 34.079, -1.886), car))
  assert.equal(sweep(at(-18, 12), at(-18, 12), car), true)
  assert.equal(sweep(at(-28, 12), at(-28, 24), car), false)
  assert.equal(sweep(at(-28, 12), at(-28, 16), car), false)
})
