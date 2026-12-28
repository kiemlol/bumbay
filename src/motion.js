import { dancePose } from './dance.js'
import { airTime, crouchTime, flipAngle, landingTime } from './combo.js'
import { balance, trail } from './inertia.js'
import { recovery } from './impact.js'
import * as T from 'three'
import { reach } from './limbs.js'

const { sin, cos, max, min, PI } = Math
const smooth = T.MathUtils.smoothstep
const sides = [-1, 1]
// Blender rest pose: the top of the oval remains at y=.406. The lower
// edge moves down by .032 and the same amount is added to the root lift.
export const lift = 0.114
const legRadius = 0.26,
  legDrop = 0.216

import { swing, ramp } from './balance.js'
export { swing }
// Defer the hand release until after the body has crossed its support leg.
const arc = new T.Vector3(),
  socket = new T.Vector3(),
  modelInv = new T.Quaternion()
export function meet(m, f, base, yaw, size, alpha = 1) {
  const a = f.palm
  if (!a || !f.punch || a.side !== f.hand || f.by || f.tumble) return
  const u = 1 - f.punch
  const amount = ramp(u, 0.362, 0.489) * (1 - ramp(u, 0.531, 0.721)) * alpha
  if (amount < 0.0005) return
  const arm = m.parts['Arm' + f.hand]
  socket.copy(arm.userData.rest || arm.position)
  arc
    .set(a.px, a.py, a.pz)
    .sub(base)
    .applyAxisAngle(worldUp, -yaw)
    .divideScalar(size)
    .sub(m.pivot.position)
    .applyQuaternion(modelInv.copy(m.pivot.quaternion).invert())
    .divide(m.pivot.scale)
  arc.y += 1 - lift
  arc.sub(socket)
  // Pursue a receding contact with a weight transfer over the supporting
  // foot. Keep the rounded legs underneath instead of lengthening the arm.
  const span = arc.length()
  if (span > 1.073) {
    center.copy(arc).multiplyScalar((amount * Math.min(0.265, span - 1.073)) / span)
    arc.sub(center)
    for (const side of sides) m.parts['Leg' + side].position.addScaledVector(center, -0.84)
    m.pivot.position.add(center.multiply(m.pivot.scale).applyQuaternion(m.pivot.quaternion))
  }
  arc.clampLength(0.255, 1.117).add(socket)
  guide(m, f.hand, arc, amount)
}
const worldUp = new T.Vector3(0, 1, 0)
const q = new T.Quaternion(),
  inv = new T.Quaternion()
const base = new T.Vector3(0, lift - 1, 0)
const center = new T.Vector3()
// Both skins swing as a unit around one hip. Compensate for torso motion
// during the contact phase so the weight stays on the supporting leg.
function strideLeg(leg, classic, pivot, s, forward, flight, push, ready, step, run) {
  inv.copy(pivot.quaternion).invert()
  if (classic) {
    const arc = -0.81 * forward - 0.27 * push + 0.134 * flight
    leg.rotation.set(arc, s * 0.044, s * 0.028)
    leg.quaternion.premultiply(inv)
    center.set(s * 0.017, -0.477, 0.107)
    leg.position.set(
      s * (0.337 + 0.033 * step + 0.017 * run),
      0.214 + 0.147 * flight + ready + max(0, arc) * 0.101,
      0.083 + 0.45 * forward + 0.244 * push
    )
  } else {
    leg.rotation.set(-0.87 * forward - 0.82 * push, 0, s * (0.076 + 0.035 * run + 0.07 * step))
    center.set(0, -legDrop, 0)
    leg.position.set(
      s * (0.294 + 0.035 * step + 0.016 * run),
      legRadius + 0.131 * flight + ready,
      0.021 + 0.33 * forward + 0.216 * push
    )
  }
  center.applyQuaternion(leg.quaternion)
  leg.position.sub(pivot.position).applyQuaternion(inv).divide(pivot.scale).sub(base).sub(center)
}

