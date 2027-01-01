import * as T from 'three'

// A house has many overlapping surfaces (two walls, glass, furniture,
// lettering...). Blend the closest skin once. Otherwise even 20% opacity
// on each layer adds up to an opaque silhouette over the player.
const depth = new T.MeshBasicMaterial({
  colorWrite: false,
  transparent: true,
  side: T.DoubleSide,
  forceSinglePass: true,
})
export function facadeLayer(geometry, paint) {
  const tint = paint.clone()
  tint.onBeforeCompile = paint.onBeforeCompile
  tint.customProgramCacheKey = paint.customProgramCacheKey
  tint.transparent = true
  tint.depthWrite = false
  tint.forceSinglePass = true
  const shell = new T.Mesh(geometry, depth)
  const skin = new T.Mesh(geometry, tint)
  shell.renderOrder = 80
  skin.renderOrder = 81
  skin.castShadow = skin.receiveShadow = true
  shell.add(skin)
  return shell
}
