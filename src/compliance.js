// SI units, one invocation per physics tick. The controller spends a finite
// impulse at the two central bodies. It never writes a world-space pose.
import { Vector3, MathUtils } from 'three'
const { clamp, smoothstep } = MathUtils
const { exp, min, max, hypot } = Math
const tmp = new Vector3()
const impulse = new Vector3()
const delta = new Vector3()
const gravity = 23.85

export class SupportDrive {
  constructor(p) {
    this.mass = p.list.reduce((s, b) => s + b.mass, 0)
    this.reset(p)
  }
  reset(p) {
    this.grounded = !!p.f.on
    this.yield = this.bank = this.shock = this.inhibit = 0
    this.age = this.delay = this.wrist = 0
    this.feed = 1
    this.landing = 0
    this.motion = 0
    this.incoming = this.reboundTime = 0
    this.contactSpeed = 0
  }
  soften(value, duration) {
    if (value < this.yield * 0.8) return
    this.shock = this.yield = max(this.yield, min(0.97, value))
    this.age = 0
    this.delay = duration
  }
  // On a free limb an impulse is felt through the joints. Only a sudden
  // change in the velocity of the whole character gets a mass-weighted kick.
  boost(p, dv) {
    dv.clampLength(0, 14)
    for (const part of p.list) part.rb.applyImpulse(impulse.copy(dv).multiplyScalar(part.mass), true)
  }
  hit(p, e) {
    const f = p.f
    if (e.type === 'floor') {
      this.landing = max(this.landing, clamp((e.strength - 1.6) / 8, 0, 1))
      return
    }
    if (f.by || f.tumble || f.grip) return
    if (e.type === 'recoil') {
      this.wrist = min(1, e.strength * 0.55)
      return
    }
    if (!['punch', 'kick', 'hammer', 'wall', 'obstacle', 'ball', 'body', 'shock'].includes(e.type)) return
    const contactHeight = clamp((e.y - f.y) / p.size, 0.2, 2.46)
    // In the plaza the static Rapier collider already stops the incoming
    // body. Absorb that compression without powering down the stance for
    // the entire slide or applying the rebound a second time.
    if (p.plaza && e.type === 'wall') {
      this.soften(0.09 + 0.31 * smoothstep(e.strength, 1.3, 9), 0.033)
      this.inhibit = 0.14
      return
    }
    const level = smoothstep(e.strength, 2.25, 6.38)
    const low = smoothstep(contactHeight, 0.43, 1.98)
    this.soften(0.21 + 0.72 * level + 0.07 * low, 0.043 + 0.189 * level)
    this.inhibit = 0.119
    const launched = ['punch', 'kick', 'hammer', 'obstacle', 'shock'].includes(e.type)
    if (launched) {
      delta.set(f.vx, f.vy, f.vz).sub(p.momentum)
      // Plaza visitors take short steps and return to their patrol.
      // Their game velocity is already filtered, unlike a match launch.
      const free = p.plaza ? 0.36 : 0.83
      delta.x *= free
      delta.z *= free
      delta.y *= 0.93
      this.boost(p, delta)
    }
    // A force couple around the hip lets a high contact rotate through a
    // larger arc than a low sweep without creating any linear momentum.
    const couple = e.strength * (0.17 + 0.91 * low) * (0.32 + 0.91 * level)
    impulse.set(e.nx, 0, e.nz).multiplyScalar(couple * p.size)
    p.bodies.Face.rb.applyImpulse(impulse, true)
    p.bodies.Pelvis.rb.applyImpulse(impulse.negate(), true)
    const lever = (e.x - f.x) * e.nz - (e.z - f.z) * e.nx
    impulse
      .set(e.nz * 0.55, -clamp(lever, -0.6, 0.6), -e.nx * 0.55)
      .multiplyScalar((0.08 + 0.26 * level) * e.strength * p.size)
    p.bodies.Tummy.rb.applyTorqueImpulse(impulse, true)
  }
  update(p, dt) {
    const f = p.f
    this.age += dt
    this.wrist *= exp(-dt * 12)
    this.inhibit = max(0, this.inhibit - dt)
    this.landing *= exp(-dt * 14)
    this.reboundTime = max(0, this.reboundTime - dt)
    this.incoming = p.momentum.y
    this.contactSpeed = 0
    this.yield = this.shock * (1 - smoothstep(this.age - this.delay, 0, 0.18 + 0.2 * this.shock))
    this.bank *= exp(-dt * 9)
    const rate = clamp(p.goal.inertia.turn * 2.6, -1, 1)
    const demand = Math.abs(rate) * 0.63 + min(1, hypot(p.vel.x, p.vel.z) / 6.5) * 0.47
    this.motion += (min(1, demand) - this.motion) * (1 - exp(-dt * 12))
    if (this.grounded && !f.on && f.vy > 5.7 && !f.by && !f.tumble && !f.stun && !this.inhibit) {
      // Fire once, on the same tick as the take-off. The limbs then coast.
      this.boost(p, delta.set(0, f.vy - p.momentum.y, 0))
    }
    this.grounded = !!f.on
    // Smaller directional stiffness in flight. Re-engage the postural
    // muscles progressively as the incoming energy is absorbed.
    this.feed = (1 - this.yield) * (1 - 0.19 * this.landing) * (1 - 0.13 * this.bank)
  }
  // Rapier has already transferred momentum. Relax the balance motors on
  // the *next* step, once per collision, instead of echoing the hit.
  pressure(p, b, ny, velocity) {
    if (p.f.by || p.f.tumble || this.inhibit || Math.abs(ny) > 0.68) return
    const size = b.mass > 1 ? 1 : 0.47
    this.contactSpeed = max(this.contactSpeed, size * velocity)
  }
  finish(p) {
    const f = p.f
    if (this.contactSpeed > 2.35) {
      const drive = smoothstep(this.contactSpeed, 2.35, 9)
      this.bank = drive
      this.soften(0.12 + 0.45 * drive, 0.035 + 0.078 * drive)
      this.inhibit = 0.142
    }
    // Return a bounded fraction of vertical energy only when a falling
    // character has really loaded a solid support, once per compression.
    if (
      !f.tumble ||
      f.tumble.phase === 'rise' ||
      !p.support.contact ||
      this.reboundTime ||
      this.incoming >= -2.75
    )
      return
    const approach = -this.incoming
    const release = min(
      0.25 * approach,
      (p.support.impulse / this.mass) * 0.38,
      0.247 * approach - p.momentum.y
    )
    if (p.support.impulse < 0.54 * this.mass) return
    // The manifold can have returned the entire allowance already (e.g.
    // a rolling head contact). Consume this compression once, including
    // that case, or a second contact can spend the same energy again.
    this.reboundTime = 0.157
    if (release > 0.025) this.boost(p, delta.set(0, release, 0))
  }
  // The shoulder pulls the forearm towards a moving contact. Project the
  // last quarter of the arm along the reach and constrain work per tick.
  swing(p, dt) {
    const f = p.f,
      a = f.palm
    if (!f.punch || !a || a.side !== f.hand || f.by || f.tumble || f.held) return
    const u = 1 - f.punch,
      s = f.hand
    // Draw the counterweight back into the guard. On repeated taps it
    // becomes the next striking arm, with its existing angular velocity.
    const reset = smoothstep(u, 0.646, 0.827) * (1 - smoothstep(u, 0.887, 1))
    if (reset > 0) {
      const other = p.bodies['Elbow' + -s]
      const target = tmp
        .set(-s * 0.599, -0.124, 0.349)
        .multiplyScalar(p.size)
        .applyQuaternion(p.yaw)
        .add(p.bodies.Tummy.p)
      impulse.copy(target).sub(other.p).multiplyScalar(17).add(p.vel).sub(other.v).clampLength(0, 9)
      other.rb.applyImpulse(impulse.multiplyScalar(reset * dt * other.mass * 42), true)
    }
    const pull = smoothstep(u, 0.208, 0.331) * (1 - smoothstep(u, 0.524, 0.653))
    if (!pull) return
    const chest = p.bodies.Tummy,
      hip = p.bodies.Pelvis
    const elbow = p.bodies['Elbow' + s],
      shoulder = p.bodies['Arm' + s]
    const gain = pull * this.feed * (1 - 0.71 * this.wrist)
    // Generate yaw by driving the loaded side forward. The opposite
    // forearm and hip counterturn; let joint limits and contact stop it.
    const thrust = smoothstep(u, 0.159, 0.297) * (1 - smoothstep(u, 0.419, 0.521))
    const torque = s * gain * thrust * p.size * p.size * dt
    chest.rb.applyTorqueImpulse(impulse.set(0, -torque * 66, 0), true)
    hip.rb.applyTorqueImpulse(impulse.set(0, torque * 16, 0), true)
    const socket = tmp.copy(shoulder.socket).applyQuaternion(chest.q).add(chest.p)
    delta.set(a.px, a.py, a.pz).sub(socket)
    const span = delta.length() / p.size
    delta.normalize()
    const travel = clamp(span - 0.22, 0.28, 0.846) * p.size
    impulse.copy(delta).multiplyScalar(travel).add(socket).sub(elbow.p)
    const rate = p.plaza ? 34.6 : 29.2
    impulse
      .multiplyScalar(rate)
      .add(p.vel)
      .sub(elbow.v)
      .clampLength(0, 11.45 * p.size)
    impulse.multiplyScalar(dt * elbow.mass * gain * 84)
    elbow.rb.applyImpulse(impulse, true)
    // Step into a receding target by accelerating the trunk; no stretching.
    chest.rb.applyImpulse(
      impulse.copy(delta).multiplyScalar(dt * thrust * gain * clamp(span - 0.92, 0, 0.6) * 177),
      true
    )
  }
  steer(p, dt) {
    const f = p.f
    if (f.by || f.tumble) return
    this.swing(p, dt)
    const body = p.bodies.Tummy,
      hip = p.bodies.Pelvis
    const airborne = !f.on
    const accel = airborne ? 6.4 : 15.7
    const power = clamp(this.feed, 0.06, 1)
    // Use the measured trunk velocity, not the velocity of an individual
    // swinging arm. A small drift term keeps crossings of gameplay edges
    // aligned without pulling every body to its animation target.
    delta.copy(body.aim).sub(body.p).multiplyScalar(0.52).addScaledVector(tmp.copy(hip.aim).sub(hip.p), 0.48)
    const dy = delta.y
    delta.y = 0
    const d = delta.length()
    delta.clampLength(0, 0.68 * p.size)
    const capture = smoothstep(d, 0.19 * p.size, 0.79 * p.size)
    const servo = (airborne ? 42 : 107) + capture * 130
    const speed = tmp.copy(p.vel).sub(p.momentum)
    speed.y = 0
    speed.multiplyScalar(accel)
    impulse.copy(delta).multiplyScalar(servo).add(speed)
    impulse.clampLength(0, airborne ? 45 : f.dash ? 152 : 87).multiplyScalar(dt * this.mass * power)
    const midY = 0.52 * body.v.y + 0.48 * hip.v.y
    // Compliant support. Leave the first rebound to the contact solver.
    const freq = airborne ? 10.8 : 21.4
    const vy = airborne ? f.vy : 0
    const support = dy * freq * freq + (vy - midY) * freq * (airborne ? 1.14 : 1.02)
    const lift = airborne ? 0 : gravity * power
    impulse.y = (clamp(support, -64, 86) * power * (1 - 0.7 * this.landing) + lift) * this.mass * dt
    // Ground thrust starts low, the sternum and the head lag into the turn.
    const braking = clamp(-(impulse.x * p.momentum.x + impulse.z * p.momentum.z) / (this.mass * 1.5), 0, 1)
    const share = f.grip?.lift ? 0.48 : airborne ? 0.59 : 0.59 + 0.107 * this.motion - 0.509 * braking
    body.rb.applyImpulse(tmp.copy(impulse).multiplyScalar(share), true)
    hip.rb.applyImpulse(impulse.multiplyScalar(1 - share), true)
  }
}
