import { Vector3 } from 'three'
import { crownHeight } from './sleep.js'
import { plateArt } from './plate-art.js'
import { pets } from './pets.js'

// Eight 2 m plaza tiles, measured between characters on the ground.
// Looking around, jumping or zooming must not change who is nearby.
export function inNameRange(viewer, position) {
  const x = viewer.x - position.x
  const z = viewer.z - position.z
  return x * x + z * z <= 16 * 16
}

// Use the posed rig rather than the latest network coordinates. This keeps
// the label with the animal during interpolation, jumps and camera turns.
const top = new Vector3()
export function projectedPlate(model, camera) {
  top.set(0, crownHeight(model) + 0.12, 0)
  model.root.localToWorld(top)
  top.applyMatrix4(camera.matrixWorldInverse)
  const depth = -top.z
  top.applyMatrix4(camera.projectionMatrix)
  return {
    x: ((top.x + 1) * innerWidth) / 2,
    y: ((1 - top.y) * innerHeight) / 2 - 4,
    depth,
    visible: depth > 0 && top.z >= -1 && top.z <= 1 && Math.abs(top.x) < 1 && Math.abs(top.y) < 1,
  }
}

export function createPlateLayer(root) {
  const nodes = new Map()
  return (roster, camera, fog, self, viewer) => {
    const seen = new Set()
    const far = Math.min(camera.far, fog?.far ?? Infinity)
    const stack = []
    for (const [id, peer] of roster) {
      if (self && self === peer.user) continue
      if (peer.model.root.visible === false || !inNameRange(viewer, peer.model.root.position)) continue
      const point = projectedPlate(peer.model, camera)
      if (!point.visible || point.depth >= far || point.y < 26) continue
      stack.push({ id, peer, ...point })
    }
    // Closer visitors win a crowded spot. Offset overlapping labels without
    // reading back layout or letting a crowd fill the entire display.
    stack.sort((a, b) => a.depth - b.depth)
    const placed = []
    const em = Math.min(18, Math.max(13, Math.min(innerWidth, innerHeight) * 0.033))
    for (const { id, peer, x, y, depth } of stack) {
      const plate = peer.plate ?? { name: pets[peer.model.id].nick }
      const scale = Math.min(1, Math.max(0.66, Math.sqrt(12 / depth)))
      const px = scale * em
      const width = Math.max(7, Math.min(14, plate.name.length * 0.64 + 3.3)) * px
      const cx = Math.max(width / 2, Math.min(innerWidth - width / 2, x))
      let bottom = y
      for (const other of placed) {
        if (
          Math.abs(cx - other.x) < (width + other.width) * 0.48 &&
          bottom > other.top &&
          bottom - 4 * px < other.y
        )
          bottom = other.top
      }
      if (bottom < px * 2 || bottom < y - 5 * px) continue
      placed.push({ x: cx, y: bottom, top: bottom - px * (plate.title === 'admin' ? 5.2 : 4.1), width })
      seen.add(id)
      let el = nodes.get(id)
      if (!el) {
        el = document.createElement('div')
        nodes.set(id, el)
        root.append(el)
      }
      if (
        el.plate !== plate &&
        (el.plate?.name !== plate.name || el.plate?.frame !== plate.frame || el.plate?.title !== plate.title)
      ) {
        el.innerHTML = plateArt(plate)
        el.plate = plate
      }
      el.style.transform = `translate3d(${cx.toFixed(1)}px,${bottom.toFixed(1)}px,0) translate(-50%,-100%) scale(${scale.toFixed(3)})`
      el.style.opacity = String(Math.min(1, (far - depth) / 12))
    }
    for (const [id, el] of nodes)
      if (!seen.has(id)) {
        el.remove()
        nodes.delete(id)
      }
  }
}
