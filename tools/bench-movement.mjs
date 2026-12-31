// Local, disposable VM only. Server and load generator use separate processes.
import { fork, spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { bayServer } from '../dist/vm/server/vm.js'
import { collisionVersion } from '../dist/vm/server/collision-version.js'

const origin = 'http://127.0.0.1:35871',
  invite = 'LOCALTEST1234'
const round = (n) => Math.round(n * 100) / 100
if (process.argv[2] === 'child') {
  const app = bayServer({
    origin,
    invite,
    secret: randomBytes(32).toString('hex'),
    root: 'dist/vm/client',
    database: ':memory:',
    movement: { mode: process.argv[3] },
  })
  app.server.listen(35871, '127.0.0.1')
  await once(app.server, 'listening')
  process.send('ready')
  let start, cpu
  process.on('message', (m) => {
    if (m === 'start') {
      start = performance.now()
      cpu = process.cpuUsage()
      process.send('started')
    } else {
      const { user, system } = process.cpuUsage(cpu)
      process.send({
        cpuPercent: round((user + system) / ((performance.now() - start) * 10)),
        rssMiB: round(process.memoryUsage().rss / 1048576),
        maxRssMiB: round(process.resourceUsage().maxRSS / 1024),
      })
    }
  })
  process.on('disconnect', () => app.close())
} else {
  const browser = process.argv.includes('--browser')
  for (const mode of ['off', 'enforce']) {
    const server = fork(import.meta.filename, ['child', mode])
    const peers = [],
      samples = [],
      times = new Map()
    let timer,
      seq = 0,
      errors = 0,
      received = 0,
      peak = 0,
      measuring = false
    try {
      await once(server, 'message')
      const total = browser ? 39 : 40
      for (let i = 0; i < total; i++) {
        const cookie = (
          await fetch(origin + '/api/join', { method: 'POST', headers: { origin }, body: invite })
        ).headers
          .get('set-cookie')
          .split(';')[0]
        const headers = { origin, cookie }
        const spot = await (await fetch(origin + '/api/arrival', { method: 'POST', headers })).json()
        const ws = new WebSocket(origin.replace('http', 'ws') + '/api/live', { headers })
        ws.on('message', (bytes) => {
          const message = JSON.parse(bytes)
          if (message.correction) errors++
          if (measuring) received++
          peak = Math.max(peak, message.count || 0)
          if (i === 0 && measuring && message.moves?.length) {
            // Heading identifies a sample. No client time is passed to the validator.
            const t = times.get(Math.round(message.moves[0][4] * 1000))
            if (t) samples.push(performance.now() - t)
          }
        })
        await once(ws, 'open')
        const tab = randomBytes(12).toString('hex')
        const pose = { zone: 'port', ...spot, y: 0, a: 0, pet: i % 11 }
        ws.send(JSON.stringify({ tab, wire: 2, seq: 1, map: collisionVersion, pose }))
        peers.push({ tab, pose, ws })
      }
      const first = performance.now()
      timer = setInterval(() => {
        const now = performance.now(),
          phase = (now - first) * 0.004
        seq++
        times.set(seq % 6000, now)
        for (const { ws, tab, pose } of peers) {
          const p = {
            ...pose,
            x: pose.x + 0.42 * Math.sin(phase),
            z: pose.z + 0.28 * (1 - Math.cos(phase)),
            a: (seq % 6000) / 1000,
          }
          ws.send(JSON.stringify({ tab, wire: 2, seq: seq + 1, map: collisionVersion, pose: p }))
        }
      }, 65)
      await wait(1500)
      server.send('start')
      await once(server, 'message')
      measuring = true
      const begin = seq
      if (browser) {
        const child = spawn('python3', ['tools/bench-movement.py', origin, invite, mode], {
          stdio: 'inherit',
        })
        assert.equal((await once(child, 'exit'))[0], 0)
      } else await wait(12000)
      measuring = false
      server.send('stop')
      const [stats] = await once(server, 'message')
      samples.sort((a, b) => a - b)
      const ms = (q) => round(samples[Math.floor(samples.length * q)])
      console.log(
        JSON.stringify({
          mode,
          peak,
          sent: (seq - begin) * total,
          received,
          errors,
          samples: samples.length,
          p50: ms(0.5),
          p95: ms(0.95),
          ...stats,
        })
      )
      assert.equal(errors, 0)
      assert.equal(peak, 40)
      assert.ok(samples.length > 100)
    } finally {
      clearInterval(timer)
      for (const { ws } of peers) ws.terminate()
      server.disconnect()
      await once(server, 'exit')
    }
  }
}
