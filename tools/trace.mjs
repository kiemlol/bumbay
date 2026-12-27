import { harness } from './headless.mjs'
import { Vector3, Quaternion } from 'three'
const { Match, physics, draw, dt } = await harness(process.argv[2] || '.')
const vec = new Vector3(),
  q = new Quaternion()
const angle = (quat) => (Math.acos(Math.min(1, vec.set(0, 1, 0).applyQuaternion(quat).y)) * 180) / Math.PI
const round = (x) => Math.round(x * 1000) / 1000
const order = [3, 0, 1, 2]
for (const action of process.argv.length > 3
  ? process.argv.slice(3)
  : ['walk', 'light', 'medium', 'heavy', 'jump', 'crash', 'stop', 'punch']) {
  const game = new Match(0, 4)
  const [p, v, c, d] = game.fighters
  c.out = d.out = true
  const impact = action === 'crash'
  Object.assign(p, {
    x: impact ? -3.52 : 0,
    z: action === 'heavy' ? 3.1 : 0,
    a: impact ? Math.PI / 2 : Math.PI,
  })
  Object.assign(v, { x: impact ? 2.94 : 7, z: 0, a: -Math.PI / 2 })
  const track = []
  let tiltPeak = 0,
    headPeak = 0,
    lag = 0,
    peakY = 0,
    maxSlip = 0,
    maxAngleStep = 0,
    maxSpeed = 0,
    yawError = 0,
    height = 0,
    roll = 0,
    rest = 0,
    collision = 0
  const old = new Quaternion()
  for (let i = -45; i < 320; i++) {
    const x =
      i < 0
        ? 0
        : action === 'walk'
          ? i < 36
            ? 0.72
            : i < 65
              ? -0.72
              : 0
          : action === 'stop'
            ? i < 65
              ? 1
              : 0
            : impact && i >= 21 && i < 60
              ? 1
              : 0
    game.step([
      { x, jump: i === 0 && action === 'jump', hit: i === 0 && action === 'punch', dash: impact && i === 21 },
      { x: -x * Number(impact), dash: impact && i === 21 },
    ])
    if (i === 0 && ['light', 'medium', 'heavy'].includes(action))
      game.knock(
        p,
        Math.PI,
        action === 'heavy' ? 8.5 : action === 'medium' ? 5.1 : 3.2,
        action === 'heavy',
        'punch',
        1
      )
    physics.step(game, order)
    const a = draw(p, 3, game.t)
    if (i < -1) continue
    const b = p.physical,
      root = b.bodies.Tummy
    const body = a.pivot.getWorldQuaternion(q)
    const delta = (body.angleTo(old) * 180) / Math.PI
    old.copy(body)
    if (i === -1) {
      height = root.p.y
      continue
    }
    const tilt = angle(body),
      head = angle(a.parts.Face.getWorldQuaternion(q))
    const shoulder = angle(a.parts.Arm1.getWorldQuaternion(q))
    const offset = Math.hypot(root.p.x - p.x, root.p.z - p.z)
    const simTilt = angle(root.q)
    const values = [
      i * dt,
      tilt,
      head,
      shoulder,
      simTilt,
      root.p.y - height,
      offset,
      p.vx,
      b.gain,
      p.x,
      delta,
      root.v.y,
    ]
    if (i < 160 && i % 4 === 0) track.push(values.map(round))
    tiltPeak = Math.max(tiltPeak, tilt)
    headPeak = Math.max(headPeak, head)
    lag = Math.max(lag, Math.abs(head - tilt))
    roll += tilt > 60 ? dt : 0
    peakY = Math.max(peakY, root.p.y - height)
    maxSlip = Math.max(maxSlip, offset)
    maxAngleStep = Math.max(maxAngleStep, delta)
    maxSpeed = Math.max(maxSpeed, root.v.length())
    if (tilt > 5 || b.angular.length() > 0.83) rest = i * dt
    if (p.tumble) collision++
  }
  console.log(
    JSON.stringify({
      action,
      peak: [tiltPeak, headPeak, lag, peakY, maxSlip, maxAngleStep, maxSpeed, roll, rest].map(round),
      down: collision,
      track,
    })
  )
}
physics.clear()
