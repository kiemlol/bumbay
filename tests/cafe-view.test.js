import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { act, snapshot, tables, visitor } from '../src/cafe/room.js'
import { connect, preview } from '../src/cafe/connection.js'
import { choreography, handFan, handSize } from '../src/cafe/deal.js'

const plane = new T.PlaneGeometry()
const paper = new T.MeshBasicMaterial({ side: T.DoubleSide })
const shop = {
  stock: (key) => key,
  paper(parent, key, w, h) {
    const m = new T.Mesh(plane, paper)
    m.scale.set(w, h, 1)
    parent.add(m)
    return m
  },
}

test('Seated eyes remain on the rig and every rank is in reach on each of the eleven animals', async () => {
  // The rig uses a canvas for the shared fur texture, never for the camera.
  const context = {
    createRadialGradient: () => ({ addColorStop() {} }),
    beginPath() {},
    moveTo() {},
    quadraticCurveTo() {},
    stroke() {},
    fillRect() {},
  }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    const { guest } = await import('../src/cafe/seated.js')
    const { friends, names } = await import('../src/actors.js')
    const bytes = (name) => new Uint8Array(readFileSync(new URL('../public/' + name, import.meta.url)))
    const { scene: crew } = await new GLTFLoader().parseAsync(bytes('crew.glb').buffer, '')
    crew.add(await friends(bytes('friends.bin')))
    for (const [i, name] of names.entries()) {
      const scene = new T.Scene(),
        wearer = guest(crew, scene, i, shop)
      const p = { ...visitor('000001', { pet: i }), chair: i % 6 }
      const t = { phase: 'play', game: 'tien', seats: [p] }
      const motion = { toss: 0, lift: 0, catchCard: 0, age: 10, receive: () => 1 }
      const camera = new T.PerspectiveCamera(103, 390 / 735, 0.08, 87)
      function pose(look = 0, tilt = 0, local = true) {
        wearer.pose(p, 6, t, 1, 0.1, 100, local, { look, tilt }, motion, [], 0)
        scene.updateMatrixWorld()
        wearer.eyes(camera)
        camera.updateMatrixWorld()
      }
      const model = scene.getObjectByName(name)
      const eyes = model.children
        .find((c) => c.name.startsWith('Face'))
        .children.find((c) => c.name.startsWith('Eyes'))
      const body = model.children.find((c) => c.name.startsWith('Tummy')).children.find((m) => m.isMesh)
      const original = body.geometry
      for (const count of [2, 6, 13]) {
        p.count = count
        p.hand = Array.from({ length: count }, (_, i) => i)
        pose()
        assert.equal(eyes.parent.visible, false)
        assert.equal(body.visible, true)
        assert.equal(body.geometry.attributes.position.count, original.attributes.position.count)
        assert(body.geometry.index.count < original.index.count)
        assert(wearer.right.y > 1.65 && wearer.right.y < 1.95, name)
        const leaves = []
        scene.traverse((m) => {
          if (m.visible && m.userData.card != null) leaves.push(m)
        })
        assert.equal(leaves.length, count)
        for (const q of leaves) q.material = paper
        for (const m of leaves) {
          const rank = m.localToWorld(new T.Vector3(-0.35, 0.36, 0)).project(camera)
          assert(Math.abs(rank.x) < 1 && Math.abs(rank.y) < 0.86, name)
          const ray = new T.Raycaster()
          ray.setFromCamera(rank, camera)
          assert.equal(wearer.fan.pick(ray), m.userData.card, name)
          const edge = m.localToWorld(new T.Vector3(0, -0.5, 0))
          assert(edge.y > 1.66 && edge.y < 2.07, name)
        }
      }
      const start = camera.position.clone()
      const heading = () => {
        const facing = eyes.parent.getWorldDirection(new T.Vector3())
        return Math.atan2(facing.x, facing.z)
      }
      const forward = heading()
      const turn = () => Math.atan2(Math.sin(heading() - forward), Math.cos(heading() - forward))
      pose(1.15, 1.16)
      assert(camera.position.distanceTo(start) > 0.32)
      assert(camera.position.distanceTo(eyes.getWorldPosition(new T.Vector3())) < 1e-6)
      assert(Math.abs(turn() - 1.15) < 0.05, name)
      assert(Math.abs(new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y) < 0.025, name)
      assert(camera.getWorldDirection(new T.Vector3()).y < -0.8)
      delete p.hand
      // Remote poses ease towards the latest received heading.
      for (let frame = 0; frame < 5; frame++) pose(-1.2, 0, false)
      assert(Math.abs(turn() + 1.2) < 0.1, name)
      assert.equal(eyes.parent.visible, true)
      assert.equal(body.geometry, original)
      scene.traverse((m) => {
        if (m.userData.card != null) assert.equal(m.material, 'guest')
      })
      // The orbit belongs to the viewer. Even an old network look packet
      // must not turn a knocked-out animal's neck.
      p.out = true
      pose(0, 0, true)
      const resting = eyes.parent.quaternion.clone()
      for (const local of [true, false]) {
        pose(1.4, -0.7, local)
        assert(eyes.parent.quaternion.angleTo(resting) < 1e-6, name)
        assert.equal(eyes.parent.visible, true)
        assert.equal(body.geometry, original)
      }
    }
  } finally {
    delete globalThis.document
  }
})

