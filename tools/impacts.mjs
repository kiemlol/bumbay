import { harness } from './headless.mjs'
import { contact } from '../src/impact.js'
const { physics, Match, dt } = await harness()
const order = [3, 0, 1, 2]
export function scene(a = 0, wall = false) {
  const g = new Match(wall || a ? 1 : 0, 4)
  const [p, q, c, d] = g.fighters
  Object.assign(p, { a, x: wall ? g.w - 2.4 : 0, z: 0 })
  Object.assign(q, { x: -7, z: 3 })
  c.out = d.out = true
  return g
}
for (const [angle, force, height, wall, turn] of [
  [0, 3.2, 1.26],
  [0, 5.5, 1.52],
  [0, 8, 1.33],
  [180, 8, 1.33],
  [90, 8, 1.33],
  [-90, 8, 1.33],
  [90, 8, 0.48],
  [90, 8, 2.16],
  [90, 9.4, 2.19, true],
  [0, 9.4, 2.19, false, 90],
  [0, 9.4, 2.19, false, -90],
]) {
  const rad = (angle * Math.PI) / 180
  const g = scene(((turn || 0) * Math.PI) / 180, wall)
  const p = g.fighters[0]
  const times = {}
  let pose = '',
    speed = 0,
    spin = 0,
    tilt = 1,
    quiet,
    peak = 0,
    side = 0,
    onWall = false,
    reverse = false
  let prev = ''
  for (let i = -30; i <= 560; i++) {
    g.step()
    if (!i) {
      g.knock(p, rad, force, force >= 7, 'punch', 1)
      p.contacts.length = 0
      contact(p, 'punch', rad, force, height, 1, 0.18)
    }
    physics.step(g, order)
    if (i < 0) continue
    const a = p.physical,
      s = a.support
    const phase = p.tumble?.phase ?? 'live'
    if (prev !== phase) {
      if (!times[phase] || phase === 'rest') times[phase] = +(i * dt).toFixed(3)
      if (phase === 'rise') {
        pose = p.tumble.pose
        quiet = +p.tumble.quiet.toFixed(3)
        speed = +s.speed.toFixed(3)
        spin = +s.spin.toFixed(3)
      }
      prev = phase
    }
    if (i === 20) side = +a.bodies.Tummy.p.x.toFixed(3)
    if (p.contacts.some((e) => e.type === 'wall') || a.bodies.Face.p.x > g.w - 0.92) onWall = true
    if (onWall && a.bodies.Tummy.v.x < -0.55) reverse = true
    tilt = Math.min(tilt, s.up)
    peak = Math.max(peak, a.bodies.Tummy.p.y)
    if (i > 90 && !p.tumble && p.on && s.up > 0.98) break
  }
  console.log(
    JSON.stringify({
      angle,
      force,
      height,
      wall,
      turn,
      pose,
      times,
      quiet,
      speed,
      spin,
      tilt: +tilt.toFixed(3),
      peak: +peak.toFixed(3),
      side,
      onWall,
      reverse,
    })
  )
}
physics.clear()
