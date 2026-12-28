import { flipAngle } from './combo.js'
import { pets } from './pets.js'
import { deckHeight } from './town.js'
import * as T from 'three'
import { placeLeg } from './leg.js'
import { PoseClock } from './display.js'
import { SupportDrive } from './compliance.js'
import R from '@dimforge/rapier3d-compat'
import { animate, lift, meet } from './motion.js'
import { reach } from './limbs.js'
import { massByPet, recovery } from './impact.js'

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const quat = () => new T.Quaternion()
const up = vec(0, 1, 0),
  point = vec(),
  force = vec(),
  speed = vec(),
  tmp = vec(),
  temp = vec()
const rot = quat(),
  turn = quat(),
  desired = quat(),
  ang = new T.Euler(0, 0, 0, 'XYZ')
const sides = [-1, 1]
const { abs, sin, cos, max, min, atan2, PI } = Math
const clamp = T.MathUtils.clamp
const step = T.MathUtils.smoothstep
const axes = [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]

// Animation driver independent of rendering. A 90Hz step only evaluates
// a few transforms, never the vertex arrays or wardrobe.
function goalRig(id) {
  const parts = {},
    pivot = new T.Object3D()
  const joint = (key, x = 0, y = 0, z = 0) => {
    const node = new T.Object3D()
    node.position.set(x, y, z)
    parts[key] = node
  }
  for (const name of ['Face', 'Eyes', 'Lids', 'Tail', 'Pelvis', 'Waist', 'Chest']) joint(name)
  for (const s of sides) {
    joint('Arm' + s, s * (id === 2 ? 0.617 : 0.593), 1.514)
    joint('Elbow' + s, 0, -0.52)
    joint('Paw' + s, 0, -0.486)
    joint('Leg' + s, s * 0.32, 0.577)
  }
  return { parts, id, pivot, classic: true }
}

// The bind table has centres, joint positions and radii in game units.
// Densities give the cranial and pelvic volumes most of the inertia.
// Each entry also has joint frequency, damping ratio and torque ceiling.
function specs(id) {
  const shoulder = id === 2 ? 0.617 : 0.593
  const parts = [
    ['Tummy', '', [0, 1.38, 0], null, 0.558, 0, 2.23, 29, 0.83, 120, null],
    [
      'Pelvis',
      'Tummy',
      [0, 0.805, 0],
      [0, 1.085, 0],
      id === 2 ? 0.614 : 0.596,
      0,
      2.41,
      28,
      0.87,
      85,
      [0.34, 0.46, 0.35],
    ],
    [
      'Face',
      'Tummy',
      [0, 2.304, 0.04],
      [0, 1.837, 0.038],
      pets[id].radius,
      0,
      pets[id].headMass,
      18,
      0.71,
      52,
      [0.651, 0.807, 0.592],
    ],
  ]
  for (const s of sides) {
    parts.push([
      'Arm' + s,
      'Tummy',
      [s * shoulder, 1.368, 0],
      [s * shoulder, 1.628, 0],
      0.218,
      0.108,
      0.461,
      29,
      0.74,
      27,
      [2.44, 1.06, 1.5],
    ])
    parts.push([
      'Elbow' + s,
      'Arm' + s,
      [s * shoulder, 0.859, 0],
      [s * shoulder, 1.108, 0],
      0.232,
      0.143,
      0.445,
      25,
      0.736,
      21,
      [1.95, 1.42, 1.55],
    ])
    parts.push([
      'Leg' + s,
      'Pelvis',
      [s * 0.32, 0.318, 0.032],
      [s * 0.32, 0.676, 0],
      0.249,
      0.067,
      0.521,
      31,
      0.85,
      40,
      [1.74, 0.703, 0.84],
    ])
  }
  return parts
}
function link(world, parent, b, scale) {
  const a = b.anchor.clone().sub(parent.center).multiplyScalar(scale)
  const c = b.anchor.clone().sub(b.center).multiplyScalar(scale)
  b.socket = a
  b.pin = c
  const joint = world.createImpulseJoint(R.JointData.spherical(a, c), parent.rb, b.rb, true)
  joint.setContactsEnabled(false)
  for (let i = 0; i < 3; i++) {
    const axis = axes[i],
      limit = b.limit[i]
    // Rapier 0.21 exposes spherical travel limits through its raw set.
    world.impulseJoints.raw.jointSetLimits(joint.handle, axis, -limit, limit)
    world.impulseJoints.raw.jointConfigureMotorModel(joint.handle, axis, R.MotorModel.AccelerationBased)
    world.impulseJoints.raw.jointSetMotorMaxForce(joint.handle, axis, b.torque)
  }
  b.motors = world.impulseJoints.raw
  return joint
}
function orient(q, frame, out) {
  return out.copy(frame).invert().multiply(q)
}
function bounded(q, maxAngle) {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w)
  const sine = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z)
  if (sine > Math.sin(maxAngle * 0.5)) {
    const s = Math.sin(maxAngle * 0.5) / sine
    q.set(q.x * s, q.y * s, q.z * s, Math.cos(maxAngle * 0.5))
  }
  return q
}
function servo(b, drive, loose, dt, running) {
  const motor = b.joint
  if (!motor) return
  ang.setFromQuaternion(b.goal, 'XYZ')
  // Long alternating sweeps load the forearm through the shoulder.
  // Increase the tracking bandwidth while striding, with a finite torque
  // budget. Impacts, carrying, strikes and flight use the free-arm drive.
  const gain = running * (b.name.startsWith('Arm') ? 1.81 : 1.34)
  const freq = b.freq * drive * (1 + gain)
  const damp = 2 * (b.damping + 0.242 * running) * freq + loose
  const weight = 1 - Math.exp(-dt * 31)
  for (let k = 0; k < 3; k++) {
    const value = clamp(k === 0 ? ang.x : k === 1 ? ang.y : ang.z, -b.limit[k] + 0.022, b.limit[k] - 0.022)
    const axis = axes[k]
    const change = value - b.old[k]
    const lead = clamp(Math.abs(change) > PI ? 0 : change / dt, -11, 11)
    b.old[k] += weight * (value - b.old[k])
    if (running !== b.lastRun)
      b.motors.jointSetMotorMaxForce(motor.handle, axis, b.torque * (1 + 1.62 * running))
    b.motors.jointConfigureMotor(motor.handle, axis, value, lead * 0.325 * drive, freq * freq, damp)
  }
  b.lastRun = running
}
function positionMotor(b, aim, vel, freq, weight, dt, cap) {
  const p = b.p,
    v = b.v
  force
    .copy(aim)
    .sub(p)
    .multiplyScalar(freq * freq)
    .addScaledVector(tmp.copy(vel).sub(v), 1.66 * freq)
  force.clampLength(0, cap).multiplyScalar(weight)
  force.y += 23.85 * weight
  b.rb.applyImpulse(force.multiplyScalar(dt * b.mass), true)
}
// Stabilising couple around a weighted trunk. External forces act through
// real lever arms rather than being mapped to a stored hit angle.
function balanceTorque(b, aim, gain, dt) {
  if (gain <= 0) return
  rot.copy(b.q).invert().premultiply(aim)
  if (rot.w < 0) rot.set(-rot.x, -rot.y, -rot.z, -rot.w)
  const error = force.set(rot.x, rot.y, rot.z)
  speed.copy(b.rb.angvel())
  error
    .multiplyScalar(2 * 334)
    .addScaledVector(speed, -25)
    .clampLength(0, 118)
  b.rb.applyTorqueImpulse(error.multiplyScalar(b.mass * 0.194 * dt * gain), true)
}
const turnSpeed = vec(),
  turnVelocity = vec()
