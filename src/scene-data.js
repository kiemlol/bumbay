import * as T from 'three'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'

// Corner splits preserve hard edges, texture seams and baked Blender AO.
// Decode once, then share these buffers across all copies in town.
export async function loadTown(base = location.href) {
  const [town, casino] = await Promise.all(
    ['./bay.bin?v=dealer1', './palace.bin?v=royal1'].map(async (url) => {
      const response = await fetch(new URL(url, base))
      if (!response.ok) throw new Error('Vịnh Bông ' + response.status)
      return decodeTown(new Uint8Array(await response.arrayBuffer()))
    })
  )
  town.Cafe = town.Cafe_LOD = casino.Palace
  return town
}
// Count bytes when Content-Length is known. Proxies may stream without
// it, in which case only report milestones actually reached.
export async function roomMeshes(area, base, progress) {
  const path = area === 'camp' ? './lake.bin?v=islets1' : './cafe.bin?v=royal2'
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw Error('Không tải được cảnh ' + response.status)
  const total = Number(response.headers.get('content-length'))
  let bytes
  if (!response.body || !total || total > 32000000 || response.headers.has('content-encoding')) {
    bytes = new Uint8Array(await response.arrayBuffer())
  } else {
    const stream = response.body.getReader()
    bytes = new Uint8Array(total)
    let offset = 0,
      previous = 0
    while (true) {
      const { done, value } = await stream.read()
      if (done) break
      bytes.set(value, offset)
      offset += value.length
      const fraction = Math.floor((40 * offset) / total)
      if (fraction > previous) progress(8 + fraction)
      previous = fraction
    }
    if (offset !== total) throw Error('Dữ liệu chưa đầy đủ')
  }
  progress(50)
  return decodeTown(bytes)
}

export function decodeTown(raw) {
  const bytes = raw[0] === 31 ? gunzipSync(raw) : raw
  const base = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true) + 4
  const manifest = JSON.parse(new TextDecoder().decode(bytes.subarray(4, base)))
  const library = {}
  const gamma = Array.from({ length: 256 }, (_, i) =>
    Math.round(255 * new T.Color(i / 255, 0, 0).convertSRGBToLinear().r)
  )
  for (const [key, [n, m, start]] of Object.entries(manifest)) {
    let cursor = base + start
    function read(Type, count) {
      const size = count * Type.BYTES_PER_ELEMENT
      const array = new Type(bytes.slice(cursor, cursor + size).buffer)
      cursor += size
      return array
    }
    const geo = new T.BufferGeometry()
    const positions = read(Int16Array, n * 3)
    const xyz = new Float32Array(positions.length)
    for (let i = 0; i < xyz.length; i++) xyz[i] = positions[i] * 0.001
    geo.setAttribute('position', new T.BufferAttribute(xyz, 3))
    geo.setAttribute('normal', new T.BufferAttribute(read(Int8Array, n * 3), 3, true))
    const rgb = read(Uint8Array, n * 3)
    for (let j = 0; j < rgb.length; j++) rgb[j] = gamma[rgb[j]]
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3, true))
    const texels = read(Int16Array, n * 2)
    const uv = new Float32Array(texels.length)
    for (let i = 0; i < uv.length; i++) uv[i] = texels[i] / 2048
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
    geo.setAttribute('fixture', new T.BufferAttribute(read(Uint8Array, n), 1))
    geo.setIndex(new T.BufferAttribute(read(n <= 65535 ? Uint16Array : Uint32Array, m), 1))
    geo.computeBoundingSphere()
    geo.computeBoundingBox()
    library[key] = geo
  }
  return library
}
// Send raw attributes once, including precomputed bounds. Three's scene
// JSON format would copy millions of numbers through ordinary arrays.
export function packGeometry(library) {
  const buffers = new Set()
  function store(a) {
    buffers.add(a.array.buffer)
    return [a.array, a.itemSize, a.normalized]
  }
  const shapes = {}
  for (const [name, g] of Object.entries(library)) {
    const attrs = {}
    for (const [key, a] of Object.entries(g.attributes)) attrs[key] = store(a)
    shapes[name] = { attrs, index: g.index && store(g.index), box: g.boundingBox, sphere: g.boundingSphere }
  }
  return { shapes, buffers: [...buffers] }
}

export function restoreGeometry(shapes) {
  const library = {}
  for (const [name, { attrs, index, box, sphere }] of Object.entries(shapes)) {
    const g = new T.BufferGeometry()
    for (const [key, values] of Object.entries(attrs)) g.setAttribute(key, new T.BufferAttribute(...values))
    if (index) g.setIndex(new T.BufferAttribute(...index))
    if (box) g.boundingBox = new T.Box3().copy(box)
    if (sphere) g.boundingSphere = new T.Sphere().copy(sphere)
    library[name] = g
  }
  return library
}
