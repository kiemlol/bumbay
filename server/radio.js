import { tracks } from '../src/station.js'

// One station for the entire VM. No per-user playhead or audio packets.
export function createRadio(db) {
  const exec = (sql, ...values) => db.prepare(sql).bind(...values)
  exec(
    'CREATE TABLE IF NOT EXISTS bay_radio (id INTEGER PRIMARY KEY CHECK(id=1), track TEXT NOT NULL, started INTEGER NOT NULL)'
  ).run()
  exec("INSERT OR IGNORE INTO bay_radio VALUES (1,'christmas',?)", Date.now()).run()
  let current = exec('SELECT track,started FROM bay_radio WHERE id=1').all().results[0]
  let lastSwitch = 0
  return {
    get current() {
      return current
    },
    select(track, near) {
      if (typeof track !== 'string' || !Object.hasOwn(tracks, track)) return 400
      if (!near) return 403
      if (track === current.track) return 200
      const started = Date.now()
      if (started - lastSwitch < 1200) return 429
      if (started <= current.started) return 429
      exec('UPDATE bay_radio SET track=?,started=? WHERE id=1', track, started).run()
      lastSwitch = started
      current = { track, started }
      return 200
    },
  }
}

// Safari probes single bytes and seeks to the current shared playhead.
export function audioRange(range, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  return start <= end && start < size ? { start, end } : null
}
