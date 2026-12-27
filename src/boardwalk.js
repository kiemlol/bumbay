import * as T from 'three'
import { group, oval, cyl, box, tube, batch, rnd, white, decal, ring, shadow } from './art.js'
import {
  block,
  bar,
  bead,
  disc,
  band,
  roof,
  lamp,
  gate,
  lantern,
  shrine,
  stall,
  blossomTree,
  petals,
  skyDome,
  panel,
  textureFloor,
  crest,
  ink,
  crimson,
  tea,
  timber,
  brass,
  tile,
  lacquer,
  aqua,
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
function stone(c, n) {
  c.fillStyle = '#aa8981'
  c.fillRect(0, 0, n, n)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 6; j++) {
      const x = (n * i) / 5,
        y = (n * j) / 6
      c.fillStyle = ['#f5ddbe', '#f8dfc7', '#f5d6bb', '#f7debd', '#ffead1'][Math.floor(rnd() * 5)]
      c.beginPath()
      c.roundRect(x + 1, y + 1, n / 5 - 2, n / 6 - 2, 6)
      c.fill()
      c.strokeStyle = '#fffae280'
      c.lineWidth = 3
      c.stroke()
      for (let k = 0; k < 115; k++) {
        c.fillStyle = rnd() < 0.5 ? '#79524910' : '#ffffff41'
        c.fillRect(x + (rnd() * n) / 5, y + (rnd() * n) / 6, rnd() * 5, 1 + rnd() * 2)
      }
    }
  for (let i = 0; i < 72; i++) {
    c.save()
    c.translate(rnd() * n, rnd() * n)
    c.rotate(rnd() * tau)
    c.fillStyle = i % 2 ? '#f7859e' : '#fff4e2'
    c.beginPath()
    c.ellipse(0, 0, 3.6, 7.2, 0, 0, tau)
    c.fill()
    c.restore()
  }
}
function medallion(c, n) {
  c.translate(n / 2, n / 2)
  const circle = (r, w, color) => {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.stroke()
  }
  circle(442, 101, '#f38a77')
  circle(485, 8, '#b34b43')
  circle(395, 7, '#ffecb2')
  circle(372, 4, '#d69472')
  for (let i = 0; i < 30; i++) {
    c.rotate(tau / 30)
    c.strokeStyle = '#ffebb8'
    c.lineWidth = 6
    c.strokeRect(-31, 410, 62, 62)
    c.strokeRect(-13, 429, 26, 26)
  }
  for (let j = 0; j < 5; j++) {
    c.rotate(tau / 5)
    c.fillStyle = '#fff3ce'
    c.beginPath()
    c.moveTo(0, -25)
    c.bezierCurveTo(-52, -43, -203, -228, -48, -329)
    c.lineTo(0, -280)
    c.lineTo(48, -329)
    c.bezierCurveTo(203, -228, 52, -43, 0, -25)
    c.fill()
  }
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
  const rim = disc(g, 0x36b8b6, 0, 0.03, 0, 5.52, 0.08, 5.52, 60)
  rim.scale.z = 0.788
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
  const sky = skyDome(scene)
  const land = group(scene)
  textureFloor(land, 0, -0.015, -6, 89, 48, stone, 9, 5, 1024)
  decal(land, 0, 0.004, 5, 7.51, 7.51, medallion, 1024)
  const road = group(land)
  for (const i of [-1, 1]) {
    for (const x of [4.38, 26.8]) {
      block(road, 0xc38973, i * x, 0.001, 9.59, 0.092, 0.005, 15.3)
      block(road, 0xfaf1d4, i * (x + 0.176), 0.002, 9.59, 0.181, 0.005, 15.3)
    }
  }
  for (const z of [-5.7, 0.44, 9.34, -16.9]) {
    for (const s of [-1, 1]) {
      block(road, 0xd29477, s * 24, 0.001, z, 39, 0.006, 0.103)
      block(road, 0xfff9da, s * 24, 0.002, z + 0.178, 39, 0.005, 0.134)
    }
  }
  batch(road)
  const nature = group(scene)
  block(nature, 0x649e80, 0, -0.261, -40, 102, 0.36, 23)
  block(nature, 0x43b5c8, 0, -1.19, 0, 235, 0.51, 192)
  for (let j = 0; j < 25; j++) {
    const x = (j - 12) * 7.1
    bead(nature, 0x6dbcb2, x, -1, -48 - rnd() * 15, 12, 6 + rnd() * 14, 14)
    bead(nature, 0x689989, x, -1, -40, 9, 4 + rnd() * 7, 8)
    bead(nature, white, x, 15 + rnd() * 5, -63, 7 + rnd() * 5, 1.38, 3)
  }
  const fuji = group(nature, 19, -3, -73)
  disc(fuji, 0x6383bc, 0, 10, 0, 7, 22, 31, 33)
  disc(fuji, 0xfff5e6, 0, 23, 0, 3.9, 4.2, 7.32, 33)
  for (let j = 0; j < 33; j++) {
    const a = (tau * j) / 33,
      r = 8.83 + rnd() * 4
    bar(
      fuji,
      white,
      [sin(a) * 6.81, 21, cos(a) * 6.81],
      [sin(a) * r, 21 - (r - 7) * 0.918, cos(a) * r],
      1,
      0.012
    )
  }
  batch(nature).children[0].castShadow = false
  const trees = blossomTree(),
    maple = blossomTree(true),
    shrub = group()
  disc(shrub, 0xb27a63, 0, 0.21, 0, 1.353, 0.46, 1.26, 14)
  disc(shrub, 0xffd7aa, 0, 0.476, 0, 1.382, 0.146, 1.38, 14)
  for (let j = 0; j < 24; j++) {
    const a = j * 2.4
    bead(shrub, j % 2 ? 0x4baf5f : 0x81c648, cos(a), 0.645, sin(a), 0.426, 0.419, 0.412)
    bead(shrub, j % 3 ? 0xff5782 : 0xffd254, cos(a) * 1.24, 0.96 + 0.17 * sin(j), sin(a) * 1.24, 0.161)
  }
  batch(shrub)
  const faded = []
  function add(g, x, z, w = 1.65, d = 1.5) {
    g.position.set(x, 0, z)
    scene.add(g)
    faded.push({ g, w, d })
    return g
  }
  function tree(x, z, s, m = false, planter = true) {
    const a = add((m ? maple : trees).clone(), x, z, 4.94 * s, 2.82 * s)
    a.scale.setScalar(s)
    a.rotation.y = -0.18 * sin(x * 0.13)
    if (planter) add(shrub.clone(), x, z, 1.54, 1)
  }
  const fixtures = group()
  for (let j = 0; j < 4; j++) {
    const sign = j % 2 ? 1 : -1
    const z = j < 2 ? -8.89 : -19.47
    const start = j < 2 ? 3.9 : 0
    const string = group(fixtures)
    const h = j < 2 ? 7.46 : 8
    tube(
      string,
      ink,
      [
        [sign * start, h, 0],
        [sign * 14, h - 1.91, 0],
        [sign * 24, h, 0],
      ],
      0.039,
      26,
      6
    )
    for (let i = 0; i < 10; i++) {
      let u = (i + 0.5) / 10
      lantern(
        string,
        sign * (start + (24 - start) * u),
        h - 0.592 - 1.91 * sin(u * PI),
        0,
        0.887,
        i % 2 ? 0xffdb87 : 0xff3322
      )
    }
    disc(string, tea, sign * 24, h / 2, 0, 0.11, h)
    batch(string)
    add(string, 0, z, 45, 1.12)
  }
  for (const s of [-1, 1]) {
    for (const [x, z, size] of [
      [7, -8, 0.68],
      [15, -8, 0.73],
      [23.2, -8, 1.03],
      [37, -8, 1.37],
      [6.6, -23, 1.09],
      [24, -23, 1.37],
      [38, -23, 1.3],
      [9.8, 10.5, 1.2],
      [23.5, 10.5, 1],
      [34, 10.5, 1.18],
    ])
      tree(s * x, z, size, x === 23.2 || x === 6.6 || x === 34)
    for (let j = 0; j < 7; j++) {
      tree(s * (5 + 6.6 * j), -33.4 - (j % 2), 1.22 + (j % 3) * 0.147, j % 3 === 0, false)
      tree(s * 46, 13 - j * 6.71, 1.41, j % 3 === 0, false)
    }
    for (const [x, v] of [
      [10.8, s < 0 ? 0 : 1],
      [19.1, s < 0 ? 2 : 3],
    ]) {
      add(stall(null, 0, 0, v), x * s, -12.6, 4.37, 3.51)
    }
    for (const x of [5.26, 25.3]) {
      const g = group()
      lamp(g, 0, 0)
      add(batch(g), x * s, -7.07, 1.79, 1)
    }
    const rail = group(scene)
    for (let i = -7; i < 5; i++) {
      const z = i * 3.87
      block(rail, lacquer, s * 43.55, 0.94, z, 0.26, 1.83, 0.26)
      bead(rail, brass, s * 43.55, 1.93, z, 0.186)
      for (let j = 0; j < 2; j++)
        block(rail, crimson, s * 43.55, 0.63 + 0.85 * j, z - 1.932, 0.19, 0.18, 3.87)
    }
    batch(rail)
    const pagoda = shrine(scene, s * 15.3, -36, 3)
    pagoda.scale.setScalar(0.823)
  }
  add(gate(null, 0, 0), 0, -11, 6.78, 1.37)
  const tall = shrine(scene, 0, -33, 1)
  tall.scale.setScalar(1.07)
  const gateRail = group(scene)
  for (let i = -11; i <= 11; i++) {
    const x = i * 3.85
    if (Math.abs(x) > 5) {
      block(gateRail, lacquer, x, 0.77, -28, 0.259, 1.54, 0.259)
      bead(gateRail, brass, x, 1.61, -28, 0.172)
    }
    for (const y of [0.49, 1.14]) if (Math.abs(x) > 6.6) block(gateRail, crimson, x, y, -28, 3.89, 0.15, 0.19)
  }
  batch(gateRail)
  const bell = group(scene, 0, 4.05, -27.84)
  disc(bell, 0x396f6b, 0, -1.11, 0, 0.681, 1.209, 1.014, 22)
  bead(bell, 0x29565b, 0, -0.562, 0, 0.69, 0.493, 0.69)
  for (const k of [-0.7, -1.31, -1.7])
    disc(bell, brass, 0, k, 0, 0.599 - k * 0.272, 0.087, 0.621 - k * 0.272, 18)
  disc(bell, 0x6a3021, 0, -2.19, 0, 0.1, 1.23)
  bead(bell, brass, 0, -2.711, 0, 0.214)
  batch(bell)
  const interact = places.map((p, i) => {
    const g = add(group(), p.x, p.z, p.id === 'ride' ? 6.62 : 2.5, p.id === 'ride' ? 6 : 1.72)
    if (p.id === 'ride') return ride(g)
    if (p.id === 'pond') return pond(g)
    if (p.id === 'bell')
      return (a) => {
        bell.rotation.z = a > 0 ? 0.566 * sin(a * 6) * Math.exp(-a * 0.47) : 0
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
  cord.position.set(0, 0, -27.81)
  const sticks = [-1, 1].map(() => {
    const p = group(scene)
    bar(p, 0xf5c778, [0, 0, -0.146], [0, 0, 0.914], 0.047, 0.074)
    bead(p, tea, 0, 0, 0.94, 0.121)
    return batch(p)
  })
  const fall = petals(scene)
  let seat
  return {
    update(t, camera, plaza) {
      const { hero, active, elapsed } = plaza
      cord.visible = places[active]?.id === 'bell'
      sticks.forEach((p) => (p.visible = places[active]?.id === 'drum'))
      sky.position.copy(camera.position)
      fall(t, hero.x, hero.z)
      for (const { g, w, d } of faded) {
        const { x, z } = g.position
        const ahead = z > hero.z + 0.73 && z < camera.position.z + d
        g.visible =
          !(ahead && (Math.abs(x - hero.x) < w + 1.21 || Math.abs(x - camera.position.x) < w + 1.5)) &&
          z < camera.position.z + d + 3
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
