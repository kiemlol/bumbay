import { harness } from './headless.mjs'
import { runs, start, keys } from './obstructions.mjs'
import { Vector3 } from 'three'
const { Plaza, physics, draw, dt, style } = await harness(process.argv[2] || '.')
const v = new Vector3(),
  w = new Vector3()
const round = (n) => Number(n.toFixed(3))
const order = [+(process.argv[3] || 3), ...[0, 1, 2, 3].filter((i) => i !== +(process.argv[3] || 3))]
const leg = (style.legs = +(process.argv[4] || 0))
console.log('role        maxReach tick   drift   upMin    X      Z    pinnedOffBalance')
for (const [key, route] of Object.entries(runs)) {
  const g = new Plaza()
  start(g, route)
  if (process.argv[5] && !process.argv[5].includes(key)) continue
  const actors = [g.hero, ...(route[4] ? [g.friends[route[4] - 1]] : [])]
  const rows = actors.map(() => ({ reach: 0, drift: 0, up: 1, when: 0, pinned: 0 }))
  for (let i = -32; i < 290; i++) {
    g.step(keys(route, i), dt)
    physics.step(g, order, dt, !leg)
    for (let j = 0; j < actors.length; j++) {
      const f = actors[j],
        p = f.physical,
        b = p.bodies.Tummy,
        a = draw(f, order[f.i], g.time),
        r = rows[j]
      const d = Math.hypot(b.p.x - f.x, b.p.z - f.z) / p.size
      r.drift = Math.max(r.drift, d)
      r.up = Math.min(r.up, p.support.up)
      if (p.feet.some((k) => k.fixed) && (p.support.up < 0.55 || d > 0.92)) r.pinned++
      for (const s of [-1, 1]) {
        const l = a.parts['Leg' + s],
          hip = a.parts.Pelvis
        v.set(s * 0.32, -0.062, 0)
          .applyQuaternion(hip.quaternion)
          .add(hip.position)
        w.set(0, leg ? -0.216 : 0, 0)
          .applyQuaternion(l.quaternion)
          .add(l.position)
        const extent = v.distanceTo(w)
        if (extent > r.reach) Object.assign(r, { reach: extent, when: i, x: f.x, z: f.z })
      }
      if (process.env.TRACE && i % 2 === 0 && i > 20 && i < 180)
        console.log(
          [i, j, f.x, f.z, d, p.support.up, p.drive.yield, p.feet[1].blend, f.steps.speed, r.reach]
            .map(round)
            .join(' ')
        )
    }
  }
  rows.forEach((r, j) =>
    console.log(
      (key + (j ? '/npc' : '')).padEnd(12),
      [r.reach, r.when, r.drift, r.up, r.x, r.z, r.pinned].map((n) => String(round(n)).padStart(6)).join(' ')
    )
  )
}
physics.clear()
