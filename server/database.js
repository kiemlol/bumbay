import { publicPlate } from '../src/nameplates.js'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
// Both the Vite test server and the standalone VM use the same D1 queries.
export function openBayDatabase(filename = ':memory:', badgeKey) {
  const db = new DatabaseSync(filename)
  if (filename !== ':memory:')
    db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; PRAGMA synchronous=NORMAL;')
  db.exec(readFileSync(new URL('../drizzle/0000_cafe.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0001_phone.sql', import.meta.url), 'utf8'))
  // Warm the directory once, not on every motion packet or table action.
  const badgeHolders = new Set()
  if (badgeKey) {
    for (const row of db.prepare("SELECT id FROM phone_data WHERE id GLOB 'badge:*' AND doc=?").all(badgeKey))
      badgeHolders.add(row.id.slice(6))
  }
  const plates = new Map()
  function updatePlate(id, profile) {
    plates.set(id, publicPlate(profile, badgeHolders.has(id)))
  }
  const square = db.prepare("SELECT doc FROM phone_data WHERE id='square'").get()
  if (square)
    for (const [id, profile] of Object.entries(JSON.parse(square.doc).users)) updatePlate(id, profile)
  return {
    plates,
    updatePlate,
    canWearAdmin: (id) => badgeHolders.has(id),
    grantBadge(id) {
      if (!badgeKey) throw Error('Admin invite not configured')
      db.prepare('INSERT OR REPLACE INTO phone_data VALUES(?,1,?,?)').run('badge:' + id, Date.now(), badgeKey)
      badgeHolders.add(id)
    },
    close: () => db.close(),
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
