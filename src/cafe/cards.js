// Card identifiers are unique even when two printed faces are identical.
export const games = {
  uno: { title: 'UNO', max: 6, deal: 6 },
  tien: { title: 'Tiến lên', max: 4, deal: 13 },
  xi: { title: 'Xì dách', max: 6, deal: 2 },
  bluff: { title: 'Ăn gian nói dối', max: 4, deal: 5, survival: true },
  cats: { title: 'Mèo nổ', max: 6, deal: 5, survival: true },
}
export const symbols = [
  { key: 'sun', value: 'Mặt trời', color: '#ba5614' },
  { key: 'moon', value: 'Mặt trăng', color: '#394fc1' },
  { key: 'star', value: 'Ngôi sao', color: '#007f7c' },
  { key: 'wild', value: 'Phép thuật', color: '#932a85' },
]
// One block of twelve unique IDs per print. Only the server deals actual IDs.
export const catFaces = [
  {
    key: 'pan',
    value: 'Úp chảo',
    color: '#ce5a0a',
    tip: 'Kết thúc lượt và chỉ định ai phải đi ngay, kể cả bạn',
  },
  { key: 'skip', value: 'Qua', color: '#007da5', tip: 'Kết thúc lượt, không phải bốc bài' },
  { key: 'reverse', value: 'Đổi chiều', color: '#514cc5', tip: 'Đảo chiều và qua lượt, không bốc bài' },
  { key: 'shuffle', value: 'Xáo bài', color: '#007d65', tip: 'Trộn lại toàn bộ chồng bài' },
  { key: 'peek', value: 'Luật xa gần', color: '#7540c8', tip: 'Xem riêng 3 lá sắp bốc, theo thứ tự' },
  {
    key: 'steal',
    value: 'Yêu cầu',
    color: '#cf375c',
    tip: 'Dùng nam châm rồi chạm vào thú còn bài. Thú đó chọn 1 lá đưa cho bạn',
  },
  { key: 'swap', value: 'Đổi', color: '#227fb5', tip: 'Đổi toàn bộ bài trên tay với đối thủ' },
  {
    key: 'defuse',
    value: 'Gỡ',
    color: '#c52752',
    tip: 'Dùng xẻng gỡ bom rồi chọn vị trí đặt lại trong chồng bài',
  },
  { key: 'bomb', value: 'Mèo nổ', color: '#ab2434', tip: 'Bom nổ sẽ loại bạn khỏi ván' },
  {
    key: 'oracle',
    value: 'Lời tiên tri',
    color: '#9b3dbe',
    tip: 'Biết vị trí quả bom gần nhất từ trên xuống',
  },
  { key: 'bottom', value: 'Bốc ở dưới', color: '#078956', tip: 'Bốc 1 lá dưới đáy chồng bài rồi qua lượt' },
]
export const catFace = (c) => catFaces[Math.floor(c / 12)]
export const bombFace = catFaces.findIndex((f) => f.key === 'bomb') * 12
export const bluffFace = (c) => symbols[Math.floor(c / 6)]
export const hues = ['Đỏ', 'Lam', 'Lục', 'Vàng']
export const colors = ['#e83052', '#1372df', '#00a775', '#f7a313']
export const ranks = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']
export const suits = ['♠', '♣', '♦', '♥']
const rank = (c) => Math.floor(c / 4)
const icons = ['+2', '⚡', '◌', '↺']
export function face(c, game) {
  if (game === 'bluff') return bluffFace(c)
  if (game === 'cats') return catFace(c)
  if (game !== 'uno')
    return { value: ranks[rank(c)], suit: suits[c % 4], color: c % 4 > 1 ? '#d92745' : '#132644' }
  const k = c % 27,
    hue = c < 108 ? Math.floor(c / 27) : -1
  return {
    value:
      hue < 0 ? (c < 112 ? '✦' : '+4') : k < 19 ? String(Math.ceil(k / 2)) : icons[Math.floor((k - 19) / 2)],
    hue,
    color: colors[hue],
  }
}
export function sortHand(hand, game) {
  return hand.sort((a, b) => (game === 'xi' ? ((a + 8) % 52) - ((b + 8) % 52) : a - b))
}
export function deck(game, players = 6) {
  if (game === 'cats') {
    // Four action cards and a shovel per hand. At five seats there
    // are 28 cards left in the stock, four of which are bombs.
    const cards = []
    const n = players
    const counts = [n + 1, n + 1, n, n, n, n, Math.ceil(n / 2), n + 1, n - 1, Math.floor(n / 2), n + 1]
    for (const [kind, n] of counts.entries()) for (let j = 0; j < n; j++) cards.push(kind * 12 + j)
    return shuffle(cards)
  }
  return shuffle(Array.from({ length: game === 'uno' ? 116 : game === 'bluff' ? 20 : 52 }, (_, i) => i))
}
export function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

