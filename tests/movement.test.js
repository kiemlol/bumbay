import test from 'node:test'
import assert from 'node:assert/strict'
import { movementGuard } from '../server/movement.js'
import { collisionVersion as map } from '../server/collision-version.js'
import { sweep, landing, ground } from '../server/sweep.js'
import { createLobby } from '../server/live.js'
import { Plaza } from '../src/plaza.js'
import { describePose, attachMovement } from '../src/movement.js'
import { launch, returnToLand } from '../src/swim.js'
import { mount, drive, dismount } from '../src/scooter.js'
import { deckHeight, entrances, crossings, blocked } from '../src/town.js'
import { route } from '../src/walk.js'
import { route as indoorRoute, layout } from '../src/cafe/plan.js'
import { route as garageRoute, stands } from '../src/dealer/plan.js'

const pose = (x = 0, z = 5, y = 0, zone = 'port', intent) => ({ x, z, y, a: 0, zone, intent })
const stamp = (p) => ({ pose: p, map })
function history(spawn = pose(), options = {}) {
  let now = 0
  const logs = [],
    c = { key: 'test', user: 'test', slot: 1, pose: spawn }
  const guard = movementGuard({ mode: 'enforce', clock: () => now, log: (e) => logs.push(e), ...options })
  const send = (p, ms = 67, extra = {}) => {
    now += ms
    const v = guard.validate(c, { ...stamp(p), ...extra }, spawn)
    if (v.p) c.pose = v.p
    return v
  }
  const ok = (p, ms, extra) => {
    const v = send(p, ms, extra)
    assert.ok(!v.correction, JSON.stringify(logs.at(-1)))
    return v
  }
  ok(spawn)
  return { c, send, ok, logs, guard, wait: (ms) => (now += ms) }
}

