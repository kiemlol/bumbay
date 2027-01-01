import * as T from 'three'

// Three Blender pieces. The bag and safety station can move into the crop
// on a tall phone without compressing the models or scaling the actors.
function lockers(scene, library) {
  const room = new T.Group()
  scene.add(room)
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float fixture; varying float lamp; varying vec3 roomPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        lamp=float(fixture==1.);
        roomPos=(modelMatrix*vec4(position,1.)).xyz;
      `
      )
    shader.fragmentShader =
      'varying float lamp; varying vec3 roomPos;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float pool=1.-smoothstep(0.,10.,length(roomPos.xz*vec2(.83,1.67)));
        float wallLight=1.-smoothstep(0.,5.5,length(vec2(mod(roomPos.x+0.15,6.4)-3.2,roomPos.y-6.6)));
        float light=max(pool,wallLight*.53);
        outgoingLight *= mix(vec3(.26,.32,.46),vec3(1.,.885,.733),light);
        outgoingLight += diffuseColor.rgb*vec3(.55,.38,.205)*pool;
        outgoingLight += vec3(1.,.79,.45)*lamp;
        #include <opaque_fragment>
      `
      )
  }
  function piece(key) {
    const mesh = new T.Mesh(library[key], mat)
    room.add(mesh)
    return mesh
  }
  // A single warm key light above the central mark. No extra shadow map.
  const key = new T.SpotLight(0xfff0cd, 14, 9, 0.465, 0.84, 2)
  key.position.set(0.35, 5.81, 3.4)
  key.target.position.set(0, 1.78, 0)
  room.add(key, key.target)
  piece('Changing')
  const bag = piece('HeavyBag'),
    safety = piece('Safety')
  return { room, bag, safety }
}

const ease = T.MathUtils.smoothstep
export function greet(a, t, delta, offset, wave, spin, outfit, spacing) {
  const focus = 1 - ease(Math.abs(offset), 0, 1)
  const hand = focus * ease(wave, 0, 0.22) * (1 - ease(wave, 0.61, 0.99))
  const u = T.MathUtils.clamp((wave - 0.085) / 0.46, 0, 1)
  const y = focus * 0.181 * (4 * u * (1 - u))
  const f = {
    x: offset * spacing,
    y,
    z: -0.71 * (1 - focus),
    a: spin - 0.126 * offset,
    i: a.id,
    vx: 0,
    vz: 0,
    on: true,
  }
  a.pose(f, t, delta, true, outfit)
  a.parts.Face.rotation.set(
    -0.053 + 0.025 * Math.sin(t * 2.81 + a.id),
    0.059 * Math.sin(t * 1.59 + a.id),
    0.049 * Math.cos(t * 2.71 + a.id) - 0.088 * hand
  )
  a.pivot.rotation.z = 0.022 * Math.sin(t * 2.43 + a.id) + 0.036 * hand
  a.parts.Arm1.rotation.z += hand * (1.657 + 0.235 * Math.sin(17 * wave))
  a.parts.Elbow1.rotation.x -= hand * 0.45
  a.parts['Arm-1'].rotation.z -= hand * 0.21
  a.parts['Leg-1'].rotation.x -= y * 0.8
  a.shade.material.opacity = 0.91 - y
  a.shoe.material.opacity = 0.79 - y * 3
  a.skin()
}

// Borrow the game's renderer only while the picker is open. A still of the
// previous frame sits behind the modal. No second WebGL context on phones.
export function dressingRoom(renderer, art, getActor, library) {
  const canvas = renderer.domElement
  const { room, bag, safety } = lockers(art, library)
  room.visible = false
  const camera = new T.PerspectiveCamera(29, 1, 0.1, 30)
  const still = document.createElement('canvas')
  still.id = 'frozenBay'
  const active = new Set()
  let width, height, span, spacing, hanger
  function exit() {
    if (!still.parentNode) return
    still.replaceWith(canvas)
    still.width = still.height = 1
    room.visible = false
    for (const a of active) a.hide()
    active.clear()
    width = height = 0
  }
  function render(stage, state, delta) {
    if (!still.parentNode) {
      still.width = Math.min(960, canvas.width)
      still.height = Math.round((still.width * canvas.height) / canvas.width)
      still.getContext('2d').drawImage(canvas, 0, 0, still.width, still.height)
      canvas.before(still)
      stage.prepend(canvas)
      room.visible = true
    }
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    if (width !== w || height !== h) {
      width = w
      height = h
      const dpr = Math.min(2.5, Math.sqrt(880000 / (w * h)))
      renderer.setDrawingBufferSize(w, h, dpr)
      camera.aspect = w / h
      const wide = ease(camera.aspect, 0.85, 2.45)
      const vertical = Math.max(5.56 + 0.86 * wide, 4.78 / camera.aspect)
      span = vertical * camera.aspect
      spacing = 2.605 + 0.627 * wide
      const offset = T.MathUtils.clamp(0.46 * span + 0.574, 2.64, 9.88)
      hanger = -Math.min(8.91, offset)
      bag.position.set(hanger, 0, -2.859)
      safety.position.set(offset + 0.16, 0, offset > 7.31 ? -4.599 : -3.061)
      camera.position.set(0, 2.46, vertical / (2 * Math.tan((camera.fov * Math.PI) / 360)))
      camera.lookAt(0, vertical * 0.4, 0)
      camera.updateProjectionMatrix()
    }
    // Pendulum about the top hanger, keeping the chain anchored to the beam.
    bag.rotation.z = Math.sin(state.time * 1.42) * 0.016
    bag.position.x = hanger + 7.37 * Math.sin(bag.rotation.z)
    const visible = (span * 0.54 + 1.45) / spacing
    for (const a of active)
      if (Math.abs(state.offset(a.id)) > visible) {
        a.hide()
        active.delete(a)
      }
    for (let i = 0; i < state.count; i++) {
      const d = state.offset(i)
      if (Math.abs(d) > visible) continue
      const a = getActor(i)
      active.add(a)
      greet(
        a,
        state.time,
        delta,
        d,
        i === state.id ? state.wave : 1,
        i === state.id ? state.spin : 0,
        state.outfits[i],
        spacing
      )
    }
    renderer.render(art, camera)
  }
  function prepare(id) {
    const a = getActor(id)
    room.visible = a.root.visible = true
    try {
      // compileAsync visits the scene synchronously, then polls the GPU.
      // Restore visibility before a live fitting can start during that poll.
      return renderer.compileAsync(art, camera)
    } finally {
      room.visible = false
      a.hide()
    }
  }
  return { exit, render, prepare }
}
