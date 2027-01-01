import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLobby } from '../server/live.js'
import { Plaza } from '../src/plaza.js'
import { actions, receiveBlow, remotePose, separate } from '../src/playmates.js'
import { motionBuffer, peerFrames } from '../src/remote.js'

const dt = 1 / 90,
  tab = 'a'.repeat(24)
function player(x) {
  const g = new Plaza()
  g.friends = []
  g.phone = { bodies: [] }
  Object.assign(g.hero, { x, z: 31, y: 0, a: 0, on: true, roam: true })
  return g
}
function pair(t) {
  let now = 10000
  const lobby = createLobby({ clock: () => now })
  t.after(() => lobby.close())
  t.mock.method(performance, 'now', () => now)
  const a = player(-22),
    b = player(-18.2)
  const hits = []
  async function send(g) {
    const h = g.hero
    const pose = {
      zone: 'port',
      x: h.x,
      z: h.z,
      y: h.y,
      a: h.a,
      punch: h.punch,
      hand: h.hand,
      on: h.on,
      ...actions(h),
    }
    const message = await lobby.pulse(g === a ? 'A' : 'B', { tab, pose }).json()
    g.phone.bodies = message.peers
    if (message.blow && message.blow.id !== g.phone.lastBlow) hits.push(message.blow.power)
    receiveBlow(g.phone, message, 'port')
  }
  async function step(count, key = () => ({})) {
    for (let i = 0; i < count; i++) {
      now += dt * 1000
      a.step(key(i), dt)
      b.step({}, dt)
      if (i % 6 === 0) {
        await send(a)
        await send(b)
      }
    }
  }
  return { a, b, step, hits }
}
test('A single tap turns and approaches a peer. Contact is not replayed by duplicate pulses', async (t) => {
  const { a, b, step, hits } = pair(t)
  await step(18)
  const z = a.hero.z
  await step(80, (i) => ({ tap: i === 0 }))
  assert.equal(a.hero.z, z)
  assert.ok(Math.abs(a.hero.a - Math.PI / 2) < 0.002)
  assert.ok(a.hero.x > -20.4 && a.hero.x < -19.8)
  assert.ok(b.hero.x > -18.05)
  assert.deepEqual(hits, [1])
  assert.equal(b.hero.on, true)
})
test('Tapping four times while closing the initial gap still finishes the full chain', async (t) => {
  const { step, hits } = pair(t)
  await step(18)
  await step(274, (i) => ({ tap: [0, 8, 17, 25].includes(i) }))
  assert.deepEqual(hits, [1, 2, 2.5, 1, 4])
})
test('Four committed swings and the flip send distinct blows and the other player gets back up', async (t) => {
  const { a, b, step, hits } = pair(t)
  await step(18)
  await step(270, (i) => ({ hit: i < 200 }))
  assert.deepEqual(hits, [1, 2, 2.5, 1, 4])
  assert.ok(b.hero.tumble)
  await step(330)
  assert.equal(b.hero.tumble, null)
  assert.ok(!b.hero.stun && b.hero.on)
  assert.ok(b.hero.x > -16)
})
test('Assist breaks on stick input, a blocked path, out of range, or a dodge during windup', async (t) => {
  const { a, b, step, hits } = pair(t)
  await step(18)
  a.step({ tap: true }, dt)
  assert.ok(a.hero.approach)
  a.step({ z: -1 }, dt)
  assert.equal(a.hero.approach, null)
  assert.equal(a.hero.punch, 0)
  a.clearLine = () => false
  await step(60, (i) => ({ tap: i === 0 }))
  assert.equal(a.hero.approach, null)
  assert.ok(a.hero.x < -21.8)
  a.clearLine = () => true
  b.hero.x = -14
  await step(12)
  await step(60, (i) => ({ tap: i === 0 }))
  assert.ok(a.hero.x < -21.8)
  Object.assign(b.hero, { x: a.hero.x - 2, z: a.hero.z })
  await step(12)
  await step(8, (i) => ({ tap: i === 0 }))
  assert.ok(a.hero.punch > 0)
  assert.ok(Math.abs(a.hero.a + Math.PI / 2) < 0.001)
  b.hero.x -= 2
  await step(60)
  assert.deepEqual(hits, [])
})
test('A sprint cannot pass through a player. Tangential movement, walking away and crossing beneath a floating player remain possible', () => {
  const g = player(-22)
  const body = { id: 'b', x: -18.2, z: 31, y: 0, roam: true }
  g.phone.bodies = [body]
  for (let i = 0; i < 90; i++) g.step({ x: 1, sprint: true }, dt)
  assert.ok(Math.abs(body.x - g.hero.x - 1.84) < 1e-5)
  g.step({ x: 1, z: 1 }, dt)
  assert.ok(g.hero.z > 31 && g.hero.x <= body.x - 1.839)
  g.step({ x: -1 }, dt)
  assert.ok(g.hero.x < body.x - 1.84)
  body.trick = [1, 5, -1]
  for (let i = 0; i < 85; i++) g.step({ x: 1 }, dt)
  assert.ok(g.hero.x > body.x)
  const a = { ...body, trick: null },
    b = { ...a, id: 'a' }
  const x = a.x
  separate(a, { bodies: [b], self: a.id }, x, a.z, dt)
  separate(b, { bodies: [a], self: b.id }, x, b.z, dt)
  assert.ok(b.x < x && a.x > x)
})
test('The server rejects invalid targets, range, facing, a different floor, stale or repeated contacts', async (t) => {
  let now = 1e4
  const lobby = createLobby({ clock: () => now })
  t.after(() => lobby.close())
  const post = async (id, pose) =>
    lobby
      .pulse(
        id,
        { tab, pose: { zone: 'casino1', roam: true, x: 0, y: 0, z: 0, a: 0, ...pose } },
        id.repeat(16)
      )
      .json()
  const b = { z: 1.95 }
  const { self } = await post('b', b)
  const hit = { swing: 0.46, strike: [1, self, false] }
  await post('a', { swing: 1 })
  now += 200
  for (const attack of [
    { ...hit, z: -2 },
    { ...hit, a: Math.PI },
    { ...hit, zone: 'casino2' },
    { ...hit, roam: false },
    { ...hit, trick: [1, 4, -1] },
    { ...hit, swing: 0 },
  ]) {
    await post('a', attack)
    assert.ok(!(await post('b', b)).blow)
  }
  now += 1500
  await post('a', { swing: 1 })
  now += 237
  await post('a', hit)
  const first = await post('b', b)
  assert.equal(first.blow?.power, 1)
  assert.equal(first.blow?.zone, 'casino1')
  const net = {}
  receiveBlow(net, first, 'casino2')
  assert.equal(net.incoming, undefined)
  receiveBlow(net, first, 'casino1')
  assert.equal(net.incoming.id, first.blow.id)
  net.incoming = null
  receiveBlow(net, first, 'casino1')
  assert.equal(net.incoming, null)
  now += 1000
  await post('a', hit)
  assert.ok(!(await post('b', b)).blow)
})
test('Compact frames retain both balloon clocks, interpolate and clear the trick without restarting a reaction', () => {
  const decode = peerFrames(),
    buffer = motionBuffer(130)
  const guest = {
    id: 'b',
    slot: 4,
    pet: 0,
    x: 0,
    y: 0,
    z: 0,
    a: 0,
    trick: [1, 4, 0.1],
    blow: { id: 'hit', power: 1, hand: 1, angle: 0 },
  }
  const frame = { wire: 2, gone: [], peers: [], moves: [] }
  buffer.push(decode({ ...frame, peers: [guest] }), 0, 0)
  buffer.push(decode({ ...frame, moves: [[4, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, null, [1, 4, 0.2]]] }), 100, 100)
  const f = {}
  remotePose(f, buffer.sample(180)[0], 0.05)
  assert.ok(Math.abs(f.balloon.release - 0.15) < 1e-4)
  remotePose(f, decode({ ...frame, moves: [[4, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0]] })[0], 0.05)
  assert.equal(f.balloon, null)
  assert.equal(f.reaction.age, 0.05)
  const p = decode({ ...frame, moves: [[4, 0, 0, 0, 0, 0, 0, [0, null, [1, 5, -1]]]] })[0]
  assert.deepEqual(p.trick, [1, 5, -1])
})
test('Solo visitors are also within step assist, and cannot pull a player away from a nearby online target', () => {
  const g = new Plaza()
  const f = g.friends[0]
  g.friends = [f]
  g.hero.roam = true
  for (let i = 0; i < 70; i++) g.step({ tap: i === 0 }, dt)
  assert.ok(f.lastHit > 0 && g.hero.x < -0.7)
  g.phone = { bodies: [{ id: 'human', x: g.hero.x + 3.7, y: 0, z: g.hero.z, roam: true }] }
  g.step({ tap: true }, dt)
  assert.equal(g.hero.approach?.id, 'human')
})
