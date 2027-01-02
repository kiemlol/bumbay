import { speaker } from '../src/station.js'
import { test } from 'node:test'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import { bayServer } from '../server/vm.js'
const origin = 'https://bay.test'
const invite = 'BAYTESTA1234'
async function fixture(t, badgeInvite) {
  const dir = mkdtempSync(join(process.cwd(), 'vm-test-'))
  writeFileSync(join(dir, 'index.html'), '<head></head>ready for players')
  writeFileSync(join(dir, 'sample.m4a'), '0123456789')
  mkdirSync(join(dir, 'radio'))
  writeFileSync(join(dir, 'radio', 'christmas.m4a'), '0123456789')
  for (const name of ['crew.glb', 'cafe.bin', 'cats-first.webp']) writeFileSync(join(dir, name), 'fixture')
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'assets', 'cup-0123456789abcd.html'), '<head></head>race')
  const secret = randomBytes(32).toString('hex')
  let app, url
  async function start(adminInvite = badgeInvite) {
    if (app) await app.close()
    app = bayServer({ origin, invite, adminInvite, secret, root: dir, database: join(dir, 'state.db') })
    app.server.listen(0, '127.0.0.1')
    await once(app.server, 'listening')
    url = 'http://127.0.0.1:' + app.server.address().port
  }
  await start()
  t.after(async () => {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  })
  function post(route, body, cookie = '', extra = {}) {
    return fetch(url + route, {
      method: 'POST',
      headers: { origin, cookie, 'content-type': 'application/json', ...extra },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  }
  async function joinGame() {
    const r = await post('/api/join', invite)
    assert.equal(r.status, 204)
    const sc = r.headers.get('set-cookie')
    assert.match(sc, /HttpOnly.*Secure/)
    return sc.split(';')[0]
  }
  return {
    start,
    post,
    joinGame,
    get: (p, cookie = '', extra = {}) => fetch(url + p, { headers: { cookie, ...extra } }),
    socket: (cookie, site = origin) =>
      new WebSocket(url.replace('http', 'ws') + '/api/live', { headers: { cookie, origin: site } }),
  }
}
test('VM protects the game, handles logins, ignores injected identity and restores player saves', async (t) => {
  const { get, post, joinGame, start } = await fixture(t)
  assert.match(await (await get('/')).text(), /Mã mời/)
  assert.equal((await get('/healthz')).status, 200)
  assert.equal((await post('/api/join', 'invalid')).status, 403)
  assert.equal((await post('/api/join', invite, '', { origin: 'https://elsewhere.test' })).status, 403)
  const forge = { 'oai-authenticated-user-id': 'same-visitor' }
  assert.equal((await post('/api/phone', { type: 'sync' }, '', forge)).status, 401)
  const a = await joinGame(),
    b = await joinGame()
  const page = await get('/', a)
  assert.match(page.headers.get('cache-control'), /private, no-store/)
  assert.equal(page.headers.get('x-frame-options'), 'DENY')
  const racePage = await get('/assets/cup-0123456789abcd.html', a)
  assert.equal(racePage.status, 200)
  assert.equal(racePage.headers.get('x-frame-options'), 'SAMEORIGIN')
  const html = await page.text()
  assert.match(html, /ready for players/)
  const initial = JSON.parse(decodeURIComponent(html.match(/name="bay-station" content="([^"]+)"/)[1]))
  const station = await (await get('/api/radio', a)).json()
  assert.equal(initial.track, station.track)
  const version = initial.recordings.christmas
  assert.match(version, /^10-\d+$/)
  const song = '/radio/christmas.m4a?v=' + version
  assert.equal((await get(song)).status, 401)
  assert.match((await get(song + 'x', a)).headers.get('cache-control'), /private, no-cache/)
  const piece = await get(song, a, { Range: 'bytes=3-6' })
  assert.equal(piece.status, 206)
  assert.match(piece.headers.get('cache-control'), /private, max-age=31536000, immutable/)
  assert.equal(await piece.text(), '3456')
  assert.equal(initial.started, station.started)
  assert.ok(initial.now >= initial.started && initial.now <= station.now)
  assert.equal((await get('/index.html', a + 'X')).status, 200)
  assert.match(await (await get('/index.html', a + 'X')).text(), /Mã mời/)
  assert.equal((await get('/server/vm.js', a)).status, 404)
  const sync = async (who) => (await post('/api/phone', { type: 'sync' }, who, forge)).json()
  const me = (await sync(a)).me
  assert.notEqual(me, (await sync(b)).me)
  const car = async (who) => (await post('/api/phone', { type: 'fleet' }, who)).json()
  await post('/api/phone', { type: 'buyCar', kind: 5 }, a)
  assert.ok((await car(a)).owned.includes(5))
  assert.ok(!(await car(b)).owned.includes(5))
  const chat = await post('/api/phone', { type: 'send', body: 'Chào Bơ', to: (await sync(b)).me }, a)
  assert.equal(chat.status, 200)
  const visit = { type: 'sync', pose: { x: 2, z: 2 }, floor: 1, token: 'a'.repeat(48) }
  await post('/api/cafe', visit, a)
  assert.equal((await (await post('/api/cafe', visit, b)).json()).visitors.length, 2)
  await start()
  assert.equal((await sync(a)).me, me)
  assert.ok((await sync(b)).mail.some((m) => m.body === 'Chào Bơ'))
  assert.ok((await car(a)).owned.includes(5))
})
test(
  'Same-zone WebSockets and fallback see the same bounded visitor, never credentials',
  { timeout: 6000 },
  async (t) => {
    const { socket, post, joinGame } = await fixture(t)
    const a = await joinGame(),
      b = await joinGame()
    for (const bad of [socket(''), socket(a, 'https://elsewhere.test')]) {
      const [, res] = await once(bad, 'unexpected-response')
      assert.equal(res.statusCode, 403)
      res.resume()
    }
    const s = socket(a)
    await once(s, 'open')
    const packet = (tab, zone, x) => ({
      type: 'pulse',
      tab: tab.repeat(24),
      pose: { x, y: 0, z: 0, a: 0, pet: 3, zone, secret: 'x', mode: 'selfie', punch: 1.5 },
    })
    s.send(JSON.stringify(packet('a', 'port', 1)))
    await once(s, 'message')
    const fallback = async (zone) => (await post('/api/phone', packet('b', zone, 4), b)).json()
    assert.equal((await fallback('lake')).peers.length, 0)
    const event = new Promise((resolve) =>
      s.on('message', (bytes) => {
        const m = JSON.parse(bytes)
        if (m.peers.length) resolve(m)
      })
    )
    const { peers } = await fallback('port')
    assert.equal(peers[0].punch, 1)
    assert.equal(peers[0].secret, undefined)
    assert.equal((await event).peers[0].x, 4)
    assert.equal((await fallback('garage')).peers.length, 0)
    const arrived = new Promise((resolve) =>
      s.on('message', (bytes) => {
        const msg = JSON.parse(bytes)
        if (msg.zone === 'garage' && msg.peers.length) resolve(msg)
      })
    )
    s.send(JSON.stringify(packet('a', 'garage', 9)))
    assert.equal((await arrived).peers[0].x, 4)
    assert.equal((await fallback('garage')).peers[0].x, 9)
    assert.equal((await fallback('port')).peers.length, 0)
    s.send(JSON.stringify(packet('a', 'elsewhere', 3)))
    const [status] = await once(s, 'close')
    assert.equal(status, 1008)
  }
)

test('Concurrent arrivals have separate clear ground and cannot read the guest session of a neighbour', async (t) => {
  const { post, joinGame } = await fixture(t)
  const { blocked } = await import('../src/town.js')
  assert.equal((await post('/api/arrival', '')).status, 401)
  const users = await Promise.all(Array.from({ length: 40 }, () => joinGame()))
  const spots = await Promise.all(users.map(async (who) => (await post('/api/arrival', '', who)).json()))
  for (const [i, spot] of spots.entries()) {
    assert.deepEqual(Object.keys(spot).sort(), ['x', 'z'])
    assert.equal(blocked(spot.x, spot.z, 1), false)
    assert.ok(spots.slice(0, i).every((q) => Math.hypot(q.x - spot.x, q.z - spot.z) > 1.95))
  }
})

test(
  'VM counts people across activities and streams all nearby and far guests, with no near exclusion',
  { timeout: 12000 },
  async (t) => {
    const { peerFrames } = await import('../src/remote.js')
    const { socket, joinGame, post } = await fixture(t)
    const cookies = await Promise.all(Array.from({ length: 8 }, joinGame))
    const clients = await Promise.all(
      [...cookies, cookies[1]].map(async (cookie, i) => {
        const s = socket(cookie)
        await once(s, 'open')
        const send = (zone, x, motion = {}) =>
          s.send(
            JSON.stringify({
              wire: 2,
              tab: String(i).repeat(24),
              pose: {
                zone,
                x,
                z: 0,
                y: 0,
                a: 0,
                pet: 3,
                hand: [1, 2, 3],
                token: 'secret',
                look: 0.5,
                ...motion,
              },
            })
          )
        return { s, send }
      })
    )
    const decode = peerFrames()
    const seen = []
    clients[0].s.on('message', (data) => {
      const packet = JSON.parse(data)
      seen.push({ count: packet.count, peers: decode(packet), zone: packet.zone })
    })
    async function waitFor(check) {
      for (let i = 0; i < 120; i++) {
        if (seen.length && check(seen.at(-1))) return seen.at(-1)
        await new Promise((r) => setTimeout(r, 15))
      }
      assert.fail('Missing expected snapshot. Last was ' + JSON.stringify(seen.at(-1)))
    }
    clients.forEach(({ send }, i) => send('port', [0, 0.01, 0, 4, 8, 10, 45, 60, 0.01][i]))
    const all = await waitFor((p) => p.count === 8 && p.peers.length === 7)
    assert.deepEqual(
      all.peers.map((p) => p.x).sort((a, b) => a - b),
      [0, 0.01, 4, 8, 10, 45, 60]
    )
    clients[4].send('away', 0)
    await waitFor((p) => p.count === 8 && p.peers.length === 6)
    clients[0].send('garage', -15, { z: 15 })
    clients[2].send('garage', 15, { z: -15, dance: [1, 0.8] })
    const hall = await waitFor((p) => p.zone === 'garage' && p.peers.length === 1)
    assert.equal(hall.peers[0].z, -15)
    assert.deepEqual(hall.peers[0].dance, [1, 0.8])
    clients[0].send('casino1', -21, { z: 13 })
    clients[2].send('casino1', 21, { z: -10, dance: [2, 1] })
    clients[3].send('casino2', 3)
    const cafe = await waitFor((p) => p.zone === 'casino1' && p.count === 8 && p.peers.length === 1)
    const http = await post('/api/cafe', { type: 'sync', floor: 1, pose: { x: 2, pet: 3 } }, cookies[2])
    assert.equal(cafe.peers[0].id, (await http.json()).id)
    assert.equal(cafe.peers[0].token, undefined)
    assert.equal(cafe.peers[0].hand, undefined)
    assert.deepEqual(cafe.peers[0].dance, [2, 1])
    assert.equal(cafe.peers[0].z, -10)
    clients[2].send('casino1', 20, { swing: -0.87 })
    const changed = await waitFor((p) => p.peers[0]?.x === 20)
    assert.equal(changed.peers[0].swing, -0.87)
    assert.equal(changed.peers[0].dance, null)
    assert.equal(changed.peers[0].hand, undefined)
    clients[0].send('casino2', 0)
    const vip = await waitFor((p) => p.zone === 'casino2' && p.peers.length === 1)
    assert.match(vip.peers[0].id, /^v-/)
    assert.doesNotMatch(vip.peers[0].name, /NaN/)
    clients[3].s.close()
    await waitFor((p) => p.count === 7 && p.peers.length === 0)
  }
)

test(
  'A slow frame does not drop an otherwise responsive socket or change its avatar ID',
  { timeout: 32000 },
  async (t) => {
    const { socket, post, joinGame } = await fixture(t)
    const a = await joinGame(),
      b = await joinGame()
    const client = socket(a)
    await once(client, 'open')
    const packet = (id) => ({
      type: 'pulse',
      tab: id.repeat(24),
      pose: { zone: 'port', x: 0, y: 0, z: 0, a: 0, pet: 1 },
    })
    client.send(JSON.stringify(packet('a')))
    await once(client, 'message')
    const observe = async () => (await (await post('/api/phone', packet('b'), b)).json()).peers[0]?.id
    const original = await observe()
    assert.ok(original)
    await new Promise((resolve) => setTimeout(resolve, 17700))
    assert.equal(client.readyState, 1)
    assert.equal(await observe(), original)
    client.close()
  }
)

test(
  'The shared station accepts changes only at the speaker, broadcasts and persists the epoch',
  { timeout: 8000 },
  async (t) => {
    const { socket, get, post, joinGame, start } = await fixture(t)
    const a = await joinGame(),
      b = await joinGame()
    const tab = 'a'.repeat(24)
    const move = (x, zone = 'port') =>
      post(
        '/api/phone',
        { type: 'pulse', tab, pose: { zone, x, z: speaker.z - 2.4, y: 0, a: 0, pet: 3, dance: [1, 0.8] } },
        a
      )
    const select = (track = 'chill', who = a) => post('/api/radio', { tab, track }, who)
    assert.equal((await get('/api/radio')).status, 401)
    const first = await (await get('/api/radio', b)).json()
    assert.equal(first.track, 'christmas')
    assert.ok(first.now >= first.started)
    await move(0)
    assert.equal((await select()).status, 403)
    await move(speaker.x, 'lake')
    assert.equal((await select()).status, 403)
    assert.equal((await (await move(speaker.x)).json()).radio.started, first.started)
    assert.equal((await select('unlisted')).status, 400)
    assert.equal((await select('chill', b)).status, 403)
    const s = socket(b)
    await once(s, 'open')
    s.send(JSON.stringify({ tab: 'b'.repeat(24), pose: { zone: 'port', x: 0, y: 0, z: 5, a: 0, pet: 2 } }))
    const initial = JSON.parse((await once(s, 'message'))[0])
    assert.equal(initial.radio.started, first.started)
    assert.deepEqual(initial.peers[0].dance, [1, 0.8])
    const changed = new Promise((resolve) =>
      s.on('message', (data) => {
        const m = JSON.parse(data)
        if (m.radio?.track === 'chill') resolve(m.radio)
      })
    )
    const chosen = await (await select()).json()
    assert.equal(chosen.track, 'chill')
    assert.ok(chosen.started > first.started)
    assert.equal((await changed).started, chosen.started)
    assert.equal((await (await select()).json()).started, chosen.started)
    s.close()
    await once(s, 'close')
    await start()
    const returning = await (await get('/api/radio', b)).json()
    assert.equal(returning.started, chosen.started)
    assert.equal(returning.track, 'chill')
  }
)

test('Private AAC streams support initial probes, skips and invalid ranges', async (t) => {
  const { get, joinGame } = await fixture(t)
  const a = await joinGame()
  assert.equal((await get('/sample.m4a')).status, 401)
  for (const [range, text] of [
    ['0-1', '01'],
    ['5-7', '567'],
    ['7-', '789'],
    ['-3', '789'],
    ['8-55', '89'],
  ]) {
    const r = await get('/sample.m4a', a, { range: 'bytes=' + range })
    assert.equal(r.status, 206)
    assert.equal(r.headers.get('content-type'), 'audio/mp4')
    assert.equal(r.headers.get('accept-ranges'), 'bytes')
    assert.equal(r.headers.get('content-length'), String(text.length))
    assert.equal(r.headers.get('content-range'), 'bytes ' + text[0] + '-' + text.at(-1) + '/10')
    assert.equal(await r.text(), text)
  }
  for (const range of ['-', '9-8', '10-', '-0', '0-1,5-6'])
    assert.equal((await get('/sample.m4a', a, { range: 'bytes=' + range })).status, 416)
})

test(
  'Sleeping visitors remain in their room across socket suspension and wake under the same ID',
  { timeout: 12000 },
  async (t) => {
    const { peerFrames } = await import('../src/remote.js')
    const { post, socket, joinGame } = await fixture(t)
    const [a, b] = await Promise.all([joinGame(), joinGame()])
    const watcher = socket(b)
    let player = socket(a)
    await Promise.all([once(watcher, 'open'), once(player, 'open')])
    const packet = (zone, revision = 0, sleeping = false) => ({
      type: 'pulse',
      wire: 2,
      tab: 'a'.repeat(24),
      revision,
      sleeping,
      pose: { zone, x: 3, z: 2, y: 0, a: 1, pet: 5, mode: 'home', dance: [1, 1], hand: 1 },
    })
    const unpack = peerFrames()
    let peers = [],
      count = 0,
      room
    watcher.on('message', (bytes) => {
      const data = JSON.parse(bytes)
      room = data.zone
      count = data.count
      peers = unpack(data)
    })
    async function check(zone, asleep) {
      for (let tries = 0; tries < 150; tries++) {
        if (room === zone && peers.length === 1 && !!peers[0].sleeping === asleep && count === 2)
          return peers[0]
        await new Promise((resolve) => setTimeout(resolve, 12))
      }
      assert.fail('Unexpected room ' + room + ' ' + JSON.stringify(peers))
    }
    let revision = 0
    for (const zone of ['port', 'lake', 'garage', 'casino1', 'casino2']) {
      watcher.send(JSON.stringify(packet(zone)))
      player.send(JSON.stringify(packet(zone, revision)))
      const original = await check(zone, false)
      const asleep = packet(zone, ++revision, true)
      player.send(JSON.stringify(asleep))
      const still = await check(zone, true)
      assert.equal(still.id, original.id)
      assert.equal(still.mode, '')
      assert.equal(still.dance, null)
      if (zone.startsWith('casino')) {
        assert.equal(still.hand, undefined)
        const r = await post('/api/phone', asleep, a)
        assert.equal(r.status, 200)
        const id = (
          await (await post('/api/cafe', { type: 'sync', floor: Number(zone.at(-1)), pose: {} }, a)).json()
        ).id
        assert.equal(id, still.id)
      }
      player.close()
      await once(player, 'close')
      const fallback = await (await post('/api/phone', packet(zone), b)).json()
      assert.equal(fallback.peers[0].id, original.id)
      assert.equal(fallback.peers[0].sleeping, true)
      player = socket(a)
      await once(player, 'open')
      player.send(JSON.stringify(packet(zone, ++revision)))
      assert.equal((await check(zone, false)).id, original.id)
      await post('/api/phone', asleep, a)
      const latest = await (await post('/api/phone', packet(zone), b)).json()
      assert.ok(!latest.peers[0].sleeping)
      assert.equal(latest.peers[0].id, original.id)
    }
    player.close()
    watcher.close()
  }
)

test(
  'Casino stream pushes private hands and timed moves, isolating VIP and ignoring retries',
  { timeout: 10000 },
  async (t) => {
    const { joinGame, socket, post } = await fixture(t)
    async function player(floor = 1) {
      const cookie = await joinGame(),
        ws = socket(cookie)
      const packets = []
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw)
        if (msg.cafe) packets.push(msg.cafe)
      })
      await once(ws, 'open')
      const pose = { zone: 'casino' + floor, x: 0, z: 1, a: 0, pet: 1 }
      ws.send(JSON.stringify({ wire: 2, pose, tab: randomBytes(12).toString('hex') }))
      async function take(match) {
        const deadline = Date.now() + 4000
        while (Date.now() < deadline) {
          const result = packets.find(match)
          if (result) return result.state
          await new Promise((resolve) => setTimeout(resolve, 10))
        }
        assert.fail('Missing table update')
      }
      async function send(type, options = {}) {
        const rid = randomBytes(10).toString('hex')
        ws.send(
          JSON.stringify({
            cafe: { rid, cmd: { type, pose, floor, table: 0, op: rid + 'ffff', ...options } },
          })
        )
        return take((p) => p.rid === rid)
      }
      const { id } = await send('sync')
      const retry = async (opts) =>
        (await post('/api/cafe', { pose, floor, table: 0, ...opts }, cookie)).json()
      return { ws, id, send, retry, packets, take }
    }
    const a = await player(),
      b = await player(),
      vip = await player(2)
    const game = { game: 'bluff', stake: 10 }
    await a.send('sit', { token: 'f'.repeat(48) })
    await a.send('create', game)
    await b.send('join', game)
    const deal = await a.send('start')
    const seen = await b.take((p) => !p.rid && p.state.revision === deal.revision)
    const first = deal.tables[0],
      second = seen.tables[0]
    assert.equal(first.turn, a.id)
    assert.equal(second.turn, a.id)
    for (const [table, id] of [
      [first, a.id],
      [second, b.id],
    ]) {
      assert(!('deck' in table))
      for (const p of table.seats) {
        assert.equal('hand' in p, p.id === id)
        assert(!('receipts' in p || 'liveWire' in p))
      }
    }
    const play = {
      type: 'play',
      stamp: first.stamp,
      cards: first.seats[0].hand.slice(0, 1),
      op: 'c'.repeat(24),
    }
    const ok = await a.send('play', play)
    assert.equal(ok.error, undefined)
    const peer = await b.take((p) => !p.rid && p.state.revision === ok.revision)
    assert.deepEqual(peer.tables[0].event.cards, [-1])
    assert.equal(ok.tables[0].event.op, play.op)
    const replay = await a.retry(play)
    assert.equal(replay.error, undefined)
    assert.equal(replay.revision, ok.revision)
    const toy = { type: 'prank', item: 'bomb', round: first.round, target: b.id, op: 'd'.repeat(24) }
    const [throw1, throw2] = await Promise.all([a.retry(toy), a.send('prank', toy)])
    assert.equal(throw1.error, undefined)
    assert.equal(throw2.error, undefined)
    assert.equal(throw1.revision, throw2.revision)
    const hit = await b.take((p) => !p.rid && p.state.revision === throw2.revision)
    assert.equal(hit.tables[0].pranks.length, 1)
    assert.equal(hit.tables[0].pranks[0].op, toy.op)
    assert.equal(b.packets.filter((p) => !p.rid && p.state.revision === hit.revision).length, 1)
    assert(!vip.packets.some((p) => !p.rid))
    // Nobody polls during this bot turn.
    await vip.send('sit')
    await vip.send('create', { game: 'uno', stake: 10 })
    await vip.send('bot')
    const round = await vip.send('start')
    const drawn = await vip.send('draw', { stamp: round.tables[0].stamp })
    const bot = await vip.take((p) => !p.rid && p.state.revision > drawn.revision)
    assert.equal(bot.tables[0].event.id, drawn.tables[0].turn)
    assert.equal(a.packets.filter((p) => p.floor !== 1).length, 0)
    for (const p of [a, b, vip]) p.ws.close()
  }
)