test('teleports, false floor, forged clock and status flags cannot move the anchor', () => {
  const { send, c, logs } = history()
  for (let n = 0; n < 5; n++) {
    const v = send({ ...pose(45, 13), ground: 9, sprinting: true, driving: true, on: true }, 65, {
      time: 1e15,
      latency: 1e6,
    })
    assert.deepEqual([v.correction.x, v.correction.z, v.correction.reason], [0, 5, 'distance'])
    assert.equal(v.correction.warn, n === 3)
  }
  assert.equal(c.guard.s.p.x, 0)
  assert.ok(logs.some((e) => e.warn && e.time && e.score >= 10 && e.d > 40))
  assert.equal(send(pose(0, 14.94, 0, 'casino1')).correction.reason, 'portal')
  assert.equal(send(pose(), 1, { map: 'old' }).correction.reason, 'map-version')
  assert.equal(send(pose(0, 5, NaN)).correction.reason, 'malformed')
  assert.equal(send(pose(12), 180000).correction.reason, 'distance')
  assert.equal(send({ ...pose(7), sprinting: true }, 4).correction.reason, 'speed')
})
test('small alternating speed excess consumes a single non-renewing budget', () => {
  let v,
    x = 0
  const game = history(pose(0, 10))
  let excess = 0
  for (let i = 0; i < 90; i++) {
    x += (i % 2 ? 9.55 : 9.1) * 0.065
    v = game.send({ ...pose(x, 10), sprinting: true }, 65)
    if (v.correction) {
      excess = i
      break
    }
  }
  assert.ok(excess > 5 && excess < 85)
  assert.equal(v.correction.reason, 'speed')
  assert.ok(history().send(pose(3), 10).correction)
})
test('walk, sprint, variable frame pacing, network stalls and sleep resume', () => {
  const { ok, send, c } = history(pose(0, 10))
  let x = 0
  for (const dt of [66, 73, 59, 170, 125, 340, 23, 58, 145, 400, 126, 46, 145]) {
    x += dt * 0.0064
    ok(pose(x, 10), dt)
  }
  for (let i = 0; i < 32; i++) ok(pose((x += 0.6), 10), 1000 / 15)
  assert.equal(c.guard.s.sprinting, true)
  ok(pose(70, 40, 4), 40, { sleeping: true })
  ok(pose(x, 10), 90000)
  assert.ok(send(pose(x + 7, 10), 1).correction)
  ok({ zone: 'away' })
  assert.ok(send(pose(x + 20, 10), 7000).correction)
})
test('gravity, vertical velocity, forged ground, midair jump, stale apex and falling', () => {
  const game = history()
  assert.equal(game.send({ ...pose(0, 5, 8), ground: 8, on: true, vy: 0 }).correction.reason, 'rise')
  for (let i = 1; i < 13; i++) {
    const t = i / 16
    game.ok(pose(0, 5, Math.max(0, 8.4 * t - 11.5 * t * t)), 62.5)
  }
  game.ok(pose(0, 5, 0.61), 80)
  game.ok(pose(0, 5, 1.3), 145)
  game.ok(pose(0, 5, 0.91), 235)
  assert.equal(game.send(pose(0, 5, 1.33), 80).correction.reason, 'air-jump')
  game.wait(1600)
  assert.equal(game.guard.expire(game.c).y, 0)
  const air = history()
  air.ok(pose(0, 5, 0.45))
  for (let i = 0; i < 6; i++) air.send(pose(0, 5, 0.45))
  assert.equal(air.logs[0].reason, 'hover')
  assert.equal(air.send(pose(0, 5, 0.47), 900).correction.reason, 'gravity')
})
test('swept solids between free endpoints, map limits, narrow aisle, bridge and deck slope', () => {
  assert.ok(!blocked(6, 4.2) && !blocked(6, 0.8))
  assert.equal(sweep(pose(6, 4.2), pose(6, 0.8)), false)
  assert.equal(sweep(pose(3, 4), pose(9, 1)), false)
  assert.equal(history(pose(6, 4.2)).send(pose(6, 0.8), 540).correction.reason, 'sweep')
  assert.equal(sweep(pose(0, 5, 0, 'garage'), pose(0, -5, 0, 'garage')), false)
  assert.equal(sweep(pose(0, 14, 0, 'garage'), pose(5, 16, 0, 'garage')), false)
  assert.equal(sweep(pose(0, 12, 0, 'casino1'), pose(0, -11, 0, 'casino1')), true)
  assert.equal(sweep(pose(0, 6, 0, 'casino1'), pose(10, 6, 0, 'casino1')), false)
  assert.equal(sweep(pose(0, 8, 0, 'lake'), pose(0, 18, 0, 'lake')), false)
  assert.equal(sweep(pose(-6, 7, 0, 'lake'), pose(-15, 7, 0, 'lake')), false)
  const { x, start, end } = crossings[1]
  const h = history(pose(x, start + 1))
  for (let z = start + 1; z > end - 1; z -= 0.43) h.ok(pose(x, z, deckHeight(x, z)), 75)
})
test('only a valid mount on a legal footprint grants vehicle acceleration and turning', () => {
  const { ok, send } = history(pose(0, 10))
  const ride = (x, z, kind = 0) => pose(x, z, 0, 'port', { kind })
  assert.equal(send(ride(0, 10, 6)).correction.reason, 'vehicle-permission')
  assert.equal(send(ride(2, 10)).correction.reason, 'mount')
  ok(ride(0, 10))
  assert.equal(send(ride(0, 11.4), 70).correction.reason, 'acceleration')
  assert.equal(send(ride(0, 10, 4)).correction.reason, 'vehicle-state')
  assert.ok(send({ ...ride(0, 10), a: 2 }).correction)
  assert.equal(history().send({ ...pose(0, 5, 0, 'lake'), intent: { kind: 1 } }).correction.reason, 'portal')
})
test('real 90 Hz motorcycle and car curves, changing throttle and stopping', () => {
  for (const kind of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    const g = new Plaza()
    Object.assign(g.hero, { x: 0, z: 12 })
    g.viewAngle = -Math.PI / 2
    const h = history(pose(0, 12), { owns: () => true })
    assert.ok(mount(g, 0, kind))
    function sample(ms) {
      h.ok(describePose({ ...g.hero, zone: 'port' }, g, null, true), ms)
    }
    sample(60)
    for (let i = 1; i <= 270; i++) {
      drive(g, { jump: i < 192, sprint: true, x: i < 60 ? 0.12 : 0, hit: i >= 192 }, 1 / 90)
      if (i % 6 === 0) sample(1000 / 15)
    }
  }
})
test('real shore vault, swimming, turn, return and rejected dry-land vault', () => {
  const g = new Plaza()
  Object.assign(g.hero, { x: 0, z: 0.5 })
  const h = history(pose(0, 0.5))
  assert.ok(h.send(pose(0, 0.5, 0, 'port', { aim: { x: 0, z: 6 } })).correction)
  g.step({}, 1 / 90)
  assert.ok(launch(g))
  for (let i = 1; i <= 900 && g.swim; i++) {
    if (i === 168) returnToLand(g)
    g.step(i < 153 ? { x: 0.15, z: -1, sprint: true } : {}, 1 / 90)
    if (i % 6 === 0) h.ok(describePose({ ...g.hero, zone: 'port' }, g, null, true), 1000 / 15)
  }
  assert.equal(g.swim, null)
  h.ok({ ...g.hero, zone: 'port' }, 1000 / 15)
})
function walk(h, path, zone = 'port') {
  for (const dest of path) {
    const start = h.c.guard.s.p
    const n = Math.max(1, Math.ceil(Math.hypot(dest.x - start.x, dest.z - start.z) / 0.5))
    for (let i = 1; i <= n; i++) {
      const p = pose(start.x + ((dest.x - start.x) * i) / n, start.z + ((dest.z - start.z) * i) / n, 0, zone)
      p.y = ground(p)
      h.ok(p, 90)
    }
  }
}
function approach(h, i) {
  walk(h, route(h.c.guard.s.p, entrances[i]))
  h.ok({ ...h.c.guard.s.p, intent: { door: i } })
  h.ok({ zone: 'away' }, 1600)
}
test('verified doors, casino lift, seats and exit stay bound to the correct floor', () => {
  const h = history()
  approach(h, 9)
  const room = 'casino1'
  h.ok(pose(0, 15.28, 0, room), 4800)
  assert.equal(h.guard.authorize(h.c, 'table', 6, room), false)
  assert.equal(h.send(pose(0, 12, 0, 'casino2')).correction.reason, 'portal')
  walk(h, [{ x: 0, z: 12 }], room)
  walk(h, indoorRoute(h.c.pose, layout[6], true), room)
  assert.equal(h.guard.authorize(h.c, 'table', 6, room), true)
  assert.equal(h.guard.authorize(h.c, 'table', 6, 'casino2'), false)
  assert.equal(h.guard.authorize(h.c, 'table', 2, room), false)
  walk(h, indoorRoute(h.c.pose, { x: 0, z: -10.95 }), room)
  h.ok(pose(0, -10.95, 0, 'casino2'))
  h.ok(pose(0, -10.95, 0, room))
  walk(h, [{ x: 0, z: 14.4 }], room)
  const target = landing(9)
  h.ok(pose(target.x, target.z))
})
test('garage purchase limited to the right stand, lake entry and local match returns', () => {
  const h = history()
  approach(h, 10)
  h.ok(pose(0, 17.24, 0, 'garage'))
  walk(h, [{ x: 0, z: 12.5 }], 'garage')
  walk(h, garageRoute(h.c.pose, stands[1]), 'garage')
  assert.ok(h.guard.authorize(h.c, 'sale', 5))
  assert.ok(!h.guard.authorize(h.c, 'sale', 6))
  const lake = history()
  approach(lake, 7)
  lake.ok(pose(0, 8.22, 0, 'lake'))
  walk(lake, [{ x: 0, z: -15 }], 'lake')
  const l = landing(7)
  lake.ok(pose(l.x, l.z))
  const hall = history()
  approach(hall, 1)
  const other = landing(4),
    correct = landing(1)
  assert.ok(hall.send(pose(other.x, other.z)).correction)
  hall.ok(pose(correct.x, correct.z))
})
test('real automatic walk follows checked waypoints to each hall, including near corners', () => {
  for (const { x, z } of entrances) {
    const g = new Plaza(),
      h = history()
    g.walkTo(x, z)
    for (let i = 1; i <= 1800 && g.route.length; i++) {
      g.step({}, 1 / 90)
      if (i % 6 === 0) h.ok(describePose({ ...g.hero, zone: 'port' }, g, null, false), 1000 / 15)
    }
    assert.ok(Math.hypot(g.hero.x - x, g.hero.z - z) < 0.1)
  }
})
test('log-only mode, layer switches, and lerp of a same-zone correction', () => {
  const m = history(pose(), { mode: 'monitor' })
  m.ok(pose(30, 10))
  assert.equal(m.logs[0].reason, 'distance')
  assert.equal(m.c.guard.s.p.x, 0)
  assert.ok(!movementGuard({ mode: 'off' }))
  assert.throws(() => movementGuard({ disabled: ['spedd'] }))
  history(pose(), { disabled: ['fly'] }).ok(pose(0, 5, 5))
  const state = {},
    g = new Plaza()
  const step = attachMovement(
    state,
    g,
    () => ({ zone: 'port', hero: g.hero }),
    () => null
  )
  state.correct({ ...pose(1), vy: 0, seq: 2 })
  step(0.032)
  assert.ok(g.hero.x > 0 && g.hero.x < 1)
  state.correct({ ...pose(-1), vy: 0, seq: 1 })
  step(0.14)
  assert.equal(g.hero.x, 1)
})
test('HTTP and WS share one validated history, rejected moves do not reach the room or radio', async (t) => {
  let now = 1000
  const lobby = createLobby({
    clock: () => now,
    movement: { mode: 'enforce', clock: () => now, log: () => {} },
  })
  t.after(() => lobby.close())
  const tab = 'a'.repeat(24)
  const send = async (user, p, more = {}) => (await lobby.pulse(user, { ...stamp(p), tab, ...more })).json()
  const peek = async () => (await send('watch', pose())).peers[0]
  await send('walk', pose())
  assert.equal((await peek()).x, 0)
  const radio = pose(-13.62, 22)
  const fail = await send('walk', radio)
  assert.equal(fail.correction.x, 0)
  assert.ok(!lobby.canSelect('walk', tab))
  assert.equal((await peek()).x, 0)
  assert.ok(!lobby.table('walk', { type: 'sit', floor: 1, table: 0, tab }))
  assert.ok(!lobby.canBuy('walk', { kind: 7, tab }))
  for (let i = 1; i <= 50; i++) {
    now += 100
    const p = pose((radio.x * i) / 50, 5 + (17 * i) / 50)
    assert.ok(!(await send('walk', p)).correction)
  }
  assert.ok(lobby.canSelect('walk', tab))
  assert.equal((await peek()).x, -13.62)
  assert.ok((await send('walk', pose(-42, 22))).correction)
  assert.ok(!lobby.canSelect('walk', tab))
  await send('walk', radio, { revision: 1, leave: true })
  assert.ok((await send('walk', pose(), { revision: 2 })).correction)
})

