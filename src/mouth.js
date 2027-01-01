import { MathUtils } from 'three'

// Jaw space is shared by both the weighted chins and the rigid duck bill.
// Positive pitch lowers the front of the mandible. Never scale the skull.
export function setMouthOpen(actor, level) {
  const { Jaw, Tongue } = actor.parts
  if (!Jaw) return
  const open = Number.isFinite(level) ? MathUtils.clamp(level, 0, 1) : 0
  Jaw.rotation.x = Jaw.userData.gape * open
  // The tip lifts off the floor of the mouth, staying behind the lower lip.
  Tongue.rotation.x = -Jaw.userData.curl * open
}

// The voice input is a normalized per-player envelope, not a jaw angle.
// Gate low-level noise, keep consonants subtle and reserve the full travel
// for the breath animation. A present but silent input overrides panting.
export function speechAperture(level) {
  if (!Number.isFinite(level)) return 0
  const voice = MathUtils.clamp((level - 0.045) / 0.955, 0, 1)
  return 0.31 * voice * (1.35 - 0.35 * voice)
}

export function articulate(actor, level, dt, phase, hit, down, effort, air) {
  let target = 0
  if (Number.isFinite(level)) {
    target = speechAperture(level)
  } else if (down < 0.4) {
    if (actor.id === 0) target = 0.19 + 0.039 * Math.sin(phase * 2.82) + 0.15 * effort
    if (actor.id === 3) target = 0.063 + 0.057 * Math.sin(phase * 1.2) + 0.16 * effort
    if (actor.id === 6) target = 0.13 + 0.023 * Math.sin(phase * 2.1)
    target = Math.max(target, 0.42 * hit, 0.19 * air, 0.12 * effort)
  }
  const prev = actor.aperture ?? 0
  const rate = target > prev ? 29 : 16
  actor.aperture = MathUtils.damp(prev, target, rate, dt)
  if (Math.abs(actor.aperture - target) < 0.001) actor.aperture = target
  setMouthOpen(actor, actor.aperture)
}

// Bisect the actual arc between the fixed upper lip and rotated lower lip.
// The stream is parented to Face so it follows tilt, yaw and head proportions.
export function mouthOrigin({ Jaw }, out) {
  if (!Jaw) return out.set(0, 0.3, 1)
  out.fromArray(Jaw.userData.lip).applyQuaternion(Jaw.quaternion)
  const [x, y, z] = Jaw.userData.lip
  out.set((out.x + x) / 2, (out.y + y) / 2, (out.z + z) / 2 + 0.028)
  return out.add(Jaw.position)
}
