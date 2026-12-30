import * as T from 'three'
const colors = [0xffe842, 0xff7b20, 0xffffff, 0xff3a53, 0x11d5ff]
export function fx(scene) {
  const blocks = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshBasicMaterial(), 340)
  scene.add(blocks)
  blocks.frustumCulled = false
  blocks.count = 0
  const scratch = new T.Object3D(),
    c = new T.Color(),
    active = []
  let shake = 0
  function burst({ type, x, z, y }) {
    const liquid = type === 'splash',
      big = type === 'explode' || type === 'goal',
      dust = type === 'jump' || type === 'dash'
    if (type === 'hit' || type === 'explode') shake = type === 'hit' ? 0.118 : 0.26
    if (!liquid && !big && !dust && !['hit', 'grab', 'infect'].includes(type)) return
    for (let i = 0; i < (big ? 43 : dust ? 7 : 18); i++) {
      const a = Math.random() * Math.PI * 2,
        speed = (1 + Math.random() * 5) * (dust ? 0.45 : 1)
      const life = (0.4 + Math.random() * 0.24) * (big ? 1.7 : dust ? 0.54 : 1)
      const color = dust
        ? 0xfff9e9
        : liquid
          ? i % 2
            ? 0xffffff
            : 0x68faff
          : type === 'infect'
            ? 0xbbff44
            : colors[i % (big ? 5 : 3)]
      active.push({
        x,
        y: y + (dust ? 0 : 1),
        z,
        vx: speed * Math.sin(a),
        vz: speed * Math.cos(a),
        vy: Math.random() * (dust ? 2 : 7) + (big ? 4 : 1),
        color,
        life,
        max: life,
        size: 0.063 + Math.random() * 0.094,
      })
    }
  }
  return {
    burst,
    reset() {
      active.length = 0
      shake = 0
    },
    update(dt, camera) {
      shake *= Math.exp(-dt * 16)
      if (shake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shake
        camera.position.y += (Math.random() - 0.5) * shake
      }
      for (let i = active.length - 1; i >= 0; i--) {
        const p = active[i]
        p.vy -= dt * 19
        p.life -= dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        if (p.life <= 0 || p.y < -1 || i >= 340) active.splice(i, 1)
      }
      blocks.count = active.length
      active.forEach((p, i) => {
        scratch.position.set(p.x, p.y, p.z)
        scratch.rotation.set(p.life * 7, p.max, p.vx)
        scratch.scale.set(0.69, 1.44, 0.64).multiplyScalar(p.size * Math.min(1, (3 * p.life) / p.max))
        scratch.updateMatrix()
        blocks.setMatrixAt(i, scratch.matrix)
        blocks.setColorAt(i, c.set(p.color))
      })
      blocks.instanceMatrix.needsUpdate = true
      if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
    },
  }
}