// Blend the paw targets in shoulder space. The skinned sleeve and the
// socket for tools follow that exact same arc.
const upper = new T.Quaternion(),
  lower = new T.Quaternion(),
  origin = new T.Vector3()
const target = new T.Vector3()
function guide(m, s, point, w) {
  const arm = m.parts['Arm' + s],
    elbow = m.parts['Elbow' + s]
  upper.copy(arm.quaternion)
  lower.copy(elbow.quaternion)
  origin.copy(arm.position)
  reach(m, s, point)
  // Bare paws follow the forearm. The helper also supports level grips
  // for props, but counter-rotating a free wrist would fold the plush tip.
  m.parts['Paw' + s].quaternion.identity()
  arm.quaternion.slerp(upper, 1 - w)
  elbow.quaternion.slerp(lower, 1 - w)
  arm.position.lerp(origin, 1 - w)
}

function express(m, t, b, hit, down, effort, air) {
  const { Eyes, Lids, Tuft, Tongue, BillLower } = m.parts
  const blink = Math.pow(max(0, cos(t * 1.66 + m.id * 1.63 + 0.32 * sin(0.81 * t))), 196)
  const close = max(blink, smooth(down, 0.19, 0.6), smooth(hit, 0.39, 0.83))
  Eyes.scale.y = 1 - 0.97 * close
  Eyes.visible = close < 0.75
  Lids.visible = !Eyes.visible
  if (Tuft) Tuft.rotation.x = m.inertia.flop * 0.94 + 0.089 * sin(b * 2.4)
  if (Tongue) {
    Tongue.scale.y = 0.78 + 0.193 * sin(2.82 * b) + 0.349 * effort
    Tongue.visible = down < 0.4 && hit < 0.16
    Tongue.rotation.z = 0.18 * sin(b * 3.1)
  }
  if (BillLower)
    BillLower.rotation.x = 0.027 + 0.037 * sin(1.2 * b) + 0.221 * hit + 0.13 * air + 0.137 * effort
}

