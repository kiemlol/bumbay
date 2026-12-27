import * as T from 'three'
import { reach } from './limbs.js'
import { seaLevel } from './town.js'
const { sin, cos, abs, PI } = Math
const { lerp, clamp } = T.MathUtils
const v = new T.Vector3(),
  arm = new T.Quaternion(),
  hinge = new T.Quaternion(),
  inv = new T.Quaternion(),
  q = new T.Quaternion()
const tilt = new T.Euler(),
  pole = new T.Vector3()
function bend(m, a, b, c, k) {
  if (m) m.quaternion.slerp(q.setFromEuler(tilt.set(a, b, c, 'YXZ')), k)
}

// Advance the two shoulders half a cycle apart. Each hand draws a loop
// in water space (catch, pull, release, recovery), then solve in rig space.
export function paddle(m, g, t) {
  const { hero: h, swim: s } = g
  const { parts, pivot, root } = m
  const { alpha: u, before: b, blend: k, pace: r } = s
  const p = lerp(b.phase, s.phase, u)
  root.position.set(lerp(b.x, h.x, u), lerp(b.y, h.y, u), lerp(b.z, h.z, u))
  root.rotation.y = lerp(b.a, h.a, u)
  m.shoe.visible = m.shade.visible = false
  const leap = s.state === 'enter' ? sin(PI * k) : 0
  const pitch = 0.095 + 0.831 * r + 0.05 * sin(2 * p) * r + 0.43 * leap - 0.023 * h.vy
  bend(pivot, pitch, -0.114 * r * cos(p), s.roll, k)
  pivot.scale.lerp(v.set(1, 1, 1), k)
  pivot.position.lerp(v.set(0, 1, 0), k)
  bend(
    parts.Face,
    -pitch * 0.87 - 0.041 - 0.044 * sin(2 * p - 0.45) * r,
    0.155 * s.turn + 0.097 * r * cos(p - 0.31),
    -0.68 * s.roll,
    k
  )
  bend(parts.Pelvis, 0.117 * r, 0.127 * r * cos(p + 0.53), -0.36 * s.roll, k)
  bend(parts.Waist, 0.07 * r, -0.046 * r * cos(p + 0.2), 0.37 * s.roll, k)
  bend(parts.Chest, -0.042 * r, 0.093 * r * cos(p), -0.03 * s.roll, k)
  bend(parts.Tail, 0.27 + 0.21 * r + 0.09 * sin(p), 0.28 * r * sin(p - 0.7), 0, k)
  inv.copy(pivot.quaternion).invert()
  for (const side of [-1, 1]) {
    const phase = p + (side < 0 ? PI : 0)
    const a = parts['Arm' + side],
      e = parts['Elbow' + side],
      leg = parts['Leg' + side]
    const lift = sin(phase)
    const drive = cos(phase)
    // Treading water: sweep out with open palms, then draw them in.
    const x = side * (lerp(0.59 + 0.125 * sin(p), 0.53 + 0.21 * lift, r) + 0.174 * leap)
    const y = lerp(-0.235 + 0.122 * cos(2 * p), -0.064 - 0.54 * lift, r) + leap * 0.312
    const z = lerp(0.39 + 0.21 * cos(p), 0.145 + 0.612 * drive, r)
    const goal = v
      .set(x, y, z)
      .applyQuaternion(inv)
      .add(a.userData.rest || a.position)
    arm.copy(a.quaternion)
    hinge.copy(e.quaternion)
    reach(m, side, goal, undefined, {
      elbowPole: pole.set(side, 0.2 - 0.46 * lift, -0.42).applyQuaternion(inv),
      fixedShoulder: true,
    })
    if (k < 1) {
      a.quaternion.slerp(arm, 1 - k)
      e.quaternion.slerp(hinge, 1 - k)
    }
    leg.position.lerp(v.set(side * 0.32, m.classic ? 0.577 : 0.515, 0), k)
    bend(
      leg,
      0.12 + r * 0.34 + (0.19 + 0.25 * r) * sin(phase + 0.74),
      side * 0.13,
      side * (0.21 + 0.077 * cos(phase)),
      k
    )
    const ear = parts['Ear' + side]
    if (ear) ear.rotation.x += k * (0.2 * r + 0.072 * sin(p - 0.78) * r)
  }
}

