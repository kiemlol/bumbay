// Nine play spaces. All marks, hazards and scenery are modelled in world units.
import * as T from 'three'
import {
  group,
  box,
  cyl,
  oval,
  ring,
  tube,
  batch,
  rnd,
  white,
  blue,
  sun,
  red,
  navy,
  decal,
  shadow,
  raft,
  lifering,
} from './art.js'
import {
  block,
  disc,
  bead,
  bar,
  band,
  ink,
  tea,
  brass,
  aqua,
  tile,
  lacquer,
  crimson,
  timber,
  textureFloor,
  panel,
  lantern,
  gate,
  blossomTree,
  petals,
  lamp,
  crest,
} from './craft.js'
import { tau, ventPhase, lanePoint, heading, gates, piers } from './rules.js'
const { sin, cos, PI } = Math
const both = [-1, 1]
const berry = 0xf32f59,
  mint = 0x34e5be,
  pink = 0xff97bd,
  steel = 0x4f6284
function label(g, x, y, z, w, d, text, bg, fg) {
  const p = panel(g, x, y, z, w, d, text, bg, fg)
  p.rotation.x = -0.335
  return p
}
function ground(g, c) {
  const a = block(g, c, 0, -1.94, 0, 231, 0.29, 231)
  a.castShadow = false
}
function grain(ctx, n, color = '#ffffff') {
  for (let i = 0; i < 11000; i++) {
    ctx.fillStyle = i % 3 ? color + '2b' : '#1f0e3021'
    ctx.fillRect(rnd() * n, rnd() * n, rnd() * 3, 1.5)
  }
}
function rim(g, x, z, r, c = white, y = 0.036) {
  const a = ring(g, c, x, y, z, r, 0.047)
  a.rotation.x = PI * 0.5
  return a
}
function pipe(g, x, z, w, h, c) {
  for (const s of both) {
    disc(g, ink, x + s * w, 0.57, z, 0.326, 1.1)
    disc(g, brass, x + s * w, 1.04, z, 0.337, 0.17)
  }
  tube(
    g,
    c,
    [
      [x - w, 0, z],
      [x - w, h - 0.45, z],
      [x - w + 0.7, h, z],
      [x + w - 0.7, h, z],
      [x + w, h - 0.45, z],
      [x + w, 0, z],
    ],
    0.208,
    22,
    8
  )
}
function waterGarden(parent, w) {
  const root = group(parent),
    g = group(root),
    scenic = group(root)
  block(g, 0x673931, 0, -0.342, -1.89, 2 * w, 0.394, 8.44)
  for (let j = 0; j < 15; j++) {
    const z = 2.218 - 0.57 * j
    for (let a of both) {
      block(
        g,
        [0xe8a663, 0xffcd85, 0xf6bd7b, 0xe4a25d][(j + (a > 0 ? 1 : 0)) % 4],
        (a * w) / 2,
        -0.14,
        z,
        w - 0.025,
        0.28,
        0.554
      )
      for (let x of [a * 0.26, a * (w - 0.27)]) disc(g, 0x9d6040, x, 0.003, z, 0.049, 0.012, 0.049, 7)
    }
  }
  for (let k = 0; k < 160; k++) {
    const x = (rnd() - 0.5) * (2 * w - 1)
    block(
      g,
      k % 2 ? 0xc98859 : 0xffd298,
      x,
      0.002,
      2.218 - 0.57 * (k % 15) + rnd() * 0.419 - 0.217,
      0.13 + rnd() * 1.92,
      0.002,
      0.013
    )
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 3.26
    disc(g, tea, x, 0.015, -3.74, 0.227, 1.877)
    disc(g, brass, x, 0.867, -3.74, 0.273, 0.193)
    if (i !== 3) {
      for (let a of [0, 0.43])
        tube(
          g,
          lacquer,
          [
            [x, 0.8 - a, -3.74],
            [x + 1.63, 0.537 - a, -3.74],
            [x + 3.26, 0.8 - a, -3.74],
          ],
          0.074
        )
    }
    if (i % 2) lantern(g, x, 1.67, -3.74, 1.16)
  }
  for (const s of both) {
    for (const z of [2.21, -2.34]) {
      disc(g, tea, w * s, -0.289, z, 0.352, 1.64)
      for (let i = 0; i < 3; i++) disc(g, brass, w * s, 0.146 + i * 0.08, z, 0.371, 0.066)
    }
    for (let j = 0; j < 2; j++) {
      const p = group(g, s * (8.24 + 0.82 * j), 0, 0.23 - 0.45 * j)
      disc(p, timber, 0, 0.387, 0, 0.47, 0.774, 0.368)
      for (let h of [0.09, 0.64]) disc(p, ink, 0, h, 0, 0.393 + 0.121 * h, 0.08)
      disc(p, 0x39818c, 0, 0.78, 0, 0.389, 0.014)
    }
  }
  batch(g)
  const second = g.clone()
  parent.add(second)
  gate(root, 1, -20).scale.setScalar(1.15)
  const tree = blossomTree(true)
  const maples = group(root)
  for (const s of both) {
    const sapling = tree.clone()
    sapling.position.set(3.52 * s - 0.4, 0.14, -11.86 + 0.37 * s)
    sapling.scale.setScalar(0.55 + 0.036 * s)
    maples.add(sapling)
  }
  for (let j = 0; j < 9; j++) {
    const x = j * 5.38 - 21.52,
      z = -14.8 - 2 * cos(j * 1.83)
    bead(scenic, j % 2 ? 0x879b65 : 0x7baa6d, x, -0.71, z, 5.97, 1.69, 3.24)
    if (j === 4) continue
    const copy = tree.clone()
    root.add(copy)
    copy.position.set(x, 0.21, z)
    copy.scale.setScalar(0.937 + 0.15 * sin(j))
    for (let i = 0; i < 21; i++) {
      let h = rnd() * 2.62
      const a = group(scenic, x + 2.87 * rnd(), -0.71, z + 2.7 * rnd())
      a.rotation.z = 0.64 * cos(i)
      disc(a, i % 2 ? 0x80aa35 : 0xc1c953, 0, h / 2, 0, 0.02, h, 0.086, 5)
    }
  }
  const lilies = group(parent)
  for (let j = 0; j < 72; j++) {
    const x = (j % 2 ? 1 : -1) * (8.72 + rnd() * 7),
      z = (rnd() - 0.5) * 15 + 1
    const p = group(scenic, x, -0.68, z)
    disc(p, 0x56a85b, 0, 0.01, 0, 0.38, 0.036, 0.385, 10)
    if (j % 3 === 0) {
      for (let k = 0; k < 7; k++)
        bead(p, pink, 0.107 * sin(k * 0.897), 0.153, 0.107 * cos(k * 0.897), 0.083, 0.15, 0.091)
      bead(p, sun, 0, 0.189, 0, 0.102)
    }
    if (j < 4) {
      const copy = p.clone()
      const [left, depth] = [
        [-4.38, -2.26],
        [-4.97, -1.73],
        [3.15, -3.38],
        [3.88, -2.89],
      ][j]
      copy.position.set(left, -0.68, depth)
      lilies.add(copy)
    }
  }
  batch(lilies)
  for (let i = -20; i <= 20; i++)
    bead(
      scenic,
      i % 2 ? 0x565774 : 0x857587,
      i * 1.13,
      -0.753,
      -11 + sin(i * 0.44),
      1.42,
      1.04 + rnd() * 0.936,
      1.69
    )
  for (let i = -10; i <= 10; i++) {
    const x = 1.34 * i
    const p = group(scenic, x, 0.134 + 0.16 * cos(i * 3.2), -9.65 + sin(i * 0.72))
    for (let j = 0; j < 5; j++) {
      const q = group(p, j * 0.274, 0, rnd() * 0.439)
      q.rotation.z = 0.421 * sin(j + i)
      disc(q, 0x659744, 0, 0.432, 0, 0.015, 1.172, 0.056, 5)
      bead(q, 0xdc8552, 0, 1.03, 0, 0.089, 0.243, 0.089)
    }
    bead(p, 0x7ba45a, 0, 0, -0.23, 0.865, 0.426, 0.627)
    bead(p, 0xaac75c, 0.41, 0.129, -0.21, 0.76, 0.439, 0.634)
  }
  const pails = group(root)
  for (let s of both) {
    const h = group(pails, 7.349 * s, 0.047, -0.56)
    disc(h, tea, 0, 0.417, 0, 0.556, 0.73, 0.39)
    for (let k = 0; k < 5; k++)
      disc(h, k % 2 ? 0xd8984d : 0xffc378, 0, 0.156 + k * 0.131, 0, 0.427 + 0.029 * k, 0.103)
    disc(h, 0x4cc5d6, 0, 0.787, 0, 0.494, 0.02)
    tube(
      h,
      ink,
      [
        [-0.513, 0.74, 0],
        [-0.399, 1.318, 0],
        [0, 1.466, 0],
        [0.399, 1.318, 0],
        [0.513, 0.74, 0],
      ],
      0.043
    )
  }
  for (const pail of pails.children) batch(pail)
  const frontPails = pails.clone()
  parent.add(frontPails)
  batch(scenic)
  const fall = petals(root, 110)
  let previousOffset
  return (m, t, dockOffset = 0) => {
    fall(t, 0, 12)
    if (dockOffset === previousOffset) return
    previousOffset = dockOffset
    root.position.z = -dockOffset
    second.visible = maples.visible = lilies.visible = dockOffset > 0
    second.position.z = dockOffset
    frontPails.visible = second.visible
    frontPails.position.z = dockOffset
    for (const [i, s] of both.entries()) {
      const x = dockOffset ? 3.84 * s - 0.4 : 7.349 * s
      pails.children[i].position.x = frontPails.children[i].position.x = x
    }
  }
}
function dohyo(root, w, d) {
  const base = group(root)
  const g = group(base)
  block(g, tea, 0, -0.51, 0, w * 2, 0.88, d * 2)
  block(g, brass, 0, -0.31, 0, w * 2 + 0.06, 0.124, d * 2 + 0.073)
  for (let a of both) {
    block(g, crimson, 0, -0.539, a * d, w * 2, 0.171, 0.061)
    for (let j = -9; j <= 9; j++) bead(g, brass, j * 0.937, -0.523, a * (d + 0.04), 0.084)
  }
  batch(g)
  textureFloor(
    base,
    0,
    0,
    0,
    w * 2,
    d * 2,
    (c, n) => {
      const strips = 17,
        h = n / strips
      for (let j = 0; j < strips; j++) {
        c.fillStyle = j % 2 ? '#f8c887' : '#f7c380'
        c.fillRect(0, j * h, n, h)
        c.fillStyle = '#c28350'
        c.fillRect(0, j * h, n, 2)
        for (let i = 0; i < 48; i++) {
          c.fillStyle = i % 2 ? '#ad66352b' : '#fff6dc4d'
          c.fillRect(rnd() * n, (j + rnd()) * h, 30 + rnd() * 146, 1 + rnd() * 2)
        }
      }
      grain(c, n)
      c.translate(n / 2, n / 2)
      c.scale(d / w, 1)
      for (const [r, b, t] of [
        [423, 46, '#b44832'],
        [423, 28, '#fff4bc'],
        [379, 7, '#c5704d'],
        [189, 5, '#ffeed8'],
      ]) {
        c.beginPath()
        c.arc(0, 0, r, 0, tau)
        c.lineWidth = b
        c.strokeStyle = t
        c.stroke()
      }
      for (let i = 0; i < 45; i++) {
        c.rotate(tau / 45)
        c.fillStyle = '#cf4231'
        c.fillRect(-6, 406, 12, 34)
      }
      c.rotate(-PI * 0.5)
      c.fillStyle = '#ca5539'
      for (let j = 0; j < 4; j++) {
        c.beginPath()
        c.ellipse(89 * cos(j * 0.75 - 1.125), 118 * sin(j * 0.75 - 1.125), 35, 25, 0, 0, tau)
        c.fill()
      }
      c.beginPath()
      c.ellipse(-37, 0, 69, 87, 0, 0, tau)
      c.fill()
    },
    1,
    1,
    1024
  )
  const edge = group(base)
  for (let a of both) {
    for (let i = -5; i <= 5; i++) {
      const x = (i * (w - 0.4)) / 5
      block(edge, i % 2 ? crimson : lacquer, x, -0.122, a * (d - 0.215), 1.75, 0.29, 0.42)
      for (let k of [-0.58, 0, 0.58]) bead(edge, brass, x + k, 0.043, a * (d - 0.215), 0.063)
    }
    block(edge, lacquer, a * (w - 0.17), -0.164, 0, 0.36, 0.371, d * 2)
  }
  batch(edge)
  const arch = gate(root, 0, -12.75)
  arch.scale.setScalar(0.927)
  const modes = group(root)
  for (let s of both) {
    for (let i = 0; i < 7; i++) {
      const x = s * (12.13 + 1.603 * cos(i)),
        z = (i - 4) * 2.486
      const g = group(modes, x, 0, z)
      disc(g, ink, 0, -0.29, 0, 1, 0.87)
      disc(g, lacquer, 0, 0.27, 0, 0.811, 0.6)
      disc(g, white, 0, 0.61, 0, 0.72, 0.077)
      for (let a = 0; a < 12; a++)
        bead(g, brass, sin(a * 0.524) * 0.792, 0.472, cos(a * 0.524) * 0.792, 0.066)
    }
    const p = group(modes, 8.36 * s, 0, -9.51)
    block(p, tea, 0, -0.35, 0, 7, 0.721, 2.48)
    for (let k = -2; k <= 2; k++) {
      disc(p, tea, k * 1.422, 1, 0, 0.085, 2.5)
      lantern(p, k * 1.422, 2.527, 0, 1.43, k % 2 ? lacquer : 0xffae1a)
    }
  }
  batch(modes)
  const wave = ring(root, 0xffee46, 0, 0.139, 0, 1, 0.058)
  wave.rotation.x = PI / 2
  const warning = ring(root, red, 0, 0.122, 0, 1, 0.083)
  warning.rotation.x = PI / 2
  return {
    base,
    update(m, t) {
      const a = m.t % 9
      wave.visible = a > 6
      const r = Math.max(0.01, (a - 6) * 4.1)
      wave.scale.set(r, r, 1)
      warning.visible = a > 4.7 && a < 6
      warning.scale.setScalar(0.81 + 0.163 * sin(19 * t))
    },
  }
}
export function venue(root, game) {
  const { w, d, id } = game
  let update = () => {}
  if (id === 'raft') return dohyo(root, w, d)
  const set = {
    fish: waterGarden,
    soccer: stadium,
    gems: mine,
    run: aquaPark,
    bomb: forge,
    infect: labs,
    kart: track,
    crabs: sweetIsland,
  }
  update = set[id](root, w, d)
  frontage(root, id, w, d)
  const powers = powerPads(root, game)
  return {
    update(m, t, dockOffset) {
      update(m, t, dockOffset)
      powers(m, t)
    },
  }
}

