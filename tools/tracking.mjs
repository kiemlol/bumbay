// Replay at exact requestAnimationFrame intervals. This is a screen-space
// motion test, independent of the frame time a particular GPU can deliver.
import { harness } from './headless.mjs'
import { Vector3, PerspectiveCamera } from 'three'
const { Plaza, physics, draw, dt } = await harness(
  process.argv.slice(2).find((arg) => arg !== '--all') || '.'
)
const round = (n) => +n.toFixed(4)
const q = new Vector3()
// Optional --all tests the three joystick bands and both normal framing
// presets over identical samples. At z=7 the camera's elevation offset is 0.
const expanded = process.argv.includes('--all')
const trials = expanded
  ? [
      ['walk', 0.36, false, 2.304],
      ['run', 1, false, 6.4],
      ['sprint', 1, true, 9],
    ]
  : [['sprint', 1, true, 9]]
const fpsList = [30, 60, 120, [16, 18, 16, 11, 13, 24, 17, 9, 15, 19, 17]]
for (const [name, tilt, sprint, speed] of trials) {
  for (const fps of fpsList) {
    const g = new Plaza(),
      f = g.hero
    Object.assign(f, { x: -23, z: 7, a: Math.PI / 2 })
    g.camX = f.x
    g.camZ = f.z
    const aspect = 390 / 844,
      cam = new PerspectiveCamera(64, aspect, 0.1, 90)
    const err = [],
      horizontal = new PerspectiveCamera(53, 844 / 390, 0.1, 90),
      horizontalErr = [],
      step = [],
      body = [],
      hand = [],
      phase = [],
      scroll = []
    let t = 0,
      acc = 0,
      j = 0
    while (t < 3.3) {
      const delta = Array.isArray(fps) ? fps[j++ % fps.length] / 1000 : 1 / fps
      t += delta
      acc += delta
      while (acc >= dt) {
        g.step({ x: tilt, sprint }, dt)
        physics.step(g, [3, 0, 1, 2], dt, true)
        acc -= dt
      }
      physics.interpolate(acc / dt)
      const a = draw(f, 3, t, delta)
      const [cx, cz] = g.cameraAt ? g.cameraAt(acc / dt) : [g.camX, g.camZ]
      cam.position.set(cx, 7.95, cz + 11.57)
      cam.rotation.x = -0.429
      cam.updateMatrixWorld()
      if (t < 1.25) continue
      const x = a.root.position.x
      const screen = (p) => 195 * (1 + p.project(cam).x)
      const anchor = screen(q.set(x, 1.38, 7))
      horizontal.position.set(cx, 6.47, cz + 10.19)
      horizontal.rotation.x = -0.265
      horizontal.updateMatrixWorld()
      const wide = 422 * (1 + q.set(x, 1.38, 7).project(horizontal).x)
      const chest = screen(a.pivot.getWorldPosition(q)),
        wrist = screen(a.parts.Paw1.getWorldPosition(q))
      if (step.length) {
        const l = step.at(-1)
        err.push(Math.abs(anchor - l.anchor))
        horizontalErr.push(Math.abs(wide - l.wide))
        scroll.push(Math.abs((cx - l.cx) / delta - speed))
        if (step.length > 1) {
          const m = step.at(-2)
          const gap = (k) =>
            Math.abs((l[k] - m[k]) / l.delta - (k === 'chest' ? chest - l[k] : wrist - l[k]) / delta) / 60
          body.push(gap('chest'))
          hand.push(gap('wrist'))
        }
        const arc = a.inertia.phase - l.phase
        phase.push(Math.abs(arc / delta))
      }
      step.push({ cx, x, anchor, wide, chest, wrist, phase: a.inertia.phase, delta })
    }
    const p95 = (l) => round(l.sort((a, b) => a - b)[Math.floor(0.95 * l.length)])
    console.log(
      JSON.stringify({
        hz: Array.isArray(fps) ? 'irregular' : fps,
        ...(expanded ? { gait: name, speed, landscapePeakPx: round(Math.max(...horizontalErr)) } : {}),
        peakShiftPx: round(Math.max(...err)),
        p95ShiftPx: p95(err),
        cameraSpeedError: round(Math.max(...scroll)),
        chestDelta95Px60: p95(body),
        wristDelta95Px60: p95(hand),
        phaseRadPerSec: [Math.min(...phase), Math.max(...phase)].map(round),
      })
    )
  }
}
physics.clear()
