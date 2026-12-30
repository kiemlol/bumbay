import { loadTown, roomMeshes, packGeometry, restoreGeometry } from './scene-data.js'
import { bakeTrail } from './camp/trail.js'

self.onmessage = async ({ data: { area, base, reef } }) => {
  const progress = (progress) => self.postMessage({ progress })
  try {
    const scene = area === 'town' ? await loadTown(base, progress) : await roomMeshes(area, base, progress)
    if (area === 'town') delete scene.Cafe_LOD
    else progress(55)
    const { shapes: library, buffers } = packGeometry(scene)
    if (area !== 'camp') return self.postMessage({ library }, buffers)
    const { shapes, ...props } = bakeTrail(restoreGeometry(reef).reef, progress)
    const kit = packGeometry(shapes)
    self.postMessage({ library, kit: kit.shapes, props }, [...buffers, ...kit.buffers])
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
