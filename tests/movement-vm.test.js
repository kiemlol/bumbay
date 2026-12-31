import test from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { bayServer } from '../server/vm.js'
import { collisionVersion as map } from '../server/collision-version.js'
import { route } from '../src/walk.js'
import { entrances } from '../src/town.js'
import { route as aisle, layout } from '../src/cafe/plan.js'
import { route as drive, stands } from '../src/dealer/plan.js'

async function session(t, lab = false) {
  const origin = lab ? 'http://127.0.0.1:35834' : 'https://bay.test',
    invite = 'LOCALTEST1234'
  const root = mkdtempSync(join(tmpdir(), 'movement-'))
  writeFileSync(join(root, 'index.html'), '<head></head>')
  let now = 1000
  const logs = []
  const app = bayServer({
    root,
    lab,
    origin,
    invite,
    secret: randomBytes(32).toString('hex'),
    database: ':memory:',
    movement: { mode: 'enforce', log: (r) => logs.push(r), clock: () => now },
  })
  const sockets = []
  t.after(async () => {
    for (const ws of sockets) ws.terminate()
    await app.close()
    rmSync(root, { recursive: true, force: true })
  })
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  const url = 'http://127.0.0.1:' + app.server.address().port
  async function user() {
    const headers = { origin, 'content-type': 'application/json' }
    const post = (path, body) =>
      fetch(url + '/api/' + path, {
        headers,
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    headers.cookie = (await post('join', invite)).headers.get('set-cookie').split(';')[0]
    const tab = randomBytes(12).toString('hex')
    const pos = { ...(await (await post('arrival', '')).json()), zone: 'port', y: 0, a: 0 }
    async function live() {
      const ws = new WebSocket(url.replace('http', 'ws') + '/api/live', { headers })
      sockets.push(ws)
      await once(ws, 'open')
      return ws
    }
    const packet = (pose) => ({ type: 'pulse', pose, tab, map })
    const pulse = async (p, dt = 100) => {
      now += dt
      const result = await post('phone', packet(p))
      assert.equal(result.status, 200)
      return result.json()
    }
    async function move(p, dt) {
      const result = await pulse(p, dt)
      assert.ok(!result.correction, JSON.stringify(logs.at(-1)))
      if (p.zone !== 'away') Object.assign(pos, p)
    }
    async function walk(path) {
      for (const target of path) {
        const { x, z } = pos
        const n = Math.ceil(Math.hypot(x - target.x, z - target.z) / 1.15)
        for (let i = 1; i <= n; i++)
          await move({ ...pos, x: x + ((target.x - x) * i) / n, z: z + ((target.z - z) * i) / n }, 210)
      }
    }
    async function enter(index, zone, z) {
      await move(pos)
      await walk(route(pos, entrances[index]))
      await move({ ...pos, intent: { door: index } })
      await move({ zone: 'away' }, 1600)
      await move({ zone, x: 0, y: 0, z, a: 0, intent: undefined }, 4400)
    }
    return { live, packet, pulse, post, pos, tab, enter, move, walk, headers }
  }
  return { user, logs, url }
}
async function read(ws, check) {
  // Corrections and private acknowledgements can arrive in the same TCP chunk.
  for await (const [bytes] of on(ws, 'message', { signal: AbortSignal.timeout(3000) })) {
    const data = JSON.parse(bytes)
    if (check(data)) return data
  }
}

test('authenticated WS correction is private and the fallback cannot launder it via a different endpoint', async (t) => {
  const { user, logs } = await session(t)
  const driver = await user(),
    peer = await user()
  const ws = await driver.live()
  const { tab, pos } = driver
  const send = (p) => ws.send(JSON.stringify(driver.packet(p)))
  send(pos)
  await read(ws, (d) => d.zone === 'port')
  assert.equal((await peer.pulse(peer.pos)).peers[0].x, pos.x)
  send({ ...pos, x: -13.62, z: 22 })
  const { correction } = await read(ws, (d) => d.correction)
  assert.equal(correction.reason, 'distance')
  assert.equal(correction.x, pos.x)
  assert.equal((await peer.pulse(peer.pos)).peers[0].x, pos.x)
  assert.equal((await driver.post('radio', { tab, track: 'chill' })).status, 403)
  assert.equal(
    (await driver.post('cafe', { tab, floor: 1, type: 'sit', table: 6, pose: layout[6] })).status,
    409
  )
  assert.equal((await driver.post('phone', { tab, type: 'buyCar', kind: 7 })).status, 403)
  const forged = await driver.pulse({ ...pos, intent: { kind: 7 } })
  assert.equal(forged.correction.reason, 'vehicle-permission')
  assert.ok(logs.some((e) => e.layer === 'teleport'))
  ws.close()
  await once(ws, 'close')
  const back = await driver.live()
  back.send(JSON.stringify(driver.packet({ ...pos, x: 50 })))
  assert.equal((await read(back, (d) => d.correction)).correction.x, pos.x)
  back.send(JSON.stringify(driver.packet(pos)))
  await read(back, (d) => d.zone === 'port')
})
test('authenticated HTTP enforces the Casino floor and table, and ignores the second pose', async (t) => {
  const me = await (await session(t)).user()
  await me.enter(9, 'casino1', 15)
  const owner = (await (await me.post('wardrobe', { type: 'wardrobe' })).json()).me
  assert.equal(
    (
      await me.post('wardrobe', {
        type: 'init',
        owner,
        revision: 0,
        pet: 4,
        changes: [{ pet: 4, slot: 'shirt', item: 'shirt:3', color: 2 }],
      })
    ).status,
    200
  )
  const table = (id, floor = 1, type = 'sit') =>
    me.post('cafe', {
      type,
      table: id,
      tab: me.tab,
      floor,
      pose: { x: 21, z: 10, y: 2, a: 0, pet: 1, wear: [5, 5, 4, 4], colors: [0, 0, 0, 0] },
    })
  assert.equal((await table(6)).status, 409)
  await me.walk([{ x: 0, z: 12 }])
  await me.walk(aisle(me.pos, layout[6], true))
  assert.equal((await table(6, 2)).status, 409)
  assert.equal((await table(7)).status, 409)
  const result = await (await table(6)).json()
  assert.ok(result.tables[6])
  const guest = result.visitors.find((v) => v.id === result.id)
  assert.ok(Math.abs(guest.x - me.pos.x) < 0.002)
  assert.equal(guest.pet, 4)
  assert.deepEqual(guest.wear, [0, 3, 0, 0])
  assert.equal(guest.colors[1], 2)
  assert.deepEqual(result.tables[6].seats[0].wear, guest.wear)
  await me.walk(aisle(me.pos, { x: 0, z: 12 }))
  const distant = await me.post('cafe', {
    type: 'create',
    table: 6,
    tab: me.tab,
    floor: 1,
    pose: layout[6],
    game: 'uno',
    stake: 5,
  })
  assert.match((await distant.json()).error, /gần bàn/)
})
test('server vehicle permissions follow the SQLite sale and the actual gallery stand', async (t) => {
  const me = await (await session(t)).user()
  await me.enter(10, 'garage', 17.22)
  await me.walk([{ x: 0, z: 12.5 }])
  const buy = (kind) => me.post('phone', { type: 'buyCar', kind, tab: me.tab })
  assert.equal((await buy(5)).status, 403)
  await me.walk(drive(me.pos, stands[1]))
  assert.equal((await buy(6)).status, 403)
  const before = await (await me.post('phone', { type: 'fleet' })).json()
  for (const forged of [
    { price: 0 },
    { coins: 90000 },
    { owned: [5] },
    { sales: [] },
    { owner: 'bad' },
    { kind: '5' },
    { kind: -1 },
  ]) {
    const response = await me.post('phone', { type: 'buyCar', tab: me.tab, kind: 5, ...forged })
    assert.ok([400, 403].includes(response.status))
    const rejected = await response.json()
    assert.deepEqual(rejected.owned, before.owned)
    assert.equal(rejected.coins, before.coins)
  }
  const results = await Promise.all([buy(5), buy(5), buy(5), buy(5)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409, 409])
  for (const result of results) {
    const data = await result.json()
    assert.deepEqual(data.owned, [0, 1, 2, 3, 4, 5])
    assert.equal(data.coins, 12100)
  }
  await me.walk(drive(me.pos, { x: 0, z: 14.92 }))
  await me.move({ zone: 'port', x: 61.87, z: 15.35, y: 0, a: 0 })
  await me.walk([{ x: 54, z: 15.35 }])
  const send = async (fields) => (await me.post('phone', { ...me.packet(me.pos), ...fields })).json()
  const car = { kind: 5, tandem: false }
  assert.deepEqual((await send({ drive: car })).personal.drive, car)
  assert.equal((await send({})).personal, undefined)
  const rejected = await send({ drive: { kind: 6, tandem: false } })
  assert.equal(rejected.correction.reason, 'vehicle-state')
  assert.deepEqual(rejected.personal.drive, car)
  assert.equal((await send({ drive: null })).personal.drive, null)
  assert.equal((await send({ driving: true, price: 1 })).correction.reason, 'vehicle-state')
})
test('one authenticated outfit edit updates WS and HTTP peers, forged appearance never escapes', async (t) => {
  const { user, logs } = await session(t)
  const a = await user(),
    b = await user()
  const get = async (u) => (await u.post('wardrobe', { type: 'wardrobe' })).json()
  const before = await get(a)
  const owner = before.me
  const init = { type: 'init', owner, revision: 0, pet: 10, changes: [] }
  const cookie = a.headers.cookie
  delete a.headers.cookie
  assert.equal((await a.post('wardrobe', init)).status, 401)
  assert.equal((await a.post('phone', { type: 'buyCar', kind: 5 })).status, 401)
  a.headers.cookie = cookie
  assert.equal((await b.post('wardrobe', init)).status, 403)
  assert.equal((await a.post('wardrobe', init)).status, 200)
  const ws = await a.live()
  ws.send(JSON.stringify({ ...a.packet(a.pos), wire: 2 }))
  await read(ws, (r) => r.zone === 'port')
  const observer = await b.live()
  observer.send(JSON.stringify({ ...b.packet(b.pos), wire: 2 }))
  const initial = await read(observer, (r) => r.peers?.length)
  assert.equal(initial.peers[0].pet, 10)
  const outfit = {
    type: 'equip',
    owner,
    revision: 1,
    pet: 10,
    changes: [{ pet: 10, slot: 'hat', item: 'hat:2', color: 5 }],
  }
  const changed = read(observer, (r) => r.peers?.[0]?.wear[0] === 2)
  const ack = read(ws, (r) => r.personal?.wardrobe)
  const writes = await Promise.all([a.post('wardrobe', outfit), a.post('wardrobe', outfit)])
  assert.deepEqual(writes.map((r) => r.status).sort(), [200, 409])
  assert.deepEqual((await ack).personal.wardrobe.changes, outfit.changes)
  const appearance = (await changed).peers[0]
  assert.equal(appearance.colors[0], 5)
  assert.equal(appearance.items, undefined)
  const forged = { ...a.pos, pet: 5, wear: [5, 5, 4, 4], colors: [7, 7, 7, 7] }
  ws.send(JSON.stringify(a.packet(forged)))
  assert.equal((await read(ws, (r) => r.personal?.wardrobe)).personal.wardrobe.outfits[10].wear[0], 2)
  const seen = (await b.pulse(b.pos)).peers[0]
  assert.equal(seen.pet, 10)
  assert.deepEqual(seen.wear, [2, 0, 0, 0])
  assert.ok(logs.some((r) => r.reason === 'pose-outfit'))
  const move = read(observer, (r) => r.moves?.length)
  ws.send(JSON.stringify(a.packet({ ...a.pos, a: 1 })))
  assert.deepEqual((await move).peers, [])
  ws.close()
  await once(ws, 'close')
  const again = await a.live()
  again.send(JSON.stringify({ ...a.packet(a.pos), wardrobeRevision: 1 }))
  assert.deepEqual((await read(again, (r) => r.personal)).personal.wardrobe, await get(a))
  assert.equal((await get(b)).revision, 0)
  assert.equal((await a.post('guard-lab', { action: 'speed', tab: a.tab })).status, 404)
})

test('delta rides reject missing inventory and spoofed flags, only active sessions keep vehicle speed', async (t) => {
  const { user } = await session(t)
  const a = await user()
  const send = async (fields) => (await a.post('phone', { ...a.packet(a.pos), ...fields })).json()
  await a.move(a.pos)
  const missing = await send({ drive: { kind: 6, tandem: false } })
  assert.equal(missing.correction.reason, 'vehicle-permission')
  assert.equal(missing.personal.drive, null)
  for (const drive of [
    true,
    {},
    { kind: '0', tandem: false },
    { kind: 0, owned: true, tandem: false },
    { kind: 4, tandem: true },
  ])
    assert.equal((await send({ drive })).correction.reason, 'vehicle-state')
  const bike = { kind: 0, tandem: false }
  assert.deepEqual((await send({ drive: bike })).personal.drive, bike)
  const ws = await a.live()
  ws.send(JSON.stringify({ ...a.packet(a.pos), drive: bike }))
  assert.deepEqual((await read(ws, (d) => d.personal)).personal.drive, bike)
  assert.equal((await send({})).correction, undefined)
  assert.equal((await send({ drive: null })).personal.drive, null)
  const burst = await send({ pose: { ...a.pos, z: a.pos.z + 3 } })
  assert.equal(burst.correction.reason, 'acceleration')
  assert.equal(burst.correction.vehicle, undefined)
})

test('BumpAnti lab uses the current login and real guards, leaves position, clothes and balance unchanged', async (t) => {
  const { user } = await session(t, true)
  const a = await user()
  await a.move(a.pos)
  const look = async () => (await a.post('wardrobe', { type: 'wardrobe' })).json()
  const owner = (await look()).me
  assert.equal(
    (await a.post('wardrobe', { type: 'init', owner, pet: 2, changes: [], revision: 0 })).status,
    200
  )
  const wardrobe = await look()
  const probe = async (action) => (await a.post('guard-lab', { action, tab: a.tab })).json()
  for (const [action, reason] of Object.entries({
    speed: 'speed',
    warp: 'distance',
    wall: 'sweep',
    fly: 'rise',
    ride: 'vehicle-permission',
    item: 'item-or-dye',
    slot: 'item-or-dye',
    dye: 'item-or-dye',
    coins: 'sale-fields',
    owned: 'sale-fields',
    price: 'sale-fields',
  })) {
    const result = await probe(action)
    assert.equal(result.blocked, true, action)
    assert.equal(result.reason, reason, action)
    assert.equal(result.coins, 20000)
  }
  assert.deepEqual(await probe('duplicate'), { skipped: true, reason: 'no-sale' })
  assert.equal((await a.post('guard-lab', { action: 'ride', tab: a.tab, kind: 5 })).status, 400)
  assert.deepEqual(await look(), wardrobe)
  await a.move(a.pos)
  await a.enter(10, 'garage', 17.22)
  await a.walk([{ x: 0, z: 12.5 }])
  await a.walk(drive(a.pos, stands[1]))
  assert.equal((await a.post('phone', { type: 'buyCar', kind: 5, tab: a.tab })).status, 200)
  assert.deepEqual(await probe('duplicate'), {
    blocked: true,
    reason: 'duplicate',
    coins: 12100,
    vehicles: 6,
  })
})
test('HTTP fallback deltas retain validated clothing and recover after a missed reply', async (t) => {
  const { peerFrames } = await import('../src/remote.js')
  const decode = peerFrames()
  const { user } = await session(t)
  const a = await user(),
    b = await user()
  await a.move(a.pos)
  const see = async (frame) => (await b.post('phone', { ...b.packet(b.pos), frame })).json()
  const first = await see(0)
  assert.equal(first.reset, true)
  assert.deepEqual(decode(first)[0].wear, [0, 0, 0, 0])
  await a.move({ ...a.pos, mode: 'home' })
  const second = await see(first.frame)
  assert.equal(second.peers[0].wear, undefined)
  assert.deepEqual(decode(second)[0].wear, [0, 0, 0, 0])
  await a.move({ ...a.pos, a: 1 })
  const missed = await see(second.frame)
  assert.deepEqual(missed.peers, [])
  assert.equal(missed.moves.length, 1)
  const retry = await see(second.frame)
  assert.equal(retry.reset, true)
  assert.deepEqual(decode(retry)[0].wear, [0, 0, 0, 0])
})

test('the fishing socket takes its position from movement history, never the book or another account', async (t) => {
  const { user, url, logs } = await session(t, true)
  const a = await user()
  const getBook = () => fetch(url + '/api/fishing', { headers: a.headers })
  assert.equal((await fetch(url + '/api/fishing')).status, 401)
  assert.equal((await a.post('fishing', { species: 10, cm: 199, kg: 900 })).status, 400)
  assert.equal((await fetch(url + '/api/fishing?owner=someone', { headers: a.headers })).status, 400)
  assert.deepEqual((await (await getBook()).json()).rows, [])
  const start = { op: 'aim', turn: 1, rod: 1 }
  const ws = await a.live()
  async function fish(socket, body) {
    socket.send(JSON.stringify({ fishing: body }))
    return (await read(socket, (d) => d.fishing)).fishing
  }
  ws.send(JSON.stringify(a.packet(a.pos)))
  assert.equal((await fish(ws, start)).error, 'fish-bank')
  const forged = { ...a.pos, zone: 'lake', z: -6, x: 0, a: Math.PI, private: true }
  ws.send(JSON.stringify(a.packet(forged)))
  assert.equal((await fish(ws, start)).error, 'fish-bank')
  await a.enter(7, 'lake', 8.22)
  await a.walk([{ x: 0, z: -6 }])
  ws.send(JSON.stringify(a.packet(forged)))
  const first = await fish(ws, start)
  assert.equal(first.state, 'aim')
  assert.equal((await fish(ws, { ...start, turn: 2 })).error, 'fish-busy')
  assert.equal((await fish(ws, { op: 'cast', turn: 1, offset: 0, power: 1 })).error, 'fish-fields')
  assert.equal((await fish(ws, { op: 'land', turn: 1, id: first.id })).error, 'fish-command')
  assert.equal((await fish(ws, { op: 'cast', turn: 1, offset: 0 })).state, 'wait')
  const peer = await user()
  const peerWs = await peer.live()
  peerWs.send(JSON.stringify(peer.packet(peer.pos)))
  const pull = { op: 'pull', turn: 1, seq: 1, id: first.id }
  assert.equal((await fish(peerWs, pull)).error, 'fish-session')
  const result = await peer.pulse(peer.pos)
  assert(!JSON.stringify(result).includes(first.id))
  ws.close()
  await once(ws, 'close')
  const again = await a.live()
  again.send(JSON.stringify(a.packet(forged)))
  assert.equal((await fish(again, pull)).error, 'fish-session')
  const next = await fish(again, { ...start, turn: 2 })
  assert.equal(next.state, 'aim')
  assert.notEqual(next.id, first.id)
  again.send(JSON.stringify({ ...a.packet(forged), sleeping: true }))
  assert.equal((await read(again, (d) => d.fishing)).fishing.state, 'miss')
  assert.deepEqual((await (await getBook()).json()).rows, [])
  for (const action of ['giant', 'legend', 'instant', 'journal']) {
    const result = await a.post('guard-lab', { tab: a.tab, action })
    assert.equal((await result.json()).blocked, true)
  }
  assert(logs.some((l) => l.event === 'fishing' && l.reason === 'fish-book'))
  assert.deepEqual((await (await getBook()).json()).rows, [])
})
