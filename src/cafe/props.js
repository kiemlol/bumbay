import * as T from 'three'
import { box, oval, cyl, tube, group, batch } from '../art.js'
import { wireColors, blastDelay } from './survival.js'

const { PI, sin, cos } = Math
const { smoothstep: ease, lerp, clamp } = T.MathUtils
const brass = 0xf3ad49,
  steel = 0x263347,
  ink = 0x101327
const axis = new T.Vector3(0, 1, 0)
const lampGlass = new T.SphereGeometry(1, 12, 8)
const lenses = [0x182336, 0x53ffb4, 0xff3247].map((color) => new T.MeshBasicMaterial({ color }))

// A single clock controls the grip, blades, severed leads, lamps and impact.
// It also reconstructs a settled pose after reconnecting mid-round.
export function reaction(t, p, now) {
  const ev = t.event
  const age = ev ? (now - ev.at) * 0.001 : 99
  const bluff = t.game === 'bluff'
  const focus =
    bluff && t.phase === 'play' && (t.stage === 'wire' ? t.turn : t.stage === 'pause' ? ev?.id : null)
  const holding = focus === p.id
  const cut = holding && t.stage === 'pause' ? age : -1
  const hitAt = bluff ? blastDelay * 0.001 : 0
  const hit = ev?.kind === 'boom' && ev.id === p.id
  const since = hit ? age - hitAt : p.out ? 99 : -1
  const recoil = since < 0 ? 0 : sin(Math.min(1, since / 0.55) * PI)
  const slump = p.out ? ease(since, 0, 0.65) : 0
  const lift = holding ? (cut < 0 ? ease(age, 1.05, 1.8) : 1 - ease(cut, 2.34, 3.2)) : 0
  const snip = cut < 0 ? 0 : ease(cut, 0.02, 0.53) * (1 - ease(cut, 0.84, 1.46))
  return { focus, age, cut, lift, snip, recoil, slump, since, watch: p.out && since > 0.92 }
}

