import * as T from 'three'
import { group, box, tube, batch, white } from './art.js'
import { block, bar, bead, disc, crest, ink, crimson, tea, timber, brass, lacquer } from './craft.js'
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
export function buildBoardwalk(scene) {
  const props = []
  function add(g, x, z) {
    g.position.set(x, 0, z)
    scene.add(g)
    props.push(g)
    return g
  }
  const tower = places.find((p) => p.id === 'bell')
  const bracket = add(group(), tower.x, tower.z + 3.38)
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
  const interact = places.map((p) => {
    if (!['bench', 'bell', 'ride'].includes(p.id)) return
    const g = add(group(), p.x, p.z)
    if (p.id === 'ride') {
      g.rotation.y = PI
      return ride(g)
    }
    if (p.id === 'bell')
      return (a) => {
        bell.rotation.z = a > 0 ? 0.19 * sin(a * 6) * Math.exp(-a * 0.47) : 0
      }
    g.rotation.y = p.yaw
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
  let seat
  return {
    update(t, plaza) {
      const { hero, active, elapsed } = plaza
      cord.visible = places[active]?.id === 'bell'
      for (const g of props) {
        g.visible =
          plaza.overview ||
          places[active]?.id === 'look' ||
          Math.hypot(hero.x - g.position.x, hero.z - g.position.z) < 65
      }
      interact.forEach((fn, i) => {
        const age = active === i ? elapsed : -1
        if (places[i].id === 'ride') seat = fn(t, age)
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
        start.x += (p.x + sin(p.yaw) * 0.312 - start.x) * k
        start.y += (0.915 - start.y) * k + 0.335 * sin(PI * k)
        start.z += (p.z + cos(p.yaw) * 0.312 - start.z) * k
        m.root.rotation.y += Math.atan2(sin(p.yaw - m.root.rotation.y), cos(p.yaw - m.root.rotation.y)) * k
        sit(m, t, k)
        m.shade.visible = k > 0.64
        m.shade.position.set(p.x + sin(p.yaw) * 0.135, 1.268, p.z + cos(p.yaw) * 0.135)
        m.shade.scale.set(0.85, 0.73, 1)
        m.shade.material.opacity = 0.54 * k
        return
      }
      if (!['bell', 'ride'].includes(p.id)) return
      m.root.rotation.y = PI
      m.parts.Face.rotation.x = 0.05
      if (p.id === 'ride') {
        sit(m, t, 1, true)
        seat.localToWorld(m.root.position.set(0, 1.797, 0.311))
        m.root.scale.setScalar(0.988)
        m.root.rotation.y = PI + a * 0.598
      } else if (p.id === 'bell') {
        for (let s of [-1, 1]) reach(m, s, new T.Vector3(s * 0.152, 1.03 + 0.227 * cos(a * 6), 0.807))
        m.pivot.rotation.x = 0.17 * sin(a * 6)
      }
    },
  }
}
