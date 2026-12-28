// All gait samples, ground timers and contact targets live on the 90 Hz clock.
// Both the display skeleton and the joint controllers read the same values.
const { abs, atan2, hypot, sin, cos, PI, min, max, exp } = Math
const saturate = (x) => min(1, max(0, x))
const mix = (a, b, t) => a + (b - a) * t
export const ramp = (x, a = 0, b = 1) => {
  const k = saturate((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export function gait(f, dx, dz, dt, size = 1) {
  const g = (f.steps ??= { phase: 0, speed: 0, run: 0, weight: 0, yaw: f.a, turn: 0 })
  const path = hypot(dx, dz) / size
  const rate = atan2(sin(f.a - g.yaw), cos(f.a - g.yaw))
  g.yaw = f.a
  const ground = !f.tumble && !f.by && f.on !== false && !f.stun
  const turning = ground && !f.punch ? min(abs(rate), dt * 8) : 0
  const travel = ground ? min(path, dt * 13) : 0
  g.speed = mix(g.speed, travel / dt, 1 - exp(-dt * 22))
  g.turn = mix(g.turn, turning / dt, 1 - exp(-dt * 16))
  g.run = ramp(g.speed, 1.3, 6.75)
  // Let the faster gait emerge from travel. Never race in place at a wall.
  const fast = ground && f.sprinting && !f.punch ? ramp(g.speed, 4.3, 7.42) : 0
  g.sprint = mix(g.sprint || 0, fast, 1 - exp(-dt * (fast ? 17 : 22)))
  // Direction of travel through a cut is frequently very different from
  // the direction the nose faces. Filter the vector before normalisation.
  const follow = 1 - exp(-dt * 20)
  g.x = mix(g.x || 0, ground ? dx / dt : 0, follow)
  g.z = mix(g.z || 0, ground ? dz / dt : 0, follow)
  const brake = saturate((g.speed - travel / dt) * 0.48)
  g.brake = mix(g.brake || 0, brake, 1 - exp(-dt * (brake > g.brake ? 32 : 12)))
  const brisk = ramp(g.speed + 0.19 * g.turn, 0, 1.23)
  g.weight = mix(g.weight, brisk, 1 - exp(-dt * (brisk > g.weight ? 28 : 16)))
  // Measured metres per full cycle. Shorten steps through a turn and
  // complete the last swing as the centre of mass brakes.
  // A longer distance per cycle carries speed through the flight phase.
  // Use a monotone speed curve even when the sprint switch is crossed.
  const length =
    1.46 + 0.69 * ramp(g.speed, 0, 2.85) + 1.34 * g.run + 0.38 * ramp(g.speed, 6.2, 10) + 0.381 * g.sprint
  g.cycle = length
  const swing = (2 * PI * (travel + 0.13 * turning)) / length
  g.phase += min(0.169, swing)
  if (ground && travel / dt < 0.27 && g.weight > 0.006) {
    const left = PI - ((g.phase + PI * 0.5) % PI)
    if (left < PI * 0.93) g.phase += min(left, dt * (7 + 10 * g.weight))
  }
  if (g.phase > PI * 100) g.phase -= PI * 100
  f.walk += travel
  f.run = g.weight * (0.44 + 0.56 * g.run)
}
// Positive hand is the +X shoulder, forward is +Z. Angular pulses overlap
// through contact, with the pelvis already decelerating as the ribs peak.
export function swing(remaining = 0) {
  const u = 1 - remaining
  const pulse = (a, b, c, d) => ramp(u, a, b) * (1 - ramp(u, c, d))
  // The loaded shoulder is already behind the hip before the support
  // foot drives. The ribcage overtakes the belt and the wrist trails it.
  const load = pulse(0, 0.245, 0.255, 0.463)
  const foot = pulse(0.185, 0.375, 0.515, 0.805)
  const hip = pulse(0.218, 0.433, 0.506, 0.857)
  const waist = pulse(0.244, 0.475, 0.544, 0.91)
  const chest = pulse(0.286, 0.526, 0.572, 0.946)
  const drive = pulse(0.325, 0.501, 0.542, 0.809)
  const follow = pulse(0.421, 0.604, 0.646, 0.99)
  const step = pulse(0.154, 0.431, 0.58, 0.949)
  const settle = pulse(0.697, 0.892, 0.901, 1)
  return { load, foot, hip, waist, chest, drive, follow, step, settle }
}
// Nearest point on a live target collider, in world space. The IK target
// is the centre of the paw; the impulse is applied on the other surface.
export function aimPalm(f, q) {
  if (!q || !q.rigContacts || !f.physical || q.by || q.out) return null
  const s = f.hand,
    scale = f.physical.size
  const angle = atan2(q.x - f.x, q.z - f.z)
  const dx = sin(angle),
    dz = cos(angle)
  const along = 0.32 * s * scale
  const high = f.y + (1.32 + 0.124 * s) * scale
  const ox = f.x + dx * 0.42 * scale + dz * along,
    oz = f.z + dz * 0.42 * scale - dx * along
  let best = Infinity,
    part
  for (const b of q.rigContacts) {
    if (!q.tumble && (b.name.startsWith('Leg') || b.name.startsWith('Elbow'))) continue
    const score =
      hypot(ox - b.x, oz - b.z, high - b.y) -
      b.r +
      (b.name.startsWith('Arm') ? 0.17 : !q.tumble && b.name === 'Face' && s < 0 ? 0.146 : 0)
    if (score < best) {
      part = b
      best = score
    }
  }
  if (!part) return null
  const a = (f.palm ??= {})
  const y = clampSigned(high - part.y, 0.67 * part.r)
  const ux = ox - part.x,
    uz = oz - part.z
  const r = Math.sqrt(max(0.001, part.r * part.r - y * y))
  const span = max(0.001, hypot(ux, uz))
  a.x = part.x + (ux * r) / span
  a.y = part.y + y
  a.z = part.z + (uz * r) / span
  a.part = part.name
  a.px = a.x - dx * 0.172 * scale
  a.py = a.y
  a.pz = a.z - dz * 0.172 * scale
  a.side = s
  a.angle = angle
  return a
}
// A centre-distance candidate can still be outside the live limb's
// arc, e.g. after a rapid turn or when the target rolls under the paw.
export function withinSwing(f, touch) {
  const p = f.physical
  if (!touch || !p) return true
  const elbow = p.bodies['Elbow' + f.hand]
  const chest = p.bodies.Tummy
  const shoulder = p.bodies['Arm' + f.hand]
  const radius = p.size
  const socket = shoulder.socket.clone().applyQuaternion(chest.q).add(chest.p)
  const distance = hypot(touch.px - socket.x, touch.py - socket.y, touch.pz - socket.z)
  if (distance > 1.59 * radius) return false
  const x = touch.px - elbow.p.x,
    y = touch.py - elbow.p.y,
    z = touch.pz - elbow.p.z
  const gap = hypot(x, y, z)
  const closing = (elbow.v.x * x + elbow.v.y * y + elbow.v.z * z) / max(0.01, gap)
  // One tick of follow-through and the residual reach of a yielding
  // shoulder. A hand carried away from the contact has no such allowance.
  return gap <= 0.796 * radius + min(0.239, max(0, closing) * 0.019)
}
const clampSigned = (v, w) => max(-w, min(w, v))
export function topple(f, thrown = false, energy = 1) {
  // Re-hits resume the current free pose without resetting any body.
  const prior = f.tumble
  const duration = 0.6 + 0.312 * saturate((energy - 0.42) / 0.95)
  f.tumble = {
    age: 0,
    grounded: -1,
    phase: 'launch',
    thrown,
    energy,
    quiet: 0,
    duration,
    rise: 0,
    progress: 0,
    latest: 0,
    repeat: !!prior,
  }
}
export const recovery = (f) => (f.tumble ? ramp(f.tumble.progress, 0.075, 0.94) : 1)
function startRise(f, fall, body) {
  const support = body?.support
  const front = support?.front ?? -1
  const side = support?.side ?? 0
  fall.pose = abs(front) > abs(side) ? (front > 0 ? 'back' : 'front') : side > 0 ? 'left' : 'right'
  fall.hand = abs(side) > 0.12 ? (side > 0 ? -1 : 1) : sin((f.impactAngle || 0) - f.a) > 0.01 ? 1 : -1
  fall.phase = 'rise'
  fall.length = fall.pose === 'back' ? 0.959 : fall.pose === 'front' ? 0.819 : 0.897
  fall.rise = 0
  fall.start = body?.bodies.Tummy.q.clone()
}
export function stepTumble(f, dt) {
  f.stagger = max(0, (f.stagger || 0) - dt * 2.65)
  f.landing = max(0, (f.landing || 0) - dt * 6)
  if (f.reaction) {
    f.reaction.age += dt
    if (f.reaction.age > 0.68) f.reaction = null
  }
  const fall = f.tumble
  if (!fall) return
  if (f.by) {
    f.tumble = null
    return
  }
  fall.age += dt
  const body = f.physical,
    p = body?.support
  const contact = p ? p.contact || (p.stacked && f.on && fall.age > 1.5) : f.on
  const speed = p ? p.speed : hypot(f.vx, f.vz)
  const spin = p ? p.spin : 0
  if (fall.phase === 'rise') {
    fall.rise += dt
    fall.progress = saturate(fall.rise / fall.length)
    // End the hand-off only once the chest is aligned. An obstruction
    // can keep the torso off-axis; release gradually with bounded motors.
    if (fall.progress === 1 && (!p || (p.up > 0.89 && spin < 3.26 && f.on) || fall.rise > 1.69))
      f.tumble = null
    return
  }
  if (contact && fall.age > 0.055) {
    if (fall.grounded < 0) fall.grounded = 0
    fall.grounded += dt
    fall.latest = fall.age
  }
  const deck = fall.grounded >= 0 && fall.age - fall.latest <= 0.055
  if (!deck) {
    fall.phase = fall.age < 0.09 ? 'launch' : 'flight'
    fall.quiet = 0
    return
  }
  if (fall.grounded < 0.072) {
    fall.phase = 'impact'
    return
  }
  // A small hysteresis avoids a resting arm cancelling the entire wait.
  const still = speed < (fall.quiet ? 0.57 : 0.395) && spin < (fall.quiet ? 1.56 : 1.08)
  fall.quiet = still ? fall.quiet + dt : 0
  fall.phase = fall.quiet > 0.077 ? 'rest' : spin > 2 ? 'roll' : 'slide'
  if (fall.quiet >= fall.duration && f.on && fall.age > 0.72) startRise(f, fall, body)
}
