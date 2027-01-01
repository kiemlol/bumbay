import { setMouthOpen } from './mouth.js'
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
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  c.lineJoin = c.lineCap = 'round'
  c.translate(64, 64)
  c.rotate(-0.09)
  c.beginPath()
  c.moveTo(-32, -37)
  c.lineTo(32, -37)
  c.lineTo(-32, 37)
  c.lineTo(32, 37)
  const glaze = c.createLinearGradient(0, -38, 0, 38)
  glaze.addColorStop(0, '#ffffff')
  glaze.addColorStop(0.6, '#baf5ff')
  glaze.addColorStop(1, '#6fceff')
  for (const [color, width] of [
    ['#253967', 42],
    ['#fffefa', 31],
    [glaze, 24],
  ]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  lettering = new T.CanvasTexture(canvas)
  lettering.colorSpace = T.SRGBColorSpace
  return lettering
}

function makeNap(m) {
  const signs = Array.from({ length: 5 }, () => {
    const sign = new T.Sprite(
      new T.SpriteMaterial({
        map: letters(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    )
    sign.name = 'Sleep Z'
    sign.visible = false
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
  const { Face, Eyes, Lids } = m.parts
  // The muzzle faces +Z. Bow at the neck with a slower sway at the hips.
  Face.rotation.x = lerp(Face.rotation.x, (seated ? 0.33 : 0.16) + 0.088 * nod, k)
  Face.rotation.z = lerp(Face.rotation.z, 0.11 + 0.035 * sin(phase * 0.5), k)
  Face.rotation.y *= 1 - k
  Eyes.scale.y *= 1 - 0.98 * k
  if (k > 0.56) {
    Eyes.visible = false
    Lids.visible = true
  }
  setMouthOpen(m, (m.aperture ?? 0) * (1 - k))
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
  // Sprite centres are in the camera plane. Offset the glyphs there so
  // the arc always rises on screen-right, even when the animal turns.
  for (let i = 0; i < nap.signs.length; i++) {
    const sign = nap.signs[i]
    sign.visible = !!asleep
    if (!asleep) continue
    const u = ((nap.age * 2.25 + i) % nap.signs.length) / nap.signs.length
    const arc = (u * PI) / 2
    const x = 1.14 + 1.29 * sin(arc)
    const y = 1.62 * (1 - cos(arc))
    const size = 0.37 + 0.21 * u
    sign.position.set(0, seated ? 2.35 : 2.48, 0)
    sign.scale.set(size, size, 1)
    sign.center.set(0.5 - x / size, 0.5 - y / size)
    sign.material.opacity = k * smoothstep(u, 0, 0.12) * (1 - smoothstep(u, 0.8, 1))
  }
}
