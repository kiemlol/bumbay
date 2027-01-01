// A single world-space inlay shared by the WebGL terrain and the touch map.
// Everything here is painted once. Road widths are in walking metres.
import { hub, island, hotel, boulevard } from './coast.js'
import { rails, gate, pavilion } from './town.js'

const tau = 2 * Math.PI
const gold = '#ebb056',
  milk = '#fff1ce',
  bronze = '#a16a44',
  lapis = '#304f83'
function ring(c, r, color, width) {
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function jewel(c, x, y, r, tint) {
  c.beginPath()
  c.moveTo(x - r, y)
  c.lineTo(x, y - r)
  c.lineTo(x + r, y)
  c.lineTo(x, y + r)
  c.closePath()
  c.fillStyle = tint
  c.fill()
}
function rose(c, p, r, stone = false) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(r / 8, r / 8)
  for (const [radius, color] of [
    [8.1, bronze],
    [7.94, milk],
    [7.63, '#bf8763'],
    [7.38, '#e9bf91'],
    [6.24, milk],
    [6.07, bronze],
    [5.94, gold],
    [5.74, stone ? '#8d9cba' : lapis],
    [5.58, stone ? '#f4dcc1' : '#3d6494'],
  ])
    ring(c, radius, color)
  for (let i = 0; i < 48; i++) {
    c.rotate(tau / 48)
    c.fillStyle = '#b38461'
    c.fillRect(-0.036, -7.4, 0.072, 1.17)
    if (i % 3 === 0) jewel(c, 0, -6.82, 0.29, lapis)
    else if (i === 1) ring(c, 5.29, '#c7af86', 0.052)
  }
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32)
    c.fillStyle = i % 4 === 0 ? milk : '#9db9c4'
    c.fillRect(-0.044, -5.27, 0.088, i % 4 === 0 ? 0.62 : 0.25)
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    const n = i % 2 === 0 ? 4.57 : 5.82
    for (const k of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, -n)
      c.lineTo(k * 0.82, -1.68)
      c.lineTo(0, 0)
      c.closePath()
      c.fillStyle = k > 0 ? '#ffdb79' : stone ? '#6a7999' : '#d17c35'
      c.fill()
      c.strokeStyle = k > 0 ? milk : '#734635'
      c.lineWidth = 0.083
      c.stroke()
    }
  }
  ring(c, 0.88, bronze)
  ring(c, 0.76, gold)
  ring(c, 0.51, lapis)
  ring(c, 0.28, milk)
  c.restore()
}
export function promenadeArt(c) {
  c.fillStyle = '#d9c8bf'
  c.fillRect(-96, -133, 192, 192)
  function trace(draw, widths) {
    c.beginPath()
    draw()
    for (const [w, ink] of widths) {
      c.strokeStyle = ink
      c.lineWidth = w
      c.stroke()
    }
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // Double brass fillets on the continuous lap and the central esplanade.
  const { side, north, south, width, r } = boulevard
  const trims = [
    [width, '#b48f81'],
    [width - 0.32, milk],
    [width - 1.04, '#c99569'],
    [width - 1.45, '#f4d6aa'],
    [width - 1.81, '#b5a7ac'],
    [width - 2.14, '#babccd'],
  ]
  trace(() => c.roundRect(-side, north, side * 2, south - north, r), trims)
  trace(() => {
    c.moveTo(0, -58)
    c.lineTo(0, 52)
    c.moveTo(-65, hub.z)
    c.lineTo(65, hub.z)
  }, [
    [11.28, '#b4836d'],
    [10.88, milk],
    [10, '#d29d60'],
    [9.55, '#c6c0cc'],
  ])
  for (const x of [-side, side]) {
    for (const z of [hub.z, north + 5.27, south - 5.27]) {
      c.save()
      c.translate(z === hub.z ? x : x - Math.sign(x) * 5.27, z)
      for (const [r, tint] of [
        [4, '#8f7b87'],
        [3.68, milk],
        [3.1, '#d39b6b'],
        [2.82, '#eee2de'],
        [1.66, lapis],
        [0.99, gold],
        [0.38, milk],
      ])
        jewel(c, 0, 0, r, tint)
      c.restore()
    }
  }
  // Decorative curbs use the very same chords as the quay mesh.
  trace(() => {
    for (const r of rails) {
      c.moveTo(r.x1, r.z1)
      c.lineTo(r.x2, r.z2)
    }
  }, [
    [3.78, '#b18977'],
    [3.43, milk],
    [2.39, '#cd9566'],
    [1.97, '#e5c1a5'],
  ])
  for (const [x, z, r] of [
    [hotel.x, hotel.z + 10.4, 5.38],
    [gate.x, gate.z, 4.95],
    [0, north, 5.75],
    [0, south, 5.78],
    [pavilion.x, pavilion.z, 6.26],
    [island.x, island.z, 17.55],
    [hub.x, hub.z, 15.64],
  ]) {
    c.save()
    c.translate(x, z)
    ring(c, r, bronze)
    ring(c, r - 0.14, milk)
    ring(c, r - 0.53, '#d2a475')
    ring(c, r - 0.8, '#d5c8c7')
    c.restore()
  }
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(0, hub.z)
    c.rotate((i * tau) / 4)
    c.fillStyle = '#c6c0cc'
    c.fillRect(-4.73, 7, 9.46, 9.6)
    for (const s of [-1, 1]) {
      c.fillStyle = milk
      c.fillRect(4.78 * s - 0.18, 7, 0.36, 8.74)
      c.fillStyle = gold
      c.fillRect(5.07 * s - 0.09, 8, 0.18, 6.4)
    }
    c.restore()
  }
  c.save()
  c.translate(0, hub.z)
  for (const [r, col, w] of [
    [11.09, '#aa856f', 0.21],
    [10.8, '#fff3d3', 0.43],
    [10.41, '#c88e5b', 0.29],
    [8.72, milk, 0.24],
  ])
    ring(c, r, col, w)
  c.restore()
  rose(c, hub, 8.15)
  rose(c, { x: hotel.x, z: hotel.z + 10.4 }, 4.24, true)
  rose(c, island, 6.08, true)
  for (const z of [north, south, gate.z]) rose(c, { x: 0, z }, 3.16, true)
}