test('A sorted UNO draw targets the right paw slot even on the last, shorter page', () => {
  const fan = handFan(new T.Group(), shop)
  const p = { count: handSize + 2, hand: Array.from({ length: handSize + 2 }, (_, i) => i + 3) }
  const t = { phase: 'play', game: 'uno' }
  const hand = new T.Vector3(0.5, 1.85, 0.7)
  const motion = { toss: 0, lift: 0, receive: () => 1 }
  const target = new T.Vector3()
  for (const page of [0, 1]) {
    fan.arrange(p, t, true, [], page, motion, hand, hand, 0.1)
    assert.equal(fan.target(0, target), page === 0)
    assert.equal(fan.target(handSize + 1, target), page === 1)
    assert.deepEqual(target, fan.held(p.hand[page === 0 ? 0 : handSize + 1]))
    assert.equal(fan.target(p.count, target), false)
  }
})

test('A late public play starts at the hand and settles as the full packet, including the final play', () => {
  const me = visitor('001122', {}),
    other = visitor('001133', {}),
    room = tables()
  act(room, me, { type: 'sit', table: 0 }, 10)
  act(room, me, { type: 'create', game: 'tien', stake: 5 }, 20)
  act(room, other, { type: 'join', table: 0, game: 'tien', stake: 5 }, 25)
  act(room, me, { type: 'start' }, 100)
  const t = room[0]
  t.turn = me.id
  t.opening = 0
  t.seats[0].hand = [0, 4, 8]
  act(room, me, { type: 'play', cards: [0, 4, 8], stamp: t.stamp }, 5000)
  const publicTable = snapshot(room, [me, other], 'observer', 5600).tables[0]
  assert.equal(publicTable.phase, 'end')
  assert.deepEqual(publicTable.event.cards, [0, 4, 8])
  assert(publicTable.seats.every((p) => !('hand' in p)))
  const group = new T.Group(),
    stage = choreography(group, shop)
  const right = new T.Vector3(0.32, 0.4, 1.9)
  const guests = new Map([[me.id, { right, fan: { held() {} } }]])
  stage.sync(publicTable, 5600, 10, guests)
  stage.render(publicTable, 10.2, guests, false)
  const faces = () => group.children.filter((m) => m.visible && String(m.material).startsWith('tien/'))
  assert.equal(faces().length, 3)
  assert(faces().every((m) => m.position.y > 0.6 && m.position.z > 1.6))
  stage.render(publicTable, 10.55, guests, false)
  assert(faces().every((m) => m.position.z < 1.6 && m.position.y > 0.1))
  stage.render(publicTable, 11.5, guests, false)
  assert.deepEqual(
    faces().map((m) => m.material),
    ['tien/0', 'tien/4', 'tien/8']
  )
  assert(faces().every((m) => m.position.y > 0 && m.position.y < 0.06))
})
test('An action can pass a slow background sync and the stale reply is ignored', async () => {
  const original = globalThis.fetch
  const requests = [],
    received = []
  globalThis.window = new EventTarget()
  globalThis.location = { protocol: 'https:' }
  globalThis.fetch = (url, opt) =>
    new Promise((resolve) => requests.push({ cmd: JSON.parse(opt.body), resolve }))
  const client = connect(
    {},
    (s) => received.push(s.now),
    () => {}
  )
  try {
    client.send({ type: 'sit', table: 6 })
    assert.deepEqual(
      requests.map((r) => r.cmd.type),
      ['sync', 'sit']
    )
    const resolve = async (i) => {
      requests[i].resolve(Response.json({ now: i, tables: tables(), visitors: [] }))
      await new Promise(setImmediate)
    }
    await resolve(1)
    await resolve(0)
    assert.deepEqual(received, [1])
  } finally {
    client.close()
    globalThis.fetch = original
    delete globalThis.location
    delete globalThis.window
  }
})

