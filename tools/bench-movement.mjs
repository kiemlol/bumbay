// Local, disposable VM only. Server and load generator use separate processes.
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
const ownership = process.argv.includes('--ownership')
const round = (n) => Math.round(n * 100) / 100
if (process.argv[2] === 'child') {
  const dir = ownership ? mkdtempSync(join(tmpdir(), 'bay-load-')) : null
  const database = dir ? join(dir, 'game.db') : ':memory:'
  const stats = { reads: 0, writes: 0 }
  const app = bayServer({
    origin,
    invite,
    secret: randomBytes(32).toString('hex'),
    root: 'dist/vm/client',
    database,
    stats,
    movement: { mode: process.argv[3] },
  })
  app.server.listen(35871, '127.0.0.1')
  await once(app.server, 'listening')
  process.send('ready')
  let start, cpu
  process.on('message', (m) => {
    if (m === 'start') {
      stats.reads = stats.writes = 0
      start = performance.now()
      cpu = process.cpuUsage()
      process.send('started')
    } else {
      const { user, system } = process.cpuUsage(cpu)
      process.send({
        ...(ownership && {
          sqlite: { ...stats, dbBytes: statSync(database).size, walBytes: statSync(database + '-wal').size },
        }),
        cpuPercent: round((user + system) / ((performance.now() - start) * 10)),
        rssMiB: round(process.memoryUsage().rss / 1048576),
        maxRssMiB: round(process.resourceUsage().maxRSS / 1024),
      })
    }
  })
  process.on('disconnect', async () => {
    await app.close()
    if (dir) rmSync(dir, { recursive: true, force: true })
  })
} else {
  const browser = process.argv.includes('--browser')
  for (const mode of ownership ? ['enforce'] : ['off', 'enforce']) {
    const server = fork(import.meta.filename, ['child', mode, ...(ownership ? ['--ownership'] : [])])
    let up = 0,
      down = 0,
      changes = 0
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
        const wardrobe = async (body) => {
          const res = await fetch(origin + '/api/wardrobe', {
            method: 'POST',
            headers: { ...headers, 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
          assert.ok(res.ok)
          return res.json()
        }
        const owner = ownership && (await wardrobe({ type: 'wardrobe' })).me
        if (ownership) await wardrobe({ type: 'init', owner, revision: 0, pet: i % 11, changes: [] })
        const spot = await (await fetch(origin + '/api/arrival', { method: 'POST', headers })).json()
        const ws = new WebSocket(origin.replace('http', 'ws') + '/api/live', { headers })
        ws.on('message', (bytes) => {
          const message = JSON.parse(bytes)
          if (message.correction) errors++
          if (measuring) {
            received++
            down += bytes.byteLength
            if (message.personal?.wardrobe) changes++
          }
          peak = Math.max(peak, message.count || 0)
          if (i === 0 && measuring && message.moves?.length) {
            // Heading identifies a sample. No client time is passed to the validator.
            const t = times.get(Math.round(message.moves[0][4] * 1000))
            if (t) samples.push(performance.now() - t)
          }
        })
        await once(ws, 'open')
        const tab = randomBytes(12).toString('hex')
        const pose = { zone: 'port', ...spot, y: 0, a: 0, pet: ownership ? undefined : i % 11 }
        ws.send(
          JSON.stringify({
            tab,
            wire: 2,
            seq: 1,
            map: collisionVersion,
            drive: ownership ? null : undefined,
            pose,
          })
        )
        peers.push({
          tab,
          pose,
          ws,
          edit: () =>
            wardrobe({
              type: 'equip',
              owner,
              revision: 1,
              pet: i % 11,
              changes: [{ pet: i % 11, slot: 'hat', item: 'hat:2', color: i % 8 }],
            }),
        })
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
          const data = JSON.stringify({ tab, wire: 2, seq: seq + 1, map: collisionVersion, pose: p })
          if (measuring) up += Buffer.byteLength(data)
          ws.send(data)
        }
      }, 65)
      await wait(1500)
      server.send('start')
      await once(server, 'message')
      measuring = true
      const begin = seq
      const start = performance.now()
      const editTimes = []
      if (ownership) {
        await wait(4000)
        server.send('steady')
        const [steady] = await once(server, 'message')
        console.log(JSON.stringify({ steady }))
        assert.equal(steady.sqlite.reads + steady.sqlite.writes, 0)
        await Promise.all(
          peers.map(async ({ edit }) => {
            const at = performance.now()
            await edit()
            editTimes.push(performance.now() - at)
          })
        )
        editTimes.sort((a, b) => a - b)
      }
      if (browser) {
        const child = spawn('python3', ['tools/bench-movement.py', origin, invite, mode], {
          stdio: 'inherit',
        })
        assert.equal((await once(child, 'exit'))[0], 0)
      } else await wait(ownership ? 8000 : 12000)
      measuring = false
      const seconds = (performance.now() - start) / 1000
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
          seconds: round(seconds),
          wsReceiveKiBs: round(up / 1024 / seconds),
          wsSendKiBs: round(down / 1024 / seconds),
          ...(ownership && { changes, equipP95: round(editTimes[Math.floor(editTimes.length * 0.95)]) }),
        })
      )
      if (ownership) {
        assert.equal(changes, total)
        assert.equal(stats.sqlite.reads, 0)
        assert.equal(stats.sqlite.writes, total)
      }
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
