import { Vector3, Quaternion } from 'three'

// A single continuous leg for each style. All reach limits live in the
// *posed pelvis* frame, independent of the proxy, camera, scale and yaw.
const socket = new Vector3(),
  ankle = new Vector3(),
  aim = new Vector3(),
  ray = new Vector3()
const swing = new Quaternion(),
  partial = new Quaternion(),
  inv = new Quaternion()
function hip(m, s) {
  const p = m.parts.Pelvis
  if (!p) return socket.set(s * 0.32, 0.577, 0)
  return socket
    .set(s * 0.32, -0.062, 0)
    .applyQuaternion(p.quaternion)
    .add(p.position)
}

// Rotate towards the footfall first. Only the residual goes into the soft
// socket, so a long step is an arc around the hip, not a translated leg.
export function placeLeg(m, s, tip, weight) {
  const leg = m.parts['Leg' + s],
    q = leg.quaternion
  hip(m, s)
  ankle.set(m.classic ? s * 0.017 : 0, m.classic ? -0.477 : -0.216, m.classic ? 0.107 : 0).applyQuaternion(q)
  aim.copy(tip).sub(socket)
  const span = aim.length()
  if (span > 0.04) {
    ray.copy(ankle).normalize()
    aim.divideScalar(span)
    swing.setFromUnitVectors(ray, aim)
    const angle = 2 * Math.acos(Math.min(1, swing.w))
    // Preserve some ankle roll where the fabric can take up the difference.
    const allowance = (m.classic ? 0.078 : 0.026) / Math.max(span, 0.24)
    const amount = Math.min(1.04 / Math.max(angle, 0.001), angle / (angle + allowance))
    partial.identity().slerp(swing, amount * weight)
    q.premultiply(partial)
    ankle.applyQuaternion(partial)
  }
  leg.position.lerp(aim.copy(tip).sub(ankle), weight)
}

// Final constraint after torso skin corrections, palm IK and floor lift.
// Classic has an elongated upper cap. Puff has a short, round centre so we
// constrain that centre to the lower belly's support surface instead.
export function seatLegs(m) {
  const p = m.parts.Pelvis
  inv.copy(p.quaternion).invert()
  for (let s = -1; s <= 1; s += 2) {
    const leg = m.parts['Leg' + s]
    hip(m, s)
    if (m.classic) {
      aim.copy(leg.position).sub(socket)
      const r = aim.length()
      if (r > 0.169)
        leg.position.copy(socket).addScaledVector(aim, (0.169 + 0.041 * Math.tanh((r - 0.169) / 0.041)) / r)
    } else {
      ankle.set(0, -0.216, 0).applyQuaternion(leg.quaternion)
      aim.copy(leg.position).add(ankle).sub(p.position).applyQuaternion(inv)
      aim.x = Math.max(0.158, Math.min(0.43, s * aim.x)) * s
      aim.z = Math.max(-0.39, Math.min(0.426, aim.z))
      aim.y -= 0.052
      aim.clampLength(0, 0.739)
      aim.y += 0.052
      leg.position.copy(aim).applyQuaternion(p.quaternion).add(p.position).sub(ankle)
    }
  }
}
