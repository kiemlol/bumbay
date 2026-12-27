import * as T from 'three'
import { group, oval, cyl, batch, ring, red, white, navy, sun } from './art.js'
import { bar, disc, bead, brass, ink } from './craft.js'
import { reach } from './limbs.js'
import { clamp, lerp } from './rules.js'
const { sin, cos, PI } = Math
const v = (...p) => new T.Vector3(...p)
const ease = (k) => {
  const x = clamp(k, 0, 1)
  return x * x * (3 - 2 * x)
}
const up = v(0, 1, 0)
function join(m, a, b) {
  const d = b.clone().sub(a)
  m.position.copy(a).addScaledVector(d, 0.5)
  m.scale.y = Math.max(0.001, d.length())
  m.quaternion.setFromUnitVectors(up, d.normalize())
}
// Palm space +Z points down the blank. The spool and the crank are offset
// from the wrist, so the other paw follows a moving handle while reeling.
// Orient the whole bending plane, not just the unloaded blank. Work in
// shoulder space so tilt, squash, scale and a changing body yaw cancel out.
function aimBlank(frame, parent, grip, target, elevation, weight, out) {
  parent.updateWorldMatrix(true, false)
  const local = new T.Matrix4().copy(frame.matrixWorld).invert().multiply(parent.matrixWorld)
  const delta = target.clone().sub(grip.clone().applyMatrix4(local))
  delta.y = 0
  const inverse = local.invert()
  const along = delta
    .normalize()
    .multiplyScalar(cos(elevation))
    .addScaledVector(up, sin(elevation))
    .transformDirection(inverse)
  const right = v().crossVectors(up.clone().transformDirection(inverse), along).normalize()
  if (cos(elevation) < 0) right.negate()
  const normal = v().crossVectors(along, right)
  const aim = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, normal, along))
  out.slerp(aim, weight)
}

