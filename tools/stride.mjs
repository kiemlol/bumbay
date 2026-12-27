import { harness } from './headless.mjs'
import { Vector3, Quaternion, Euler } from 'three'
const { Plaza, physics, draw, dt } = await harness(process.argv[2] || '.')
const m = new Plaza(),
  f = m.hero
Object.assign(f, { x: -8, z: 7.8, a: Math.PI / 2 })
const vec = new Vector3(),
  q = new Quaternion(),
  r = new Euler()
let prev,
  prevfoot,
  slip = [],
  amp = [],
  data = [],
  foottravel = []
const angle = (o) => r.setFromQuaternion(o.getWorldQuaternion(q), 'YXZ')
for (let i = -34; i < 297; i++) {
  m.step({ x: i < 0 ? 0 : i < 70 ? 0.36 : i < 158 ? 1 : i < 211 ? -1 : 0 }, dt)
  physics.step(m, [3, 0, 1, 2], dt, true)
  const a = draw(f, 3, m.time),
    b = f.physical,
    leg = a.parts.Leg1
  const foot = leg.localToWorld(new Vector3(0.017, -0.477, 0.107))
  const arm = a.parts.Paw1.getWorldPosition(vec).clone()
  const shoulder = a.parts.Arm1.getWorldPosition(vec).clone()
  const root = a.pivot.getWorldPosition(vec).clone()
  const tilt = angle(a.pivot).x,
    roll = angle(a.pivot).z
  const yaw = r.y
  const head = angle(a.parts.Face).x
  const raw = angle(a.parts.Arm1).x
  const v = prevfoot ? foot.distanceTo(prevfoot) / dt : 0
  const speed = prev ? (root.x - prev.x) / dt : 0
  const offset = foot.x - root.x
  const swing = arm.x - shoulder.x
  const lock = b.feet[1].fixed
  const rec = [
    i,
    f.x,
    speed,
    f.steps.phase % (Math.PI * 2),
    root.y,
    tilt * 57,
    roll * 57,
    yaw * 57,
    head * 57,
    raw * 57,
    swing,
    offset,
    foot.y,
    lock ? 1 : 0,
    v,
  ]
  if (i >= 0) data.push(rec)
  prev = root
  prevfoot = foot
}
const round = (n) => +n.toFixed(3)
const keys = 'tick x vx phase pivotY pitch roll yaw head arm pawX footX footY locked footSpeed'.split(' ')
for (const [a, b] of [
  [24, 69],
  [103, 157],
  [158, 231],
]) {
  let p = data.slice(a, b)
  console.log(
    JSON.stringify({
      range: [a, b],
      ...Object.fromEntries(
        keys.slice(4).map((k, i) => {
          let l = p.map((r) => r[4 + i])
          return [k, [Math.min(...l), Math.max(...l)].map(round)]
        })
      ),
    })
  )
}
if (process.argv[3]) {
  console.log(keys.join(' '))
  for (let rec of data) if (rec[0] % 3 === 0) console.log(rec.map(round).join(' '))
}
physics.clear()
