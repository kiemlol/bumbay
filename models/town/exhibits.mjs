// Feed Blender posed vertices from the same rig and wardrobe as the game.
// No browser, WebGL readback or duplicate source mesh is needed.
import '../../tools/headless.mjs'
import { readFileSync } from 'node:fs'
import { Scene, Vector3, Color } from 'three'
import { friends, actor } from '../../src/actors.js'

const crew = await friends(readFileSync('public/crew.glb'))
crew.add(await friends(readFileSync('public/friends.bin')))
const cast = [
  [5, 2],
  [4, 1],
  [8, 6],
  [10, 3],
  [2, 5],
  [7, 9],
  [0, 4],
  [9, 0],
  [3, 1],
]
const v = new Vector3(),
  c = new Color()
for (const [hall, ids] of cast.entries()) {
  for (const [j, id] of ids.entries()) {
    const side = j ? 1 : -1
    const a = actor(crew, new Scene(), id)
    const hat = [0, 0, 1, 0, 0, 0, 1, 2, 3][hall]
    const tee = [1, 1, 2, 3, 5, 4, 1, 3, 2][hall]
    const shades = [5, 6].includes(hall) ? 2 : 0
    const outfit = { wear: [hat, tee, 0, shades], colors: [j, j, 0, 6] }
    a.pose({ x: 0, y: 0, z: 0, a: 0, i: 0, vx: 0, vz: 0 }, 1.62, 1 / 60, true, outfit)
    a.parts.Face.rotation.set(-0.045, 0, side * 0.046)
    a.pivot.rotation.z = 0
    for (const s of [-1, 1]) {
      const near = s === -side
      const arm = a.parts['Arm' + s],
        elbow = a.parts['Elbow' + s]
      if (hall === 0 || hall === 4 || hall === 6) {
        arm.rotation.set(-1.21, -s * 0.12, s * 0.12)
        elbow.rotation.x = hall === 0 ? -0.84 : -0.48
      } else if (near && [1, 3, 5, 8].includes(hall)) {
        arm.rotation.set(-0.2, 0, s * 1.97)
        elbow.rotation.x = -0.4
      } else if (near) {
        arm.rotation.set(-1.12, 0, s * 0.38)
        elbow.rotation.x = -0.72
      } else arm.rotation.set(-0.2, 0, s * 0.36)
    }
    a.skin()
    a.root.updateMatrixWorld(true)
    a.model.traverseVisible((n) => n.skeleton?.update())
    const points = [],
      faces = [],
      colors = []
    a.model.traverseVisible((m) => {
      if (!m.isMesh) return
      const g = m.geometry,
        first = points.length / 3
      const { position, color } = g.attributes
      for (let k = 0; k < position.count; k++) {
        m.getVertexPosition(k, v).applyMatrix4(m.matrixWorld)
        points.push(v.x, v.y, v.z)
        if (color) c.fromBufferAttribute(color, k)
        else c.copy(m.material.color)
        colors.push(c.r, c.g, c.b, 1)
      }
      const count = g.index?.count ?? position.count
      for (let k = 0; k < count; k++) faces.push(first + (g.index ? g.index.getX(k) : k))
    })
    for (const bytes of [
      new Uint32Array([points.length / 3, faces.length / 3]),
      new Float32Array(points),
      new Float32Array(colors),
      new Uint32Array(faces),
    ])
      process.stdout.write(Buffer.from(bytes.buffer))
  }
}
