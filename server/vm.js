import http from 'node:http'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { openBayDatabase } from './database.js'
import { createRadio, audioRange } from './radio.js'
import { tracks } from '../src/station.js'
import { createOwnership } from './ownership.js'
import { runProbe } from './guard-lab.js'
import { fishBook } from './fish-book.js'
import { createFishing } from './fishing.js'
import { createLobby } from './live.js'
import { phoneEndpoint, phoneUser } from './phone.js'
import { endpoint as cafe, cafeUser } from './cafe.js'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.txt': 'text/plain',
}
function inventory(root) {
  const files = new Map()
  for (const name of readdirSync(root, { recursive: true })) {
    if (name.endsWith('.br') || name.startsWith('.')) continue
    const path = join(root, name)
    const stat = statSync(path)
    if (!stat.isFile()) continue
    files.set('/' + name, {
      path,
      size: stat.size,
      compressed: existsSync(path + '.br') ? statSync(path + '.br').size : 0,
      type: types[extname(name)] ?? 'application/octet-stream',
      etag: '"' + stat.size + '-' + Math.floor(stat.mtimeMs) + '"',
    })
  }
  if (!files.has('/index.html')) throw Error('Missing the VM client build')
  files.set('/', files.get('/index.html'))
  return files
}

async function read(req, max) {
  if (Number(req.headers['content-length']) > max) throw Object.assign(Error(), { status: 413 })
  let size = 0
  const chunks = []
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.byteLength
    if (size > max) throw Object.assign(Error(), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
const secureEqual = (a, b) => a.length === b.length && timingSafeEqual(a, b)
export function bayServer({
  origin,
  invite,
  secret,
  database,
  root,
  capacity = 40,
  movement,
  lab = false,
  stats,
}) {
  const url = new URL(origin)
  const secure = url.protocol === 'https:'
  if (
    url.origin !== origin ||
    (!secure && url.hostname !== '127.0.0.1') ||
    !/^[a-z0-9]{12,64}$/i.test(invite) ||
    !secret ||
    secret.length < 32
  )
    throw Error('Check BAY_ORIGIN, BAY_INVITE and BAY_SECRET')
  const files = inventory(root)
  const game = readFileSync(files.get('/').path, 'utf8')
  const meters = Object.keys(tracks).filter((track) => files.has('/radio/' + track + '.levels.bin'))
  const welcome = readFileSync(new URL('./join.html', import.meta.url))
  const db = openBayDatabase(database, stats)
  const radio = createRadio(db)
  const ownership = createOwnership(db, { log: movement?.log })
  const book = fishBook(db)
  const fishing = createFishing(book, { clock: movement?.clock, log: movement?.log })
  const lobby = createLobby({
    capacity,
    radio,
    ownership,
    fishing,
    movement: { ...movement, owns: ownership.owns },
  })
  // The lab cannot be enabled by a URL, a client flag or a production host.
  const testing = lab && (url.hostname === 'bumpanti.style.dev' || url.hostname === '127.0.0.1')
  const name = secure ? '__Host-bay' : 'bay'
  const sign = (value) => createHmac('sha256', secret).update(value).digest('base64url')
  const code = Buffer.from(invite.toUpperCase())
  const lifetime = 90 * 86400
  function identify(req) {
    const raw = req.headers.cookie
      ?.split(/;\s*/)
      .find((v) => v.startsWith(name + '='))
      ?.slice(name.length + 1)
    if (!raw) return
    const parts = raw.split('.')
    if (parts.length !== 3) return
    const [id, until, mac] = parts
    if (!/^[0-9a-f]{48}$/.test(id) || !/^\d{10}$/.test(until) || Number(until) * 1000 <= Date.now()) return
    if (secureEqual(Buffer.from(mac), Buffer.from(sign(id + '.' + until)))) {
      req.bayExpires = Number(until) * 1000
      return id
    }
  }
  const quotas = new Map()
  function allowed(id, limit) {
    const now = Date.now()
    let row = quotas.get(id)
    if (!row || row.until < now) {
      row = { until: now + 60000, count: 0 }
      quotas.set(id, row)
    }
    if (quotas.size > 1024) for (const [k, r] of quotas) if (r.until < now) quotas.delete(k)
    return ++row.count <= limit
  }
  let uploads = 0
  async function serve(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    if (!req.url.startsWith('/') || req.url.startsWith('//')) return res.writeHead(400).end()
    const path = new URL(req.url, origin)
    if (path.origin !== origin) return res.writeHead(400).end()
    const key = path.pathname
    const get = req.method === 'GET' || req.method === 'HEAD'
    if (key === '/healthz' && get) {
      db.prepare('SELECT 1').bind().all()
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}')
    }
    if (!get && (req.method !== 'POST' || req.headers.origin !== origin)) return res.writeHead(403).end()
    const account = identify(req)
    if (key === '/api/join' && !get) {
      if (!allowed('join', 160)) return res.writeHead(429).end()
      const value = (await read(req, 256)).toString().replace(/[ -]/g, '').toUpperCase()
      if (!secureEqual(Buffer.from(value), code)) return res.writeHead(403).end()
      const data =
        (account || randomBytes(24).toString('hex')) + '.' + (Math.floor(Date.now() / 1000) + lifetime)
      res.setHeader(
        'Set-Cookie',
        name +
          '=' +
          data +
          '.' +
          sign(data) +
          '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
          lifetime +
          (secure ? '; Secure' : '')
      )
      return res.writeHead(204).end()
    }
    if (!account && get && (key === '/' || key === '/index.html')) {
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(welcome)
    }
    if (!account && key !== '/mark.svg') return res.writeHead(401).end()
    // The first touch on the welcome screen can precede any API response.
    // Include an authenticated snapshot so play() can run in that gesture.
    if (get && (key === '/' || key === '/index.html')) {
      const station = encodeURIComponent(JSON.stringify({ ...radio.current, meters, now: Date.now() }))
      const wardrobe = encodeURIComponent(JSON.stringify(ownership.snapshot(await phoneUser(account))))
      const page = game.replace(
        '<head>',
        '<head><meta name="bay-station" content="' +
          station +
          '"><meta name="bay-wardrobe" content="' +
          wardrobe +
          '">' +
          (testing ? '<meta name="bay-lab" content="1">' : '')
      )

      return res
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' })
        .end(req.method === 'HEAD' ? undefined : page)
    }
    if (key === '/api/wardrobe' || (testing && key === '/api/guard-lab')) {
      const probe = key === '/api/guard-lab'
      if (get || req.headers['content-type']?.split(';')[0] !== 'application/json')
        return res.writeHead(400).end()
      if (!allowed(key + account, probe ? 60 : 120)) return res.writeHead(429).end()
      const bytes = await read(req, probe ? 256 : 8192)
      let input
      try {
        input = JSON.parse(bytes)
      } catch {
        return res.writeHead(400).end()
      }
      const me = await phoneUser(account)
      const result = probe
        ? await runProbe(me, input, ownership, lobby)
        : ownership.wardrobe(me, input, lobby.dressed)
      return res.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text())
    }
    if (key === '/api/fishing') {
      if (!allowed('book:' + account, 120)) return res.writeHead(429).end()
      const me = await phoneUser(account)
      const after = Number(path.searchParams.get('after') ?? 0)
      if (
        !get ||
        !Number.isSafeInteger(after) ||
        after < 0 ||
        [...path.searchParams.keys()].some((k) => k !== 'after')
      ) {
        fishing.report(me, 'fish-book')
        return res.writeHead(400).end()
      }
      return res
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify(book.read(me, after)))
    }
    if (key === '/api/arrival' && !get) {
      if (!allowed(account, 60)) return res.writeHead(429).end()
      const spot = lobby.arrival(await phoneUser(account))
      return res.writeHead(spot ? 200 : 503, { 'Content-Type': 'application/json' }).end(JSON.stringify(spot))
    }
    if (key === '/api/radio') {
      let status = 200
      if (!get) {
        if (!allowed('tune:' + account, 30)) return res.writeHead(429).end()
        let command
        try {
          command = JSON.parse(await read(req, 256))
        } catch {
          return res.writeHead(400).end()
        }
        const near = lobby.canSelect(await phoneUser(account), command?.tab)
        status = radio.select(command?.track, near)
      }
      return res
        .writeHead(status, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ ...radio.current, now: Date.now() }))
    }
    if (key === '/api/phone' || key === '/api/cafe') {
      if (!account || !allowed(account, 1200)) return res.writeHead(429).end()
      const social = key === '/api/phone'
      const headers = new Headers()
      // Do not forward any client-provided user, session or proxy headers.
      for (const key of ['origin', 'content-type', 'range', 'sec-fetch-site'])
        if (req.headers[key]) headers.set(key, req.headers[key])
      const isUpload =
        !get && social && (!req.headers['content-length'] || Number(req.headers['content-length']) > 524288)
      if (isUpload && uploads >= 4) return res.writeHead(503, { 'Retry-After': '3' }).end()
      if (isUpload) uploads++
      try {
        let body = get ? undefined : await read(req, social ? 24008000 : 4096)
        let table
        if (!social && body) {
          let command
          try {
            command = JSON.parse(body.toString())
          } catch {
            return res.writeHead(400).end()
          }
          if (!command || typeof command !== 'object' || Array.isArray(command))
            return res.writeHead(400).end()
          table = lobby.table(await phoneUser(account), command)
          if (!table)
            return res
              .writeHead(409, { 'Content-Type': 'application/json' })
              .end(JSON.stringify({ error: 'Hãy đến gần bàn trong Casino.' }))
          command.token = account
          body = JSON.stringify(command)
        }
        const request = new Request(path, { body, method: req.method, headers })
        const result = social
          ? await phoneEndpoint(
              request,
              db,
              false,
              account,
              async (me, input) =>
                lobby.pulse(
                  me,
                  input,
                  input.pose?.zone === 'casino1' || input.pose?.zone === 'casino2'
                    ? await cafeUser(account)
                    : undefined
                ),
              lobby.canBuy,
              ownership.garage
            )
          : await cafe(request, db, table?.near)
        res.writeHead(result.status, Object.fromEntries(result.headers))
        if (!result.body) return res.end()
        return await pipeline(Readable.fromWeb(result.body), res)
      } finally {
        if (isUpload) uploads--
      }
    }
    const f = files.get(key)
    if (!get || !f) return res.writeHead(404).end()
    const br = f.compressed && /\bbr\b/.test(req.headers['accept-encoding'] || '')
    const tag = f.etag.replace('"', br ? '"br-' : '"')
    res.setHeader(
      'Cache-Control',
      key.startsWith('/assets/')
        ? 'private, max-age=31536000, immutable'
        : key.endsWith('.bin') && path.searchParams.has('v')
          ? 'private, max-age=86400'
          : 'private, no-cache'
    )
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('ETag', tag)
    if (req.headers['if-none-match'] === tag) return res.writeHead(304).end()
    if (f.type.startsWith('audio/')) {
      res.setHeader('Accept-Ranges', 'bytes')
      if (req.headers.range && (!req.headers['if-range'] || req.headers['if-range'] === tag)) {
        const range = audioRange(req.headers.range, f.size)
        if (!range) return res.writeHead(416, { 'Content-Range': 'bytes */' + f.size }).end()
        const { start, end } = range
        res.writeHead(206, {
          'Content-Range': 'bytes ' + start + '-' + end + '/' + f.size,
          'Content-Type': f.type,
          'Content-Length': end - start + 1,
        })
        if (req.method === 'HEAD') return res.end()
        return pipeline(createReadStream(f.path, { start, end }), res)
      }
    }
    if (br) res.setHeader('Content-Encoding', 'br')
    res.writeHead(200, { 'Content-Type': f.type, 'Content-Length': br ? f.compressed : f.size })
    if (req.method === 'HEAD') return res.end()
    await pipeline(createReadStream(f.path + (br ? '.br' : '')), res)
  }
  const server = http.createServer({ requestTimeout: 90000, headersTimeout: 15000 }, (req, res) => {
    serve(req, res).catch((error) => {
      if (res.headersSent) return res.destroy()
      res.writeHead(error.status === 413 ? 413 : 500).end()
    })
  })
  server.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    const account = identify(req)
    if (!account || req.url !== '/api/live' || req.headers.origin !== origin || !allowed(account, 1200))
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    try {
      lobby.upgrade(req, socket, head, await phoneUser(account), await cafeUser(account))
    } catch {
      socket.destroy()
    }
  })
  server.once('close', () => db.close())
  return {
    server,
    close: () =>
      new Promise((resolve) => {
        lobby.close()
        server.close(resolve)
      }),
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {
    BAY_ORIGIN: origin,
    BAY_INVITE: invite,
    BAY_SECRET: secret,
    BAY_DATABASE: database,
    BAY_PORT: port = '3210',
  } = process.env
  if (!database) throw Error('Missing BAY_DATABASE')
  const app = bayServer({
    lab: process.env.BAY_GUARD_LAB === '1',
    origin,
    invite,
    secret,
    database,
    movement: {
      mode: process.env.BAY_MOVEMENT ?? 'monitor',
      disabled: (process.env.BAY_MOVEMENT_DISABLED || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    },
    root: fileURLToPath(new URL('../client/', import.meta.url)),
  })
  app.server.listen(Number(port), origin.startsWith('https://') ? '0.0.0.0' : '127.0.0.1', () =>
    console.log('Bump Bay listening on port', port)
  )
  const stop = () => app.close().then(() => process.exit(0))
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}
