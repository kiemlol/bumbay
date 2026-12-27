import { harness } from './headless.mjs'
import { Vector3, Quaternion, Euler } from 'three'
const { Plaza, physics, draw, dt } = await harness()
const v = new Vector3(),
  w = new Vector3(),
  q = new Quaternion(),
  r = new Euler()
const toX = (o) => r.setFromQuaternion(q.copy(o), 'XYZ').x * 57.3
const toXX = (o) => r.setFromQuaternion(q.copy(o.parent.q).invert().multiply(o.q), 'XYZ').x * 57.3
for (const [mode, x, sprint] of [
  ['walk', 0.36, false],
  ['run', 1, false],
  ['fast', 1, true],
]) {
  const g = new Plaza(),
    f = g.hero
  Object.assign(f, { x: -15, z: 7, a: Math.PI / 2 })
  let data = []
  for (let i = -32; i < 223; i++) {
    g.step(i < 0 ? {} : { x, sprint }, dt)
    physics.step(g, [3, 0, 1, 2], dt, true)
    const a = draw(f, 3, g.time),
      p = f.physical,
      b = p.bodies,
      arm = b.Arm1,
      e = b.Elbow1
    if (i < 80) continue
    const paw = a.parts.Paw1.getWorldPosition(v).sub(a.parts.Arm1.getWorldPosition(w))
    const line = [
      (f.steps.phase * 57.29577) % 360,
      toX(arm.goal),
      toXX(arm),
      toX(e.goal),
      toXX(e),
      toX(a.parts.Arm1.quaternion),
      toX(a.parts.Elbow1.quaternion),
      Math.atan2(paw.x, -paw.y) * 57.3,
      a.pivot.rotation.x * 57,
      p.support.up * 100,
    ]
    data.push(line)
  }
  console.log(mode, 'phase upper goal/solved lower goal/solved visible upper/lower wrist pitch up')
  const writeln = (l) => console.log(l.map((x) => String(Math.round(x)).padStart(4)).join(' '))
  writeln(data[0].map((x, k) => Math.min(...data.map((l) => l[k]))))
  writeln(data[0].map((x, k) => Math.max(...data.map((l) => l[k]))))
  if (process.env.TRACE === mode)
    data
      .slice(0, 54)
      .filter((_, i) => i % 3 === 0)
      .forEach(writeln)
}
physics.clear()
