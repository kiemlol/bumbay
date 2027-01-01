import { readBytes } from './load-bytes.js'
import * as T from 'three'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'

// The town archive is larger than some browsers' HTTP cache entry limit.
// Keep just this versioned, static asset. Never store login or game state.
async function townPart(url, progress, large) {
  let cache
  if (large && url.protocol.startsWith('http') && url.searchParams.get('v')) {
    try {
      if (globalThis.caches) cache = await caches.open('bump-bay-town')
      const hit = cache && (await cache.match(url))
      if (hit) {
        const bytes = await readBytes(hit, progress)
        return decodeTown(bytes)
      }
    } catch {
      // Private browsing, storage eviction or a damaged cached archive.
      await cache?.delete(url).catch(() => {})
    }
  }
  const response = await fetch(url, { cache: 'force-cache' })
  if (!response.ok) throw new Error('Vịnh Bông ' + response.status)
  const bytes = await readBytes(response, progress)
  const models = decodeTown(bytes)
  if (cache) {
    try {
      // Complete the write before the short-lived worker terminates.
      await cache.put(url, new Response(bytes, { headers: { 'Content-Length': String(bytes.byteLength) } }))
      for (const old of await cache.keys()) if (old.url !== url.href) await cache.delete(old)
    } catch {
      // Quota limits must not block entering town.
    }
  }
  return models
}

// Corner splits preserve hard edges, texture seams and baked Blender AO.
// Decode once, then share these buffers across all copies in town.
export async function loadTown(base = location.href, progress = () => {}) {
  const portions = [0, 0, 0]
  const update = (i, fraction) => {
    portions[i] = fraction
    progress(portions[0] * 0.91 + portions[1] * 0.03 + portions[2] * 0.06)
  }
  const [town, casino, marina] = await Promise.all(
    ['./bay.bin?v=motors2', './palace.bin?v=royal1', './marina.bin?v=compass1'].map(async (url, i) => {
      const models = await townPart(new URL(url, base), (fraction) => update(i, fraction * 0.9), i === 0)
      update(i, 1)
      return models
    })
  )
  town.Cafe = town.Cafe_LOD = casino.Palace
  return Object.assign(town, marina)
}
// Count bytes when Content-Length is known. Proxies may stream without
// it, in which case only report milestones actually reached.
export async function roomMeshes(area, base, progress) {
  const path =
    area === 'camp'
      ? './lake.bin?v=islets1'
      : area === 'garage'
        ? './salon.bin?v=motors2'
        : './cafe.bin?v=royal2'
  const response = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(30000),
    cache: 'force-cache',
  })
  if (!response.ok) throw Error('Không tải được cảnh ' + response.status)
  const bytes = await readBytes(response, (fraction) => progress(8 + Math.floor(40 * fraction)))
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
