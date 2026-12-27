import * as T from 'three'
// Two-link solver in model space. The pole keeps the elbow out of the belly.
const downAxis = new T.Vector3(0, -1, 0)
export function reach(
  m,
  side,
  target,
  rotation = new T.Quaternion(),
  { elbowPole, fixedShoulder = false } = {}
) {
  const a = m.parts['Arm' + side],
    b = m.parts['Elbow' + side],
    p = m.parts['Paw' + side]
  a.userData.rest ??= a.position.clone()
  a.position.copy(a.userData.rest)
  const axis = target.clone().sub(a.position),
    length = axis.length()
  axis.normalize()
  const u = -b.position.y,
    v = -p.position.y
  const span = T.MathUtils.clamp(length, Math.abs(u - v) + 0.001, u + v - 0.0001)
  // Protract the shoulder when the reel moves beyond the resting arm span.
  // This keeps the palm centred on the crank even at maximum extension.
  if (!fixedShoulder) a.position.addScaledVector(axis, length - span)
  const along = (span * span + u * u - v * v) / (2 * span)
  const pole = elbowPole || new T.Vector3(side * 0.8, -1, -0.13)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const bend = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)))
  const second = axis.clone().multiplyScalar(span).sub(bend)
  a.scale.setScalar(1)
  a.quaternion.setFromUnitVectors(downAxis, bend.normalize())
  const q = new T.Quaternion().setFromUnitVectors(downAxis, second.normalize())
  b.quaternion.copy(a.quaternion).invert().multiply(q)
  p.quaternion.copy(q).invert().multiply(rotation)
  return p
}
