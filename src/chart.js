import { sandWeight, promenade } from './coast.js'
import { swimArea } from './swim.js'
import { rails, coast, sites, garageStop, decks, pads, ride, wheel, river } from './town.js'
import { modes } from './rules.js'
// Render the same surveyed plan that is laid over the terrain.
let chart
// The old land survey covers 192 m. Pad it to include the entire swim
// area, and use this projection for touch navigation as well.
const extent = 224,
  left = -112,
  top = -162
export function chartPoint(u, v) {
  return [u * extent + left, v * extent + top]
}
// Regenerate the transparent shore overlay with tools/menu-icons.py after
// changing coastline geometry. Buildings, paths and labels stay live.
export function coastMask() {
  const n = 768
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')
  const im = c.createImageData(n, n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = x / 4 - 96,
        pz = y / 4 - 133
      const d = coast(px, pz)
      if (d < 0 && !(pz < promenade && sandWeight(px, pz) > 0.1) && !(pz < -77 && d >= -6)) continue
      const color =
        d < -2
          ? [255, 229, 169]
          : d < 0
            ? [223, 179, 121]
            : d < 1.12
              ? [223, 252, 237]
              : d < 6
                ? [66, 209, 205]
                : [37, 168, 199]
      im.data.set(color, 4 * (y * n + x))
      im.data[4 * (y * n + x) + 3] = 255
    }
  c.putImageData(im, 0, 0)
  return canvas
}
// Cache the static chart as a canvas. A new visit only moves the live pin.
export function prepareChart(plan, mask) {
  if (chart) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = extent * 4
  const c = canvas.getContext('2d')
  c.fillStyle = '#25a8c7'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.save()
  c.translate((-96 - left) * 4, (-133 - top) * 4)
  c.drawImage(plan, 0, 0, 768, 768)
  c.drawImage(mask || coastMask(), 0, 0)
  c.save()
  c.scale(4, 4)
  c.translate(96, 133)
  c.beginPath()
  for (const { x1, z1, x2, z2 } of rails) {
    c.moveTo(x1, z1)
    c.lineTo(x2, z2)
  }
  c.lineWidth = 0.62
  c.strokeStyle = '#53778b'
  c.stroke()
  for (const { x, start, end, half } of decks) {
    c.fillStyle = '#914934'
    c.fillRect(x - half, end, 2 * half, start - end)
    c.fillStyle = '#ffca88'
    c.fillRect(x - half + 0.65, end, 2 * half - 1.3, start - end)
  }
  for (const { model, x, z } of sites) {
    if (['Solstice', 'Noel', 'Palm', 'Cypress', 'Shade', 'Fountain', 'Trestle', 'Stadium'].includes(model)) {
      c.fillStyle = ['Solstice', 'Noel'].includes(model)
        ? '#ff8883'
        : model === 'Fountain'
          ? '#27a9bc'
          : '#238264'
      c.beginPath()
      c.arc(x, z, model === 'Stadium' ? 8 : model === 'Fountain' ? 4 : 2, 0, Math.PI * 2)
      c.fill()
    } else if (
      [
        'Clock',
        'Stage',
        'Cafe',
        'Hotel',
        'Villa',
        'VillaSea',
        'VillaRose',
        'Light',
        'Boutique',
        'Garage',
        'Gelato',
        'Bistro',
      ].includes(model)
    ) {
      c.fillStyle = '#ab5734'
      c.fillRect(x - 4, z - 3, 8, 7)
      c.fillStyle = '#fb876b'
      c.fillRect(x - 4, z - 4, 8, 6)
    }
  }
  for (const [p, r, color] of [
    [ride, 6, '#e25f58'],
    [wheel, 5, '#e8a13e'],
  ]) {
    c.beginPath()
    c.ellipse(p.x, p.z, r, p === wheel ? 10 : r, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
    c.strokeStyle = 'white'
    c.lineWidth = 0.6
    c.stroke()
  }
  c.restore()
  c.save()
  c.strokeStyle = '#fff7de'
  c.lineWidth = 4
  c.setLineDash([13, 10])
  c.strokeRect(
    4 * (96 + swimArea.west),
    4 * (133 + swimArea.north),
    4 * (swimArea.east - swimArea.west),
    4 * (swimArea.south - swimArea.north)
  )
  c.restore()
  c.save()
  c.textAlign = 'center'
  c.fillStyle = 'white'
  c.font = '1000 35px Nunito'
  c.shadowColor = '#13536d'
  c.shadowBlur = 4
  c.shadowOffsetY = 3
  c.font = '1000 29px Nunito'
  c.fillText('Giới hạn vùng bơi', 373, -39)
  c.font = '1000 35px Nunito'
  c.fillText('Đảo Dã Ngoại', 529, 113)
  c.fillText('Bến tàu', 571, 229)
  c.font = '1000 24px Nunito'
  c.fillText('Bãi cát Sao Mai', 346, 259)
  c.font = '1000 35px Nunito'
  c.fillText('Sông Ngân', 347, (133 + river.z) * 4 + 11)
  c.fillText('San Hô', 520, 627)
  c.font = '1000 25px Nunito'
  c.fillStyle = '#123952'
  c.beginPath()
  c.roundRect(612, (133 + garageStop.z) * 4 - 18, 126, 36, 14)
  c.fill()
  c.fillStyle = '#fff1ac'
  c.fillText('Gara ô tô', 675, (133 + garageStop.z) * 4 + 8)
  c.shadowBlur = c.shadowOffsetY = 0
  c.font = '1000 26px Nunito'
  pads.forEach((p, i) => {
    const x = (96 + p.x) * 4,
      y = (133 + p.doorZ - 4 * p.front) * 4
    c.fillStyle = '#143653'
    c.beginPath()
    c.roundRect(x - 20, y - 18, 40, 36, 8)
    c.fill()
    c.strokeStyle = p.tone
    c.lineWidth = 4
    c.stroke()
    c.fillStyle = 'white'
    c.fillText(i + 1, x, y + 9)
  })
  c.restore()
  c.restore()
  chart = canvas
}
export function drawChart(canvas, plan, hero) {
  prepareChart(plan)
  canvas.width = canvas.height = extent * 4
  const c = canvas.getContext('2d')
  c.drawImage(chart, 0, 0)
  c.save()
  c.translate((-96 - left) * 4, (-133 - top) * 4)
  c.beginPath()
  c.arc((hero.x + 96) * 4, (hero.z + 133) * 4, 12, 0, Math.PI * 2)
  c.fillStyle = '#1060fa'
  c.fill()
  c.strokeStyle = '#fff'
  c.lineWidth = 6
  c.stroke()
  c.restore()
}
export function directory(icon) {
  return modes
    .map(
      (m, i) =>
        '<button class="pick" data-pick="' +
        i +
        '" style="--tone:' +
        pads[i].tone +
        '">' +
        icon(m.icon) +
        '<b>' +
        (i + 1) +
        ' · ' +
        m.name +
        '</b></button>'
    )
    .join('')
}
