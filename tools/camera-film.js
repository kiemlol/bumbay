// Deterministic presentation at 60 Hz using the game's normal plaza camera,
// per-area resolution, shaders and draw calls. No recentering after capture.
import { createView } from '/src/view.js'
import { Plaza } from '/src/plaza.js'
import { dt } from '/src/rules.js'
import { initPhysics, PhysicsWorld } from '/src/physics.js'
const order = [0, 1, 2, 3]
const canvas = document.querySelector('#world')
await initPhysics()
const phys = new PhysicsWorld()
for (let i = 0; i < 9; i++) {
  const el = document.createElement('span')
  el.className = 'portal'
  document.body.append(el)
}
const view = await createView(canvas)
const g = new Plaza()
Object.assign(g.hero, { x: -22, z: 7, a: Math.PI / 2 })
g.camX = g.hero.x
g.camZ = g.hero.z
let acc = 0,
  frame = -83
window.runStudio = (j) => {
  const delta = 1 / 60
  while (frame <= j) {
    acc += delta
    while (acc >= dt) {
      g.step({ x: 1, sprint: true }, dt)
      phys.step(g, order, dt, true)
      acc -= dt
    }
    frame++
  }
  phys.interpolate(acc / dt)
  view.drawPlaza(g, (j + 84) / 60, delta, order, 1)
  return [
    canvas.toDataURL('image/jpeg', 0.955),
    JSON.stringify([canvas.width, canvas.height, ...window.measureFrame]),
  ]
}
