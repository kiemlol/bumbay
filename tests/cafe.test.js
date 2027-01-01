import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Plaza } from '../src/plaza.js'
import { cafePlace, cafePad } from '../src/town.js'
import { dt } from '../src/rules.js'
import { decodeTown } from '../src/scenery.js'
import { accepts, beats, points, face, deck, combination, suggestion, games } from '../src/cafe/cards.js'
import { tables, tick, act, snapshot, visitor } from '../src/cafe/room.js'
import { layout, collide, route, dist } from '../src/cafe/plan.js'
import { localCafe } from '../server/local.js'
import { handle } from '../server/cafe.js'

const guests = Array.from({ length: 10 }, (_, n) => visitor(String(n + 1).padStart(6, '0'), { pet: n }))
const [a, b, c] = guests
function prepare(game, n = 2) {
  const room = tables()
  act(room, a, { type: 'sit', table: 2 }, 1)
  act(room, a, { type: 'create', game, stake: 20 }, 2)
  for (const me of guests.slice(1, n)) act(room, me, { type: 'join', table: 2, game, stake: 20 }, 3)
  return room
}
test('Glass doors use the existing countdown, side entrance and street exit', () => {
  const plaza = new Plaza()
  plaza.explore(cafePlace)
  let result = -1
  for (let i = 0; i < 2200 && result < 0; i++) result = plaza.step({}, dt)
  assert.equal(result, cafePad)
  assert.equal(plaza.door.open, 1)
  assert(plaza.hero.x > 66)
  plaza.leaveHall(cafePad)
  for (let i = 0; i < 260; i++) plaza.step({}, dt)
  assert.equal(plaza.door, null)
  assert(plaza.hero.x < 63)
  assert.equal(plaza.near, -1)
})
test('Both casino floors have complete fixtures and eight clear routes to the exit and elevator', () => {
  const lib = decodeTown(readFileSync('public/cafe.bin'))
  for (const key of [
    'Floor',
    'Ceiling',
    'Pendant',
    'Left',
    'Right',
    'Front',
    'LiftL',
    'LiftR',
    'LeafL',
    'LeafR',
    'Bar',
    'Chair',
    'Table',
  ]) {
    for (const name of ['May' + key, 'Vip' + key]) {
      const g = lib[name]
      assert(g.index.count > 120, name)
      assert(g.attributes.uv && g.attributes.fixture, name)
    }
  }
  assert.equal(layout.length, 8)
  const palace = decodeTown(readFileSync('public/palace.bin')).Palace
  assert(palace.attributes.fixture.array.some((v) => v === 1))
  assert(lib.VipPendant.index.count > lib.MayPendant.index.count)
  const lift = { x: 0, z: -10.89 }
  const exit = { x: 0, z: 12.5 }
  for (const p of layout) {
    for (const q of layout) if (p !== q) assert(dist(p, q) >= 11)
    const visit = route(exit, p, true)
    assert(visit.length > 0)
    assert(dist(visit.at(-1), p) < 5.46)
    for (const q of [...visit, ...route(visit.at(-1), exit)]) assert.deepEqual(collide({ ...q }), q)
    assert.deepEqual(route(visit.at(-1), exit).at(-1), exit)
    const toLift = route(visit.at(-1), lift)
    assert.deepEqual(toLift.at(-1), lift)
    for (const q of toLift) assert.deepEqual(collide({ ...q }), q)
    assert(dist(route(lift, p, true).at(-1), p) < 5.46)
  }
})
test('A seat reserves one specific table. No matching, game changes or starts by a guest', () => {
  const room = tables()
  act(room, a, { type: 'sit', table: 7 }, 0)
  assert.throws(() => act(room, b, { type: 'sit', table: 7 }, 0))
  assert.throws(() => act(room, b, { type: 'join', table: 7 }, 0))
  assert.throws(() => act(room, a, { type: 'create', game: 'xi', stake: 999 }, 0))
  act(room, a, { type: 'create', game: 'xi', stake: 10 }, 1)
  assert.throws(() => act(room, a, { type: 'start' }, 2))
  assert.throws(() => act(room, b, { type: 'join', table: 7, game: 'uno', stake: 10 }, 2))
  assert.throws(() => act(room, b, { type: 'join', table: 7, game: 'xi', stake: 5 }, 2))
  act(room, b, { type: 'join', table: 7, game: 'xi', stake: 10 }, 2)
  assert.throws(() => act(room, b, { type: 'start' }, 3))
  assert.throws(() => act(room, b, { type: 'create', game: 'tien', stake: 10 }, 3))
  assert.throws(() => act(room, b, { type: 'sit', table: 1 }, 3))
  act(room, a, { type: 'leave' }, 4)
  assert.equal(room[7].host, b.id)
  act(room, b, { type: 'leave' }, 5)
  assert.deepEqual(room, tables())
})
test('A visitor sees the game and gestures, never the hands. A late seat gets cards on the next deal', () => {
  const room = prepare('uno')
  const t = room[2]
  act(room, a, { type: 'start' }, 4)
  const before = snapshot(room, [a, b, c], c.id, 5).tables[2]
  assert(!('deck' in before))
  assert(before.seats.every((p) => p.count === 6 && !('hand' in p)))
  act(room, c, { type: 'join', table: 2, game: 'uno', stake: 20 }, 5)
  const late = t.seats.find((p) => p.id === c.id)
  assert(late.wait && !late.hand.length)
  act(room, c, { type: 'wave', icon: 'flower' }, 6)
  assert.equal(snapshot(room, [a, b, c], b.id, 6).tables[2].wave.id, c.id)
  assert.throws(() => act(room, c, { type: 'draw', stamp: t.stamp }, 5))
  const cmd = { type: 'draw', stamp: t.stamp }
  act(room, a, cmd, 6)
  assert.throws(() => act(room, a, cmd, 6))
  assert.equal(t.turn, b.id)
  act(room, b, { type: 'leave' }, 7)
  assert.equal(t.phase, 'end')
  assert.equal(t.seats[0].coins, 520)
  assert.equal(late.coins, 500)
  act(room, a, { type: 'start' }, 8)
  assert(!late.wait && late.hand.length === 6)
})
test('Uno chains repeated cards, shock, invisibility, stacked draws, reversal and chosen colors', () => {
  const room = prepare('uno')
  const t = room[2]
  act(room, a, { type: 'start' }, 3)
  const [p, q] = t.seats
  t.pile = [1]
  t.hue = 0
  p.hand = [21, 48, 19, 46, 108, 7]
  q.hand = [77, 73, 112, 25, 3]
  const put = (me, cards, hue) => act(room, me, { type: 'play', cards, hue, stamp: t.stamp }, 4)
  assert.throws(() => put(a, [21, 21]))
  put(a, [21, 48])
  assert.equal(t.shock, 6)
  put(b, [77])
  assert.equal(t.event.kind, 'cloak')
  act(room, a, { type: 'draw', stamp: t.stamp }, 5)
  assert.equal(t.event.amount, 6)
  put(b, [73])
  put(a, [19, 46])
  assert.equal(t.debt, 6)
  assert.throws(() => put(b, [112]))
  put(b, [112], 1)
  assert.equal(t.debt, 10)
  act(room, a, { type: 'draw', stamp: t.stamp }, 7)
  assert.equal(t.event.amount, 10)
  t.hue = 0
  put(b, [25])
  assert.equal(t.turn, b.id)
  assert.equal(t.event.message, 'UNO!')
  assert(accepts(t, [3]))
  assert.equal(face(115, 'uno').value, '+4')
})
test('Vietnamese combinations, ordering, ties, blackjack and multiple ace readings', () => {
  assert.equal(combination([0, 4, 11]).kind, 'Sảnh')
  assert.equal(combination([40, 44, 51]), null)
  assert(!beats([5], [4], 4))
  assert(beats([0, 1, 4, 5, 8, 9], [51]))
  assert(!beats([0, 1, 4, 5, 8, 9], [50, 51]))
  assert(beats([8, 9, 10, 11], [50, 51]))
  assert(beats([0, 1, 4, 5, 8, 9, 12, 13], [36, 37, 38, 39]))
  assert.deepEqual(suggestion([0, 4, 8, 10, 11], [1, 5, 9]), [0, 4, 10])
  assert.equal(points([44, 45]).label, 'Xì bàng')
  assert.equal(points([44, 31]).label, 'Xì dách')
  assert.equal(points([48, 44, 28]).best, 13)
  assert.equal(points([0, 1, 2, 3, 48]).label, 'Ngũ linh')
  assert.equal(points([32, 36, 49]).power, 0)
})
test('Xi dach forces 16 to stand, dealer plays last, reveals at settlement and rotates', () => {
  const room = prepare('xi', 3),
    t = room[2]
  act(room, a, { type: 'start' }, 3)
  t.phase = 'play'
  t.turn = c.id
  t.dealer = a.id
  for (const p of t.seats) {
    p.done = false
    p.coins = p === t.seats[0] ? 460 : 480
  }
  t.pot = 80
  t.seats[0].hand = [28, 16]
  t.seats[1].hand = [29, 48]
  t.seats[2].hand = [30, 20]
  t.deck = [0, 4]
  const cmd = (q, type) => act(room, q, { type, stamp: t.stamp }, 5)
  assert.throws(() => cmd(c, 'pass'))
  cmd(c, 'draw')
  cmd(c, 'pass')
  assert.equal(t.turn, b.id)
  cmd(b, 'pass')
  cmd(a, 'pass')
  assert.equal(t.phase, 'end')
  assert.deepEqual(
    t.seats.map((p) => p.coins),
    [500, 480, 520]
  )
  assert(t.result.lines.every((p) => p.cards.length >= 2))
  act(room, a, { type: 'start' }, 9)
  assert.equal(t.dealer, c.id)
})
test('Concurrent final seat is claimed once, expired seats play on and leave at settlement', async () => {
  const db = localCafe()
  const send = (n, type, now = 0) =>
    handle(
      db,
      { token: n.toString(16).padStart(48, '0'), pose: { pet: n }, type, table: 1, game: 'tien', stake: 50 },
      now
    )
  await send(1, 'sit')
  await send(1, 'create')
  await send(2, 'join')
  await send(3, 'join')
  const results = await Promise.all([4, 5].map((n) => send(n, 'join')))
  assert.equal(results.filter((r) => r.error).length, 1)
  const playing = await send(1, 'start')
  const t = playing.tables[1]
  assert.equal(t.seats.length, 4)
  assert.equal(t.seats.filter((p) => p.hand).length, 1)
  assert.equal(t.opening, 0)
  let automated = (await send(7, 'sync', 45500)).tables[1]
  assert(automated.seats.every((p) => p.away && !p.bot))
  for (let n = 0; n < 300 && automated; n++)
    automated = (await send(7, 'sync', automated.until + 1)).tables[1]
  assert.equal(automated, null)
  db.close()
})
test('Automated tables resolve each game through legal moves, including expiry and turn skipping', () => {
  for (const game of Object.keys(games)) {
    for (let j = 0; j < 18; j++) {
      const count = 2 + (j % (games[game].max - 1))
      const room = prepare(game, count),
        t = room[2]
      act(room, a, { type: 'start' }, 4)
      for (const person of t.seats) person.bot = true
      for (let turn = 0; turn < 600 && t.phase === 'play'; turn++) {
        const all = [...t.deck, ...t.pile, ...t.seats.flatMap((p) => p.hand)]
        assert.equal(new Set(all).size, all.length)
        if (game === 'uno') assert.equal(all.length, deck(game).length)
        tick(room, guests, t.until + 1)
      }
      assert.equal(t.phase, 'end', game)
      assert.equal(
        t.seats.reduce((n, p) => n + p.coins, 0),
        500 * count
      )
    }
  }
})
test('An open trick survives a disconnect, including a passed player and the return of the lead', () => {
  const room = prepare('tien', 4),
    t = room[2]
  act(room, a, { type: 'start' }, 1)
  const [leader, second, third] = t.seats
  t.pile = [0]
  t.opening = null
  t.lead = leader.id
  t.turn = third.id
  second.passed = true
  act(room, third, { type: 'leave' }, 3)
  assert.equal(t.turn, t.seats.at(-1).id)
  act(room, t.seats.at(-1), { type: 'pass', stamp: t.stamp }, 4)
  assert.equal(t.turn, leader.id)
  assert.deepEqual(t.pile, [])
  assert(!second.passed)
})
test('A paid table permits no stake changes after it opens and preserves the held seat after host handover', () => {
  const room = prepare('xi', 2),
    t = room[2]
  act(room, a, { type: 'start' }, 10)
  if (t.phase === 'end') act(room, a, { type: 'start' }, 11)
  act(room, c, { type: 'join', table: 2, game: 'xi', stake: 20 }, 12)
  assert.throws(() => act(room, a, { type: 'create', stake: 50, game: 'xi' }, 13))
  act(room, a, { type: 'leave' }, 14)
  assert.equal(t.host, t.seats.find((q) => !q.bot).id)
  assert.equal(t.phase, 'end')
  assert.equal(t.seats.find((q) => q.id === c.id).coins, 500)
  act(
    room,
    t.seats.find((q) => q.id === t.host),
    { type: 'start' },
    15
  )
  assert.equal(t.seats.find((q) => q.id === c.id).hand.length, 2)
})
test('Reverse-direction multiple skip cards still land on a real seat', () => {
  const room = prepare('uno'),
    t = room[2]
  act(room, a, { type: 'start' }, 4)
  t.seats[0].hand = [23, 24, 50, 51, 77, 78, 5]
  t.direction = -1
  t.hue = 0
  act(room, a, { type: 'play', cards: [23, 24, 50, 51, 77, 78], stamp: t.stamp }, 5)
  assert.equal(t.turn, b.id)
})

