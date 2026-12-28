import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { physics, draw, Plaza, dt } = await harness(process.argv[2])
const p = new Plaza()
Object.assign(p.hero, { x: -1.82, z: 4.35, a: -1.92 })
const target = new Vector3(),
  paw = new Vector3(),
  tip = new Vector3(),
  axis = new Vector3()
for (let i = 0; i <= 155; i++) {
  p.step({ tap: [30, 60, 90].includes(i) }, dt)
  const f = p.hero,
    v = p.friends[0],
    hit = p.sound === 'hit'
  p.sound = null
  const last = f.physical?.bodies['Elbow' + f.hand]?.p.clone()
  physics.step(p, [3, 0, 1, 2])
  const m = draw(f, 3, p.time)
  draw(v, 0, p.time)
  if (!f.palm || !last) continue
  target.set(f.palm.px, f.palm.py, f.palm.pz)
  m.parts['Paw' + f.hand].getWorldPosition(paw)
  const b = f.physical,
    el = b.bodies['Elbow' + f.hand]
  tip
    .set(0, -0.252 * b.size, 0)
    .applyQuaternion(el.q)
    .add(el.p)
  const shoulder = b.bodies['Arm' + f.hand]
  axis.copy(shoulder.socket).applyQuaternion(b.bodies.Tummy.q).add(b.bodies.Tummy.p)
  const c = v.rigContacts.find((r) => r.name === f.palm.part)
  if (hit || process.argv[3])
    console.log(
      JSON.stringify(
        {
          i,
          hit,
          hand: f.hand,
          span: axis.distanceTo(target) / b.size,
          before: last.distanceTo(target) / b.size,
          after: el.p.distanceTo(target) / b.size,
          sim: tip.distanceTo(target) / b.size,
          ik: paw.distanceTo(target) / b.size,
          surface: paw.distanceTo(c) - c.r - 0.19,
          speed: el.v.length(),
        },
        (_, x) => (typeof x === 'number' ? +x.toFixed(3) : x)
      )
    )
}
physics.clear()
