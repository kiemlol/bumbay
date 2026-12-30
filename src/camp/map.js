import { campsites, depth, docks, passable } from './geography.js'

export const destinations = [
  ['Bến gỗ', 0, -6, Math.PI],
  ['Đảo Phong', -12.6, -17.15, 0],
  ['Đảo Hoa', 13.6, -14.45, 0],
  ['Đảo Đèn', 3.4, -27.2, 0],
  ['Bến Tây', -25, -25, Math.PI / 2],
  ['Bến Đông', 25, -22, -Math.PI / 2],
  ['Bến Bắc', 16, -35, 0],
  ['Lều trại', 0, 8.22, Math.PI],
]
// Find a chain of clear segments through the same swim and walk field as manual input.
function clear(a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 5)
  for (let i = 1; i <= n; i++) {
    if (!passable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
  }
  return true
}
export function lakeRoute(p, x, z, a = Math.atan2(x - p.x, z - p.z)) {
  const queue = [{ x: p.x, z: p.z }],
    seen = new Set()
  let best = queue[0],
    gap = Infinity
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i],
      d = Math.hypot(x - u.x, z - u.z)
    if (d < gap) {
      best = u
      gap = d
    }
    if (d < 1.4 && clear(u, { x, z })) {
      best = { x, z, prev: u }
      break
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const v = { x: Math.round(u.x) + dx, z: Math.round(u.z) + dz, prev: u }
        const id = (v.x + 40) * 100 + v.z
        if (seen.has(id) || !passable(v.x, v.z) || !clear(u, v)) continue
        seen.add(id)
        queue.push(v)
      }
  }
  const path = []
  for (let v = best; v.prev;) {
    path.push({ x: v.x, z: v.z, a: path.length ? undefined : a })
    let next = v.prev
    while (next.prev && clear(next.prev, v)) next = next.prev
    v = next
  }
  return path.reverse()
}

let terrain
export function drawLake(canvas, p, go) {
  canvas.width = 760
  canvas.height = 640
  const c = canvas.getContext('2d')
  if (!terrain) {
    terrain = document.createElement('canvas')
    terrain.width = 380
    terrain.height = 320
    const g = terrain.getContext('2d')
    for (let j = 0; j < 320; j++)
      for (let i = 0; i < 380; i++) {
        const x = i / 5 - 38,
          z = j / 5 - 47,
          d = depth(x, z)
        g.fillStyle =
          d < -2 ? '#92cc83' : d < 0 ? '#ffe3a3' : d < 1 ? '#96eee3' : d < 2 ? '#61daca' : '#37b4ce'
        g.fillRect(i, j, 1, 1)
      }
    g.translate(190, 235)
    g.scale(5, 5)
    for (const [x, z, r] of campsites) {
      g.fillStyle = r > 2 ? '#e27b48' : '#378763'
      g.beginPath()
      g.arc(x, z, r, 0, Math.PI * 2)
      g.fill()
    }
    for (const [x, z, a] of [[0, -2.35, 0], ...docks]) {
      g.save()
      g.translate(x, z)
      g.rotate(-a)
      g.fillStyle = '#a56137'
      g.fillRect(-1.35, -4.5, 2.7, 9)
      g.fillStyle = '#ffc275'
      for (let i = 0; i < 10; i++) g.fillRect(-1.2, i * 0.9 - 4.4, 2.4, 0.75)
      g.restore()
    }
  }
  c.drawImage(terrain, 0, 0, 760, 640)
  c.translate(380, 470)
  c.font = '900 24px Nunito,sans-serif'
  c.lineJoin = 'round'
  c.textAlign = 'center'
  for (const [label, x, z] of destinations) {
    c.strokeStyle = '#12304c'
    c.lineWidth = 7
    c.fillStyle = '#fffbe7'
    c.strokeText(label, x * 10, z * 10 - 19)
    c.fillText(label, x * 10, z * 10 - 19)
  }
  c.translate(p.x * 10, p.z * 10)
  c.rotate(-p.a)
  c.beginPath()
  c.moveTo(0, 18)
  c.lineTo(-13, -12)
  c.lineTo(0, -7)
  c.lineTo(13, -12)
  c.closePath()
  c.strokeStyle = '#fff'
  c.lineWidth = 6
  c.stroke()
  c.fillStyle = '#174ae0'
  c.fill()
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.x) / r.width) * 76 - 38,
      z = ((e.clientY - r.y) / r.height) * 64 - 47
    const goal = destinations.find(([, u, v]) => Math.abs(x - u) < 5 && Math.abs(z - v + 1.8) < 2.65)
    if (goal) go(...goal.slice(1))
    else go(x, z)
  }
}
