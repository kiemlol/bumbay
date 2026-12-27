import { harness } from './headless.mjs'
import { runs, keys, start } from './obstructions.mjs'
import { overlap } from './surface-check.mjs'
const { Plaza, physics, style, draw, dt } = await harness(process.argv[2] || '.')
for (const id of (process.argv[3] || '3012').split('').map(Number))
  for (const leg of [0, 1]) {
    const order = [id, ...[0, 1, 2, 3].filter((i) => i !== id)]
    style.legs = leg
    const info = { id, leg, frames: 0, legs: 0, miss: 0, low: 9, pin: 0, maxError: 0, resets: 0 }
    for (const [label, route] of Object.entries(runs)) {
      if (process.argv[4] && !process.argv[4].includes(label)) continue
      const g = new Plaza()
      start(g, route)
      const participants = [g.hero, ...(route[4] ? [g.friends[route[4] - 1]] : [])]
      const stride = Number(process.env.INTERVAL || 3)
      for (let i = -32; i < 284; i++) {
        g.step(keys(route, i), dt)
        physics.step(g, order, dt, !leg)
        for (const f of participants) {
          const p = f.physical
          if (i === -32) {
            const reset = p.reset.bind(p)
            p.reset = (f) => {
              info.resets++
              reset(f)
            }
          }
          const b = p.bodies.Tummy
          const drift = Math.hypot(b.p.x - f.x, b.p.z - f.z) / p.size
          info.maxError = Math.max(drift, info.maxError)
          if ((p.support.up < 0.55 || drift > 0.92) && p.feet.some((k) => k.fixed)) info.pin++
          if (i < 0 || i % stride) continue
          physics.interpolate(((i / stride) % 5) * 0.25)
          const a = draw(f, order[f.i], g.time, dt * stride)
          info.frames++
          for (const [side, depth] of overlap(a).entries()) {
            info.legs++
            if (depth < 0) info.miss++
            if (depth < info.low) {
              info.low = depth
              info.worst = [label, i, f.i, side]
            }
          }
        }
      }
    }
    console.log(JSON.stringify(info))
  }
physics.clear()