// Bake the shell and each switchable lead once. All chairs use shared
// geometry, with no per-frame tube rebuilds or lights in the casino.
function bundle() {
  const g = group()
  for (let j = -1; j <= 1; j++) {
    const y = j * 0.162
    cyl(g, j ? 0xdf3345 : 0xb81d3b, 0, y, 0, 0.085, 0.88, 0.085, 16).rotation.z = PI / 2
    for (const side of [-1, 1]) {
      cyl(g, brass, side * 0.42, y, 0, 0.086, 0.024, 0.086, 16).rotation.z = PI / 2
      cyl(g, 0x812039, side * 0.441, y, 0, 0.07, 0.012, 0.07, 16).rotation.z = PI / 2
      cyl(g, 0xffae53, side * 0.45, y, 0, 0.035, 0.013, 0.035, 12).rotation.z = PI / 2
    }
  }
  for (const side of [-1, 1]) {
    box(g, steel, side * 0.29, 0, 0, 0.106, 0.53, 0.213, 0.034)
    box(g, 0x52607a, side * 0.29, 0, 0, 0.025, 0.535, 0.221, 0.012)
    for (const y of [-0.19, 0.19]) oval(g, brass, side * 0.29, y, 0.104, 0.026, 0.026, 0.014, 8)
  }
  // Recessed enamel window, mechanical collars and status lights on both sides.
  for (const s of [-1, 1]) {
    box(g, brass, 0, 0, 0.115 * s, 0.62, 0.25, 0.072, 0.035)
    box(g, ink, 0, 0, 0.145 * s, 0.59, 0.22, 0.06, 0.029)
    for (const x of [-0.174, 0, 0.174]) {
      cyl(g, 0x485470, x, 0, 0.178 * s, 0.079, 0.024, 0.079, 16).rotation.x = PI / 2
      cyl(g, 0x081225, x, 0, 0.19 * s, 0.068, 0.012, 0.068, 16).rotation.x = PI / 2
    }
  }
  for (const y of [-0.16, 0, 0.16]) {
    cyl(g, steel, -0.48, y, 0, 0.049, 0.066, 0.049, 12).rotation.z = PI / 2
    for (const x of [-0.49, -0.465]) cyl(g, brass, x, y, 0, 0.05, 0.009, 0.05, 10).rotation.z = PI / 2
    box(g, steel, -0.18, y * 1.25, 0.08, 0.096, 0.08, 0.095, 0.02)
  }
  return batch(g)
}
function lead(i, broken) {
  const g = group(),
    y = (1 - i) * 0.16
  const start = [
    [-0.495, y, 0],
    [-0.625, y * 1.17, 0.01],
    [-0.686, y * 1.23, 0.08],
  ]
  const tail = [
    [-0.59, y * 1.17, 0.161],
    [-0.368, y * 1.16, 0.15],
    [-0.18, y * 1.25, 0.122],
  ]
  const color = wireColors[i]
  if (!broken) tube(g, color, [...start, ...tail], 0.021, 18)
  else {
    tube(g, color, start, 0.02, 7)
    tube(g, color, tail, 0.02, 7)
    for (const [x, h, z] of [start.at(-1), tail[0]]) oval(g, brass, x, h, z, 0.017, 0.017, 0.018, 8)
  }
  return batch(g)
}
function blade(side) {
  const g = group()
  tube(
    g,
    steel,
    [
      [-0.52, -0.074 * side, 0],
      [-0.31, -0.095 * side, 0],
      [-0.11, -0.05 * side, 0],
      [0, 0, 0],
    ],
    0.038
  )
  tube(
    g,
    side === 1 ? 0x12698f : 0x0e4877,
    [
      [-0.52, -0.074 * side, 0],
      [-0.35, -0.092 * side, 0],
      [-0.21, -0.082 * side, 0],
    ],
    0.057
  )
  for (const x of [-0.46, -0.43, -0.4])
    cyl(g, 0x85c9d1, x, -0.084 * side, 0, 0.058, 0.01, 0.058, 10).rotation.z = PI / 2
  box(g, 0x8da4bc, 0.082, 0.035 * side, 0, 0.214, 0.089, 0.061, 0.022).rotation.z = side * 0.22
  box(g, 0xe6f3ff, 0.157, 0.031 * side, 0.01, 0.115, 0.025, 0.073, 0.01).rotation.z = -side * 0.26
  cyl(g, steel, 0, 0, 0.012, 0.072, 0.081).rotation.x = PI / 2
  cyl(g, brass, 0, 0, 0.061, 0.043, 0.022, 0.043, 6).rotation.x = PI / 2
  return batch(g)
}
let stock
function makeKit(parent) {
  stock ??= {
    shell: bundle(),
    leads: wireColors.map((_, i) => [lead(i, false), lead(i, true)]),
    jaws: [blade(-1), blade(1)],
  }
  const anchor = group(parent),
    body = stock.shell.clone(),
    tool = group(anchor)
  anchor.add(body)
  const leads = stock.leads.map(([a, b]) => {
    const m = a.clone()
    body.add(m)
    return { mesh: m.children[0], whole: a.children[0].geometry, snip: b.children[0].geometry }
  })
  const bulbs = wireColors.map((_, i) =>
    [-1, 1].map((s) => {
      const lamp = new T.Mesh(lampGlass, lenses[1])
      lamp.scale.set(0.058, 0.058, 0.029)
      lamp.position.set((i - 1) * 0.174, 0, s * 0.196)
      body.add(lamp)
      return lamp
    })
  )
  const jaws = stock.jaws.map((j) => {
    const m = j.clone()
    tool.add(m)
    return m
  })
  const grip = new T.Vector3()
  function update(p, t, person, now) {
    const { cut, lift, snip, since } = reaction(t, p, now)
    anchor.visible = !p.wait && since < 0 && lift > 0.03
    if (!anchor.visible) return
    const yaw = (p.chair * PI) / 3
    anchor.rotation.y = yaw
    grip.copy(person.right).sub(parent.position).applyAxisAngle(axis, -yaw)
    const shake = lift * 0.008 * sin(now * 0.033)
    const scale = 0.75 * lift
    body.scale.setScalar(scale)
    body.position.set(grip.x - 0.105, grip.y + 0.235 * lift + shake, grip.z - 0.275 * lift)
    body.rotation.set(-0.05 - 0.51 * lift, -0.31 * (1 - lift), 0.04 * lift + shake)
    const chosen = t.event?.wire
    for (let i = 0; i < 3; i++) {
      const severed = p.cut?.includes(i) && !(i === chosen && cut >= 0 && cut < 0.56)
      const wire = leads[i]
      wire.mesh.geometry = severed ? wire.snip : wire.whole
      const blink = cut > 0.32 && cut < 1.16
      const light = blink ? (sin(cut * 27) > 0 ? 2 : 0) : severed ? 0 : 1
      for (const lamp of bulbs[i]) lamp.material = lenses[light]
    }
    tool.visible = lift > 0.05
    if (!tool.visible) return
    const y = (1 - (chosen ?? 1)) * 0.16
    grip.copy(person.left).sub(parent.position).applyAxisAngle(axis, -yaw)
    tool.position.set(grip.x + 0.18, grip.y + 0.175, grip.z - 0.18)
    grip
      .set(-0.85, y * 1.2, 0.13)
      .multiplyScalar(scale)
      .applyQuaternion(body.quaternion)
      .add(body.position)
    tool.position.lerp(grip, snip)
    tool.rotation.set(-0.47, 0, 0.46 * (1 - snip))
    tool.scale.setScalar(scale)
    jaws.forEach((jaw, i) => {
      jaw.position.z = i * 0.034
      jaw.rotation.z = (i ? 1 : -1) * (0.27 - 0.38 * ease(cut, 0.48, 0.57) * (1 - ease(cut, 0.87, 1.22)))
    })
  }
  return { anchor, update }
}