function stadium(root, w, d) {
  const g = group(root)
  ground(g, 0x186076)
  block(g, 0x538e77, 0, -0.64, 0, 35, 0.63, 23)
  for (let i = 0; i < 5; i++) {
    const h = group(g)
    h.position.z = -d - 1.99 - i * 1.21
    block(h, steel, 0, -0.23 + i * 0.31, 0, 41, 0.59 + i * 0.62, 1.51)
    block(h, 0x214660, 0, 0.078 + i * 0.62, 0.35, 40, 0.187, 0.793)
    block(h, i % 2 ? 0x1576b4 : 0x23b6bb, 0, 0.136 + i * 0.62, 0.74, 40, 0.096, 0.144)
  }
  const crowd = group(root)
  for (let s of both) {
    const c = s < 0 ? blue : red
    for (let i = 0; i < 4; i++) {
      const x = s * (w + 2.86 + i * 0.98)
      block(g, ink, x, -0.177 + i * 0.263, 0, 1.34, 0.47 + i * 0.59, 18.68)
      block(g, i % 2 ? white : c, x, 0.07 + i * 0.536, 0, 0.84, 0.112, 18.68)
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 19; i++) {
        const x = s * (0.6 + i * 1.02 + (j % 2) * 0.22),
          z = -d - 1.984 - j * 1.25
        const h = group(crowd, x, j * 0.612 + 0.43, z)
        const fur = [0xffbb63, white, 0xffa6a3, 0xbc7453][(j * 3 + i) % 4]
        bead(h, (i + j) % 4 === 0 ? 0xffc81b : c, 0, 0, 0, 0.367, 0.373, 0.267)
        bead(h, fur, 0, 0.416, 0, 0.354, 0.322, 0.319)
        for (let q of both) {
          bead(h, fur, q * 0.221, 0.698, 0, 0.113)
          bead(h, ink, q * 0.118, 0.437, 0.289, 0.038, 0.066, 0.049)
          if (i % 4 === j) bar(h, c, [q * 0.26, 0, 0], [q * 0.477, 0.55, 0], 0.084)
        }
      }
    for (let j = 0; j < 2; j++) {
      const mast = group(g, s * (8.85 + j * 4.97), 0, -9.19 + j * 5)
      disc(mast, steel, 0, 2.12, 0, 0.114, 4.531)
      block(mast, ink, 0, 4.62, 0, 2.89, 1.47, 0.294)
      for (let x = -2; x <= 2; x++)
        for (let k = -1; k < 2; k++)
          bead(mast, 0xfff6ad, x * 0.53, 4.62 + k * 0.402, 0.21, 0.206, 0.172, 0.084)
    }
    for (const q of both) {
      const corner = group(g, s * (w - 0.36), 0, q * (d - 0.34))
      disc(corner, white, 0, 0.847, 0, 0.036, 1.674)
      block(corner, c, -s * 0.341, 1.595, 0, 0.713, 0.41, 0.033)
    }
    for (let z of [1, -1]) {
      const fence = group(g, s * (w + 0.743), 0, z * (d / 2 + 1.23))
      block(fence, c, 0, 0.469, 0, 0.23, 0.881, d - 2)
      for (let i = -3; i <= 3; i++)
        block(fence, white, 0, 0.36, i * 0.754, 0.25, 0.39, 0.185).rotation.x = 0.52
    }
  }
  block(g, ink, 0, 0.447, -d - 0.51, w * 2 + 2.4, 0.94, 0.35)
  for (let j = -3; j <= 3; j++)
    label(
      root,
      j * 3.476,
      0.513,
      -d - 0.311,
      3.39,
      0.832,
      j % 2 ? 'HIKARI' : 'BUMP BAY',
      j % 2 ? '#154984' : '#ce263e'
    )
  label(root, 0, 0.671, -10.76, 5.78, 2.252, 'HIKARI FC', '#0a253f')
  batch(g)
  batch(crowd).children[0].castShadow = false
  const clap = group(root)
  for (let j = 0; j < 33; j++) {
    const x = (j - 16) * 0.722
    block(clap, j % 2 ? 0xffef62 : 0x57f1ff, x, 0.247, d + 0.36, 0.467, 0.182, 0.167)
  }
  batch(clap)
  return (m, t) => {
    crowd.position.y = 0.069 * sin(t * 4) + (m.resetTime > 0 ? 0.51 * Math.abs(sin(t * 13)) : 0)
    clap.scale.y = m.resetTime > 0 ? 3 + 1.94 * sin(t * 16) : 1
  }
}
function mine(root, w, d) {
  const g = group(root),
    magenta = 0xe03fbd,
    quartz = 0xa259ff
  ground(g, 0x341d57)
  block(g, 0x372458, 0, -0.854, 0, w * 2 + 0.23, 1.603, d * 2 + 0.23)
  textureFloor(
    root,
    0,
    -0.002,
    0,
    2 * w,
    2 * d,
    (c, n) => {
      c.fillStyle = '#483160'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = (n * i) / 6,
            y = (j * n) / 4
          c.fillStyle = (i + j) % 2 ? '#9685bc' : '#ad96cf'
          c.beginPath()
          c.roundRect(x + 2, y + 3, n / 6 - 4, n / 4 - 6, 11)
          c.fill()
          c.strokeStyle = '#ccb4df'
          c.lineWidth = 3
          c.stroke()
        }
      grain(c, n)
    },
    2,
    2
  )
  function quartzCluster(x, z, s) {
    const p = group(g, x, -0.87, z)
    p.scale.setScalar(s)
    for (let k = -3; k <= 3; k++) {
      const o = group(p, k * 0.417, 0, rnd() * 0.69),
        h = rnd() * 2.41 + 1.93
      o.rotation.z = -k * 0.233
      const c = [0x68fbf4, 0x3459c8, quartz, magenta][(k + 4) % 4]
      disc(o, c, 0, h / 2, 0, 0.372, h, 0.487, 5)
      disc(o, k % 2 ? 0xff92ef : 0xbbf3ff, 0, h + 0.348, 0, 0.008, 0.72, 0.377, 5)
      block(o, white, 0.061, h - 0.268, 0.319, 0.043, 0.627, 0.03)
    }
  }
  for (let i = -8; i <= 8; i++) {
    const x = i * 2.56
    bead(g, i % 2 ? 0x563970 : 0x70528a, x, -0.11, -d - 5, 3, 2 + rnd() * 3.22, 2.4)
    if (i % 3 !== 0) quartzCluster(x, -d - 4, 0.86)
  }
  for (const s of both) {
    for (let i = -4; i <= 4; i++) {
      const z = i * 2.49
      bead(g, i % 2 ? 0x6b4d8a : 0x523e79, s * (w + 3), -0.642, z, 2.11, 1 + rnd() * 1.828, 2)
      if (i % 2) quartzCluster(s * (w + 2.23), z, 0.717)
    }
    for (let k = 0; k < 4; k++) {
      const p = group(g, s * (2 + k * 3), 0, -d - 1.34)
      block(p, tea, 0, 1.233, 0, 0.41, 3.177, 0.497)
      block(p, timber, 0, 2.77, 0, 3.49, 0.322, 0.521)
      for (let q of both) block(p, timber, q * 0.54, 2.23, 0, 0.201, 1.36, 0.271).rotation.z = -q * 0.777
      disc(p, brass, 0, 1.87, 0.384, 0.249, 0.43, 0.312, 8)
      disc(p, ink, 0, 2.17, 0.384, 0.083, 0.198, 0.333, 8)
    }
    for (let q of both) {
      const z = q * (d + 0.239)
      for (let i = -12; i <= 12; i++) block(g, timber, i * 0.891, 0.057, z, 0.211, 0.131, 0.763)
      block(g, 0x3c2850, 0, 0.173, z + s * 0.246, w * 2 + 0.221, 0.134, 0.117)
      block(g, brass, 0, 0.242, z + s * 0.246, w * 2 + 0.214, 0.012, 0.123)
    }
  }
  for (let q of [-1, 0, 1]) {
    rim(g, 0, 4.47 * q, 0.947, q ? sun : magenta)
    rim(g, 0, 4.47 * q, 1.086, white)
  }
  batch(g)
  const cart = group(root)
  block(cart, ink, 0, 0.693, 0, 2.091, 0.59, 0.93)
  block(cart, timber, 0, 0.88, 0, 2.23, 0.148, 1)
  for (let i = 0; i < 11; i++)
    bead(cart, i % 2 ? sun : 0xff912b, rnd() * 1.636 - 0.81, 1 + rnd() * 0.135, rnd() * 0.56 - 0.27, 0.227)
  for (let s of both) bar(cart, steel, [s * 0.783, 0.42, -0.39], [s * 0.783, 0.42, 0.49], 0.261)
  batch(cart).position.z = d + 0.197
  return (m, t) => {
    cart.position.x = sin(t * 0.413) * w * 0.91
  }
}
function aquaPark(root, w) {
  const g = group(root)
  const colors = [0x16b7df, 0xff4168, 0xffbc16, 0x23d798, 0x8a5bfc, 0xff9435]
  piers.forEach(([a, b], i) => {
    const h = group(g, 0, 0, (a + b) / 2),
      c = colors[i]
    for (let s of both) {
      const x = s * (w + 0.272)
      bar(h, c, [x, 0.16, (b - a) * 0.5], [x, 0.16, (a - b) * 0.5], 0.392)
      for (let z of [a - 1, b + 1]) {
        const flag = group(g, s * (w - 0.189), 0, z)
        disc(flag, navy, 0, 1.21, 0, 0.059, 2.78)
        bead(flag, brass, 0, 2.59, 0, 0.159)
        block(flag, c, s * 0.78, 2.092, 0, 1.571, 0.839, 0.083)
        block(flag, white, s * 0.77, 2.09, 0.047, 0.489, 0.49, 0.036).rotation.z = 0.784
      }
      if (i % 2 === 0) {
        const slide = group(h, x + s * 3.067, 0, 0)
        for (let j = 0; j < 3; j++) {
          const pt = Array.from({ length: 14 }, (_, k) => [
            2.05 * cos((tau * k) / 13),
            5.9 - 1.89 * j - (1.89 * k) / 13,
            2.05 * sin((tau * k) / 13),
          ])
          tube(slide, j % 2 ? white : c, pt, 0.625, 24, 8)
        }
        disc(slide, brass, 0, 2.49, 0, 0.36, 6.462)
        disc(slide, c, 0, 6.02, 0, 0.142, 1.38, 2.1)
      } else {
        for (let j = 0; j < 5; j++) {
          const post = group(h, x + s * 2.53, 0, j * 2.4 - 4.82)
          disc(post, c, 0, 0, 0, 0.654, 1.43)
          disc(post, white, 0, 0.161, 0, 0.674, 0.194)
          bead(post, sun, 0, 0.823, 0, 0.582, 0.383, 0.582)
        }
      }
    }
    label(root, 5.33, 0.231, a - 1.53, 1.51, 0.74, '0' + (i + 1), '#113775').rotation.x = -1.571
  })
  label(root, 0, 3.711, -66.59, 11.58, 1.113, 'BUMP   •   FINISH', '#102e64')
  for (let s of both) disc(g, lacquer, s * 5.31, 1.956, -66.52, 0.167, 4.226)
  batch(g)
  return () => {}
}

