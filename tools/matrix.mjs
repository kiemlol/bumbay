import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { physics, Match, draw } = await harness(process.argv[2])
const paw = new Vector3()
for (const dx of [1.39, 1.58, 1.83, 1.921]) {
  let passed = '',
    maxErr = 0,
    maxDistance = 0
  for (const id of [3, 0, 1, 2])
    for (const angle of [0, Math.PI * 0.5, Math.PI]) {
      const g = new Match(0, 4)
      const [p, q, c, d] = g.fighters
      c.out = d.out = true
      Object.assign(p, { x: 0, z: 0, a: angle })
      Object.assign(q, { x: dx, z: 0, a: -Math.PI / 2 })
      let hit = false
      const roles = [id, (id + 1) % 4, (id + 2) % 4, (id + 3) % 4]
      for (let j = 0; j < 38; j++) {
        g.step([{ hit: j === 9 }])
        physics.step(g, roles)
        const m = draw(p, id, g.t)
        if (q.contacts.some((c) => c.type === 'punch')) {
          hit = true
          m.parts['Paw' + p.hand].getWorldPosition(paw)
          const c = q.rigContacts.find((b) => b.name === p.palm.part)
          maxErr = Math.max(maxErr, Math.abs(paw.distanceTo(c) - c.r - 0.171 * p.physical.size))
          maxDistance = Math.max(maxDistance, paw.distanceTo(p.physical.bodies['Elbow' + p.hand].p))
        }
      }
      passed += hit ? '1' : '-'
    }
  console.log(
    JSON.stringify({ dx, passed, maxErr: +maxErr.toFixed(3), maxDistance: +maxDistance.toFixed(3) })
  )
}
physics.clear()
