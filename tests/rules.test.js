import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, modes, tau, dt } from '../src/rules.js'

test('pick up, carry, throw, splash, award sole survivor', () => {
  const m = new Match(0, 4),
    [a, b, c, d] = m.fighters
  Object.assign(a, { x: m.w - 2.8, z: 0 })
  Object.assign(b, { x: m.w - 1.7, z: 0 })
  c.out = d.out = true
  b.lives = 1
  m.step([{ grab: true }])
  assert.equal(b.by, a)
  assert(b.y < 0.1)
  for (let i = 0; i < 42; i++) m.step([{ grab: true }])
  assert(b.y > 1 && b.y < 1.65)
  m.step([{ x: 1, z: 0 }])
  assert(!b.by)
  for (let i = 0; i < 170; i++) m.step()
  assert(b.out)
  assert.deepEqual(m.result.winners, [0])
})
test('team soccer, shot through the red goal, reset and match point', () => {
  const m = new Match(1, 4)
  Object.assign(m.fighters[0], { x: 4.1, z: 0 })
  m.ball.x = 5.61
  m.step([{ hit: true, x: 1, z: 0 }])
  for (let i = 0; i < 150; i++) m.step()
  assert.deepEqual(m.score, [1, 0])
  assert.equal(m.ball.x, 0)
  m.score[0] = 2
  m.ball.x = m.w - 0.15
  m.step()
  assert.deepEqual(m.result.winners, [0, 1])
})
test('treasure is only awarded inside home circle', () => {
  const m = new Match(2, 4),
    p = m.fighters[0]
  Object.assign(p, { x: -1, z: 0 })
  m.step([{ grab: true }])
  assert(p.held)
  p.x = 6
  m.step([{ grab: true }])
  assert.deepEqual(m.score, [0, 0])
  p.x = -m.w + 1.8
  m.step([{ grab: true }])
  assert.deepEqual(m.score, [2, 0])
  assert(!p.held)
})
test('jump over the first opening in the bridge', () => {
  const m = new Match(3, 4),
    p = m.fighters[0]
  p.z = -7
  m.step([{ z: -1, x: 0, jump: true }])
  for (let i = 0; i < 76; i++) m.step([{ z: -1, x: 0 }])
  assert(p.z < -10 && p.on)
  assert(!m.events.some((ev) => ev.type === 'splash'))
  p.z = -66
  m.step()
  assert.deepEqual(m.result.winners, [0])
})
test('bomb transfers once per contact cooldown then eliminates holder', () => {
  const m = new Match(4, 4),
    [a, b, c] = m.fighters
  a.x = c.x
  a.z = c.z
  m.lock = 0
  m.step()
  assert.equal(m.bomb, 0)
  m.step()
  assert.equal(m.bomb, 0)
  m.clock = dt
  m.step()
  assert(a.out && !b.out)
})
test('infection propagates by contact and awards remaining healthy animals', () => {
  const m = new Match(5, 4),
    [a, b, c, d] = m.fighters
  b.x = d.x
  b.z = d.z
  m.step()
  assert(b.infected && !a.infected)
  m.t = 32
  m.step()
  assert.deepEqual(m.result.winners, [0, 2])
})
test('kart race requires driving three laps, with boosts', () => {
  const m = new Match(6, 4),
    p = m.fighters[0]
  m.step([{ hit: true, z: -1 }])
  assert(p.turbo === 0 && p.boost > 0)
  for (let i = 0; i < 2000 && !m.result; i++) m.step([{ z: -1 }])
  assert(p.progress >= tau * 3)
  assert.deepEqual(m.result.winners, [0])
})
test('fishing requires separate taps, early tap misses, bite scores', () => {
  const m = new Match(7, 4),
    p = m.fighters[0]
  m.step([{ tap: true }])
  m.step([{ tap: true }])
  assert.equal(p.hook, 'miss')
  for (let n = 0; n < 100; n++) m.step()
  m.step([{ tap: true }])
  for (let n = 0; n < 360 && p.hook !== 'bite'; n++) m.step()
  assert.equal(p.hook, 'bite')
  m.step([{ tap: true }])
  assert.equal(p.points, p.rare ? 2 : 1)
})
test('co-op can repel a crab and lose a slice to a different crab', () => {
  const m = new Match(8, 4),
    p = m.fighters[0]
  m.spawnAt = 5
  m.crabs.push({ x: p.x, z: p.z, hp: 1, delay: 0, a: 0 }, { x: 0.1, z: 0.2, hp: 1, delay: 0, a: 0 })
  m.step([{ hit: true }])
  assert.equal(m.crabs.length, 1)
  for (let i = 0; i < 23; i++) m.step()
  assert.equal(m.crabs.length, 0)
  assert.equal(m.health, 5)
})
test('bots can finish every mode with finite coordinates', () => {
  for (const idx of modes.keys()) {
    const m = new Match(idx, 0)
    for (let i = 0; i < 9000 && !m.result; i++) m.step()
    assert(m.result, m.id)
    assert(
      m.fighters.every((f) => Number.isFinite(f.x + f.y + f.z)),
      m.id
    )
  }
})
test('spare life returns a fighter to the shrinking raft just once', () => {
  const m = new Match(0, 4),
    p = m.fighters[0]
  for (let i of [1, 0]) {
    p.x = 10
    p.y = -0.99
    m.step()
    assert.equal(p.lives, i)
    assert.equal(p.out, i === 0)
  }
})
test('inflatable hammer improves knockback and expires', () => {
  const m = new Match(0, 4),
    [p, q] = m.fighters
  Object.assign(p, { x: 0, z: 0 })
  Object.assign(q, { x: 2.27, z: 0 })
  m.t = 4
  m.step()
  assert(p.hammer)
  m.step([{ hit: true }])
  assert(!q.hit && p.windup.hammer)
  for (let i = 0; i < 23; i++) m.step()
  assert(q.vx > 9 && q.heavy && q.tumble)
  for (let i = 0; i < 570; i++) m.step()
  assert(!p.hammer)
})
test('All nine venues have different dimensions and active mechanics', () => {
  const games = modes.map((m, i) => new Match(i, 4))
  assert.equal(new Set(games.map((g) => g.w + ',' + g.d)).size, 9)
  for (let m of games) assert(m.w * m.d > 36, m.id)
  const [raft, soccer, gems, run, bomb, lab, kart, fish, sweet] = games
  const trigger = (m) => {
    const f = m.fighters[0]
    Object.assign(f, { x: m.pads[0].x, z: m.pads[0].z })
    m.step()
    return f
  }
  const a = raft.fighters[0]
  Object.assign(a, { x: 4.1, z: 0 })
  raft.t = 7
  raft.step()
  assert(a.vx > 3)
  assert(trigger(run).surge > 0.5)
  bomb.t = 5.22
  assert(trigger(bomb).vy > 7)
  const shielded = trigger(lab)
  assert(shielded.shield > 2.9)
  Object.assign(lab.fighters[3], { x: shielded.x, z: shielded.z })
  lab.step()
  assert(!shielded.infected)
  assert(lab.pads[0].cool > 0)
  sweet.health = 4
  trigger(sweet)
  assert.equal(sweet.health, 5)
  sweet.step()
  assert.equal(sweet.health, 5)
  const racer = kart.fighters[0]
  Object.assign(kart.fighters[1], { lane: racer.lane, progress: 0.26 })
  racer.turbo = 0
  kart.step()
  assert(racer.draft && racer.turbo > dt / 3)
  Object.assign(fish.fighters[0], { hook: 'bite', rare: true, wait: 0.8 })
  fish.step([{ tap: true }])
  assert.equal(fish.fighters[0].points, 2)
})
test('A jump clears the magma vent and shield protection expires', () => {
  const hot = new Match(4, 4)
  hot.t = 5.49
  const p = hot.fighters[0]
  Object.assign(p, { x: hot.pads[0].x, z: 0 })
  hot.step([{ jump: true }])
  assert(p.vy > 9 && !p.stun)
  const m = new Match(5, 4),
    f = m.fighters[0]
  f.shield = 0.043
  for (let j = 0; j < 8; j++) m.step()
  assert.equal(f.shield, 0)
  const enemy = m.fighters[3]
  Object.assign(enemy, { x: f.x, z: f.z })
  m.step()
  assert(f.infected)
})
