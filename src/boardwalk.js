import * as T from 'three'
import { pool } from './landscape.js'
import { group, oval, box, tube, batch, rnd, white, ring } from './art.js'
import {
  block,
  bar,
  bead,
  disc,
  roof,
  lantern,
  crest,
  ink,
  crimson,
  tea,
  timber,
  brass,
  lacquer,
} from './craft.js'
import { places, limit } from './plaza.js'
import { sit } from './motion.js'
import { reach } from './limbs.js'
const { PI, cos, sin } = Math,
  tau = 2 * PI
export function star(g, c, x, y, z, size, thickness = 0.12) {
  const path = new T.Shape()
  for (let j = 0; j < 10; j++) {
    const a = PI * 0.5 + (tau * j) / 10,
      r = (j % 2 ? 0.57 : 1) * size
    if (!j) path.moveTo(r * cos(a), r * sin(a))
    else path.lineTo(r * cos(a), r * sin(a))
  }
  path.closePath()
  const geo = new T.ExtrudeGeometry(path, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.069 * size,
    bevelThickness: 0.068 * size,
    bevelSegments: 3,
  })
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, roughness: 0.45 }))
  m.position.set(x, y, z)
  m.castShadow = true
  g.add(m)
  return m
}
function bench(g) {
  for (let i = -2; i <= 2; i++) box(g, timber, 0, 1.07, i * 0.284, 4.04, 0.153, 0.253, 0.041)
  for (const s of [-1, 1]) {
    for (let j of [-1, 1]) block(g, tea, 1.72 * s, 0.53, j * 0.46, 0.237, 1.1, 0.237)
    block(g, ink, s * 1.79, 1, -0.569, 0.16, 2.05, 0.152)
    box(g, crimson, 1 * s, 1.187, 0.05, 1.84, 0.144, 1.16, 0.083)
    bead(g, brass, 1.79 * s, 2.04, -0.569, 0.142)
  }
  for (let j = 0; j < 2; j++) block(g, timber, 0, 1.49 + j * 0.322, -0.668, 4, 0.265, 0.142)
}
function ride(root) {
  const g = group(root)
  for (const [y, r, h, c] of [
    [0.219, 5.36, 0.436, ink],
    [0.44, 5.21, 0.12, brass],
    [0.61, 5.12, 0.23, lacquer],
    [0.788, 5.05, 0.151, 0xffd1a8],
    [0.901, 4.62, 0.06, crimson],
    [1.13, 1.9, 0.42, ink],
    [3.64, 1.25, 4.88, lacquer],
    [3.64, 1.02, 5.72, brass],
  ]) {
    disc(g, c, 0, y, 0, r, h, r, 48)
  }
  for (let i = 0; i < 20; i++) {
    const p = group(g)
    p.rotation.y = (i * tau) / 20
    block(p, brass, 0, 3.62, 1.262, 0.126, 4.88, 0.117)
    crest(p, 0, 0.579, 5.143, 0.197)
  }
  batch(g)
  const wheel = group(root),
    canopy = group(wheel)
  disc(canopy, ink, 0, 6.27, 0, 5.78, 0.29, 5.78, 40)
  disc(canopy, brass, 0, 7.27, 0, 5.6, 0.19, 5.89, 40)
  for (let i = 0; i < 20; i++) {
    const a = group(canopy)
    a.rotation.y = (tau * i) / 20
    const c = [lacquer, 0xffedbd, 0x008d91, 0xffedbd][i % 4]
    block(a, i % 2 ? crimson : 0x107895, 0, 6.76, 5.632, 1.836, 0.814, 0.212)
    crest(a, 0, 6.77, 5.806, 0.374)
    bar(a, brass, [0.89, 6.28, 5.726], [0.89, 7.31, 5.726], 0.055)
    for (let k = -1; k <= 1; k++) bead(a, white, k * 0.596, 6.251, 5.757, 0.094)
    for (let j = 0; j < 9; j++) {
      const width = 5.13 - j * 0.517
      block(a, c, 0, 7.464 + 0.221 * j, width, 2.13 - j * 0.203, 0.326, 1.44).rotation.x = 0.34
    }
  }
  disc(canopy, brass, 0, 9.41, 0, 0.285, 0.58, 1.26)
  bead(canopy, brass, 0, 9.93, 0, 0.424)
  batch(canopy)
  const seats = []
  for (let i = 0; i < 8; i++) {
    const p = group(wheel)
    p.rotation.y = (i * tau) / 8
    const seat = group(p, 0, 0, 3.77),
      k = group(seat),
      c = [0xff4987, 0x21d6de, 0xffae1f, 0x9876ea][i % 4]
    box(k, ink, 0, 1.68, 0, 2.32, 0.36, 1.6, 0.13)
    box(k, c, 0, 1.93, 0, 2.19, 0.33, 1.47, 0.163)
    box(k, c, 0, 2.535, -0.669, 2.29, 1.59, 0.285, 0.134)
    for (const s of [-1, 1]) {
      box(k, brass, s * 1.095, 2.248, 0, 0.178, 0.69, 1.461, 0.083)
      bar(k, ink, [s * 1.084, 1.72, 0], [s * 1.084, 6.26, 0], 0.049)
      bead(k, brass, s * 1.084, 2.647, 0, 0.135)
    }
    batch(k)
    seats.push(seat)
  }
  return (t, a) => {
    wheel.rotation.y = a >= 0 ? a * 0.598 : t * 0.145
    seats.forEach((p, i) => (p.position.y = 0.235 * sin(t * 2.14 + i * PI * 0.75)))
    return seats[0]
  }
}
function wishing(root) {
  const g = group(root)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 16; i++) {
      const a = ((i + j * 0.5) * tau) / 16
      block(
        g,
        [0xab9092, 0xd5b9b1, 0xffd4b5, 0xe4cbb9][(i + j) % 4],
        1.526 * sin(a),
        0.178 + 0.331 * j,
        1.526 * cos(a),
        0.587,
        0.309,
        0.41
      ).rotation.y = a
    }
  disc(g, 0x3ce0d5, 0, 1.03, 0, 1.431, 0.066, 1.4, 32)
  for (let a of [-1, 1]) {
    block(g, lacquer, a * 1.69, 1.98, 0, 0.267, 4.02, 0.273)
    lantern(g, a * 1.31, 3.18, 0.04, 0.725)
  }
  bar(g, tea, [-1.94, 3.25, 0], [1.94, 3.25, 0], 0.101)
  for (let j = -4; j <= 4; j++) bar(g, brass, [j * 0.066, 3.25, 0], [j * 0.066 + 0.05, 3.25, 0], 0.238)
  disc(g, brass, 0, 2.826, 0.14, 0.033, 0.91)
  disc(g, timber, 0, 2.064, 0.12, 0.386, 0.59, 0.295)
  for (let i of [-1, 1]) disc(g, ink, 0, 2.064 + 0.189 * i, 0.12, 0.38 + i * 0.031, 0.069)
  roof(g, 4.17, 4.98, 3.78, 1.27)
  batch(g)
  const coin = group(root)
  disc(coin, brass, 0, 0, 0, 0.198, 0.059)
  disc(coin, 0xfff6a6, 0, 0.037, 0, 0.117, 0.016)
  const hearts = []
  for (let j = 0; j < 12; j++) {
    const h = group(root)
    for (const k of [-1, 1]) bead(h, 0xff367b, k * 0.103, 0, 0, 0.147, 0.232, 0.093).rotation.z = -k * 0.683
    hearts.push(batch(h))
  }
  return (a) => {
    coin.visible = a >= 0 && a < 1.24
    coin.position.set(-0.475, 1.49 + 6.6 * a - 5.74 * a * a, 2.28 - a * 1.91)
    coin.rotation.x = a * 14
    hearts.forEach((h, i) => {
      const u = (a - 1.12 - i * 0.107) * 0.312
      h.visible = u > 0 && u < 1
      h.position.set(sin(i * 4 + u) * 1.63, 1.38 + u * 4.41, 1.77 + 0.54 * cos(i))
      h.scale.setScalar(0.001 + Math.max(0, 1.33 * sin(u * PI)))
    })
  }
}
export function koi(root, index) {
  const h = group(root),
    c = [0xed4522, 0xfba729, 0x1a283e][index % 3]
  oval(h, white, 0, 0, 0, 0.215, 0.193, 0.661, 12)
  bead(h, c, 0, 0.096, 0.31, 0.181, 0.125, 0.216)
  bead(h, c, 0, 0.125, -0.134, 0.186, 0.085, 0.187)
  for (const s of [-1, 1]) {
    bead(h, ink, s * 0.132, 0.08, 0.458, 0.036)
    bead(h, c, s * 0.213, 0, 0, 0.098, 0.037, 0.235).rotation.y = -0.81 * s
    bead(h, c, s * 0.107, 0, -0.66, 0.094, 0.045, 0.217).rotation.y = -0.417 * s
  }
  return batch(h)
}
function pond(root) {
  const g = group(root)
  const surface = pool(root, 5.52, 4.35, 0.07)
  for (let i = 0; i < 45; i++) {
    const a = (i * tau) / 45
    bead(
      g,
      i % 3 ? 0x818193 : 0xb0a195,
      sin(a) * 5.47,
      0.134,
      cos(a) * 4.2,
      0.568,
      rnd() * 0.44 + 0.236,
      0.505
    )
    if (i % 4 === 0) {
      const p = group(g, 4.73 * sin(a), 0.103, 3.48 * cos(a))
      disc(p, 0x5bbb66, 0, 0, 0, 0.502, 0.049)
      for (let j = 0; j < 8; j++)
        bead(p, 0xff82a2, 0.186 * sin(j * 0.785), 0.13, 0.186 * cos(j * 0.785), 0.105, 0.173, 0.12)
      bead(p, brass, 0, 0.15, 0, 0.137)
    }
  }
  batch(g)
  const fish = Array.from({ length: 10 }, (_, i) => koi(root, i))
  const crumbs = fish.map((_, i) => bead(root, brass, 0, 0, 0, 0.08))
  const ripples = fish.map(() => {
    const r = ring(root, 0x8afff8, 0, 0.126, 0, 0.7, 0.014)
    r.rotation.x = PI / 2
    return r
  })
  return (t, a) => {
    surface(t)
    const mix = a > 0 ? limit(Math.min(a * 0.73, 5.6 - a), 0, 1) : 0
    fish.forEach((f, i) => {
      const angle = t * 0.57 + i * 2.4,
        r = (2.48 + i * 0.221) * (1 - 0.719 * mix)
      f.position.set(r * sin(angle), 0.121, 2.07 * mix + r * 0.686 * cos(angle))
      f.rotation.y = angle + PI * 0.5 + 0.24 * sin(7 * t + i)
      const c = crumbs[i],
        ripple = ripples[i],
        k = a - i * 0.193
      c.visible = k > 0 && k < 1.95
      c.position.set(sin(i), 0.227 + Math.max(0, 1.29 + k * 2.44 - k * k * 5), 4.59 - Math.min(k, 1) * 2.57)
      ripple.position.set(f.position.x, 0.136, f.position.z)
      ripple.scale.setScalar(0.16 + ((t * 0.737 + i * 0.419) % 1))
    })
  }
}
function drum(root) {
  const g = group(root)
  for (let s of [-1, 1]) {
    for (let q of [-1, 1]) bar(g, tea, [s * 1.52, 0, q * 0.91], [s * 0.37, 1.95, q * 0.91], 0.168)
    disc(g, white, 0, 2, s * 0.946, 1.267, 0.156, 1.265, 28).rotation.x = PI * 0.5
    for (let i = 0; i < 26; i++)
      bead(g, ink, 1.14 * sin((i * tau) / 26), 2 + 1.14 * cos((i * tau) / 26), s * 1.026, 0.051)
  }
  disc(g, crimson, 0, 2, 0, 1.286, 1.91, 1.286, 28).rotation.x = PI * 0.5
  crest(g, 0, 2, 1.04, 0.77, lacquer)
  batch(g)
  const spark = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial(), 228),
    o = new T.Object3D()
  root.add(spark)
  spark.frustumCulled = false
  for (let i = 0; i < 228; i++)
    spark.setColorAt(i, new T.Color([0xff236c, 0xffad18, 0x2efffa, 0xffffff][i % 4]))
  return (a) => {
    spark.visible = a >= 0
    if (a < 0) return
    g.scale.z = 1 - 0.076 * Math.max(0, cos(7.8 * a)) ** 8
    for (let i = 0; i < 228; i++) {
      const j = i % 4,
        u = ((a + 3 - j * 0.75) % 3) / 3,
        r = u * 6.43 * Math.sin(i * 6.17)
      o.position.set(
        (j - 1.5) * 3 + r * sin(i * 2.4),
        6.2 + (j % 2) * 1.5 + r * cos(i * 2.4) - 2.7 * u * u,
        -2
      )
      o.scale.setScalar(0.124 * (1 - u))
      o.updateMatrix()
      spark.setMatrixAt(i, o.matrix)
    }
    spark.instanceMatrix.needsUpdate = true
  }
}
export function buildBoardwalk(scene) {
  const faded = []
  function add(g, x, z, w, d) {
    g.position.set(x, 0, z)
    scene.add(g)
    faded.push({ g, w, d })
    return g
  }
  const tower = places.find((p) => p.id === 'bell')
  const bracket = add(group(), tower.x, tower.z + 3.38, 1.16, 1.4)
  bracket.scale.setScalar(0.785)
  const bell = group(bracket, 0, 5.91, 0)
  bar(bracket, tea, [0, 6.22, -1.8], [0, 6.22, 0.35], 0.16, 0.16)
  bar(bracket, tea, [0, 7.02, -1.77], [0, 6.22, 0.14], 0.083, 0.083)
  bar(bracket, brass, [0, 6.23, 0], [0, 5.52, 0], 0.085, 0.085)
  disc(bracket, brass, 0, 5.6, 0, 0.29, 0.22)
  disc(bell, 0x396f6b, 0, -1.11, 0, 0.681, 1.209, 1.014, 22)
  bead(bell, 0x29565b, 0, -0.562, 0, 0.69, 0.493, 0.69)
  for (const k of [-0.7, -1.31, -1.7])
    disc(bell, brass, 0, k, 0, 0.599 - k * 0.272, 0.087, 0.621 - k * 0.272, 18)
  disc(bell, 0x6a3021, 0, -2.19, 0, 0.1, 1.23)
  bead(bell, brass, 0, -2.711, 0, 0.214)
  disc(bell, crimson, 0, -3.38, 0, 0.043, 1.57)
  bead(bell, brass, 0, -4.19, 0, 0.149)
  batch(bell)
  const interact = places.map((p, i) => {
    if (!['well', 'bench', 'drum', 'pond', 'bell', 'ride'].includes(p.id)) return
    const g = add(group(), p.x, p.z, p.id === 'ride' ? 6.62 : 2.5, p.id === 'ride' ? 6 : 1.72)
    if (p.id === 'ride') return ride(g)
    if (p.id === 'pond') return pond(g)
    if (p.id === 'bell')
      return (a) => {
        bell.rotation.z = a > 0 ? 0.19 * sin(a * 6) * Math.exp(-a * 0.47) : 0
      }
    if (p.id === 'well') return wishing(g)
    if (p.id === 'drum') return drum(g)
    bench(g)
    batch(g)
  })
  const cord = group(scene)
  for (let j = 0; j < 2; j++)
    tube(
      cord,
      j ? 0xf5d383 : crimson,
      Array.from({ length: 25 }, (_, i) => [
        0.054 * cos(i + PI * j),
        1.33 + (0.34 * i) / 24,
        0.056 * sin(i + PI * j) + 1.84 - (1.75 * i) / 24,
      ]),
      0.057,
      27,
      6
    )
  batch(cord)
  cord.position.set(tower.x, 0, tower.z + 3.45)
  const sticks = [-1, 1].map(() => {
    const p = group(scene)
    bar(p, 0xf5c778, [0, 0, -0.146], [0, 0, 0.914], 0.047, 0.074)
    bead(p, tea, 0, 0, 0.94, 0.121)
    return batch(p)
  })

  let seat
  return {
    update(t, camera, plaza) {
      const { hero, active, elapsed } = plaza
      cord.visible = places[active]?.id === 'bell'
      sticks.forEach((p) => (p.visible = places[active]?.id === 'drum'))

      for (const { g, w, d } of faded) {
        const { x, z } = g.position
        const ahead = z > hero.z + 0.73 && z < camera.position.z + d
        g.visible =
          plaza.overview ||
          places[active]?.id === 'look' ||
          (Math.hypot(hero.x - x, hero.z - z) < 60 &&
            !(ahead && (Math.abs(x - hero.x) < w + 1.21 || Math.abs(x - camera.position.x) < w + 1.5)) &&
            z < camera.position.z + d + 3)
      }
      interact.forEach((fn, i) => {
        const age = active === i ? elapsed : -1
        if (places[i].id === 'ride') seat = fn(t, age)
        else if (places[i].id === 'pond') fn(t, age)
        else fn?.(age)
      })
    },
    pose(m, plaza, t) {
      const p = places[plaza.active] || (plaza.exitTime > 0 ? places[plaza.exitSeat] : null),
        a = plaza.elapsed
      if (!p) return
      if (p.id === 'bench') {
        const u = limit(plaza.active >= 0 ? a / 0.46 : plaza.exitTime / 0.42, 0, 1)
        const k = u * u * (3 - 2 * u)
        const start = m.root.position
        start.x += (p.x - start.x) * k
        start.y += (0.915 - start.y) * k + 0.335 * sin(PI * k)
        start.z += (p.z + 0.312 - start.z) * k
        m.root.rotation.y *= 1 - k
        sit(m, t, k)
        m.shade.visible = k > 0.64
        m.shade.position.set(p.x, 1.268, p.z + 0.135)
        m.shade.scale.set(0.85, 0.73, 1)
        m.shade.material.opacity = 0.54 * k
        return
      }
      if (!['well', 'drum', 'pond', 'bell', 'ride'].includes(p.id)) return
      m.root.rotation.y = PI
      m.parts.Face.rotation.x = 0.05
      if (p.id === 'ride') {
        sit(m, t, 1, true)
        seat.localToWorld(m.root.position.set(0, 1.797, 0.311))
        m.root.scale.setScalar(0.988)
        m.root.rotation.y = a * 0.598
      } else if (p.id === 'well' || p.id === 'pond') {
        const u = p.id === 'well' ? Math.min(a * 3.1, 1) : a % 1
        m.parts.Arm1.rotation.x = -0.16 - 1.851 * Math.sin(PI * u)
        m.pivot.rotation.x = 0.137 + 0.117 * sin(u * PI)
      } else if (p.id === 'bell') {
        for (let s of [-1, 1]) reach(m, s, new T.Vector3(s * 0.152, 1.03 + 0.227 * cos(a * 6), 0.807))
        m.pivot.rotation.x = 0.17 * sin(a * 6)
      } else if (p.id === 'drum') {
        for (let s of [-1, 1]) {
          const k = cos(a * 3.9) * s
          const paw = reach(m, s, new T.Vector3(s * 0.51, 1.5 - k * 0.112, 0.71 + k * 0.203))
          const stick = sticks[(s + 1) / 2]
          paw.getWorldPosition(stick.position)
          stick.rotation.set(-0.698 + 0.654 * k, PI, 0, 'YXZ')
        }
        m.pivot.rotation.x = 0.231 * Math.cos(a * 7.8)
      }
    },
  }
}
