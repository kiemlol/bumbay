import { accepts, beats, combination, deck, face, games, points, sortHand, suggestion } from './cards.js'
import { pets } from '../pets.js'
import {
  fuseTime,
  resumeSurvival,
  startSurvival,
  survivors,
  survivalAuto,
  survivalLeave,
  survivalMove,
  survivalView,
} from './survival.js'

export const tables = () => Array(8).fill(null)
export const toys = { bomb: 'Bom khói', stone: 'Ném đá', banana: 'Vỏ chuối', pie: 'Bánh kem' }
export const throwInterval = 4500
export function canThrow(t, p) {
  return (
    !!p &&
    !p.wait &&
    !p.out &&
    (t.phase === 'wait' || (t.phase === 'play' && (!t.stage || t.stage === 'play')))
  )
}
export const atTable = (room, id) => room.findIndex((t) => t?.seats.some((p) => p.id === id))
const active = (t) => t.seats.filter((p) => !p.wait)
const nowPlaying = (t) => t.seats.find((p) => p.id === t.turn)
const pick = (people, id, step = 1) =>
  people[(people.findIndex((p) => p.id === id) + people.length + (step % people.length)) % people.length]
const remaining = (t) => (games[t.game]?.max ?? 1) - t.seats.length
const fail = (msg) => {
  throw new Error(msg)
}
const integer = (n, lo, hi) => (Number.isInteger(n) && n >= lo && n <= hi ? n : lo)
export function visitor(id, input) {
  const pet = integer(input.pet, 0, pets.length - 1)
  const clamp = (n, a, b) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : 0))
  return {
    id,
    pet,
    name: pets[pet].nick + ' ' + ((parseInt(id.replace(/^v-/, '').slice(0, 6), 16) % 900) + 100),
    wear: [5, 5, 4, 4].map((m, i) => integer(input.wear?.[i], 0, m)),
    colors: [0, 1, 2, 3].map((i) => integer(input.colors?.[i], 0, 7)),
    x: clamp(input.x, -21.9, 21.9),
    z: clamp(input.z, -11.1, 15.5),
    a: clamp(input.a, -7, 7),
    look: clamp(input.look, -1.53, 1.53),
    tilt: clamp(input.tilt, -0.96, 1.35),
    y: clamp(input.y, 0, 3),
    // Signed progress only. Never forward a hand or an arbitrary activity.
    swing: clamp(input.swing, -1, 1),
    dance:
      Array.isArray(input.dance) && input.dance.length === 2 && input.dance.every(Number.isFinite)
        ? [clamp(input.dance[0], 0, 16), clamp(input.dance[1], 0, 1)]
        : null,
    mode: ['home', 'social', 'rear', 'selfie'].includes(input.mode) ? input.mode : '',
    finish: integer(input.finish, 0, 2),
    tap: integer(input.tap, 0, 999999),
    record: !!input.record,
  }
}