const residual = vec(),
  invStep = quat(),
  sideAxis = vec(1, 0, 0)
export class Puppet {
  constructor(world, f, id, size, group) {
    this.id = id
    this.size = size
    this.f = f
    f.mass = massByPet[id]
    this.world = world
    this.goal = goalRig(id)
    this.heading = f.a || 0
    this.yaw = quat().setFromAxisAngle(up, this.heading)
    this.angular = vec()
    this.support = {
      speed: 0,
      spin: 0,
      front: 0,
      side: 0,
      up: 1,
      contact: false,
      impulse: 0,
      paws: 0,
      stacked: false,
    }
    this.aimRise = quat()
    this.momentum = vec()
    this.carryRotation = quat()
    this.senses = { sequence: 0, energy: new Float32Array(8), kickX: 0, kickZ: 0 }
    this.bodies = {}
    this.list = []
    this.base = vec(f.x, f.y, f.z)
    this.origin = this.base.clone()
    this.previous = this.base.clone()
    this.vel = vec()
    this.feet = [
      { pin: vec(), target: vec(), from: vec(), path: vec(), weight: 0, blend: 0 },
      { pin: vec(), target: vec(), from: vec(), path: vec(), weight: 0, blend: 0 },
    ]
    this.alpha = 1
    this.display = new PoseClock(f)
    this.renderYaw = quat()
    this.gain = 1
    this.loose = 0
    this.active = true
    this.carryAxis = vec()
    for (const [name, parent, center, anchor, r, l, m, freq, damping, torque, limit] of specs(id)) {
      const mass = m * f.mass
      const c = vec(...center)
      const p = c.clone().multiplyScalar(size).applyQuaternion(this.yaw).add(this.base)
      const desc = R.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setRotation(this.yaw)
        .setLinearDamping(0.18)
        .setAngularDamping(parent ? 1.18 : 0.91)
        .setCcdEnabled(!parent || name === 'Face' || name.startsWith('Elbow'))
        .setCanSleep(false)
      const rb = world.createRigidBody(desc)
      const cd = l ? R.ColliderDesc.capsule(l * size, r * size) : R.ColliderDesc.ball(r * size)
      cd.setMass(mass)
        .setFriction(name.startsWith('Leg') ? 0.31 : 0.271)
        .setRestitution(name === 'Face' ? 0.235 : parent ? 0.198 : 0.251)
        .setCollisionGroups(group)
      const collider = world.createCollider(cd, rb)
      const b = {
        name,
        center: c,
        anchor: anchor ? vec(...anchor) : null,
        p,
        prev: p.clone(),
        q: this.yaw.clone(),
        oldQ: this.yaw.clone(),
        v: vec(),
        goal: quat(),
        worldGoal: quat(),
        aim: p.clone(),
        mass,
        limit,
        rb,
        collider,
        freq,
        damping,
        torque,
        old: [0, 0, 0],
        parent: this.bodies[parent],
        r: r * size,
      }
      if (parent) b.joint = link(world, b.parent, b, size)
      this.bodies[name] = b
      this.list.push(b)
    }
    // The same rigid bodies carry light secondary shapes where a single
    // sphere cannot protect the bill, ears, toe cap and tail on a roll.
    // They touch scenery only, so a soft ear cannot block a punch.
    this.supports = []
    const support = (key, x, y, z, r) => {
      const b = this.bodies[key]
      const cd = R.ColliderDesc.ball(r * size)
        .setMass(0)
        .setTranslation(x * size, y * size, z * size)
        .setCollisionGroups((group & 0xffff0000) | 16)
        .setRestitution(0.135)
        .setFriction(key.startsWith('Leg') ? 0.167 : 0.28)
      const collider = world.createCollider(cd, b.rb)
      this.supports.push({ collider, b })
      return collider
    }
    this.hatSupport = support('Face', 0, 0.792, -0.056, 0.36)
    support('Face', 0, id === 10 ? -0.206 : -0.057, pets[id].snout, 0.203)
    if (id === 10) support('Face', 0, -0.18, 1.413, 0.19)
    support('Pelvis', 0, 0.139, id === 0 ? -0.739 : -0.638, 0.196)
    for (const s of sides) {
      if (pets[id].earX) support('Face', s * pets[id].earX, pets[id].earY, -0.076, 0.191)
      support('Elbow' + s, s * 0.052, -0.242, 0.024, 0.228)
      this.feet[s === 1 ? 1 : 0].sole = support('Leg' + s, s * 0.036, -0.108, 0.221, 0.197)
    }
    this.drive = new SupportDrive(this)
    f.rigContacts = this.list.map((b) => ({ name: b.name, r: b.r, x: b.p.x, y: b.p.y, z: b.p.z }))
    f.physical = this
  }

