import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { physics, draw, Match, dt } = await harness()
const m = new Match(0, 4)
const [p, q, c, d] = m.fighters
Object.assign(p, { x: -3.18, z: 0, a: Math.PI * 0.5 })
Object.assign(q, { x: -1.81, z: 0, a: -Math.PI * 0.5 })
c.out = d.out = true
let h = new Vector3(),
  v = new Vector3(),
  w = new Vector3(),
  nn
for (let i = 0; i < 400; i++) {
  const j = Math.floor(i / 3)
  m.step([{ grab: j >= 9 && j < 43, z: j >= 15 && j < 27 ? 0.18 : 0, x: j >= 15 && j < 27 ? 0.5 : 0 }])
  const before = !!p.held
  physics.step(m, [3, 1, 2, 0])
  const ap = draw(p, 3, m.t),
    aq = draw(q, 1, m.t)
  const joint = physics.links[0],
    b = q.physical.bodies.Tummy
  let error = 0
  if (joint) {
    for (const [k, a] of joint.joints.entries()) {
      const wrist = p.physical.bodies['Elbow' + (k ? 1 : -1)]
      const span = v
        .copy(a.anchor1())
        .applyQuaternion(wrist.q)
        .add(wrist.p)
        .distanceTo(w.copy(a.anchor2()).applyQuaternion(b.q).add(b.p))
      error = Math.max(error, span)
    }
  }
  if (before !== !!p.held || (i % 9 === 0 && i < 153) || i % 45 === 0)
    console.log(
      i,
      before !== !!p.held ? 'BROKE' : '',
      !!p.held,
      ...[p.x, q.x, q.y, b.p.y, error, p.grip?.offset || 0, p.grip?.tension || 0, q.physical.support.up].map(
        (i) => i.toFixed(2)
      ),
      q.tumble?.phase
    )
}
physics.clear()
