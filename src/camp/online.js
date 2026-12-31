import { tackleBag, species } from './lake.js'

// This projection never reads or writes the device journal. Advance the
// cursor only on complete pages: a live receipt may overtake an earlier page.
export function onlineJournal(me, request = fetch) {
  const bag = tackleBag()
  const entries = new Map()
  function apply(records = []) {
    for (const { species: id, total, cm, weight } of records) {
      // A page requested before a catch can arrive after its live receipt.
      if ((bag.book.fish[id]?.count ?? 0) < total) bag.book.fish[id] = { count: total, cm, kg: weight / 100 }
    }
  }
  let cursor = 0,
    pending
  function receive([id, kind, cm, weight]) {
    if (entries.has(id)) return entries.get(id)
    const item = { fish: species[kind], cm, kg: weight / 100, receipt: id }
    bag.catches.push(item)
    entries.set(id, item)
    return item
  }
  async function load() {
    for (;;) {
      const res = await request('/api/fishing?after=' + cursor, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw Error('journal')
      const { me: owner, rows, records, more } = await res.json()
      if (owner !== me) throw Error('account')
      apply(records)
      const before = entries.size
      for (const row of rows) {
        receive(row)
        cursor = row[0]
      }
      if (before !== entries.size) {
        bag.catches.sort((a, b) => a.receipt - b.receipt)
        bag.changed?.()
      }
      if (!more) break
    }
    bag.failed = false
  }
  bag.refresh = () =>
    (pending ??= load()
      .catch(() => {
        bag.failed = true
      })
      .finally(() => {
        pending = null
        bag.changed?.()
      }))
  bag.connect = (state) => {
    state.syncFish = bag.refresh
    state.receiveFish = (message) => {
      if (message.row) {
        if (me !== message.me) return state.line?.interrupted()
        apply(message.records)
        message.prize = receive(message.row)
        bag.changed?.()
      }
      state.line?.receive(message)
    }
    bag.attach = (line, player) => {
      const remote = remoteLine(line, player, state)
      state.line = line.remote = remote
    }
    bag.refresh()
  }
  return bag
}

let serial = 0
const lost = 'Mất kết nối · Hãy thử câu lại'
const errors = {
  'fish-bank': 'Hãy đứng yên sát bờ hoặc trên bến',
  'fish-busy': 'Tài khoản đang câu ở cửa sổ khác',
  'fish-rod': 'Cần câu không hợp lệ',
}

// Keep the existing Angler for animation, the local aim preview, stow,
// trophy and recast. Online, its random and reel simulation never run.
export function remoteLine(line, player, transport) {
  let turn, id, seq, pending, target, last, started
  const now = () => performance.now()
  function clear() {
    turn = id = pending = target = undefined
    seq = 0
  }
  function cancel() {
    if (turn) transport.sendFish?.({ op: 'cancel', turn })
    clear()
  }
  function interrupted() {
    if (turn && !pending?.prize) pending = { state: 'miss', note: lost }
  }
  function send(op, fields) {
    if (!transport.sendFish?.({ turn, op, ...fields })) interrupted()
  }
  function pull(op) {
    if (id) send(op, { id, seq: ++seq })
  }
  function press() {
    if (pending) return
    if (line.state === 'roam' || line.state === 'ready') {
      line.down(player)
      if (line.state !== 'aim') return
      clear()
      line.climate = null
      line.ripple = 0
      started = last = now()
      turn = ++serial
      send('aim', { rod: line.rod.id })
    } else if (line.state === 'bite' || line.state === 'fight') {
      line.held = true
      pull('pull')
    } else if (line.state === 'wait') pull('pull')
  }
  function release() {
    if (!turn || pending) return
    if (line.state === 'aim') {
      // Draw the splash immediately. Only the server can accept this target.
      line.mark = line.waters.target(player, line.angle, line.power, line.rod)
      const dry = !line.mark
      line.mark ??= line.waters.toss(player, line.angle, line.power, line.rod)
      line.set(dry ? 'ground' : 'wait')
      last = now()
      send('cast', { offset: line.angle - line.heading })
    } else if (line.held) pull('ease')
    line.held = false
  }
  function receive(frame) {
    if (!turn || frame.turn !== turn || pending?.prize) return
    last = now()
    if (frame.error) {
      if (frame.error !== 'fish-phase' && pending?.state !== 'miss')
        pending = { state: 'miss', note: errors[frame.error] ?? 'Đã thu dây · Hãy thử lại' }
    } else if (frame.state === 'aim') id = frame.id
    else if (frame.mark) {
      line.mark = frame.mark
      line.angle = frame.mark.angle
      line.power = frame.power
      line.climate = frame.climate
      line.state = frame.state
    } else if (frame.ripple != null) line.ripple = frame.ripple
    else if (frame.state === 'bite' || frame.reel) {
      // Deliver the strike cue and tension warning even between slow WebGL
      // frames. The rod, line and bob continue blending at the render rate.
      if (line.state !== frame.state) line.set(frame.state)
      if (frame.reel) {
        target = frame.reel
        if (!line.bob) blendReel(0)
      }
      line.remote?.signal?.(frame.state)
    } else pending = frame
  }
  function tick(dt) {
    if (!turn) return false
    if (now() - last > (line.state === 'aim' ? 35000 : 10500)) {
      interrupted()
      transport.syncFish?.()
    }
    const frame = pending
    pending = null
    if (frame) {
      if (frame.state === 'miss') {
        clear()
        line.lose(frame.note)
        return true
      }
      if (frame.state === 'caught') {
        clear()
        line.held = false
        line.prize = frame.prize
        line.record = frame.record
        line.progress = 1
        line.set('caught')
        return true
      }
    }
    if (line.state === 'aim') {
      line.time = (now() - started) / 1000
      line.power = 0.5 - 0.5 * Math.cos(2.25 * line.time)
    } else line.time += dt
    line.age += dt
    if (target) blendReel(dt)
    return true
  }
  function blendReel(dt) {
    const [strain, pull, progress, span, side, bearing, crank, slack] = target
    const blend = line.bob ? 1 - Math.exp(-dt * 23) : 1
    const mix = (a, b) => (a ?? b) + (b - (a ?? b)) * blend
    line.strain = mix(line.strain, strain)
    line.pull = mix(line.pull, pull)
    line.progress = mix(line.progress, progress)
    line.crank = mix(line.crank, crank)
    line.slack = slack
    line.bearing = bearing
    const bob = (line.bob ??= {})
    bob.span = mix(bob.span, span)
    bob.side = mix(bob.side, side)
    const dx = Math.sin(line.angle),
      dz = Math.cos(line.angle)
    bob.x = player.x + dx * bob.span + dz * bob.side
    bob.z = player.z + dz * bob.span - dx * bob.side
  }
  return {
    get tension() {
      return target?.[0]
    },
    press,
    release,
    receive,
    tick,
    cancel,
    interrupted,
    dispose() {
      cancel()
      transport.line = line.remote = null
    },
  }
}