function forge(root, w, d) {
  const g = group(root)
  ground(g, 0xeb3e16)
  textureFloor(
    root,
    0,
    -1.183,
    0,
    80,
    80,
    (c, n) => {
      c.fillStyle = '#ffbf08'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 900; i++) {
        c.fillStyle = ['#ff5e05', '#ff2a00', '#ffb10f', '#ff6714', '#f85012'][i % 5]
        c.beginPath()
        c.ellipse(rnd() * n, rnd() * n, 5 + 25 * rnd(), 1 + 6 * rnd(), -0.14, 0, tau)
        c.fill()
      }
    },
    4,
    4
  )
  block(g, 0x432e43, 0, -0.736, 0, 2 * w + 0.31, 1.33, 2 * d + 0.31)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 7; j++) {
      const p = group(g, ((i - 4.5) * w) / 5, -0.098, ((j - 3) * d * 2) / 7)
      box(
        p,
        [0x715569, 0x896273, 0x765466][(i * 7 + j) % 3],
        0,
        0,
        0,
        w / 5 - 0.046,
        0.194,
        (2 * d) / 7 - 0.046,
        0.055
      )
      for (let s of both)
        for (let a of both)
          disc(p, 0xb6927e, s * (w / 10 - 0.144), 0.104, a * (d / 7 - 0.147), 0.049, 0.038, 0.051, 6)
    }
  for (let s of both) {
    const z = s * d
    block(g, ink, 0, 0.03, z, 2 * w, 0.136, 0.44)
    for (let i = -15; i <= 15; i++)
      block(g, brass, i * 0.663, 0.105, z, 0.285, 0.026, 0.488).rotation.y = 0.376
    for (let j = -4; j <= 4; j++) {
      const x = s * (w + 2.32 + cos(j) * 0.52)
      disc(g, 0x562e3a, x, -0.84, j * 2.27, 1.24, 1.97, 1.218, 7)
      disc(g, 0x331e33, x, 0.28, j * 2.27, 1.15, 0.411, 1.32, 7)
      disc(g, 0xff7735, x, 0.46, j * 2.27, 0.882, 0.112, 0.79)
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (3.618 + j * 3.54),
        p = group(g, x, 0, -d - 3.29)
      disc(p, ink, 0, 1.06, 0, 1.15, 4.58, 1.54)
      disc(p, 0x763746, 0, 3.89, 0, 0.741, 3.11, 0.823)
      for (let k = 0; k < 4; k++)
        disc(p, k % 2 ? 0xfa4c24 : brass, 0, 1.08 * k + 0.73, 0, 1.36 - k * 0.14, 0.228)
      disc(p, 0x482538, 0, 5.32, 0, 1.07, 0.483)
      disc(p, 0xff8b22, 0, 5.578, 0, 0.85, 0.064)
      pipe(p, 0, 1.12, 1.39, 2.497, 0xb35937)
    }
  }
  label(root, 0, 1.57, -8.48, 5.65, 1.436, '▲  MAGMA  ▲', '#451e30', '#ffba36')
  for (let i = -12; i <= 12; i++) {
    const x = i * 2.36
    disc(g, 0x4f2d44, x, 0.115, -15 + sin(i), 0.2 + rnd(), 4 + rnd() * 10, 2.049, 6)
  }
  batch(g)
  const embers = Array.from({ length: 36 }, (_, i) =>
    bead(root, i % 2 ? 0xffd549 : 0xff6217, 0, 0, 0, 0.073, 0.21, 0.073)
  )
  return (m, t) =>
    embers.forEach((e, i) => {
      e.position.set(sin(i * 8.32) * (w + 6), ((i * 0.81 + t * 1.25) % 6) - 0.31, -d - 1.35 + sin(i * 3.81))
    })
}
function labs(root, w, d) {
  const g = group(root)
  ground(g, 0x153251)
  block(g, 0x134360, 0, -0.526, 0, w * 2, 1, d * 2)
  textureFloor(
    root,
    0,
    -0.008,
    0,
    w * 2,
    d * 2,
    (c, n) => {
      c.fillStyle = '#72b0c0'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = j % 2 === i % 2 ? '#bbebed' : '#cbedf3'
          c.beginPath()
          c.roundRect((i * n) / 4 + 2, (j * n) / 4 + 3, n / 4 - 4, n / 4 - 6, 14)
          c.fill()
          c.fillStyle = '#85c8d1'
          for (let q = 0; q < 5; q++) c.fillRect((i * n) / 4 + 14 + q * 7, (j * n) / 4 + 16, 3, 11)
        }
      grain(c, n)
    },
    3,
    2
  )
  for (let s of both) {
    block(g, 0x2d697c, 0, 0.087, s * d, w * 2, 0.31, 0.373)
    block(g, mint, 0, 0.25, s * d, w * 2, 0.069, 0.211)
    block(g, 0x499db1, s * w, 0.094, 0, 0.338, 0.32, d * 2)
    for (let i = 0; i < 7; i++) {
      const x = s * (w + 1.82),
        z = (i - 3) * 2.978
      const capsule = group(g, x, 0, z)
      disc(capsule, ink, 0, -0.496, 0, 1.267, 1.65)
      disc(capsule, white, 0, 0.577, 0, 1.21, 0.572)
      disc(capsule, 0x37e6c3, 0, 1.302, 0, 0.942, 0.95)
      disc(capsule, ink, 0, 1.889, 0, 1.065, 0.253)
      disc(capsule, 0x93e550, 0, 2.014, 0, 0.852, 0.073)
      for (let k = 0; k < 8; k++)
        disc(capsule, steel, cos(k * 0.785) * 0.986, 1.257, sin(k * 0.785) * 0.986, 0.038, 1.033)
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (4.37 + j * 3.57)
      const p = group(g, x, 0, -d - 2.72)
      block(p, steel, 0, 1.33, 0, 3.258, 6.03, 1.37)
      block(p, ink, 0, 2.156, 0.62, 2.98, 3.53, 0.359)
      for (let i = -2; i <= 2; i++) block(p, 0x3f8f91, 0, 2.102 + i * 0.572, 0.827, 2.748, 0.157, 0.056)
      disc(p, white, 0, -0.118, 2, 1.35, 1.61)
      disc(p, ink, 0, 0.64, 2, 1.217, 0.318)
      bead(p, 0x90d631, 0, 1.59, 2, 0.893, 0.991, 0.894)
      for (let k = 0; k < 10; k++) {
        const a = k * 0.6283
        bar(p, 0x62a316, [0, 1.61, 2], [sin(a) * 1.1, cos(a) * 1.12 + 1.61, 2.28], 0.104)
        bead(p, 0xc7ff66, sin(a) * 1.1, cos(a) * 1.12 + 1.61, 2.28, 0.189)
      }
      for (let q of both) bead(p, 0x39772c, q * 0.306, 1.694, 2.811, 0.101, 0.166, 0.063)
    }
  }
  block(g, 0x245876, 0, 1.39, -9, 5.48, 5, 0.71)
  for (let k = 0; k < 6; k++) block(g, 0x86cee1, 0, 0.521 + k * 0.416, -8.5, 4.76, 0.211, 0.193)
  label(root, 0, 2.86, -8.22, 5.06, 1.33, '✚   LAB  08', '#063556', '#6dffde')
  batch(g)
  return () => {}
}
function track(root, w, d) {
  const g = group(root)
  ground(g, 0x1e1842)
  const road = group(root)
  const segments = 156
  // Adjacent strip vertices use the driving function itself, including cambers.
  for (const [from, to, y, c] of [
    [-2.59, 2.59, -0.032, 0x413e67],
    [-2.82, -2.57, 0, 0x60edff],
    [2.57, 2.82, 0, 0xff52ac],
  ]) {
    const pos = [],
      ind = []
    for (let k = 0; k <= segments; k++) {
      for (let lane of [from, to]) {
        const p = lanePoint((k * tau) / segments, lane)
        pos.push(p.x, y, p.z)
      }
      const i = 2 * k
      if (k) ind.push(i - 2, i - 1, i, i, i - 1, i + 1)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(ind)
    geo.computeVertexNormals()
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide }))
    road.add(m)
    m.receiveShadow = true
  }
  for (let i = 0; i < segments; i++) {
    const a = (i * tau) / segments
    for (const l of [-2.37, 0, 2.37]) {
      const p = lanePoint(a, l),
        ang = heading(a, l)
      if (!l && i % 3 !== 0) continue
      block(
        g,
        l ? (i % 4 < 2 ? 0x8a49fa : white) : 0xcedeec,
        p.x,
        0.009,
        p.z,
        l ? 0.338 : 0.091,
        0.044,
        l ? 0.34 : 0.561
      ).rotation.y = ang
    }
    if (i % 7 === 0) {
      const p = lanePoint(a, 2.942)
      disc(g, ink, p.x, -0.52, p.z, 0.289, 2.034)
      bead(g, i % 2 ? 0xff2895 : 0x42f1ff, p.x, 0.574, p.z, 0.207)
    }
  }
  for (const [a, l, fast] of gates) {
    const { x, z } = lanePoint(a, l)
    const item = group(g, x, 0.032, z)
    item.rotation.y = heading(a, l)
    if (fast) {
      box(item, 0xffac09, 0, 0, 0, 1.692, 0.084, 1.668, 0.04)
      for (let i of [-1, 0, 1])
        for (let s of both)
          block(item, white, s * 0.266, 0.052, i * 0.431, 0.671, 0.037, 0.16).rotation.y = s * 0.573
    } else {
      oval(item, 0x17132f, 0, 0.013, 0, 0.724, 0.043, 0.883, 14)
      bead(item, ink, 0.627, 0.021, 0.611, 0.322, 0.035, 0.26)
      bead(item, 0x998be0, 0.127, 0.061, 0.493, 0.341, 0.009, 0.104)
    }
  }
  for (let j = -6; j <= 6; j++)
    for (let k = 0; k < 2; k++) {
      const p = lanePoint(k * 0.031, j * 0.351)
      block(g, (k + j) % 2 ? white : ink, p.x, 0.064, p.z, 0.417, 0.063, 0.367).rotation.y = heading(
        0,
        j * 0.351
      )
    }
  for (let s of both) {
    for (let k = 0; k < 18; k++) {
      const h = 1.69 + rnd() * 7.33,
        x = s * (1.3 + k * 2.39)
      const p = group(g, x, 0, -14.19 - 2.56 * cos(k * 2.72))
      block(p, 0x342c66, 0, h * 0.5 - 1, 0, 2.22, h + 2, 2.6)
      for (let j = 0; j < Math.floor(h / 0.568); j++)
        for (let i = -1; i <= 1; i++)
          if (rnd() < 0.72)
            block(
              p,
              [0x45ccff, 0xfa59ab, 0xffc364][(j + k) % 3],
              i * 0.598,
              0.35 + j * 0.568,
              1.32,
              0.343,
              0.223,
              0.067
            )
      block(p, 0x19dbf0, 0, h + 0.047, 0, 2.23, 0.146, 2.62)
      disc(p, ink, 0, h + 0.726, 0, 0.04, 1.25)
      bead(p, 0xfe2378, 0, h + 1.355, 0, 0.133)
    }
    for (let i = 0; i < 13; i++) {
      const z = (i - 6) * 2.01
      const p = group(g, 16.37 * s, -1.3, z)
      block(p, 0x382c6f, 0, 1.476, 0, 2.11, 4.12, 1.916)
      for (let j = 0; j < 4; j++)
        block(p, j % 2 ? 0xff62b8 : 0x4efffa, 0, 0.637 * j + 0.835, 0, 2.19, 0.076, 2)
    }
  }
  for (let k = 0; k < 4; k++) {
    const z = (k - 1.5) * 1.63
    block(g, k % 2 ? 0x2d2059 : 0x5a43a7, 0, -0.42, z, 8.23, 1, 1.624)
    for (let i = -3; i <= 3; i++) block(g, 0x8570dd, i * 1.14, 0.123, z, 0.63, 0.055, 0.62).rotation.y = 0.78
  }
  for (let s of both) {
    disc(g, 0x32dcff, s * 3.58, 0.92, 0, 0.148, 2.76)
    bead(g, 0xf89cff, s * 3.58, 2.47, 0, 0.255)
  }
  label(root, 0, 1.56, 0, 6.91, 1.951, 'NEON   ✦   GP', '#241d58', '#ff80d8').rotation.x = -0.838
  batch(g)
  const streaks = Array.from({ length: 4 }, () => {
    const p = group(root)
    for (let s of both) bead(p, 0x43f8f6, 0.367 * s, 0.34, -1.41, 0.115, 0.108, 0.977)
    return batch(p)
  })
  return (m, t) =>
    streaks.forEach((p, i) => {
      const f = m.fighters[i]
      p.position.set(f.x, 0, f.z)
      p.rotation.y = f.a
      p.visible = f.boost > 0 || f.draft
      p.scale.z = f.boost > 0 ? 1 + 0.193 * sin(t * 28) : 0.63
    })
}
function sweetIsland(root, w, d) {
  const g = group(root)
  ground(g, 0x64ccc8)
  block(g, 0xce7d37, 0, -0.917, 0, w * 2 + 0.17, 1.65, d * 2 + 0.22)
  for (let i = 0; i < 4; i++)
    block(g, i % 2 ? 0xff92aa : 0xffe6b2, 0, -1.35 + i * 0.347, 0, w * 2 + 0.21, 0.149, d * 2 + 0.315)
  textureFloor(
    root,
    0,
    0,
    0,
    w * 2,
    d * 2,
    (c, n) => {
      c.fillStyle = '#fecc88'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = (i * n) / 6,
            y = (j * n) / 4
          c.fillStyle = i % 2 === j % 2 ? '#ffdfac' : '#ffca88'
          c.beginPath()
          c.roundRect(x + 2, y + 3, n / 6 - 4, n / 4 - 6, 14)
          c.fill()
          c.strokeStyle = '#e49754'
          c.lineWidth = 2
          c.stroke()
          for (const s of both)
            for (const q of both) {
              c.fillStyle = '#e9a16e'
              c.beginPath()
              c.arc(x + n / 12 + 0.037 * n * s, y + n / 8 + 0.064 * n * q, 4, 0, tau)
              c.fill()
            }
        }
      grain(c, n)
    },
    2,
    2
  )
  for (let s of both) {
    for (let i = 0; i < 41; i++) bead(g, white, i * 0.466 - w + 0.12, -0.063, s * d, 0.314, 0.284, 0.338)
    for (let i = 0; i < 27; i++) bead(g, white, s * w, -0.063, i * 0.48 - d + 0.11, 0.319, 0.25, 0.337)
    for (let j = -4; j <= 4; j++) {
      const z = j * 2.26,
        x = (w + 2.17 + sin(j)) * s
      const p = group(g, x, -0.64, z)
      const c = [berry, mint, 0xa763ea, pink, sun][(j + 5) % 5]
      disc(p, 0xb45531, 0, -0.15, 0, 0.991, 1.765, 0.701, 11)
      for (let i = 0; i < 4; i++)
        bead(p, i % 2 ? white : c, 0, 0.689 + i * 0.277, 0, 1.07 - i * 0.187, 0.412, 1.07 - i * 0.187)
      strawberry(p, 0, 1.897, 0)
    }
    for (let j = 0; j < 6; j++) {
      const x = s * (j * 2.62 + 1.33)
      const p = group(g, x, 0, -d - 2.578)
      p.rotation.z = 0.078 * sin(j * 5.33)
      disc(p, white, 0, 0.741, 0, 0.145, 4.3)
      const y = 2.64 + sin(j)
      for (let i = 0; i < 6; i++)
        bar(
          p,
          i % 2 ? white : [berry, 0x9e6aea, mint][j % 3],
          [0, y, 0.02 * i],
          [0, y, 0.24 + i * 0.021],
          1.238 - i * 0.192,
          1.238 - i * 0.192,
          20
        )
    }
  }
  rim(g, 0, 0, 1.716, berry)
  rim(g, 0, 0, 2.137, white)
  batch(g)
  return () => {}
}
function strawberry(g, x, y, z) {
  const p = group(g, x, y, z)
  disc(p, 0xf32756, 0, 0.004, 0, 0.357, 0.606, 0.153, 9)
  bead(p, berry, 0, 0.301, 0, 0.351, 0.118, 0.35)
  for (let j = 0; j < 7; j++) {
    const a = (j * tau) / 7
    bead(p, sun, 0.283 * sin(a), 0.054, 0.283 * cos(a), 0.037, 0.061, 0.037)
    bead(p, 0x42ac5a, 0.164 * sin(a), 0.429, 0.164 * cos(a), 0.101, 0.057, 0.204).rotation.y = a
  }
}
function powerPads(root, m) {
  const slots = m.pads.map(({ x, z }) => {
    const base = group(root, x, 0.048, z),
      marker = group(base),
      discBase = group(base)
    const c = { bomb: 0xf85227, crabs: berry, run: aqua, infect: 0x009aca }[m.id]
    disc(discBase, ink, 0, 0.031, 0, 1.133, 0.056, 1.19, 24)
    disc(discBase, c, 0, 0.064, 0, 1.03, 0.04, 1.03, 24)
    if (m.id === 'bomb') {
      for (let i = -3; i <= 3; i++)
        block(discBase, ink, i * 0.257, 0.108, 0, 0.133, 0.089, 2.01 - i * i * 0.084)
    } else if (m.id === 'run') {
      for (const s of both)
        for (let i of both)
          block(marker, white, s * 0.338, 0.092, i * 0.319, 0.872, 0.039, 0.18).rotation.y = -s * 0.507
    } else {
      for (let a of [0, 1]) block(marker, white, 0, 0.105, 0, 1.38, 0.067, 0.318).rotation.y = (a * PI) / 2
      if (m.id === 'crabs') strawberry(marker, 0, 0.67, 0)
    }
    batch(discBase)
    batch(marker)
    const pulse = ring(base, m.id === 'bomb' ? 0xffac12 : white, 0, 0.145, 0, 1.13, 0.047)
    pulse.rotation.x = -PI / 2
    const jets = group(base)
    if (m.id === 'bomb') {
      for (let i = -2; i <= 2; i++) {
        disc(
          jets,
          i % 2 ? 0xff5d12 : 0xffce52,
          i * 0.33,
          0.821,
          0.228 * sin(i),
          0.017,
          1.77 + cos(i) * 0.45,
          0.36,
          7
        )
      }
      batch(jets)
    }
    return { marker, pulse, jets }
  })
  const bubbles =
    m.id === 'infect'
      ? m.fighters.map(() => {
          const p = group(root)
          for (let i of [0, 1, 2]) ring(p, 0x43faff, 0, 1.36, 0, 1.534, 0.035).rotation.y = (i * PI) / 3
          return batch(p)
        })
      : []
  return (game, t) => {
    slots.forEach(({ marker, pulse, jets }, i) => {
      const v = ventPhase(game.t, i)
      marker.visible = pulse.visible = game.pads[i].cool <= 0
      if (game.id === 'bomb') {
        jets.visible = v > 5.18
        jets.scale.y = 1 + 0.28 * sin(t * 29)
        pulse.visible = v > 3.49
        pulse.scale.setScalar(1.23 + 0.22 * sin(t * 20))
      } else {
        pulse.scale.setScalar(1 + 0.11 * sin(t * 5))
        if (game.id === 'crabs') marker.rotation.y = t * 2.89
      }
    })
    bubbles.forEach((b, i) => {
      const f = game.fighters[i]
      b.visible = f.shield > 0
      b.position.set(f.x, f.y, f.z)
      b.rotation.y = t * 2.99
    })
  }
}
// Foreground details extend beyond the four walls when the phone camera pans.
function frontage(root, id, w, d) {
  if (['run', 'fish', 'bomb', 'raft'].includes(id)) return
  const g = group(root)
  if (id === 'soccer') {
    for (let i = 0; i < 7; i++) {
      const p = group(g, 0, -0.813 + i * 0.13, d + 1.29 + i * 1.13)
      block(p, ink, 0, -0.447, 0, 39, 1.21, 1.32)
      for (let j = -19; j <= 19; j++) {
        const c = j < 0 ? 0x2368b7 : 0xeb4953
        if (j % 9 === 0) continue
        block(p, c, j, 0.237, 0, 0.913, 0.174, 0.783)
        block(p, c, j, 0.446, 0.32, 0.914, 0.637, 0.183)
        block(p, white, j, 0.793, 0.32, 0.518, 0.064, 0.19)
        if (i % 3 !== 0 && (j + i) % 4 !== 0) {
          bead(p, i % 2 ? 0xf5b454 : 0xffedc1, j, 0.963, 0, 0.349, 0.312, 0.321)
          for (let s of both) bead(p, i % 2 ? 0xf5b454 : 0xffedc1, j + 0.226 * s, 1.191, 0, 0.127)
        }
      }
    }
  } else if (id === 'gems') {
    for (let i = -14; i <= 14; i++) {
      const h = group(g, i * 1.731, -1.41, d + 3.36 + sin(i))
      bead(h, i % 2 ? 0x63437e : 0x573373, 0, 0.039, 0, 1.88, 0.895, 1.873)
      for (let k = -1; k <= 1; k++) {
        const p = group(h, k * 0.35, 0.119, 0)
        p.rotation.z = k * 0.44
        const c = [0x8a54d9, 0xed69cc, 0x5fd6ed][(i + 15) % 3]
        disc(p, c, 0, 0.74, 0, 0.224, 1.49, 0.41, 6)
        disc(p, white, 0, 1.65, 0, 0.01, 0.341, 0.224, 6)
      }
    }
  } else if (id === 'infect') {
    for (let j = -7; j <= 7; j++) {
      const p = group(g, 2.56 * j, -1.06, d + 1.61)
      block(p, 0x245572, 0, -0.1, 2.9, 2.46, 0.69, 8)
      for (let k = 0; k < 10; k++) block(p, steel, 0, 0.292, k * 0.616, 2.39, 0.126, 0.241)
      for (let s of both) block(p, 0x5affd2, s * 1.156, 0.343, 2.87, 0.086, 0.152, 7.11)
    }
    for (let j = 0; j < 2; j++)
      bar(g, j ? 0x258fa3 : ink, [-27, -0.806, d + 0.71 + j * 0.42], [27, -0.806, d + 0.71 + j * 0.42], 0.192)
  } else if (id === 'kart') {
    for (let i = -20; i <= 20; i++)
      for (let j = 0; j < 4; j++) {
        const p = group(g, i * 1.572, -1.23, d + 1.53 + j * 1.37)
        block(p, i % 2 ? 0x432166 : 0x351e5c, 0, -0.1, 0, 1.35, 0.65, 1.19)
        block(p, (i + j) % 2 ? 0xd73495 : 0x2baccb, 0, 0.279, 0, 1.12, 0.103, 0.049)
      }
  } else if (id === 'crabs') {
    for (let i = -24; i <= 24; i++)
      for (let j = 0; j < 4; j++) {
        const p = group(g, i * 1.039, -1.67, d + 1.89 + j * 1.54 + 0.21 * cos(i * 2.45))
        const c = [0xf58aa4, 0xffb946, white, 0x715bdf, 0xff777c][(i + 24 + j) % 5]
        bead(p, j % 2 ? white : 0xffaece, 0, 0.074, 0, 0.658, 0.318, 0.598)
        bar(p, c, [-0.227, 0.388, 0], [0.33, 0.388, 0], 0.077).rotation.y = i * 1.845
      }
  }
  batch(g)
}
