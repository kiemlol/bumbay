import * as T from 'three'
import { paperSound, sound } from '../effects.js'
import { blastDelay } from './survival.js'
import { games } from './cards.js'

const { sin, cos, PI } = Math
const { smoothstep: ease, lerp, clamp } = T.MathUtils
export const handSize = 13
export const pageSize = (game) => (game === 'cats' ? 7 : handSize)
const back = 'back/-1'
export const deckBack = (game) => (game === 'cats' ? 'cats/-1' : back)
const unit = (x) => clamp(x, 0, 1)
const catchTime = 0.39
const tossTime = 0.31
const landTime = 0.43

// Only the holder's client knows the faces. The same grip and arc are
// used by spectators, whose cards contain no information about the real hands.
export function handFan(root, shop) {
  const group = new T.Group()
  root.add(group)
  const meshes = [],
    cards = new Map(),
    last = new Map(),
    positions = new Map()
  const grip = new T.Vector3()
  let start = 0,
    n = 0
  function arrange(p, t, self, selected, page, motion, right, left, dt, throwWeight = 0) {
    const limit = pageSize(t.game)
    start = self ? page * limit : 0
    n = Math.min(limit, p.count - start)
    group.visible = n > 0 && t.phase !== 'wait' && root.visible
    if (!group.visible) {
      last.clear()
      cards.clear()
      positions.clear()
      return
    }
    const shift = clamp(motion.toss + motion.lift + throwWeight, 0, 1)
    const wave = clamp((left.y - right.y - 0.14) * 2.6, 0, 1)
    // Move the remaining cards into the supporting paw before release.
    grip.lerpVectors(left, right, 0.5 * (1 - shift + wave))
    root.worldToLocal(grip)
    const cat = t.game === 'cats'
    const edge = cat ? 0.033 : 0
    group.position.set(
      0.14 * shift - 0.09 * wave,
      grip.y + 0.347 + edge - 0.117 * shift,
      grip.z + 0.289 + edge
    )
    group.rotation.set(-0.775 + 0.08 * shift, PI, -0.13 * shift, 'YXZ')
    const interval = Math.min(0.218, (0.825 + 0.003 * n) / Math.max(1, n - 1))
    const size = Math.min(cat ? 0.382 : 0.366, 0.268 + 0.016 * (13 - n))
    const arc = 0.52
    last.clear()
    for (let j = 0; j < Math.max(n, meshes.length); j++) {
      if (!meshes[j]) meshes.push(shop.paper(group, back, 1, 1))
      const m = meshes[j]
      m.visible = j < n
      if (!m.visible) continue
      const c = self ? p.hand[start + j] : j
      const x = (j - (n - 1) * 0.5) * interval
      const raised = self && selected.includes(c)
      const lift = lerp(cards.get(c) || 0, raised ? 1 : 0, 1 - Math.exp(-dt * 23))
      cards.set(c, lift)
      const u = motion.receive(start + j, c)
      const y = -x * x * arc * 0.48 + lift * (cat ? 0.21 : 0.125) + 0.045 * sin(u * PI)
      if (m.userData.card !== c || !self) m.position.x = positions.get(c) ?? x
      // During a sorted draw the existing cards slide into new slots.
      // Keep index corners ordered even before the fan has settled.
      const slip = clamp(m.position.x - x, -interval * 0.14, interval * 0.14)
      m.position.x = x + slip * Math.exp(-dt * 22)
      m.position.y = y - 0.055 * (1 - u)
      // One immutable illustration per face. Let neighbouring cards overlap
      // normally, bringing only the selected one in front of the entire hand.
      m.position.z = (j - (n - 1) * 0.5) * 0.004 + (cat ? 0.034 * lift : 0)
      m.rotation.set(0, 0, -x * arc)
      m.scale.set(size, size * 1.406, 1).multiplyScalar(0.74 + 0.26 * u)
      m.visible = u > 0
      const format = t.game === 'bluff' ? '/fan' : ''
      if (m.visible)
        m.material = shop.stock(self ? t.game + '/' + c + format : cat ? deckBack(t.game) : 'guest')
      m.userData.card = c
      if (self && m.visible) {
        last.set(c, m)
        positions.set(c, m.position.x)
      }
      if (lift > 0.01 && !m.rim) {
        m.rim = shop.paper(m, 'gold', 1.07, 1.055)
        m.rim.rotation.x = 0
        m.rim.position.z = -0.001
      }
      if (m.rim) m.rim.visible = lift > 0.1
      if (self && lift > 0.04 && lift < 0.993) {
        if (!m.shine) {
          m.shine = shop.paper(m, 'gleam', 1, 1)
          m.shine.rotation.x = 0
        }
        m.shine.visible = true
        m.shine.position.set(-0.46 + lift * 0.45, 0.48, 0.002)
        const size = 0.5 * sin(PI * lift)
        m.shine.scale.set(size, size * 0.71, 1)
      } else if (m.shine) m.shine.visible = false
    }
    if (cards.size > handSize * 3) {
      cards.clear()
      positions.clear()
    }
  }
  return {
    arrange,
    hide() {
      group.visible = false
      last.clear()
      cards.clear()
      positions.clear()
    },
    held(c) {
      return last.get(c)?.getWorldPosition(new T.Vector3())
    },
    pick(ray) {
      if (!group.visible) return
      const hit = ray.intersectObjects(meshes, false).find((o) => o.object.visible)
      return hit?.object.userData.card
    },
    target(index, v) {
      // A drawn UNO card has an index in the whole sorted hand. Only
      // target a visible page slot, even if the pool holds more meshes.
      if (!group.visible || index < start || index >= start + n) return false
      meshes[index - start].getWorldPosition(v)
      return true
    },
  }
}

