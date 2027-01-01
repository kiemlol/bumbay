import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'

export async function parseModel(bytes) {
  // Decode compressed archives off the JS thread where supported. Skip a
  // second multi-megabyte copy when the GLB already spans its own buffer.
  let buffer = bytes
  if (bytes[0] === 31) {
    if (typeof DecompressionStream === 'function') {
      const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      buffer = new Uint8Array(await new Response(decoded).arrayBuffer())
    } else buffer = gunzipSync(bytes)
  }
  const whole = buffer.byteOffset === 0 && buffer.buffer.byteLength === buffer.byteLength
  const { scene } = await new GLTFLoader().parseAsync(
    whole ? buffer.buffer : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
    ''
  )
  return scene
}
