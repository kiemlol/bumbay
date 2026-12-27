import * as T from 'three'

// A single pool, shared by all four runners. Spawn at a planted foot or
// at the floor impact, never during the airborne part of a stride.
export function footfalls(scene) {
  const count = 72
  const geometry = new T.PlaneGeometry(1, 1)
  const opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  geometry.setAttribute('fade', opacity)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float fade;
      varying float strength;
      varying vec2 coords;
      void main() {
        coords=uv*2.-1.;
        strength=fade;
        vec4 location=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        location.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*location;
      }
    `,
    fragmentShader: `
      varying float strength;
      varying vec2 coords;
      void main(){
        float a=1.-smoothstep(.08,1.,dot(coords,coords));
        gl_FragColor=vec4(1.,.941,.838,a*strength);
        #include <colorspace_fragment>
      }
    `,
  })
  const clouds = new T.InstancedMesh(geometry, mat, count)
  clouds.frustumCulled = clouds.visible = false
  clouds.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(clouds)
  const matrix = new T.Matrix4()
  const pool = Array.from({ length: count }, () => ({ start: -10, life: 0.3 }))
  let cursor = 0,
    last = -10
  return (actors, t, enabled = true) => {
    if (!enabled || t - last > 0.42 || t < last) {
      clouds.visible = false
      for (const p of pool) p.start = -10
      last = t
      return
    }
    if (last === t) return
    last = t
    for (const a of actors) {
      if (!a.root.visible) continue
      const d = a.inertia
      if (!d) continue
      const step = Math.floor(d.phase / Math.PI + 0.5)
      const moving = d.grounded && d.run > 0.67 && Math.hypot(d.vx, d.vz) > 4.2
      const run = moving && step !== d.lastStep && d.lastStep !== undefined
      const land = d.land > 0.039 && !d.landing
      d.lastStep = step
      d.landing = d.land > 0.016
      if (!run && !land) continue
      const { x, y, z } = a.root.position
      const speed = d.surge > 0.5 ? 1.42 : 1
      const side = step % 2 === 0 ? 1 : -1
      for (let j = 0; j < (land ? 7 : 3); j++) {
        const angle = land ? j * 2.4 : d.yaw + Math.PI + side * (0.25 + j * 0.46)
        const dx = Math.sin(angle),
          dz = Math.cos(angle)
        const offset = land ? 0.56 : 0.24
        const p = pool[cursor++ % count]
        p.start = t
        p.x = x + dx * offset + (land ? 0 : 0.32 * side * Math.cos(d.yaw))
        p.z = z + dz * offset - (land ? 0 : 0.32 * side * Math.sin(d.yaw))
        p.y = y + 0.078
        p.dx = dx * (land ? 0.475 : 0.299)
        p.dz = dz * (land ? 0.475 : 0.299)
        p.size = (0.38 + 0.131 * (j % 3)) * speed
        p.alpha = land ? 0.59 : 0.391 * speed
        p.life = (land ? 0.337 : 0.26) + 0.041 * (j % 3)
      }
    }
    let n = 0
    for (const p of pool) {
      const u = (t - p.start) / p.life
      if (u < 0 || u >= 1) continue
      const radius = p.size * (0.72 + u * 0.82)
      matrix.makeScale(radius, radius, radius)
      matrix.setPosition(p.x + p.dx * u, p.y + 0.202 * u, p.z + p.dz * u)
      opacity.setX(n, p.alpha * (1 - u) ** 1.52)
      clouds.setMatrixAt(n++, matrix)
    }
    clouds.count = n
    clouds.visible = n > 0
    if (n) opacity.needsUpdate = clouds.instanceMatrix.needsUpdate = true
  }
}