function seat(t, person) {
  const chair = [0, 3, 1, 4, 5, 2].find((c) => !t.seats.some((p) => p.chair === c))
  if (!remaining(t)) fail('Bàn đã đủ người')
  t.seats.push({ ...person, chair, wait: t.phase === 'play', hand: [], coins: 500 })
  t.seats.sort((a, b) => a.chair - b.chair)
}
function turnLength(t, p, bot) {
  if (t.stage === 'wire') return 3420
  if (t.stage === 'fuse') return bot && p.hand.some((c) => face(c, 'cats').key === 'defuse') ? 2150 : fuseTime
  if (t.stage === 'bury') return p.bot ? 1250 : 5000
  if (t.stage === 'give') return bot ? 1600 : 10000
  if (t.stage === 'pause') return t.game === 'bluff' ? 3950 : t.event.kind === 'boom' ? 2600 : 1490
  if (t.game === 'bluff') return bot ? (t.event ? 1800 : 3050) : 30000
  return bot ? 1250 : 20000
}
// A substitute keeps the original seat and deadline. Switching tabs can
// neither reset the clock nor shorten a fuse or a private shovel choice.
function cover(t, p, now) {
  t.autoAt = Math.min(t.until, now + turnLength(t, p, true))
}
function turn(t, p, now) {
  t.turn = p.id
  t.stamp++
  t.until = now + turnLength(t, p, p.bot)
  delete t.autoAt
  if (p.away) cover(t, p, now)
}
function announce(t, p, now, kind, message, amount = 0) {
  t.event = { id: p.id, at: now, kind, message, amount, chair: p.chair }
}
// Chips exist only at this table. Reserve the entire stake before dealing,
// including the banker's maximum exposure against all other hands.
export const stakes = [5, 10, 20, 50]
export function canPay(t) {
  return t.seats.every(
    (p, i) =>
      p.coins >= t.stake * (t.game === 'xi' && i === t.round % t.seats.length ? t.seats.length - 1 : 1)
  )
}
function start(t, now) {
  if (t.seats.length < 2) fail('Cần thêm một người hoặc một bạn máy')
  if (!canPay(t)) fail('Có người hết xu, cần rời bàn để nhận lại 500 xu')
  t.pot = 0
  for (const [i, p] of t.seats.entries()) {
    p.staked = t.stake * (t.game === 'xi' && i === t.round % t.seats.length ? t.seats.length - 1 : 1)
    p.coins -= p.staked
    t.pot += p.staked
  }
  t.phase = 'play'
  delete t.pranks
  delete t.pan
  t.round++
  t.started = now
  const survival = games[t.game].survival
  if (!survival) t.deck = deck(t.game)
  t.pile = []
  t.hue = t.opening = t.lead = null
  t.debt = t.shock = 0
  t.direction = 1
  t.result = null
  t.event = null
  for (const p of t.seats) {
    p.wait = p.passed = p.done = false
    if (!survival) p.hand = sortHand(t.deck.splice(-games[t.game].deal), t.game)
  }
  let first = t.seats[(t.round - 1) % t.seats.length]
  if (survival) return turn(t, startSurvival(t, first, now), now)
  if (t.game === 'uno') {
    t.pile.push(
      t.deck.splice(
        t.deck.findIndex((c) => c < 108 && c % 27 < 19),
        1
      )[0]
    )
    t.hue = face(t.pile[0], 'uno').hue
  } else if (t.game === 'tien') {
    t.opening = Math.min(...t.seats.map((p) => p.hand[0]))
    first = t.seats.find((p) => p.hand[0] === t.opening)
  } else {
    t.dealer = first.id
    for (const p of t.seats) p.done = points(p.hand).power >= 21
    return xiTurn(t, now)
  }
  turn(t, first, now)
}

