import { harness } from './headless.mjs'
import * as T from 'three'
import { contact } from '../src/impact.js'
const { physics, draw, Match, Plaza, dt, style } = await harness()
const order = [3, 0, 1, 2]
const up = new T.Vector3(),
  pos = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3()
const round = (n) => +n.toFixed(4)
for (const [angle, strength, y] of [
  [0, 3.2, 1.33],
  [0, 8, 1.33],
  [Math.PI, 8, 1.33],
  [Math.PI * 0.5, 8, 1.33],
  [-Math.PI * 0.5, 8, 1.33],
  [Math.PI * 0.5, 8, 0.48],
  [Math.PI * 0.5, 8, 2.16],
]) {
  const m = new Match(0, 4)
  const [f, c, d, r] = m.fighters
  c.out = d.out = true
  Object.assign(r, { x: -7, z: 4 })
  Object.assign(f, { x: 0, z: 0, a: 0 })
  let peak = 0,
    slowest = 1,
    flat = 0,
    impact,
    grounded = -1,
    stable = -1,
    travel = 0
  for (let i = -28; i < 497; i++) {
    m.step([])
    if (i === 0) {
      m.knock(f, angle, strength, strength >= 7)
      f.contacts.length = 0
      contact(f, 'punch', angle, strength, y, 1, 0.18)
    }
    physics.step(m, order)
    const p = f.physical
    const trunk = p.bodies.Tummy
    up.set(0, 1, 0).applyQuaternion(trunk.q)
    if (i === 20) impact = [up.x, up.z, trunk.p.x, trunk.p.z].map(round)
    if (i >= 0 && f.on && grounded < 0) grounded = i
    if (grounded >= 0 && up.y > 0.988 && p.angular.length() < 0.43 && !f.tumble) {
      if (stable < 0) stable = i
    } else stable = -1
    if (i >= 0) {
      peak = Math.max(peak, trunk.v.length())
      travel = Math.max(travel, Math.hypot(trunk.p.x, trunk.p.z))
      slowest = Math.min(slowest, up.y)
      if (up.y < 0.32) flat++
    }
  }
  console.log(
    'impact',
    JSON.stringify({
      angle: Math.round((angle * 180) / Math.PI),
      strength,
      height: y,
      at222ms: impact,
      peak: round(peak),
      displacement: round(travel),
      minUp: round(slowest),
      horizontalFrames: flat,
      settleAfterGround: stable < 0 ? null : round((stable - grounded) * dt),
    })
  )
}
if (!process.argv.includes('--impact'))
  for (const legs of [0, 1]) {
    const m = new Plaza(),
      f = m.hero
    style.legs = legs
    Object.assign(f, { z: 8, x: -10 })
    const ground = [],
      velocities = []
    let was = false
    for (let i = 0; i < 178; i++) {
      m.step({ x: 1 }, dt)
      physics.step(m, order, dt, !legs)
      const actor = draw(f, 3, m.time)
      const foot = actor.parts.Leg1
      const c = foot.localToWorld(legs ? new T.Vector3(0, -0.216, 0) : new T.Vector3(0.017, -0.477, 0.107))
      const state = f.physical.feet[1]
      if (state.fixed && i > 25) {
        const box = new T.Box3().setFromObject(
          foot.children.find((n) => n.visible && n.isMesh),
          true
        )
        ground.push(box.min.y)
        if (was) velocities.push(Math.hypot(c.x - pos.x, c.z - pos.z) / dt)
      }
      was = state.fixed
      pos.copy(c)
    }
    console.log(
      'foot',
      JSON.stringify({
        legs,
        min: round(Math.min(...ground)),
        max: round(Math.max(...ground)),
        meanSlip: round(velocities.reduce((a, b) => a + b, 0) / velocities.length),
        samples: velocities.length,
      })
    )
  }
style.legs = 0
if (!process.argv.includes('--impact'))
  for (const id of [3, 2, 0, 1]) {
    const m = new Match(0, 4)
    const [p, q, c, d] = m.fighters
    Object.assign(p, { x: -3.5, z: 0, a: Math.PI / 2 })
    Object.assign(q, { x: -2.14, z: 0, a: -Math.PI / 2 })
    c.out = d.out = true
    const order = [(id + 1) % 4, id, (id + 2) % 4, (id + 3) % 4]
    const low = {},
      high = {}
    let err = 0,
      reach = 0,
      speed = 0
    for (let i = 0; i < 446; i++) {
      m.step([{ grab: i >= 20 && i < 96 }])
      physics.step(m, order)
      const actor = draw(q, id, m.t)
      const lead = draw(p, order[0], m.t)
      if (p.held) {
        for (const s of [-1, 1]) {
          const contact = s < 0 ? p.grip.left : p.grip.right
          lead.parts['Paw' + s].getWorldPosition(a)
          if (i >= 35) reach = Math.max(reach, a.distanceTo(contact))
        }
      }
      if (i >= 20 && i % 3 === 0) {
        actor.root.traverseVisible((n) => {
          if (!n.isMesh) return
          const attribute = n.geometry.attributes.position
          for (let k = 0; k < attribute.count; k += 19) {
            n.getVertexPosition(k, pos)
            pos.applyMatrix4(n.matrixWorld)
            if (pos.y < (low[n.parent.name] ?? 10)) {
              low[n.parent.name] = +pos.y.toFixed(3)
              high[n.parent.name] = i
            }
          }
        })
      }
      for (const bdy of q.physical.list) {
        if (!bdy.parent) continue
        a.copy(bdy.socket).applyQuaternion(bdy.parent.q).add(bdy.parent.p)
        b.copy(bdy.pin).applyQuaternion(bdy.q).add(bdy.p)
        err = Math.max(err, a.distanceTo(b))
        speed = Math.max(speed, bdy.v.length())
      }
    }
    console.log(
      'throw',
      JSON.stringify({
        id,
        maxAnchorGap: round(err),
        maxPalmGap: round(reach),
        peakSpeed: round(speed),
        minY: Math.min(...Object.values(low)),
      })
    )
  }
physics.clear()