test('Two floors isolate visitors, seats, commands, bots and cards at the same table index', async () => {
  const db = localCafe()
  const send = (n, floor, type, game = 'xi') =>
    handle(
      db,
      { token: String(n).padStart(48, '0'), pose: { pet: n }, floor, type, table: 0, game, stake: 10 },
      1000
    )
  await send(1, 1, 'sit')
  await send(1, 1, 'create')
  await send(1, 1, 'bot')
  await send(1, 1, 'start')
  const vip = await send(2, 2, 'sync')
  assert.equal(vip.tables[0], null)
  assert.equal(vip.visitors.length, 1)
  await send(2, 2, 'sit')
  assert.equal((await send(2, 2, 'create', 'tien')).tables[0].game, 'tien')
  const common = await send(1, 1, 'sync')
  assert.equal(common.visitors.length, 1)
  assert.equal(common.tables[0].game, 'xi')
  assert.equal(common.tables[0].seats.length, 2)
  await send(1, 1, 'quit')
  assert.equal((await send(3, 2, 'sync')).tables[0].game, 'tien')
})

test('A substitute uses the original hand, stake and clock and returns the seat mid-turn', () => {
  const room = prepare('cats')
  const t = room[2]
  act(room, a, { type: 'start' }, 50)
  const host = t.seats[0]
  host.hand = [84]
  t.deck = [12, 24, 96]
  const stamp = t.stamp,
    until = t.until,
    pot = t.pot
  tick(room, [b], 100)
  assert(host.away && !host.bot)
  assert.equal(t.autoAt, 1350)
  tick(room, [a, b], 500)
  assert.equal(host.away, undefined)
  assert.equal(t.autoAt, undefined)
  assert.equal(t.until, until)
  assert.equal(t.stamp, stamp)
  assert.equal(t.pot, pot)
  tick(room, [b], 600)
  tick(room, [b], 1850)
  assert.equal(t.stage, 'fuse')
  tick(room, [b], t.autoAt)
  assert.equal(t.stage, 'bury')
  assert.equal(t.until - t.event.at, 5000)
  const due = t.until
  tick(room, [a, b], due - 100)
  assert(!host.away)
  assert.equal(t.until, due)
  assert.deepEqual(host.hand, [])
  tick(room, [a, b], due)
  assert.equal(t.turn, b.id)
  assert.equal(t.deck.filter((c) => c === 96).length, 1)
})

test('An absent host gets paid before leaving and cannot be dealt into the next round', () => {
  const room = prepare('uno', 3)
  const t = room[2]
  act(room, a, { type: 'start' }, 60)
  t.seats[0].hand = [0]
  t.pile = [1]
  t.hue = 0
  tick(room, [b, c], 70)
  tick(room, [b, c], t.autoAt)
  assert.equal(t.phase, 'end')
  assert.equal(t.host, c.id)
  assert.equal(t.seats.length, 2)
  assert.equal(t.result.lines.find((line) => line.id === a.id).delta, 40)
  tick(room, [a, b, c], 3000)
  act(room, c, { type: 'start' }, 3001)
  assert(!t.seats.some((p) => p.id === a.id))
})
test('Every game continues with absent players, including when no one is watching', () => {
  for (const game of Object.keys(games)) {
    const room = prepare(game, 3)
    const t = room[2]
    act(room, a, { type: 'start' }, 5)
    if (t.phase === 'end') continue
    tick(room, [], 10)
    for (let j = 0; j < 900 && room[2]; j++) tick(room, [], (t.autoAt ?? t.until) + 1)
    assert.equal(t.phase, 'end', game)
    assert.equal(room[2], null, game)
  }
})
