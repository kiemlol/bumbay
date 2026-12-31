import test from 'node:test'
import assert from 'node:assert/strict'
import { act, tables, visitor, tick, snapshot } from '../src/cafe/room.js'
import { mustChallenge, survivors } from '../src/cafe/survival.js'
import { catFace, face, deck, games } from '../src/cafe/cards.js'
import { handle } from '../server/cafe.js'
import { localCafe } from '../server/local.js'

function table(game, n = 2) {
  let time = 100
  const room = tables()
  const [host, ...friends] = Array.from({ length: n }, (_, i) =>
    visitor(String(i + 1).padStart(6, '0'), { pet: i })
  )
  act(room, host, { type: 'sit', table: 0 }, ++time)
  act(room, host, { type: 'create', game, stake: 10 }, ++time)
  for (const q of friends) act(room, q, { type: 'join', game, stake: 10, table: 0 }, ++time)
  act(room, host, { type: 'start' }, ++time)
  const t = room[0]
  function doMove(type, arg = {}, p = t.seats.find((q) => q.id === t.turn)) {
    act(room, p, { type, stamp: t.stamp, ...arg }, ++time)
  }
  const view = (id = 'watch') => snapshot(room, [], id, time).tables[0]
  return {
    t,
    room,
    view,
    doMove,
    play: (c, target) => doMove('play', { cards: [c], target: target?.id }),
    expire() {
      tick(room, t.seats, (time = t.until + 1))
    },
  }
}

test('Five cards in hand, correct distributions and safe initial deal for each table size', () => {
  assert.deepEqual(
    deck('bluff').reduce((m, c) => {
      const k = face(c, 'bluff').key
      m[k] = (m[k] || 0) + 1
      return m
    }, {}),
    { moon: 6, sun: 6, star: 6, wild: 2 }
  )
  for (const game of ['bluff', 'cats']) {
    for (let n = 2; n <= games[game].max; n++) {
      const { t, view } = table(game, n)
      const cards = [...t.deck, ...t.seats.flatMap((p) => p.hand)]
      assert.deepEqual(new Set(cards), new Set(deck(game, n)))
      assert.equal(new Set(cards).size, cards.length)
      for (const p of t.seats) {
        assert.equal(p.hand.length, 5)
        if (game === 'cats') {
          const faces = p.hand.map((c) => catFace(c).key)
          assert(!faces.includes('bomb'))
          assert.equal(faces.filter((k) => k === 'defuse').length, 1)
          assert.equal(view().bombs, n - 1)
          assert.equal(view().stock, 6 * n)
        }
      }
    }
  }
})

test('A claim exposes only backs to all clients, then the last packet turns over, including wilds', () => {
  const { t, view, doMove } = table('bluff', 3)
  const [a, b, c] = t.seats
  t.theme = 0
  a.hand = [6, 4, 18, 7]
  b.hand = [0, 1, 19, 5]
  const stamp = t.stamp
  for (const cards of [[], [6, 6], [6, 4, 18, 7], [21], ['4']]) {
    assert.throws(() => doMove('play', { cards }))
    assert.equal(t.stamp, stamp)
  }
  assert.throws(() => doMove('challenge'))
  doMove('play', { cards: [6, 18] })
  for (const id of [a.id, b.id, 'guest']) {
    const s = view(id)
    assert.deepEqual(s.pile, [-1, -1])
    assert.deepEqual(s.event.cards, [-1, -1])
    assert(!('deck' in s))
    assert(s.seats.every((p) => p.id === id || !('hand' in p)))
  }
  assert.throws(() => doMove('challenge', { stamp }))
  doMove('play', { cards: [1, 19, 0] })
  doMove('challenge')
  assert.equal(t.turn, c.id)
  assert.deepEqual(view().pile, [1, 19, 0])
  assert.equal(view().stage, 'wire')
  assert.throws(() => doMove('play', { cards: [c.hand[0]] }))
  for (const wire of [-1, 5, 2.4, '2']) assert.throws(() => doMove('cut', { wire }))
})

test('Forced final challenge, failed bluff, cut wires, last survivor and rematch reset', () => {
  const { t, view, doMove, play } = table('bluff')
  const [a, b] = t.seats
  t.theme = 0
  a.hand = [6]
  a.cut = [0, 1, 2, 3]
  play(6)
  assert(mustChallenge(view(b.id)))
  assert.throws(() => play(b.hand[0]))
  doMove('challenge')
  assert.equal(t.turn, a.id)
  assert.throws(() => doMove('cut', { wire: 1 }))
  doMove('cut', { wire: 4 })
  assert.equal(t.phase, 'end')
  assert.equal(t.event.kind, 'boom')
  assert.equal(b.coins, 510)
  assert.equal(a.coins, 490)
  doMove('start', {}, a)
  assert(t.seats.every((p) => p.cut.length === 0 && !p.out && p.hand.length === 5))
  assert.equal(t.turn, b.id)
})

test('Safe cuts remain spent on the next deal and waiting seats never take a turn', (ctx) => {
  const { t, doMove, expire, play } = table('bluff')
  const [a, b] = t.seats
  const guest = visitor('100001', { pet: 4 })
  doMove('join', { game: 'bluff', table: 0, stake: 10 }, guest)
  t.theme = 0
  a.hand = [19]
  play(19)
  doMove('challenge')
  ctx.mock.method(Math, 'random', () => 0.9)
  doMove('cut', { wire: 0 })
  assert.equal(t.stage, 'pause')
  assert.throws(() => doMove('redeal'))
  expire()
  assert.deepEqual(b.cut, [0])
  assert.equal(t.pot, 20)
  assert.equal(t.turn, b.id)
  assert(t.seats.find((p) => p.id === guest.id).wait)
  assert.equal(t.seats.find((p) => p.id === guest.id).hand.length, 0)
  assert(survivors(t).every((p) => p.hand.length === 5))
})