// Only desired joint angles are authored here. During a loss of balance
// the world solver takes control and eases its motors back in on support.
export function animate(m, f, t, dt, yaw, lean, lobby) {
  const { pivot, parts } = m
  const d = balance(m, f, t, dt, yaw)
  const b = t * (2.41 + 0.083 * m.id) + f.i * 1.35
  const down = f.down || 0,
    hit = f.hit || 0,
    grab = f.hold || 0,
    kick = f.kick || 0
  const air = f.on === false ? smooth(f.y - (f.ground || 0), 0, 0.28) : 0
  const run = (f.run || 0) * (1 - air) * (1 - down)
  // Travelling distance, rather than wall clock time, drives foot contacts.
  const phase = f.steps?.phase ?? (f.walk || 0) * 2.98
  const walkWeight = (f.steps?.weight ?? run) * (1 - air) * (1 - down)
  const race = f.steps?.run ?? run
  const sprint = (f.steps?.sprint || 0) * walkWeight
  const pace = walkWeight * (0.61 + 0.39 * race)
  const crouch = f.preload || 0
  const stagger = (f.stagger || 0) * (1 - down)
  const loadWeight = f.grip?.load || 0
  const drift = Math.min(1, Math.abs(d.turn) * 1.75)
  const launch = air * Math.max(-1, Math.min(1, (f.vy || 0) / 9))
  const braced = stagger * Math.sin(Math.PI * stagger)
  const stepAside = ((f.braceX || 0) * cos(yaw) - (f.braceZ || 0) * sin(yaw)) * braced
  const stepBack = ((f.braceX || 0) * sin(yaw) + (f.braceZ || 0) * cos(yaw)) * braced
  d.phase = phase
  d.run = run
  const stride = sin(phase) * pace
  const support = cos(phase - 0.145) * pace
  const brake = (f.steps?.brake || 0) * walkWeight
  const shoulders = sin(phase - 0.153) * pace
  const breath = sin(b)
  const hand = f.hand || 1
  const { load, drive, follow, step, hip, waist, chest, settle, foot } = swing(f.punch)
  const ready = f.punch > 0 && !f.by && grab < 0.05 && !lobby
  m.guard =
    hit || lobby || f.by || kick || grab > 0.05
      ? 0
      : T.MathUtils.damp(m.guard || 0, Number(ready), ready ? 17 : 12, dt)
  const amount = max(load, drive, follow, step, m.guard * 0.32)
  const pulling = hand * (0.685 * load - 0.98 * chest - 0.31 * follow)
  const impact = f.reaction?.angle ?? f.impactAngle ?? yaw + PI
  // A short compression wave travels from the struck level into the base.
  const reaction = f.reaction
  const wave = (delay, omega, loss) => {
    if (!reaction || reaction.age < delay) return 0
    const age = reaction.age - delay
    return reaction.amount * sin(age * omega) * Math.exp(-loss * age) * 1.73
  }
  const high = reaction?.high ?? 0.5
  const headShock = wave(0.034 * (1 - high), 22, 10) * (0.58 + 0.42 * high)
  const ribs = wave(0.006 + 0.024 * (1 - high), 19, 8.6)
  const belly = wave(0.021 + 0.035 * high, 16, 8.6)
  const hipShock = wave(0.041 + 0.047 * high, 16, 7.9)
  const limbs = wave(0.044, 18, 7.33)
  const braceStep =
    reaction && !f.tumble && !f.by
      ? smooth(reaction.amount, 0.38, 0.81) *
        smooth(reaction.age, 0.025, 0.146) *
        (1 - smooth(reaction.age, 0.197, 0.476))
      : 0
  const rise = f.tumble?.progress || 0
  const curl = Math.sin(PI * rise)
  const brace = ramp(rise, 0.035, 0.302) * (1 - ramp(rise, 0.52, 0.872))
  const side = f.tumble?.hand || 1
  const faceUp = f.tumble?.pose === 'back'
  const tilt = f.tumble?.pose === 'front' ? 1 : faceUp ? -1 : 0
  const loadPull = (f.grip?.tension || 0) * loadWeight
  const carryUp = (f.grip?.lift || 0) * loadWeight
  const lateral = sin(impact - yaw),
    backward = cos(impact - yaw)
  const recoil = reaction ? 0.36 * ribs + 0.128 * belly : down * (f.heavy ? 0.87 : 0.491) + hit * 0.301
  const closeTarget =
    f.palm && f.punch
      ? 1 - smooth(Math.hypot(f.palm.x - f.x, f.palm.z - f.z) / (f.physical?.size || 1), 0.89, 1.64)
      : 0
  const motion = hand * (0.212 * waist + 0.106 * follow - 0.184 * load - 0.052 * settle)
  const twist = pulling + hand * 0.069 * settle
  const idle = (1 - run) * (1 - air) * (1 - amount) * (1 - down)
  const watch = sin(b * 0.583) * sin(b * 0.286)
  const curious = idle * (0.086 * sin(b * 0.572) + 0.054 * sin(b * 0.257))
  const runBounce = -cos(2 * phase + 1.16) * pace * (1 - 0.72 * smooth(f.steps?.speed || 0, 8.5, 11.5))
  const fling = f.toss || 0,
    liftPaws = grab * Number(f.held?.i !== undefined)
  const toss = sin(fling * PI)
  const pelvis =
    -0.205 * curl -
    0.079 * loadPull -
    0.059 * Math.abs(belly) -
    0.149 * crouch -
    0.064 * stagger -
    0.035 * loadWeight +
    0.016 * breath +
    (0.064 + 0.009 * sprint) * runBounce -
    0.059 * brake -
    0.139 * load -
    0.063 * step -
    0.162 * down -
    0.059 * hit -
    d.land -
    0.089 * liftPaws -
    0.064 * toss
  pivot.position.set(
    -0.084 * side * brace +
      0.064 * hipShock * lateral +
      stepAside * 0.119 +
      motion * 0.512 -
      support * (0.091 - 0.022 * race) +
      0.035 * watch * idle,
    1 + pelvis,
    (0.196 - 0.151 * closeTarget) * foot +
      0.078 * follow -
      0.192 * load -
      0.014 * carryUp +
      0.093 * curl +
      0.041 * run +
      0.083 * stepBack
  )
  const compress = T.MathUtils.clamp(
    0.099 * crouch +
      0.024 * brake -
      0.021 * runBounce +
      0.051 * hit +
      0.039 * Math.max(0, belly) +
      0.047 * curl +
      0.032 * loadPull +
      0.8 * d.land +
      0.044 * load +
      0.029 * liftPaws -
      0.034 * drive -
      0.031 * air -
      0.033 * launch,
    -0.081,
    0.141
  )
  const height = (1 + 0.013 * breath) * (1 - compress)
  const width = 1 / Math.sqrt(height)
  pivot.scale.set(width * (1 + 0.007 * breath), height, width * (1 + 0.01 * breath))
  pivot.rotation.set(
    (0.336 + 0.127 * tilt) * curl +
      0.197 * crouch -
      0.023 * carryUp +
      0.097 * loadPull -
      0.042 * loadWeight +
      0.103 * stepBack +
      0.061 * launch +
      0.226 * run +
      0.074 * sprint -
      0.114 * brake +
      (0.181 - 0.198 * closeTarget) * chest +
      0.079 * follow -
      0.162 * load -
      0.361 * kick +
      backward * recoil -
      0.122 * air +
      d.tip +
      0.228 * d.surge +
      1.637 * d.land -
      0.216 * liftPaws +
      0.294 * toss,
    0.173 * shoulders +
      twist -
      0.48 * d.turn +
      (reaction?.spin || 0) * 0.308 * ribs +
      0.234 * side * brace +
      0.284 * hand * kick +
      0.048 * sin(0.52 * b) +
      0.103 * toss,
    curious * 0.462 +
      -0.123 * support -
      0.137 * side * brace +
      (f.spin || 0) +
      lean * 0.16 -
      motion -
      lateral * recoil +
      d.bank -
      0.11 * stepAside,
    'YXZ'
  )
  // The pivot is the thorax. Pelvis is expressed relative to that
  // frame so the support leg can advance before the shoulder rotates.
  if (parts.Pelvis) {
    const p = parts.Pelvis
    p.rotation.set(
      0.069 * hip - 0.55 * pivot.rotation.x + 0.143 * backward * hipShock - 0.146 * curl,
      hand * (0.432 * load - 0.587 * hip - 0.158 * follow) -
        twist -
        0.335 * shoulders +
        0.582 * d.turn +
        0.078 * side * brace,
      -0.59 * pivot.rotation.z - 0.112 * lateral * hipShock - 0.066 * hand * hip,
      'YXZ'
    )
    if (parts.Waist) {
      parts.Waist.rotation.set(
        -0.217 * pivot.rotation.x + 0.069 * belly * backward,
        hand * (0.558 * load - 0.762 * waist - 0.209 * follow) - twist - 0.202 * shoulders + 0.263 * d.turn,
        -0.276 * pivot.rotation.z - 0.087 * lateral * belly,
        'YXZ'
      )
      parts.Chest.rotation.set(
        0.043 * ribs * backward,
        -0.041 * hand * follow,
        -0.047 * ribs * lateral,
        'YXZ'
      )
    }
  }
  const fallen = f.by ? d.carry : 1 - recovery(f)
  trail(m, run, stride, phase, t, dt)
  const flinch = hit * (1 - fallen)
  const headTilt =
    d.pitch +
    (reaction?.amount ? 0.346 * headShock : 0.19 * flinch) * backward +
    (0.17 - 0.261 * tilt) * brace
  parts.Face.rotation.set(
    (lobby ? -0.237 : -0.097) +
      0.056 * sin(b + 0.47) -
      0.032 * run -
      0.052 * sprint +
      0.049 * runBounce -
      0.161 * drive +
      0.057 * load -
      0.117 * air +
      headTilt +
      0.146 * fallen +
      0.051 * idle * watch -
      0.16 * toss,
    (0.218 * watch + (f.glance || 0)) * idle -
      twist * (0.696 - 0.101 * closeTarget) -
      0.178 * stride +
      0.681 * d.turn +
      0.102 * fallen * lateral,
    curious +
      0.087 * shoulders +
      lean * 0.25 +
      0.156 * motion -
      lateral * (reaction?.amount ? 0.301 * headShock : 0.189 * flinch) +
      d.roll -
      0.175 * fallen * backward,
    'YXZ'
  )
  express(m, t, b, hit, max(down, fallen), max(run, drive), air)
  parts.Tail.rotation.y =
    0.22 * stride +
    0.15 * shoulders +
    -twist * 0.26 +
    d.turn * 0.844 +
    (m.id === 0 ? 0.36 : 0.08) * Math.pow(max(0, cos(0.795 * t + f.i)), 8) * sin(t * 8)
  parts.Tail.rotation.x = 0.033 * breath + 0.278 * air + d.flop - 0.296 * down
  for (const s of sides) {
    const same = s === hand
    const arm = parts['Arm' + s],
      elbow = parts['Elbow' + s],
      paw = parts['Paw' + s],
      ear = parts['Ear' + s]
    if (arm.userData.rest) arm.position.copy(arm.userData.rest)
    arm.scale.setScalar(1)
    paw.quaternion.identity()
    const glide = air * (1 - fallen) * (1 - 0.29 * launch)
    // Advance the target in proportion to cadence. The free forearm still
    // follows the spring in the shoulder rather than reversing on a beat.
    const pendulum = sin(phase + 0.17 + 0.154 * race)
    // Round off the extremes. The elbow trails the shoulder and opens as
    // the arm sweeps behind the flank, clear of the belly.
    const sweep = pendulum * (1.085 - 0.085 * pendulum * pendulum) * pace
    const reachBack = s * sin(phase - 0.12) * pace
    elbow.rotation.set(
      -0.136 -
        0.154 * run -
        0.032 * sprint -
        0.087 * cos(b + s) -
        0.277 * grab -
        0.42 * hit +
        0.126 * reachBack -
        0.294 * d.land,
      0,
      0
    )
    arm.rotation.set(
      0.397 * crouch +
        0.177 * launch +
        (0.665 + 0.092 * race + 0.083 * sprint) * s * sweep -
        0.065 * run -
        0.059 * sprint +
        0.35 * limbs * backward -
        0.274 * loadPull -
        0.048 +
        0.092 * (1 - 0.76 * walkWeight) * cos(b * 0.87 + s) -
        0.332 * glide -
        1.461 * grab +
        0.539 * s * kick +
        0.34 * s * down +
        0.27 * d.surge +
        d.tip * 0.97,
      s * 0.11 + 0.144 * d.turn,
      s *
        (0.23 * stagger +
          0.34 * Math.max(0, limbs) +
          0.118 * drift +
          0.162 +
          0.046 * sin(b + 0.7) +
          glide * (0.88 + 0.171 * s) +
          down * 0.532 +
          hit * 0.324 +
          0.085 * run +
          d.land * 1.54) +
        d.bank * 0.413
    )
    if (amount > 0.001) {
      // Long arc in rib space. During the load the whole arm trails the
      // shoulder. At extension +X has already turned into world forward.
      if (same) {
        const u = 1 - (f.punch || 0)
        const wind = ramp(u, 0, 0.225) * (1 - ramp(u, 0.29, 0.462))
        const wide = ramp(u, 0.216, 0.389) * (1 - ramp(u, 0.409, 0.527))
        target.set(
          s * (0.76 + 0.24 * wind + 0.545 * wide + 0.438 * drive - 0.107 * follow),
          0.86 + 0.432 * wind + 0.373 * wide + 0.565 * drive + 0.167 * follow,
          0.33 - 1.18 * wind - 0.315 * wide + 0.406 * drive + 0.191 * follow
        )
      } else
        target.set(
          s * (0.702 + 0.263 * chest - 0.039 * load),
          0.942 + 0.421 * load + 0.174 * chest,
          0.366 + 0.383 * load - 1.067 * chest - 0.128 * follow
        )
      const root = arm.userData.rest || arm.position
      target.sub(root).clampLength(0.38, 1.032).add(root)
      guide(m, s, target, smooth(amount, 0, 0.89))
    } else if (liftPaws > 0.003 || fling > 0.001) {
      target.set(s * (0.592 + 0.186 * toss), 1.959 - 0.533 * toss, 0.981 + 0.101 * toss)
      guide(m, s, target, min(1, liftPaws + smooth(fling, 0, 0.57)))
    }

    if (brace > 0.001) {
      // A bent, planted arm helps the posture controller bring the trunk up.
      const anchor = s === side
      guide(
        m,
        s,
        target.set(
          s * (anchor ? 0.817 : 0.699),
          0.626 + 0.394 * (1 - rise),
          tilt * 0.668 + (anchor ? -0.077 : 0.237)
        ),
        brace * (anchor ? 1 : 0.79)
      )
    }
    if (ear) {
      const brim = m.hat === 2,
        fitted = !!m.hat && m.hat !== 3
      const twitch = Math.pow(max(0, cos(0.912 * t + 2 * s + f.i)), 79) * 0.174
      const free = (m.id === 1 ? 1.19 : 0.76) * (fitted ? 0.49 : 1)
      ear.rotation.set(
        0.067 * sin(b + 2) +
          0.19 * step -
          0.19 * run -
          0.104 * sprint -
          0.239 * hit +
          (brim ? 0.22 : 0) +
          free * (d.flop - 0.29 * fallen + twitch),
        0.015 + 0.17 * d.turn,
        s *
          ((fitted ? (m.id === 1 ? 0.117 : 0.186) : 0.03) +
            0.055 * sin(b + 0.52) +
            0.1 * air +
            0.117 * down) +
          lean * 0.46 +
          free * (d.sway + s * twitch)
      )
    }
    const forward = s * stride + 0.195 * s * d.turn * walkWeight
    const flight = max(0, cos(phase) * s) * walkWeight * (0.616 + 0.519 * race)
    const leg = parts['Leg' + s]
    const tuck = same ? kick : 0
    if (air > 0 || down > 0.02 || f.by || kick > 0 || fallen > 0.01) {
      if (m.classic) leg.position.set(0.32 * s, 0.577 + 0.092 * tuck, 0.192 * tuck)
      else leg.position.set(0.294 * s, 0.362 + 0.092 * tuck, 0.021 + 0.254 * tuck)
      const flutter = (d.bank + s * d.tip) * 0.6
      leg.rotation.set(
        (-0.233 * air - s * 0.583 * air - launch * 0.214) * (1 - fallen) -
          0.486 * down +
          0.586 * flutter * fallen -
          (0.624 + 0.24 * s * side) * curl -
          1.31 * tuck,
        s * 0.083 * fallen,
        s * (0.184 * down + 0.219 * air + 0.264 * fallen)
      )
    } else {
      strideLeg(
        leg,
        m.classic,
        pivot,
        s,
        forward + stepBack * (s === hand ? 1 : -0.28),
        flight + (s === hand ? braced * 0.79 : 0),
        same ? step : -0.38 * follow,
        same ? 0.068 * load : 0.072 * drive * (1 - load),
        step,
        run
      )
    }
    if (braceStep > 0) {
      const catching = s === (Math.abs(lateral) > 0.19 ? Math.sign(lateral) : reaction.arm)
      const drive = braceStep * (catching ? 1 : -0.31)
      leg.position.x += lateral * drive * 0.163
      leg.position.z += backward * drive * 0.211
      leg.position.y += catching ? 0.079 * braceStep : 0
      leg.rotation.x -= 0.503 * drive * backward
      leg.rotation.z += 0.269 * drive * lateral
    }
  }
  if (f.flip) somersault(m, f.flip)
  else if (f.dance) perform(m, f.dance)
}