test('batched packets, jitter and intermittent 300 ms gaps preserve real vehicle acceleration', () => {
  for (const delays of [
    [96, 37],
    [110, 25],
    [76, 82, 44, 22, 109],
    [300, 1, 1, 1, 30],
    [90, 44, 65, 67, 60, 70],
  ]) {
    const h = history(pose(0, 12)),
      g = new Plaza()
    Object.assign(g.hero, { x: 0, z: 12 })
    g.viewAngle = -Math.PI / 2
    assert.ok(mount(g, 0, 0))
    const sample = (ms) => h.ok(describePose({ ...g.hero, zone: 'port' }, g, null, true), ms)
    sample(0)
    for (let i = 1; i <= 240; i++) {
      drive(g, { jump: true, sprint: true }, 1 / 90)
      if (i % 6 === 0) sample(delays[(i / 6 - 1) % delays.length])
    }
  }
})

test('late HTTP sequence, interrupted spawn, unauthorized lift and locally selected minigames', () => {
  const h = history()
  h.ok(pose(0.2), 80, { seq: 5 })
  assert.equal(h.send(pose(60), 0, { seq: 3 }).stale, true)
  assert.equal(h.c.guard.s.p.x, 0.2)
  const c = { key: 'next' }
  const m = h.guard.validate(c, stamp(pose()), { x: -6.2, z: 16.96 })
  assert.equal(m.correction.reason, 'spawn')
  assert.equal(m.correction.x, -6.2)
  assert.equal(h.logs.length, 0)
  h.ok({ zone: 'away', menu: 7 }, 2000)
  assert.equal(h.send(pose(0, 8.22, 0, 'lake'), 3400).correction.reason, 'portal')
  const hall = history()
  approach(hall, 1)
  hall.ok({ zone: 'away', menu: 7 }, 1400)
  hall.ok(pose(0, 8.22, 0, 'lake'), 4000)
  const casino = history()
  approach(casino, 9)
  assert.equal(casino.send(pose(0, 15, 0, 'casino2')).correction.reason, 'portal')
  casino.ok(pose(0, 15, 0, 'casino1'))
  assert.equal(casino.send(pose(0, -10.9, 0, 'casino2')).correction.reason, 'portal')
})
test('new sleep revision cannot set arbitrary coordinates, and a stale keepalive cannot undo a wake', async (t) => {
  let now = 0
  const lobby = createLobby({
    clock: () => now,
    movement: { mode: 'enforce', clock: () => now, log: () => {} },
  })
  t.after(() => lobby.close())
  const tab = 'a'.repeat(24)
  const pulse = async (user, p, more = {}) => (await lobby.pulse(user, { ...stamp(p), tab, ...more })).json()
  const other = async () => (await pulse('other', pose())).peers[0]
  await pulse('me', pose())
  const nap = { revision: 1, sleeping: true }
  await pulse('me', { ...pose(42, 8, 3), ground: 8, on: false }, nap)
  const sleeping = await other()
  assert.deepEqual([sleeping.sleeping, sleeping.x, sleeping.y, sleeping.z], [true, 0, 0, 5])
  now += 61000
  await pulse('me', pose(), { revision: 2 })
  await pulse('me', pose(42, 8, 3), nap)
  assert.ok(!(await other()).sleeping)
  assert.ok((await pulse('me', pose(8), { revision: 2 })).correction)
})
test('guard distinguishes bridges from the water below and rejects a long fall through the map', () => {
  const bridge = crossings[1]
  const h = history(pose(bridge.x, bridge.z, deckHeight(bridge.x, bridge.z)))
  assert.equal(h.send(pose(bridge.x, bridge.z, -3.23)).correction.reason, 'below-ground')
  assert.ok(sweep(pose(bridge.x - 2, bridge.z), pose(bridge.x + 2, bridge.z), { water: true }))
  assert.equal(h.send({ ...pose(bridge.x, bridge.z, 22), on: true, ground: 22 }).correction.reason, 'rise')
})
test('walk-out follows server-selected paths at 12 m/s around stands and Casino chairs', () => {
  const h = history()
  approach(h, 9)
  h.ok(pose(0, 15, 0, 'casino1'))
  walk(h, [{ x: 0, z: 12 }], 'casino1')
  walk(h, indoorRoute(h.c.pose, layout[3], true), 'casino1')
  function follow(game, path) {
    for (const target of path) {
      for (let i = 0; i < 200; i++) {
        const p = game.c.pose
        const dx = target.x - p.x,
          dz = target.z - p.z,
          d = Math.hypot(dx, dz)
        if (d < 0.01) break
        const f = Math.min(1, 0.8 / d)
        game.ok(pose(p.x + f * dx, p.z + f * dz, 0, p.zone, { leave: true }), 1000 / 15)
      }
    }
    assert.ok(game.c.pose.z >= 12.48)
  }
  follow(h, indoorRoute(h.c.pose, { x: 0, z: 12.5 }))
  const g = history()
  approach(g, 10)
  g.ok(pose(0, 17.24, 0, 'garage'))
  walk(g, [{ x: 0, z: 12.5 }], 'garage')
  walk(g, garageRoute(g.c.pose, stands[6]), 'garage')
  follow(g, garageRoute(g.c.pose, { x: 0, z: 14.92 }))
})
test('tight continuous steps cannot reset height and acceleration allowances', () => {
  const h = history()
  h.ok(pose(0, 5, 0.2), 18)
  h.ok(pose(0, 5, 0.5), 1)
  h.ok(pose(0, 5, 0.8), 1)
  assert.ok(h.send(pose(0, 5, 1.1), 1).correction)
  const bike = history(pose(0, 12))
  bike.ok(pose(0, 12, 0, 'port', { kind: 4 }))
  assert.ok(bike.send({ ...pose(0, 12, 0, 'port', { kind: 4 }), a: 1 }, 600).correction)
  for (let i = 1; i <= 6; i++) bike.ok(pose(0, 12, 0, 'port', { kind: 4 }), 100)
  assert.ok(bike.send(pose(0, 13.5, 0, 'port', { kind: 4 }), 70).correction)
})

test('a frozen Safari tab resumes a jump without adding airtime or generating a hover warning', () => {
  const h = history()
  h.ok(pose(0, 5, 0.58), 80)
  h.ok(pose(0, 5, 0.58), 10, { sleeping: true })
  h.ok(pose(0, 5, 0.58), 85000)
  h.ok(pose(0, 5, 1.28), 140)
  h.ok(pose(0, 5, 0.95), 345)
  h.ok(pose(), 180)
  assert.equal(h.logs.length, 0)
})

test('dismount between samples charges the final wheel movement once and revokes vehicle speed', () => {
  const g = new Plaza(),
    h = history(pose(0, 12))
  Object.assign(g.hero, { x: 0, z: 12 })
  g.viewAngle = -Math.PI / 2
  assert.ok(mount(g, 0, 0))
  const sample = () => h.ok(describePose({ ...g.hero, zone: 'port' }, g, null, !!g.bike), 1000 / 15)
  sample()
  for (let i = 1; i <= 185; i++) {
    drive(g, { jump: true, sprint: true }, 1 / 90)
    if (i % 6 === 0) sample()
  }
  dismount(g)
  assert.equal(sample().vehicle, undefined)
  assert.ok(h.send(pose(g.hero.x + 2, 12), 60).correction)
})