// Store only the transforms the rod IK changes. Restore the current
// free pose proportionally on both sides of a cast, including a moving exit.
function mixer() {
  const slots = []
  let count = 0
  return {
    save(m) {
      count = 0
      for (const joint of [
        m.pivot,
        m.parts.Pelvis,
        m.parts.Waist,
        m.parts.Face,
        m.parts['Arm-1'],
        m.parts['Elbow-1'],
        m.parts['Paw-1'],
        m.parts.Arm1,
        m.parts.Elbow1,
        m.parts.Paw1,
      ]) {
        if (!joint) continue
        const slot = (slots[count++] ??= { position: v(), rotation: new T.Quaternion(), scale: v() })
        slot.joint = joint
        slot.position.copy(joint.position)
        slot.rotation.copy(joint.quaternion)
        slot.scale.copy(joint.scale)
      }
    },
    blend(weight) {
      for (let j = 0; j < count; j++) {
        const { joint, position, rotation, scale } = slots[j]
        joint.position.lerp(position, 1 - weight)
        joint.quaternion.slerp(rotation, 1 - weight)
        joint.scale.lerp(scale, 1 - weight)
      }
    },
  }
}
export function rod(parent, i) {
  const root = group(parent),
    grip = group(root),
    hardware = group(grip)
  grip.name = 'Rod grip'
  grip.matrixAutoUpdate = false
  bar(hardware, 0x98522e, [0, 0, -0.579], [0, 0, 0.443], 0.086, 0.068, 12)
  for (let j = 0; j < 12; j++) {
    const z = -0.47 + j * 0.071
    bar(hardware, j % 3 ? 0xe7994c : 0xffc580, [0, 0, z], [0, 0, z + 0.054], 0.088, 0.088, 10)
  }
  for (let z of [-0.596, -0.322, 0.23, 0.367])
    bar(hardware, ink, [0, 0, z], [0, 0, z + 0.077], 0.102, 0.102, 12)
  bar(hardware, ink, [0, 0, 0.24], [0, -0.241, 0.052], 0.052, 0.043)
  for (let k = -1; k <= 1; k++)
    bar(hardware, brass, [0.124 * k, -0.263, 0.066], [0.165 * k, -0.263, 0.066], 0.187, 0.187, 16)
  bar(hardware, 0x04679b, [-0.127, -0.263, 0.066], [0.127, -0.263, 0.066], 0.146, 0.146, 16)
  batch(hardware)
  const crank = group(grip, 0, -0.263, 0.066)
  crank.name = 'Reel crank'
  bar(crank, navy, [0.166, 0, 0], [0.239, 0, 0], 0.054)
  bar(crank, brass, [0.239, 0, 0], [0.239, 0, -0.139], 0.031)
  bar(crank, navy, [0.237, 0, -0.139], [0.487, 0, -0.139], 0.064)
  batch(crank)
  const blank = [],
    eyes = [],
    line = []
  for (let n = 0; n < 11; n++) {
    const r = 0.054 - 0.003 * n
    blank.push(cyl(grip, n % 4 === 0 ? 0xf5682f : ink, 0, 0, 0, r - 0.003, 1, r, 7))
    if (n % 2 === 0) eyes.push(ring(grip, brass, 0, 0, 0, 0.052, 0.012))
    line.push(cyl(root, white, 0, 0, 0, 0.012, 1, 0.012, 5))
  }
  eyes.at(-1).name = 'Rod tip'
  const float = group(root)
  float.name = 'Fishing float'
  oval(float, red, 0, 0, 0, 0.176, 0.229, 0.176)
  oval(float, white, 0, 0.102, 0, 0.172, 0.145, 0.172)
  disc(float, navy, 0, 0.31, 0, 0.021, 0.274)
  bead(float, sun, 0, 0.472, 0, 0.077)
  batch(float)
  const ripples = [0, 1].map(() => {
    const p = ring(root, 0xe4fff6, 0, -0.68, 0, 0.63, 0.023)
    p.rotation.x = -PI / 2
    return p
  })
  const drops = Array.from({ length: 9 }, () => bead(root, white, 0, 0, 0, 0.052, 0.119, 0.052))
  const prize = [0x13cfeb, 0xffb31b].map((c) => {
    const fish = group(root)
    oval(fish, c, 0, -0.409, 0, 0.26, 0.487, 0.206)
    disc(fish, 0xfe7022, 0, -0.987, 0, 0.039, 0.296, 0.255, 5).scale.z = 0.37
    oval(fish, white, 0.121, -0.383, 0.091, 0.145, 0.316, 0.113)
    for (let s of [-1, 1]) {
      bead(fish, white, s * 0.137, -0.234, 0.14, 0.076)
      bead(fish, navy, s * 0.144, -0.231, 0.192, 0.046)
      bead(fish, white, s * 0.13, -0.221, 0.228, 0.014)
      for (let k = 0; k < 3; k++)
        bead(fish, 0xffffbe, s * 0.094, -0.433 - k * 0.104, 0.19 - k * 0.009, 0.026, 0.038, 0.015)
      bead(fish, 0xff7d26, s * 0.239, -0.514, 0, 0.098, 0.189, 0.09).rotation.z = s * 0.554
    }
    ring(fish, 0xff9433, 0, -0.034, 0.057, 0.067, 0.02).rotation.x = -1.046
    batch(fish)
    return fish
  })
  const pose = mixer()
  const resting = v(),
    lastFloat = v()
  let lastTime,
    tension = 0,
    reelSpeed = 0
  let lastHook = 'idle',
    lastCast,
    sight = 0,
    previousSight = 0,
    wind = 0,
    follow = 0,
    previousWind = 0,
    previousFollow = 0,
    previousCrank = 0,
    previousLift = 0,
    previousAngle = 0.73
  return (actor, f, t) => {
    const weight = f.weight ?? 1
    if (weight < 1) pose.save(actor)
    const close = f.elapsed ?? 0
    const retract = ease(close / 0.32)
    const free = !!f.session
    const a = f.hook === 'wait' && free ? Math.max(0, f.hookTime - 0.39) : f.hookTime,
      casting = f.hook === 'wait',
      bite = f.hook === 'bite',
      caught = f.hook === 'caught',
      reel = caught || f.hook === 'miss'
    const elapsed = lastTime === undefined ? 0 : t - lastTime
    lastTime = t
    if (elapsed < 0 || elapsed > 0.32) tension = reelSpeed = 0
    if (free && lastCast !== f.session) {
      lastCast = f.session
      tension = reelSpeed = wind = follow = sight = 0
      lastHook = 'idle'
      previousAngle = 0.76
      float.position.set(0, 1, 0)
      crank.rotation.x = 0
    }
    if (lastHook !== f.hook) {
      if (bite) reelSpeed += f.rare ? 2.75 : 1.78
      if (reel) reelSpeed -= caught ? (f.rare ? 2.1 : 1.29) : 0.97
      if (reel) {
        lastFloat.copy(float.position)
        previousLift = previousAngle
        previousWind = wind
        previousFollow = follow
        previousSight = sight
        previousCrank = crank.rotation.x
      }
      lastHook = f.hook
    }
    const rest = reel ? ease(a / 0.55) : 0
    wind = casting ? ease(a / 0.26) * (1 - ease((a - 0.26) / 0.32)) : reel ? previousWind * (1 - rest) : 0
    follow = casting ? ease((a - 0.26) / 0.32) : bite ? 1 : reel ? previousFollow * (1 - rest) : 0
    const windup = wind * (1 - retract),
      release = follow * (1 - retract)
    const flick = casting ? Math.exp(-((a - 0.55) ** 2) / 0.009) : 0
    const pull = reel ? ease(a / 0.26) * (1 - ease((a - 0.42) / 0.42)) * (1 - retract) : 0
    const nibble = bite ? ease(a / 0.116) * (1 - retract) : 0
    const tensile = bite ? nibble * (0.26 + 0.082 * sin(27 * a)) : caught ? 0.24 * (1 - ease(a / 0.77)) : 0
    const steps = Math.ceil(Math.min(0.12, elapsed) * 120)
    for (let k = 0; k < steps; k++) {
      const h = Math.min(0.12, elapsed) / steps
      reelSpeed += ((tensile * 0.231 + flick * 0.026 - tension) * 319 - reelSpeed * 16) * h
      tension = T.MathUtils.clamp(tension + reelSpeed * h, -0.118, 0.173)
    }
    actor.pivot.position.y -= Math.abs(tension) * 0.296
    if (actor.parts.Pelvis)
      actor.parts.Pelvis.rotation.set(
        -0.47 * tension + 0.11 * windup,
        -0.145 * windup + 0.073 * release,
        -0.083 * pull
      )
    if (actor.parts.Waist)
      actor.parts.Waist.rotation.set(-0.24 * tension, -0.057 * windup + 0.051 * release, 0.057 * flick)
    actor.pivot.position.z += 0.041 * flick - 0.066 * pull
    const t0 = 0.76 + 0.025 * sin(3 * t + i)
    const nearPool = f.depth > 0 ? 1 - ease(((f.span ?? 6) - 3.32) / 1.65) : 0
    const lift = (f.raised ? 0.24 : free ? 0.139 : 0) + nearPool * 0.81
    const angle = t0 + lift + 1.28 * windup - 0.521 * release - 0.199 * flick
    let theta = reel
      ? lerp(previousLift, t0 + lift, rest) + 0.588 * pull
      : lerp(angle, lift + 0.085 + 0.067 * cos(a * 19), nibble)
    theta = lerp(theta - 0.317 * tension, 1.03, retract)
    previousAngle = theta
    const gripPos = v(
      -0.339 - 0.405 * windup,
      1.29 + 0.168 * pull + 0.371 * windup - 0.095 * release,
      0.777 - 0.238 * windup + 0.038 * release
    )
    const side = casting ? 1 - ease(a / 0.26) : reel ? ease(a / 0.64) : bite ? 0 : 1
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(-theta, -0.17 - 0.205 * side, 0.155 * windup + 0.331 * pull, 'ZXY')
    )
    actor.pivot.rotation.x = tension + 0.08 * release - 0.18 * windup - 0.148 * pull
    actor.pivot.rotation.y = 0.133 * windup - 0.101 * release
    actor.parts.Face.rotation.set(
      0.069 - tension * 0.58 + 0.109 * release - 0.145 * pull,
      -0.187,
      0.038 * sin(4 * t)
    )
    root.position.set(f.x, 0, f.z ?? 1.11)
    root.rotation.y = f.angle ?? 0
    root.updateWorldMatrix(true, false)
    const water = v(
      f.side ?? 0,
      (f.depth ?? -0.654) + 0.047 * sin(t * 4 + i) - nibble * (0.117 + 0.085 * cos(a * 23)),
      (f.span ?? 5.56) + 0.046 * cos(t * 2 + i)
    )
    // Keep the water target fixed in cast space. Palm, tip, line and
    // bobber lie in a single vertical plane once the reel is engaged.
    sight =
      (casting ? ease((a - 0.366) / 0.233) : bite ? 1 : reel ? previousSight * (1 - ease(a / 0.31)) : 0) *
      (1 - retract)
    if (sight > 0) aimBlank(root, actor.parts['Arm-1'].parent, gripPos, water, theta, sight, q)
    const palm = reach(actor, -1, gripPos, q)
    crank.rotation.x =
      (reel ? (1 - rest) * previousCrank + ease(a / 0.81) * 4 * PI : casting ? release * PI * 2 : 0) +
      retract * 2 * PI
    const handle = v(0.424, 0, -0.139)
      .applyQuaternion(crank.quaternion)
      .add(crank.position)
      .applyQuaternion(q)
      .add(gripPos)
    reach(actor, 1, handle)
    if (weight < 1) pose.blend(weight)
    palm.updateWorldMatrix(true, false)
    // Animate in the angler's local frame, including the saved float path.
    // Turning the phone mid-retrieve moves the entire rig together.
    grip.matrix.copy(root.matrixWorld).invert().multiply(palm.matrixWorld)
    const deployed = free ? ease((f.age - 0.13) / 0.34) * (1 - ease((close - 0.23) / 0.323)) : 1
    root.visible = deployed > 0.002
    grip.matrix.scale(v(deployed, deployed, deployed))
    grip.matrixWorldNeedsUpdate = true
    let tip = v(0, 0, 0.363)
    const load = tensile + Math.abs(tension) * 0.638 + 0.092 + windup * 0.081 + 0.184 * flick + 0.206 * pull
    for (let n = 0; n < blank.length; n++) {
      const u = (n + 1) / 11,
        k = u * u * load * 1.84
      const end = tip.clone().add(v(0, -0.29 * sin(k), 0.29 * cos(k)))
      join(blank[n], tip, end)
      if (n % 2 === 0) eyes[n >> 1].position.copy(end).y -= 0.052
      tip = end
    }
    tip.applyMatrix4(grip.matrix)
    resting.copy(tip).add(v(0.066 * sin(t * 2.5), -1.262 * deployed, 0.137 * cos(t * 2.7)))
    const airborne = casting ? clamp((a - 0.41) / 0.642, 0, 1) : 0
    const position = float.position.copy(resting)
    if (casting) {
      position.lerp(water, airborne)
      position.y += 4.47 * airborne * (1 - airborne)
    }
    if (bite) position.copy(water)
    if (reel) {
      const r = ease(a / 0.718)
      position.copy(lastFloat).lerp(resting, r)
      position.y += 3.91 * r * (1 - r)
    }
    position.lerp(resting, retract)
    float.rotation.z = bite ? 0.51 * sin(a * 23) : 0.15 * cos(t * 4)
    float.scale.setScalar(deployed * (f.rare && (casting || bite) ? 1.27 : 1))
    float.visible = !caught
    let prev = tip
    for (let j = 0; j < line.length; j++) {
      const k = (j + 1) / line.length,
        pt = tip.clone().lerp(position, k)
      pt.y -= (bite || reel ? 0.044 : casting ? 0.82 : 0.196) * k * (1 - k)
      join(line[j], prev, pt)
      prev = pt
    }
    ripples.forEach((p, k) => {
      p.visible = !close && ((casting && airborne === 1) || bite)
      p.position.set(water.x, (f.depth ?? -0.654) - 0.025, water.z)
      p.scale.setScalar(0.147 + ((t * (bite ? 2.62 : 0.87) + k * 0.5) % 1) * (bite ? 1.55 : 1.02))
    })
    const splash = casting ? a - 1.038 : bite ? a % 0.49 : reel ? a : -1
    drops.forEach((p, k) => {
      p.visible = !close && splash >= 0 && splash < 0.452
      if (p.visible)
        p.position.set(
          water.x + sin(k * 2.4) * 2 * splash,
          (f.depth ?? -0.654) - 0.052 + sin(7 * splash) * (0.35 + 0.26 * cos(k)),
          water.z + cos(k * 2.4) * 2 * splash
        )
    })
    prize.forEach((p, j) => {
      p.visible = caught && j === Number(f.rare)
      p.position.copy(position)
      p.rotation.set(0.28 * sin(17 * a), 0.37 * sin(24 * a), sin(26 * a) * 0.585)
      p.scale.setScalar((1 - retract) * (j ? 1.21 : 1) * (1 - ease((a - 0.682) / 0.158)))
    })
  }
}
