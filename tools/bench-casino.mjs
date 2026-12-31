// Run after npm run build:vm. All 40 players use a private, in-memory VM
// on loopback. Keep the pose updates running while all eight tables draw.
import { fileURLToPath } from 'node:url'
import { bayServer } from '../dist/vm/server/vm.js'
import WebSocket from 'ws'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
const origin = 'https://bay.test',
  invite = 'BAYTESTA1234'
const app = bayServer({
  origin,
  invite,
  secret: randomBytes(32).toString('hex'),
  root: fileURLToPath(new URL('../dist/vm/client', import.meta.url)),
  database: ':memory:',
})
app.server.listen(0, '127.0.0.1')
await once(app.server, 'listening')
const base = 'http://127.0.0.1:' + app.server.address().port
const clients = [],
  times = [],
  payload = [],
  datetimes = []
let counting = false,
  failures = 0,
  pushes = 0
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const id = () => randomBytes(12).toString('hex')
async function player(i) {
  const res = await fetch(base + '/api/join', { method: 'POST', headers: { origin }, body: invite })
  const cookie = res.headers.get('set-cookie').split(';')[0]
  const ws = new WebSocket(base.replace('http', 'ws') + '/api/live', { headers: { cookie, origin } })
  await once(ws, 'open')
  const table = i % 8,
    tab = id(),
    pose = { zone: 'casino1', x: 0, z: 1, a: 0, pet: i % 11 },
    pending = new Map()
  const ping = () =>
    ws.send(JSON.stringify({ wire: 2, pose: { ...pose, look: Math.cos(Date.now() / 1000 + i) }, tab }))
  function send(type, params = {}) {
    const rid = id()
    return new Promise((resolve, reject) => {
      const start = performance.now()
      const timeout = setTimeout(() => reject(Error('no ack')), 2500)
      pending.set(rid, (state) => {
        clearTimeout(timeout)
        if (state.error) return reject(Error(state.error))
        if (counting) times.push(performance.now() - start)
        resolve(state)
      })
      ws.send(
        JSON.stringify({
          cafe: {
            rid,
            base: c.last?.revision,
            cmd: { type, op: id(), pose, floor: 1, game: 'uno', stake: 10, table, ...params },
          },
        })
      )
    })
  }
  const c = (clients[i] = { ws, send, ping })
  ws.on('message', (raw) => {
    const { cafe } = JSON.parse(raw)
    if (!cafe) return
    if (counting) payload.push(raw.byteLength)
    const { rid, state } = cafe
    if (state.indices) {
      assert.equal(state.revision, c.last.revision + 1)
      state.indices.forEach((i, j) => {
        c.last.tables[i] = state.tables[j]
      })
      c.last.revision = state.revision
    } else if (state.tables) c.last = state
    if (rid) {
      pending.get(rid)({ ...c.last, error: state.error })
      pending.delete(rid)
    } else if (counting) {
      pushes++
      datetimes.push(Date.now() - state.now)
    }
  })
  ws.on('close', () => {
    if (counting) failures++
  })
  ping()
  const s = await send('sync')
  c.id = s.id
}
try {
  await Promise.all(Array.from({ length: 40 }, (_, i) => player(i)))
  const all = (arr, type) => Promise.all(arr.map((c) => c.send(type)))
  const hosts = clients.slice(0, 8)
  await all(hosts, 'sit')
  await all(hosts, 'create')
  for (let i = 8; i < 40; i += 8) await all(clients.slice(i, i + 8), 'join')
  await all(hosts, 'start')
  const pulse = setInterval(() => clients.forEach((c) => c.ping()), 85)
  try {
    await pause(400)
    const tables = hosts.map((h, i) => h.last.tables[i])
    counting = true
    for (let r = 0; r < 15; r++) {
      await Promise.all(
        tables.map(async (t, i) => {
          const who = clients.find((c) => c.id === t.turn)
          const s = await who.send('draw', { stamp: t.stamp })
          assert(s.tables[i].stamp > t.stamp)
          tables[i] = s.tables[i]
        })
      )
      await pause(140)
    }
    counting = false
    assert.equal(failures, 0)
    assert.equal(times.length, 120)
    assert.equal(pushes, 120 * 39)
    for (const c of clients)
      for (const [i, t] of tables.entries()) assert.equal(c.last.tables[i].stamp, t.stamp)
    for (const c of clients)
      for (const table of c.last.tables)
        for (const p of table.seats) assert.equal(p.hand != null, p.id === c.id)
    const summary = (a) => {
      a.sort((x, y) => x - y)
      return {
        p50: Math.round(a[Math.floor(a.length * 0.5)]),
        p95: Math.round(a[Math.floor(a.length * 0.95)]),
        max: Math.round(a.at(-1)),
      }
    }
    console.log({
      clients: clients.length,
      commands: times.length,
      pushes,
      failures,
      ackMs: summary(times),
      pushMs: summary(datetimes),
      size: summary(payload),
      totalMB: payload.reduce((x, y) => x + y, 0) / 1e6,
    })
  } finally {
    clearInterval(pulse)
  }
} finally {
  await app.close()
}