test('Closing the last socket plays the VIP turn, then restores only the same account', async (t) => {
  const { post, joinGame, socket } = await fixture(t)
  const owner = await joinGame(),
    stranger = await joinGame()
  const session = 'a'.repeat(24),
    pose = { zone: 'casino2', x: 0, z: 1, a: 0, pet: 2 }
  const send = async (type, options = {}) =>
    (await post('/api/cafe', { floor: 2, table: 0, pose, session, cycle: 0, type, ...options }, owner)).json()
  const arrive = async (cookie) => (await post('/api/arrival', '', cookie)).json()
  const ws = socket(owner)
  await once(ws, 'open')
  ws.send(JSON.stringify({ wire: 2, pose, tab: session }))
  ws.send(
    JSON.stringify({ cafe: { rid: 'listen', cmd: { type: 'sync', pose, floor: 2, session, cycle: 0 } } })
  )
  const signal = AbortSignal.timeout(5000)
  while (true) {
    const [raw] = await once(ws, 'message', { signal })
    if (JSON.parse(raw).cafe?.rid === 'listen') break
  }
  await send('sit')
  await send('create', { game: 'uno', stake: 5 })
  await send('bot')
  const first = await send('start')
  const me = first.id,
    stamp = first.tables[0].stamp
  ws.terminate()
  await once(ws, 'close')
  await new Promise((resolve) => setTimeout(resolve, 3050))
  assert.equal((await arrive(owner)).casino, 2)
  assert.equal((await arrive(stranger)).casino, undefined)
  const page = 'b'.repeat(24)
  const back = await send('sync', { session: page })
  assert.equal(back.id, me)
  assert(back.tables[0].stamp > stamp)
  assert(!back.tables[0].seats[0].away)
  assert.equal(back.tables[0].seats[0].coins, 495)
  assert.equal(back.tables[0].seats[0].id, me)
  assert(!back.visitors.some((p) => 'presence' in p))
  assert((await send('away', { cycle: 1 })).ignored)
  const away = await send('away', { session: page, cycle: 1 })
  assert(away.tables[0].seats[0].away)
  const again = await send('sync', { session: page, cycle: 2 })
  assert(!again.tables[0].seats[0].away)
  assert((await send('away', { session: page, cycle: 1 })).ignored)
  await send('leave', { session: page, cycle: 2 })
  assert.equal((await arrive(owner)).casino, undefined)
})

