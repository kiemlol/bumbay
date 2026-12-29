import test from 'node:test'
import assert from 'node:assert/strict'
import { localCafe } from '../server/local.js'
import { phoneEndpoint } from '../server/phone.js'
import { pair } from '../src/phone/network.js'
import { pets } from '../src/pets.js'

function fixture() {
  const db = localCafe()
  return async (who, action = { type: 'sync' }, code = 200, origin = 'https://bay.test') => {
    const headers = { 'content-type': 'application/json', origin }
    if (who) headers['oai-authenticated-user-id'] = who
    const res = await phoneEndpoint(
      new Request('https://bay.test/api/phone', { method: 'POST', headers, body: JSON.stringify(action) }),
      db
    )
    const j = await res.json()
    assert.equal(res.status, code, JSON.stringify(j?.error ?? res.status))
    return j
  }
}

test('hosted phone requires a same-origin authenticated request, profiles and authors are bound to it', async () => {
  const call = fixture()
  await call(null, { type: 'sync', key: 'x'.repeat(48) }, 401)
  await call('reader', { type: 'sync' }, 403, 'https://elsewhere.test')
  const { me } = await call('a', { type: 'sync', pet: 3 })
  assert.ok((await call('a')).hub.users[me].name.startsWith(pets[3].nick))
  assert.notEqual((await call('b')).me, me)
  const { hub } = await call('a', { type: 'profile', name: '  Bắp  ', pet: 3, color: 1, bio: 'Vịnh Bông' })
  assert.equal(hub.users[me].name, 'Bắp')
  await call('a', { type: 'profile', name: 'X', color: 1, pet: 300 }, 400)
  const p = await call('b', { type: 'post', by: me, body: 'Bình minh' })
  assert.equal(p.hub.posts[0].by, p.me)
  await call('a', { type: 'edit', target: p.hub.posts[0].id, body: 'Khác' }, 400)
  await call('a', { type: 'delete', target: p.hub.posts[0].id }, 400)
})
test('Bumbook retains concurrent reactions, protects comments, embedded posts and media follow the original', async () => {
  const call = fixture()
  const a = await call('a')
  const b = await call('b')
  const file = 'data:image/jpeg;base64,' + 'A'.repeat(720000)
  const original = (await call('a', { type: 'post', file })).hub.posts[0]
  const target = original.id
  assert.equal((await call('b', { type: 'media', id: target })).url, file)
  const like = { type: 'like', target, liked: true }
  await Promise.all([call('a', like), call('b', like)])
  const p = (await call('a', like)).hub.posts[0]
  assert.deepEqual(new Set(p.likes), new Set([a.me, b.me]))
  assert.equal(p.likes.length, 2)
  const comment = (await call('b', { type: 'comment', target, body: 'Hay quá!' })).hub.posts[0].comments[0].id
  await call('c')
  await call('c', { type: 'uncomment', target, comment }, 400)
  await call('b', { type: 'uncomment', target, comment })
  const shared = (await call('b', { type: 'share', target })).hub.posts[0]
  assert.equal(shared.original, target)
  await call('a', { type: 'delete', target })
  await call('b', { type: 'media', id: target }, 404)
  await call('b', { type: 'share', target: shared.id }, 400)
})
test('friends, private attachments, delivery, read receipts and guide replies', async () => {
  const call = fixture()
  const { me: a } = await call('a')
  const { me: b } = await call('b')
  await call('a', { type: 'invite', to: b })
  await call('a', { type: 'accept', to: b }, 400)
  const friends = await call('b', { type: 'accept', to: a })
  assert.equal(friends.hub.links[pair(a, b)], 'friends')
  const file = 'data:video/mp4;base64,AABBCCDD'
  const { mail } = await call('a', { type: 'send', to: b, body: 'Xem thử', file })
  const id = mail[0].media.id
  assert.equal(mail[0].read, false)
  assert.equal((await call('b')).mail[0].body, 'Xem thử')
  assert.equal((await call('b', { type: 'media', id })).url, file)
  assert.equal((await call('c')).mail.length, 0)
  await call('c', { type: 'media', id }, 404)
  await call('c', { type: 'send', to: '__proto__', body: 'X' }, 400)
  await call('a', { type: 'send', to: b, file: 'data:text/html;base64,AAAA' }, 400)
  await call('b', { type: 'read', to: a })
  assert.equal((await call('a')).mail[0].read, true)
  assert.equal((await call('a', { type: 'send', to: 'mai', body: 'Câu cá' })).mail.at(-1).by, 'mai')
  assert.equal((await call('b')).mail.length, 1)
})
test('peers relay a bounded grip pose in the same zone without private phone content', async () => {
  const call = fixture()
  const pulse = (tag, zone, pet) => ({
    type: 'pulse',
    tab: tag.repeat(24),
    pose: {
      zone,
      x: 3,
      y: 0,
      z: -5,
      a: 1.2,
      pet,
      mode: 'selfie',
      finish: 1,
      record: true,
      tap: 4,
      text: 'private',
    },
  })
  await call('a', pulse('1', 'port', 3))
  const other = (await call('b', pulse('2', 'port', 10))).peers[0]
  assert.equal(other.pet, 3)
  assert.equal(other.finish, 1)
  assert.equal(other.mode, 'selfie')
  assert.equal(other.text, undefined)
  assert.equal((await call('a', pulse('1', 'lake', 3))).peers.length, 0)
  await call('a', pulse('1', 'casino', 3), 400)
})
