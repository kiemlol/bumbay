import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { createLobby, sleepLease } from '../server/live.js'
import { realtime } from '../src/phone/live.js'

const tab = 'a'.repeat(24)
const pose = {
  zone: 'port',
  x: -13,
  z: 22.75,
  y: 1.2,
  ground: 0.35,
  pet: 4,
  a: 1,
  wear: [2, 0, 0, 0],
  mode: 'selfie',
  record: true,
  on: false,
  vy: 4,
  punch: 1,
  sprinting: true,
  dance: [1.45, 0.8],
}
test('Only a living hidden page renews a nap. An expired sleeper frees the last slot.', async (t) => {
  let now = 1000
  const lobby = createLobby({ clock: () => now, tickRate: 200, capacity: 2 })
  t.after(() => lobby.close())
  const observe = async () => await lobby.pulse('watcher', { tab, pose }).json()
  const packet = { tab, pose }
  const sleep = { ...packet, revision: 1, sleeping: true }
  lobby.pulse('cat', packet)
  const id = (await observe()).peers[0].id
  assert.ok(lobby.canSelect('cat', tab))
  lobby.pulse('cat', sleep)
  // An old HTTP frame overtaken by the sleep signal must not wake the cat.
  lobby.pulse('cat', { ...packet, pose: { ...pose, x: 50 } })
  const [p] = (await observe()).peers
  assert.deepEqual([p.id, p.x, p.z, p.y, p.pet, p.a, p.sleeping], [id, -13, 22.75, 0.35, 4, 1, true])
  assert.deepEqual(
    [p.on, p.vy, p.punch, p.sprinting, p.dance, p.mode, p.record],
    [true, 0, 0, false, null, '', false]
  )
  assert.equal(lobby.canSelect('cat', tab), false)
  now += sleepLease - 50
  assert.equal((await observe()).count, 2)
  assert.equal(lobby.arrival('late'), null)
  lobby.pulse('cat', sleep)
  now += sleepLease - 10
  await wait(22)
  assert.equal((await observe()).peers[0].id, id)
  now += 10
  await wait(22)
  assert.equal((await observe()).count, 1)
  assert.ok(lobby.arrival('late'))
  lobby.pulse('cat', sleep)
  assert.equal((await observe()).peers.length, 0)
  lobby.pulse('cat', { ...packet, revision: 2 })
  const awake = (await observe()).peers[0]
  assert.notEqual(awake.id, id)
  assert.ok(!awake.sleeping)
})

test('Foreground tabs win, sleep and wake packets cannot race, and closing releases a sleeper', async (t) => {
  const lobby = createLobby()
  t.after(() => lobby.close())
  const packet = { tab, pose }
  const snooze = { ...packet, revision: 1, sleeping: true }
  const observe = async (zone = 'port') => await lobby.pulse('B', { tab, pose: { ...pose, zone } }).json()
  lobby.pulse('A', packet)
  lobby.pulse('A', snooze)
  const original = (await observe()).peers[0].id
  const altTab = 'c'.repeat(24)
  lobby.pulse('A', { tab: altTab, pose: { ...pose, zone: 'garage' } })
  assert.equal((await observe()).peers.length, 0)
  assert.equal((await observe('garage')).count, 2)
  lobby.pulse('A', { tab: altTab, leave: true, revision: 1 })
  lobby.pulse('A', { ...packet, revision: 2 })
  lobby.pulse('A', snooze)
  lobby.pulse('A', { tab, leave: true, revision: 1 })
  const [awake] = (await observe()).peers
  assert.ok(!awake.sleeping)
  assert.equal(awake.id, original)
  lobby.pulse('A', { ...snooze, revision: 3 })
  lobby.pulse('A', { tab, leave: true, revision: 4 })
  assert.equal((await observe()).count, 1)
})

function fakeBrowser(t) {
  const doc = new EventTarget(),
    win = new EventTarget()
  doc.hidden = false
  const sessions = [],
    notifications = []
  class Socket {
    constructor() {
      sessions.push(this)
      this.readyState = 0
      this.bufferedAmount = 0
      this.sent = []
    }
    send(s) {
      this.sent.push(JSON.parse(s))
    }
    close() {
      this.readyState = 3
      this.onclose?.()
    }
  }
  for (const [name, value] of Object.entries({
    document: doc,
    window: win,
    location: new URL('https://local.test'),
    WebSocket: Socket,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else delete globalThis[name]
    })
  }
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 10000 })
  return { doc, win, sessions, notifications }
}