test('Queued seating controls preview instantly, with no local deal or chip settlement', () => {
  const me = visitor('00abc1', { look: 4, tilt: -12 })
  assert.equal(me.look, 1.53)
  assert.equal(me.tilt, -0.96)
  const initial = snapshot(tables(), [me], me.id, 1)
  const cmds = [
    { type: 'sit', table: 6 },
    { type: 'create', game: 'uno', stake: 5 },
    { type: 'bot' },
    { type: 'start' },
  ]
  const render = (n) => preview(initial, me, cmds.slice(0, n), 100).tables[6]
  assert.equal(render(1).phase, 'choose')
  assert.equal(render(2).phase, 'wait')
  assert.equal(render(3).seats.length, 2)
  const upcoming = render(4)
  assert.equal(upcoming.phase, 'starting')
  assert(!upcoming.deck)
  assert(upcoming.seats.every((p) => p.count === 0 && p.coins === 500))
  assert.equal(initial.tables[6], null)
  const rejected = preview(initial, me, cmds.slice(0, 1), 200)
  assert.throws(() => preview(rejected, me, [cmds[0]], 250))
  assert.equal(rejected.tables[6].seats.length, 1)
})

test('Bluff plays travel and settle face down, then turn over only on a challenge', () => {
  const group = new T.Group()
  const stage = choreography(group, shop)
  const guests = new Map([['a', { right: new T.Vector3(0, 1, 2), fan: { held() {} } }]])
  const table = {
    game: 'bluff',
    phase: 'play',
    started: 100,
    stamp: 1,
    pile: [-1, -1],
    seats: [{ id: 'a', chair: 0, count: 3 }],
    event: { id: 'a', at: 1200, kind: 'claim', cards: [-1, -1] },
  }
  function faces(clock) {
    stage.render(table, clock, guests, false)
    return group.children.filter((m) => m.visible && typeof m.material === 'string').map((m) => m.material)
  }
  stage.sync(table, 1350, 1, guests)
  assert.deepEqual(faces(1.31), ['back/-1', 'back/-1'])
  assert.deepEqual(faces(2.5), ['back/-1', 'back/-1'])
  table.event = { id: 'b', at: 2800, kind: 'reveal' }
  table.stamp++
  table.pile = [6, 18]
  stage.sync(table, 2900, 3, guests)
  assert.deepEqual(faces(3), ['back/-1', 'back/-1'])
  assert.deepEqual(faces(3.32), ['bluff/6', 'back/-1'])
  assert.deepEqual(faces(3.9), ['bluff/6', 'bluff/18'])
})

