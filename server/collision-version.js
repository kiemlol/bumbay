import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// The VM runs the same geometry modules that Vite baked into the client.
// Include their transitive data dependencies in both the build and the digest.
export const worldFiles = [
  'src/station.js',
  'src/town.js',
  'src/coast.js',
  'src/spans.json',
  'src/swim.js',
  'src/balance.js',
  'src/scooter.js',
  'src/camp/geography.js',
  'src/cafe/plan.js',
  'src/dealer/plan.js',
]
const hash = createHash('sha256')
for (const path of worldFiles) hash.update(path).update(readFileSync(new URL('../' + path, import.meta.url)))
export const collisionVersion = 'm1-' + hash.digest('hex').slice(0, 16)
