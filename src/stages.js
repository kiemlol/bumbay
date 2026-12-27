import { swing } from './motion.js'
import { rod } from './angling.js'
import { venue } from './venues.js'
import * as T from 'three'
import { piers, hurdles, sliders, gates, lanePoint, tau } from './rules.js'
import {
  group,
  mat,
  cyl,
  oval,
  box,
  red,
  white,
  sun,
  blue,
  navy,
  batch,
  post,
  ring,
  tube,
  planks,
  raft,
  decal,
  shadow,
  lifering,
} from './art.js'
const teams = [blue, red]
const palette = [blue, 0xff689d, red, sun]
function teamField(g, soccer, w, d) {
  const field = group(g)
  if (soccer) {
    box(field, 0x13607c, 0, -0.54, 0, w, 0.84, d, 0.18)
    box(field, 0xffcc63, 0, -0.25, 0, w + 0.09, 0.215, d + 0.06)
    for (let i = 0; i < 12; i++)
      box(field, i % 2 ? 0x38c86d : 0x50d978, ((i - 5.5) * w) / 12, -0.085, 0, w / 12, 0.17, d, 0)
    decal(
      g,
      0,
      0.011,
      0,
      w,
      d,
      (c, n, h) => {
        c.lineWidth = 9
        c.strokeStyle = 'white'
        c.strokeRect(32, 32, n - 64, h - 64)
        c.beginPath()
        c.arc(n / 2, h / 2, 162, 0, tau)
        c.stroke()
        c.fillStyle = '#fff'
        c.fillRect(n / 2 - 4, 32, 8, h - 64)
        for (let i of [32, n - 212]) c.strokeRect(i, h / 2 - 228, 180, 456)
      },
      1536,
      932
    )
  }
  for (const i of [0, 1]) {
    const color = teams[i],
      s = i ? 1 : -1,
      x = (s * w) / 2
    if (soccer) {
      for (let a of [1, -1]) {
        box(field, color, x, 0.97, a * 1.93, 0.17, 2.11, 0.17)
        box(field, color, x, 0.24, a * (d / 4 + 0.968), 0.17, 0.49, d / 2 - 1.91)
        box(field, color, (s * w) / 4, 0.14, (a * d) / 2, w / 2, 0.34, 0.18)
        box(field, white, x + 0.47 * s, 0, a * 1.93, 0.97, 0.1, 0.1)
        tube(
          field,
          white,
          [
            [x, 1.97, a * 1.93],
            [x + 0.93 * s, 0.12, a * 1.93],
          ],
          0.049
        )
      }
      box(field, color, x, 2, 0, 0.18, 0.18, 4.04)
      for (let j = 0; j <= 12; j++) {
        const z = (j - 6) * 0.318
        tube(
          field,
          white,
          [
            [x, 2, z],
            [x + 1 * s, 1.56, z],
            [x + 1 * s, 0.08, z],
          ],
          0.024,
          6,
          5
        )
      }
      for (let j = 1; j <= 6; j++)
        cyl(field, white, x + s * 1.039, j * 0.253, 0, 0.025, 3.84, 0.025, 6).rotation.x = 1.571
    } else {
      cyl(field, color, (w / 2 - 1.8) * s, 0.013, 0, 1.51, 0.022, 1.51, 48)
      ring(field, white, (w / 2 - 1.8) * s, 0.044, 0, 1.41, 0.048).rotation.x = Math.PI / 2
      for (const a of [-1, 1]) {
        cyl(field, white, s * (w / 2 - 0.28), 0.94, 2.1 * a, 0.052, 1.9)
        box(field, color, s * (w / 2 - 0.89), 1.52, 2.1 * a, 1.14, 0.65, 0.093)
        oval(field, sun, s * (w / 2 - 0.28), 1.98, 2.1 * a, 0.11, 0.11, 0.11)
      }
      box(field, white, s * (w / 2 - 1.8), 0.033, 0, 1.21, 0.016, 0.27, 0)
      box(field, white, s * (w / 2 - 1.8), 0.034, 0, 0.27, 0.016, 1.21, 0)
    }
  }
  batch(field)
}
function beachBall(g) {
  const p = group(g)
  oval(p, white, 0, 0, 0, 0.65, 0.65, 0.65, 32)
  // stitched hexagonal panel markings
  const raw = new T.IcosahedronGeometry(1).getAttribute('position'),
    seen = new Set()
  for (let i = 0; i < raw.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(raw, i)
    if (seen.has(v.toArray().join())) continue
    seen.add(v.toArray().join())
    const panel = cyl(p, navy, v.x * 0.616, v.y * 0.616, v.z * 0.616, 0.219, 0.038, 0.219, 5)
    panel.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v)
    oval(p, navy, v.x * 0.628, v.y * 0.628, v.z * 0.628, 0.174, 0.037, 0.174, 10).quaternion.copy(
      panel.quaternion
    )
  }
  return batch(p)
}
function crystal(g, rare = false) {
  const p = group(g)
  cyl(p, rare ? 0xff94dc : 0xffed49, 0, 0.18, 0, 0.27, 0.29, 0.51, 7)
  cyl(p, rare ? 0xff1274 : 0xff9d0d, 0, -0.221, 0, 0.51, 0.52, 0.034, 7)
  ring(p, 0xfff4ac, 0, 0.043, 0, 0.491, 0.031).rotation.x = Math.PI / 2
  return batch(p)
}
function course(g) {
  const h = group(g)
  h.scale.x = 14.3 / 11.34
  for (const [start, end] of piers) {
    const p = group(h, 0, 0, (start + end) * 0.5)
    planks(p, 11.34, start - end, true)
    for (const s of [-1, 1]) {
      for (const z of [start - 0.28, end + 0.28]) {
        post(h, s * 5.4, z)
      }
      box(h, blue, s * 5.4, 0.09, (start + end) * 0.5, 0.23, 0.27, start - end)
      lifering(h, s * 5.68, -0.17, (start + end) * 0.5).rotation.y = 1.571
      for (let i = 0; i < 2; i++) {
        box(h, sun, s * 0.47, 0.015, end + 1.57 + i * 0.49, 1.22, 0.027, 0.224).rotation.y = -s * 0.54
      }
    }
  }
  for (const z of hurdles) {
    box(h, red, 0, 0.39, z, 10.7, 0.63, 0.34, 0.13)
    for (let i = -4; i <= 4; i++) box(h, white, i * 1.15, 0.393, z, 0.42, 0.64, 0.35).rotation.z = -0.28
  }
  for (let s of [-1, 1]) {
    cyl(h, sun, s * 5, 1.66, -66, 0.117, 3.4)
    oval(h, red, s * 5, 3.45, -66, 0.22, 0.22, 0.22)
  }
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 2; j++)
      box(h, (i + j) % 2 ? white : navy, i * 0.5 - 4.75, 0.01, -66 + j * 0.53, 0.5, 0.05, 0.53, 0)
  batch(h)
  return sliders.map((z) => {
    const p = group(g, 0, 0, z)
    box(p, 0xff6b36, 0, 0.601, 0, 2.88, 1.2, 1, 0.33)
    for (let i of [-1, 1]) box(p, white, i * 0.86, 0.6, 0, 0.365, 1.21, 1.01, 0.11)
    return batch(p)
  })
}
function kart(g, i) {
  const h = group(g)
  box(h, palette[i], 0, 0.34, 0, 1.12, 0.49, 1.68, 0.23)
  box(h, navy, 0, 0.239, 0.851, 1.17, 0.2, 0.18, 0.071)
  box(h, sun, 0, 0.51, 0.758, 0.48, 0.129, 0.18)
  box(h, white, 0, 0.78, -0.68, 1.28, 0.092, 0.34)
  for (const a of [-1, 1]) {
    box(h, navy, 0.38 * a, 0.6, -0.69, 0.07, 0.43, 0.08)
    for (const b of [-1, 1]) {
      cyl(h, 0x231e31, 0.587 * a, 0.308, 0.533 * b, 0.31, 0.285).rotation.z = Math.PI / 2
      cyl(h, white, 0.739 * a, 0.308, 0.533 * b, 0.152, 0.044).rotation.z = Math.PI / 2
    }
  }
  ring(h, navy, 0, 0.674, 0.457, 0.194, 0.039).rotation.x = 0.63
  h.scale.setScalar(0.83)
  return batch(h)
}
function crab(g) {
  const h = group(g)
  oval(h, 0xff5634, 0, 0.53, 0, 0.64, 0.39, 0.44)
  for (let i of [-1, 1]) {
    oval(h, white, i * 0.21, 0.899, 0.19, 0.147, 0.18, 0.121)
    oval(h, navy, i * 0.21, 0.91, 0.278, 0.071, 0.094, 0.076)
    oval(h, red, i * 0.65, 0.61, 0.34, 0.232, 0.27, 0.25)
    for (let j = -1; j <= 1; j++)
      tube(
        h,
        red,
        [
          [i * 0.28, 0.34, j * 0.22],
          [i * 0.61, 0.254, j * 0.26],
          [i * 0.68, 0.058, j * 0.33],
        ],
        0.066,
        5,
        5
      )
  }
  return batch(h)
}
function hammer(g) {
  const p = group(g)
  cyl(p, 0xc77325, 0, 0.27, 0, 0.068, 0.96)
  cyl(p, navy, 0, -0.033, 0, 0.084, 0.36)
  cyl(p, sun, 0, 0.795, 0, 0.31, 0.869).rotation.z = 1.571
  for (const s of [-1, 1]) {
    cyl(p, red, s * 0.33, 0.795, 0, 0.347, 0.235).rotation.z = 1.571
    cyl(p, white, s * 0.461, 0.795, 0, 0.306, 0.072).rotation.z = 1.571
  }
  return batch(p)
}
function pastry(g) {
  const h = group(g)
  cyl(h, 0x9cdfed, 0, 0.1, 0, 1.35, 0.2, 1.29, 40)
  cyl(h, 0xff9890, 0, 0.563, 0, 1.05, 0.78, 1.05, 40)
  cyl(h, white, 0, 0.58, 0, 1.06, 0.131, 1.06, 40)
  cyl(h, white, 0, 0.956, 0, 1.084, 0.226, 1.084, 40)
  for (let j = 0; j < 12; j++) {
    const x = 0.84 * Math.sin((tau * j) / 12),
      z = 0.84 * Math.cos((tau * j) / 12)
    oval(h, j % 2 ? white : red, x, 1.15, z, 0.177, 0.26, 0.177)
  }
  cyl(h, sun, 0, 1.41, 0, 0.1, 0.731)
  oval(h, 0xff7534, 0, 1.933, 0, 0.12, 0.21, 0.12)
  batch(h)
}
export function createStage(scene, game) {
  const root = group(scene),
    { id, w, d } = game
  const decor = venue(root, game)
  let base, ball, ballShadow, gems, crabs, bomb, cars, barriers, rods, mallet
  const badges = []
  if (id === 'soccer' || id === 'gems') {
    teamField(root, id === 'soccer', w * 2, d * 2)
    for (let i = 0; i < 4; i++) {
      const h = group(root)
      ring(h, teams[i >> 1], 0, 0.034, 0, 0.79, 0.078).rotation.x = 1.571
      badges.push(h)
    }
    if (id === 'soccer') {
      ball = beachBall(root)
      ballShadow = shadow(root, 2, 1.43)
    } else gems = game.gems.map((gem) => [crystal(root, gem.value === 2), shadow(root, 1.4, 1)])
  } else if (id === 'run') barriers = course(root)
  else if (id === 'kart') {
    cars = game.fighters.map((f) => kart(root, f.i))
  } else {
    if (id === 'raft') base = decor.base
    if (id === 'raft') mallet = hammer(root)
    if (id === 'fish') {
      rods = game.fighters.map((f) => rod(root, f.i))
    } else if (id === 'bomb') {
      bomb = group(root)
      oval(bomb, navy, 0, 0, 0, 0.51, 0.51, 0.51, 24)
      cyl(bomb, 0x736675, 0, 0.45, 0, 0.16, 0.18)
      tube(
        bomb,
        sun,
        [
          [0, 0.52, 0],
          [0.07, 0.73, 0],
          [0.27, 0.74, 0],
        ],
        0.049
      )
      oval(bomb, red, 0.29, 0.74, 0, 0.127, 0.127, 0.127)
      batch(bomb)
    } else if (id === 'infect') {
      for (let i = 0; i < 4; i++) {
        const h = group(root)
        ring(h, 0x6fff04, 0, 0.07, 0, 0.865, 0.096).rotation.x = 1.571
        for (let j = 0; j < 5; j++)
          oval(h, 0xaaff00, Math.cos(j * 1.256), j * 0.18, Math.sin(j * 1.256), 0.119, 0.12, 0.119)
        badges.push(batch(h))
      }
    } else if (id === 'crabs') {
      pastry(root)
      crabs = []
    }
  }
  return {
    dispose() {
      scene.remove(root)
      decor.dispose?.()
      root.traverse((o) => {
        if (o.isMesh) {
          if (o.isInstancedMesh) o.dispose()
          if (o.material !== mat && !o.material.map) o.material.dispose()
          o.geometry.dispose()
          if (o.material.map) {
            o.material.map.dispose()
            o.material.dispose()
          }
        }
      })
    },
    holdHammer(actor, f) {
      if (!mallet || !f.hammer) return
      const { drive, load, follow } = swing(f.punch)
      actor.parts.Paw1.getWorldPosition(mallet.position)
      root.worldToLocal(mallet.position)
      mallet.rotation.set(
        0.25 + 0.97 * drive + 0.41 * follow - 0.63 * load,
        actor.root.rotation.y,
        -0.54 + 0.38 * drive,
        'YXZ'
      )
    },
    animateRod(i, actor, f, t) {
      rods?.[i](actor, f, t)
    },
    update(m, t, dockOffset) {
      decor.update(m, t, dockOffset)
      if (base) base.scale.set(m.radius, 1, m.radius)
      const fs = m.fighters
      badges.forEach((o, i) => {
        const f = fs[i]
        o.position.set(f.x, 0, f.z)
        if (id === 'infect') {
          o.visible = f.infected
          o.rotation.y = t * 2.39
        }
      })
      if (mallet) {
        const holder = fs.find((f) => !f.out && f.hammer)
        mallet.visible = !!holder || !!m.hammer
        if (!holder) {
          mallet.position.set(0, 0.63 + 0.11 * Math.sin(t * 4), 0)
          mallet.rotation.set(0, t * 2, -0.46, 'YXZ')
        }
      }
      if (ball) {
        const b = m.ball
        ball.position.set(b.x, 0.67 + b.y, b.z)
        ball.rotation.set(b.rx, 0, b.rz)
        ballShadow.position.set(b.x, 0.022, b.z)
      }
      if (gems)
        gems.forEach(([o, s], i) => {
          const b = m.gems[i]
          o.visible = s.visible = b.delay <= 0
          o.position.set(b.x, b.y + 0.22 + 0.091 * Math.sin(t * 3 + i), b.z)
          s.position.set(b.x, 0.02, b.z)
          o.rotation.y = t * 1.32
        })
      if (barriers) barriers.forEach((o, i) => (o.position.x = m.slide[i].x))
      if (bomb) {
        const f = fs[m.bomb]
        bomb.position.set(f.x, f.y + 3.53 + 0.14 * Math.sin(4 * t), f.z)
        bomb.rotation.z = 0.23 * Math.sin(t * 6)
        bomb.scale.setScalar(m.clock > 3 ? 0.91 : 1 + 0.23 * Math.sin(t * 13))
      }
      if (cars)
        cars.forEach((o, i) => {
          const f = fs[i]
          o.position.set(f.x, 0, f.z)
          o.rotation.y = f.a
        })
      if (crabs) {
        while (crabs.length < m.crabs.length) crabs.push(crab(root))
        crabs.forEach((o, i) => {
          const c = m.crabs[i]
          o.visible = !!c
          if (c) {
            o.position.set(c.x, 0.056 * Math.sin(t * 21 + i) + c.delay * 1.67, c.z)
            o.rotation.set(0, c.a, 0.121 * Math.sin(t * 12 + i))
            o.scale.setScalar(c.big ? 1.12 : 0.78)
          }
        })
      }
    },
  }
}

// The plaza displays miniatures of the game's own props.
export { beachBall, crystal, kart, crab }
