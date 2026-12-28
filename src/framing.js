// Render at the panel's native scale on phones. Spend the same pixel budget
// in either orientation, including when a low-DPI WebView reports 1x.
export function renderScale(w, h, dpr) {
  const area = w * h
  const sampling = Math.min(2, Math.sqrt(1500000 / area))
  return Math.min(Math.max(dpr, sampling), Math.sqrt(5200000 / area))
}

// THREE.Fog applies smoothstep to camera-space depth. Reference the start
// of the haze to the subject, so backing up cannot tint the playfield.
export function setHorizon(fog, distance, clearDepth, fade) {
  fog.near = distance + clearDepth
  fog.far = fog.near + fade
}

// Distances beyond the subject. The same plane drives instancing and mist.
export function townHorizon(fog, depth, overview = false) {
  if (overview) setHorizon(fog, depth, 125, 136)
  else setHorizon(fog, depth, 15, 46)
}

// Keep the lens and orbit radius in sync on foot and behind the SH,
// including when the phone rotates during a ride.
export function plazaFrame(aspect) {
  const mobile = Math.min(1, Math.max(0, (1.39 - aspect) * 1.19))
  return { mobile, distance: 14.47 + mobile * 2.48, fov: 55 + mobile * 11 }
}

// With a tall viewport, distribute the four fixed fishing spots across
// two piers. Parallel projection keeps both pairs at the same scale.
export function fishingFrame(ratio, lobby) {
  const tilt = 0.395
  if (ratio >= 1) return { tilt, span: 17.67, high: 10.51, x: 0, focus: 1.23, follow: 1.84, offset: 0 }
  const high = Math.max(lobby ? 21.25 : 19.55, (lobby ? 9.6 : 9.15) / ratio)
  const gap = Math.min(high, 23) * (lobby ? 0.3 : 0.39)
  return {
    tilt,
    span: high * ratio,
    high,
    x: -0.4,
    focus: (high * (lobby ? 0.094 : 0.053)) / Math.cos(tilt),
    follow: 1.11,
    offset: gap / (2 * Math.sin(tilt)),
  }
}

// Display coordinates only. Keep the match state, inputs and scores intact.
export function fishingSpot(f, offset) {
  if (!offset) return f
  const row = f.x < 0 ? -1 : 1
  return { ...f, x: f.x - row * 3.7, z: f.z + row * offset }
}