test('Stacked pans, skip and reverse pass the exact remaining debt, one draw at a time', () => {
  const { t, play, doMove } = table('cats', 3)
  const [a, b, c] = t.seats
  a.hand = [0]
  b.hand = [1]
  c.hand = [12, 24]
  t.deck = [96, 97, 2, 3, 4]
  play(0)
  play(1)
  assert.equal(t.turn, c.id)
  assert.equal(t.debt, 4)
  play(12)
  assert.equal(t.debt, 3)
  play(24)
  assert.equal(t.direction, -1)
  assert.equal(t.turn, b.id)
  for (let i = 0; i < 3; i++) {
    assert.equal(t.turn, b.id)
    doMove('draw')
    assert.equal(t.debt, 2 - i)
  }
  assert.equal(t.turn, a.id)
  assert.deepEqual(b.hand, [2, 3, 4])
  doMove('draw')
  assert(a.out)
  assert.equal(t.turn, c.id)
  doMove('draw')
  assert.equal(t.phase, 'end')
  assert.equal(b.coins, 520)
  assert.equal(t.pot, 0)
})

test('Peek is private, defuse consumes exactly one shield, burial stays secret and survives timeout', () => {
  const { t, view, play, expire, doMove } = table('cats')
  const [a, b] = t.seats
  t.deck = [0, 3, 24, 96]
  a.hand = [48, 84]
  b.hand = [85]
  assert.throws(() => play(84))
  play(48)
  assert.deepEqual(view(a.id).peek, [96, 24, 3])
  for (const id of ['other', b.id]) assert(!('peek' in view(id)))
  doMove('draw')
  assert.equal(t.stage, 'bury')
  assert.equal(t.turn, a.id)
  assert.equal(a.hand.length, 0)
  assert(!('peek' in view(a.id)))
  assert(!('loose' in view()))
  assert.throws(() => doMove('draw'))
  for (const position of [-1, 5, null, '1', 1.1]) assert.throws(() => doMove('bury', { position }))
  doMove('bury', { position: 1 })
  assert.equal(t.turn, b.id)
  assert.equal(t.deck.at(-1), 96)
  assert(!('position' in view().event))
  doMove('draw')
  expire()
  assert.equal(t.stage, 'play')
  assert.equal(t.turn, a.id)
  assert.equal(view().bombs, 1)
  assert.equal(view().stock, 4)
})

test('Steal and trade validate targets before consuming the action, shuffle preserves the deck', () => {
  const { t, doMove, play, view } = table('cats', 3)
  const [a, b, c] = t.seats
  a.hand = [36, 60, 72]
  b.hand = [84]
  c.hand = []
  const stored = t.deck.slice()
  for (const q of [a, null, c]) assert.throws(() => play(60, q))
  assert.throws(() => doMove('play', { cards: [36, 60] }))
  assert.deepEqual(a.hand, [36, 60, 72])
  play(36)
  assert.deepEqual(new Set(t.deck), new Set(stored))
  play(60, b)
  assert.deepEqual(b.hand, [])
  assert.deepEqual(a.hand, [72, 84])
  assert.deepEqual(view(b.id).event.cards, [60])
  c.hand = [4, 5, 6]
  play(72, c)
  assert.deepEqual(a.hand, [4, 5, 6])
  assert.deepEqual(c.hand, [84])
})

test('Leaving during a private choice preserves turns and exactly one fewer bomb than players', () => {
  for (const leaves of [0, 1]) {
    const { t, doMove, expire, view } = table('cats', 4)
    const [a, b] = t.seats
    a.hand = [84]
    t.deck = [96, 97, 98]
    doMove('draw')
    doMove('leave', {}, t.seats[leaves])
    if (leaves === 1) expire()
    assert.equal(t.stage, 'play')
    assert.equal(view().bombs, 2)
    assert.equal(t.turn, leaves === 0 ? b.id : t.seats[1].id)
  }
  const { t, doMove, play } = table('bluff', 3)
  const [a, b] = t.seats
  play(a.hand[0])
  doMove('leave', {}, a)
  assert.equal(t.turn, b.id)
  assert.deepEqual(t.pile, [])
  assert.throws(() => doMove('challenge'))
})

test('SQLite sync separates both floors, observers and out-of-turn commands', async () => {
  const db = localCafe()
  let now = 10
  const send = (n, floor, type, extra = {}) =>
    handle(
      db,
      {
        type,
        token: String(n).padStart(48, '0'),
        floor,
        pose: { pet: n },
        table: 0,
        game: floor === 1 ? 'bluff' : 'cats',
        stake: 5,
        ...extra,
      },
      ++now
    )
  for (const f of [1, 2]) {
    await send(1, f, 'sit')
    await send(1, f, 'create')
    await send(2, f, 'join')
    const t = (await send(1, f, 'start')).tables[0]
    const stamp = t.stamp
    const move = { stamp, cards: [t.seats[0].hand[0]] }
    const action = f === 1 ? 'play' : 'draw'
    assert((await send(2, f, action, move)).error)
    assert(!(await send(1, f, action, move)).error)
    assert((await send(1, f, action, move)).error)
    const visible = (await send(3, f, 'sync')).tables[0]
    assert(visible.seats.every((p) => !('hand' in p)))
    assert(!('deck' in visible))
    if (f === 1) assert.deepEqual(visible.pile, [-1])
  }
  db.close()
})
