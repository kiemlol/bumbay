import assert from 'node:assert/strict'
import test from 'node:test'
import { localCafe } from '../server/local.js'
import { phoneEndpoint } from '../server/phone.js'
import { connection } from '../src/phone/client.js'
import { outbox } from '../src/phone/outbox.js'

const clip = {
  kind: 'video',
  ext: 'mp4',
  w: 390,
  h: 844,
  seconds: 8,
  thumb: 'data:image/jpeg;base64,YQ==',
  blob: new Blob([new Uint8Array(1200000).fill(3)], { type: 'video/mp4' }),
}
const photo = {
  ...clip,
  kind: 'photo',
  ext: 'jpg',
  seconds: undefined,
  blob: new Blob(['photo'], { type: 'image/jpeg' }),
}
const tick = () => new Promise((resolve) => setImmediate(resolve))
function setup(t) {
  const db = localCafe()
  const url = 'https://test.local/api/phone'
  const run = (account, opts) => {
    const request = new Request(url, opts)
    request.headers.set('oai-authenticated-user-id', account)
    return phoneEndpoint(request, db)
  }
  const api = async (account, body = { type: 'sync' }, code = 200) => {
    const r = await run(account, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    assert.equal(r.status, code)
    return r.json()
  }
  const swap = { window: new EventTarget(), location: new URL(url), fetch: (_, opts) => run('sender', opts) }
  for (const [key, value] of Object.entries(swap)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, writable: true, configurable: true })
    t.after(() => (prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]))
  }
  const client = connection(
    { mode: 'social' },
    () => 3,
    {},
    () => {}
  )
  return { client, api, run }
}

test('held HTTP upload: the author sees playable posts, shares and messages immediately, then each reaches the recipient once', async (t) => {
  const { client, api, run } = setup(t)
  const { me: to } = await api('other')
  await client.sync()
  const gate = Promise.withResolvers()
  let stalled = true
  globalThis.fetch = async (_, opts) => {
    if (stalled) await gate.promise
    return run('sender', opts)
  }
  const post = client.submit({ type: 'post', body: 'Ngắm tuyết' }, clip)
  const share = client.submit({ type: 'share', body: 'Buổi tối', target: post.id })
  const second = client.submit({ type: 'post', body: 'Ảnh mới' }, photo)
  const firstMessage = client.submit({ type: 'send', to, body: '' }, clip)
  client.submit({ type: 'send', to, body: 'Tin tiếp theo' })
  const liked = client.sync({ type: 'like', liked: true, target: post.id })
  await tick()
  const before = await api('other')
  assert.equal(before.mail.length, 0)
  assert.equal(before.hub.posts.length, 2)
  assert.deepEqual(
    client.data.hub.posts.slice(0, 3).map((p) => p.id),
    [second.id, share.id, post.id]
  )
  assert.equal(share.original, post.id)
  assert.equal(client.data.mail.length, 2)
  assert.equal(client.data.mail[0].read, false)
  client.freeMedia()
  assert.equal(client.thumbnail(firstMessage.id), clip.thumb)
  assert.equal(await client.media(firstMessage.id), clip.blob)
  assert.equal(await client.media(post.id), clip.blob)
  assert.equal(await client.media(second.id), photo.blob)
  stalled = false
  gate.resolve()
  await liked
  const after = await api('other')
  assert.deepEqual(
    after.hub.posts.slice(0, 3).map((p) => p.id),
    [second.id, share.id, post.id]
  )
  assert.equal(after.hub.posts.length, 5)
  assert.equal(after.mail.length, 2)
  assert.equal(after.hub.posts[2].likes[0], client.data.me)
  assert.equal(after.mail[0].media.seconds, 8)
  assert.equal(client.data.mail.length, 2)
  assert.equal(client.data.mail[0].read, false)
  await api('other', { type: 'read', to: client.data.me })
  await client.sync()
  assert.equal(client.data.mail[0].read, true)
  const attachment = await api('other', { type: 'media', id: post.id })
  assert.ok(attachment.url.startsWith('data:video/mp4;base64,'))
})

