import * as T from 'three'

// Crown heights in the rigs' unscaled coordinates. Keep a small air gap even
// over long ears and the two tallest hats, without querying the skinned mesh.
const crown = [3.17, 3.68, 3.33, 3.36, 3.28, 3.26, 3.29, 3.28, 3.59, 3.35, 3.19]
const brim = [0, 3.34, 3.42, 3.67, 3.68, 3.36]
const fit = [0, 0.05, 0.04, -0.05, -0.05, 0, -0.02, 0.02, 0.01, 0.12, 0.02]
export const crownHeight = (m) => Math.max(crown[m.id], (brim[m.hat] || 0) + fit[m.id])
const { sin, cos, PI } = Math
const { lerp, smoothstep } = T.MathUtils
let lettering
function letters() {
  if (lettering) return lettering
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 224
  const c = canvas.getContext('2d')
  c.lineJoin = c.lineCap = 'round'
  // Hand-drawn rounded letters stay legible against both the snow and sky.
  for (const [x, y, h, tilt] of [
    [78, 136, 116, -0.13],
    [190, 125, 82, -0.06],
    [284, 109, 69, 0.06],
    [361, 86, 53, 0.13],
    [423, 62, 42, 0.2],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(tilt)
    const w = h * 0.35
    const v = h * 0.4
    c.beginPath()
    c.moveTo(-w, -v)
    c.lineTo(w, -v)
    c.lineTo(-w, v)
    c.lineTo(w, v)
    const glaze = c.createLinearGradient(0, -v, 0, v)
    glaze.addColorStop(0, '#ffffff')
    glaze.addColorStop(0.56, '#c9f9ff')
    glaze.addColorStop(1, '#90caff')
    for (const [color, width] of [
      ['#fffce9', 0.54],
      ['#20254a', 0.43],
      [glaze, 0.23],
    ]) {
      c.strokeStyle = color
      c.lineWidth = h * width
      c.stroke()
    }
    c.restore()
  }
  for (const [x, y, r] of [
    [161, 42, 19],
    [454, 138, 14],
    [395, 177, 8],
  ]) {
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        d = i % 2 ? r * 0.36 : r
      c.lineTo(x + cos(a) * d, y + sin(a) * d * 1.22)
    }
    c.closePath()
    c.fillStyle = '#ffe582'
    c.strokeStyle = '#393265'
    c.lineWidth = 4
    c.stroke()
    c.fill()
  }
  lettering = new T.CanvasTexture(canvas)
  lettering.colorSpace = T.SRGBColorSpace
  return lettering
}

function makeNap(m) {
  const signs = [0, 1].map(() => {
    const sign = new T.Sprite(
      new T.SpriteMaterial({
        map: letters(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    )
    sign.name = 'Zzzzz'
    sign.visible = false
    sign.center.set(0.5, 0.12)
    sign.raycast = () => {}
    m.root.add(sign)
    return sign
  })
  return { signs, age: 0, blend: 0 }
}

export function clearSleep(m) {
  if (!m.nap) return
  for (const sign of m.nap.signs) sign.visible = false
  m.nap.age = m.nap.blend = 0
}

// Apply after the regular standing or seated pose and before skinning.
// Only a sleeping bit is replicated. Every observer animates locally.
export function sleepPose(m, asleep, dt, seated = false) {
  if (!asleep && !m.nap?.blend) return
  const nap = (m.nap ??= makeNap(m))
  const step = Math.min(0.15, dt)
  nap.blend = T.MathUtils.clamp(nap.blend + step * (asleep ? 2.6 : -5.5), 0, 1)
  if (!nap.blend) return clearSleep(m)
  nap.age += step
  const k = smoothstep(nap.blend, 0, 1)
  const phase = nap.age * 1.93 + m.id * 0.7
  const breath = sin(phase),
    nod = 0.5 - 0.5 * cos(phase)
  const { Face, Eyes, Lids, Tongue } = m.parts
  // The muzzle faces +Z. Bow at the neck with a slower sway at the hips.
  Face.rotation.x = lerp(Face.rotation.x, (seated ? 0.33 : 0.16) + 0.088 * nod, k)
  Face.rotation.z = lerp(Face.rotation.z, 0.11 + 0.035 * sin(phase * 0.5), k)
  Face.rotation.y *= 1 - k
  Eyes.scale.y *= 1 - 0.98 * k
  if (k > 0.56) {
    Eyes.visible = false
    Lids.visible = true
    if (Tongue) Tongue.visible = false
  }
  if (!seated) {
    const { pivot } = m
    pivot.rotation.x = lerp(pivot.rotation.x, 0.048 + 0.023 * nod, k)
    pivot.rotation.z = lerp(pivot.rotation.z, 0.016 * breath, k)
    pivot.position.y += 0.019 * breath * k
    for (const side of [-1, 1]) {
      const arm = m.parts['Arm' + side]
      arm.rotation.x = lerp(arm.rotation.x, -0.09 + 0.035 * breath, k)
    }
  }
  const top = crownHeight(m) + (seated ? -0.08 : 0.05)
  for (const [index, sign] of nap.signs.entries()) {
    if (!asleep) {
      sign.visible = false
      continue
    }
    // Two alternating sprites let a new word bloom once a second while
    // the previous one is still dissolving, without allocating per cycle.
    const t = (nap.age - index) % 2
    sign.visible = t >= 0 && t < 1.32
    if (!sign.visible) continue
    const lift = t / 1.32
    const width = 0.83 + 0.45 * smoothstep(t, 0, 0.36) + 0.21 * lift
    sign.scale.set(width, (width * 224) / 512, 1)
    sign.position.set(0.08 + 0.22 * sin(4.35 * t) + 0.15 * lift, top + lift * (0.91 + 0.21 * lift), 0.04)
    sign.material.rotation = 0.075 * sin(phase + t * 1.36)
    sign.material.opacity = smoothstep(t, 0, 0.16) * (1 - smoothstep(t, 0.77, 1.32))
  }
}
