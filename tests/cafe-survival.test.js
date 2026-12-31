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
          assert.equal(view().stock, 5 * n + 3)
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
  const { t, view, doMove, play, expire, room } = table('bluff')
  const [a, b] = t.seats
  t.theme = 0
  a.hand = [6]
  a.cut = [0, 1]
  a.liveWire = 2
  assert(!view().seats.some((s) => 'liveWire' in s))
  play(6)
  assert(mustChallenge(view(b.id)))
  assert.throws(() => play(b.hand[0]))
  doMove('challenge')
  assert.equal(t.turn, a.id)
  assert.throws(() => doMove('cut', { wire: 1 }))
  assert.throws(() => act(room, a, { type: 'cut', wire: 2, stamp: t.stamp }, t.event.at + 100))
  assert.throws(() => doMove('cut', { wire: 2 }))
  expire()
  assert.equal(t.stage, 'pause')
  expire()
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
  b.liveWire = 2
  assert.throws(() => doMove('cut', { wire: 0 }))
  ctx.mock.method(Math, 'random', () => 0.23)
  expire()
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

test('Server alone chooses the cut, sampling uniformly among intact leads', (ctx) => {
  for (const cut of [[], [0], [1], [2], [1, 2]]) {
    const available = [0, 1, 2].filter((i) => !cut.includes(i))
    for (const [i, expected] of available.entries()) {
      for (const live of available) {
        const { t, room, play, doMove, view, expire } = table('bluff')
        const [a, b] = t.seats
        t.theme = 0
        a.hand = [6]
        a.liveWire = live
        a.cut = [...cut]
        play(6)
        doMove('challenge')
        assert.equal(t.turn, a.id)
        assert.throws(() => doMove('cut', { wire: expected }))
        const before = view(b.id)
        assert(!JSON.stringify(before).includes('liveWire'))
        tick(room, t.seats, t.until - 1)
        assert.equal(t.stage, 'wire')
        const dice = ctx.mock.method(Math, 'random', () => (i + 0.5) / available.length)
        expire()
        dice.mock.restore()
        assert.equal(t.event.wire, expected)
        assert.equal(t.event.kind, expected === live ? 'boom' : 'safe')
        assert.equal(t.stage, 'pause')
        assert.deepEqual(a.cut, [...cut, expected])
      }
    }
  }
})

test('Pan designates the next player, even across seats or yourself, then one draw ends it', () => {
  const { t, play, doMove } = table('cats', 4)
  const [a, b, c, d] = t.seats
  a.hand = [0]
  b.hand = [12]
  c.hand = [24]
  d.hand = [1]
  t.deck = [96, 97, 98, 2]
  assert.throws(() => play(0))
  play(0, d)
  assert.equal(t.turn, d.id)
  assert.deepEqual(t.pan, { id: a.id, target: d.id, at: t.event.at })
  play(1, d)
  assert.equal(t.turn, d.id)
  const hit = structuredClone(t.pan)
  doMove('draw')
  assert.deepEqual(t.pan, hit)
  assert.deepEqual(d.hand, [2])
  assert.equal(t.turn, a.id)
  a.hand = [13]
  play(13)
  play(12)
  play(24)
  assert.equal(t.direction, -1)
  assert.equal(t.turn, b.id)
  assert.equal(t.deck.length, 3)
})

test('Peek and oracle are private, bottom draw can trigger a timed fuse, no public reinsertion index', () => {
  const { t, view, play, expire, doMove } = table('cats')
  const [a, b] = t.seats
  t.deck = [96, 3, 24, 4]
  a.hand = [48, 84, 108, 120]
  b.hand = [85]
  assert.throws(() => play(84))
  play(48)
  assert.deepEqual(view(a.id).peek, [4, 24, 3])
  for (const id of ['other', b.id]) assert(!('peek' in view(id)))
  play(108)
  assert.equal(view(a.id).oracle, 4)
  for (const id of ['other', b.id]) assert(!('oracle' in view(id)))
  play(120)
  assert.equal(t.stage, 'fuse')
  assert.equal(t.turn, a.id)
  assert.equal(a.hand.length, 1)
  assert(!('oracle' in view(a.id)))
  assert(!('loose' in view()))
  assert.throws(() => doMove('draw'))
  assert.throws(() => doMove('explode'))
  doMove('defuse')
  assert.equal(t.stage, 'pause')
  assert.equal(a.hand.length, 0)
  assert(!('position' in view().event))
  expire()
  assert.equal(t.turn, b.id)
  assert.equal(view().bombs, 1)
  assert.equal(view().stock, 4)
  t.deck = [0, 96]
  doMove('draw')
  expire()
  assert(b.out)
  expire()
  assert.equal(t.phase, 'end')
  assert.equal(a.coins, 510)
})

