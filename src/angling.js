import { ramp } from './balance.js'
import { tackle } from './camp/tackle.js'
import { liveFish } from './camp/aquarium.js'
import * as T from 'three'
import { group, oval, cyl, batch, ring, red, white, navy, sun } from './art.js'
import { disc, bead } from './craft.js'
import { reach } from './limbs.js'
import { clamp, lerp } from './rules.js'
const { sin, cos, PI } = Math
const v = (...p) => new T.Vector3(...p)
const ease = (k) => {
  const x = clamp(k, 0, 1)
  return x * x * (3 - 2 * x)
}
export function castPose(p, l, mark = l.mark) {
  const h = l.state
  const launch = h === 'wait' || h === 'ground'
  const dry = !!mark && mark.area === undefined
  const float = l.bob || mark
  const weight = h === 'stow' ? 1 - ramp(l.time, 0, 0.56) : ramp(l.age, 0, 0.5)
  return {
    camp: true,
    dry,
    x: p.x,
    z: p.z,
    depth: dry ? 0.21 : (l.depth ?? -0.423),
    raised: l.raised,
    span: float?.span ?? 5,
    side: float?.side ?? 0,
    angle: l.angle,
    age: l.age,
    weight: l.weight ?? weight,
    session: l.session,
    elapsed: h === 'stow' ? l.time : 0,
    hook: launch ? 'wait' : h === 'aim' ? 'idle' : h === 'stow' ? 'miss' : h,
    charge: h === 'aim' || launch ? l.power : h === 'ready' ? 0 : undefined,
    hookTime: l.time,
    strain: l.strain,
    pull: l.pull,
    crank: l.crank,
    rare: l.prize?.fish.grade >= 3,
    fishId: l.prize?.fish.id,
  }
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
export function rod(parent, i, model = 0) {
  const root = group(parent),
    grip = group(root)
  grip.name = 'Rod grip'
  grip.matrixAutoUpdate = false
  const { blank, eyes, crank, blankStart } = tackle(grip, model)
  const line = Array.from({ length: 11 }, () => cyl(root, white, 0, 0, 0, 0.012, 1, 0.012, 5))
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
  const prizes = new Map()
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
    previousExtend = 0,
    extend = 0,
    previousAngle = 0.73
  return (actor, f, t) => {
    const walking = f.carry ?? 0
    const weight = walking ? 1 : (f.weight ?? 1)
    if (weight < 1 || walking) pose.save(actor)
    const close = f.elapsed ?? 0
    const retract = ease(close / 0.32)
    const free = !!f.session
    // The meter locks on release. Load the spring a little further first,
    // then drive the shoulder, straight arm and rod tip in that order.
    const launch = f.camp && f.hook === 'wait'
    const time = f.hookTime
    const stroke = launch ? ease((time - 0.164) / 0.311) : 0
    const loadBack = launch ? ease(time / 0.164) : 0
    const a = launch
        ? 0.26 + Math.max(0, time - 0.164)
        : f.hook === 'wait' && free
          ? Math.max(0, f.hookTime - 0.39)
          : f.hookTime,
      casting = f.hook === 'wait',
      fighting = f.hook === 'fight',
      bite = f.hook === 'bite' || fighting,
      caught = f.hook === 'caught',
      reel = caught || f.hook === 'miss'
    const elapsed = lastTime === undefined ? 0 : t - lastTime
    lastTime = t
    if (elapsed < 0 || elapsed > 0.32) tension = reelSpeed = 0
    if (free && lastCast !== f.session) {
      lastCast = f.session
      tension = reelSpeed = wind = follow = sight = extend = 0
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
        previousExtend = extend
        previousWind = wind
        previousFollow = follow
        previousSight = sight
        previousCrank = crank.rotation.x
      }
      lastHook = f.hook
    }
    const rest = reel ? ease(a / 0.55) : 0
    wind = launch
      ? ((f.charge ?? 0) + (0.32 - 0.105 * (f.charge ?? 0)) * loadBack) * (1 - stroke)
      : (f.charge ??
        (casting ? ease(a / 0.26) * (1 - ease((a - 0.26) / 0.32)) : reel ? previousWind * (1 - rest) : 0))
    follow = casting ? ease((a - 0.26) / 0.32) : bite ? 1 : reel ? previousFollow * (1 - rest) : 0
    const windup = wind * (1 - retract),
      release = follow * (1 - retract)
    const flick = casting ? Math.exp(-((a - 0.55) ** 2) / 0.009) : 0
    // In camp the backswing is a horizontal shoulder sweep. Wind down
    // along exactly the same arc if the power meter reverses.
    const sweep = f.camp ? windup : 0
    const driving = launch ? sin(PI * stroke) : 0
    const wrist = launch ? ease((time - 0.204) / 0.312) : 0
    const lag = stroke - wrist
    const extra = loadBack * (1 - stroke)
    extend = !f.camp
      ? 0
      : reel
        ? lerp(previousExtend, caught ? 0 : 1, rest)
        : f.charge != null
          ? launch
            ? 1 - ease((time - 0.456) / 0.295)
            : 1
          : 0
    const pull = reel ? ease(a / 0.26) * (1 - ease((a - 0.42) / 0.42)) * (1 - retract) : 0
    const nibble = bite ? ease(a / 0.116) * (1 - retract) : 0
    const tensile = fighting
      ? 0.18 + 0.49 * f.strain + 0.078 * f.pull
      : bite
        ? nibble * (0.26 + 0.082 * sin(27 * a))
        : caught
          ? 0.24 * (1 - ease(a / 0.77))
          : 0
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
    const lift = f.raised ? 0.24 : free ? 0.139 : 0
    const angle =
      t0 +
      lift +
      (f.camp ? -0.633 * sweep + 0.126 * sin(PI * sweep) + 0.43 * driving + 0.194 * extra : 1.28 * windup) -
      0.521 * release -
      0.199 * flick
    let theta = reel
      ? lerp(previousLift, t0 + lift, rest) + 0.588 * pull
      : lerp(angle, lift + 0.085 + 0.067 * cos(a * 19), nibble)
    if (fighting) theta = lift + 0.29 + 0.548 * f.strain + 0.104 * f.pull
    theta = lerp(theta - 0.317 * tension, 1.03, retract)
    previousAngle = theta
    const gripPos = v(
      -0.339 - 0.405 * windup,
      1.29 + 0.168 * pull + 0.371 * windup - 0.095 * release,
      0.777 - 0.238 * windup + 0.038 * release
    )
    if (f.camp) {
      // Use an angular track around the actual shoulder. A chord between
      // key poses shortens the reach, folding the elbow at mid-charge.
      const arm = actor.parts['Arm-1']
      const origin = arm.userData.rest ?? arm.position
      const radius = -actor.parts['Elbow-1'].position.y - actor.parts['Paw-1'].position.y - 0.0001
      const yaw = 0.055 + 1.024 * sweep + 0.27 * extra - 0.18 * release
      const pitch = 0.081 - 0.15 * sweep + 0.421 * driving + 0.11 * flick
      const straight = v(-sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
        .multiplyScalar(radius)
        .add(origin)
      gripPos.lerp(straight, extend)
    }
    const side = launch ? 1 - wrist : casting ? 1 - ease(a / 0.26) : reel ? ease(a / 0.64) : bite ? 0 : 1
    // Yaw the casting plane, then pitch inside it. A world-space roll
    // would dip the tip through the deck as the rod crosses the shoulder.
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(
        -theta,
        -0.17 - 0.205 * side - 1.1 * sweep - 0.51 * extra - 1.1 * lag,
        0.155 * windup + 0.331 * pull,
        f.camp ? 'YXZ' : 'ZXY'
      )
    )
    actor.pivot.rotation.x = tension + 0.08 * release - 0.18 * windup - 0.148 * pull
    actor.pivot.rotation.y =
      0.133 * windup - 0.101 * release - 0.727 * sweep + (f.camp ? 0.19 * driving + 0.135 * flick : 0)
    actor.parts.Face.rotation.set(
      0.069 - tension * 0.58 + 0.109 * release - 0.145 * pull,
      -0.187 + 0.45 * sweep,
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
    // Carry the blank outboard with the off hand swinging freely. Blend
    // back into the travelling pose when reeling in to leave the bank.
    if (walking) {
      pose.blend(1 - walking)
      const stride = (f.steps?.weight || 0) * sin(f.steps?.phase || 0)
      gripPos.lerp(v(-0.811, 1.18 + 0.055 * stride, 0.57 + 0.079 * stride), walking)
      q.slerp(
        new T.Quaternion().setFromEuler(new T.Euler(-0.995 + 0.05 * stride, -0.628, -0.056, 'YXZ')),
        walking
      )
    }
    const palm = reach(actor, -1, gripPos, q, { fixedShoulder: extend === 1 || walking === 1 })
    crank.rotation.x =
      (reel ? previousCrank + ease(a / 0.81) * 4 * PI : casting ? release * PI * 2 : 0) + retract * 2 * PI
    if (fighting) crank.rotation.x = f.crank
    const handle = v(0.424, 0, -0.139)
      .applyQuaternion(crank.quaternion)
      .add(crank.position)
      .applyQuaternion(q)
      .add(gripPos)
    // Let go of the crank for the long sweep and re-grip at the wrist snap.
    if (f.camp) {
      // The left paw counterbalances the cast until the blank faces forward.
      handle.lerp(v(0.71 + 0.2 * driving, 0.91 + 0.09 * sweep, 0.47 - 0.33 * driving), extend)
    }
    if (walking < 1) {
      if (walking > 0)
        handle.lerp(actor.parts.Arm1.parent.worldToLocal(actor.parts.Paw1.getWorldPosition(v())), walking)
      reach(actor, 1, handle)
    }
    if (weight < 1) pose.blend(weight)
    palm.updateWorldMatrix(true, false)
    // Animate in the angler's local frame, including the saved float path.
    // Turning the phone mid-retrieve moves the entire rig together.
    grip.matrix.copy(root.matrixWorld).invert().multiply(palm.matrixWorld)
    const deployed = free && !walking ? ease((f.age - 0.13) / 0.34) * (1 - ease((close - 0.23) / 0.323)) : 1
    root.visible = deployed > 0.002
    grip.matrix.scale(v(deployed, deployed, deployed))
    grip.matrixWorldNeedsUpdate = true
    let tip = v(0, 0, blankStart)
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
    const travel = walking * (f.steps?.weight || 0)
    resting
      .copy(tip)
      .add(
        v(
          0.066 * sin(t * 2.5) + 0.1 * travel * sin(f.steps?.phase || 0),
          -1.262 * deployed + 0.42 * walking,
          0.137 * cos(t * 2.7) - 0.31 * travel
        )
      )
    const airborne = launch
      ? clamp((time - 0.389) / 0.42, 0, 1)
      : casting
        ? clamp((a - 0.41) / 0.642, 0, 1)
        : 0
    if (f.camp && windup > 0) {
      resting.y = Math.max(0.19, resting.y + 0.84 * windup)
      resting.x -= 0.39 * windup
    }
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
    float.rotation.z =
      fighting && f.camp
        ? -0.49 * Math.tanh(f.side) + 0.24 * f.pull * sin(a * 17)
        : bite
          ? 0.51 * sin(a * 23)
          : 0.15 * cos(t * 4)
    float.scale.setScalar(deployed * (f.rare && (casting || bite) ? 1.27 : 1))
    float.visible = !caught
    let prev = tip
    for (let j = 0; j < line.length; j++) {
      const k = (j + 1) / line.length,
        pt = tip.clone().lerp(position, k)
      pt.y -=
        (f.camp && fighting
          ? 0.44 * (1 - f.strain) ** 2 + 0.013
          : bite || reel
            ? 0.044
            : casting
              ? 0.82
              : 0.196) *
        k *
        (1 - k)
      join(line[j], prev, pt)
      prev = pt
    }
    ripples.forEach((p, k) => {
      p.visible = !f.dry && !close && ((casting && airborne === 1) || bite)
      p.position.set(water.x, (f.depth ?? -0.654) - 0.025, water.z)
      p.scale.setScalar(0.147 + ((t * (bite ? 2.62 : 0.87) + k * 0.5) % 1) * (bite ? 1.55 : 1.02))
    })
    const splash = launch ? time - 0.805 : casting ? a - 1.038 : bite ? a % 0.49 : reel ? a : -1
    const kick = f.camp && fighting ? 0.37 + 0.91 * f.pull : 1
    drops.forEach((p, k) => {
      p.visible = !f.dry && !close && splash >= 0 && splash < 0.452
      if (p.visible)
        p.position.set(
          water.x + sin(k * 2.4) * 2 * splash * kick,
          (f.depth ?? -0.654) - 0.052 + sin(7 * splash) * (0.35 + 0.26 * cos(k)) * kick,
          water.z + cos(k * 2.4) * 2 * splash * kick
        )
    })
    for (const m of prizes.values()) m.visible = false
    if (caught && f.camp) return root.localToWorld(position.clone())
    if (caught) {
      const id = f.fishId ?? (f.rare ? 6 : 0)
      if (!prizes.has(id)) {
        const m = liveFish(id)
        root.add(m)
        prizes.set(id, m)
      }
      const m = prizes.get(id)
      const scale = (0.68 + (f.rare ? 0.26 : 0)) * (1 - retract) * (1 - ease((a - 0.726) / 0.205))
      m.visible = true
      m.userData.swim.value = t * 14
      m.scale.setScalar(scale)
      m.rotation.set(0.28 * sin(17 * a), 0.37 * sin(7 * a), -PI / 2 + sin(12 * a) * 0.33)
      m.position.copy(position).add(v(1.1 * scale, 0, 0).applyQuaternion(m.quaternion))
    }
  }
}
