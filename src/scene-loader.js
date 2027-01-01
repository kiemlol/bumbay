import { loadTown, roomMeshes, restoreGeometry, packGeometry } from './scene-data.js'
import { bakeTrail } from './camp/trail.js'
import { sceneJob } from './scene-job.js'

export async function loadScene(area, report = () => {}, reef, pending) {
  const base = document.baseURI
  // The town still owns its live reef buffers. Transfer only a copy.
  const data = await (pending ?? sceneJob(area, base, report, reef && packGeometry({ reef: reef.clone() })))
  if (!data) {
    if (area === 'town') return loadTown(base, report)
    const library = await roomMeshes(area, base, report)
    await report(55)
    return { library, kit: reef && bakeTrail(reef) }
  }
  const library = restoreGeometry(data.library)
  if (area === 'town') {
    library.Cafe_LOD = library.Cafe
    return library
  }
  return { library, kit: data.kit && { ...data.props, shapes: restoreGeometry(data.kit) } }
}