test('Bottom draw, request with a private gift and swap affect exactly the chosen hands', () => {
  const { t, doMove, play, view } = table('cats', 3)
  const [a, b, c] = t.seats
  a.hand = [36, 60, 72]
  b.hand = [84, 0]
  c.hand = []
  const stored = t.deck.slice()
  for (const q of [a, null, c]) assert.throws(() => play(60, q))
  assert.throws(() => doMove('play', { cards: [36, 60] }))
  assert.deepEqual(a.hand, [36, 60, 72])
  play(36)
  assert.deepEqual(new Set(t.deck), new Set(stored))
  play(60, b)
  assert.equal(t.turn, b.id)
  assert.equal(t.stage, 'give')
  assert.throws(() => doMove('give', { card: 17 }))
  doMove('give', { card: 84 })
  assert.deepEqual(b.hand, [0])
  assert.deepEqual(a.hand, [72, 84])
  assert(!view(c.id).event.cards)
  assert(!('card' in view(c.id).event))
  c.hand = [4, 5, 6]
  play(72, c)
  assert.deepEqual(a.hand, [4, 5, 6])
  assert.deepEqual(c.hand, [84])
  a.hand = [121]
  t.deck = [11, 96, 97]
  play(121)
  assert.deepEqual(a.hand, [11])
  assert.equal(t.turn, b.id)
})

test('Rank settlement follows elimination order, reserves exactly the pot, and handles no shovel', () => {
  for (const n of [3, 4, 5, 6]) {
    const { t, doMove, expire } = table('cats', n)
    for (const p of t.seats) p.hand = []
    t.deck = Array.from({ length: n - 1 }, (_, i) => 96 + i)
    for (let i = 1; i < n; i++) {
      doMove('draw')
      assert.throws(() => doMove('defuse'))
      expire()
      assert.equal(t.event.kind, 'boom')
      expire()
    }
    assert.equal(t.phase, 'end')
    assert.deepEqual(
      t.result.lines.map((l) => l.delta),
      n === 3 ? [10, 0, -10] : [10, 5, ...Array(n - 4).fill(0), -5, -10]
    )
  }
})

test('Terminated requests resume without exposing another hand', () => {
  for (const leaves of [0, 1]) {
    const { t, doMove, play } = table('cats', 4)
    const [a, b] = t.seats
    a.hand = [60]
    play(60, b)
    doMove('leave', {}, t.seats[leaves])
    assert.equal(t.stage, 'play')
    assert.equal(t.turn, leaves === 0 ? b.id : a.id)
  }
})

test('Leaving during a private choice preserves turns and exactly one fewer bomb than players', () => {
  for (const leaves of [0, 1]) {
    const { t, doMove, expire, view } = table('cats', 4)
    const [a, b] = t.seats
    a.hand = [84]
    t.deck = [96, 97, 98]
    doMove('draw')
    doMove('leave', {}, t.seats[leaves])
    if (leaves === 1) {
      doMove('defuse')
      expire()
    }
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
    const toy = { item: 'bomb', target: t.host, round: t.round }
    assert((await send(3, f, 'prank', toy)).error)
    const thrown = (await send(2, f, 'prank', toy)).tables[0]
    assert.equal(thrown.stamp, stamp)
    assert.equal(thrown.until, t.until)
    assert.equal(thrown.pranks[0].target, t.host)
    assert.equal(thrown.pranks[0].id, t.seats[1].id)
    const received = (await send(1, f, 'sync')).tables[0]
    assert.deepEqual(received.pranks, thrown.pranks)
    assert((await send(2, f, 'prank', toy)).error)
    const move = { stamp, cards: [t.seats[0].hand[0]] }
    const action = f === 1 ? 'play' : 'draw'
    assert((await send(2, f, action, move)).error)
    assert(!(await send(1, f, action, move)).error)
    assert((await send(1, f, action, move)).error)
    const visible = (await send(3, f, 'sync')).tables[0]
    assert(visible.seats.every((p) => !('hand' in p)))
    assert(!('deck' in visible))
    assert.deepEqual(visible.pranks, thrown.pranks)
    if (f === 1) assert.deepEqual(visible.pile, [-1])
  }
  db.close()
})