function finish(t, result) {
  for (const p of active(t)) {
    const line = result.lines.find((q) => q.id === p.id)
    const prize = line ? line.payout : p.staked
    p.coins += prize
    if (line) line.delta = prize - p.staked
    p.staked = 0
  }
  t.pot = 0
  t.result = result
  t.phase = 'end'
  t.turn = null
  t.stamp++
  t.until = 0
  delete t.autoAt
}
function xiTurn(t, now) {
  const people = active(t)
  let p = people.find((p) => p.id === t.dealer)
  for (let i = 0; i < people.length; i++) {
    p = pick(people, p.id)
    if (!p.done) return turn(t, p, now)
  }
  const bank = points(p.hand).power
  const lines = people.map((q) => {
    const { label, power } = points(q.hand)
    const verdict =
      q.id === t.dealer ? 'Nhà cái' : !power || power < bank ? 'Thua' : power === bank ? 'Hòa' : 'Thắng'
    return {
      id: q.id,
      name: q.name,
      label,
      verdict,
      cards: q.hand,
      payout: verdict === 'Thắng' ? 2 * t.stake : verdict === 'Hòa' ? t.stake : 0,
    }
  })
  lines.find((q) => q.id === t.dealer).payout = t.pot - lines.reduce((n, q) => n + q.payout, 0)
  finish(t, { title: 'Kết quả xì dách', lines })
}
function nextTrick(t, p, now) {
  const people = active(t)
  let q = p
  for (let i = 0; i < people.length; i++) {
    q = pick(people, q.id)
    if (q.passed) continue
    if (q.id === t.lead) {
      t.pile = []
      t.lead = null
      for (const s of people) s.passed = false
    }
    return turn(t, q, now)
  }
}
function leave(room, i, id, now) {
  const t = room[i],
    p = t.seats.find((p) => p.id === id)
  const next = pick(active(t), id, t.direction)
  t.seats = t.seats.filter((q) => q !== p)
  if (t.pranks) t.pranks = t.pranks.filter((e) => e.id !== id && e.target !== id)
  if (t.pan && (t.pan.id === id || t.pan.target === id)) delete t.pan
  const host = t.seats.find((q) => !q.bot)
  if (!host) {
    room[i] = null
    return
  }
  if (t.host === id) t.host = host.id
  if (t.phase !== 'play' || p.wait) return
  if (games[t.game].survival) {
    const alive = survivors(t)
    if (!alive.length) return finish(t, { title: 'Người trụ cuối cùng đã rời bàn · Hoàn cược', lines: [] })
    if (alive.length === 1) return win(t, alive[0])
    const successor = survivalLeave(t, p, now)
    if (successor) turn(t, successor, now)
    return
  }
  const left = active(t)
  if (t.game === 'xi' && id === t.dealer)
    return finish(t, { title: 'Nhà cái rời bàn · Hoàn cược', lines: [] })
  if (left.length <= 1) return win(t, left[0])
  if (t.game === 'xi') {
    if (id === t.turn) xiTurn(t, now)
  } else if (t.game === 'tien') {
    if (id === t.lead || (t.opening != null && id === t.turn)) {
      t.opening = t.lead = null
      t.pile = []
      for (const s of left) s.passed = false
      turn(t, next, now)
    } else if (id === t.turn) {
      if (!next.passed && next.id !== t.lead) turn(t, next, now)
      else nextTrick(t, pick(left, next.id, -1), now)
    }
  } else {
    t.deck.unshift(...p.hand)
    if (id === t.turn) turn(t, next, now)
  }
}
function draw(t, p, n) {
  let count = 0
  while (count < n) {
    if (!t.deck.length) {
      if (t.pile.length < 2) break
      const last = t.pile.pop()
      t.deck = t.pile
      t.pile = [last]
      for (let i = t.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[t.deck[i], t.deck[j]] = [t.deck[j], t.deck[i]]
      }
    }
    p.hand.push(t.deck.pop())
    count++
  }
  sortHand(p.hand, t.game)
  return count
}
function win(t, p) {
  if (t.game === 'cats') {
    // Pay the ranking ladder out of this pot only. Odd half stakes
    // round symmetrically. Forfeited chips stay with the winner.
    const n = t.players ?? active(t).length
    const half = Math.floor(t.stake / 2)
    const lines = active(t)
      .map((q) => {
        const rank = q === p ? 1 : (q.rank ?? n)
        const delta =
          rank === n ? -t.stake : n >= 4 && rank === 2 ? half : n >= 4 && rank === n - 1 ? -half : 0
        return {
          id: q.id,
          name: q.name,
          rank,
          label: 'Hạng ' + rank,
          verdict: q === p ? 'Thắng' : '',
          payout: q === p ? 0 : t.stake + delta,
        }
      })
      .sort((a, b) => a.rank - b.rank)
    lines[0].payout = t.pot - lines.reduce((sum, q) => sum + q.payout, 0)
    return finish(t, { title: p.name + ' trụ lại cuối cùng', lines })
  }
  finish(t, {
    title: p.name + ' thắng ván',
    lines: active(t).map((q) => ({
      id: q.id,
      payout: q === p ? t.pot : 0,
      name: q.name,
      label: games[t.game].survival ? (q === p ? 'Trụ cuối' : 'Đã loại') : q.hand.length + ' lá',
      verdict: q === p ? 'Thắng' : '',
    })),
  })
}
function play(t, p, cmd, now) {
  if (games[t.game].survival) {
    const next = survivalMove(t, p, cmd, now)
    // Leave the explosion visible on the table before handing out chips.
    if (survivors(t).length === 1 && t.stage !== 'pause') return win(t, next)
    return turn(t, next, now)
  }
  const people = active(t)
  if (t.game === 'xi') {
    const limit = p.id === t.dealer ? 15 : 16
    if (cmd.type === 'draw' && !p.done) {
      draw(t, p, 1)
      announce(t, p, now, 'draw', 'Rút 1 lá', 1)
      if (points(p.hand).best < 21 && p.hand.length < 5) return turn(t, p, now)
    } else if (cmd.type === 'pass' && points(p.hand).best >= limit) announce(t, p, now, 'pass', 'Dằn')
    else fail('Cần ít nhất ' + limit + ' điểm để dằn')
    p.done = true
    return xiTurn(t, now)
  }
  if (cmd.type === 'pass' && t.game === 'tien' && t.pile.length) {
    p.passed = true
    announce(t, p, now, 'pass', 'Bỏ lượt')
    return nextTrick(t, p, now)
  }
  if (cmd.type === 'draw' && t.game === 'uno') {
    const amount = draw(t, p, t.debt || t.shock || 1)
    announce(
      t,
      p,
      now,
      t.shock ? 'shock' : 'draw',
      t.shock ? 'Bị giật • +' + amount : 'Rút ' + amount + ' lá',
      amount
    )
    t.debt = t.shock = 0
    return turn(t, pick(people, p.id, t.direction), now)
  }
  const a = cmd.cards
  if (
    cmd.type !== 'play' ||
    !Array.isArray(a) ||
    !a.length ||
    a.length > p.hand.length ||
    new Set(a).size !== a.length ||
    !a.every((c) => p.hand.includes(c))
  )
    fail('Chọn bài trên tay')
  if (t.game === 'tien') {
    if (!beats(a, t.pile, t.opening))
      fail(t.opening != null ? 'Cần đánh lá nhỏ nhất' : 'Bộ bài chưa chặn được')
    t.lead = p.id
    t.opening = null
    t.pile = [...a].sort((x, y) => x - y)
    announce(t, p, now, 'play', combination(a).kind, a.length)
    t.event.cards = t.pile.slice()
    p.hand = p.hand.filter((c) => !a.includes(c))
    if (!p.hand.length) return win(t, p)
    return nextTrick(t, p, now)
  }
  if (!accepts(t, a)) fail('Các lá đã chọn chưa hợp lệ')
  const { value, hue } = face(a.at(-1), 'uno')
  if (hue < 0 && integer(cmd.hue, -1, 3) === -1) fail('Chọn màu tiếp theo')
  t.hue = hue < 0 ? cmd.hue : hue
  p.hand = p.hand.filter((c) => !a.includes(c))
  t.pile.push(...a)
  let step = 1,
    message = value,
    kind = 'play'
  if (value === '+2' || value === '+4') {
    t.debt += a.length * Number(value)
    message = '+' + t.debt
  } else if (value === '⚡') {
    t.shock += 3 * a.length
    message = 'Tia chớp +' + t.shock
  } else if (value === '◌') {
    message = 'Tàng hình'
    kind = 'cloak'
    if (!t.shock && !t.debt) step += a.length
  } else if (value === '↺') {
    if (a.length % 2) t.direction *= -1
    if (people.length === 2 && !t.shock && !t.debt) step = 2
    message = 'Đảo chiều'
  } else if (value === '✦') message = 'Đổi màu'
  else message = a.length > 1 ? a.length + ' lá ' + value : 'Đánh ' + value
  if (p.hand.length === 1) message = 'UNO!'
  announce(t, p, now, kind, message, a.length)
  t.event.cards = a.slice()
  if (!p.hand.length) return win(t, p)
  turn(t, pick(people, p.id, step * t.direction), now)
}

