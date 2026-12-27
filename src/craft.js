import * as T from 'three'
import { group, box, oval, ring, cyl, tube, batch, rnd, white, decal, shadow } from './art.js'
const { PI, cos, sin } = Math,
  tau = PI * 2
export const ink = 0x293352,
  lacquer = 0xeb3824,
  crimson = 0xae2526,
  tea = 0x854333,
  timber = 0xb35c32,
  brass = 0xffbe47,
  tile = 0x304566,
  aqua = 0x2cdcc0
export const block = (g, c, x, y, z, w, h, d) => box(g, c, x, y, z, w, h, d, 0)
export const disc = (g, c, x, y, z, r, h, b = r, n = 12) => cyl(g, c, x, y, z, r, h, b, n)
export const bead = (g, c, x, y, z, r, s = r, d = r) => oval(g, c, x, y, z, r, s, d, 8)
export function bar(g, c, a, b, r, k = r, n = 7) {
  const p = new T.Vector3(...a),
    v = new T.Vector3(...b).sub(p)
  const m = cyl(g, c, ...p.addScaledVector(v, 0.5).toArray(), k, v.length(), r, n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
export function band(g, c, x, y, z, r, w, n = 36) {
  const a = group(g, x, y, z)
  const p = new T.CylinderGeometry(r, r, w, n, 1, true)
  const pos = p.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) > 0 ? 1 : 1 - w / r
    pos.setXYZ(i, pos.getX(i) * k, 0, pos.getZ(i) * k)
  }
  p.computeVertexNormals()
  const color = new T.Color(c),
    colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) color.toArray(colors, i * 3)
  p.setAttribute('color', new T.BufferAttribute(colors, 3))
  a.add(new T.Mesh(p))
  return a
}
export function panel(g, x, y, z, w, h, text, bg, fg = '#fff2c9', vertical = false) {
  const a = decal(
    g,
    x,
    y,
    z,
    w,
    h,
    (ctx, n, m) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, n, m)
      ctx.strokeStyle = fg
      ctx.lineWidth = 6
      ctx.strokeRect(10, 10, n - 20, m - 20)
      ctx.fillStyle = fg
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font =
        '900 ' +
        Math.round(vertical ? n * 0.7 : Math.min(m * 0.64, (n * 1.38) / text.length)) +
        'px "Nunito", "Noto Serif CJK JP",serif'
      if (vertical) [...text].forEach((ch, i) => ctx.fillText(ch, n * 0.5, (m * (0.5 + i)) / text.length))
      else ctx.fillText(text, n * 0.5, m * 0.54)
    },
    vertical ? 160 : 640,
    vertical ? 480 : Math.max(100, Math.floor((h * 640) / w))
  )
  a.rotation.x = 0
  return a
}
export function textureFloor(g, x, y, z, w, d, paint, repeatX = 1, repeatZ = 1, n = 512) {
  const floor = decal(g, x, y, z, w, d, paint, n)
  const map = floor.material.map
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(repeatX, repeatZ)
  floor.material.dispose()
  floor.material = new T.MeshStandardMaterial({ map, roughness: 0.91 })
  floor.receiveShadow = true
  return floor
}
export function crest(g, x, y, z, r, c = brass) {
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    bead(g, c, x + sin(a) * r * 0.55, y + cos(a) * r * 0.55, z, r * 0.32, r * 0.48, r * 0.13).rotation.z = -a
  }
  bead(g, white, x, y, z + 0.03, r * 0.23)
}
export function lantern(g, x, y, z, s = 1, c = 0xff4126) {
  const p = group(g, x, y, z)
  p.scale.setScalar(s)
  oval(p, c, 0, 0, 0, 0.395, 0.57, 0.395, 12)
  for (const a of [-1, 1]) {
    disc(p, ink, 0, a * 0.524, 0, 0.232, 0.115)
    disc(p, brass, 0, a * 0.479, 0, 0.245, 0.042)
    for (let k = 0; k < 2; k++) {
      const h = 0.145 + k * 0.155
      disc(p, crimson, 0, a * h, 0, 0.397 * Math.sqrt(1 - (h / 0.57) ** 2), 0.025)
    }
  }
  disc(p, brass, 0, -0.721, 0, 0.044, 0.27, 0.093, 7)
  bead(p, white, 0, 0, 0.383, 0.128, 0.171, 0.035)
  bead(p, crimson, 0, 0, 0.416, 0.058, 0.073, 0.023)
}
export function lamp(g, x, z) {
  const h = group(g, x, 0, z)
  for (const [y, w, t, c] of [
    [0.18, 1, 0.36, 0x86889a],
    [0.45, 0.79, 0.21, ink],
    [1.4, 0.45, 1.7, 0xa7a5aa],
    [2.28, 1, 0.23, tile],
    [2.77, 0.74, 0.81, 0xffdb79],
    [3.23, 1.2, 0.13, ink],
  ]) {
    block(h, c, 0, y, 0, w, t, w)
  }
  for (const k of [-1, 1])
    for (const j of [-1, 1]) block(h, tea, k * 0.352, 2.73, j * 0.352, 0.085, 0.84, 0.085)
  disc(h, tile, 0, 3.49, 0, 0.117, 0.53, 1, 4).rotation.y = 0.785
  bead(h, brass, 0, 3.84, 0, 0.126, 0.19, 0.126)
}
// Swept hip roof with flared eaves, ridge tiles, rain gutters and copper caps.
export function roof(g, y, w, d, h = 1.45, c = tile) {
  const r = group(g, 0, y, 0)
  for (let i = 0; i < 8; i++) {
    const a = i / 8
    const width = w - a * Math.min(w * 0.78, d * 0.73),
      depth = d * (1 - a)
    const yy = a * a * h,
      dy = ((2 * i + 1) * h) / 64
    block(r, i === 0 ? ink : c, 0, yy + dy * 0.5, 0, width, 0.118 + dy, depth)
  }
  const top = w - Math.min(0.78 * w, 0.73 * d)
  block(r, ink, 0, h + 0.07, 0, top + 0.36, 0.23, 0.29)
  for (let s of [-1, 1]) {
    bar(r, brass, [s * (top / 2 + 0.07), h + 0.1, 0], [s * (top / 2 + 0.38), h + 0.4, 0], 0.12, 0.047)
    for (let q of [-1, 1]) {
      const corner = [
        [s * (top / 2), h + 0.11, 0],
        [s * (top * 0.28 + w * 0.24), h * 0.42, q * d * 0.291],
        [s * w * 0.46, 0.159, q * d * 0.46],
        [s * w * 0.525, 0.38, q * d * 0.526],
      ]
      tube(r, ink, corner, 0.117, 7, 6)
      bead(r, brass, ...corner[3], 0.129)
    }
    block(r, brass, 0, -0.086, s * d * 0.5, w, 0.094, 0.1)
    block(r, c, 0, -0.22, s * d * 0.433, w * 0.96, 0.21, 0.28)
    for (let j = 1; j < w / 0.44; j++) {
      const x = j * 0.44 - w / 2
      bar(r, 0x506282, [x, 0.079, s * d * 0.502], [x * 0.53, h * 0.58, s * d * 0.148], 0.079, 0.046, 5)
      block(r, white, x, -0.242, s * d * 0.451, 0.144, 0.16, 0.237)
    }
  }
}
function lattice(g, w, y, h, z) {
  block(g, 0xffdda2, 0, y, z, w, h, 0.154)
  for (let i = -5; i <= 5; i++) block(g, tea, (i * w) / 10, y, z + 0.094, 0.065, h, 0.106)
  for (let j = -2; j <= 2; j++) block(g, tea, 0, y + (h * j) / 4, z + 0.102, w, 0.068, 0.104)
}
export function shrine(parent, x, z, floors = 3) {
  const root = group(parent, x, 0, z),
    g = group(root)
  block(g, 0x69677a, 0, 0.48, 0, 10, 0.99, 7.8)
  for (let i = 0; i < 5; i++)
    block(
      g,
      i % 2 ? 0x9894a2 : 0xb0a7a1,
      0,
      0.11 * i,
      4.69 - 0.34 * i,
      5 + 0.21 * (5 - i),
      0.24 + i * 0.2,
      0.7
    )
  for (let j = 0; j < floors; j++) {
    const y = 1 + j * 4.04,
      w = 8.7 - j * 0.9,
      d = w * 0.82
    const p = group(g, 0, y, 0)
    block(p, tea, 0, 1.63, 0, w, 3.31, d)
    for (const s of [-1, 1]) {
      const side = group(p)
      side.rotation.y = s * PI * 0.5
      lattice(side, d, 1.65, 2.32, w / 2)
      const front = group(p)
      if (s < 0) front.rotation.y = PI
      lattice(front, w, 1.62, 2.38, d / 2)
      for (let a = -2; a <= 2; a++)
        block(front, lacquer, (a * w) / 4, 1.59, d * 0.5 + 0.144, 0.21, 3.32, 0.24)
      block(front, crimson, 0, 2.982, d * 0.5 + 0.19, w + 0.52, 0.38, 0.31)
      block(front, brass, 0, 2.86, d * 0.5 + 0.36, w + 0.54, 0.066, 0.06)
      if (!j) lantern(p, s * (w / 2 - 0.53), 2.3, d * 0.5 + 0.47, 1.2)
      block(p, lacquer, 0, 0.69, s * (d / 2 + 0.42), w + 1.2, 0.126, 0.144)
      for (let i = -5; i <= 5; i++)
        block(p, lacquer, (i * (w + 1.1)) / 10, 0.32, s * (d / 2 + 0.42), 0.086, 0.81, 0.1)
    }
    block(p, ink, 0, 0.05, 0, w + 1.37, 0.25, d + 1.21)
    roof(p, 3.48, w + 2.58, d + 2.07, j === floors - 1 ? 2.31 : 1.42)
  }
  const peak = floors * 4.04 + 2.62
  disc(g, brass, 0, peak + 1.24, 0, 0.023, 3.15, 0.158)
  for (let i = 0; i < 8; i++) disc(g, brass, 0, peak + 0.28 * i, 0, 0.517 - i * 0.052, 0.127)
  bead(g, brass, 0, peak + 2.73, 0, 0.26, 0.38, 0.26)
  batch(g)
  return root
}
export function gate(parent, x, z) {
  const root = group(parent, x, 0, z),
    g = group(root)
  for (let s of [-1, 1]) {
    const k = s * 3.91
    for (const [y, r, h, c] of [
      [0.21, 0.898, 0.42, 0x6b6071],
      [0.58, 0.74, 0.412, ink],
      [1.3, 0.61, 1.05, ink],
      [1.92, 0.59, 0.174, brass],
      [4.87, 0.493, 6.1, lacquer],
      [7.44, 0.68, 0.3, ink],
      [7.68, 0.756, 0.17, brass],
    ])
      disc(g, c, k, y, 0, r, h, r, 18)
    lantern(g, 3.07 * s, 4.72, 0, 1.36)
    block(g, ink, 5.314 * s, 6.2, 0, 0.34, 0.391, 0.49)
    block(g, brass, 5.389 * s, 6.194, 0.258, 0.084, 0.237, 0.06)
    block(g, lacquer, 0, 7.61, 0, 11.41, 0.56, 0.76)
    for (let j = 0; j < 3; j++) {
      const yy = 7.86 + j * 0.204
      const pt = [
        [0, yy, 0],
        [s * 2.8, yy + 0.02, 0],
        [s * 5.15, yy + 0.232, 0],
        [s * 6.32, yy + 0.559, 0],
      ]
      for (let k = 0; k < 3; k++) {
        let [a, b] = pt[k],
          [c, d] = pt[k + 1]
        block(
          g,
          [crimson, brass, ink][j],
          (a + c) / 2,
          (b + d) / 2,
          0,
          Math.hypot(c - a, d - b) + 0.093,
          [0.36, 0.088, 0.37][j],
          0.87 + j * 0.164
        ).rotation.z = Math.atan((d - b) / (c - a))
      }
    }
  }
  block(g, lacquer, 0, 6.22, 0, 10.41, 0.44, 0.41)
  block(g, brass, 0, 6.906, 0.35, 1.37, 2.02, 0.33)
  block(g, ink, 0, 6.906, 0.55, 1.244, 1.904, 0.1)
  crest(g, 0, 6.91, 0.614, 0.49)
  for (let a = 0; a < 2; a++) {
    let path = []
    for (let i = -27; i <= 27; i++) {
      let t = i * 0.144
      path.push([
        t,
        5.04 + 0.046 * t * t + 0.055 * sin(i * 1.47 + a * PI),
        0.338 + 0.052 * cos(i * 1.47 + a * PI),
      ])
    }
    tube(g, a ? 0xe49846 : 0xffd06a, path, 0.078, 56, 6)
  }
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 3; j++) {
      block(
        g,
        white,
        i * 0.732 + j * 0.079,
        4.86 + 0.026 * i * i - 0.14 * j,
        0.354,
        0.145,
        0.249,
        0.043
      ).rotation.z = 0.53
    }
  batch(g)
  return root
}
export function stall(parent, x, z, variant = 0) {
  const root = group(parent, x, 0, z),
    g = group(root)
  const c = [0xda3044, 0x127988, 0x4c509b, 0xde6d22][variant]
  block(g, tea, 0, 2.61, 0, 6.43, 5.26, 3.32)
  lattice(g, 6.17, 3.97, 1.69, 1.711)
  for (let i = -3; i <= 3; i++) block(g, timber, i * 1.042, 3.94, 1.87, 0.111, 1.97, 0.116)
  roof(g, 5.25, 7.84, 5.1, 1.76)
  roof(g, 3.3, 7.22, 6.06, 0.95)
  block(g, 0x542739, 0, 1.64, 1.732, 5.91, 3.08, 0.27)
  for (let s of [-1, 1]) {
    block(g, timber, s * 2.93, 1.62, 2.617, 0.253, 3.22, 0.243)
    lantern(g, s * 2.72, 2.39, 3.13, 0.91, variant === 0 ? 0xffbc43 : 0xff432b)
  }
  block(g, timber, 0, 0.541, 2.59, 5.92, 1.087, 1)
  block(g, 0xffb961, 0, 1.119, 2.6, 6.32, 0.194, 1.134)
  for (let j = -9; j <= 9; j++) block(g, tea, j * 0.309, 0.534, 3.1, 0.047, 0.938, 0.068)
  for (let i = -2; i <= 2; i++) {
    block(g, c, i * 0.944, 2.813, 3, 0.914, 0.883, 0.083)
    block(g, 0xffc466, i * 0.944, 2.484, 3.045, 0.922, 0.047, 0.046)
    crest(g, i * 0.944, 2.871, 3.069, 0.252, white)
  }
  for (let i = -2; i <= 2; i++) {
    const m = group(g, i * 0.975, 1.21, 2.671)
    if (variant === 0 || variant === 3) {
      disc(m, white, 0, 0.149, 0, 0.399, 0.298, 0.173)
      disc(m, crimson, 0, 0.23, 0, 0.366, 0.061, 0.327)
      disc(m, 0xff9b33, 0, 0.315, 0, 0.36, 0.036)
      bead(m, white, 0.134, 0.356, 0.094, 0.126, 0.067, 0.16)
      bead(m, brass, 0.135, 0.415, 0.107, 0.08, 0.041, 0.087)
      block(m, 0x366551, -0.092, 0.427, -0.12, 0.238, 0.263, 0.053).rotation.z = 0.45
      for (let k = 0; k < 2; k++)
        bar(m, 0xffd28a, [-0.18 + k * 0.117, 0.31, 0], [0.034 + k * 0.21, 0.86, -0.047], 0.026)
    } else {
      disc(m, ink, 0, 0.105, 0, 0.34, 0.21, 0.246)
      for (let j = -1; j <= 1; j++) {
        const stick = group(m, j * 0.143, 0.19, 0)
        stick.rotation.z = -j * 0.36
        disc(stick, brass, 0, 0.29, 0, 0.021, 0.75)
        ;[0x80c659, white, 0xff88a5].forEach((v, k) => bead(stick, v, 0, 0.162 + 0.19 * k, 0, 0.116))
      }
    }
  }
  batch(g)
  panel(
    root,
    0,
    4.092,
    1.971,
    3.06,
    1.065,
    ['屋台ラーメン', '花見団子', '抹茶', 'たこ焼き'][variant],
    '#76252c'
  )
  return root
}
// A canopy is a set of depth-tested sprays placed at the tips of a branching mesh.
// Paint individual florets into one reusable atlas instead of drawing thousands of spheres.
export function blossomTree(autumn = false) {
  const g = group(),
    wood = group(g)
  const cvs = document.createElement('canvas')
  cvs.width = cvs.height = 384
  const ctx = cvs.getContext('2d')
  const tones = autumn
    ? ['#9e202c', '#d74021', '#ff6224', '#ff9132', '#ffbd40']
    : ['#ca436b', '#ee7190', '#ff96b1', '#ffb4c6', '#ffd5d3']
  const dab = (x, y, r, c) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fillStyle = c
    ctx.fill()
  }
  for (let layer = 0; layer < 4; layer++) {
    for (let j = 0; j < 155; j++) {
      const a = rnd() * tau,
        l = Math.sqrt(rnd()) * (142 - layer * 9)
      const x = 191 + cos(a) * l,
        y = 230 + sin(a) * l * 0.75 - layer * 21
      const k = Math.min(4, Math.floor(layer * 0.79 + rnd() * 1.94))
      const r = 10 + rnd() * 22
      dab(x, y, r * 0.8, tones[k])
      for (let i = 0; i < 24; i++) {
        const t = rnd() * tau,
          s = Math.sqrt(rnd()) * r * 1.43
        const px = x + cos(t) * s,
          py = y + sin(t) * s
        const col = tones[Math.min(4, k + (rnd() > 0.69 ? 1 : 0))]
        const h = rnd() * 4 + 1
        for (let z = 0; z < 5; z++) dab(px + sin(z * 1.257) * h, py + cos(z * 1.257) * h, h * 0.83, col)
        if (rnd() < 0.24) dab(px, py, 1.5, '#fff5cf')
      }
    }
  }
  const tex = new T.CanvasTexture(cvs)
  tex.colorSpace = T.SRGBColorSpace
  const sprays = []
  const bark = 0x65373c
  const branch = (a, b, r) => bar(wood, bark, a, b, r, r * 0.64, 8)
  for (let s = 0; s < 6; s++) branch([0, 0.65, 0], [cos(s) * 0.84, 0, sin(s) * 0.85], 0.336)
  branch([0, 0, 0], [0.27, 2.87, 0], 0.584)
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4
    const trunk = [0.27, 2.43 + j * 0.056, 0],
      mid = [cos(a) * 1.28, 3.51 + j * 0.32, sin(a) * 1.24]
    branch(trunk, mid, 0.277)
    for (let i = 0; i < 3; i++) {
      const d = a + i * 0.41 - 0.39,
        r = 2.28 + rnd() * 1.13 - j * 0.174
      const tip = [r * cos(d), mid[1] + rnd() * 1.59 + 0.36, r * sin(d)]
      branch(mid, tip, 0.153)
      for (let k = 0; k < 3; k++) {
        const b = d + (k - 1) * 1.04,
          pt = [tip[0] + cos(b) * 0.714, tip[1] + 0.48 + rnd() * 0.73, tip[2] + sin(b) * 0.785]
        branch(tip, pt, 0.067)
        sprays.push({ pt, size: 1.79 + 1.34 * rnd(), yaw: (rnd() - 0.5) * 0.83 })
      }
    }
  }
  batch(wood)
  const m = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: tex, alphaTest: 0.45, side: T.DoubleSide }),
      sprays.length
    ),
    o = new T.Object3D()
  sprays.forEach(({ pt, size, yaw }, k) => {
    o.position.set(...pt)
    o.rotation.set(-0.23, yaw, 0.54 * rnd() - 0.26)
    o.scale.set(size, size * 0.95, 1)
    o.updateMatrix()
    m.setMatrixAt(k, o.matrix)
    m.setColorAt(k, new T.Color().setScalar(0.72 + 0.28 * rnd()))
  })
  m.castShadow = true
  g.add(m)
  return g
}
export function petals(parent, count = 210) {
  const m = new T.InstancedMesh(new T.SphereGeometry(1, 5, 3), new T.MeshBasicMaterial(), count)
  const o = new T.Object3D()
  const seeds = Array.from({ length: count }, (_, i) => {
    m.setColorAt(i, new T.Color([0xffd5dd, 0xff82ae, 0xffb2b3, 0xffeef1][i % 4]))
    return [rnd() * 46, rnd() * 16, rnd() * 42, 0.5 + rnd()]
  })
  parent.add(m)
  m.frustumCulled = false
  return (t, x, z) => {
    seeds.forEach(([a, b, c, v], i) => {
      o.position.set(
        ((a + t * v - x + 460) % 46) - 23 + x + sin(t * v + c),
        (b - ((t * v) % 16) + 16) % 16,
        ((c - z + 420) % 42) - 31 + z + 0.5 * cos(a + t)
      )
      o.scale.set(0.051 * v, 0.013 * v, 0.092 * v)
      o.rotation.set(c + t * 1.7, a + t * 0.9, b + t * 1.1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }
}
export function skyDome(parent) {
  const sphere = new T.SphereGeometry(130, 32, 24),
    col = [],
    pos = sphere.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const h = Math.min(1, Math.max(0, pos.getY(i) / 58 + 0.064))
    const c = new T.Color(0xffe6c8)
      .lerp(new T.Color(0x89e1fa), Math.min(1, h * 3.1))
      .lerp(new T.Color(0x368cf2), Math.pow(h, 0.89))
    col.push(...c.toArray())
  }
  sphere.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  const m = new T.Mesh(sphere, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false }))
  parent.add(m)
  return m
}
