import { fishWeight, species } from '../src/camp/lake.js'

const pageSize = 200
const specimen = (id, fish, cm, weight) => [id, fish, cm, weight]

// This is the only writer. Its arguments come from the simulation, never a
// deserialized request. The history API is a per-account, forward-only log.
export function fishBook(db) {
  const all = db.prepare('SELECT species,total,cm,weight FROM bay_fish_records WHERE account=?')
  const add = db.prepare(`INSERT INTO bay_catches
    (cast_id,account,species,cm,weight,rod,zone,area,period,sky,landed)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(cast_id) DO NOTHING`)
  const best = db.prepare(
    'SELECT total,cm,weight,best_id FROM bay_fish_records WHERE account=? AND species=?'
  )
  const page = db.prepare(`SELECT id,species,cm,weight FROM bay_catches
    WHERE account=? AND id>? ORDER BY id LIMIT ?`)
  return {
    read(user, after = 0) {
      if (!Number.isSafeInteger(after) || after < 0) throw Error('cursor')
      const { results } = page.bind(user, after, pageSize + 1).all()
      return {
        me: user,
        more: results.length > pageSize,
        records: results.length ? all.bind(user).all().results : undefined,
        rows: results.slice(0, pageSize).map((r) => specimen(r.id, r.species, r.cm, r.weight)),
      }
    },
    land({ id, user, anchor, climate, line }) {
      const { fish, cm, kg, area } = line.prize
      if (
        line.state !== 'caught' ||
        !(line.progress >= 1) ||
        !(line.strain < 1) ||
        species[fish.id] !== fish ||
        !fish.areas.includes(area) ||
        area !== line.mark.area ||
        !Number.isInteger(cm) ||
        cm < fish.min ||
        cm > fish.max ||
        kg !== fishWeight(fish, cm)
      )
        throw Error('invalid specimen')
      const weight = Math.round(kg * 100)
      const { changes, lastInsertRowid } = add
        .bind(
          id,
          user,
          fish.id,
          cm,
          weight,
          line.rod.id,
          anchor.zone,
          area,
          climate.period,
          climate.sky,
          Date.now()
        )
        .run().meta
      if (!changes) return null
      const record = best.bind(user, fish.id).all().results[0]
      return {
        row: specimen(lastInsertRowid, fish.id, cm, weight),
        me: user,
        records: [{ species: fish.id, total: record.total, cm: record.cm, weight: record.weight }],
        record: record.best_id === lastInsertRowid,
      }
    },
  }
}