  reset(f) {
    this.heading = f.a || 0
    this.yaw.setFromAxisAngle(up, this.heading)
    this.base.set(f.x, f.y, f.z)
    this.previous.copy(this.base)
    this.origin.copy(this.base)
    this.drive.reset(this)
    this.goal.inertia = null
    this.display.valid = false
    this.loose = 0
    this.support.contact = false
    this.carryRotation = quat()
    this.goal.guard = 0
    for (const b of this.list) {
      b.p.copy(b.center).multiplyScalar(this.size).applyQuaternion(this.yaw).add(this.base)
      b.rb.setTranslation(b.p, true)
      b.rb.setLinvel(b.v.set(0, 0, 0), true)
      b.rb.setAngvel(b.v, true)
      b.rb.setRotation(this.yaw, true)
      b.old.fill(0)
      b.prev.copy(b.p)
      b.q.copy(this.yaw)
      b.oldQ.copy(this.yaw)
    }
    for (const state of this.feet) {
      state.oldLevel = state.level = state.oldBlend = state.blend = state.weight = 0
      state.fixed = false
    }
  }
  event(e) {
    const sense = this.senses
    const f = this.f
    const x = e.nx * cos(this.heading) - e.nz * sin(this.heading)
    const z = e.nx * sin(this.heading) + e.nz * cos(this.heading)
    const y = (e.y - f.y) / this.size
    const face = e.part ? e.part === 'Face' : y > 1.78
    const limb = e.part || (face ? 'Face' : y > 1 ? 'Tummy' : 'Pelvis')
    const b = this.bodies[limb] || this.bodies.Tummy
    const slot =
      e.type === 'floor'
        ? 7
        : face
          ? z > 0.42
            ? 6
            : x > 0
              ? 4
              : 5
          : abs(x) > abs(z)
            ? x > 0
              ? 2
              : 3
            : z > 0
              ? 1
              : 0
    sense.energy[slot] = min(1, sense.energy[slot] + e.strength * 0.106)
    sense.kickX += x * e.strength
    sense.kickZ += z * e.strength
    this.drive.hit(this, e)
    if (e.type === 'floor') return
    if (this.plaza && e.type === 'wall') {
      // The normal impulse already comes from the solid Rapier surface.
      this.loose = max(this.loose, min(0.52, e.strength * 0.063))
      return
    }
    this.loose = max(this.loose, min(1, e.strength * 0.111))
    // Push at the world contact, clamped to the collider support radius.
    point
      .set(e.x, e.y, e.z)
      .sub(b.p)
      .clampLength(0, b.r + 0.04)
      .add(b.p)
    const fling = f.tumble && f.tumble.age < 0.023 && e.type !== 'recoil'
    const mag = min(e.strength, 12)
    if (fling) {
      // Distribute the translational portion by mass, leaving the angular
      // part to the struck body, the joints and physical contacts.
      // The drive observes the trunk for steering. On a body check the
      // swinging arms and trailing feet also contribute real momentum.
      if (e.type === 'body') {
        tmp.set(0, 0, 0)
        for (const part of this.list) tmp.addScaledVector(part.v, part.mass)
        tmp.divideScalar(this.drive.mass)
      } else tmp.copy(this.momentum)
      const dv = force.set(f.vx, f.vy, f.vz).sub(tmp).clampLength(0, 14)
      for (const part of this.list) {
        part.rb.applyImpulse(
          temp.copy(dv).multiplyScalar(part.mass * (e.type === 'body' ? 0.967 : 0.82)),
          true
        )
      }
    }
    const impulse =
      mag *
      (fling ? (e.type === 'body' ? 1.62 : 1.48) : e.type === 'recoil' ? 1.18 : 0.73) *
      min(1, b.mass / 0.98)
    force.set(e.nx, e.ny, e.nz).multiplyScalar(impulse)
    b.rb.applyImpulseAtPoint(force, point, true)
    if (!fling && (e.type === 'punch' || e.type === 'hammer' || e.type === 'kick')) {
      // An eccentric contact deflects the neck before the pelvis yields.
      // This pair contributes angular impulse only, with no extra damage.
      force.set(e.nx, 0, e.nz).multiplyScalar(mag * (0.19 + 0.31 * step(y, 0.82, 2.18)))
      this.bodies.Face.rb.applyImpulse(force, true)
      this.bodies.Pelvis.rb.applyImpulse(force.negate(), true)
    }
    if (fling) {
      // A sweep of the feet when the centre of support disappears.
      // Opposing impulses give spin with no extra linear momentum.
      const sign = e.type === 'throw' ? -1 : 1
      const leverage = clamp((point.y - this.bodies.Pelvis.p.y) / this.size, -0.89, 1.48)
      const spin = clamp((point.x - b.p.x) * e.nz - (point.z - b.p.z) * e.nx, -0.43, 0.43)
      force
        .set(e.nx + spin * e.nz * 0.39, 0, e.nz - spin * e.nx * 0.39)
        .multiplyScalar(
          sign *
            mag *
            ((e.type === 'body' ? 0.881 : 0.383) + 0.369 * leverage + 0.58 * step(leverage, 0.986, 1.45))
        )
      this.bodies.Face.rb.applyImpulse(force, true)
      this.bodies.Pelvis.rb.applyImpulse(force.negate(), true)
      // The loose ends initially lag the launch. Preserve COM momentum.
      for (const s of sides) {
        const tip = this.bodies['Elbow' + s]
        force
          .set(e.nx * 0.069 + s * e.nz * 0.073, -0.055, e.nz * 0.069 - s * e.nx * 0.073)
          .multiplyScalar(-mag)
        tip.rb.applyImpulse(force, true)
        this.bodies.Tummy.rb.applyImpulse(force.negate(), true)
      }
    }
  }