test('Swaps cross the table in opposite face-down packets and both hands wait for delivery', () => {
  const group = new T.Group()
  const stage = choreography(group, {
    ...shop,
    paper(...args) {
      const m = shop.paper(...args)
      m.material = args[1]
      return m
    },
  })
  const a = { id: 'a', chair: 0, count: 4 },
    b = { id: 'b', chair: 3, count: 2 }
  const guests = new Map(
    [a, b].map((p, i) => [p.id, { right: new T.Vector3(0, 1, 2 - i * 4), fan: { held() {} } }])
  )
  const t = {
    game: 'cats',
    phase: 'play',
    stamp: 2,
    started: 50,
    seats: [a, b],
    pile: [73],
    event: { id: a.id, target: b.id, at: 2000, kind: 'swap', cards: [73] },
  }
  stage.sync(t, 2200, 1, guests)
  const backs = () => group.children.filter((m) => m.visible && m.material === 'cats/-1')
  stage.render(t, 1.6, guests, false)
  assert.equal(backs().length, 5)
  assert.equal(backs().filter((m) => m.position.x > 0).length, 2)
  for (const p of [a, b]) {
    assert.equal(stage.gesture(p, 1.6).receive(1), 0)
    assert.equal(stage.gesture(p, 2.1).receive(1), 1)
  }
  stage.render(t, 2.3, guests, false)
  assert.equal(backs().length, 0)
})

test('Cat hand retains the entire print even in a tight fan and lifts the selected card to the front', () => {
  const root = new T.Group(),
    fan = handFan(root, shop)
  const hand = [0, 12, 24, 36, 48, 60, 84, 120],
    p = { count: hand.length, hand }
  const t = { phase: 'play', game: 'cats' }
  const grip = new T.Vector3(),
    motion = { toss: 0, lift: 0, receive: () => 1 }
  const show = (who, page = 0) => fan.arrange(who, t, who === p, [12], page, motion, grip, grip, 0.45)
  show(p)
  const meshes = () => root.children[0].children.filter((m) => m.visible)
  assert.deepEqual(
    meshes().map((m) => m.material),
    hand.slice(0, 7).map((c) => 'cats/' + c)
  )
  const [first, selected] = meshes()
  assert(selected.position.y - first.position.y > 0.17)
  assert(meshes().every((m) => m === selected || m.position.z < selected.position.z))
  show(p, 1)
  assert.deepEqual(
    meshes().map((m) => m.material),
    ['cats/120']
  )
  show({ count: 4 })
  assert(meshes().every((m) => m.material === 'cats/-1'))
})

test('Bottom card comes from beneath the stock while the played action settles on the felt', () => {
  const group = new T.Group()
  const stage = choreography(group, shop)
  const guests = new Map([
    [
      'a',
      {
        right: new T.Vector3(0, 1, 2),
        fan: {
          held() {},
          target() {
            return false
          },
        },
      },
    ],
  ])
  const t = {
    game: 'cats',
    stage: 'play',
    phase: 'play',
    started: 100,
    stamp: 1,
    pile: [],
    seats: [{ id: 'a', chair: 0, count: 1, hand: [120] }],
  }
  stage.sync(t, 4000, 1, guests)
  t.stamp++
  t.seats[0].hand = [36]
  t.pile = [120]
  t.event = { kind: 'bottom', id: 'a', at: 4200, cards: [120] }
  stage.sync(t, 4210, 2, guests)
  const frames = (clock) => {
    stage.render(t, clock, guests, false)
    const visible = group.children.filter(
      (m) => m.visible && typeof m.material === 'string' && m.material.startsWith('cats/')
    )
    for (const m of visible) assert(m.position.toArray().every(Number.isFinite))
    return visible.map((m) => m.material)
  }
  assert.deepEqual(frames(2.68), ['cats/120', 'cats/-1'])
  assert.deepEqual(frames(2.94), ['cats/120', 'cats/36'])
  assert.deepEqual(frames(3.37), ['cats/120'])
})

