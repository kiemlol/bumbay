import * as T from 'three'
import { lighthouse, seaLevel } from './town.js'
import { isCar } from './scooter.js'

// Camera-facing optical scatter. Keep depth testing, so the driver,
// bodywork or a wall can hide the glow. No full-screen bloom pass.
function flare(width, height, tint, power, directional) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { power, tint: { value: new T.Color(tint) } },
    vertexShader: `
      varying vec2 q;
      varying float facing;
      void main(){
        q=uv*2.-1.;
        vec4 center=modelViewMatrix[3];
        float scale=length(modelMatrix[0].xyz);
        float axis=dot(normalize(modelViewMatrix[2].xyz),normalize(-center.xyz));
        facing=${directional ? 'smoothstep(.08,.78,axis)' : '1.'};
        center.xy+=position.xy*scale;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 q; varying float facing;
      uniform vec3 tint; uniform float power;
      void main(){
        float r2=dot(q,q);
        float energy=(.42*exp(-5.8*r2)+.56*exp(-25.*r2)+.19*exp(-7.*q.x*q.x-240.*q.y*q.y));
        gl_FragColor=vec4(tint,facing*power*energy);
        #include <colorspace_fragment>
      }`,
  })
  const glow = new T.Mesh(new T.PlaneGeometry(width, height), mat)
  glow.renderOrder = 4
  return glow
}

// Metres in each Blender model at zero steering, measured at the outer
// surface of the front optics. The SH cluster and the car lights are fixed.
const optics = [
  { y: 0.747, z: 0.806, spread: 0.087, size: 0.44, lens: 'Smoked lens', gain: 1.15 },
  { y: 1.057, z: 0.602, spread: 0, size: 0.58 },
  { y: 0.83, z: 0.678, spread: 0.041, size: 0.46, lens: 'Reflector', gain: 1.52 },
  { y: 0.947, z: 0.598, spread: 0, size: 0.6, lens: 'Iris', gain: 2.1 },
  { y: 0.12, z: 1.566, spread: 0.51, size: 0.61 },
  { y: 0.481, z: 1.404, spread: 0.527, size: 0.67 },
  { y: 0.497, z: 1.462, spread: 0.449, size: 0.67 },
]
export function vehicleLights(chassis, steering, kind, paint) {
  const spec = optics[kind]
  const mount = kind === 0 || isCar(kind) ? chassis : steering
  const origin = new T.Vector3(0, spec.y, spec.z)
  const tint = kind === 1 ? 0xffebbd : 0xd6efff
  const power = { value: 0 }
  // The GLBs batch the speedometer digits, indicators and the front
  // reflectors by paint. Only illuminate the vertices in the lamp housing.
  const point = new T.Vector3()
  chassis.updateWorldMatrix(true, true)
  const inv = chassis.matrixWorld.clone().invert()
  mount.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { name } = mesh.material
    if (!['Daylight', 'LED', spec.lens].includes(name) && !(kind === 3 && name === 'Reflector')) return
    const positions = mesh.geometry.attributes.position
    const weights = new Uint8Array(positions.count)
    const frame = new T.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)
    let found = false
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(frame)
      if (Math.abs(point.y - spec.y) > 0.13 || Math.abs(point.z - spec.z) > 0.155) continue
      weights[i] = 255
      found = true
    }
    if (!found) return
    mesh.geometry.setAttribute('headlamp', new T.Uint8BufferAttribute(weights, 1, true))
    const m = mesh.material.clone()
    if (paint.has(mesh.material)) paint.add(m)
    mesh.material = m
    const gain = name === spec.lens ? spec.gain : name === 'LED' ? 3.5 : 4.1
    const color = new T.Color(tint).multiplyScalar(gain)
    m.customProgramCacheKey = () => 'vehicle-optics'
    m.onBeforeCompile = (s) => {
      s.uniforms.lampTint = { value: color }
      s.uniforms.lampPower = power
      s.vertexShader =
        'attribute float headlamp; varying float litLens;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        litLens=headlamp;`
        )
      s.fragmentShader =
        'varying float litLens; uniform vec3 lampTint; uniform float lampPower;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=lampTint*lampPower*litLens;`
        )
    }
  })
  const housing = new T.Group()
  housing.name = 'Front optics'
  mount.add(housing)
  housing.position.copy(origin)
  if (mount === steering) housing.position.sub(steering.position)
  for (const x of spec.spread ? [-spec.spread, spec.spread] : [0]) {
    const glow = flare(spec.size, spec.size * (isCar(kind) ? 0.47 : 0.82), tint, power, true)
    glow.name = 'Lens glow'
    glow.position.x = x
    housing.add(glow)
  }
  // A single soft road pool keeps the mobile light count constant, even
  // for the two strips of the Manta. Fork-mounted lamps cast as they turn.
  const beam = new T.SpotLight(tint, 0, 16, 0.54, 0.65, 1.52)
  beam.name = 'Low beam'
  beam.target.position.set(0, -spec.y, 2.54 - spec.z)
  housing.add(beam, beam.target)
  return (night) => {
    power.value = T.MathUtils.clamp(night, 0, 1)
    housing.visible = power.value > 0.001
    beam.intensity = power.value * (isCar(kind) ? 28 : 35)
  }
}

