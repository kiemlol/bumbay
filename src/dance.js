import { Vector3, Quaternion, Euler } from 'three'
import { ramp } from './balance.js'

// Time in the supplied clip. The title card after the arms drop is excluded.
export const danceDuration = 14.79
export const danceFade = 0.27
const { sin, cos, PI, max, min } = Math
// Time of each lifted foot, side in camera space, lift, hand pump offset.
// Repeated steps on one leg, little syncopations and pauses are intentional.
const steps = [
  [1.25, -1, 0.74, 0],
  [1.677, 1, 0.83, 0.024],
  [2.116, -1, 1, 0.048],
  [2.557, -1, 0.85, 0.045],
  [3.035, 1, 1, 0.066],
  [3.554, -1, 0.93, 0.041],
  [4.011, 1, 0.97, 0.012],
  [4.46, 1, 0.91, 0.012],
  [4.949, -1, 0.98, 0],
  [5.462, 1, 0.98, 0],
  [5.929, -1, 0.87, 0],
  [6.31, -1, 0.74, 0],
  [6.736, 1, 0.92, 0],
  [7.188, -1, 0.93, 0],
  [7.633, 1, 0.98, 0],
  [8.078, 1, 0.93, 0],
  [8.562, -1, 0.98, 0.068],
  [9.018, 1, 0.96, 0.035],
  [9.443, -1, 0.94, 0.075],
  [9.892, -1, 1, 0.07],
  [10.337, 1, 1, 0.056],
  [10.79, -1, 0.9, 0.052],
  [11.262, 1, 0.95, 0.067],
  [11.695, 1, 0.91, 0.04],
  [12.23, -1, 1, 0],
  [12.68, 1, 0.99, 0],
  [13.143, -1, 0.91, 0],
  [13.573, -1, 0.88, 0],
  [14.055, 1, 0.97, 0],
]
// Torso facing, lean and gaze. Keep the first side turn and the return
// through front independent from the pulse of the hands.
const turns = [
  [0, 0, 0.056],
  [0.36, 0, 0.012],
  [0.88, 0.08, -0.058],
  [1.33, 0.026, -0.019],
  [1.72, 0.206, -0.14],
  [2.21, -0.19, 0.065],
  [2.58, -0.154, 0.103],
  [3.05, 0.214, -0.104],
  [3.63, -0.194, 0.11],
  [4.02, 0.16, -0.061],
  [4.51, 0.27, -0.15],
  [4.77, -0.57, 0.042],
  [5.02, -1.29, 0.153],
  [5.29, -0.83, 0.034],
  [5.57, -0.293, -0.12],
  [5.756, -0.748, -0.148],
  [6.12, -0.992, -0.141],
  [6.39, -0.679, -0.119],
  [6.715, 0.46, -0.148],
  [6.951, 0.624, -0.128],
  [7.214, -0.31, 0.061],
  [7.469, -0.26, 0.031],
  [7.73, 0.36, -0.077],
  [8.064, 0.233, -0.111],
  [8.355, 0.025, -0.011],
  [8.59, -0.139, 0.12],
  [9.052, 0.257, -0.118],
  [9.434, -0.18, 0.123],
  [9.892, -0.252, 0.133],
  [10.339, 0.719, -0.122],
  [10.799, -0.402, 0.097],
  [11.244, 0.302, -0.123],
  [11.72, 0.254, -0.09],
  [12.15, -0.17, 0.055],
  [12.601, 0.08, -0.026],
  [13.172, -0.215, 0.08],
  [13.55, -0.092, 0.052],
  [14.061, 0.222, -0.056],
  [14.425, 0.023, -0.026],
  [14.795, 0, 0],
]
const v = new Vector3(),
  q = new Quaternion(),
  angles = new Euler(),
  inv = new Quaternion(),
  offset = new Vector3()
const mix = (a, b, t) => a + (b - a) * t
const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))

