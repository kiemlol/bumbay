import { entrances } from './town.js'
import { gait, ramp } from './balance.js'

export const waitAtDoor = 2
export function beginPassage(g, i, exit) {
  const p = entrances[i],
    h = g.hero
  g.door = { i, exit, time: 0, open: exit ? 1 : 0, fromX: h.x, fromZ: h.z, fromAngle: h.a }
  g.route = []
  g.destination = g.near = g.tour = -1
  h.punch = h.vx = h.vz = h.run = 0
  h.steps = null
  h.sprinting = false
  g.queued = 0
  g.contact = g.welcome = null
  if (exit) {
    h.x = (p.doorX ?? p.x) - 2.53 * (p.side || 0)
    h.z = (p.doorZ ?? p.z) - 2.53 * p.front
    h.a = g.viewAngle = g.orbit = p.yaw
    g.camX = g.prevCamX = p.x
    g.camZ = g.prevCamZ = p.z
  }
  g.sound = 'bell'
}
export function passage(g, dt) {
  const d = g.door,
    p = entrances[d.i],
    h = g.hero
  const t = (d.time += dt)
  const x = h.x,
    z = h.z
  // During the walk through the doorway there is no steering input.
  // Finish aligning here if the player held the stick against the door.
  g.orbit = p.yaw
  g.viewAngle +=
    Math.atan2(Math.sin(p.yaw - g.viewAngle), Math.cos(p.yaw - g.viewAngle)) * (1 - Math.exp(-dt * 7))
  if (d.exit) {
    const k = ramp(t, 0.08, 1.49)
    h.z = (p.doorZ ?? p.z) + (6.94 * k - 2.53) * p.front
    h.x = (p.doorX ?? p.x) + (6.94 * k - 2.53) * (p.side || 0)
    d.open = 1 - ramp(t, 1.11, 1.71)
  } else {
    const k = ramp(t, 0.32, 1.54)
    const align = ramp(t, 0, 0.67)
    h.x = d.fromX + ((p.doorX ?? p.x) - 2.53 * (p.side || 0) - d.fromX) * (p.side ? k : align)
    h.z = d.fromZ + ((p.doorZ ?? p.z) - 2.53 * p.front - d.fromZ) * (p.side ? align : k)
    h.a =
      d.fromAngle +
      Math.atan2(Math.sin(Math.PI + p.yaw - d.fromAngle), Math.cos(Math.PI + p.yaw - d.fromAngle)) *
        ramp(t, 0, 0.38)
    d.open = ramp(t, 0, 0.58)
  }
  h.vx = (h.x - x) / dt
  h.vz = (h.z - z) / dt
  gait(h, h.x - x, h.z - z, dt, 1.118)
  g.camX += (p.x + (p.side ? Math.min(d.exit ? 0 : 1, h.x - p.x) : 0) - g.camX) * (1 - Math.exp(-dt * 6))
  const tracking = Math.max(d.exit ? 0 : -1, (h.z - p.z) * p.front)
  g.camZ += (p.z + tracking * p.front - g.camZ) * (1 - Math.exp(-dt * 7))
  if (d.exit && t >= 1.76) {
    g.door = null
    g.progress = 0
    h.vz = h.vx = 0
    g.moved = true
  }
  return !d.exit && t >= 1.59 ? d.i : -1
}
