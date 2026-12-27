import { MathUtils } from 'three'

const { sin, cos, atan2, max, min } = Math
const { clamp } = MathUtils
const wrap = (a) => atan2(sin(a), cos(a))

// The pose is sampled at the renderer's frequency, including on phones.
// Integrate short substeps so a missed frame cannot make a spring explode.
function spring(state, key, target, freq, damping, dt) {
  const velocity = key + 'Rate'
  let x = state[key] || 0,
    v = state[velocity] || 0
  const n = Math.ceil(dt * 144) || 1
  const h = dt / n
  for (let i = 0; i < n; i++) {
    v += ((target - x) * freq * freq - 2 * damping * freq * v) * h
    x += h * v
  }
  state[key] = x
  state[velocity] = v
}

// Store velocities in world space. Simply looking behind you whilst sliding
// shouldn't generate the same jolt as actually reversing direction.
export function balance(actor, f, t, dt, yaw) {
  const vx = f.vx || 0,
    vz = f.vz || 0
  const grounded = f.on !== false
  let state = actor.inertia
  if (
    !state ||
    t < state.time ||
    t - state.time > 0.34 ||
    f.i !== state.id ||
    Math.hypot(f.x - state.x, f.z - state.z) > 4
  ) {
    state = actor.inertia = {
      id: f.i,
      yaw,
      vx,
      vz,
      grounded,
      time: t,
      tip: 0,
      bank: 0,
      land: 0,
      turn: 0,
      surge: 0,
      carry: 0,
    }
  }
  if (t === state.time && state.x !== undefined) return state
  const h = clamp(dt, 0.001, 0.13)
  const dvx = vx - state.vx,
    dvz = vz - state.vz
  const lateral = dvx * cos(yaw) - dvz * sin(yaw)
  const forward = dvx * sin(yaw) + dvz * cos(yaw)
  const turn = clamp(wrap(yaw - state.yaw) / h, -11, 11)
  const mobile = 1 - (f.down || 0)
  if (!state.grounded && grounded) {
    const speed = max(state.fall || 0, -(state.vy || 0))
    state.landRate = min(2.86, speed * 0.315)
    state.fall = 0
  } else if (!grounded) {
    state.fall = max(state.fall || 0, -(f.vy || 0))
  }
  state.tipRate = (state.tipRate || 0) + clamp(forward, -9, 9) * 0.626 * mobile
  state.bankRate = (state.bankRate || 0) - clamp(lateral, -9, 9) * 0.318 * mobile
  spring(state, 'tip', 0, 14, 0.63, h)
  spring(state, 'bank', -turn * 0.019 * (f.run || 0), 14, 0.62, h)
  spring(state, 'land', 0, 18, 0.46, h)
  spring(state, 'turn', turn * 0.036, 17, 0.67, h)
  spring(state, 'surge', f.dash || f.surge ? 1 : 0, 19, 0.71, h)
  spring(state, 'carry', f.by ? 1 : 0, 20, 0.72, h)
  state.bank = clamp(state.bank, -0.25, 0.25)
  state.tip = clamp(state.tip, -0.245, 0.245)
  state.land = clamp(state.land, -0.042, 0.124)
  Object.assign(state, { x: f.x, z: f.z, time: t, yaw, vx, vz, vy: f.vy, grounded })
  return state
}

// Angular acceleration pulls on the attached stuffing, then the head, then
// the ears. Each part dissipates the impulse at a different rate.
export function trail(actor, weight, stride, b, t, dt) {
  const d = actor.inertia,
    p = actor.pivot.rotation
  if (d.sample === t) return
  const h = clamp(dt, 0.001, 0.13)
  d.sample = t
  const pitch = clamp(wrap(p.x - (d.px ?? p.x)) / h, -9, 9)
  const roll = clamp(wrap(p.z - (d.pz ?? p.z)) / h, -9, 9)
  d.px = p.x
  d.pz = p.z
  const softness = actor.id === 2 ? 0.89 : actor.id === 1 ? 1.1 : 1
  spring(
    d,
    'pitch',
    clamp(-pitch * 0.052 - d.tip * 0.58 + d.land * 1.55, -0.32, 0.32),
    19 / softness,
    0.59,
    h
  )
  spring(d, 'roll', clamp(-roll * 0.046 - d.bank * 0.52, -0.35, 0.35), 18 / softness, 0.6, h)
  spring(
    d,
    'flop',
    clamp(-d.pitchRate * 0.06 + 0.094 * weight * Math.cos(2 * b) + 0.09 * stride, -0.34, 0.37),
    15 / softness,
    0.51,
    h
  )
  spring(d, 'sway', clamp(-d.rollRate * 0.057 + d.turn * 0.57, -0.33, 0.33), 13 / softness, 0.51, h)
}
