import * as T from 'three'

// The external rig still holds a real prop at arm's length. The viewfinder
// uses a virtual lens further out to fit ears and muzzle. Give *only that
// pass* a matching sleeve, aimed below the lens so the grip leaves the frame.
const down = new T.Vector3(0, -1, 0)
const v = () => new T.Vector3()

export function selfiePass(scene) {
  const copies = new WeakMap()
  const start = v(),
    axis = v(),
    tip = v(),
    normal = v(),
    local = new T.Quaternion(),
    aim = new T.Quaternion()
  function sleeve(source) {
    const geo = source.geometry
    const copy = new T.BufferGeometry()
    copy.index = geo.index
    // The wardrobe paints the sleeve and fur in rest space. Reuse those
    // attributes live. Position and normal are private to this camera.
    for (const [key, attr] of Object.entries(geo.attributes)) {
      if (key === 'position' || key === 'normal')
        copy.setAttribute(key, attr.clone().setUsage(T.DynamicDrawUsage))
      else if (['color', 'nap', 'uv'].includes(key)) copy.setAttribute(key, attr)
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
  function draw(renderer, camera, model, zoom) {
    const arm = model.parts['Arm-1']
    const source = arm.children.find((m) => m.isMesh)
    const mesh = copies.get(source) ?? sleeve(source)
    mesh.material = source.material
    const size = model.root.scale.x
    // Start at the shoulder socket, independent of temporary IK protraction.
    start.copy(arm.userData.rest ?? arm.position)
    start.x += 0.041
    start.z += 0.078
    arm.parent.localToWorld(start)
    const aspect = T.MathUtils.clamp(camera.aspect / 0.55, 0.83, 1.55)
    // On ultrawide, let the forearm cross the side earlier instead of
    // running the full height of the picture like a selfie stick.
    const wide = 1 - T.MathUtils.smoothstep(zoom, 0.5, 1)
    tip.set(-(0.535 + 1.04 * wide) * aspect, -1.62, 0.1).applyMatrix4(camera.matrixWorld)
    axis.subVectors(tip, start)
    const reach = axis.length() / size
    mesh.quaternion.copy(model.root.quaternion)
    axis.normalize().applyQuaternion(local.copy(mesh.quaternion).invert())
    mesh.quaternion.multiply(aim.setFromUnitVectors(down, axis))
    mesh.position.copy(start)
    mesh.scale.setScalar(size)
    const rest = source.geometry.attributes
    const { position: p, normal: n } = mesh.geometry.attributes
    // Lengthen progressively beyond the shoulder. The cross-section tapers
    // slightly to compensate for perspective close to the lens.
    const stretch = (reach - 0.88) / (0.88 * 0.88)
    for (let i = 0; i < p.count; i++) {
      const t = -rest.position.getY(i)
      const along = Math.max(0, t)
      const radius = 1.07 - 0.39 * T.MathUtils.smoothstep(along, 0, 0.83)
      const curve = 0.077 * Math.sin(Math.PI * Math.min(1, along / 0.79)) ** 2
      p.setXYZ(
        i,
        rest.position.getX(i) * radius - curve,
        -t - stretch * along * along,
        rest.position.getZ(i) * radius
      )
      normal.fromBufferAttribute(rest.normal, i)
      normal.y *= radius / (1 + 2 * stretch * along)
      normal.normalize()
      n.setXYZ(i, normal.x, normal.y, normal.z)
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