test('A page closed during HTTP fallback hands off its seat even without a final pagehide', async (t) => {
  const { post, joinGame } = await fixture(t)
  const cookie = await joinGame(),
    watcher = await joinGame()
  const send = async (type, who = cookie) =>
    (
      await post(
        '/api/cafe',
        {
          pose: { pet: 0 },
          game: 'bluff',
          floor: 1,
          table: 3,
          stake: 10,
          session: 'd'.repeat(24),
          cycle: 0,
          type,
        },
        who
      )
    ).json()
  await send('sit')
  await send('create')
  await send('join', watcher)
  const deal = await send('start')
  const first = deal.tables[3]
  await new Promise((resolve) => setTimeout(resolve, 6500))
  const seen = (await send('sync', watcher)).tables[3]
  assert(seen.seats.find((p) => p.id === deal.id).away)
  assert(seen.until < first.until)
  assert(!(await send('sync')).tables[3].seats.find((p) => p.id === deal.id).away)
})

test('Only authenticated and versioned game assets get long-lived private caching', async (t) => {
  const { get, joinGame } = await fixture(t)
  const cookie = await joinGame()
  for (const name of ['crew.glb', 'cafe.bin', 'cats-first.webp']) {
    const path = '/' + name
    const versioned = path + '?v=2026'
    assert.equal((await get(versioned)).status, 401)
    assert.equal((await get(path, cookie)).headers.get('cache-control'), 'private, no-cache')
    const asset = await get(versioned, cookie)
    assert.equal(asset.status, 200)
    assert.equal(asset.headers.get('cache-control'), 'private, max-age=31536000, immutable')
  }
})

