import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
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

async function session(t) {
  const origin = 'https://bay.test',
    invite = 'LOCALTEST1234'
  const root = mkdtempSync(join(tmpdir(), 'movement-'))
  writeFileSync(join(root, 'index.html'), '<head></head>')
  let now = 1000
  const logs = []
  const app = bayServer({
    root,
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
    return { live, packet, pulse, post, pos, tab, enter, move, walk }
  }
  return { user, logs }
}
async function read(ws, check) {
  for (;;) {
    const [bytes] = await once(ws, 'message', { signal: AbortSignal.timeout(3000) })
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
  const table = (id, floor = 1, type = 'sit') =>
    me.post('cafe', { type, table: id, tab: me.tab, floor, pose: { x: 21, z: 10, y: 2, a: 0 } })
  assert.equal((await table(6)).status, 409)
  await me.walk([{ x: 0, z: 12 }])
  await me.walk(aisle(me.pos, layout[6], true))
  assert.equal((await table(6, 2)).status, 409)
  assert.equal((await table(7)).status, 409)
  const result = await (await table(6)).json()
  assert.ok(result.tables[6])
  const guest = result.visitors.find((v) => v.id === result.id)
  assert.ok(Math.abs(guest.x - me.pos.x) < 0.002)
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
  assert.ok((await (await buy(5)).json()).owned.includes(5))
  await me.walk(drive(me.pos, { x: 0, z: 14.92 }))
  await me.move({ zone: 'port', x: 61.87, z: 15.35, y: 0, a: 0 })
  await me.walk([{ x: 54, z: 15.35 }])
  await me.move({ ...me.pos, intent: { kind: 5 } })
})