function landing(mesh, i, n, overview) {
  const u = i - (n - 1) * 0.5,
    size = n > 6 ? 0.5 : overview && n === 1 ? 1.03 : 0.72
  mesh.position.set(u * Math.min(0.48, 2.38 / n), 0.024 + i * 0.008, 0.011 * u * u)
  mesh.scale.set(size, size * 1.406, 1)
  mesh.rotation.set(-PI / 2, 0, n === 1 ? 0.14 : -u * 0.052)
}

// The local animation clock begins when a snapshot arrives. A slow
// network round trip must not eat the pickup or first half of the arc.
export function choreography(group, shop) {
  const flights = [],
    packets = [],
    pile = [],
    glints = []
  const origin = new T.Vector3(),
    end = new T.Vector3(),
    palm = new T.Vector3()
  let round,
    stamp,
    previewOp,
    began = 0,
    event,
    latest,
    flip = false,
    burst = false,
    oldPile = [],
    fromPile = [],
    moves = [],
    transfers = []
  const previousHands = new Map()
  function sync(t, now, clock, guests) {
    const roundId = t?.started ?? (t?.phase === 'play' ? t.round : undefined)
    if (roundId !== round) {
      round = roundId
      stamp = null
      previewOp = null
      latest = null
      previousHands.clear()
      oldPile = []
      moves = []
      transfers = []
    }
    const nextStamp = t?.localPlay?.op ?? t?.stamp
    if (!t || !round || nextStamp === stamp) return
    // Keep the same flight and the original hand position on confirmation.
    // A rejected play restores the authoritative hand without replaying the
    // preceding event. Draws and swaps still come only from the server.
    const confirmed = previewOp && t.event?.op === previewOp
    const rolledBack = previewOp && !confirmed && latest === t.event?.at
    previewOp = t.localPlay?.op
    stamp = nextStamp
    event = t.localPlay ?? t.event
    if (!confirmed) fromPile = oldPile
    oldPile = t.pile.slice()
    const opening = !rolledBack && !event && now - round < 2600 && t.phase === 'play'
    const fresh = event && (t.localPlay || confirmed || (now - event.at < 2400 && latest !== event.at))
    flip = fresh && event.kind === 'reveal'
    burst = fresh && event.kind === 'boom'
    sounded = false
    if (!previewOp) latest = event?.at
    if (!confirmed) moves = []
    transfers = []
    // A late observer who arrives during the cut must already see the cards
    // on the felt. Allow the usual small network delay for a fresh reveal.
    if (!confirmed)
      began =
        clock -
        (burst ? Math.max(0, (now - event.at) / 1000) : flip ? Math.max(0, (now - event.at - 120) / 1000) : 0)
    if (opening) {
      const players = t.seats.filter((p) => !p.wait && !p.out)
      const n = games[t.game].deal
      const step = Math.min(0.125, 1.19 / (n * players.length))
      for (let i = 0; i < n; i++)
        for (const p of players) {
          moves.push({ to: p.id, index: i, card: p.hand?.[i], at: moves.length * step, opening: true })
        }
    } else if (!confirmed && fresh && event.cards) {
      const count = event.cards.length
      // Only the holder can reconstruct the departing slots. Never put the
      // identities of face-down cards in shared animation events.
      const left = t.seats.find((p) => p.id === event.id)?.hand
      const released = left && previousHands.get(event.id)?.filter((c) => !left.includes(c))
      for (const [index, card] of event.cards.entries())
        moves.push({
          from: event.id,
          card,
          index,
          count,
          at: Math.min(0.049, 0.21 / count) * index,
          held: guests
            .get(event.id)
            ?.fan.held(card === -1 ? released?.[index] : card)
            ?.sub(group.position),
        })
    } else if (fresh && (event.kind === 'draw' || event.kind === 'shock')) {
      const p = t.seats.find((p) => p.id === event.id)
      if (p) {
        const before = previousHands.get(p.id)
        const indices = p.hand && before ? p.hand.flatMap((c, i) => (before.includes(c) ? [] : [i])) : []
        for (let j = 0; j < event.amount; j++) {
          const index = indices[j] ?? p.count - event.amount + j
          moves.push({ to: p.id, index, card: p.hand?.[index], at: Math.min(0.102, 0.75 / event.amount) * j })
        }
      }
    }
    if (fresh && event.kind === 'bottom' && t.stage === 'play') {
      const recipient = t.seats.find((p) => p.id === event.id)
      const prev = previousHands.get(event.id)
      if (recipient) {
        const index =
          recipient.hand && prev ? recipient.hand.findIndex((c) => !prev.includes(c)) : recipient.count - 1
        moves.push({ to: recipient.id, index, card: recipient.hand?.[index], at: 0.64, bottom: true })
      }
    }
    if (fresh && event.target && (event.kind === 'gift' || event.kind === 'swap')) {
      // Both directions stay face down. Only the receiving client knows
      // which slot in its sorted fan changed after a steal.
      const pass = (from, to) => {
        const dest = t.seats.find((p) => p.id === to)
        if (!dest?.count || !guests.has(from) || !guests.has(to)) return
        const swap = event.kind === 'swap'
        const before = previousHands.get(to)
        const index =
          !swap && before && dest.hand ? dest.hand.findIndex((c) => !before.includes(c)) : dest.count - 1
        transfers.push({ from, to, index, swap, amount: swap ? Math.min(3, dest.count) : 1 })
      }
      pass(event.target, event.id)
      if (event.kind === 'swap') pass(event.id, event.target)
    }
    if (!previewOp) for (const p of t.seats) if (p.hand) previousHands.set(p.id, p.hand)
  }
  function gesture(p, clock) {
    const seconds = clock - began
    const age = event?.id === p.id && (moves.length || burst) ? seconds : 10
    const throwing = !!event?.cards && age < 1
    const toss = throwing ? ease(age, 0.13, 0.33) * (1 - ease(age, 0.42, 0.79)) : 0
    const lift = throwing ? sin(PI * unit(age / 0.305)) : 0
    const receiving = moves.filter((m) => m.to === p.id)
    const transfer = transfers.find((m) => m.to === p.id)
    const catchCard = receiving.length
      ? ease(seconds, 0.145, 0.35) *
        (1 - ease(seconds, receiving.at(-1).at + 0.38, receiving.at(-1).at + 0.67))
      : 0
    return {
      toss,
      lift,
      catchCard: transfer ? ease(seconds, 0.55, 0.81) * (1 - ease(seconds, 0.9, 1.17)) : catchCard,
      age,
      kind: event?.kind,
      receive(i) {
        if (transfer && (transfer.swap || i === transfer.index)) return ease(seconds, 0.84, 0.96)
        const m = receiving.find((m) => m.index === i)
        return m ? ease(seconds - m.at, catchTime - 0.055, catchTime + 0.08) : 1
      },
    }
  }
  // A flexible sheet on the way out, flat once it has reached the felt.
  function bend(m, amount) {
    const pos = m.geometry.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j)
      pos.setZ(j, amount * (y * y - 0.11))
    }
    pos.needsUpdate = true
  }
  function sparkle(center, time, wide) {
    for (let i = 0; i < 7; i++) {
      const point = (glints[i] ??= shop.paper(group, 'gleam', 0.2, 0.2))
      const k = unit((time - (i % 3) * 0.031) / 0.294)
      const a = PI * 0.15 + i * 2.4
      const size = (0.104 + 0.08 * (i % 2)) * sin(PI * k)
      point.position.set(
        center.x + cos(a) * (wide + 0.15 * k),
        0.095 + 0.24 * k,
        center.z + sin(a) * (0.42 + 0.21 * k)
      )
      point.scale.setScalar(size)
      point.rotation.set(-1.14, 0, a + k * 0.8)
      point.visible = size > 0.002
    }
  }
  let sounded = false
  function passCards(seconds, guests, audible) {
    for (const m of packets) m.visible = false
    if (seconds < 0.32 || !transfers.length) return
    if (seconds >= 1.17) {
      transfers = []
      return
    }
    let count = 0
    for (const move of transfers) {
      const src = guests.get(move.from),
        dest = guests.get(move.to)
      if (!src || !dest) continue
      if (!move.start) {
        move.start = src.right.clone().sub(group.position)
        if (audible) paperSound('draw', audible)
      }
      end.copy(dest.right).sub(group.position)
      const dx = end.x - move.start.x,
        dz = end.z - move.start.z
      const side = 0.27 / Math.max(0.1, Math.hypot(dx, dz))
      for (let j = 0; j < move.amount; j++) {
        const u = ease(seconds - 0.028 * j, 0.32, 0.88)
        if (u <= 0 || u >= 1) continue
        const m = (packets[count++] ??= shop.paper(group, deckBack('cats'), 0.36, 0.506))
        m.visible = true
        const arc = sin(u * PI)
        m.position.lerpVectors(move.start, end, u)
        m.position.x -= dz * side * arc
        m.position.z += dx * side * arc
        m.position.y += arc * 0.27 + j * 0.012
        m.rotation.set(-PI / 2 + 0.21 * arc, 0.15 * arc, Math.atan2(dx, dz) + 0.32 * arc + j * 0.09)
      }
    }
  }
  function render(t, clock, guests, audible, overview = false) {
    for (const m of flights) m.visible = m.shadow.visible = false
    for (const m of pile) m.visible = false
    for (const m of glints) m.visible = false
    passCards(clock - began, guests, audible)
    if (!t || !round) return
    const seconds = clock - began
    if ((flip || (burst && (t.game !== 'bluff' || seconds >= blastDelay * 0.001))) && !sounded) {
      sounded = true
      if (audible) {
        if (burst && audible === 1) sound('explode')
        else paperSound('throw', audible)
      }
    }
    // A bottom draw contains a discard and a later incoming card. Only
    // outgoing cards determine when to reveal the discard on the felt.
    const last = moves.findLast((move) => move.from)
    const settled =
      !moves.length ||
      seconds > (last ? last.at + tossTime + landTime + 0.4 : moves.at(-1).at + catchTime + 0.31)
    if (last && seconds > last.at + tossTime + landTime && seconds < last.at + tossTime + landTime + 0.4) {
      sparkle(
        end.set(0, 0, 0),
        seconds - last.at - tossTime - landTime,
        t.game === 'uno' ? 0.48 : Math.min(1.56, 0.47 + 0.21 * (last.count - 1))
      )
    }
    let count = 0
    if (!settled)
      for (const move of moves) {
        const thrown = !!move.from
        const age = seconds - move.at
        if (age < 0 || (!thrown && age > catchTime) || (thrown && age > tossTime + landTime + 0.4)) continue
        // Sound follows the table clock even for a dealer behind the camera.
        if (!move.rustled && age >= (thrown ? tossTime * 0.68 : 0.025)) {
          move.rustled = true
          if (audible) paperSound(thrown ? 'throw' : move.opening ? 'deal' : 'draw', audible)
        }
        if (thrown && age >= tossTime + landTime && !move.landed) {
          move.landed = true
          if (audible) paperSound('felt', audible)
        }
        const person = guests.get(move.from || move.to)
        if (!person) continue
        if (!flights[count]) {
          const m = shop.paper(group, back, 0.48, 0.675)
          m.geometry = new T.PlaneGeometry(1, 1, 2, 8)
          m.shadow = shop.paper(group, 'shadow', 0.5, 0.62)
          flights.push(m)
        }
        const m = flights[count++],
          s = m.shadow
        const owner = t.seats.find((p) => p.id === (move.to || move.from))
        if (!owner) continue
        const a = (owner.chair * PI) / 3,
          i = move.index
        m.visible = true
        if (thrown) {
          const hold = ease(age, 0, 0.19)
          const u = unit((age - tossTime) / landTime)
          const glide = 1 - (1 - u) ** 1.62
          const arc = sin(PI * u)
          const offset = i - (move.count - 1) / 2
          // Capture the world-space palm only on release. The card can then
          // fly independently as the arm follows through and comes back.
          if (!move.release) {
            palm.copy(person.right).sub(group.position)
            palm.y += 0.33 + 0.009 * i
            palm.x += (0.061 * offset - 0.062) * cos(a) - 0.132 * sin(a)
            palm.z -= (0.061 * offset - 0.062) * sin(a) + 0.132 * cos(a)
            if (move.held) palm.lerp(move.held, 1 - hold)
            if (u > 0) move.release = palm.clone()
          }
          origin.copy(move.release || palm)
          const uno = t.game === 'uno'
          landing(m, uno ? 0 : i, uno ? 1 : move.count, overview)
          end.copy(m.position)
          const width = m.scale.x,
            spin = m.rotation.z
          const bounce = unit((age - tossTime - landTime) / 0.18)

          bend(m, 0.19 * (1 - hold) + 0.126 * arc - 0.055 * sin(PI * bounce))
          m.position.lerpVectors(origin, end, glide)
          m.position.y += arc * 0.32 + 0.026 * sin(PI * bounce) * (1 - bounce)
          m.position.x += 0.09 * arc * cos(a)
          m.position.z -= 0.09 * arc * sin(a)
          m.rotation.set(
            -PI / 2 + 0.42 * (1 - hold) + 0.19 * arc,
            0.18 * arc,
            spin + (Math.atan2(sin(a), cos(a)) - 0.22 + offset * 0.1) * (1 - glide) + 0.28 * arc
          )
          const size = lerp(0.351, width, glide)
          m.scale.set(size, size * 1.406, 1)
          m.material = shop.stock(move.card === -1 ? back : t.game + '/' + move.card)
          if (uno && u === 1 && move !== last) m.visible = false
        } else {
          const k = unit(age / catchTime),
            arc = sin(k * PI)
          bend(m, 0.15 * arc)
          const u = ease(k, 0, 1)
          if (!person.fan.target(i, end)) end.copy(person.right)
          end.sub(group.position)
          origin.set(-1.37, move.bottom ? 0.012 : 0.078, 0.17)
          if (move.bottom) origin.x -= 0.48 * arc
          m.position.lerpVectors(origin, end, u)
          m.position.y += arc * (move.opening ? 0.205 : 0.42)
          m.position.x += arc * cos(a) * 0.155
          m.position.z -= arc * sin(a) * 0.155
          const flip = move.card == null ? 0 : ease(k, 0.45, 0.85)
          m.rotation.set(-PI / 2 + 0.65 * u, (flip - (flip > 0.5 ? 1 : 0)) * PI + 0.13 * arc, 0, 'YXZ')
          m.rotateOnWorldAxis(up, a * u)
          m.rotateZ(-0.16 * (1 - u) + 0.17 * arc)
          const size = lerp(move.opening ? 0.326 : 0.52, 0.32, u)
          m.scale.set(size, size * 1.406, 1)
          m.material = shop.stock(flip > 0.5 ? t.game + '/' + move.card : deckBack(t.game))
        }
        if (m.visible && m.position.y < 0.8) {
          const size = m.scale.x * (1.3 - 0.66 * m.position.y)
          s.visible = true
          s.position.set(m.position.x, 0.016, m.position.z)
          s.scale.set(size, size * 1.35, 1)
          s.rotation.z = m.rotation.z
        }
      }
    const faces = last && !settled ? (seconds < tossTime + landTime ? fromPile : []) : t.pile
    for (const [i, c] of faces.entries()) {
      const m = (pile[i] ??= shop.paper(group, back, 1, 1))
      landing(m, i, faces.length, overview)
      const u = flip ? ease(seconds - i * 0.12, 0, 0.53) : 1
      if (u < 1) {
        m.position.y += 0.42 * sin(PI * u)
        m.rotation.y = PI * (u > 0.5 ? u - 1 : u)
      }
      m.material = shop.stock(c === -1 || u < 0.5 ? back : t.game + '/' + c)
      m.visible = true
    }
    if (settled && moves.length) moves = []
  }
  return { sync, gesture, render }
}
const up = new T.Vector3(0, 1, 0)
