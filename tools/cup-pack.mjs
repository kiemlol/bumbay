// Usage: node tools/cup-pack.mjs /path/to/Duaxe/packed/cup.bin
// Preserve all four original circuits. Remove the source game's rider and
// mount rigs, their animation data and every unused vertex buffer.
import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const data = gunzipSync(await readFile(process.argv[2]))
const total = data.readUInt32LE(8),
  size = data.readUInt32LE(12)
const gltf = JSON.parse(data.subarray(20, 20 + size))
const source = data.subarray(28 + size, total)
const meshes = gltf.meshes.filter((m) => !/^(Rider|Left|Right|Helmet|Scarf|Mount)/.test(m.name))
const chunks = [],
  accessors = [],
  bufferViews = []
let length = 0
function copy(index) {
  const accessor = gltf.accessors[index],
    view = gltf.bufferViews[accessor.bufferView]
  bufferViews.push({ ...view, byteOffset: length })
  const bytes = source.subarray(view.byteOffset, view.byteOffset + view.byteLength)
  chunks.push(bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4))
  length += Math.ceil(bytes.length / 4) * 4
  accessors.push({ ...accessor, bufferView: bufferViews.length - 1 })
  return accessors.length - 1
}
for (const mesh of meshes)
  for (const p of mesh.primitives) {
    p.indices = copy(p.indices)
    p.attributes = Object.fromEntries(
      Object.entries(p.attributes).map(([name, index]) => [name, copy(index)])
    )
  }
const nodes = meshes.map((m, i) => ({ name: m.name, mesh: i }))
const document = {
  asset: gltf.asset,
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes,
  meshes,
  accessors,
  bufferViews,
  buffers: [{ byteLength: length }],
}
const raw = Buffer.from(JSON.stringify(document))
const json = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)])
const header = Buffer.alloc(20),
  binary = Buffer.alloc(8)
header.write('glTF')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + json.length + length, 8)
header.writeUInt32LE(json.length, 12)
header.write('JSON', 16)
binary.writeUInt32LE(length)
binary.write('BIN\0', 4)
const pack = gzipSync(Buffer.concat([header, json, binary, ...chunks, data.subarray(total)]), {
  level: 9,
  mtime: 0,
})
await writeFile('cup/packed/cup.bin', pack)
await writeFile(
  'cup/packed/info.json',
  JSON.stringify({ hash: createHash('sha256').update(pack).digest('hex'), size: pack.length }) + '\n'
)
console.log('Four original courses, garage drivers supplied by Bump Bay', pack.length)