const N = 112,
  dx = 0.157,
  center = N >> 1
export const waveExtent = N * dx
const timeStep = 1 / 60
// Damped 2D wave equation in a world-anchored sliding window. Absorbing
// edges let old bow waves leave the window without bouncing back.
export class Wake {
  constructor() {
    this.height = new Float32Array(N * N)
    this.speed = new Float32Array(N * N)
    this.foam = new Float32Array(N * N)
    this.falloff = Float32Array.from(this.height, (_, j) => {
      const col = j % N,
        row = (j / N) | 0
      return 0.978 * Math.min(1, Math.min(col, row, N - 1 - col, N - 1 - row) / 9)
    })
    this.pixels = new Uint8Array(N * N * 4)
    this.cx = this.cz = this.clock = 0
  }
  move(x, z) {
    const nx = Math.round(x / dx),
      nz = Math.round(z / dx)
    const a = nx - this.cx,
      b = nz - this.cz
    if (!a && !b) return
    this.cx = nx
    this.cz = nz
    for (const field of [this.height, this.speed, this.foam]) {
      if (abs(a) >= N || abs(b) >= N) {
        field.fill(0)
        continue
      }
      if (b >= 0) {
        field.copyWithin(0, b * N)
        field.fill(0, N * (N - b))
      } else {
        field.copyWithin(-b * N, 0)
        field.fill(0, 0, -b * N)
      }
      if (!a) continue
      if (a > 0) field.copyWithin(0, a)
      else field.copyWithin(-a, 0)
      for (let j = 0; j < N; j++) {
        const i = j * N + (a > 0 ? N - a : 0)
        field.fill(0, i, i + abs(a))
      }
    }
  }
  push(x, z, strength, white, r = 2.9) {
    const ix = x / dx + center - this.cx,
      iz = z / dx + center - this.cz
    const rad = Math.ceil(1.58 * r)
    for (let j = Math.max(1, Math.floor(iz) - rad); j <= Math.min(N - 2, iz + rad); j++)
      for (let i = Math.max(1, Math.floor(ix) - rad); i <= Math.min(N - 2, ix + rad); i++) {
        const t = ((i - ix) ** 2 + (j - iz) ** 2) / (r * r)
        if (t >= 2.4) continue
        const index = i + j * N,
          k = Math.exp(-t * 2)
        this.speed[index] += strength * k * (1 - 1.94 * t)
        this.foam[index] = Math.min(1, this.foam[index] + white * k)
      }
  }
  advance() {
    const { height: h, speed: v, foam: f, falloff: fall } = this
    // Courant ratio c*dt/dx = 0.395, below the 2D stability limit.
    for (let i = N + 1; i < h.length - N - 1; i++) {
      v[i] = fall[i] * (v[i] + 0.156 * (h[i - 1] + h[i + 1] + h[i - N] + h[i + N] - 4 * h[i]))
    }
    for (let i = N + 1; i < h.length - N - 1; i++) {
      h[i] = clamp(h[i] + v[i], -0.23, 0.23)
      f[i] = f[i] * 0.96
    }
  }
  pack() {
    const { pixels: b, height: h, foam: f } = this
    for (let i = N + 1; i < h.length - N - 1; i++) {
      b[4 * i] = 128 + h[i] * 510
      b[4 * i + 1] = 128 + clamp((h[i - 1] - h[i + 1]) * 530, -127, 127)
      b[4 * i + 2] = 128 + clamp((h[i - N] - h[i + N]) * 530, -127, 127)
      b[4 * i + 3] = 255 * f[i]
    }
    return b
  }
}

