// Same 90 Hz inputs in each build. The profile shot tracks the runner.
// Other angles and lighting are fixed for direct visual comparison.
const plaza = new Plaza(),
  stroll = plaza
let game, route, tick, order, last
const track = [-15, 7, 1, 0]
const shots = [
  [track, 3],
  [runs.diagonal, 0, [-9.24, 1.03, 8.44, 11.44, 1.42, 4.61]],
  [runs.pair, 0, [-2.7, 1.06, 3.6, 12.54, 0.064, 3.28]],
  [runs.house, 0, [-19, 1.23, -7.1, 10.36, 0.872, 3.2]],
  [runs.bench, 3, [10.8, 1.19, -4.35, 10.9, -1, 4.61]],
  [runs.along, 1, [3.3, 1.1, 4.3, 12.1, -1.17, 3.83]],
]
const stepCount = 3
window.runStudio = (frame) => {
  const shot = Math.floor(frame / 1000),
    n = frame % 1000
  const [r, id, view] = shots[shot]
  const follow = r === track
  if (route !== r || n <= last) {
    route = r
    tick = -32
    game = new Plaza()
    start(game, r)
    for (const a of actors) a.hide()
    order = [id, ...[0, 1, 2, 3].filter((k) => k !== id)]
    area = -1
  }
  last = n
  const hero = game.hero
  for (; tick < n * stepCount + stepCount; tick++) {
    const input = !follow
      ? keys(r, tick)
      : tick < 0 || tick >= 396
        ? {}
        : { x: tick < 111 ? 0.36 : tick < 228 ? 1 : tick < 312 ? 1 : -1, sprint: tick >= 228 }
    game.step(input, dt)
    phys.step(game, order, dt, true)
  }
  pose(id, hero, game.time, stepCount * dt)
  if (r[4]) pose(order[r[4]], game.friends[r[4] - 1], game.time, stepCount * dt)
  feet(actors, game.time)
  if (follow) {
    camera(hero.x, 1.61, hero.z, 8.82, 0.025, 1.17)
    area = -1
  } else camera(...view)
  sun.position.set(hero.x - 10, 19, hero.z + 9)
  sun.target.position.set(hero.x, 0, hero.z)
  // For the side shot, keep the tree that the rear-view culler normally fades.
  Object.assign(plaza.hero, { x: hero.x, z: shot === 1 ? 10.5 : hero.z })
  backdrop(0)
  renderer.render(scene, cam)
  return [
    renderer.domElement.toDataURL('image/jpeg', 0.973),
    [hero.x, hero.z, hero.vx, hero.physical.support.up].map((k) => k.toFixed(3)),
  ]
}
