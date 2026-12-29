import assert from 'node:assert/strict'
import test from 'node:test'
import { localCafe } from '../server/local.js'
import { phoneEndpoint } from '../server/phone.js'

const path = 'https://bay.test/api/phone'
const auth = { 'oai-authenticated-user-id': 'reader' }
const id = 'a'.repeat(32) + '-' + 'b'.repeat(32)
const bytes = Buffer.alloc(1250003)
for (let i = 0; i < bytes.length; i++) bytes[i] = (17 * i + 3) % 251
function stream(db, range, headers = auth) {
  return phoneEndpoint(
    new Request(path + '?video=' + id, { headers: { ...headers, ...(range ? { range } : {}) } }),
    db
  )
}

for (const legacy of [false, true])
  test(
    'Bumbook ranges match the original video, including seeks across ' +
      (legacy ? 'legacy character' : 'binary') +
      ' chunks',
    async () => {
      const db = localCafe()
      const add = (n, text) =>
        db.prepare('INSERT INTO phone_media VALUES(?,?,?,?,?)').bind(id, n, 'sender', 'feed', text).run()
      const prefix = 'data:video/mp4;base64,'
      add(-1, 'data:image/jpeg;base64,AAAA')
      if (legacy) {
        const uri = prefix + bytes.toString('base64')
        for (let i = 0; i < uri.length; i += 700000) add(i, uri.slice(i, i + 700000))
      } else {
        for (let i = 0; i < bytes.length; i += 525000)
          add(i, (i ? '' : prefix) + bytes.subarray(i, i + 525000).toString('base64'))
      }
      for (const [range, start, end] of [
        [null, 0, bytes.length],
        ['bytes=0-1', 0, 2],
        ['bytes=76-76', 76, 77],
        ['bytes=524963-525002', 524963, 525003],
        ['bytes=1049980-', 1049980, bytes.length],
        ['bytes=-106', bytes.length - 106, bytes.length],
        ['bytes=1-9999999', 1, bytes.length],
      ]) {
        const r = await stream(db, range)
        assert.equal(r.status, range ? 206 : 200)
        assert.equal(r.headers.get('content-type'), 'video/mp4')
        assert.equal(r.headers.get('accept-ranges'), 'bytes')
        assert.equal(+r.headers.get('content-length'), end - start)
        if (range)
          assert.equal(
            r.headers.get('content-range'),
            'bytes ' + start + '-' + (end - 1) + '/' + bytes.length
          )
        assert.deepEqual(Buffer.from(await r.arrayBuffer()), bytes.subarray(start, end))
      }
      for (const range of ['bytes=32-0', 'bytes=9999999-', 'bytes=-0', 'bytes=0-1,4-5', 'bytes=-']) {
        const r = await stream(db, range)
        assert.equal(r.status, 416)
        assert.equal(r.headers.get('content-range'), 'bytes */' + bytes.length)
      }
    }
  )
test('Hosted playback is read-only and never serves a private message, deleted post or photo', async () => {
  const db = localCafe()
  assert.equal((await stream(db, null, {})).status, 401)
  assert.equal((await stream(db, null, { ...auth, origin: 'https://other.test' })).status, 403)
  assert.equal((await stream(db, null, { ...auth, 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await stream(db)).status, 404)
  db.prepare('INSERT INTO phone_media VALUES(?,?,?,?,?)')
    .bind(id, 0, 'sender', 'recipient', 'data:video/webm;base64,AAAA')
    .run()
  assert.equal((await stream(db)).status, 404)
  db.prepare("UPDATE phone_media SET audience='feed',data='data:image/jpeg;base64,AAAA' WHERE id=?")
    .bind(id)
    .run()
  assert.equal((await stream(db)).status, 404)
  db.prepare("UPDATE phone_media SET data='data:video/webm;base64,AAAA' WHERE id=?").bind(id).run()
  assert.equal((await stream(db)).status, 200)
  db.prepare('DELETE FROM phone_media WHERE id=?').bind(id).run()
  assert.equal((await stream(db)).status, 404)
})