test('An interrupted older table resumes without asking a player to choose a wire or a deck position', () => {
  const old = table('bluff')
  const [p] = old.t.seats
  delete p.liveWire
  p.cut = [0, 4, 2, 1]
  tick(old.room, old.t.seats, 400)
  assert.deepEqual(p.cut, [0, 2])
  assert.equal(p.liveWire, 1)
  assert(!JSON.stringify(old.view(p.id)).includes('liveWire'))
  const cats = table('cats')
  const [a, b] = cats.t.seats
  cats.t.deck = [0, 1, 2]
  cats.t.loose = 96
  cats.t.stage = 'bury'
  cats.t.turn = a.id
  const stamp = cats.t.stamp
  tick(cats.room, cats.t.seats, 500)
  tick(cats.room, cats.t.seats, 700)
  assert.equal(cats.t.stage, 'play')
  assert.equal(cats.t.turn, b.id)
  assert.equal(cats.t.stamp, stamp + 1)
  assert.equal(cats.view().bombs, 1)
  assert.equal(cats.t.loose, null)
})

test('Final survivor disconnecting during impact cannot strand the players watching the table', () => {
  const { t, doMove, expire } = table('cats')
  const [a, b] = t.seats
  a.hand = []
  t.deck = [96]
  doMove('draw')
  expire()
  assert.equal(t.stage, 'pause')
  assert(a.out)
  doMove('leave', {}, b)
  assert.equal(t.phase, 'end')
  assert.equal(t.turn, null)
  assert.equal(a.coins, 500)
  assert.equal(t.pot, 0)
})

test('Table pranks are shared, time limited per sender and independent of every card game', () => {
  for (const game of Object.keys(games)) {
    const { room, t, view } = table(game, 4)
    const [a, b, c, d] = t.seats
    const clean = structuredClone(t)
    const cmd = { type: 'prank', item: 'bomb', round: t.round, target: b.id }
    act(room, a, cmd, 500)
    const { pranks, ...unchanged } = t
    assert.deepEqual(clean, unchanged)
    assert.deepEqual(pranks, [{ id: a.id, target: b.id, item: 'bomb', at: 500 }])
    assert.deepEqual(view(b.id).pranks, pranks)
    assert.equal(view(b.id).seats[0].hand, undefined)
    assert.throws(() => act(room, a, cmd, 4999))
    act(room, c, { ...cmd, item: 'banana' }, 650)
    act(room, d, { ...cmd, item: 'stone' }, 760)
    assert.equal(t.pranks.length, 3)
    act(room, a, { ...cmd, item: 'pie' }, 5000)
    assert.equal(t.pranks.length, 3)
    assert(!t.pranks.some((e) => e.item === 'bomb'))
    act(room, b, { type: 'leave' }, 5001)
    assert.equal(t.pranks.length, 0)
  }
})

test('Reject stale pranks, invalid items, cross-table, eliminated and waiting players', () => {
  const { room, t } = table('cats', 4)
  const [a, b, c, d] = t.seats
  const cmd = { type: 'prank', item: 'bomb', round: t.round, target: b.id }
  for (const props of [
    { item: '__proto__' },
    { item: 'pan' },
    { target: a.id },
    { target: 'elsewhere' },
    { round: 0 },
  ]) {
    assert.throws(() => act(room, a, { ...cmd, ...props }, 500))
  }
  c.out = true
  d.wait = true
  for (const inactive of [c, d]) {
    assert.throws(() => act(room, inactive, cmd, 500))
    assert.throws(() => act(room, a, { ...cmd, target: inactive.id }, 500))
  }
  t.stage = 'fuse'
  assert.throws(() => act(room, a, cmd, 500))
  assert.equal(t.pranks, undefined)
})
