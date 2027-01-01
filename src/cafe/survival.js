// Survival games share the room's turn stamp, clock, seats and pot. An action
// returns the next seat, including when the current seat may play again.
import { bluffFace, catFace, deck, games, shuffle, sortHand, symbols } from './cards.js'

export const survivors = (t) => t.seats.filter((p) => !p.wait && !p.out)
// Private hands on the server, public counts for the same check on a phone.
export function canTargetCat(key, from, player) {
  if (!player || player.wait || player.out) return false
  if (key === 'pan') return true
  if (player.id === from) return false
  return key === 'swap' || (key === 'steal' && (player.hand?.length ?? player.count) > 0)
}
const random = (n) => Math.floor(Math.random() * n)
const sample = (a) => a[random(a.length)]
const intact = (p) => wireColors.map((_, i) => i).filter((i) => !p.cut.includes(i))
const isBomb = (c) => catFace(c).key === 'bomb'
const isShield = (c) => catFace(c).key === 'defuse'
const fits = (t, c) => bluffFace(c) === symbols[t.theme] || bluffFace(c).key === 'wild'
const nextSeat = (t, p, hasCards = false) => {
  const distance = (q) => ((q.chair - p.chair) * t.direction + 6) % 6 || 6
  return survivors(t)
    .filter((q) => !hasCards || q.hand.length)
    .sort((a, b) => distance(a) - distance(b))[0]
}
function event(t, p, now, kind, message, cards) {
  t.event = { id: p.id, chair: p.chair, at: now, kind, message, amount: cards?.length || 0 }
  if (cards) t.event.cards = cards
}
function eliminate(p) {
  p.out = true
  p.hand = []
}

export const wireColors = ['#ffbe23', '#21d18c', '#3eacff']
export const wireDelay = 1750
export const fuseTime = 3600
export const blastDelay = 1150

// Preserve a live shovel choice through syncs and reconnects. Only repair
// incomplete legacy rooms without a corresponding defuse event.
export function resumeSurvival(t) {
  if (t.game === 'bluff') {
    for (const p of t.seats) {
      if (p.wait || p.liveWire != null) continue
      p.cut = (p.cut || []).filter((i) => i < wireColors.length).slice(0, wireColors.length - 1)
      p.liveWire = sample(intact(p))
    }
  } else if (t.game === 'cats' && t.stage === 'bury' && t.event?.kind !== 'defuse') {
    const p = t.seats.find((s) => s.id === t.turn)
    if (t.loose != null) t.deck.splice(random(t.deck.length + 1), 0, t.loose)
    t.loose = null
    t.debt = 0
    t.stage = 'play'
    t.event = null
    return nextSeat(t, p)
  }
}
function dealBluff(t, first, now) {
  t.started = now
  t.stage = 'play'
  t.pile = []
  t.lead = t.event = null
  t.theme = random(3)
  t.deck = deck('bluff')
  for (const p of survivors(t)) p.hand = sortHand(t.deck.splice(-games.bluff.deal), 'bluff')
  return first
}
export function startSurvival(t, first, now) {
  for (const p of t.seats) {
    p.out = false
    p.rank = null
    if (t.game === 'bluff') {
      p.cut = []
      p.liveWire = random(wireColors.length)
    }
  }
  if (t.game === 'bluff') return dealBluff(t, first, now)
  t.stage = 'play'
  t.loose = null
  t.players = t.seats.length
  const all = deck('cats', t.seats.length)
  const shields = all.filter(isShield)
  const safe = all.filter((c) => !isBomb(c) && !isShield(c))
  for (const p of t.seats) p.hand = sortHand([...safe.splice(1 - games.cats.deal), shields.pop()], 'cats')
  t.deck = shuffle([...safe, ...shields, ...all.filter(isBomb)])
  return first
}

// Empty hands sit out until the next deal. The last player with cards has
// to verify the previous claim, even if that claim emptied someone's hand.
export const mustChallenge = (t) =>
  !!t.lead && survivors(t).filter((p) => p.hand?.length ?? p.count).length === 1
