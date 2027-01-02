const { sin } = Math
export function celebrate(r, t, place, camera, height) {
  // Racers come from arbitrary track and replay orientations, including falls.
  // Rebuild all three axes in stage space, keeping the shadow level.
  const { x, z } = r.root.position
  const yaw = Math.PI + Math.atan2(camera.x - x, camera.z - z)
  r.root.rotation.set(0, yaw, 0)
  r.body.scale.setScalar(1)
  const wave = sin(t * 4.4)
  const raise = 0.018 + (r.car ? 0 : Math.max(0, wave) * 0.03)
  r.body.position.set(0, height + raise, 0)
  r.body.rotation.set(0, 0, 0)
  r.gesture(0.09 * wave, 0.16 * sin(t * 2))
  r.pose(0, t, 0, 0, 0.25 * wave)
  r.shadow.scale.set(1 - 0.47 * raise, 1.14 - 0.43 * raise, 1)
}
