// Survival games share the room's turn stamp, clock, seats and pot. An action
// returns the next seat, including when the current seat may play again.
import { bluffFace, catFace, deck, games, shuffle, sortHand, symbols } from './cards.js'

export const survivors = (t) => t.seats.filter((p) => !p.wait && !p.out)
const random = (n) => Math.floor(Math.random() * n)
const sample = (a) => a[random(a.length)]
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

export const wireColors = ['#ed4060', '#2aacff', '#ffbb1e', '#17c490', '#b087ff']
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
    if (t.game === 'bluff') p.cut = []
  }
  if (t.game === 'bluff') return dealBluff(t, first, now)
  t.stage = 'play'
  t.loose = null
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
    const { wire } = cmd
    if (
      cmd.type !== 'cut' ||
      !Number.isInteger(wire) ||
      wire < 0 ||
      wire >= wireColors.length ||
      p.cut.includes(wire)
    )
      throw Error('Chọn một dây chưa cắt')
    // Sampling without replacement has the same odds as planting one live
    // wire up front. No answer is stored in the shared room snapshot.
    const boom = random(wireColors.length - p.cut.length) === 0
    p.cut.push(wire)
    if (boom) eliminate(p)
    event(t, p, now, boom ? 'boom' : 'safe', boom ? 'Bùm! Bị loại' : 'Cắt dây an toàn')
    t.stage = 'pause'
    return boom ? nextSeat(t, p) : p
  }
  if (cmd.type === 'challenge') {
    const actor = survivors(t).find((q) => q.id === t.lead)
    if (!actor || actor === p || !t.pile.length) throw Error('Chưa có bài để lật')
    const trueClaim = t.pile.every((c) => fits(t, c))
    t.stage = 'wire'
    event(t, p, now, 'reveal', trueClaim ? 'Bắt sai! Bài đúng' : 'Bắt trúng! Nói dối')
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
function afterDraw(t, p) {
  if (t.debt > 0 && --t.debt > 0) return p
  return nextSeat(t, p)
}
function cats(t, p, cmd, now) {
  if (t.stage === 'bury') {
    const position = cmd.position
    if (cmd.type !== 'bury' || !Number.isInteger(position) || position < 0 || position > t.deck.length + 1)
      throw Error('Chọn vị trí đặt lại bom')
    const depth = position === 0 ? random(t.deck.length + 1) : position - 1
    t.deck.splice(t.deck.length - depth, 0, t.loose)
    t.loose = null
    t.stage = 'play'
    event(t, p, now, 'buried', 'Đã đặt lại bom')
    return afterDraw(t, p)
  }
  if (cmd.type === 'draw') {
    const c = t.deck.pop()
    if (!isBomb(c)) {
      p.hand.push(c)
      sortHand(p.hand, 'cats')
      event(t, p, now, 'draw', 'Rút 1 lá')
      t.event.amount = 1
      return afterDraw(t, p)
    }
    const shield = p.hand.find(isShield)
    if (shield == null) {
      eliminate(p)
      t.pile = [c]
      t.debt = 0
      event(t, p, now, 'boom', 'Mèo nổ! Bị loại')
      return nextSeat(t, p)
    }
    p.hand = p.hand.filter((v) => v !== shield)
    t.loose = c
    t.stage = 'bury'
    t.pile = [shield]
    event(t, p, now, 'defuse', 'Đã gỡ bom', [shield])
    return p
  }
  if (
    cmd.type !== 'play' ||
    !Array.isArray(cmd.cards) ||
    cmd.cards.length !== 1 ||
    !p.hand.includes(cmd.cards[0])
  )
    throw Error('Chọn một lá trên tay')
  const [c] = cmd.cards
  const { key, value } = catFace(c)
  if (key === 'defuse') throw Error('Gỡ bom tự dùng khi rút trúng bom')
  const q = survivors(t).find((s) => s.id === cmd.target && s !== p)
  if ((key === 'swap' || key === 'steal') && (!q || (key === 'steal' && !q.hand.length)))
    throw Error('Chọn một đối thủ hợp lệ')
  p.hand = p.hand.filter((v) => v !== c)
  t.pile = [c]
  event(t, p, now, key, value, [c])
  switch (key) {
    case 'pan':
      t.debt += 2
      t.event.message = 'Úp chảo ×' + t.debt
      return nextSeat(t, p)
    case 'skip':
      return afterDraw(t, p)
    case 'reverse':
      t.direction *= -1
      return nextSeat(t, p)
    case 'shuffle':
      shuffle(t.deck)
      break
    case 'steal':
      p.hand.push(...q.hand.splice(random(q.hand.length), 1))
      sortHand(p.hand, 'cats')
      t.event.target = q.id
      break
    case 'swap':
      ;[q.hand, p.hand] = [p.hand, q.hand]
      t.event.target = q.id
      break
    // The peek is derived only when projecting this player's snapshot.
  }
  return p
}
export function survivalMove(t, p, cmd, now) {
  return t.game === 'bluff' ? bluff(t, p, cmd, now) : cats(t, p, cmd, now)
}

export function survivalAuto(t, p) {
  if (t.stage === 'pause') return { type: 'redeal' }
  if (t.stage === 'wire')
    return { type: 'cut', wire: sample(wireColors.map((_, i) => i).filter((i) => !p.cut.includes(i))) }
  if (t.stage === 'bury')
    return { type: 'bury', position: p.bot && t.debt <= 1 && Math.random() < 0.45 ? 1 : 0 }
  if (t.game === 'bluff') {
    // Only public quantities and the bot's own cards may influence a call.
    const good = p.hand.filter((c) => fits(t, c))
    if (t.lead && (mustChallenge(t) || Math.random() < 0.1 + t.pile.length * 0.13 + good.length * 0.04))
      return { type: 'challenge' }
    const options = good.length && Math.random() < 0.69 ? good : shuffle([...p.hand])
    return { type: 'play', cards: options.slice(0, 1 + random(Math.min(3, options.length))) }
  }
  if (p.bot) {
    const others = survivors(t).filter((s) => s !== p)
    const peeked = t.event?.kind === 'peek' && t.event.id === p.id
    const risky = peeked ? isBomb(t.deck.at(-1)) : t.debt > 0 || t.deck.length <= others.length * 4
    const play = (c, target) => ({ type: 'play', cards: [c], target: target?.id })
    if (!peeked || risky) {
      for (const key of risky
        ? ['pan', 'skip', 'reverse', 'shuffle', 'swap', 'steal']
        : ['peek', 'steal', 'swap', 'pan']) {
        const card = p.hand.find((c) => catFace(c).key === key)
        if (card == null) continue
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
    if (!current) t.debt = 0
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
    const peek =
      t.stage === 'play' &&
      t.phase === 'play' &&
      id === t.turn &&
      t.event?.id === id &&
      t.event.kind === 'peek'
    return { stock: t.deck.length, bombs, ...(peek ? { peek: t.deck.slice(-3).reverse() } : {}) }
  }
}
