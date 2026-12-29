import * as T from 'three'

// The external rig still holds a real prop at arm's length. The viewfinder
// uses a virtual lens further out to fit ears and muzzle. Give *only that
// pass* a matching sleeve, aimed below the lens so the grip leaves the frame.
const v = () => new T.Vector3()

export function selfiePass(scene) {
  const copies = new WeakMap()
  const start = v(),
    out = v(),
    bend = v(),
    grip = v()
  const forward = v(),
    across = v(),
    front = v(),
    delta = v(),
    center = v(),
    normal = v()
  const path = new T.CubicBezierCurve3(start, out, bend, grip)
  function sleeve(source) {
    const geo = source.geometry
    const copy = new T.BufferGeometry()
    copy.index = geo.index
    // Preserve the exact surface, vertex colours and printed sleeve. Only
    // deformed attributes need a separate buffer for this lens.
    for (const [key, attr] of Object.entries(geo.attributes)) {
      if (key === 'position' || key === 'normal' || key === 'nap')
        copy.setAttribute(key, attr.clone().setUsage(T.DynamicDrawUsage))
      else if (['color', 'uv'].includes(key)) copy.setAttribute(key, attr)
    }
    const mesh = new T.Mesh(copy, source.material)
    mesh.name = 'Selfie · right sleeve'
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.receiveShadow = source.receiveShadow
    scene.add(mesh)
    copies.set(source, mesh)
    return mesh
  }
  // Prevent enlarged fibres near the lens. The Jet print samples the same
  // coordinates, so keep the fabric unchanged through its last cuff ring.
  function groom(mesh, original) {
    const nap = mesh.geometry.attributes.nap
    if (!nap || mesh.userData.groomed === original.version) return
    let cuff = 0
    for (let i = 0; i < nap.count; i++) {
      if (original.getW(i) < 0.25) cuff = Math.max(cuff, -original.getY(i))
    }
    for (let i = 0; i < nap.count; i++) {
      const t = -original.getY(i)
      nap.setY(i, -t - Math.max(0, t - cuff) * (0.18 + 2.5 * t))
      nap.setW(i, original.getW(i))
    }
    nap.needsUpdate = true
    mesh.userData.groomed = original.version
  }
  function draw(renderer, camera, model, zoom) {
    const arm = model.parts['Arm-1']
    const source = arm.children.find((m) => m.isMesh)
    const mesh = copies.get(source) ?? sleeve(source)
    mesh.material = source.material
    const size = model.root.scale.x
    // Start at the shoulder socket, independent of temporary IK protraction.
    start.copy(arm.userData.rest ?? arm.position)
    start.x += 0.125
    start.y += 0.042
    start.z += 0.13
    arm.parent.localToWorld(start)
    mesh.position.copy(start)
    // Work in lens space, rotating back to the plush shader's down axis.
    mesh.quaternion.copy(camera.quaternion)
    mesh.rotateX(-Math.PI / 2)
    start.applyMatrix4(camera.matrixWorldInverse)
    const tall = 1 - T.MathUtils.smoothstep(camera.aspect, 0.51, 0.97)
    const wide = 1 - T.MathUtils.smoothstep(zoom, 0.5, 1)
    // A soft drop below the shoulder, then a turn towards the viewer.
    // On a wide screen exit through the bottom, not across half the scene.
    out.set(start.x - 0.196, start.y - 0.56, start.z + 0.95)
    bend.set(-0.84 - (0.092 + 0.77 * wide) * tall, -1.49 + 0.19 * tall - 0.28 * wide, -1.41)
    grip.set(-0.51 - (0.22 + 0.75 * wide) * tall, -1.06 + 0.48 * tall - 0.32 * wide, 0.045)
    const rest = source.geometry.attributes
    groom(mesh, rest.nap)
    const { position: p, normal: n } = mesh.geometry.attributes
    // Sweep the sculpted cross sections along the curve. Share one moving
    // frame per ring. The tip continues past the lens so it cannot fold back.
    let last, width, bias, slope
    for (let i = 0; i < p.count; i++) {
      const t = -rest.position.getY(i)
      if (t !== last) {
        last = t
        const a = T.MathUtils.clamp(t / 0.86, 0, 1)
        const u = a * (0.31 + 0.69 * a)
        const b = 1 - u
        path.getPoint(u, center).sub(start)
        forward
          .subVectors(out, start)
          .multiplyScalar(b * b)
          .addScaledVector(delta.subVectors(bend, out), 2 * b * u)
          .addScaledVector(delta.subVectors(grip, bend), u * u)
        // The longitudinal scale is the chain derivative of the curve.
        width = size * (1.08 + 0.07 * T.MathUtils.smoothstep(a, 0, 0.68))
        slope = t < 0 ? 1 : (width * 0.86) / (3 * forward.length() * (0.31 + 1.38 * a))
        forward.normalize()
        center.addScaledVector(forward, (t - a * 0.86) * size)
        across.set(1, 0, 0).addScaledVector(forward, -forward.x).normalize()
        front.crossVectors(forward, across)
        // Remove the original rest-pose bow from models/fighters.py.
        bias = 0.079 * Math.sin((Math.PI * Math.max(0, t)) / 1.26)
      }
      delta
        .copy(center)
        .addScaledVector(across, (rest.position.getX(i) + bias) * width)
        .addScaledVector(front, (rest.position.getZ(i) - 0.016 * t) * width)
      p.setXYZ(i, delta.x, -delta.z, delta.y)
      normal
        .copy(across)
        .multiplyScalar(rest.normal.getX(i))
        .addScaledVector(front, rest.normal.getZ(i))
        .addScaledVector(forward, -rest.normal.getY(i) * slope)
        .normalize()
      n.setXYZ(i, normal.x, -normal.z, normal.y)
    }
    p.needsUpdate = n.needsUpdate = true
    const visible = arm.visible
    try {
      arm.visible = false
      mesh.visible = true
      renderer.render(scene, camera)
    } finally {
      arm.visible = visible
      mesh.visible = false
    }
  }
  return draw
}
