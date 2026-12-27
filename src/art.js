import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const TAU = Math.PI * 2
export const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
let seed = 43
export const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group()
  parent?.add(g)
  g.position.set(x, y, z)
  return g
}
function shape(g, geo, color, x, y, z) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  g.add(m)
  const c = new T.Color(color),
    pos = geo.attributes.position,
    arr = new Float32Array(3 * pos.count)
  for (let i = 0; i < pos.count; i++) c.toArray(arr, 3 * i)
  geo.setAttribute('color', new T.BufferAttribute(arr, 3))
  m.castShadow = m.receiveShadow = true
  return m
}
export const box = (g, c, x, y, z, w, h, d, r = 0.05) =>
  shape(g, r ? new RoundedBoxGeometry(w, h, d, r < 0.15 ? 1 : 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z)
export const oval = (g, c, x, y, z, w, h, d, n = 16) =>
  shape(g, new T.SphereGeometry(1, n, Math.round(n * 0.68)).scale(w, h, d), c, x, y, z)
export const cyl = (g, c, x, y, z, r, h, rb = r, n = 20) =>
  shape(g, new T.CylinderGeometry(r, rb, h, n), c, x, y, z)
export const ring = (g, c, x, y, z, r, t, len = TAU) =>
  shape(g, new T.TorusGeometry(r, t, 10, Math.max(6, Math.round(len * 8)), len), c, x, y, z)
export function tube(g, c, path, r, steps = 10, n = 8) {
  return shape(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))), steps, r, n),
    c,
    0,
    0,
    0
  )
}
// Bake the many small decorative shapes into a single static draw call.
export function batch(g) {
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(),
    arr = []
  g.traverse((m) => {
    if (!m.isMesh) return
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
    geo.deleteAttribute('uv')
    arr.push(geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)))
  })
  if (arr.length) {
    const all = mergeGeometries(arr)
    g.clear()
    const m = new T.Mesh(all, mat)
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}
export function decal(g, x, y, z, w, d, paint, n = 512, h = n) {
  const canvas = document.createElement('canvas')
  canvas.width = n
  canvas.height = h
  const ctx = canvas.getContext('2d')
  paint(ctx, n, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const m = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  )
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export function shadow(g, w, d, alpha = 0.46) {
  return decal(
    g,
    0,
    0.014,
    0,
    w,
    d,
    (c) => {
      const grd = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      grd.addColorStop(0, 'rgba(70,23,21,' + alpha + ')')
      grd.addColorStop(0.5, 'rgba(62,25,38,' + alpha * 0.6 + ')')
      grd.addColorStop(1, 'rgba(71,22,13,0)')
      c.fillStyle = grd
      c.fillRect(0, 0, 128, 128)
    },
    128
  )
}
export const red = 0xff4237,
  white = 0xfff7e4,
  blue = 0x1684ff,
  sun = 0xffcd21,
  navy = 0x1d3553
export function lifering(g, x, y, z, size = 1, c = red) {
  const h = group(g, x, y, z)
  h.scale.setScalar(size)
  ring(h, white, 0, 0, 0, 0.47, 0.152)
  for (let i = 0; i < 4; i++) ring(h, c, 0, 0, 0, 0.47, 0.158, 0.75).rotation.z = (i * Math.PI) / 2 - 0.375
  return h
}
export function post(g, x, z) {
  const p = group(g, x, 0, z)
  cyl(p, 0xa45429, 0, -0.23, 0, 0.251, 1.45, 0.262)
  for (let i = 0; i < 3; i++) ring(p, 0xffcc7e, 0, i * 0.119 - 0.05, 0, 0.262, 0.065).rotation.x = Math.PI / 2
  cyl(p, red, 0, 0.41, 0, 0.276, 0.36)
  cyl(p, white, 0, 0.38, 0, 0.279, 0.14)
  oval(p, red, 0, 0.577, 0, 0.277, 0.085, 0.277)
}
export function rope(g, x, y, z, x2, y2, z2, dip = 0.38, r = 0.046, c = 0xffcc87) {
  tube(
    g,
    c,
    [
      [x, y, z],
      [(x + x2) / 2, (y + y2) / 2 - dip, (z + z2) / 2],
      [x2, y2, z2],
    ],
    r,
    20
  )
}
export function planks(g, w, d, light = false) {
  const n = Math.round(d / 0.92),
    depth = d / n
  let colors = light
    ? [0xe7ad6f, 0xe8ad66, 0xf5c381, 0xf3bc7c]
    : [0xe29950, 0xeaa359, 0xf2b364, 0xf2ad61, 0xf2b468]
  box(g, 0x89431c, 0, -0.29, 0, w - 0.12, 0.33, d - 0.2)
  for (let j = 0; j < n; j++) {
    const z = -d / 2 + depth * (j + 0.5)
    const l = w + rnd() * 0.15
    box(g, colors[(j * 3 + 1) % colors.length], 0, -0.15, z, l, 0.3, depth - 0.014, 0.065)
    for (let s of [-1, 1]) {
      for (const a of [-0.205, 0.205]) {
        cyl(g, 0x995430, s * (l * 0.5 - 0.32), 0.002, z + a, 0.063, 0.007, 0.063, 10)
        cyl(g, 0x8a7164, s * (l * 0.5 - 0.32), 0.009, z + a, 0.047, 0.014, 0.052, 10)
      }
    }
  }
}
function grain(c, n, h) {
  for (let j = 0; j < 9; j++) {
    c.save()
    c.beginPath()
    c.rect(0, ((j + 0.11) * h) / 9, n, (0.78 * h) / 9)
    c.clip()
    for (let i = 0; i < 22; i++) {
      const x = rnd() * n,
        y = ((j + rnd()) * h) / 9
      c.fillStyle = rnd() < 0.6 ? '#ffe7a545' : '#ad51251e'
      c.beginPath()
      c.ellipse(x, y, 9 + rnd() * 130, 0.9 + rnd() * 2.6, rnd() * 0.018 - 0.009, 0, TAU)
      c.fill()
    }
    const x = rnd() * n,
      y = ((j + 0.49) * h) / 9
    c.strokeStyle = '#a94b2526'
    c.lineWidth = 4
    for (let a = 1; a <= 2; a++) {
      c.beginPath()
      c.ellipse(x, y, 20 * a * a, 6 * a, 0, 0, TAU)
      c.stroke()
    }
    c.restore()
  }
}
function paw(c) {
  c.strokeStyle = c.fillStyle = '#fff3cd'
  c.globalAlpha = 0.68
  c.lineWidth = 10
  c.setLineDash([56, 24])
  c.beginPath()
  c.arc(256, 256, 242, 0, TAU)
  c.stroke()
  c.translate(256, 246)
  c.rotate(-0.14)
  for (let [x, y, a] of [
    [-124, -21, -0.53],
    [-47, -95, -0.24],
    [47, -95, 0.24],
    [124, -21, 0.53],
  ]) {
    c.beginPath()
    c.ellipse(x, y, 34, 48, a, 0, TAU)
    c.fill()
  }
  c.beginPath()
  c.moveTo(-104, 68)
  c.bezierCurveTo(-96, 51, -58, -20, 0, -20)
  c.bezierCurveTo(58, -20, 96, 51, 104, 68)
  c.bezierCurveTo(133, 124, 72, 155, 41, 136)
  c.quadraticCurveTo(0, 119, -41, 136)
  c.bezierCurveTo(-72, 155, -133, 124, -104, 68)
  c.fill()
}
export function raft(parent, w, d, mark = true) {
  const base = group(parent),
    g = group(base)
  planks(g, w, d)
  decal(base, 0, 0.003, 0, w, d, grain, 1536, 1024)
  if (mark) decal(base, 0, 0.006, 0, 3.52, 3.52, paw)
  for (let s of [-1, 1]) {
    const x = s * (w * 0.5 - 0.18),
      z = d * 0.5 - 0.14
    box(g, 0x88401f, x, -0.48, 0, 0.5, 0.55, d + 0.13, 0.14)
    box(g, 0xb9632d, 0, -0.395, s * (z + 0.03), w + 0.11, 0.39, 0.47, 0.1)
    box(g, 0x8f461f, 0, -0.74, s * z, w - 0.1, 0.38, 0.46, 0.13)
    for (const a of [-1, 1]) {
      post(g, x, a * z)
      for (let i = -1; i <= 1; i++) {
        const bx = s * (w * 0.5 - 1.18 + i * 0.115)
        tube(
          g,
          0xffcb80,
          [
            [bx, -0.45, a * (z - 0.56)],
            [bx, -0.1, a * (z - 0.43)],
            [bx, 0.036, a * (z - 0.27)],
            [bx, 0.039, a * (z + 0.09)],
            [bx, -0.063, a * (z + 0.289)],
            [bx, -0.81, a * (z + 0.253)],
            [bx, -0.94, a * (z + 0.05)],
          ],
          0.067,
          18
        )
      }
    }
    for (let a of [-1, 1]) {
      const bx = s * (w * 0.5 - 2.87)
      rope(g, x, -0.32, z * a, bx, -0.33, a * (z + 0.29), 0.22)
      rope(g, bx, -0.33, a * (z + 0.29), 0, -0.33, a * (z + 0.29), 0.26)
      lifering(g, bx, -0.34, a * (z + 0.394), 0.95).rotation.z = s * 0.31
    }
    rope(g, x + s * 0.24, -0.18, -z, x + s * 0.24, -0.18, z, 0.44, 0.063)
    lifering(g, x + s * 0.41, -0.25, 0, 1.03).rotation.set(0.03, Math.PI / 2, -0.38)
  }
  batch(g)
  return base
}
