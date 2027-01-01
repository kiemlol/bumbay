// The ground anchor never moves. The owner and observers reconstruct the same
// flight from two clocks, without sending camera state or moving the collider.
const { sin, cos, PI } = Math
function ease(t, start, end) {
  const v = Math.max(0, Math.min(1, (t - start) / (end - start)))
  return v * v * (3 - 2 * v)
}
export const releaseDuration = 2
export function tickBalloon(h, dt) {
  const b = h.balloon
  if (!b) return false
  if (b.release < 0) b.age += dt
  else if ((b.release += dt) >= releaseDuration - 1e-7) h.balloon = null
  return true
}
export function flight(b) {
  const t = b.age,
    r = Math.max(0, b.release)
  const intake = ease(t, 0.04, 0.33) * (1 - ease(t, 1.78, 2.1))
  const rise = ease(t, 2.1, 3.72)
  const wave = ease(t, 3.32, 4.08)
  const lift = 6 * rise + wave * (0.154 * sin((t - 3.72) * 2.92) + 0.046 * sin(t * 4.3))
  const jet = ease(r, 0, 0.13) * (1 - ease(r, 1.19, 1.53))
  const loop = r * (7.9 + 2.3 * r)
  const launch = rise * 0.18 * sin(t * 2.5)
  const fill = ease(t, 0.07, 1.97) * (1 - ease(r, 0.01, 1.33))
  const vanish = r >= 1.45 && r < 1.93
  const back = r >= 1.93
  const power = 1 - ease(r, 1.44, 1.93)
  const sweep = jet * (1.6 + 0.78 * cos(4.8 * r))
  return {
    lift: back ? 0 : lift + 3.1 * r + 5.6 * r * r + 0.47 * jet * sin(loop),
    x: back ? 0 : launch + sweep * sin(loop),
    z: back ? 0 : sweep * cos(loop) - 1.95 * jet,
    roll: 0.063 * sin(2.44 * t) * rise * power + 0.77 * jet * sin(loop - PI / 2),
    yaw: back ? 0 : loop + 0.35 * sin(2 * loop),
    pitch: -0.053 * intake + jet * (0.89 + 0.32 * cos(loop)),
    mouth: Math.max(intake * (1 - ease(r, 0, 0.14)), 0.87 * jet),
    intake: intake * (1 - ease(r, 0, 0.08)),
    jet,
    fill,
    rise: rise * power,
    focus: ease(t + r, 0, 0.52) * power,
    vanish,
    back,
    loop,
    r,
  }
}
