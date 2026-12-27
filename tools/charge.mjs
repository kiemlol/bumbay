import { harness } from './headless.mjs'
const { physics, Match, dt } = await harness(process.argv[2])
const game = new Match(0, 4)
const [p, v, c, d] = game.fighters
c.out = d.out = true
Object.assign(p, { x: -3.52, z: 0, a: Math.PI / 2 })
Object.assign(v, { x: 2.94, z: 0, a: -Math.PI / 2 })
for (let i = -45; i < 432; i++) {
  let x = i >= 21 && i < 60 ? 1 : 0
  game.step([
    { x, dash: i === 21 },
    { x: -x, dash: i === 21 },
  ])
  physics.step(game, [3, 0, 1, 2])
  const b = p.physical,
    rt = b.bodies.Tummy
  if (i >= 37 && (i < 46 || i % 12 === 0 || p.contacts.length))
    console.log(
      i,
      p.tumble?.phase || '-',
      p.contacts.map((c) => c.type + Math.round(c.strength)),
      ...[
        p.x,
        p.y,
        p.vx,
        p.vy,
        rt.p.y,
        b.momentum.y,
        b.support.up,
        b.support.speed,
        b.support.spin,
        b.drive?.reboundTime ?? 0,
      ].map((x) => +x.toFixed(2))
    )
}
physics.clear()
