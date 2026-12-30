import { createRadio } from './radio.js'
import { phoneEndpoint } from './phone.js'
import { openBayDatabase } from './database.js'
import { endpoint } from './cafe.js'

export const localCafe = () => openBayDatabase()
export function installCafe(server) {
  const db = localCafe()
  const radio = createRadio(db)
  server.middlewares.use('/api/radio', async (req, res) => {
    let status = 200
    if (req.method === 'POST') {
      try {
        let input = ''
        for await (const chunk of req) {
          input += chunk
          if (input.length > 256) throw Error()
        }
        status = radio.select(JSON.parse(input).track, true)
      } catch {
        status = 400
      }
    }
    res
      .writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ ...radio.current, now: Date.now() }))
  })
  server.middlewares.use('/api/phone', async (req, res) => {
    try {
      const parts = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 24008000) {
          res.writeHead(413).end()
          return
        }
        parts.push(chunk)
      }
      const reqURL = 'http' + (req.socket.encrypted ? 's' : '') + '://' + req.headers.host + '/api/phone'
      const reply = await phoneEndpoint(
        new Request(reqURL, {
          method: req.method,
          headers: req.headers,
          body: parts.length ? Buffer.concat(parts) : undefined,
        }),
        db,
        true
      )
      res
        .writeHead(reply.status, Object.fromEntries(reply.headers))
        .end(Buffer.from(await reply.arrayBuffer()))
    } catch {
      res.writeHead(500).end()
    }
  })
  server.middlewares.use('/api/cafe', async (req, res) => {
    try {
      let data = ''
      for await (const chunk of req) {
        data += chunk
        if (data.length > 4096) break
      }
      const url = 'http' + (req.socket.encrypted ? 's' : '') + '://' + req.headers.host + '/api/cafe'
      const reply = await endpoint(
        new Request(url, { method: req.method, headers: req.headers, body: data || undefined }),
        db
      )
      res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text())
    } catch (e) {
      console.error(e)
      res.writeHead(500).end()
    }
  })
}
