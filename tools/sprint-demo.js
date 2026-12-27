// Appended only to the local film entry point. All stick events come from
// Chromium, and the velocity label reads the plaza controller after its step.
import { initControls, readInputs, clearInput } from '/src/input.js'
import '/src/style.css'
import '/src/plaza.css'
const stick = document.getElementById('stick')
const display = document.createElement('output')
document.body.replaceChildren(renderer.domElement, stick, display)
document.body.classList.add('plaza')
display.style.cssText =
  'position:fixed;right:22px;bottom:22px;padding:11px 18px 10px;border-radius:20px;color:white;background:#0e2943f2;font:700 21px/1.23 sans-serif;min-width:176px;box-shadow:0 4px 0 #0a203525;border:2px solid white;text-align:center;font-variant-numeric:tabular-nums'
initControls(
  () => 1,
  () => false
)
window.readStick = () => readInputs(1)[0]
window.clearStick = clearInput
Object.assign(stroll.hero, { x: -5.13, z: 6.8, a: Math.PI / 2 })
window.race = (j) => {
  const g = stroll,
    f = g.hero,
    keys = window.readStick()
  for (let step = 0; step < 3; step++) {
    g.step(keys, dt)
    phys.step(g, roles[0])
  }
  pose(3, f, g.time, 1 / 30)
  feet(actors, j / 30)
  camera(0.26, 1.02, 6.8, 16.52, 0.015, 3.46)
  backdrop(0)
  renderer.render(scene, cam)
  const speed = Math.hypot(f.vx, f.vz)
  const name = f.sprinting
    ? 'Chạy nhanh'
    : !keys.x && !keys.z
      ? speed < 0.04
        ? 'Đứng yên'
        : 'Giảm tốc'
      : Math.hypot(keys.x, keys.z) < 0.85
        ? 'Đi bộ'
        : 'Chạy thường'
  display.innerHTML =
    '<span style="color:' +
    (f.sprinting ? '#ffdb40' : '#99eeec') +
    '">' +
    name +
    '</span> &nbsp;' +
    speed.toFixed(1).replace('.', ',') +
    ' m/s'
  return {
    j,
    keys,
    speed,
    x: f.x,
    z: f.z,
    sprint: f.sprinting,
    glow: stick.classList.contains('sprinting'),
    gait: f.steps.sprint,
  }
}