export function perform(m, move) {
  dancePose(m, move, guide)
}

const pitchAxis = new T.Vector3(1, 0, 0)
const euler = new T.Euler()
function somersault(m, move) {
  const { parts: p, pivot } = m
  const u = move.flight / airTime
  const rise = ramp(move.age, 0, crouchTime)
  const recover = move.landed < 0 ? 0 : ramp(move.landed, 0, landingTime)
  const flight = ramp(u, 0, 0.112) * (1 - ramp(u, 0.794, 1))
  const press = rise * (1 - ramp(u, 0, 0.087))
  const landing = move.landed >= 0 ? 1 - recover : ramp(u, 0.91, 1)
  const pull = rise * (1 - recover)
  const curl = ramp(u, 0.215, 0.42) * (1 - ramp(u, 0.566, 0.838))
  const kick = ramp(u, 0.018, 0.131) * (1 - ramp(u, 0.186, 0.361))
  const angle = flipAngle(move.flight)
  const bend = (part, x, y, z, w = pull) => {
    q.setFromEuler(euler.set(x, y, z, 'YXZ'))
    part.quaternion.slerp(q, w)
  }
  const bendAtBelt = 0.34 * press + 0.292 * landing + 0.092 * curl
  bend(pivot, bendAtBelt, -0.139 * move.side * kick, 0)
  pivot.quaternion.premultiply(q.setFromAxisAngle(pitchAxis, angle))
  // Keep the chest over the ballistic centre. Rotating an actor about
  // the ground origin instead would send its head through the floor.
  center.set(0, 0.38, 0).applyQuaternion(pivot.quaternion)
  target.set(0, 1.38 - 0.185 * press - 0.122 * landing, 0.038 * press + 0.035 * landing).sub(center)
  pivot.position.lerp(target, pull)
  bend(p.Pelvis, -0.21 * press - 0.366 * curl + 0.21 * kick, 0, 0)
  bend(p.Waist, -0.18 * curl + 0.112 * kick, 0, 0)
  bend(p.Chest, 0, 0, 0)
  bend(p.Face, -0.24 * press - 0.36 * kick + 0.41 * curl - 0.21 * landing, 0.085 * move.side * kick, 0)
  for (const s of sides) {
    const lead = move.side === s
    // Open the leading leg, fold the other against the haunch, then
    // compact both and reach down well before the plane of the deck.
    const leg = p['Leg' + s]
    const reach = lead ? kick : 0
    const swing =
      -0.166 * flight -
      (lead ? 1.11 : -0.38) * kick -
      0.793 * curl +
      0.27 * ramp(u, 0.628, 0.8) * (1 - ramp(u, 0.8, 0.926))
    bend(leg, swing, 0, s * (0.09 + 0.201 * flight), flight)
    leg.position.lerp(
      target.set(
        s * 0.314,
        (m.classic ? 0.563 : 0.364) + 0.048 * reach,
        0.209 * reach + 0.155 * curl + 0.039
      ),
      flight
    )
    guide(
      m,
      s,
      target.set(
        s * (0.775 + 0.56 * flight - 0.39 * curl),
        0.775 + 0.61 * flight + 0.534 * kick + 0.134 * s * move.side * kick,
        -0.588 * press + 0.499 * curl + 0.288 * landing - 0.305 * kick
      ),
      pull
    )
  }
}

