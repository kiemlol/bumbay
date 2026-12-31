// Run on the VM with its own settings. All traffic stays on loopback.
// Exercise presence only. Do not create demo profiles, posts, or transactions.
import { collisionVersion } from '../server/collision-version.js'
import { WebSocket } from 'ws'
import { peerFrames } from '../src/remote.js'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { strict as assert } from 'node:assert'

const count = 40
const duration = Number(process.argv[2] ?? 20)
assert.ok(Number.isInteger(duration) && duration >= 3 && duration <= 90)
const base = '127.0.0.1:' + Number(process.env.BAY_PORT || 3210)
const origin = process.env.BAY_ORIGIN
const clients = [],
  gaps = [],
  errors = []
let messages = 0,
  total = 0,
  sent = 0
async function connect(i) {
  const r = await fetch('http://' + base + '/api/join', {
    method: 'POST',
    headers: { origin },
    body: process.env.BAY_INVITE,
  })
  assert.equal(r.status, 204)
  const cookie = r.headers.get('set-cookie').split(';')[0]
  const spot = await (
    await fetch('http://' + base + '/api/arrival', { method: 'POST', headers: { origin, cookie } })
  ).json()
  const ws = new WebSocket('ws://' + base + '/api/live', {
    origin,
    headers: { Cookie: cookie },
  })
  const unpack = peerFrames()
  const c = { i, spot, tab: randomBytes(12).toString('hex'), ws, peak: 0, frames: 0 }
  clients.push(c)
  ws.on('message', (data) => {
    const msg = JSON.parse(data)
    if (msg.correction) {
      errors.push(msg.correction.reason)
      return
    }
    const { online } = msg
    const peers = unpack(msg)
    if (online) c.peak = Math.max(c.peak, online.length)
    c.seen = Math.max(c.seen || 0, peers.length)
    if (peers.length > count - 1 || peers.some((p) => p.zone !== 'port')) errors.push('room')
    total += data.length
    if (!peers.length) return
    const now = performance.now()
    if (c.last) gaps.push(now - c.last)
    c.last = now
    c.frames++
    messages++
  })
  ws.on('error', (e) => errors.push(e.message))
  await once(ws, 'open', { signal: AbortSignal.timeout(5000) })
}
function send(t) {
  for (const { i, ws, tab, spot } of clients) {
    const a = (i / count) * 2 * Math.PI + t * 0.0016
    const r = 0.35
    ws.send(
      JSON.stringify({
        wire: 2,
        map: collisionVersion,
        tab,
        pose: {
          zone: 'port',
          x: spot.x + r * Math.cos(a),
          y: 0,
          z: spot.z + r * Math.sin(a),
          a,
          pet: i % 11,
          wear: [0, 1, 0, 0],
          colors: [1, 4, 3, 0],
          punch: Math.max(0, 1 - (t % 3000) / 400),
        },
      })
    )
    sent++
  }
}
try {
  await Promise.all(Array.from({ length: count }, (_, i) => connect(i)))
  const t0 = performance.now()
  for (let step = 0; step < duration * 15; step++) {
    const target = (step * 1000) / 15
    const left = target - (performance.now() - t0)
    if (left > 0) await sleep(left)
    send(target)
  }
  await sleep(120)
  gaps.sort((a, b) => a - b)
  const time = (performance.now() - t0) / 1000
  const stats = {
    open: clients.filter((c) => c.ws.readyState === 1).length,
    allPeersDiscovered: clients.every((c) => c.peak === count - 1 && c.seen === count - 1),
    seconds: +time.toFixed(2),
    sent,
    received: messages,
    minFrames: Math.min(...clients.map((c) => c.frames)),
    meanSnapshotsPerSecond: +(messages / count / time).toFixed(2),
    p95IntervalMs: +gaps[Math.floor(gaps.length * 0.95)]?.toFixed(1),
    payloadMbps: +((total * 8) / time / 1e6).toFixed(2),
    errors: errors.length,
  }
  console.log(JSON.stringify(stats))
  assert.equal(stats.open, count)
  assert.ok(stats.allPeersDiscovered)
  assert.equal(errors.length, 0)
  assert.ok(stats.minFrames >= duration * 10)
} finally {
  for (const c of clients) c.ws.terminate()
}
