import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
// Both the Vite test server and the standalone VM use the same D1 queries.
export function openBayDatabase(filename = ':memory:', stats) {
  const db = new DatabaseSync(filename)
  if (filename !== ':memory:')
    db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; PRAGMA synchronous=NORMAL;')
  db.exec(readFileSync(new URL('../drizzle/0000_cafe.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0001_phone.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0002_ownership.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0003_fishing.sql', import.meta.url), 'utf8'))
  return {
    close: () => db.close(),
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return {
            all() {
              if (stats) stats.reads++
              return { results: stmt.all(...args) }
            },
            run() {
              if (stats) stats.writes++
              return { meta: stmt.run(...args) }
            },
          }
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