export function sit(m, t, weight = 1, ride = false) {
  const { pivot, parts } = m
  const blend = (object, x, y, z) => {
    q.setFromEuler(new T.Euler(x, y, z))
    object.quaternion.slerp(q, weight)
  }
  const sway = sin(t * 1.66) * 0.021
  const push = Math.sin(PI * weight)
  const squat = 1 - 0.041 * weight - 0.066 * push
  const wide = 1 / Math.sqrt(squat)
  pivot.scale.multiply(target.set(wide, squat, wide))
  pivot.position.z += 0.131 * push
  pivot.position.y -= 0.072 * push
  if (parts.Pelvis) blend(parts.Pelvis, -0.291 * push - 0.123 * weight, 0, -sway)
  if (parts.Waist) blend(parts.Waist, -0.147 * push, 0.05 * sway, 0)
  blend(pivot, 0.382 * push - 0.053 + 0.022 * cos(t * 2), 0.052 * sin(t * 1.16), sway)
  pivot.position.lerp(new T.Vector3(0, 0.96 + 0.007 * sin(t * 2.5), 0), weight)
  blend(parts.Face, -0.097 + 0.032 * sin(t * 2.29), 0.18 * sin(t * 1.39), sway * 2)
  for (const s of sides) {
    const leg = parts['Leg' + s]
    const pendulum =
      (0.16 + 0.028 * sin(t * 0.816)) * sin(t * 3.26 + s * 1.34) + 0.029 * sin(5.81 * t) + 0.143 * push
    // Slide both hip anchors towards the front seam of the belly before
    // swinging the whole leg out over the cushion.
    if (m.classic) {
      leg.position.lerp(new T.Vector3(s * 0.313, 0.512, 0.412), weight)
      blend(leg, -0.424 + 0.55 * pendulum, s * 0.044, 0)
    } else {
      // Panda has a flatter lower belly than the other three animals.
      leg.position.lerp(new T.Vector3(s * 0.313, 0.365, m.id === 2 ? 0.378 : 0.418), weight)
      blend(leg, -1.058 + pendulum, s * 0.067, 0)
    }
    const arm = parts['Arm' + s],
      elbow = parts['Elbow' + s]
    const saved = arm.quaternion.clone(),
      lowerQ = elbow.quaternion.clone(),
      rest = arm.position.clone()
    reach(
      m,
      s,
      new T.Vector3(
        s * (ride ? 0.739 : 0.824),
        0.447 + 0.019 * cos(t * 2.1 + s),
        0.308 + 0.035 * sin(t * 1.47 + s)
      )
    )
    arm.quaternion.slerp(saved, 1 - weight)
    elbow.quaternion.slerp(lowerQ, 1 - weight)
    arm.position.lerp(rest, 1 - weight)
  }
  m.shade.visible = m.shoe.visible = false
}