export const sweepPeriod = 10
const lensY = 15.32
// The local +Z axis crosses the centre of the glazed lantern between
// the two cornices of models/town/landmarks.py.
export function beacon(scene, u) {
  const root = new T.Group()
  root.name = 'Sao Mai • Lantern'
  root.position.set(lighthouse.x, lensY, lighthouse.z)
  scene.add(root)
  const axis = (u.beacon = { value: new T.Vector2(0, 1) })
  const energy = { value: 0 }
  const reach = { value: 1 }
  const glass = new T.Mesh(
    new T.CylinderGeometry(1.292, 1.292, 1.94, 20, 1, true),
    new T.ShaderMaterial({
      uniforms: { axis, night: u.night, haze: u.haze, reach },
      vertexShader: `varying vec3 local;
      void main(){local=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec2 axis; uniform vec3 haze; uniform float night,reach; varying vec3 local;
      void main(){
        float forward=max(0.,dot(normalize(local.xz),axis));
        float lens=pow(forward,7.)*exp(-1.18*local.y*local.y);
        float ridge=cos(31.416*local.y);
        vec3 color=mix(vec3(.95,.53,.139),vec3(.72,.29,.047),night)*(.88+.09*ridge);
        color+=lens*vec3(1.5,1.05,.72)*(1.+.21*ridge);
        gl_FragColor=vec4(mix(haze,color,reach),1.);
        #include <colorspace_fragment>
      }`,
    })
  )
  glass.layers.enable(2)
  root.add(glass)
  const rotator = new T.Group()
  rotator.name = 'Rotating optic'
  root.add(rotator)
  const light = flare(12, 11, 0xffdc8b, energy, false)
  light.position.z = 1.42
  rotator.add(light)
  const length = 78
  const beam = new T.Mesh(
    new T.CylinderGeometry(6.6, 0.78, length, 32, 1, true).translate(0, length / 2, 0).rotateX(Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.BackSide,
      uniforms: { night: u.night, reach },
      vertexShader: `
      varying vec3 eye,side;
      varying float k;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        side=normalMatrix*normal;
        k=uv.y;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float night,reach;
      varying vec3 eye,side;
      varying float k;
      void main(){
        float edge=abs(dot(normalize(side),normalize(eye)));
        float fade=smoothstep(0.,.025,k)*(1.-smoothstep(.52,1.,k));
        float profile=smoothstep(.035,.975,edge);
        float energy=reach*fade*profile*(.163+night*.416)/(1.+4.8*k);
        gl_FragColor=vec4(1.,.825,.445,energy);
        #include <colorspace_fragment>
      }`,
    })
  )
  beam.name = 'Sweeping beam'
  beam.position.z = 1.15
  beam.rotation.x = Math.asin((lensY - seaLevel) / length)
  beam.renderOrder = 3
  rotator.add(beam)
  const aim = new T.Vector3()
  return (time, camera, overview) => {
    const angle = time * ((Math.PI * 2) / sweepPeriod)
    rotator.rotation.y = angle
    axis.value.set(Math.sin(angle), Math.cos(angle))
    aim.subVectors(camera.position, root.position)
    const far = scene.fog?.far ?? 76
    const visibility = overview ? 1 : 1 - T.MathUtils.smoothstep(aim.length(), far - 27, far)
    reach.value = overview ? 1.82 : visibility
    root.visible = visibility > 0
    aim.normalize()
    const pass = Math.max(0, aim.x * axis.value.x + aim.z * axis.value.y)
    energy.value = visibility * (0.43 + u.night.value * 0.72 + 1.2 * pass ** 12)
    light.scale.setScalar(overview ? 1.86 : 1)
  }
}
