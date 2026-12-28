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
