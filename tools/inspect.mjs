import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { physics, draw, actors, Match, Plaza, dt } = await harness(process.argv[2])
const p = new Plaza()
Object.assign(p.hero, { x: -1.82, z: 4.35, a: -1.92 })
const order = [3, 0, 1, 2]
const v = new Vector3()
for (let i = 0; i < 405; i++) {
  p.step({ tap: [30, 60, 90].includes(i) }, dt)
  const f = p.friends[0],
    h = p.hero
  physics.step(p, order)
  const a = draw(h, 3, p.time),
    b = draw(f, 0, p.time)
  if (p.sound === 'hit') {
    const paw = a.parts['Paw' + h.hand].getWorldPosition(v)
    const palm = h.palm,
      col = f.contacts[0]
    const target = f.rigContacts.find((s) => s.name === col.part)
    console.log(
      'hit',
      i,
      col.part,
      'surface error',
      (paw.distanceTo(target) - target.r - 0.19).toFixed(4),
      'end error',
      palm && v.distanceTo(new Vector3(palm.px, palm.py, palm.pz)).toFixed(4),
      'distance',
      Math.hypot(h.x - f.x, h.z - f.z).toFixed(3)
    )
  }
  p.sound = null
  const rig = f.physical
  const sp = rig.support
  if (i >= 30 && i % 9 === 0 && sp)
    console.log(
      i,
      (f.tumble?.phase ?? 'live').padStart(7),
      f.tumble?.pose ?? '-',
      ...[
        f.x,
        f.vx,
        sp.up,
        sp.speed,
        sp.spin,
        sp.impulse,
        f.tumble?.quiet ?? 0,
        f.tumble?.progress ?? 0,
        rig.gain,
      ].map((x) => x.toFixed(2))
    )
}
physics.clear()