// One instanced cloud for sparks and smoke. The burst follows the seat
// in world space so observers on either side see the same impact.
function makeCloud(parent) {
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), 30)
  mesh.frustumCulled = false
  parent.add(mesh)
  const point = new T.Object3D(),
    color = new T.Color()
  return (p, age) => {
    mesh.visible = age >= 0 && age < 1.36
    if (!mesh.visible) return
    const a = (p.chair * PI) / 3
    for (let i = 0; i < mesh.count; i++) {
      const smoke = i < 12,
        u = clamp(age / (smoke ? 1.36 : 0.67), 0, 1)
      const v = i * 2.39996
      const r = (smoke ? 0.86 : 1.92) * (1 - (1 - u) ** 3)
      point.position.set(
        2.46 * sin(a) + r * cos(v),
        0.74 + r * sin(v) + u * (smoke ? 1.61 : 0.73 - u * 1.5),
        2.46 * cos(a) + r * cos(7 * i) * 0.57
      )
      const size = (smoke ? 0.36 : 0.11) * Math.sin(PI * Math.sqrt(u))
      point.scale.set(size, size * (smoke ? 1 : 2), size)
      point.rotation.z = v - 1.57
      point.updateMatrix()
      mesh.setMatrixAt(i, point.matrix)
      mesh.setColorAt(
        i,
        color.set(smoke && u > 0.22 ? (i % 2 ? 0x625068 : 0x96818a) : i % 2 ? 0xff9339 : 0xffec70)
      )
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
}
export function tableProps(parent) {
  const kits = []
  let cloud
  return (t, guests, now) => {
    for (const kit of kits) if (kit) kit.anchor.visible = false
    const live = t?.phase === 'play'
    if (live && t.game === 'bluff') {
      const active = t.stage === 'wire' ? t.turn : t.stage === 'pause' ? t.event?.id : null
      for (const p of t.seats) {
        if (p.id !== active) continue
        const person = guests.get(p.id)
        if (person && !p.wait) (kits[p.chair] ??= makeKit(parent)).update(p, t, person, now)
      }
    }
    const hit = live && t.event?.kind === 'boom' && t.seats.find((p) => p.id === t.event.id)
    if (hit) cloud ??= makeCloud(parent)
    cloud?.(hit, hit ? reaction(t, hit, now).since : -1)
  }
}