export function dancePose(m, move, guide) {
  const t = move.age,
    w = ramp(move.weight),
    { parts: p, pivot } = m
  if (!w) return
  let swing = 0,
    beat = 0,
    pump = 0,
    accent = 0
  for (const [time, s, h, delay] of steps) {
    const dt = t - time
    if (Math.abs(dt) > 0.35) continue
    const k = pulse(dt, -0.215, -0.018, 0.028, 0.219)
    swing += s * h * k
    beat += h * k
    accent += h * pulse(dt, -0.142, -0.033, 0.017, 0.137)
    pump += h * pulse(dt - delay, -0.203, -0.024, 0.017, 0.197)
  }
  let i = 1
  while (i < turns.length - 1 && turns[i][0] < t) i++
  const a = turns[i - 1],
    b = turns[i],
    u = ramp(t, a[0], b[0])
  const yaw = mix(a[1], b[1], u),
    bank = mix(a[2], b[2], u)
  const point = pulse(t, -0.12, 0.166, 0.534, 0.818)
  const lasso = pulse(t, 4.598, 4.95, 8.16, 8.41) + pulse(t, 11.791, 12.136, 14.366, 14.727)
  const reins = pulse(t, 0.727, 1.112, 14.431, 14.748)
  const loop = 2 * PI * ((t < 10 ? t - 4.91 : t - 12.15) / 0.457)
  const turn = Math.min(1, Math.abs(yaw) * 1.21)
  const rock = -0.208 * swing
  const hop = 0.044 * accent
  const y = 0.936 + 0.1 * beat + hop - 0.07 * point + 0.018 * lasso
  const bend = (part, x, y, z) => {
    q.setFromEuler(angles.set(x, y, z, 'YXZ'))
    part.quaternion.slerp(q, w)
  }
  const pitch = 0.127 * point - 0.136 * lasso + 0.092 * (1 - pump) * reins - 0.042
  pivot.position.lerp(v.set(rock, y, 0.041 * point - 0.074 * lasso), w)
  bend(pivot, pitch, yaw, bank + 0.037 * swing)
  bend(p.Pelvis, -0.49 * pitch, -0.28 * yaw + 0.143 * swing, -0.71 * bank - 0.108 * swing)
  bend(p.Waist, -0.24 * pitch, -0.133 * yaw + 0.065 * swing, -0.33 * bank)
  bend(p.Chest, -0.043 * pump, 0.039 * swing, 0)
  bend(
    p.Face,
    -0.131 - 0.41 * pitch + 0.083 * accent,
    -0.236 * yaw + 0.083 * sin(t * 3.1),
    -0.59 * bank - 0.061 * swing
  )
  p.Tail.rotation.y += w * (0.26 * swing - 0.32 * yaw)
  p.Tail.rotation.x += w * (0.147 * beat - 0.085)
  const high = min(1, pump)
  const bob = 0.014 * (beat - 0.5)
  pivot.scale.lerp(v.set(1 - bob, 1 + 2 * bob, 1 - bob), w)
  // Hands cross in separate vertical layers in front of the belly. The
  // upper wrist changes on the return, one hand staying on the reins.
  // Swap wrists only when the looping hand is completely clear of the chest.
  const order = t < 5.3 ? 1 : -1
  const cross = 0.085 * sin(t * 6.9) + 0.084 * swing
  for (const s of [-1, 1]) {
    const arm = p['Arm' + s]
    v.set(0.771 * s, 0.59, 0.276)
    if (s === 1) v.lerp(offset.set(0.854 + (m.id === 9 ? 0.16 : 0), 2.314, 0.541), point)
    else v.lerp(offset.set(-0.429, 0.769, 0.641), point)
    const above = s * order
    const spread = 0.079 + 0.073 * high
    const height = 1.097 + 0.523 * high + 0.188 * above
    v.lerp(offset.set(cross - s * spread, height, 0.775 - 0.078 * high - 0.047 * above), reins)
    if (s === 1) {
      // A pocket of clearance outside the ear, including the long rabbit ears.
      const out = 0.907 + 0.132 * cos(loop) + (m.id === 9 ? 0.175 : 0)
      v.lerp(offset.set(out, 2.522 + 0.179 * sin(loop), 0.299 - 0.277 * sin(loop - 0.71)), lasso)
    } else v.lerp(offset.set(-0.047, 1.274 + 0.067 * beat, 0.775), lasso)
    const rest = arm.userData.rest || arm.position
    v.sub(rest)
      .clampLength(0.46, 1.042 + 0.045 * lasso)
      .add(rest)
    guide(m, s, v, w)
    // Place the supporting foot in the ground frame and turn the lifted
    // foot outwards. Both styles keep a single, rounded leg.
    const leg = p['Leg' + s]
    const raised = max(0, s * swing)
    const side = s * (0.319 + 0.122 * (1 - beat) + 0.043 * point)
    const forward = 0.056 + raised * (0.207 + 0.064 * turn)
    const rise = (m.classic ? 0.21 : 0.26) + raised * 0.418 + hop
    inv.copy(pivot.quaternion).invert()
    q.setFromEuler(
      angles.set(-0.826 * raised - 0.099 * beat, yaw * 0.73 + 0.144 * s, s * (0.047 + 0.236 * raised), 'YXZ')
    )
    q.premultiply(inv)
    leg.quaternion.slerp(q, w)
    offset
      .set(m.classic ? 0.017 * s : 0, m.classic ? -0.477 : -0.216, m.classic ? 0.107 : 0)
      .applyQuaternion(q)
    v.set(side, rise, forward)
      .applyAxisAngle(up, yaw * 0.77)
      .sub(pivot.position)
      .applyQuaternion(inv)
      .divide(pivot.scale)
      .sub(offset)
    v.y += 0.886
    leg.position.lerp(v, w)
  }
}
const up = new Vector3(0, 1, 0)
