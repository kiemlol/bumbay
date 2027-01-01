import * as T from 'three'
import { flight } from './balloon.js'
const { sin, cos, PI, max, min } = Math
const { lerp, smoothstep } = T.MathUtils
// Mouth opening in the local face frame, just below each animal's muzzle.
const snouts = [
  [0.308, 1.063, 0.16],
  [0.302, 1.018, 0.13],
  [0.298, 1.006, 0.154],
  [0.344, 0.893, 0.117],
  [0.305, 0.896, 0.128],
  [0.306, 1.066, 0.146],
  [0.294, 1.015, 0.134],
  [0.304, 0.917, 0.137],
  [0.295, 1.118, 0.123],
  [0.23, 0.85, 0.122],
  [0.29, 1.476, 0.216],
]
const sphere = new T.SphereGeometry(1, 24, 16)
function create(m) {
  const face = m.parts.Face
  const [y, z, w] = snouts[m.id]
  const lips = new T.Group()
  lips.position.set(0, y, z)
  lips.rotation.x = 0.29
  face.add(lips)
  function oval(x, y, z, w, h, d, color) {
    const part = new T.Mesh(sphere, new T.MeshBasicMaterial({ color }))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    lips.add(part)
  }
  oval(0, 0, 0, w, 0.117, 0.047, 0x68313a)
  oval(0, 0.006, 0.009, w * 0.9, 0.105, 0.047, 0x2e182e)
  oval(0, -0.052, 0.052, w * 0.61, 0.034, 0.009, 0xf58484)
  const wind = new T.Group()
  wind.position.set(0, y, z + 0.056)
  face.add(wind)
  // Ten tapered, curling ribbons and small glints in one dynamic mesh.
  const positions = [],
    colors = [],
    indices = []
  const white = new T.Color(0xf6ffff),
    blue = new T.Color(0x49c8fc)
  for (let j = 0; j < 10; j++) {
    for (let i = 0; i <= 22; i++) {
      const n = positions.length / 3
      positions.push(0, 0, 0, 0, 0, 0)
      colors.push(white.r, white.g, white.b, blue.r, blue.g, blue.b)
      if (i > 0) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }
  for (let j = 0; j < 24; j++) {
    const n = positions.length / 3
    positions.push(...Array(12).fill(0))
    colors.push(...Array(12).fill(1))
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const geo = new T.BufferGeometry()
  const points = new T.Float32BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', points)
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.renderOrder = 4
  wind.add(mesh)
  const torso = ['Waist', 'Chest', 'Pelvis']
    .map((key) => m.parts[key])
    .filter(Boolean)
    .map((b) => [b, b.scale.clone()])
  const trunk = m.id === 9 && m.parts.Bill ? m.parts.Bill.rotation.clone() : null
  return { torso, lips, wind, points, material, trunk }
}
function stream(air, t, jet) {
  const { points } = air
  let index = 0
  const vertex = (x, y, z) => points.setXYZ(index++, x, y, z)
  for (let j = 0; j < 10; j++) {
    const phase = (t * (jet ? 2.84 : 1.36) + 0.312 * j) % 1
    const turn = j * 2.4 + t * 0.88
    for (let i = 0; i <= 22; i++) {
      const k = i / 22
      const v = min(1, max(0, phase * 1.46 - k * 0.46))
      const u = jet ? v : 1 - v
      const a = turn + u * (jet ? 1.95 : 3.48)
      const w = sin(PI * k) * sin(PI * u) * (jet ? 0.088 : 0.044)
      const radius = (jet ? 0.54 : 1.78) * (0.78 + 0.065 * (j % 4)) * u
      const x = cos(a) * radius,
        y = sin(a) * radius,
        z = u * (jet ? 3.22 : 1.61 + 0.27 * (j % 3))
      vertex(x - w * cos(a), y - w * sin(a), z)
      vertex(x + w * cos(a), y + w * sin(a), z)
    }
  }
  for (let j = 0; j < 24; j++) {
    const q = (t * (jet ? 2.28 : 1.04) + j * 0.618) % 1
    const u = jet ? q : 1 - q
    const a = j * 2.4 + u * 3.26 + t
    const radius = u * (jet ? 0.82 : 1.98) * (0.48 + (j % 7) * 0.092)
    const x = cos(a) * radius,
      y = sin(a) * radius,
      z = u * (jet ? 3.5 : 1.72)
    const size = (0.019 + 0.012 * (j % 4)) * sin(PI * q)
    vertex(x - size, y, z)
    vertex(x, y + size * 1.55, z)
    vertex(x + size, y, z)
    vertex(x, y - size * 1.55, z)
  }
  points.needsUpdate = true
}

export function clearAir(m) {
  const air = m.air
  if (!air?.active) return
  for (const [joint, rest] of air.torso) joint.scale.copy(rest)
  if (air.trunk) m.parts.Bill.rotation.copy(air.trunk)
  air.wind.visible = air.lips.visible = air.active = false
  m.root.rotation.x = m.root.rotation.z = 0
}
export function inflate(m, b) {
  const air = (m.air ??= create(m))
  air.active = true
  const p = flight(b)
  const { fill, rise, jet, mouth } = p
  // Garments use the same chest/waist/pelvis skin weights as the body.
  // None of the limb, neck or skull bones descend from these three joints.
  for (const [joint, rest] of air.torso) {
    const k = fill * (joint === m.parts.Chest ? 0.34 : joint === m.parts.Waist ? 0.46 : 0.27)
    joint.scale.set(rest.x * (1 + k), rest.y, rest.z * (1 + k * 1.08))
  }
  const parts = m.parts
  m.pivot.rotation.z += p.roll
  m.pivot.rotation.x += p.pitch
  m.root.rotation.y += p.yaw
  parts.Face.rotation.y *= 1 - fill
  parts.Face.rotation.x += 0.12 * mouth + 0.21 * rise
  for (const s of [-1, 1]) {
    const arm = parts['Arm' + s]
    arm.rotation.z += s * (0.38 * fill + 0.32 * rise + 0.39 * jet + 0.068 * rise * sin(b.age * 3.6 + s))
    arm.rotation.x -= 0.38 * p.intake
    const leg = parts['Leg' + s]
    leg.rotation.x += rise * (0.14 + 0.19 * sin(b.age * 3.8 + s)) + jet * s * 0.4
    leg.rotation.z += s * rise * 0.12
  }
  if (parts.Tongue) parts.Tongue.visible = false
  if (air.trunk) {
    parts.Bill.rotation.x -= 0.84 * mouth
    parts.Bill.rotation.z -= 0.56 * mouth
  }
  if (parts.BillLower) parts.BillLower.rotation.x += 0.62 * mouth
  air.lips.visible = mouth > 0.03
  air.lips.scale.set(0.8 + 0.2 * mouth, mouth, 1)
  air.wind.visible = mouth > 0.005
  if (air.wind.visible) {
    air.material.opacity = min(0.94, mouth)
    stream(air, p.r > 0 ? p.r : b.age, p.r > 0)
  }
  const a = m.current.a
  m.root.position.x += p.x * cos(a) + p.z * sin(a)
  m.root.position.z += p.z * cos(a) - p.x * sin(a)
  m.root.position.y += p.lift
  if (p.lift > 0.22) m.shoe.visible = false
  m.shade.material.opacity *= 1 - 0.78 * rise
  if (p.vanish) m.root.visible = m.shade.visible = m.shoe.visible = false
}

const eye = new T.Vector3(),
  aim = new T.Vector3(),
  base = new T.Quaternion(),
  turn = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0)
// Only called with the local hero. Start from this frame's ordinary camera,
// so the last frame is exactly the original view, including a custom orbit.
export function airCamera(camera, h) {
  if (!h?.balloon) return
  const p = flight(h.balloon)
  const { focus } = p
  if (!focus) return
  const side = h.a
  const launch = smoothstep(p.r, 0, 0.77)
  const radius = 8.4 + 0.28 * p.rise + 0.08 * launch
  const low = (h.y || 0) + 3.12 + 2.73 * p.rise
  const y = (h.y || 0) + 1.83 + p.lift
  // Orbit instead of cutting through the hero when a wall forced us to use a side view.
  const dx = camera.position.x - h.x,
    dz = camera.position.z - h.z
  const start = Math.atan2(dx, dz)
  const heading = start + focus * Math.atan2(sin(side - start), cos(side - start))
  const distance = lerp(Math.hypot(dx, dz), radius, focus)
  eye.set(h.x + sin(heading) * distance, lerp(camera.position.y, low, focus), h.z + cos(heading) * distance)
  aim.set(h.x, y, h.z)
  base.copy(camera.quaternion).premultiply(turn.setFromAxisAngle(up, heading - start))
  camera.position.copy(eye)
  camera.lookAt(aim)
  camera.quaternion.slerp(base, 1 - focus)
  camera.fov = lerp(camera.fov, 43 + min(23, max(0, 1.12 - camera.aspect) * 31) + launch * 10, focus)
}
