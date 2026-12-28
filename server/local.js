import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { endpoint } from './cafe.js'

// Local test/dev adapter for the same prepared statements and transactions as D1.
export function localCafe() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../drizzle/0000_cafe.sql', import.meta.url), 'utf8'))
  return {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return { all: () => ({ results: stmt.all(...args) }), run: () => ({ meta: stmt.run(...args) }) }
        },
      }
    },
    batch(queries) {
      db.exec('BEGIN')
      try {
        const out = queries.map((q) => q.run())
        db.exec('COMMIT')
        return out
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}
export function installCafe(server) {
  const db = localCafe()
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