// The car is the moving support. Lean into the turn, with both palms
// remaining on the baked wheel rim in the local frame of stages.kart.
export function steerKart(m, f, dt) {
  const d = m.inertia
  const accel = ((f.speed || 0) - (d.previousSpeed || 0)) / Math.max(1 / 90, dt)
  d.previousSpeed = f.speed || 0
  d.driver = T.MathUtils.damp(d.driver || 0, T.MathUtils.clamp(accel * 0.058, -0.27, 0.184), 15, dt)
  const lateral = T.MathUtils.clamp(d.turn * 0.528, -0.173, 0.173)
  m.pivot.rotation.set(0.116 - d.driver, 0, lateral)
  if (m.parts.Pelvis) m.parts.Pelvis.rotation.set(0.42 * d.driver, -0.34 * d.turn, -0.61 * lateral)
  m.pivot.position.y -= 0.103 + 0.026 * Math.abs(lateral)
  m.parts.Face.rotation.z -= lateral * 0.73
  m.parts.Face.rotation.x += d.driver * 0.42
  inv.copy(m.pivot.quaternion).invert()
  for (const s of sides) {
    target
      .set(s * 0.194 * 0.83, 0.674 * 0.83 - 0.33, 0.457 * 0.83)
      .divideScalar(0.539)
      .sub(m.pivot.position)
      .applyQuaternion(inv)
      .divide(m.pivot.scale)
      .sub(base)
    reach(m, s, target)
    const leg = m.parts['Leg' + s]
    leg.rotation.x = -0.947
    leg.position.z = 0.186
  }
}