export function combination(cards) {
  const hand = [...cards].sort((a, b) => a - b)
  const n = hand.length,
    high = hand.at(-1)
  const groups = new Map()
  for (const c of hand) groups.set(rank(c), (groups.get(rank(c)) || 0) + 1)
  const counts = [...groups.values()]
  if (groups.size === 1)
    return { kind: ['', 'Lẻ', 'Đôi', 'Sám', 'Tứ quý'][n], n, high, bomb: n === 4 ? 2 : 0 }
  if (rank(high) === 12 || rank(high) - rank(hand[0]) + 1 !== groups.size || groups.size < 3) return null
  if (counts.every((x) => x === 1)) return { kind: 'Sảnh', n, high, bomb: 0 }
  if (counts.every((x) => x === 2))
    return { kind: groups.size + ' đôi thông', n, high, bomb: groups.size === 3 ? 1 : 3 }
  return null
}
export function beats(cards, pile, opening) {
  const move = combination(cards)
  if (!move || (opening != null && !cards.includes(opening))) return false
  if (!pile.length) return true
  const old = combination(pile)
  if (move.kind === old.kind && move.n === old.n) return move.high > old.high
  if (!move.bomb) return false
  return (old.bomb > 0 && old.bomb < move.bomb) || (rank(old.high) === 12 && old.n <= Math.min(move.bomb, 2))
}

// Enumerate each shape once per possible high card. A lower kicker never
// changes strength, so there is no need to enumerate 2^13 subsets for a bot.
export function suggestion(hand, pile, opening) {
  const groups = Array.from({ length: 13 }, () => [])
  for (const c of hand) groups[rank(c)].push(c)
  const candidates = []
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    for (let n = 1; n <= g.length; n++) {
      for (let j = n - 1; j < g.length; j++) {
        const end = [...g.slice(0, n - 1), g[j]]
        candidates.push(end)
        if (n > 2 || i === 12) continue
        let run = end
        for (let k = i - 1; k >= 0 && groups[k].length >= n; k--) {
          run = [...groups[k].slice(0, n), ...run]
          if (i - k >= 2) candidates.push(run)
        }
      }
    }
  }
  const cost = (a) =>
    a.length === hand.length
      ? -1000
      : (pile.length ? combination(a).bomb * 100 : a[0] - a.length * 8) + a.at(-1)
  return candidates.filter((a) => beats(a, pile, opening)).sort((a, b) => cost(a) - cost(b))[0]
}

export function points(hand) {
  let aces = 0,
    total = 0
  for (const c of hand) {
    const r = rank(c)
    if (r === 11) aces++
    else total += r === 12 ? 2 : Math.min(10, r + 3)
  }
  // Át can be 1, 10 or 11. Pick the highest non-busting reading.
  let best = total + aces
  for (let big = 1; big <= aces; big++)
    for (let extra = 0; extra <= big; extra++) {
      const n = total + aces + 9 * big + extra
      if (n <= 21) best = Math.max(n, best)
    }
  const power =
    best > 21
      ? 0
      : hand.length === 2 && aces === 2
        ? 50
        : hand.length === 2 && aces && best === 21
          ? 49
          : hand.length === 5
            ? 48 - best
            : best
  const label =
    power === 50
      ? 'Xì bàng'
      : power === 49
        ? 'Xì dách'
        : !power
          ? 'Quắc ' + best
          : power > 21
            ? 'Ngũ linh'
            : best + ' điểm'
  return { power, label, best }
}

export function accepts(t, cards) {
  if (!cards.length) return false
  const first = face(cards[0], 'uno')
  if (cards.some((c) => face(c, 'uno').value !== first.value)) return false
  if (t.debt) return ['+2', '+4', '◌', '↺'].includes(first.value)
  if (t.shock) return ['◌', '⚡', '↺'].includes(first.value)
  return first.hue < 0 || first.hue === t.hue || first.value === face(t.pile.at(-1), 'uno').value
}
