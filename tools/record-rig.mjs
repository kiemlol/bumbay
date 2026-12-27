// Record the live solver, not the nominal poses. Bake transforms relative to
// the gameplay root so artists can edit a motion without translating the set.
import { Matrix4 } from 'three'
import { writeFileSync } from 'node:fs'
import { runs, start, keys } from './obstructions.mjs'
import { harness } from './headless.mjs'
const { physics, draw, actors, Match, Plaza, dt } = await harness()
const names = ['Corgi', 'Mochi', 'Panda', 'Chirp']
const table = {}
const bind = actors.map((m) => {
  m.root.updateMatrixWorld(true)
  return Object.fromEntries(
    Object.entries(m.parts).map(([name, b]) => [
      name,
      b.matrixWorld.clone().invert().multiply(m.model.matrixWorld),
    ])
  )
})
const output = new Matrix4(),
  normal = new Matrix4()
function sample(id, f, t) {
  const a = draw(f, id, t, dt * 3)
  const pos = a.root.position,
    size = 1 / f.physical.size
  normal.makeScale(size, size, size).setPosition(-pos.x * size, 0, -pos.z * size)
  const data = {}
  for (const name of Object.keys(bind[id])) {
    const m = a.parts[name]
    const x = output.multiplyMatrices(normal, m.matrixWorld).multiply(bind[id][name])
    if (!x.elements.every(Number.isFinite)) throw Error('Bad ' + name)
    data[name] = x.elements.map((v) => +v.toFixed(6))
  }
  data.Root = output.multiplyMatrices(normal, a.root.matrixWorld).elements.map((v) => +v.toFixed(6))
  return data
}
for (const id of [3, 0, 1, 2]) {
  const order = [id, (id + 1) % 4, (id + 2) % 4, (id + 3) % 4]
  const clips = (table[names[id]] = {})
  for (const [kind, count] of [
    ['StrideTurn', 112],
    ['Sprint', 132],
    ['TreeGlance', 94],
    ['BodyContact', 94],
    ['Combo', 57],
    ['StumbleRise', 136],
    ['CarryThrow', 78],
  ]) {
    const route = kind === 'TreeGlance' ? runs.diagonal : kind === 'BodyContact' ? runs.pair : null
    const g = route || kind === 'Combo' || kind === 'Sprint' ? new Plaza() : new Match(0, 4)
    const f = g.hero || g.fighters[0]
    const frames = (clips[kind] = [])
    actors[id].hide()
    if (route) start(g, route)
    else if (kind === 'Sprint') Object.assign(f, { x: -5.13, z: 6.8, a: Math.PI / 2 })
    else if (g.hero) Object.assign(f, { x: -1.82, z: 4.35, a: -1.92 })
    else {
      const [, q, c, d] = g.fighters
      c.out = d.out = true
      Object.assign(f, {
        x: kind === 'CarryThrow' ? -4.63 : kind === 'StrideTurn' ? -4 : 0,
        z: kind === 'StumbleRise' ? 3.1 : 0,
        a: kind === 'StumbleRise' ? 0 : Math.PI / 2,
      })
      Object.assign(q, {
        x: kind === 'CarryThrow' ? -3.26 : 7,
        z: kind === 'CarryThrow' ? 0 : 4,
        a: -Math.PI / 2,
      })
    }
    for (let j = route ? -32 : 0; j < count * 3; j++) {
      const h = Math.floor(j / 3)
      if (route) g.step(keys(route, j), dt)
      else if (kind === 'Sprint') {
        const direction = h < 59 ? 1 : -1
        const walk = 0.4298465449265155 // measured 36% stick travel in the touch demo
        const x = h < 6 || h >= 108 ? 0 : direction * (h < 23 || h >= 96 ? walk : 1)
        g.step({ x, sprint: h >= 39 && h < 83 }, dt)
      } else if (g.hero) g.step({ tap: [30, 60, 90].includes(j) }, dt)
      else if (kind === 'StrideTurn')
        g.step([
          {
            x: h < 4 ? 0 : h < 34 ? 0.39 : h < 63 ? 1 : h < 89 ? -1 : 0,
            z: h >= 63 && h < 90 ? 0.25 : 0,
            jump: j === 246,
          },
        ])
      else if (kind === 'CarryThrow')
        g.step([{ grab: h >= 9 && h < 43, z: h >= 15 && h < 27 ? 0.18 : 0, x: h >= 15 && h < 27 ? 0.5 : 0 }])
      else {
        g.step([])
        if (j === 36) g.knock(f, Math.PI, 8.5, true, 'punch', 1)
      }
      physics.step(g, order)
      if (j % 3 === 2) frames.push(sample(id, f, g.time ?? g.t))
    }
    console.log(names[id], kind, frames.length)
  }
}
physics.clear()
writeFileSync(process.argv[2] ?? 'models/recording.json', JSON.stringify(table))