  prepare(f, t, dt, classic) {
    this.f = f
    f.physical = this
    if (Math.hypot(f.x - this.base.x, f.z - this.base.z) > 2.4 || Math.abs(f.y - this.base.y) > 2.12)
      this.reset(f)
    this.origin.copy(this.base)
    this.base.set(f.x, f.y, f.z)
    this.vel
      .copy(this.base)
      .sub(this.origin)
      .multiplyScalar(1 / dt)
      .clampLength(0, 16)
    const yawDelta = atan2(sin(f.a - this.heading), cos(f.a - this.heading))
    const turnCap = f.punch && f.palm ? 32.6 : 12.9
    const yawStep = yawDelta * (1 - Math.exp(-(f.punch && f.palm ? 39 : 16.7) * dt))
    this.heading += clamp(yawStep, -turnCap * dt, turnCap * dt)
    this.display.capture(f, this.heading)
    this.yaw.setFromAxisAngle(up, this.heading)
    const m = this.goal,
      P = m.parts
    if (this.classic !== classic) {
      this.classic = classic
      for (const foot of this.feet) foot.sole.setEnabled(classic)
    }
    m.classic = classic
    animate(m, f, t, dt, this.heading, 0, false)
    const sense = this.senses
    // Keep energies until the display has consumed them at least once.
    if (sense.read || sense.sequence - (sense.consumed || 0) >= 10) {
      sense.consumed = sense.sequence
      sense.energy.fill(0)
      sense.kickX = sense.kickZ = 0
      sense.read = false
    }
    sense.sequence++
    this.loose *= Math.exp(-dt * 6.12)
    for (const e of f.contacts || []) this.event(e)
    this.drive.update(this, dt)
    if (f.grip) this.gripIK(m)
    else meet(m, f, this.base, this.heading, this.size)
    const standing = recovery(f)
    const fall = f.tumble,
      rise = fall?.progress || 0
    const free = fall ? 1 - step(rise, 0.66, 1) : 0
    const limp = f.by ? m.inertia.carry : free
    // Muscle recruitment and render authority are separate. Continue
    // displaying the solved pose while the paws and pelvis take the load.
    const pushing = step(rise, 0.094, 0.514)
    const support = fall?.phase === 'rise' ? 0.13 * pushing + 0.87 * step(rise, 0.216, 0.829) : standing
    const driven = !fall && !f.by
    this.gain = support * (f.by ? 0.068 : driven ? this.drive.feed : 1)

    if (fall?.start) {
      // Roll over the lower shoulder, then unfold around the support side.
      const curl = sin(PI * rise)
      const back = fall.pose === 'back'
      const roll = fall.hand * (back ? 0.87 : fall.pose === 'front' ? 0.23 : 0.44) * curl
      this.aimRise.multiplyQuaternions(this.yaw, m.pivot.quaternion)
      this.aimRise.multiply(rot.setFromAxisAngle(temp.set(0, 0, 1), roll))
      this.aimRise.slerp(fall.start, 1 - step(rise, 0, 0.823))
    }
    this.limp = limp
    if (f.by) {
      // Separate the pelvis and ribs across the lifter's arms. The neck
      // and legs receive no such support, so hang and swing under gravity.
      const u = f.by.grip?.lift || 0
      const a = f.by.physical?.heading ?? f.by.a
      this.carryAxis.set(-cos(a) * sin(1.321 * u), cos(1.321 * u), sin(a) * sin(1.321 * u))
      this.carryRotation.setFromUnitVectors(up, this.carryAxis).multiply(this.yaw)
    }
    const punch = !!(f.punch || f.held || f.kick || f.toss || f.flip || f.dance)
    const turnTime = f.flip?.flight || 0
    const omega = turnTime ? (flipAngle(turnTime) - flipAngle(turnTime - dt)) / dt : 0
    const damp = 1 - (f.reaction?.amount && !fall ? 0.64 : 0.46) * this.loose
    const controller = this.gain * damp
    const righting = fall?.start ? step(rise, 0, 0.423) : standing
    const gripShift = f.grip ? (f.grip.lift * 0.032 + 0.051 * f.grip.tension) * f.grip.load : 0
    const settling =
      fall &&
      !fall.start &&
      (this.support.contact || (this.support.stacked && fall.age > 1.5)) &&
      fall.grounded > 0.118
    const stuck = settling && fall.age > 2.9
    const cushion = settling ? step(fall.grounded, 0.147, 0.674) : 0
    for (const b of this.list) {
      const name = b.name
      const arm = name.startsWith('Arm') || name.startsWith('Elbow')
      const leg = name.startsWith('Leg')
      const spine = name === 'Tummy' || name === 'Pelvis'
      if (!b.parent) {
        b.goal.copy(m.pivot.quaternion)
        b.worldGoal.multiplyQuaternions(this.yaw, b.goal)
        if (fall?.start) b.worldGoal.copy(this.aimRise)
        b.aim.copy(b.center).y -= 1
        b.aim
          .multiply(m.pivot.scale)
          .applyQuaternion(m.pivot.quaternion)
          .add(m.pivot.position)
          .multiplyScalar(this.size)
          .applyQuaternion(this.yaw)
          .add(this.base)
        if (gripShift)
          b.aim.addScaledVector(temp.set(sin(this.heading), 0, cos(this.heading)), -gripShift * this.size)
        if (fall?.start) {
          const push = sin(PI * rise)
          b.aim.y -= (0.15 + 0.075 * Number(fall.pose === 'front')) * push * this.size
          b.aim.addScaledVector(
            temp.set(cos(this.heading), 0, -sin(this.heading)),
            0.166 * fall.hand * push * this.size
          )
        }
      } else {
        b.goal.copy(P[name].quaternion)
        if (leg && !fall) b.goal.premultiply(rot.copy(P.Pelvis.quaternion).invert())
        b.worldGoal.multiplyQuaternions(b.parent.worldGoal, b.goal)
        b.aim
          .copy(b.socket)
          .applyQuaternion(b.parent.worldGoal)
          .add(b.parent.aim)
          .sub(point.copy(b.pin).applyQuaternion(b.worldGoal))
        if (leg) {
          const s = name.endsWith('-1') ? -1 : 1
          const pole = this.feet[s < 0 ? 0 : 1]
          this.plant(pole, s, dt, m)
          b.aim.lerp(pole.target, pole.weight * 0.87)
        }
      }
      if (fall?.start && name.startsWith('Elbow')) {
        const hand = name.endsWith('-1') ? -1 : 1
        const press =
          step(rise, 0.044, 0.321) * (1 - step(rise, 0.45, 0.716)) * (hand === fall.hand ? 1 : 0.64)
        // Keep the bracing wrist close to its current patch of deck.
        if (!b.planted || b.lastRise !== fall) {
          b.planted = b.p.clone()
          b.planted.y = this.base.y + 0.252 * this.size
          b.lastRise = fall
        }
        point
          .copy(b.planted)
          .sub(this.base)
          .clampLength(0.18, 1.17 * this.size)
          .add(this.base)
        b.aim.lerp(point, press)
      }
      let motorGain = f.by
        ? spine
          ? 0.39
          : arm
            ? 0.129
            : 0.238
        : fall
          ? 0.037 + (arm ? 0.81 : leg ? 0.61 : 0.67) * righting + 0.3 * controller
          : (0.067 + 0.933 * controller) * (punch && arm ? 1.49 : 1)
      if (driven) {
        // Permit axis lag under a steering load. Reach and grip still require
        // a firmer shoulder, while the free arm is a passive counterweight.
        const striking = arm && f.punch && name.endsWith('-1') === f.hand < 0
        const supportLeg = leg && this.feet[name === 'Leg1' ? 1 : 0].fixed
        const muscle = arm
          ? f.grip || striking
            ? 1.37
            : f.held
              ? 1.14
              : 0.89
          : name === 'Face'
            ? 0.835
            : leg
              ? supportLeg
                ? 1.05
                : 0.835
              : 1.04
        motorGain = 0.115 + 0.885 * muscle * controller
      }
      const running =
        arm && driven && f.on && !punch && !f.held && !f.grip && !f.stun
          ? step(f.steps?.speed || 0, 1.42, 5.7) * this.drive.feed
          : 0
      servo(b, motorGain, limp * (1.08 + 1.69 * cushion) + this.drive.yield * 1.54, dt, running)
      if (cushion) {
        // Resist residual sliding and spinning only after contact. A
        // wedged doll dissipates faster, still needs a quiet interval.
        force.copy(b.v).multiplyScalar(-dt * b.mass * (stuck ? 16 : 3.91) * cushion)
        b.rb.applyImpulse(force, true)
        speed
          .copy(b.rb.angvel())
          .multiplyScalar(-dt * b.mass * (stuck ? 0.68 : 0.263) * cushion)
          .clampLength(0, 0.079 * b.mass)
        b.rb.applyTorqueImpulse(speed, true)
      }
      if (spine) {
        if (f.by) balanceTorque(b, this.carryRotation, 0.47, dt)
        else if (driven) {
          // Servo the central inertia. Leave the neck and hands free of
          // any world-space orientation constraint.
          const posture = (name === 'Tummy' ? 1.22 : 0.734) * (1 - 0.4 * this.drive.motion)
          balanceTorque(b, b.worldGoal, posture * controller, dt)
        } else balanceTorque(b, b.worldGoal, righting * damp, dt)
      }
      if (driven && omega) {
        // A rotating frame needs tangential velocity. Drive each mass
        // towards v + omega x r with bounded impulses (no teleports).
        const axis = turnSpeed.set(omega, 0, 0).applyQuaternion(this.yaw)
        const along = turnVelocity.copy(b.aim).sub(this.bodies.Tummy.aim)
        along.crossVectors(axis, along).add(this.vel)
        const correction = force
          .copy(b.aim)
          .sub(b.p)
          .multiplyScalar(spine ? 220 : 129)
          .addScaledVector(temp.copy(along).sub(b.v), spine ? 25 : 16)
          .clampLength(0, 98)
          .multiplyScalar(dt * b.mass * controller)
        b.rb.applyImpulse(correction, true)
        if (spine)
          b.rb.applyTorqueImpulse(force.copy(axis).multiplyScalar(dt * b.mass * 4.2 * controller), true)
      }
      if (driven) {
        const lock = leg ? this.feet[name === 'Leg1' ? 1 : 0].weight : 0
        const aiming = arm && (f.grip || f.held || (f.punch && name.endsWith('-1') === f.hand < 0))
        if (aiming || lock > 0) {
          // Only the contacting limb tracks a point. The force at a pinned
          // foot acts against the floor, not against the head or torso.
          const k = (aiming ? (f.grip ? 0.773 : 0.62) : 0.74 * lock) * controller
          positionMotor(b, b.aim, aiming ? this.vel : temp.set(0, 0, 0), aiming ? 22 : 19, k, dt, 91)
        }
        continue
      }
      // Two mass-centre servos provide posture support. In the air or on
      // the deck during a fall the support fades and gravity takes over.
      let weight = spine ? 1 : name === 'Face' ? 0.63 : leg ? 0.635 : 0.42
      weight *= controller
      if (f.by) weight = spine ? 0.595 : 0.022
      if (arm && punch) weight *= 1.56
      if (fall?.start && arm) weight += 0.72 * step(rise, 0.034, 0.241) * (1 - step(rise, 0.458, 0.797))
      if (f.by && spine) {
        b.aim.copy(this.base).add(point.set(0, 1.141 * this.size, 0))
        b.aim.addScaledVector(this.carryAxis, name === 'Pelvis' ? -0.306 : 0.256)
      }
      if (!f.by && name === 'Face') weight *= 0.88
      positionMotor(
        b,
        b.aim,
        this.vel,
        spine ? 31 : leg ? 22 : arm ? (fall?.start ? 26 : punch ? 19 : 10) : 13,
        weight,
        dt,
        spine ? 192 : 96
      )
      b.rb.applyImpulse(force.set(0, 23.85 * b.mass * dt * (this.gain - weight), 0), true)
    }
    this.drive.steer(this, dt)
    // Self-righting moment from the signed support error. No orientation
    // overrides are applied to the rigid bodies, including during recovery.
    if (this.gain > 0.021 && !f.by) {
      const a = this.bodies.Face,
        b = this.bodies.Pelvis
      residual.copy(a.aim).sub(b.aim).sub(tmp.copy(a.p).sub(b.p))
      residual
        .multiplyScalar(driven ? 115 - 57 * this.drive.motion : 176)
        .addScaledVector(tmp.copy(a.v).sub(b.v), driven ? -12.8 : -21.3)
        .clampLength(0, 204)
        .multiplyScalar(dt * this.gain * damp)
      a.rb.applyImpulse(residual, true)
      b.rb.applyImpulse(residual.negate(), true)
    }
  }
  plant(state, s, dt, m) {
    const f = this.f,
      run = f.steps?.weight || f.run || 0
    const angle = m.inertia.phase + (s === 1 ? 0 : PI)
    const g = f.steps
    const grounded = f.on && !f.by && !f.tumble && !f.kick && !f.punch && !f.flip && !f.dance && !f.stun
    // A game piece can still be marked "on" while its solved trunk is
    // recoiling or turned on its side. Unload both feet before the folded
    // body pulls on a pin. Compare matching ticks, not the next target.
    const hip = this.bodies.Pelvis.p
    const drift = Math.hypot(hip.x - this.origin.x, hip.z - this.origin.z) / this.size
    const support = grounded
      ? step(this.support.up, 0.52, 0.863) *
        (1 - step(drift, 0.348, 0.614)) *
        (1 - step(this.drive.yield, 0.29, 0.74)) *
        (1 - step(this.loose, 0.23, 0.6))
      : 0
    const speed = Math.hypot(g?.x || 0, g?.z || 0)
    const race = g?.run || 0
    const steer = clamp(abs(m.inertia.turn) * 3.28, 0, 1)
    const c = cos(angle),
      stride = sin(angle)
    // The feet travel on two tracks that rotate with the pelvis. During a
    // reversal the swing follows the new velocity; the planted foot stays.
    const pelvis = this.bodies.Pelvis.q
    const forward = temp.set(0, 0, 1).applyQuaternion(pelvis)
    const yaw =
      this.heading +
      0.68 *
        clamp(
          atan2(
            forward.x * cos(this.heading) - forward.z * sin(this.heading),
            forward.z * cos(this.heading) + forward.x * sin(this.heading)
          ),
          -1.33,
          1.33
        )
    const u = sin(yaw),
      v = cos(yaw)
    const lateral = (m.classic ? 0.345 : 0.303) + 0.023 * race
    const amplitude = (g?.cycle || 1.46) / (2 * PI)
    const reach = amplitude * stride
    const length = m.classic ? reach : clamp(reach, -0.452, 0.452)
    const travel = length * (1 - 0.48 * steer) * run
    const walk = step(speed, 0.03, 1.12)
    const cross = clamp(((g?.x || 0) * v - (g?.z || 0) * u) / max(0.5, speed), -0.68, 0.68)
    const along = clamp(((g?.x || 0) * u + (g?.z || 0) * v) / max(0.5, speed), -1, 1)
    const dx = s * lateral + cross * travel * walk
    const dz = (m.classic ? 0.048 : 0.006) + travel * (along * walk + s * 0.46 * m.inertia.turn)
    const swing = step(c, -0.68, 0.43)
    const extension = step(abs(stride), 0.71, 1)
    const flight =
      run *
      (swing * (0.094 + 0.04 * race) +
        extension * (0.069 + 0.063 * race + 0.036 * (g?.sprint || 0)) * (1 - 0.37 * stride))
    const sole = m.classic ? 0.214 + 0.029 * run : 0.264
    const next = point
      .set(v * dx + u * dz, sole + flight, u * -dx + v * dz)
      .multiplyScalar(this.size)
      .add(this.base)
    if (this.plaza && grounded) next.y += deckHeight(next.x, next.z) - (f.ground || 0)
    const stance = m.classic ? -0.711 - 0.039 * (g?.sprint || 0) : -0.722 - 0.132 * (g?.sprint || 0)
    const lock = support > 0.96 && run > 0.16 && c < stance && speed < 10.5 && steer < 0.67
    const touchdown = lock && !state.fixed
    if (touchdown) state.pin.copy(next)
    if (lock) {
      // A wide turn can exhaust the reach even while the paw is loaded.
      const reach = tmp.copy(state.pin).sub(next)
      reach.y = 0
      if (reach.length() > 0.16 * this.size) state.pin.copy(next).add(reach.setLength(0.16 * this.size))
    }
    state.fixed = lock
    state.weight = lock ? 1 : state.weight * Math.exp(-dt * 20)
    if (support < 0.96) state.weight = 0
    state.from.copy(state.path)
    if (lock) next.copy(state.pin)
    // Roll through contact continuously. A boolean lock on the physics
    // clock must not switch the rendered sole orientation in one frame.
    state.oldLevel = state.level || 0
    state.level = support * (1 - step(c, stance - 0.1, stance + 0.29))
    state.oldBlend = state.blend
    const blend = support * step(run, 0.03, 0.72)
    if (blend <= 0.002 || state.blend <= 0.002) state.path.copy(next)
    else {
      // Bound stride velocity through toe-off and sharp steering. Limiting
      // relative to the stage avoids a one-frame snap when a lock is lost.
      const shift = tmp.copy(next).sub(state.path)
      const maxSpeed = (3.2 + speed * 1.75 + steer * 3.27) * dt * this.size
      state.path.add(shift.clampLength(0, maxSpeed))
      if (touchdown) state.pin.copy(state.path)
    }
    if (state.blend <= 0.002) state.from.copy(state.path)
    state.blend = blend
    state.target.copy(state.path)
    state.target.y += this.size * (m.classic ? 0.067 : 0.035)
  }
  gripIK(m) {
    const g = this.f.grip
    for (const s of sides) {
      const a = s < 0 ? g.left : g.right
      point
        .copy(a)
        .sub(this.base)
        .applyQuaternion(rot.copy(this.yaw).invert())
        .divideScalar(this.size)
        .sub(m.pivot.position)
        .applyQuaternion(rot.copy(m.pivot.quaternion).invert())
        .divide(m.pivot.scale)
      point.y += 1 - lift
      const arm = m.parts['Arm' + s]
      const start = arm.userData.rest || arm.position
      point.sub(start).clampLength(0.21, 1.187).add(start)
      reach(m, s, point)
    }
  }
  sample(dt) {
    const f = this.f
    for (let k = 0; k < this.list.length; k++) {
      const b = this.list[k]
      b.oldQ.copy(b.q)
      b.prev.copy(b.p)
      b.q.copy(b.rb.rotation())
      b.p.copy(b.rb.translation())
      b.v.copy(b.rb.linvel())
      if (b.v.lengthSq() > 24 * 24) b.rb.setLinvel(b.v.setLength(24), true)
      speed.copy(b.rb.angvel())
      if (speed.lengthSq() > 22 * 22) b.rb.setAngvel(speed.setLength(22), true)
      if (k === 0) this.angular.copy(speed)
      const c = f.rigContacts[k]
      c.x = b.p.x
      c.y = b.p.y
      c.z = b.p.z
    }
    const root = this.bodies.Tummy
    const hip = this.bodies.Pelvis,
      face = this.bodies.Face
    this.momentum.copy(root.v).multiplyScalar(0.39).addScaledVector(hip.v, 0.38).addScaledVector(face.v, 0.23)
    const support = this.support
    support.speed = Math.max(
      this.momentum.length(),
      0.54 * root.v.length(),
      0.51 * face.v.length(),
      0.5 * hip.v.length()
    )
    support.spin = max(
      this.angular.length(),
      0.72 * speed.copy(hip.rb.angvel()).length(),
      0.52 * speed.copy(face.rb.angvel()).length()
    )
    // World up expressed in the doll's coordinate frame.
    tmp.copy(up).applyQuaternion(rot.copy(root.q).invert())
    support.up = tmp.y
    support.front = tmp.z
    support.side = tmp.x
    this.previous.copy(this.origin)
    if (!Number.isFinite(root.p.y) || root.p.distanceToSquared(this.base) > 25) this.reset(f)
    if (f.tumble && this.gain < 0.2 && !f.by) {
      // Reconcile the game proxy with the falling trunk. The game retains
      // ownership of deck edges, scoring, round clocks and respawns.
      const hip = this.bodies.Pelvis
      const cx = 0.55 * hip.p.x + 0.45 * root.p.x
      const cz = 0.55 * hip.p.z + 0.45 * root.p.z
      f.x += clamp(cx - f.x, -0.116, 0.116) * 0.55
      f.z += clamp(cz - f.z, -0.116, 0.116) * 0.55
      if (f.on || f.tumble.age > 0.074) {
        f.vx = clamp((root.v.x + hip.v.x) * 0.5, -8, 8)
        f.vz = clamp((root.v.z + hip.v.z) * 0.5, -8, 8)
      }
    } else if (f.tumble && f.on) {
      f.vx *= Math.exp(-dt * 16)
      f.vz *= Math.exp(-dt * 16)
    }
  }
  pose(actor) {
    const f = this.f,
      m = actor,
      parts = actor.parts
    const limp = this.limp || 0
    const hit = min(1, max(this.loose, limp, this.drive.yield))
    const root = this.bodies.Tummy
    const alpha = this.alpha
    const heading = this.display.heading(this)
    const yaw = this.renderYaw.setFromAxisAngle(up, heading)
    const bodyWorld = desired.slerpQuaternions(root.oldQ, root.q, alpha)
    const attack = f.punch || 0
    const show = f.dance?.weight || 0
    const trick = f.flip ? step(f.flip.age, 0, 0.105) * (1 - step(f.flip.landed, 0, 0.211)) : 0
    const control = Math.max(trick, show)
    const stroke = step(1 - attack, 0, 0.16) * (1 - step(1 - attack, 0.75, 1))
    const authority = attack ? 0.805 - 0.623 * stroke : f.held ? 0.42 : 0.805
    const posed = authority * (1 - control) + 0.104 * control
    const blend = posed + (1 - posed) * hit

    const prev = tmp.lerpVectors(this.previous, this.base, alpha)
    actor.root?.position.copy(prev)
    const pos = point
      .lerpVectors(root.prev, root.p, alpha)
      .sub(prev)
      .applyQuaternion(turn.copy(yaw).invert())
      .divideScalar(this.size)
    const local = orient(bodyWorld, yaw, rot)
    pos.sub(temp.set(0, 0.38 * m.pivot.scale.y, 0).applyQuaternion(local))
    m.pivot.position.lerp(pos, blend)
    m.pivot.quaternion.slerp(local, blend)
    for (const b of this.list) {
      if (!b.parent) continue
      const key = b.name
      const bone = parts[key]
      if (!bone) continue
      const arm = key.startsWith('Arm') || key.startsWith('Elbow')
      const leg = key.startsWith('Leg')
      const direction = turn.slerpQuaternions(b.oldQ, b.q, alpha)
      const parent = desired.slerpQuaternions(b.parent.oldQ, b.parent.q, alpha)
      const localQ = orient(direction, parent, rot)
      const limit = key === 'Face' ? 0.69 : leg ? 1.63 : key === 'Pelvis' ? 0.443 : 2.51
      bounded(localQ, limit)
      if (leg && parts.Pelvis) localQ.premultiply(parts.Pelvis.quaternion)
      const busy = !!(f.punch || f.held || f.toss || f.kick)
      const activeArm = busy && (f.held || !f.punch || key.endsWith('-1') === f.hand < 0)
      const fraction = leg
        ? f.on
          ? 0.22
          : 0.73
        : arm
          ? activeArm
            ? 0.25
            : 0.823 - 0.43 * (f.run || 0)
          : key === 'Face'
            ? 0.86
            : 0.72
      const gesture = Math.max(control, stroke * (arm || key === 'Face' || key === 'Pelvis' ? 0.875 : 0.3))
      const tracked = fraction * (1 - gesture) + 0.083 * gesture
      bone.quaternion.slerp(localQ, tracked + (1 - tracked) * hit)
      if (leg) {
        const s = key === 'Leg1' ? 1 : -1
        const state = this.feet[s === 1 ? 1 : 0]
        const localize = (world) =>
          world
            .sub(prev)
            .divideScalar(this.size)
            .applyQuaternion(turn.copy(yaw).invert())
            .sub(m.pivot.position)
            .applyQuaternion(turn.copy(m.pivot.quaternion).invert())
            .divide(m.pivot.scale)
        const plant = state.oldBlend + (state.blend - state.oldBlend) * alpha
        if (plant && !limp) {
          // Blend the orientation in world space so a tipping chest does
          // not drive the front of a planted foot through the floor.
          const level = turn.copy(m.pivot.quaternion).invert()
          level.multiply(invStep.setFromAxisAngle(sideAxis, -0.053))
          const flat = state.oldLevel + (state.level - state.oldLevel) * alpha
          bone.quaternion.slerp(level, flat * (m.classic ? 0.91 : 0.51))
          point.lerpVectors(state.from, state.path, alpha)
          const foot = localize(point)
          foot.y += 1 - lift
          placeLeg(m, s, foot, plant)
        }
        if (limp) {
          const hip = point
            .copy(b.socket)
            .applyQuaternion(parent)
            .add(temp.lerpVectors(b.parent.prev, b.parent.p, alpha))
          localize(hip)
          hip.y += 1 - lift
          if (!m.classic) hip.add(temp.set(0, -0.215, 0).applyQuaternion(bone.quaternion))
          bone.position.lerp(hip, limp)
        }
      }
    }
    if (f.grip) this.gripIK(actor)
    else if (f.punch && f.palm) meet(m, f, prev, heading, this.size)
    else if (f.held && f.held.i === undefined) {
      // Match the spinning jewel in the same world frame as the stage.
      const gem = f.held
      for (const s of sides) {
        point.set(
          gem.x + cos(heading) * s * 0.372,
          gem.y + 0.18 + 0.091 * sin(actor.clock * 3 + this.gemIndex),
          gem.z - sin(heading) * s * 0.372
        )
        point
          .sub(this.base)
          .applyQuaternion(rot.copy(yaw).invert())
          .divideScalar(this.size)
          .sub(m.pivot.position)
          .applyQuaternion(rot.copy(m.pivot.quaternion).invert())
          .divide(m.pivot.scale)
        point.y += 1 - lift
        reach(m, s, point)
      }
    }
  }
}