test('Admin invite grants only its owner a wearable badge, with persistence and revocation', async (t) => {
  const admin = randomBytes(12).toString('hex')
  const { post, joinGame, start } = await fixture(t, admin)
  const a = await joinGame(),
    b = await joinGame()
  const send = (who, body) => post('/api/phone', body, who)
  const sync = async (who) => (await send(who, { type: 'sync' })).json()
  const label = { type: 'nameplate', frame: 'royal', title: 'admin' }
  const before = await sync(a)
  assert.equal(before.canWearAdmin, false)
  assert.equal((await send(a, { ...label, canWearAdmin: true })).status, 403)
  assert.equal((await send(b, { ...label, title: 'vip', frame: 'fake' })).status, 400)
  const header = { 'X-Bay-Badge': 'admin' }
  assert.equal((await post('/api/join', invite, a, header)).status, 403)
  assert.equal((await post('/api/join', admin, '', header)).status, 401)
  const join = await post('/api/join', admin, a, header)
  assert.equal(join.status, 204)
  assert.equal((await sync(join.headers.get('set-cookie').split(';')[0])).me, before.me)
  assert.equal((await sync(a)).canWearAdmin, true)
  assert.equal((await sync(b)).canWearAdmin, false)
  assert.equal((await send(a, label)).status, 200)
  const fresh = await post('/api/join', admin)
  assert.equal((await sync(fresh.headers.get('set-cookie').split(';')[0])).canWearAdmin, true)
  const profile = { type: 'profile', name: 'Ngọc Biển', bio: '', color: 3, pet: 1 }
  await send(a, profile)
  await send(b, { ...profile, plate: label })
  const visit = async (who, zone = 'port') =>
    (
      await send(who, {
        type: 'pulse',
        tab: 'a'.repeat(24),
        pose: { zone, x: 1, z: 2, y: 0, a: 0, plate: label },
      })
    ).json()
  await start()
  for (const zone of ['port', 'lake', 'garage', 'casino1', 'casino2']) {
    await visit(a, zone)
    const { peers } = await visit(b, zone)
    assert.equal(peers.length, 1)
    assert.deepEqual(peers[0].plate, { name: 'Ngọc Biển', title: 'admin', frame: 'royal' })
    assert.deepEqual((await visit(a, zone)).peers[0].plate, {
      name: 'Ngọc Biển',
      title: 'new',
      frame: 'mint',
    })
  }
  for (const floor of [1, 2]) {
    const visit = { type: 'sync', pose: { plate: label }, floor }
    const seat = await (await post('/api/cafe', { ...visit, type: 'sit', table: 0 }, a)).json()
    const other = await (await post('/api/cafe', visit, b)).json()
    assert.equal(other.visitors.find((p) => p.id === seat.id).plate.title, 'admin')
    assert.equal(other.visitors.find((p) => p.id !== seat.id).plate.title, 'new')
    assert.ok(!JSON.stringify(other).includes(admin))
  }
  await start(randomBytes(12).toString('hex'))
  assert.equal((await sync(a)).canWearAdmin, false)
  assert.equal((await send(a, label)).status, 403)
  await visit(a)
  assert.equal((await visit(b)).peers[0].plate.title, 'new')
  for (const floor of [1, 2]) {
    const room = await (await post('/api/cafe', { type: 'sync', pose: {}, floor }, b)).json()
    assert.ok(!JSON.stringify(room).includes('"title":"admin"'))
    assert.ok(!JSON.stringify(room).includes(before.me))
  }
})
test(
  'A stationary guest updates plates through compact WebSocket frames without moving',
  { timeout: 5000 },
  async (t) => {
    const { post, joinGame, socket } = await fixture(t)
    const a = await joinGame(),
      b = await joinGame()
    const send = (body) => post('/api/phone', body, a)
    await send({ type: 'sync' })
    const packet = {
      type: 'pulse',
      wire: 2,
      tab: 'a'.repeat(24),
      pose: { zone: 'port', x: 3, z: 1, y: 0, a: 0 },
    }
    await send(packet)
    const s = socket(b)
    await once(s, 'open')
    const seen = (title) =>
      new Promise((resolve) => {
        function check(bytes) {
          const p = JSON.parse(bytes).peers[0]
          if (p?.plate.title === title) {
            s.off('message', check)
            resolve(p)
          }
        }
        s.on('message', check)
      })
    const first = seen('new')
    s.send(JSON.stringify(packet))
    const initial = await first
    const next = seen('veteran')
    await send({ type: 'nameplate', frame: 'frost', title: 'veteran' })
    const changed = await next
    assert.equal(changed.slot, initial.slot)
    assert.equal(changed.plate.frame, 'frost')
    s.close()
  }
)