test('Only the penalized player lifts the kit. A delayed blast releases both props and leaves a settled pose', async () => {
  const { reaction, tableProps } = await import('../src/cafe/props.js')
  const root = new T.Group(),
    draw = tableProps(root)
  const a = { id: 'a', chair: 0, cut: [] },
    b = { id: 'b', chair: 3, cut: [] }
  const t = { game: 'bluff', phase: 'play', stage: 'play', turn: b.id, seats: [a, b] }
  const guests = new Map(
    t.seats.map((p) => [p.id, { left: new T.Vector3(-0.5, 1, 2), right: new T.Vector3(0.5, 1, 2) }])
  )
  const visible = (now) => {
    draw(t, guests, now)
    root.updateMatrixWorld(true)
    root.traverseVisible((m) => assert(m.matrixWorld.elements.every(Number.isFinite)))
    return root.children.filter((m) => m.visible && !m.isInstancedMesh)
  }
  assert.equal(visible(0).length, 0)
  t.stage = 'wire'
  t.event = { kind: 'reveal', id: 'a', at: 10 }
  assert.equal(visible(1000).length, 0)
  assert.equal(visible(2300).length, 1)
  assert.equal(reaction(t, a, 2300).lift, 0)
  assert.equal(reaction(t, b, 2300).lift, 1)
  t.stage = 'pause'
  t.turn = a.id
  t.event = { kind: 'boom', id: 'b', wire: 1, at: 3500 }
  b.cut = [1]
  b.out = true
  assert.equal(visible(4000).length, 1)
  assert.equal(reaction(t, b, 4000).slump, 0)
  assert.equal(visible(4800).length, 0)
  assert(root.children.some((m) => m.isInstancedMesh && m.visible))
  assert.equal(reaction(t, b, 6200).slump, 1)
  assert(reaction(t, b, 6200).watch)
  t.stage = 'play'
  t.event = null
  assert.equal(visible(8100).length, 0)
  assert(!root.children.some((m) => m.visible))
})

test('A local play leaves the hand on tap and does not fly again on late confirmation or rollback', () => {
  const group = new T.Group(),
    stage = choreography(group, shop)
  const p = { id: '001122', count: 4, hand: [0, 4, 8, 12] }
  const t = {
    phase: 'play',
    started: 1000,
    round: 1,
    stamp: 4,
    game: 'tien',
    turn: p.id,
    seats: [p],
    pile: [],
    event: null,
  }
  const initial = { id: p.id, tables: [t] }
  const cmd = { type: 'play', cards: [8, 4, 0], stamp: 4, op: 'c'.repeat(24), startedAt: 5000 }
  const guests = new Map([[p.id, { right: new T.Vector3(0.32, 0.4, 1.9), fan: { held() {} } }]])
  stage.sync(t, 4900, 9.9, guests)
  const local = preview(initial, {}, [cmd], 5000).tables[0]
  assert.deepEqual(local.seats[0].hand, [12])
  assert.deepEqual(p.hand, [0, 4, 8, 12])
  assert.equal(local.turn, p.id)
  assert.deepEqual(local.pile, [0, 4, 8])
  stage.sync(local, 5000, 10, guests)
  stage.render(local, 10.22, guests, false)
  assert(stage.gesture(p, 10.22).toss > 0)
  const confirmed = {
    ...local,
    stamp: 5,
    localPlay: undefined,
    event: { ...local.localPlay, at: 6300, kind: 'play' },
  }
  stage.sync(confirmed, 6400, 11.4, guests)
  stage.render(confirmed, 11.62, guests, false)
  assert.equal(stage.gesture(p, 11.62).toss, 0)
  assert(
    group.children
      .filter((m) => m.visible && String(m.material).startsWith('tien/'))
      .every((m) => m.position.y < 0.06)
  )
  const pending = preview(
    { ...initial, tables: [confirmed] },
    {},
    [{ ...cmd, stamp: 5, cards: [12], op: '0'.repeat(24) }],
    6500
  ).tables[0]
  stage.sync(pending, 6500, 11.7, guests)
  stage.sync(confirmed, 6620, 11.82, guests)
  assert.equal(stage.gesture(p, 12.04).toss, 0)
  const masked = preview({ ...initial, tables: [{ ...t, game: 'bluff' }] }, {}, [cmd], 5000).tables[0]
  assert.deepEqual(masked.localPlay.cards, [-1, -1, -1])
  assert.deepEqual(masked.pile, [-1, -1, -1])
})
