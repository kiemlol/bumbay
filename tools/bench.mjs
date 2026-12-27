import { harness } from './headless.mjs'
import { performance } from 'node:perf_hooks'
const { draw, Match, dt, physics, bytes } = await harness(process.argv[2])
const order = [3, 0, 1, 2]
const ms = [],
  logic = [],
  poses = []
const input = Array.from({ length: 111 }, (_, i) => [
  {
    grab: i < 68,
    x: i < 20 ? 0 : i < 60 ? 0.59 : i > 90 ? 1 : 0,
    z: i >= 20 && i < 60 ? 0.33 : 0,
    hit: i > 80,
  },
  { x: i > 90 ? -1 : 0, hit: i > 90 },
  { hit: true, x: i % 90 > 37 ? 1 : 0, jump: i === 109 },
  { hit: true, x: i > 17 ? -1 : 0, dash: i === 18 },
])
let impacts = 0,
  grips = 0,
  active = 0
// 3 updates per 2 displayed frames = 90:60. Each pass resets to the same
// starting positions. Never include model/texture loading or world creation.
for (let pass = 0; pass < 14; pass++) {
  const m = new Match(0, 4)
  const fs = m.fighters
  for (let i = 0; i < 4; i++)
    Object.assign(fs[i], {
      x: i % 2 ? -1.53 : -2.83,
      z: i < 2 ? -1.82 : 1.82,
      a: i % 2 ? -Math.PI / 2 : Math.PI / 2,
    })
  physics?.step(m, order)
  let sim = 0
  for (let i = 0; i < 111; i++) {
    const t0 = performance.now()
    m.step(input[i])
    physics?.step(m, order)
    const end = performance.now()
    sim += end - t0
    if (pass > 1) {
      for (const e of m.events) {
        if (e.type === 'hit') impacts++
        if (e.type === 'grab') grips++
      }
      if (fs.every((f) => !f.out)) active++
    }
    m.events.length = 0
    if (i % 3 === 0) continue
    const before = performance.now()
    physics?.interpolate(i % 3 === 1 ? 0.5 : 1)
    for (const f of fs) if (!f.out) draw(f, order[f.i], m.t, 1 / 60)
    const pose = performance.now() - before
    if (pass > 1) {
      ms.push(sim + pose)
      logic.push(sim)
      poses.push(pose)
    }
    sim = 0
  }
}
physics?.clear()
const stats = (x) => {
  x.sort((a, b) => a - b)
  const get = (k) => +x[Math.floor(x.length * k)].toFixed(3)
  return { median: get(0.5), p95: get(0.95), p99: get(0.99) }
}
console.log(
  JSON.stringify({
    runtime: process.version,
    version: process.argv[2] ? 'v8' : 'v9',
    frames: ms.length,
    activeTicks: active,
    impacts,
    grips,
    bytes,
    logic: stats(logic),
    pose: stats(poses),
    combined: stats(ms),
  })
)
