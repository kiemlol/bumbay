import { coast, sites, bridge, wharf, pads } from './town.js'
import { modes } from './rules.js'
// Render the same surveyed plan that is laid over the terrain. Only the
// icons, ferry and position pin need updating when the chart opens.
let chart
export function drawChart(canvas, plan, hero) {
  const n = 768
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')
  if (!chart) {
    c.drawImage(plan, 0, 0, n, n)
    const im = c.getImageData(0, 0, n, n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = coast(x / 4 - 96, y / 4 - 133)
        if (d < -6) continue
        const color =
          d < 0 ? [255, 224, 159] : d < 1.12 ? [223, 252, 237] : d < 6 ? [66, 209, 205] : [37, 168, 199]
        im.data.set(color, 4 * (y * n + x))
      }
    c.putImageData(im, 0, 0)
    c.save()
    c.scale(4, 4)
    c.translate(96, 133)
    for (const { x, start, end } of [bridge, wharf]) {
      c.fillStyle = '#914934'
      c.fillRect(x - 3, end, 6, start - end)
      c.fillStyle = '#ffca88'
      c.fillRect(x - 2, end, 4, start - end)
    }
    for (const { model, x, z } of sites) {
      if (['Blossom', 'Palm', 'Cypress', 'Shade', 'Fountain', 'Trestle', 'Stadium'].includes(model)) {
        c.fillStyle = model === 'Blossom' ? '#ff8883' : model === 'Fountain' ? '#27a9bc' : '#238264'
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
          'Bakery',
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
    c.restore()
    chart = c.getImageData(0, 0, n, n)
  } else c.putImageData(chart, 0, 0)
  c.save()
  c.textAlign = 'center'
  c.fillStyle = 'white'
  c.font = '1000 35px Nunito'
  c.shadowColor = '#13536d'
  c.shadowBlur = 4
  c.shadowOffsetY = 3
  c.fillText('Đảo Dã Ngoại', 529, 113)
  c.fillText('Bến tàu', 601, 236)
  c.fillText('Phố Cánh Buồm', 181, 417)
  c.fillText('San Hô', 564, 586)
  c.restore()
  c.beginPath()
  c.arc((hero.x + 96) * 4, (hero.z + 133) * 4, 12, 0, Math.PI * 2)
  c.fillStyle = '#1060fa'
  c.fill()
  c.strokeStyle = '#fff'
  c.lineWidth = 6
  c.stroke()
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
        m.name +
        '</b></button>'
    )
    .join('')
}