function auto(t, p, now) {
  if (games[t.game].survival) {
    if (t.stage === 'pause' && survivors(t).length === 1) return win(t, p)
    return play(t, p, survivalAuto(t, p), now)
  }
  let cmd = { type: 'draw' }
  if (t.game === 'tien') {
    const cards = suggestion(p.hand, t.pile, t.opening)
    cmd = cards ? { type: 'play', cards } : { type: 'pass' }
  } else if (t.game === 'xi') {
    if (points(p.hand).best >= (p.bot || p.away ? 17 : p.id === t.dealer ? 15 : 16)) cmd.type = 'pass'
  } else if (p.bot || p.away) {
    const c = p.hand.find((c) => accepts(t, [c]))
    if (c != null) {
      const cards = [c, ...p.hand.filter((k) => k !== c && face(k, 'uno').value === face(c, 'uno').value)]
      const hue = [0, 1, 2, 3].sort(
        (a, b) =>
          p.hand.filter((c) => face(c, 'uno').hue === b).length -
          p.hand.filter((c) => face(c, 'uno').hue === a).length
      )[0]
      cmd = { type: 'play', cards, hue }
    }
  }
  play(t, p, cmd, now)
}

// Settle everyone first, then release absent players. The result retains
// their payouts even when the host changes or the last human goes away.
function releaseAbsent(room, i, now) {
  const t = room[i]
  if (t?.phase === 'end') {
    for (const p of t.seats) if (p.away && room[i]) leave(room, i, p.id, now)
  }
}
export function tick(room, visitors, now) {
  const live = new Set(visitors.map((v) => v.id))
  room.forEach((t, i) => {
    if (!t) return
    if (t.pranks?.length && now - t.pranks[0].at >= throwInterval) {
      t.pranks = t.pranks.filter((e) => now - e.at < throwInterval)
      if (!t.pranks.length) delete t.pranks
    }
    if (t.pan && now - t.pan.at >= 1500) delete t.pan
    if (t.phase === 'play' && games[t.game]?.survival) {
      const resumed = resumeSurvival(t)
      if (resumed) turn(t, resumed, now)
    }
    for (const p of [...t.seats]) {
      if (p.bot || !room[i]) continue
      if (!live.has(p.id)) {
        if (t.phase !== 'play' || p.wait) leave(room, i, p.id, now)
        else if (!p.away) {
          p.away = true
          if (t.turn === p.id) cover(t, p, now)
        }
      } else if (p.away && (t.turn !== p.id || now < (t.autoAt ?? t.until))) {
        delete p.away
        if (t.turn === p.id) delete t.autoAt
      }
    }
    if (room[i]?.phase === 'play' && now >= (t.autoAt ?? t.until)) {
      const actor = nowPlaying(t)
      auto(t, actor, now)
      // A reconnect can race an already due bot move. Apply it exactly
      // once before restoring control if the round is still in progress.
      if (t.phase === 'play' && actor.away && live.has(actor.id)) {
        delete actor.away
        if (t.turn === actor.id) delete t.autoAt
      }
    }
    releaseAbsent(room, i, now)
  })
}
export function act(room, me, cmd, now) {
  const i = atTable(room, me.id),
    t = room[i]
  if (cmd.type === 'sync' || cmd.type === 'quit') return
  if (cmd.type === 'join' || cmd.type === 'sit') {
    if (t) fail('Bạn đang ngồi ở bàn ' + (i + 1))
    const j = integer(cmd.table, -1, 7)
    if (j < 0) fail('Chọn một bàn trong Casino')
    if (cmd.type === 'sit') {
      if (room[j]) fail('Bàn này vừa có người ngồi')
      room[j] = {
        game: null,
        phase: 'choose',
        seats: [],
        round: 0,
        stamp: now,
        host: me.id,
        pile: [],
        event: null,
      }
    } else if (!room[j]?.game || room[j].game !== cmd.game || room[j].stake !== cmd.stake) {
      fail('Bàn này đã thay đổi')
    }
    seat(room[j], me)
    return
  }
  if (!t) fail('Bạn chưa ngồi vào bàn')
  if (cmd.type === 'leave') {
    leave(room, i, me.id, now)
    return releaseAbsent(room, i, now)
  }
  if (t.phase === 'choose') {
    if (
      cmd.type !== 'create' ||
      typeof cmd.game !== 'string' ||
      !Object.hasOwn(games, cmd.game) ||
      !stakes.includes(cmd.stake)
    )
      fail('Chọn trò và mức cược')
    Object.assign(t, { phase: 'wait', stake: cmd.stake, game: cmd.game })
    return
  }
  if (cmd.type === 'wave') {
    if (!t.wave || now - t.wave.at > 850)
      t.wave = { id: me.id, at: now, icon: cmd.icon === 'heart' ? 'heart' : 'flower' }
    return
  }
  if (cmd.type === 'prank') {
    // One independent animation per thrower, even across rapid card changes.
    // Do not touch the turn stamp, deck, wager, deadline or private card event.
    const from = t.seats.find((s) => s.id === me.id)
    const to = t.seats.find((s) => s.id === cmd.target)
    if (
      cmd.round !== t.round ||
      from === to ||
      !canThrow(t, from) ||
      !canThrow(t, to) ||
      typeof cmd.item !== 'string' ||
      !Object.hasOwn(toys, cmd.item)
    )
      fail('Không thể ném lúc này')
    const recent = (t.pranks || []).filter((e) => now - e.at < throwInterval)
    if (recent.some((e) => e.id === me.id)) fail('Chờ một chút rồi ném tiếp nhé')
    t.pranks = [...recent, { id: me.id, target: to.id, item: cmd.item, at: now }]
    return
  }
  if (cmd.type === 'bot' || cmd.type === 'start') {
    if (t.host !== me.id || t.phase === 'play') fail('Chỉ chủ bàn được bắt đầu')
    if (cmd.type === 'start') return start(t, now)
    const pet = pets.findIndex((_, i) => !t.seats.some((q) => q.pet === i))
    return seat(t, {
      ...visitor('00000' + pet, { pet }),
      bot: true,
      id: 'bot-' + i + '-' + pet,
      name: pets[pet].nick + ' · Máy',
    })
  }
  if (
    t.phase !== 'play' ||
    t.turn !== me.id ||
    t.stamp !== cmd.stamp ||
    t.stage === 'pause' ||
    t.stage === 'wire'
  )
    fail('Lượt đã thay đổi')
  play(t, nowPlaying(t), cmd, now)
  releaseAbsent(room, i, now)
}
// Record successful intents in the same versioned write as the hand.
// A delayed WebSocket reply and its HTTP retry can race on separate
// workers. Only the winning transaction may create the effect.
export function applyOnce(room, me, body, now) {
  const op = body.op
  if (body.type === 'sync' || body.type === 'quit' || typeof op !== 'string' || !/^[a-f0-9]{24}$/.test(op))
    return act(room, me, body, now)
  const table = () => room.find((t) => t?.seats.some((p) => p.id === me.id))
  const before = table()
  if (before?.seats.find((p) => p.id === me.id)?.receipts?.includes(op)) return
  const lastEvent = before?.event,
    lastWave = before?.wave,
    lastPan = before?.pan
  act(room, me, body, now)
  const t = table()
  if (!t) return
  const seat = t.seats.find((p) => p.id === me.id)
  seat.receipts = [...(seat.receipts || []).slice(-7), op]
  if (body.type === 'prank') t.pranks.at(-1).op = op
  if (t.wave && t.wave !== lastWave) t.wave.op = op
  if (t.pan && t.pan !== lastPan) t.pan.op = op
  if (t.event && t.event !== lastEvent && t.event.id === me.id) t.event.op = op
}

export function snapshot(room, visitors, id, now, error) {
  return {
    id,
    now,
    error,
    visitors,
    tables: room.map((t) => {
      if (!t) return null
      const { deck, pile, seats, loose, autoAt, ...publicState } = t
      return {
        ...publicState,
        ...(autoAt != null && { until: autoAt }),
        pile: t.game === 'uno' ? pile.slice(-1) : pile,
        ...(deck && survivalView(t, id)),
        seats: seats.map(({ hand, liveWire, receipts, ...p }) => ({
          ...p,
          count: hand.length,
          ...(p.id === id ? { hand } : {}),
        })),
      }
    }),
  }
}