function bluff(t, p, cmd, now) {
  if (t.stage === 'pause') {
    if (cmd.type !== 'redeal') throw Error('Chờ chia bài')
    return dealBluff(t, p, now)
  }
  if (t.stage === 'wire') {
    if (cmd.type !== 'cut' || now < t.until) throw Error('Chờ tự cắt dây')
    const available = intact(p)
    const wire = sample(available)
    // A preset secret and an independent random cut, both made server-side.
    const boom = wire === p.liveWire
    p.cut.push(wire)
    if (boom) eliminate(p)
    event(t, p, now, boom ? 'boom' : 'safe', boom ? 'Bùm! Bị loại' : 'Cắt dây an toàn')
    t.event.wire = wire
    t.stage = 'pause'
    return boom ? nextSeat(t, p) : p
  }
  if (cmd.type === 'challenge') {
    const actor = survivors(t).find((q) => q.id === t.lead)
    if (!actor || actor === p || !t.pile.length) throw Error('Chưa có bài để lật')
    const trueClaim = t.pile.every((c) => fits(t, c))
    t.stage = 'wire'
    event(t, p, now, 'reveal', trueClaim ? 'Bắt sai! Bài đúng' : 'Bắt trúng! Nói dối')
    t.event.truth = trueClaim
    t.event.target = actor.id
    return trueClaim ? p : actor
  }
  if (mustChallenge(t)) throw Error('Chỉ còn bạn có bài, hãy lật bài')
  const a = cmd.cards
  if (
    cmd.type !== 'play' ||
    !Array.isArray(a) ||
    a.length < 1 ||
    a.length > 3 ||
    new Set(a).size !== a.length ||
    !a.every((c) => p.hand.includes(c))
  )
    throw Error('Úp từ 1 đến 3 lá trên tay')
  p.hand = p.hand.filter((c) => !a.includes(c))
  t.pile = a.slice()
  t.lead = p.id
  event(
    t,
    p,
    now,
    'claim',
    a.length + ' lá ' + symbols[t.theme].value,
    a.map(() => -1)
  )
  return nextSeat(t, p, true)
}
function drawCat(t, p, now, bottom = false) {
  const c = bottom ? t.deck.shift() : t.deck.pop()
  if (isBomb(c)) {
    t.loose = c
    t.stage = 'fuse'
    if (!bottom) event(t, p, now, 'fuse', 'Bốc trúng Mèo nổ')
    return p
  }
  p.hand.push(c)
  sortHand(p.hand, 'cats')
  if (!bottom) {
    event(t, p, now, 'draw', 'Bốc 1 lá')
    t.event.amount = 1
  }
  return nextSeat(t, p)
}
function cats(t, p, cmd, now) {
  if (t.stage === 'pause') {
    if (cmd.type !== 'redeal') throw Error('Chờ lượt mới')
    t.stage = 'play'
    t.event = null
    return p
  }
  if (t.stage === 'fuse') {
    const shield = p.hand.find(isShield)
    if (cmd.type === 'defuse' && shield != null) {
      p.hand.splice(p.hand.indexOf(shield), 1)
      t.pile = [shield]
      t.stage = 'bury'
      event(t, p, now, 'defuse', 'Đã gỡ bom', [shield])
      return p
    } else if (cmd.type === 'explode' && now >= t.until) {
      p.rank = survivors(t).length
      eliminate(p)
      event(t, p, now, 'boom', 'Mèo nổ · Hạng ' + p.rank)
    } else throw Error('Cần lá Gỡ để cứu mình')
    t.loose = null
    t.stage = 'pause'
    return nextSeat(t, p)
  }
  if (t.stage === 'bury') {
    const n = t.deck.length + 1
    const position = cmd.position
    if (cmd.type !== 'bury' || !Number.isInteger(position) || position < 0 || position > n)
      throw Error('Chọn vị trí đặt lại bom')
    // pop() draws the top. Index 1 is next to draw, n is the bottom,
    // and 0 asks the server to pick one of the n slots privately.
    t.deck.splice(position === 0 ? random(n) : n - position, 0, t.loose)
    t.loose = null
    t.stage = 'play'
    event(t, p, now, 'buried', 'Đã đặt lại bom')
    return nextSeat(t, p)
  }
  if (t.stage === 'give') {
    const receiver = survivors(t).find((q) => q.id === t.event.id)
    if (cmd.type !== 'give' || !receiver || !p.hand.includes(cmd.card)) throw Error('Chọn 1 lá để đưa')
    p.hand.splice(p.hand.indexOf(cmd.card), 1)
    receiver.hand.push(cmd.card)
    sortHand(receiver.hand, 'cats')
    t.stage = 'play'
    // Only the two hands change. The card itself is never in this event.
    event(t, receiver, now, 'gift', 'Đã nhận 1 lá')
    t.event.target = p.id
    return receiver
  }
  if (cmd.type === 'draw') return drawCat(t, p, now)
  if (
    cmd.type !== 'play' ||
    !Array.isArray(cmd.cards) ||
    cmd.cards.length !== 1 ||
    !p.hand.includes(cmd.cards[0])
  )
    throw Error('Chọn một lá trên tay')
  const [c] = cmd.cards
  const { key, value } = catFace(c)
  if (key === 'defuse') throw Error('Chỉ dùng Gỡ khi gặp bom')
  const q = t.seats.find((s) => s.id === cmd.target)
  const targeted = ['swap', 'steal', 'pan'].includes(key)
  if (targeted && !canTargetCat(key, p.id, q)) throw Error('Chọn người chơi hợp lệ')
  p.hand = p.hand.filter((v) => v !== c)
  t.pile = [c]
  event(t, p, now, key, value, [c])
  if (targeted) t.event.target = q.id
  switch (key) {
    case 'pan':
      t.event.message = 'Úp chảo · Lượt +1'
      t.pan = { id: p.id, target: q.id, at: now }
      return q
    case 'skip':
      return nextSeat(t, p)
    case 'reverse':
      t.direction *= -1
      return nextSeat(t, p)
    case 'bottom':
      return drawCat(t, p, now, true)
    case 'shuffle':
      shuffle(t.deck)
      break
    case 'steal':
      t.stage = 'give'
      return q
    case 'swap':
      ;[q.hand, p.hand] = [p.hand, q.hand]
      break
    // Resolve both foresight effects only on the holder's projection.
  }
  return p
}
export function survivalMove(t, p, cmd, now) {
  return t.game === 'bluff' ? bluff(t, p, cmd, now) : cats(t, p, cmd, now)
}

