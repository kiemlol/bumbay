import * as T from 'three'
import { liveFish } from './aquarium.js'
import { tackle } from './tackle.js'

// One renderer for the town, the lake and the bag. Icons are small stills
// of the same meshes, rendered only once for each distinct item.
export function bagDisplay(renderer, resize, snapshot, still) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 28)
  camera.position.z = 10
  const sun = new T.DirectionalLight(0xfff6e0, 2.28)
  sun.position.set(-4, 7, 4)
  const rim = new T.DirectionalLight(0x88ffff, 2.64)
  rim.position.set(2, 3, -4)
  const model = new T.Group()
  scene.add(sun, rim, new T.HemisphereLight(0xffffef, 0xffdce2, 1.95), model)
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      vertexShader: `varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,.99999,1.);}`,
      fragmentShader: `varying vec2 coord;
        void main(){
          vec2 p=coord;
          vec3 c=mix(vec3(.026,.136,.271),vec3(.016,.45,.61),p.y);
          c+=vec3(.006,.41,.31)*exp(-3.4*length((p-vec2(.38,.69))*vec2(.81,1.02)));
          float ray=p.x-.46*p.y;
          float shafts=sin(ray*19.7+.6)+.75*sin(ray*39.)+.38*sin(ray*75.3);
          c+=vec3(.033,.048,.06)*max(0.,shafts)*smoothstep(.16,.98,p.y);
          c*=.92+.08*sin(3.14*p.x);
          gl_FragColor=vec4(c,1.);
        }`,
    })
  )
  backdrop.frustumCulled = false
  scene.add(backdrop)
  const cache = new Map()
  function product(rod, id) {
    const key = (rod ? 'rod' : 'fish') + id
    if (!cache.has(key)) {
      const m = rod ? new T.Group() : liveFish(id)
      if (rod) {
        const grip = new T.Group()
        tackle(grip, id)
        grip.rotation.y = Math.PI / 2
        m.add(grip)
        m.rotation.x = 0.39
      }
      const box = new T.Box3().setFromObject(m, true)
      m.position.sub(box.getCenter(new T.Vector3()))
      cache.set(key, { m, size: box.getSize(new T.Vector3()) })
    }
    return cache.get(key)
  }
  function display(item) {
    if (model.children[0] !== item?.m) {
      model.clear()
      if (item) model.add(item.m)
    }
  }
  function frame(w, h, left, top, pixels) {
    camera.left = -left / pixels
    camera.right = (w - left) / pixels
    camera.top = top / pixels
    camera.bottom = (top - h) / pixels
    camera.updateProjectionMatrix()
  }
  function icon(rod, id) {
    const src = still?.((rod ? 'rod' : 'fish') + id)
    if (src) return src
    const item = product(rod, id)
    if (item.icon) return item.icon
    display(item)
    model.position.set(0, 0, 0)
    model.rotation.set(0, -0.17, rod ? 0.72 : 0.094, 'ZXY')
    const b = new T.Box3().setFromObject(model, true)
    const v = b.getSize(new T.Vector3())
    model.position.sub(b.getCenter(new T.Vector3()))
    frame(1, 1, 0.5, 0.5, 0.95 / Math.max(v.x, v.y))
    backdrop.visible = false
    item.icon = snapshot(scene, camera)
    backdrop.visible = true
    return item.icon
  }
  function draw(rod, id, spin, rect, t) {
    resize()
    const item = id == null ? null : product(rod, id)
    display(item)
    if (item) {
      const { m, size } = item
      if (!rod) {
        m.userData.swim.value = t * 3.73
        m.userData.sheen.value = 0.06
      }
      const angle = rod ? Math.min(0.48, Math.atan2(rect.height * 0.75, rect.width)) : 0.038
      model.rotation.set(rod ? 0.1 : 0.087, spin - 0.174 + 0.108 * Math.sin(0.83 * t), angle, 'ZXY')
      const fit = Math.min(
        (rect.width * 0.9) / (size.x + 0.16 * size.z),
        (rect.height * 0.88) / (size.y + size.x * angle)
      )
      frame(innerWidth, innerHeight, rect.left + rect.width * 0.5, rect.top + rect.height * 0.49, fit)
      model.position.set(0, 0.032 * Math.sin(1.84 * t), 0)
    }
    renderer.render(scene, camera)
  }
  function prepare(rod = 0) {
    display(product(true, rod))
    return renderer.compileAsync(scene, camera)
  }
  return { icon, draw, prepare }
}
