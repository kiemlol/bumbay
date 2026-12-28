// Export the actual game surfaces, including vertex colours and the separate
// links of each flexible blank. No browser or raster texture baking needed.
import { Group, Scene } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { species, rods } from '../src/camp/lake.js'
import { specimen } from '../src/camp/aquarium.js'
import { tackle } from '../src/camp/tackle.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const scene = new Scene()
scene.name = 'Trại Hồ Thông'
for (const { id } of species) {
  const fish = specimen(id)
  fish.position.set(3.99 * (id % 2), -2.45 * Math.floor(id / 2), 0)
  scene.add(fish)
}
for (const { id, name } of rods) {
  const root = new Group()
  root.name = name
  const { blank, eyes } = tackle(root, id)
  blank.forEach((part, i) => (part.name = 'Blank ' + (i + 1)))
  eyes.forEach((part, i) => (part.name = 'Guide ' + (i + 1)))
  root.position.set(7.53, -1.34 - 2.45 * id, 0)
  root.rotation.y = Math.PI / 2
  scene.add(root)
}
const buffer = await new GLTFExporter().parseAsync(scene, { binary: true, trs: true })
const path = process.argv[2] || 'dist/Ho-Thong.glb'
await mkdir(dirname(path), { recursive: true })
await writeFile(path, new Uint8Array(buffer))
console.log(path, scene.children.map((m) => m.name).join(' · '))
