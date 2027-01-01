import assert from 'node:assert/strict'
import test from 'node:test'
import { connect, preview, tableClock } from '../src/cafe/connection.js'
import { tables } from '../src/cafe/room.js'
import { antics, impact } from '../src/cafe/playthings.js'

function transport(t) {
  const { fetch: previous } = globalThis
  globalThis.location = { protocol: 'https:' }
  globalThis.window = new EventTarget()
  const seen = [],
    requests = [],
    out = [],
    delivered = [],
    errors = []
  globalThis.fetch = (url, init) =>
    new Promise((resolve) => requests.push({ signal: init.signal, cmd: JSON.parse(init.body), resolve }))
  const link = {
    send(packet) {
      out.push(packet)
      return true
    },
  }
  const client = connect(
    {},
    (s, c) => {
      seen.push(s)
      delivered.push([s.revision, c.type])
    },
    (msg, cmd) => {
      if (cmd) errors.push(cmd)
    },
    1,
    link
  )
  t.after(() => {
    client.close()
    globalThis.fetch = previous
    delete globalThis.window
    delete globalThis.location
  })
  const state = (revision) => ({ revision, visitors: [], tables: tables(), now: 100 + revision })
  const reply = (revision, packet, floor = 1) =>
    link.receive({ floor, rid: packet?.rid, state: state(revision) })
  return { client, link, requests, out, delivered, errors, reply, state, seen }
}
test('A dropped socket preserves the command, skips stale frames and resumes live turns', async (t) => {
  const { client, link, requests, out, delivered, errors, reply, state } = transport(t)
  reply(10, out[0])
  client.send({ type: 'play', cards: [10], stamp: 56, startedAt: 105 })
  assert(!('startedAt' in out[1].cmd))
  assert.equal(requests.length, 0)
  link.lost()
  assert.equal(requests[0].cmd.op, out[1].cmd.op)
  assert.match(out[1].cmd.op, /^[a-f0-9]{24}$/)
  reply(12)
  reply(11)
  requests[0].resolve(Response.json(state(11)))
  await new Promise(setImmediate)
  reply(11, out[1])
  reply(10)
  reply(20, null, 2)
  link.resume()
  reply(14)
  reply(13, out.at(-1))
  assert.deepEqual(delivered, [
    [10, 'sync'],
    [12, 'play'],
    [14, 'sync'],
  ])
  assert.deepEqual(errors, [])
  client.close()
  assert.equal(link.receive, undefined)
})
test('HTTP takes over a silent connection once, a late acknowledgement cancels the fallback', async (t) => {
  const { client, requests, out, delivered, errors, reply, state } = transport(t)
  reply(7, out[0])
  client.send({ type: 'prank', item: 'bomb' })
  await new Promise((resolve) => setTimeout(resolve, 720))
  assert.equal(requests.length, 1)
  assert.equal(requests[0].cmd.op, out[1].cmd.op)
  reply(8, out[1])
  assert.equal(requests[0].signal.aborted, true)
  client.send({ type: 'draw', stamp: 60 })
  requests[0].resolve(Response.json(state(8)))
  await new Promise(setImmediate)
  reply(9, out[2])
  assert.deepEqual(delivered, [
    [7, 'sync'],
    [8, 'prank'],
    [9, 'draw'],
  ])
  assert.deepEqual(errors, [])
})
test('A slow confirmation cannot re-launch a throw or cross the same impact twice', () => {
  let elapsed = 0
  const clock = tableClock(() => elapsed)
  const a = { id: '000001', chair: 0 },
    b = { id: '000002', chair: 3 }
  const initial = { id: a.id, now: 10000, tables: [{ phase: 'wait', round: 0, game: 'cats', seats: [a, b] }] }
  clock.sync(initial)
  const cmd = clock.intent('prank', { target: b.id, item: 'bomb', round: 0 })
  const first = preview(initial, {}, [cmd], clock.read()).tables[0]
  elapsed = 1410
  assert.equal(impact(first, b.id, clock.read()).item, 'bomb')
  const before = clock.read()
  // Server saw the request 900 ms late. A response or a repeat sync must
  // not change the local projectile's release time or restart the hit.
  const late = structuredClone(initial)
  late.now = 10900
  late.tables[0].pranks = [{ ...first.pranks[0], at: 10900, op: cmd.op }]
  for (const rtt of [1410, 40, 920]) {
    const incoming = structuredClone(late)
    clock.sync(incoming, rtt)
    const t = incoming.tables[0]
    assert.equal(t.pranks[0].at, 10000)
    assert.equal(t.pranks[0].serverAt, 10900)
    assert(!antics(t, a, clock.read()))
    assert(impact(t, b.id, clock.read()))
    assert(clock.read() >= before)
    elapsed += 350
  }
  elapsed = 5000
  assert(!impact(first, b.id, clock.read()))
  // A recipient seeing a delayed old sync also keeps moving forwards.
  const remote = tableClock(() => elapsed)
  remote.sync({ ...initial, id: b.id })
  elapsed += 1400
  const hit = remote.read()
  remote.sync({ ...initial, id: b.id, now: 10300 }, 2100)
  assert(remote.read() >= hit)
  assert(impact(first, b.id, remote.read()))
})

test('Incremental frames keep other tables intact and recover a skipped revision with a full read', (t) => {
  const { link, client, reply, out, seen } = transport(t)
  reply(2, out[0])
  const change = (revision, slot, rid) =>
    link.receive({
      floor: 1,
      rid,
      state: { indices: [slot], revision, now: 102 + revision, tables: [{ stamp: revision }] },
    })
  change(3, 7)
  client.send({ type: 'wave' })
  assert.equal(out[1].base, 3)
  change(4, 0, out[1].rid)
  assert.equal(seen[2].tables[0].stamp, 4)
  assert.equal(seen[2].tables[7].stamp, 3)
  assert.equal(seen[1].tables[0], null)
  change(6, 2)
  assert.equal(seen.length, 3)
  assert.equal(out[2].cmd.type, 'sync')
  reply(7, out[2])
  change(6, 5)
  change(8, 1)
  assert.equal(seen.at(-1).tables[1].stamp, 8)
  assert.equal(seen.at(-1).tables[5], null)
})
test('Socket recovery completes an in-flight action even while HTTP is blocked', (t) => {
  const { link, client, reply, out, requests, delivered } = transport(t)
  reply(1, out[0])
  client.send({ type: 'draw', stamp: 3 })
  link.lost()
  link.resume()
  assert.equal(out.length, 3)
  assert.equal(out[2].rid, out[1].rid)
  assert.equal(out[2].cmd.op, out[1].cmd.op)
  reply(2, out[2])
  assert(requests[0].signal.aborted)
  reply(2, out[1])
  assert.deepEqual(delivered, [
    [1, 'sync'],
    [2, 'draw'],
  ])
})

test('A hidden page signals away once, stops polling and refreshes the seat on wake', async (t) => {
  const doc = (globalThis.document = new EventTarget())
  t.after(() => delete globalThis.document)
  const { client, out, requests, reply, delivered } = transport(t)
  reply(1, out[0])
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('pagehide'))
  client.moved()
  assert.equal(out.length, 1)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].cmd.type, 'away')
  doc.hidden = false
  window.dispatchEvent(new Event('pageshow'))
  assert.equal(out[1].cmd.type, 'sync')
  assert.equal(out[1].cmd.session, requests[0].cmd.session)
  assert(out[1].cmd.cycle > requests[0].cmd.cycle)
  reply(3, out[1])
  assert.deepEqual(delivered, [
    [1, 'sync'],
    [3, 'sync'],
  ])
})