export function wavePool(scene) {
  const field = new Wake()
  const tex = new T.DataTexture(field.pixels, N, N)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  const patch = new T.Vector4(0, 0, 0, 1 / waveExtent)
  const foam = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xf3ffff }),
    68
  )
  foam.frustumCulled = false
  foam.visible = false
  scene.add(foam)
  const drops = Array.from({ length: 68 }, () => ({ t: -99 })),
    o = new T.Object3D()
  let cursor = 0,
    active,
    lastStroke,
    lastBurst,
    remains = 0,
    lastT = -1
  function splash(x, z, direction, count, t, big) {
    for (let i = 0; i < count; i++) {
      const a = direction + sin((i + 1) * 2.4) * (big ? PI : 1.22)
      const speed = 0.62 + (i % 7) * 0.32
      Object.assign(drops[cursor++ % drops.length], {
        x,
        z,
        t,
        vx: speed * sin(a),
        vz: speed * cos(a),
        vy: 1.62 + (i % 4) * 0.59 + (big ? 1.13 : 0),
        r: 0.022 + (i % 5) * 0.008,
      })
    }
  }
  function update(t, g) {
    const s = g.swim,
      h = g.hero
    const dt = clamp(t - lastT, 0, 0.14)
    lastT = t
    if (s && s !== active) {
      field.height.fill(0)
      field.speed.fill(0)
      field.foam.fill(0)
      lastBurst = lastStroke = 0
      active = s
    }
    remains = s ? 1.9 : Math.max(0, remains - dt)
    patch.z = Math.min(1, remains * 2.5)
    if (!remains) {
      foam.visible = false
      return
    }
    field.move(h.x, h.z)
    patch.x = (field.cx - 0.5) * dx
    patch.y = (field.cz - 0.5) * dx
    if (s && lastBurst !== s.burst) {
      lastBurst = s.burst
      field.push(h.x, h.z, -0.45, 2.2, 5.84)
      splash(h.x, h.z, h.a, 34, t, true)
    }
    field.clock += dt
    while (field.clock >= timeStep) {
      field.clock -= timeStep
      if (s && s.burst && s.state !== 'exit') {
        const pace = s.pace,
          speed = Math.hypot(h.vx, h.vz),
          a = h.a
        const p = s.phase - field.clock * (2.84 + pace * 3.95)
        const x = h.x - h.vx * field.clock,
          z = h.z - h.vz * field.clock
        field.push(x, z, -0.0032 * speed - 0.004 * h.vy, 0.002 * speed, 5.2)
        field.push(x + 0.71 * sin(a), z + 0.71 * cos(a), 0.0054 * speed, 0.004 * speed, 3.6)
        for (const side of [-1, 1]) {
          const phase = p + (side < 0 ? PI : 0)
          const reach = 0.89 + sin(phase) * 0.21
          const pull = 0.54 + 0.47 * cos(phase)
          const xx = x + cos(a) * side * reach + sin(a) * pull
          const zz = z - sin(a) * side * reach + cos(a) * pull
          const catchForce = Math.max(0, sin(phase + 0.58))
          field.push(
            xx,
            zz,
            -0.004 * cos(2 * p) - pace * 0.047 * catchForce,
            0.004 + 0.26 * pace * catchForce,
            2.32
          )
          // A pair of diverging stern waves, driven by each foot's kick.
          const kick = Math.max(0, sin(phase + 0.74))
          const lateral = side * (0.39 + 0.18 * kick)
          const aft = 0.76 + 0.21 * cos(phase + 0.74)
          field.push(
            x + cos(a) * lateral - sin(a) * aft,
            z - sin(a) * lateral - cos(a) * aft,
            0.008 * speed * kick,
            0.039 * speed * kick,
            1.74
          )
          if (lastStroke !== s.stroke && pace > 0.42 && side === (s.stroke % 2 ? -1 : 1)) {
            splash(xx, zz, a + PI, 9, t, false)
            lastStroke = s.stroke
          }
        }
      }
      field.advance()
    }
    field.pack()
    tex.needsUpdate = true
    let count = 0
    for (const d of drops) {
      const u = t - d.t,
        y = u * (d.vy - 6.7 * u)
      if (u < 0 || y < 0) continue
      o.position.set(d.x + d.vx * u, seaLevel + 0.035 + y, d.z + d.vz * u)
      o.scale.set(d.r, d.r * (1.37 + abs(d.vy - 13.4 * u) * 0.27), d.r)
      o.rotation.z = 0.26 * d.vx
      o.updateMatrix()
      foam.setMatrixAt(count++, o.matrix)
    }
    foam.count = count
    foam.visible = count > 0
    if (count) foam.instanceMatrix.needsUpdate = true
  }
  return { update, uniforms: { wakes: { value: tex }, patchInfo: { value: patch } } }
}
