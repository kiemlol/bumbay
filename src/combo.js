// Timings are in simulation seconds. A chain counts committed swings, not
// key repeat events or contacts. Air shots, tools and throws are separate.
export const punchDuration = 46 / 90
// Allow for rounding when subtracting 1/46 from the remaining stroke.
export const extension = 0.5 - 1e-7
export const chainWindow = punchDuration + 0.29
export const crouchTime = 12 / 90
export const airTime = 76 / 90
export const landingTime = 19 / 90

export function resetChain(f) {
  f.chain = f.chainTime = f.pending = 0
}

export function interrupt(f) {
  resetChain(f)
  f.flip = f.palm = f.windup = null
  f.punch = f.buffered = 0
}

// Keep distinct taps made while the arm is still travelling. Never bank
// input into a second chain. Holding down the button doesn't enqueue taps.
export function advanceChain(f, tap, dt) {
  f.chainTime = Math.max(0, (f.chainTime || 0) - dt)
  if (!f.chainTime && !f.flip) resetChain(f)
  // A new tap on the boundary can coincide with a previously queued swing.
  if (tap && f.chain > 0 && f.chain < 4) f.pending = Math.min(4 - f.chain, (f.pending || 0) + 1)
}
export function wind(f) {
  f.pending = Math.max(0, (f.pending || 0) - 1)
  f.chain = (f.chain || 0) + 1
  f.chainTime = chainWindow
  f.hand = f.hand === 1 ? -1 : 1
  f.punch = 1
  f.palm = null
}
export function startFlip(f) {
  const side = -f.hand
  interrupt(f)
  f.jumpDelay = f.preload = f.kick = f.dash = 0
  f.flip = { side, age: 0, flight: 0, landed: -1, hit: false, heading: f.a }
}
// The jump uses the same integration and solid-ground tests as a normal
// jump. Choose launch velocity to cover a full turn under local gravity,
// including the half-step of the semi-implicit Euler update.
export function stepFlip(f, dt, gravity, takeoff, kick) {
  const move = f.flip
  if (!move) return
  move.age += dt
  if (move.landed >= 0) {
    move.landed += dt
    if (move.landed >= landingTime - 1e-7) f.flip = null
    return
  }
  if (move.age < crouchTime - 1e-7) {
    if (!f.on) interrupt(f)
    return
  }
  if (move.flight === 0) {
    f.vy = 0.5 * gravity * (airTime + dt)
    f.on = false
    takeoff()
  } else if (f.on) {
    move.landed = 0
    return
  }
  move.flight += dt
  // The leading foot travels out first, then sweeps upward. Check again
  // over the arc for someone stepping in, but spend the impulse only once.
  if (!move.hit && move.flight >= 0.09 && move.flight <= 0.204) move.hit = kick(move)
}
export function flipSpeed(f) {
  const m = f.flip
  if (!m || !m.flight || m.landed >= 0) return 0
  return (m.hit ? 0.26 : 1.52) * Math.max(0, 1 - (m.flight / airTime) ** 2)
}
// Keep the strike on the forward side of the actual kick. A prone animal
// can be caught low early in the arc, but never high behind the attacker.
export function inKickArc(f, other, reach) {
  const { heading, flight, side } = f.flip
  const dx = other.x - f.x,
    dz = other.z - f.z
  const ahead = dx * Math.sin(heading) + dz * Math.cos(heading)
  const lateral = dx * Math.cos(heading) - dz * Math.sin(heading)
  const height = f.y - (other.y || 0)
  return (
    ahead > 0 &&
    Math.abs(lateral - side * 0.18) < 1.04 &&
    Math.hypot(dx, dz) <= reach - 0.34 * Math.max(0, 1 - (flight - 0.09) / 0.055) &&
    height < (other.tumble ? 1.18 : 1.91) &&
    height > -0.7
  )
}

// Constant-velocity middle, soft launch and an early opening for the landing.
// Integrating this angular profile yields exactly one full turn.
export function flipAngle(time) {
  const u = Math.max(0, Math.min(1, time / airTime))
  const inRamp = 0.136,
    outRamp = 0.235
  const area = 1 - (inRamp + outRamp) * 0.5
  const d =
    u < inRamp
      ? (u * u) / (2 * inRamp)
      : u > 1 - outRamp
        ? area - (1 - u) ** 2 / (2 * outRamp)
        : u - inRamp * 0.5
  return (-2 * Math.PI * d) / area
}
