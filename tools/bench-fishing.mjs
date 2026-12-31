// Run after npm run build:vm. Only loopback, a disposable file and fresh
// guest sessions. The load generator is outside the measured server process.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { setTimeout as wait } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { bayServer } from '../dist/vm/server/vm.js'
import { collisionVersion as map } from '../dist/vm/server/collision-version.js'
import { route } from '../src/walk.js'

const origin = 'http://127.0.0.1:35876',
  invite = 'FISHLOCAL12345'
const round = (n) => Math.round(n * 100) / 100
if (process.argv[2] === 'child') {
  const dir = mkdtempSync(join(tmpdir(), 'bay-fishing-'))
  const database = join(dir, 'local.sqlite')
  const stats = { reads: 0, writes: 0 }
  const app = bayServer({
    origin,
    invite,
    database,
    stats,
    root: 'dist/vm/client',
    secret: randomBytes(32).toString('hex'),
    movement: { mode: 'enforce' },
  })
  const loop = monitorEventLoopDelay({ resolution: 5 })
  app.server.listen(35876, '127.0.0.1')
  await once(app.server, 'listening')
  let cpu, start, rss
  process.on('message', (cmd) => {
    if (cmd === 'start') {
      stats.reads = stats.writes = 0
      rss = process.memoryUsage().rss
      loop.enable()
      cpu = process.cpuUsage()
      start = performance.now()
      process.send('started')
    } else {
      const ms = performance.now() - start
      const { user, system } = process.cpuUsage(cpu)
      loop.disable()
      process.send({
        seconds: round(ms / 1000),
        cpuOneCorePercent: round((user + system) / (ms * 10)),
        initialRSSMiB: round(rss / 1048576),
        rssMiB: round(process.memoryUsage().rss / 1048576),
        peakRSSMiB: round(process.resourceUsage().maxRSS / 1024),
        loopP99ms: round(loop.percentile(99) / 1e6),
        sqlite: { ...stats, walBytes: statSync(database + '-wal').size },
      })
    }
  })
  process.on('disconnect', async () => {
    await app.close()
    rmSync(dir, { force: true, recursive: true })
  })
  process.send('ready')
} else {
  const server = fork(import.meta.filename, ['child'])
  const peers = [],
    errors = [],
    times = []
  let up = 0,
    down = 0,
    finished = 0,
    landed = 0,
    heartbeat,
    measuring = false
  try {
    await once(server, 'message')
    for (let i = 0; i < 40; i++) {
      const join = await fetch(origin + '/api/join', { method: 'POST', headers: { origin }, body: invite })
      const headers = { origin, cookie: join.headers.get('set-cookie').split(';')[0] }
      const spot = await (await fetch(origin + '/api/arrival', { method: 'POST', headers })).json()
      const ws = new WebSocket(origin.replace('http', 'ws') + '/api/live', { headers })
      await once(ws, 'open')
      const tab = randomBytes(12).toString('hex')
      const pose = { ...spot, zone: 'port', y: 0, a: Math.PI, private: true }
      const write = (m) => {
        const text = JSON.stringify(m)
        if (measuring) up += Buffer.byteLength(text)
        ws.send(text)
      }
      let seq = 0,
        hook = 0,
        held = false,
        id,
        started
      const move = () => write({ tab, seq: ++seq, wire: 2, map, pose })
      const command = (op, data) => write({ fishing: { op, turn: 1, ...data } })
      function pull(v) {
        held = v
        command(v ? 'pull' : 'ease', { id, seq: ++hook })
      }
      ws.on('message', (bytes) => {
        if (measuring) down += bytes.byteLength
        const { fishing: f, correction } = JSON.parse(bytes)
        if (correction || f?.error) errors.push([i, correction?.reason ?? f.error])
        if (!f) return
        if (f.state === 'aim') {
          times.push(performance.now() - started)
          id = f.id
        } else if (f.state === 'bite') pull(true)
        else if (f.state === 'fight') {
          if (held && f.reel[0] > 0.57) pull(false)
          else if (!held && f.reel[0] < 0.31) pull(true)
        } else if (f.state === 'caught' || f.state === 'miss') {
          ++finished
          if (f.row) ++landed
          else errors.push([i, f.note])
        }
      })
      move()
      peers.push({
        ws,
        headers,
        move,
        aim() {
          started = performance.now()
          command('aim', { rod: i % 4 })
        },
        release() {
          command('cast', { offset: 0 })
        },
        async walk() {
          for (const to of route(pose, { x: ((i % 5) - 2) * 0.5, z: 0.5 })) {
            const { x, z } = pose
            const n = Math.ceil(Math.hypot(to.x - x, to.z - z) / 0.48)
            for (let k = 1; k <= n; k++) {
              await wait(90)
              Object.assign(pose, { x: x + ((to.x - x) * k) / n, z: z + ((to.z - z) * k) / n })
              move()
            }
          }
        },
      })
    }
    await Promise.all(peers.map((p) => p.walk()))
    await wait(200)
    assert.deepEqual(errors, [])
    server.send('start')
    await once(server, 'message')
    measuring = true
    heartbeat = setInterval(() => peers.forEach((p) => p.move()), 2500)
    peers.forEach((p) => p.aim())
    await wait(1120)
    peers.forEach((p) => p.release())
    for (let n = 0; n < 450 && finished < 40 && !errors.length; n++) await wait(100)
    clearInterval(heartbeat)
    measuring = false
    server.send('stop')
    const [stats] = await once(server, 'message')
    times.sort((a, b) => a - b)
    console.log(
      JSON.stringify(
        {
          sessions: times.length,
          landed,
          errors,
          ...stats,
          up,
          down,
          bytesPerPlayerSec: round((up + down) / (40 * stats.seconds)),
          aimAckP95ms: round(times[37]),
        },
        null,
        2
      )
    )
    assert.deepEqual(errors, [])
    assert.equal(times.length, 40)
    assert.equal(landed, 40)
    assert.equal(stats.sqlite.writes, 40)
    for (const { headers } of peers) {
      const { rows } = await (await fetch(origin + '/api/fishing', { headers })).json()
      assert.equal(rows.length, 1)
    }
  } finally {
    clearInterval(heartbeat)
    for (const p of peers) p.ws.terminate()
    server.disconnect()
  }
}
