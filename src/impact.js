// Times in seconds; every impulse and all grips are resolved on the game clock.
export const punchDuration = 0.397,
  extension = 0.296
export const massByPet = [1.01, 0.916, 1.124, 0.971, 0.964, 1.077, 1.014, 1.03, 0.98, 1.128]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export { topple, recovery, stepTumble } from './balance.js'
export function contact(f, type, angle, strength, height = 1.34, side = 0, vertical = 0, touch = null) {
  const d = Math.sqrt(1 + vertical * vertical)
  const nx = Math.sin(angle) / d,
    nz = Math.cos(angle) / d,
    ny = vertical / d
  // Point on the side facing the source. Off-centre blows produce distinct torques.
  const above = f.y + height
  const p = {
    type,
    nx,
    ny,
    nz,
    strength: clamp(strength, 0, 16),
    x: f.x - 0.54 * nx + 0.195 * side * nz,
    y: above,
    z: f.z - 0.54 * nz - 0.195 * side * nx,
    side,
  }
  let best = 0.91
  for (const s of f.rigContacts || []) {
    if (s.name.startsWith('Elbow') && type === 'punch') continue
    const gap = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) - 0.39 * s.r
    if (gap < best) {
      p.part = s.name
      best = gap
    }
  }
  if (touch) {
    p.x = touch.x
    p.y = touch.y
    p.z = touch.z
    p.part = touch.part
  }
  if (['punch', 'hammer', 'kick', 'shock', 'wall', 'body', 'obstacle', 'ball'].includes(type)) {
    const closing = clamp(-((f.vx || 0) * nx + (f.vz || 0) * nz), -5, 6)
    const factor = clamp((strength + 0.18 * closing) / 6.55, 0.11, 1.35)
    f.reaction = {
      age: 0,
      angle,
      amount: factor,
      arm: side || 1,
      high: clamp((p.y - f.y - 0.71) / 1.53),
      spin: clamp(((p.x - f.x) * nz - (p.z - f.z) * nx) * 1.64, -1, 1),
    }
  }
  const events = (f.contacts ??= [])
  if (events.length < 6) events.push(p)
  if (type === 'floor') {
    f.landing = clamp(strength / 10)
    return
  }
  f.stagger = Math.max(f.stagger || 0, clamp((strength - 0.75) / 7))
  f.braceX = nx
  f.braceZ = nz
}
// A short anticipation does not consume an extra press. The race keeps a
// smaller preload window to retain the original obstacle jump envelope.
export function preload(f, requested, dt, seconds = 0.056) {
  if (requested && !f.jumpDelay) f.jumpDelay = seconds
  if (!f.jumpDelay) return false
  if (!f.on || f.stun || f.held || f.by) {
    f.preload = f.jumpDelay = 0
    return false
  }
  f.jumpDelay = Math.max(0, f.jumpDelay - dt)
  f.preload = f.jumpDelay ? 1 - f.jumpDelay / seconds : 0
  return !f.jumpDelay
}
// The centre-of-mass constraint is shared with gameplay. Two physical
// wrist constraints resolve their own attachment points in the skeleton.
export function hold(f, o, dt) {
  const grip = (f.grip ??= { lift: 0, tension: 0, left: {}, right: {}, load: o.mass || 1 })
  const dx = Math.sin(f.a),
    dz = Math.cos(f.a)
  const lift = clamp((f.charge - 0.064) / 0.34)
  grip.lift = lift * lift * (3 - 2 * lift)
  const distance = 1.36 - 0.116 * grip.lift
  const h = f.y + 1.46 * grip.lift
  const ex = f.x + dx * distance - o.x,
    ey = h - o.y,
    ez = f.z + dz * distance - o.z
  const ax = ex * 158 + (f.vx - o.vx) * 19,
    ay = ey * 198 + (f.vy - o.vy) * 22,
    az = ez * 158 + (f.vz - o.vz) * 19
  const force = Math.hypot(ax, ay, az)
  const k = (dt * Math.min(1, 109 / Math.max(0.01, force))) / grip.load
  o.vx += ax * k
  o.vy += ay * k
  o.vz += az * k
  f.vx -= ax * k * 0.116
  f.vz -= az * k * 0.116
  o.x += o.vx * dt
  o.z += o.vz * dt
  o.y = Math.max(0, o.y + o.vy * dt)
  o.on = false
  grip.tension = clamp(force / 109)
  grip.offset = Math.hypot(ex, ey, ez)
  const angle = Math.atan2(o.x - f.x, o.z - f.z)
  for (const s of [-1, 1]) {
    const a = s < 0 ? grip.left : grip.right
    a.x = o.x - Math.sin(angle) * 0.493 + Math.cos(angle) * s * 0.433
    a.z = o.z - Math.cos(angle) * 0.493 - Math.sin(angle) * s * 0.433
    a.y = o.y + 1.204 - 0.562 * grip.lift
  }
  return grip.offset < 2.89
}
