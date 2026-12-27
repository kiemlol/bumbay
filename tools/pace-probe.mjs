import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { Plaza, physics, style, dt, draw } = await harness(process.argv[2] || '.')
const id = +(process.argv[3] || 3),
  leg = (style.legs = +(process.argv[4] || 0)),
  order = [id, ...[0, 1, 2, 3].filter((j) => j !== id)]
const v = new Vector3(),
  w = new Vector3(),
  u = new Vector3()
const round = (n) => Number(n.toFixed(3))
for (const [mode, x, sprint] of [
  ['walk', 0.36, false],
  ['run', 1, false],
  ['sprint', 1, true],
]) {
  const g = new Plaza(),
    f = g.hero
  Object.assign(f, { x: -15, z: 7, a: Math.PI / 2 })
  let data = [],
    old,
    oldlock = false,
    count = 0,
    slip = 0,
    peak = 0,
    start
  for (let i = -32; i < 236; i++) {
    g.step(i < 0 ? {} : { x, sprint }, dt)
    physics.step(g, order, dt, !leg)
    const a = draw(f, id, g.time),
      p = f.physical,
      parts = a.parts,
      s = 1
    if (i < 69) continue
    if (i === 69) start = f.steps.phase
    const paw = parts.Paw1.getWorldPosition(v).sub(parts.Arm1.getWorldPosition(w)).divideScalar(p.size)
    const hip = parts.Pelvis.localToWorld(u.set(0.32, -0.062, 0))
    const l = parts.Leg1
    const tip = l.localToWorld(w.set(leg ? 0 : 0.017, leg ? -0.216 : -0.477, leg ? 0 : 0.107))
    const lock = p.feet[1].fixed
    const drift = (tip.x - f.x) / p.size
    const reach = l.localToWorld(new Vector3(0, leg ? -0.216 : 0, 0)).distanceTo(hip) / p.size
    const vel = old ? tip.distanceTo(old) / dt : 0
    if (lock && oldlock) {
      count++
      slip += vel
      peak = Math.max(peak, vel)
    }
    data.push([
      i,
      (Math.atan2(paw.x, -paw.y) * 180) / Math.PI,
      paw.x,
      (tip.x - hip.x) / p.size,
      drift,
      tip.y / p.size,
      reach,
      (hip.x - f.x) / p.size,
      hip.y / p.size,
      Math.hypot(p.bodies.Tummy.p.x - f.x, p.bodies.Tummy.p.z - f.z) / p.size,
      p.support.up,
      vel,
      lock ? 1 : 0,
      f.steps.phase % (2 * Math.PI),
    ])
    old = tip.clone()
    oldlock = lock
  }
  const keys = 'tick angle paw stride offset height reach hipX hipY drift up velocity fixed phase'.split(' ')
  console.log(
    mode,
    'm/s',
    round(f.vx),
    'cyc/s',
    round((f.steps.phase - start) / (2 * Math.PI * dt * (data.length - 1))),
    'planted',
    count,
    round(slip / (count || 1)),
    round(peak)
  )
  console.log(
    keys
      .slice(1, 12)
      .map((k, i) => {
        const v = data.map((r) => r[i + 1])
        return k + ' ' + round(Math.min(...v)) + '/' + round(Math.max(...v))
      })
      .join(' ')
  )
  if (process.env.TRACE === mode) {
    console.log(keys.join(' '))
    for (const r of data.slice(0, 69)) console.log(r.map(round).join(' '))
  }
}
physics.clear()