test('lost post acknowledgement can be retried without duplicating the video or overwriting another account', async (t) => {
  const { client, api, run } = setup(t)
  await client.sync()
  const { me: owner } = client.data
  let lost = true
  globalThis.fetch = async (_, opts) => {
    const response = await run('sender', opts)
    if (lost) {
      lost = false
      throw Error('Network error')
    }
    return response
  }
  const row = client.submit({ type: 'post', body: 'Bên sông' }, clip)
  await assert.rejects(client.sync(), /Network/)
  assert.equal(client.data.hub.posts[0].failed, true)
  assert.equal(await client.media(row.id), clip.blob)
  client.retry(row.id)
  client.retry(row.id)
  await client.sync()
  const posts = client.data.hub.posts.filter((p) => p.by === owner)
  assert.equal(posts.length, 1)
  assert.equal(posts[0].id, row.id)
  assert.ok(!posts[0].failed)
  const tag = row.id.split('-')[1]
  await api('other', { type: 'post', owner, tag, body: 'bad' }, 403)
  const other = await api('other', { type: 'post', tag, body: 'different' })
  assert.notEqual(other.hub.posts[0].id, row.id)
  await api('other', { type: 'delete', target: row.id }, 400)
  assert.throws(() => client.submit({ type: 'post', body: '  ' }), /viết/)
  assert.throws(() => client.submit({ type: 'post' }, { ...photo, blob: { size: 18 * 1024 ** 2 } }), /17 MB/)
  assert.equal(client.data.hub.posts.length, 3)
})

test('outbox resumes only for the same authenticated profile, keeps blobs and drops confirmed or discarded rows', async (t) => {
  const { api } = setup(t)
  const one = await api('one'),
    two = await api('two')
  const records = new Map()
  const storage = {
    async list(owner) {
      return [...records.values()].filter((item) => item.owner === owner).map((item) => structuredClone(item))
    },
    async put(item) {
      records.set(item.id, structuredClone(item))
    },
    async remove(item) {
      records.delete(item.id)
    },
  }
  const calls = []
  const make = () =>
    outbox({
      storage,
      refresh() {},
      upload(action, file, ack) {
        const task = Promise.withResolvers()
        calls.push({ ...task, action, file, ack })
        return task.promise
      },
    })
  const queue = make()
  queue.accept(one)
  await tick()
  const tag = '9'.repeat(32)
  const m = queue.submit({ type: 'send', to: one.me, body: 'Một' }, photo, tag)
  const p = queue.submit({ type: 'post', body: 'Hai' }, clip, 'b'.repeat(32))
  const fresh = make()
  fresh.accept(two)
  await tick()
  assert.equal(calls.length, 2)
  assert.equal(fresh.project().mail.length, 0)
  await api('one', calls[0].action)
  fresh.accept(await api('one'))
  await tick()
  assert.equal(fresh.file(m.id), undefined)
  assert.equal(fresh.project().mail.length, 1)
  assert.equal(fresh.project().hub.posts[0].id, p.id)
  assert.equal(calls.length, 3)
  assert.equal(calls[2].file.blob.size, clip.blob.size)
  calls[2].reject(Error('offline'))
  await tick()
  assert.equal(fresh.project().hub.posts[0].failed, true)
  fresh.resolve(p.id, false)
  assert.equal(fresh.project().hub.posts.length, 2)
  assert.equal(records.size, 0)
})

test('Warm a published clip, hand a stalled transfer to range playback and discard a removed post', async (t) => {
  globalThis.document = new EventTarget()
  t.after(() => delete globalThis.document)
  const { client, api, run } = setup(t)
  const result = await api('author', {
    type: 'post',
    file: 'data:video/mp4;base64,AAAA',
    thumb: clip.thumb,
    seconds: 3,
  })
  const { id, media } = result.hub.posts[0]
  let count = 0
  const waiting = Promise.withResolvers()
  globalThis.fetch = (_, options) => {
    const action = JSON.parse(options.body)
    if (action.type === 'media' && !action.preview) {
      count++
      waiting.resolve(options.signal)
      return new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(Error('cancelled')))
      })
    }
    return run('viewer', options)
  }
  await client.sync()
  const signal = await waiting.promise
  await client.media(id, true)
  assert.ok(client.thumbnail(id) instanceof Blob)
  assert.equal(await client.source(media), '/api/phone?video=' + id)
  assert.ok(signal.aborted)
  assert.equal(count, 1)
  await api('author', { type: 'delete', target: id })
  await client.sync()
  assert.equal(client.thumbnail(id), undefined)
  assert.ok(!client.data.hub.posts.some((p) => p.id === id))
})
