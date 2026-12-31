import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openBayDatabase } from '../server/database.js'
import { createFishing } from '../server/fishing.js'
import { fishBook } from '../server/fish-book.js'
import { ground } from '../server/sweep.js'
import { Angler, rods, species, weather, shore, fishWeight, shoal, target } from '../src/camp/lake.js'
import { destinations } from '../src/camp/map.js'
import { onlineJournal } from '../src/camp/online.js'
import { wharf } from '../src/town.js'

const pier = { zone: 'lake', x: 0, z: -6, a: Math.PI }
const aim = { op: 'aim', turn: 1, rod: 0 }
const cast = { op: 'cast', turn: 1, offset: 0 }
const read = (db, sql, ...args) =>
  db
    .prepare(sql)
    .bind(...args)
    .all().results
function client(user = 'alice', point = pier) {
  const p = { ...point, y: ground(point) }
  return { user, pose: { zone: 'away' }, guard: { worldAt: 0, lakeAt: 0, s: { at: 0, p } } }
}
function lake(t, { point = pier, seconds = 0, dice = 0.5 } = {}) {
  const stats = { writes: 0, reads: 0 }
  const db = openBayDatabase(':memory:', stats)
  t.after(() => db.close())
  const frames = [],
    logs = []
  let now = seconds * 1000
  const c = client('alice', point)
  const book = fishBook(db)
  const fish = createFishing(book, {
    clock: () => now,
    random: () => dice,
    log: (r) => logs.push(r),
    send: (to, frame) => frames.push({ to: to.user, ...frame }),
  })
  c.guard.s.at = now
  function advance(dt, heartbeat = true) {
    now += dt
    if (heartbeat) c.guard.s.at = now
    fish.tick()
    return frames.at(-1)
  }
  let seq = 0,
    id
  function send(input, who = c) {
    const count = frames.length
    fish.command(who, input)
    if (frames.length > count) return frames.at(-1)
  }
  function start(rod = 0, wait = 1220) {
    const ack = send({ ...aim, rod })
    assert.equal(ack.state, 'aim', JSON.stringify(ack))
    id = ack.id
    advance(wait)
    return send(cast)
  }
  const pull = (held) => send({ op: held ? 'pull' : 'ease', turn: 1, id, seq: ++seq })
  return { c, db, stats, book, fish, frames, logs, send, advance, start, pull }
}
function land(env, delay = 0, frame = 66) {
  let seen = env.advance(0)
  let n = 0
  while (seen.state === 'wait' && n++ < 120) seen = env.advance(frame)
  assert.equal(seen.state, 'bite')
  env.advance(delay)
  let held = true
  seen = env.pull(true)
  assert.equal(seen.state, 'fight')
  for (let i = 0; i < 600 && seen.state === 'fight'; i++) {
    const strain = seen.reel[0]
    if (held ? strain > 0.55 : strain < 0.32) {
      seen = env.advance(delay)
      if (seen.state !== 'fight') break
      env.pull((held = !held))
    }
    seen = env.advance(frame)
  }
  assert.equal(seen.state, 'caught', JSON.stringify(seen))
  return seen
}
test('one session per account, bound to the tab, valid physical bank, ground and free rods', (t) => {
  const { c, send, fish, advance, logs, stats } = lake(t)
  for (const invalid of [
    null,
    [],
    {},
    { op: '__proto__', turn: 1 },
    { ...aim, rod: -1 },
    { ...aim, rod: 4 },
    { ...aim, rod: '0' },
  ])
    assert(send(invalid).error)
  for (const p of [
    { ...pier, z: 8.22 },
    { ...pier, z: -9 },
    { ...pier, zone: 'garage' },
    { ...pier, zone: 'casino2' },
    { zone: 'port', x: 0, z: 5, a: 0 },
  ])
    assert.equal(send(aim, client('test', p)).error, 'fish-bank')
  for (const invalid of ['vehicle', 'air', 'water', 'cross', 'stage', 'hall']) {
    c.guard.s[invalid] = true
    assert.equal(send(aim).error, 'fish-bank')
    delete c.guard.s[invalid]
  }
  c.guard.s.p.y = 12
  assert.equal(send(aim).error, 'fish-bank')
  c.guard.s.p.y = 0
  for (const k of ['inactive', 'invalid']) {
    c.guard[k] = true
    assert.equal(send(aim).error, 'fish-bank')
    c.guard[k] = false
  }
  c.pose.sleeping = true
  assert.equal(send(aim).error, 'fish-bank')
  c.pose.sleeping = false
  const a = send(aim)
  assert.match(a.id, /^[a-f0-9]{32}$/)
  assert.equal(send(aim, client('alice')).error, 'fish-busy')
  assert.equal(send(cast, client('alice')).error, 'fish-session')
  assert.equal(send(cast, client('bob')).error, 'fish-session')
  const b = send(aim, client('bob'))
  assert.notEqual(a.id, b.id)
  assert.equal(send({ op: 'pull', turn: 1, seq: 1, id: b.id }).error, 'fish-replay')
  c.guard.s.p.x = 1
  fish.moved(c)
  advance(1200)
  assert.equal(send(cast).error, 'fish-session')
  assert.equal(send(aim).error, 'fish-replay')
  assert.equal(stats.writes, 0)
  assert(logs.length && logs.every((r) => r.event === 'fishing' && r.time && r.reason))
})
test('bad catches, modified book, forcing a species, frozen tension and duplicate controls cannot change the reel', (t) => {
  const { send, advance, frames, stats, book } = lake(t)
  const { id } = send(aim)
  for (const req of [
    { ...cast, cm: 999, kg: 999 },
    { ...cast, sky: 2, period: 3, area: 3 },
    { ...cast, fish: 10 },
    { ...cast, seed: 0.99 },
    { ...cast, power: 1 },
    { ...cast, wait: 0 },
    { ...cast, offset: 1.36 },
    { op: 'land', turn: 1, fish: 10, count: 200 },
    { op: 'book', turn: 1, records: {} },
    { op: 'pull', turn: 1, id, seq: 1, progress: 1, strain: 0, force: 0, dt: 1000 },
  ])
    assert(send(req).error)
  advance(100)
  const reel = { op: 'pull', turn: 1, id, seq: 1 }
  assert.equal(send(cast).state, 'wait')
  assert.equal(send(cast).error, 'fish-replay')
  for (let i = 1; i <= 20; i++) assert.equal(send({ ...reel, seq: i }), undefined)
  advance(4300)
  assert(!frames.some((f) => f.state === 'bite'))
  assert.equal(advance(400).state, 'bite')
  assert.equal(send({ ...reel, seq: 21 }).state, 'fight')
  assert.equal(send({ ...reel, seq: 21 }).error, 'fish-replay')
  for (let i = 22; i <= 50; i++) send({ ...reel, seq: i })
  assert.equal(frames.findLast((f) => f.reel).reel[2], 0)
  assert.equal(send({ ...reel, seq: 52, strain: 0 }).error, 'fish-fields')
  assert.match(advance(3500).note, /Đứt dây/)
  assert.equal(stats.writes, 0)
  assert.deepEqual(book.read('alice').rows, [])
})
test('cancel, movement, stale heartbeat, background, early pull, dry land and disconnect never award fish', (t) => {
  for (const action of [
    'cancel',
    'inactive',
    'invalid',
    'stale',
    'disconnect',
    'early',
    'dry',
    'late',
    'slack',
    'expire',
  ]) {
    const { c, send, start, pull, advance, fish, stats, frames } = lake(t, {
      point: action === 'dry' ? { ...pier, z: 2.45, a: 0 } : pier,
    })
    const splash = start(0, 300)
    if (action === 'expire') c.socket = { expires: 1 }
    if (action === 'dry') assert.equal(splash.state, 'ground')
    if (action === 'cancel') send({ op: 'cancel', turn: 1 })
    if (action === 'disconnect') fish.disconnect(c)
    if (action === 'inactive' || action === 'invalid') c.guard[action] = true
    if (action === 'early') {
      advance(1800)
      assert.match(pull(true).note, /sớm/)
    }
    if (action === 'slack') {
      advance(4700)
      pull(true)
      pull(false)
      assert.match(advance(4000).note, /Chùng/)
    }
    advance(9000, action !== 'stale')
    assert(!frames.some((f) => f.row))
    assert.equal(send(cast).error, 'fish-session')
    assert.equal(stats.writes, 0)
  }
})
test('inputs crossing the end of a bite over a slow connection are harmless', (t) => {
  const { start, advance, pull, logs, stats, frames, send } = lake(t)
  start()
  assert.equal(advance(6700).state, 'miss')
  assert.equal(pull(true), undefined)
  assert.equal(pull(false), undefined)
  assert.deepEqual(logs, [])
  assert.equal(stats.writes, 0)
  advance(3000)
  assert.equal(pull(true), undefined)
  assert.deepEqual(logs, [])
  assert.equal(send({ op: 'pull', turn: 1, id: frames[0].id, seq: 3 }).error, 'fish-session')
})