test('corrections for already queued poses cannot rewind an active client twice', (t) => {
  const { sessions } = fakeBrowser(t)
  const received = []
  const live = realtime({ correct: (fix) => received.push(fix.seq) }, tab, async () => ({}))
  t.after(() => live.stop())
  const send = (x) => live.send(Date.now(), 'port', () => ({ ...pose, x }))
  send(0)
  const [socket] = sessions
  socket.readyState = 1
  socket.onopen()
  const correct = (seq, reason = 'speed') =>
    socket.onmessage({ data: JSON.stringify({ correction: { seq, reason } }) })
  for (let x = 1; x <= 4; x++) {
    t.mock.timers.tick(67)
    send(x)
  }
  assert.equal(socket.sent.at(-1).seq, 5)
  correct(2)
  correct(4)
  correct(5)
  assert.deepEqual(received, [2])
  t.mock.timers.tick(67)
  send(6)
  correct(6)
  correct(6, 'settle')
  assert.deepEqual(received, [2, 6, 6])
})

test('Suspension notifies peers without a render frame. A restored page resumes even if the old socket died', async (t) => {
  const { doc, win, sessions, notifications } = fakeBrowser(t)
  const live = realtime({}, tab, async (p) => notifications.push(p))
  t.after(() => live.stop())
  live.send(Date.now(), 'port', () => pose)
  const [socket] = sessions
  socket.readyState = 1
  socket.onopen()
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  doc.dispatchEvent(new Event('freeze'))
  assert.deepEqual(
    socket.sent.map((s) => s.sleeping),
    [false, true]
  )
  assert.equal(notifications.length, 1)
  assert.equal(notifications[0].revision, 1)
  assert.equal(notifications[0].tab, tab)
  socket.close()
  t.mock.timers.tick(60000)
  assert.ok(notifications.length >= 2)
  assert.equal(sessions.length, 1)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(sessions.length, 2)
  sessions[1].readyState = 1
  sessions[1].onopen()
  const first = sessions[1].sent[0]
  assert.equal(first.sleeping, false)
  assert.equal(first.revision, 2)
  assert.equal(first.tab, tab)
  const old = notifications.length
  t.mock.timers.tick(25000)
  assert.equal(notifications.length, old)
  win.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }))
  assert.equal(notifications.at(-1).sleeping, true)
  win.dispatchEvent(new Event('pageshow'))
  sessions[2].readyState = 1
  sessions[2].onopen()
  win.dispatchEvent(new Event('pagehide'))
  assert.ok(notifications.at(-1).leave)
  assert.equal(sessions[2].readyState, 3)
})
test('a vehicle request is transmitted at mount and dismount, not on every motion sample', (t) => {
  const { sessions } = fakeBrowser(t)
  const state = { wardrobeRevision: 7 }
  const live = realtime(state, tab, async () => ({}))
  t.after(() => live.stop())
  const sample = (x, intent = {}) => live.send(Date.now(), 'port', () => ({ ...pose, x, intent }))
  sample(0)
  const [s] = sessions
  s.readyState = 1
  s.onopen()
  assert.equal(s.sent[0].wardrobeRevision, 7)
  const bike = { kind: 1, tandem: true }
  t.mock.timers.tick(70)
  sample(1, bike)
  assert.deepEqual(s.sent.at(-1).drive, bike)
  s.onmessage({ data: JSON.stringify({ personal: { drive: bike } }) })
  assert.deepEqual(state.confirmedRide, bike)
  for (let i = 2; i < 42; i++) {
    t.mock.timers.tick(70)
    sample(i, bike)
    assert.equal(s.sent.at(-1).drive, undefined)
    assert.equal(s.sent.at(-1).pose.intent.kind, undefined)
    assert.equal(s.sent.at(-1).wardrobeRevision, undefined)
  }
  t.mock.timers.tick(70)
  sample(42)
  assert.equal(s.sent.at(-1).drive, null)
})