export function survivalAuto(t, p) {
  if (t.stage === 'pause') return { type: 'redeal' }
  if (t.stage === 'wire') return { type: 'cut' }
  if (t.stage === 'fuse') return { type: (p.bot || p.away) && p.hand.some(isShield) ? 'defuse' : 'explode' }
  if (t.stage === 'bury') return { type: 'bury', position: 0 }
  if (t.stage === 'give')
    return { type: 'give', card: sample(p.hand.filter((c) => !isShield(c))) ?? p.hand[0] }
  if (t.game === 'bluff') {
    // Only public quantities and the bot's own cards may influence a call.
    const good = p.hand.filter((c) => fits(t, c))
    if (t.lead && (mustChallenge(t) || Math.random() < 0.1 + t.pile.length * 0.13 + good.length * 0.04))
      return { type: 'challenge' }
    const options = good.length && Math.random() < 0.69 ? good : shuffle([...p.hand])
    return { type: 'play', cards: options.slice(0, 1 + random(Math.min(3, options.length))) }
  }
  if (p.bot || p.away) {
    const others = survivors(t).filter((s) => s !== p)
    const peeked = ['peek', 'oracle'].includes(t.event?.kind) && t.event.id === p.id
    const risky = peeked ? isBomb(t.deck.at(-1)) : t.deck.length <= others.length * 4
    const play = (c, target) => ({ type: 'play', cards: [c], target: target?.id })
    if (!peeked || risky) {
      for (const key of risky
        ? ['pan', 'skip', 'reverse', 'bottom', 'shuffle', 'swap', 'steal']
        : ['peek', 'oracle', 'steal', 'swap', 'pan']) {
        const card = p.hand.find((c) => catFace(c).key === key)
        if (card == null) continue
        if (key === 'pan') return play(card, sample(others))
        if (key === 'steal' || key === 'swap') {
          const targets = others.filter(
            (q) => q.hand.length && (key === 'steal' || q.hand.length >= p.hand.length)
          )
          if (targets.length) return play(card, sample(targets))
        } else if (risky || key === 'peek' || Math.random() < 0.33) return play(card)
      }
    }
  }
  return { type: 'draw' }
}

export function survivalLeave(t, p, now) {
  if (p.out) return
  const current = survivors(t).find((s) => s.id === t.turn)
  if (t.game === 'cats') {
    // Always retain exactly one fewer live bomb than surviving players.
    if (t.loose != null && !current) {
      t.loose = null
      t.stage = 'play'
    } else {
      const index = t.deck.findIndex(isBomb)
      if (index >= 0) t.deck.splice(index, 1)
    }
    if (t.stage === 'give' && (!current || p.id === t.event.id)) {
      const receiver = survivors(t).find((q) => q.id === t.event.id)
      t.stage = 'play'
      t.event = null
      return receiver || nextSeat(t, p)
    }
  } else if (t.stage === 'play') {
    if (t.lead === p.id) {
      t.pile = []
      t.lead = t.event = null
    }
    const hands = survivors(t).filter((q) => q.hand.length)
    if (!hands.length || (!t.lead && hands.length === 1)) return dealBluff(t, nextSeat(t, p), now)
    if (!current) return nextSeat(t, p, true)
  } else if (!current) return dealBluff(t, nextSeat(t, p), now)
  if (!current) return nextSeat(t, p)
}

export function survivalView(t, id) {
  if (t.game === 'bluff') {
    return { pile: t.stage === 'play' ? t.pile.map(() => -1) : t.pile }
  }
  if (t.game === 'cats') {
    const bombs = t.deck.filter(isBomb).length
    const own = t.stage === 'play' && t.phase === 'play' && id === t.turn && t.event?.id === id
    const privateInfo = {}
    if (own && t.event.kind === 'peek') privateInfo.peek = t.deck.slice(-3).reverse()
    if (own && t.event.kind === 'oracle') privateInfo.oracle = t.deck.length - t.deck.findLastIndex(isBomb)
    return { stock: t.deck.length, bombs, ...privateInfo }
  }
}