test('rods, biome odds and sizes match local rules across day, rain, mist and night, including remote islands', (t) => {
  const points = [
    pier,
    ...[5, -13, 14].map((x) => ({ ...pier, x, z: shore(x) + 1 })),
    ...destinations.slice(1, 7).map(([, x, z, a]) => ({ zone: 'lake', x, z, a })),
    { zone: 'port', x: -18, z: 0, a: 0 },
    { zone: 'port', x: wharf.x, z: -71, a: 0 },
  ]
  const skies = new Set(),
    periods = new Set()
  for (const [i, point] of points.entries()) {
    const rod = rods[i % 4],
      seconds = [1, 68, 112, 152][i % 4],
      dice = i === 0 ? 0.9999 : 0.13
    const env = lake(t, { point, seconds, dice })
    const out = env.start(rod.id, i === 0 ? 1300 : 390)
    assert.equal(out.state, 'wait', JSON.stringify({ point, out }))
    if (point.zone === 'lake') {
      assert.deepEqual(out.climate, weather(seconds + (i === 0 ? 1.3 : 0.39)))
      skies.add(out.climate.sky)
      periods.add(out.climate.period)
      const m = target(point, point.a, out.power, rod)
      assert(Math.abs(m.span - out.mark.span) < 0.01)
    }
    const { mark, climate } = out
    const expected = shoal(mark.x, mark.z, climate, rod, () => dice, mark.area)
    const { row, record } = land(env)
    assert.deepEqual(row, [1, expected.fish.id, expected.cm, Math.round(expected.kg * 100)])
    if (i === 0) assert.equal(expected.fish.grade, 4)
    assert.equal(record, true)
    assert.deepEqual(env.stats, { writes: 1, reads: 1 })
    assert(
      !env.frames
        .slice(0, -1)
        .some((f) =>
          /seed|prize|species|fishId|grade|weight|waitTime|row|kg|size|deadline|cm/.test(JSON.stringify(f))
        )
    )
    assert.deepEqual(env.book.read('alice').rows, [row])
    assert.deepEqual(env.book.read('bob').rows, [])
    assert.deepEqual(env.book.read('alice', row[0]).rows, [])
    assert.equal(env.send(cast).error, 'fish-session')
    assert.equal(env.stats.writes, 1)
  }
  assert.equal(periods.size, 4)
  assert.equal(skies.size, 3)
})
test('delayed commands and a low client frame rate can still land fish without striking penalties', (t) => {
  for (const rod of rods) {
    const env = lake(t, { dice: 0.02 })
    env.start(rod.id)
    land(env, 210, 133)
    assert.deepEqual(env.logs, [])
  }
})
test('a catch and its record commit only once, reject impossible size, survive restart and page by account', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fishing-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const path = join(dir, 'test.db')
  let db = openBayDatabase(path)
  const book = fishBook(db)
  const fish = species[0]
  const session = {
    user: 'alice',
    anchor: pier,
    climate: weather(0),
    line: { state: 'caught', strain: 0.4, progress: 1, mark: { area: 0 }, rod: rods[0] },
  }
  function put(id, cm, kg = fishWeight(fish, cm)) {
    session.id = String(id)
    session.line.prize = { fish, cm, kg, area: 0 }
    return book.land(session)
  }
  assert.throws(() => put(0, fish.max + 1))
  assert.throws(() => put(0, fish.min - 1))
  assert.throws(() => put(0, fish.min, 999))
  assert(put(1, 15).record)
  assert.equal(put(1, 26), null)
  assert(put(2, 25).record)
  for (let i = 3; i <= 205; i++) assert(!put(i, 25).record)
  db.close()
  db = openBayDatabase(path)
  t.after(() => db.close())
  assert.equal(fishBook(db).land(session), null)
  assert.deepEqual(
    { ...read(db, 'SELECT * FROM bay_fish_records')[0] },
    {
      account: 'alice',
      species: 0,
      cm: 25,
      weight: Math.round(fishWeight(fish, 25) * 100),
      total: 205,
      best_id: 2,
    }
  )
  const api = fishBook(db)
  const bag = onlineJournal('alice', async (url) =>
    Response.json(api.read('alice', Number(url.split('=')[1])))
  )
  const state = {}
  bag.connect(state)
  state.receiveFish({
    me: 'alice',
    row: [205, 0, 25, 25],
    records: [{ species: 0, total: 205, cm: 25, weight: 25 }],
  })
  await bag.refresh()
  state.receiveFish({
    me: 'alice',
    row: [205, 0, 25, 25],
    records: [{ species: 0, total: 205, cm: 25, weight: 25 }],
  })
  await bag.refresh()
  assert.equal(bag.catches.length, 205)
  assert.equal(bag.catches[0].cm, 15)
  assert.equal(bag.book.fish[0].count, 205)
  assert.equal(bag.land, undefined)
})
test('online animation uses no local roll, interpolates a live reel, shows the exact prize and can recast', async () => {
  const bag = onlineJournal('alice', async () => Response.json({ me: 'alice', rows: [] }))
  const commands = []
  const state = { sendFish: (m) => !!commands.push(m) }
  bag.connect(state)
  const l = new Angler(() => assert.fail('client RNG'))
  bag.attach(l, pier)
  const tick = (n) => {
    for (let i = 0; i < n; i++) l.tick(1 / 90)
  }
  const incoming = (frame) => state.receiveFish({ turn: commands[0].turn, ...frame })
  l.remote.press()
  tick(45)
  l.remote.release()
  incoming({ state: 'aim', id: 'one' })
  incoming({ state: 'wait', mark: l.mark, power: 0.1 })
  tick(900)
  assert.equal(l.state, 'wait')
  incoming({ state: 'bite' })
  tick(1)
  l.remote.press()
  incoming({ state: 'fight', reel: [0.16, 0, 0, 4, 0, 0, 0, 0] })
  tick(1)
  incoming({ state: 'fight', reel: [0.5, 1, 0.3, 3, 1, 0, 5, 0] })
  tick(2)
  assert(l.strain > 0.16 && l.strain < 0.5 && l.bob.side > 0 && l.bob.side < 1)
  l.remote.release()
  assert.deepEqual(
    commands.map((m) => m.op),
    ['aim', 'cast', 'pull', 'ease']
  )
  incoming({
    state: 'caught',
    me: 'alice',
    record: true,
    row: [1, 0, 25, 25],
    records: [{ species: 0, total: 1, cm: 25, weight: 25 }],
  })
  tick(100)
  assert.equal(l.state, 'show')
  assert.equal(l.prize, bag.catches[0])
  assert.equal(l.record, true)
  l.again()
  l.remote.press()
  assert.equal(l.state, 'aim')
  assert.notEqual(commands.at(-1).turn, commands[0].turn)
  l.remote.interrupted()
  tick(1)
  assert.equal(l.state, 'miss')
  l.remote.dispose()
  assert.equal(state.line, null)
})
