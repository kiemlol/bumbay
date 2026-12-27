import * as T from 'three'
import { lamps, pads, firs, decks, wharf, spruces } from './town.js'
import { group, box, oval, batch } from './art.js'

const { sin, cos, PI } = Math
const mix = T.MathUtils.lerp,
  smooth = T.MathUtils.smoothstep
export const dayLength = 480
export function skyTime(seconds, mode = 0) {
  const hour = [(15 + (seconds * 24) / dayLength) % 24, 12, 17.9, 22][mode]
  const elevation = cos(((hour - 12) * PI) / 12)
  return {
    hour,
    day: smooth(elevation, -0.21, 0.32),
    sunset: 1 - smooth(Math.abs(elevation), 0, 0.4),
    glow: 1 - smooth(elevation, -0.17, 0.36),
  }
}
// Fall in a volume anchored to the world. Wrap only at the edges of the volume
// so camera motion never pulls snowflakes along with the player.
function snowfall(scene, u) {
  const pts = []
  for (let i = 0; i < 1750; i++) pts.push(Math.random() * 48, Math.random() * 21, Math.random() * 48)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  const particles = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      vertexShader: `uniform float seconds,pixelHeight; varying float fade;
   void main(){
    float k=fract(position.x*.759+position.z*2.81);
    vec3 p=position;
    p.x+=.67*sin(seconds*.72+p.z)+seconds*.34;
    p.z+=.58*cos(seconds*.42+p.x*.33);
    p.y=mod(p.y-seconds*(.66+k*.69),21.)-.4;
    p.xz=mod(p.xz-cameraPosition.xz+24.,48.)-24.;
    fade=(.48+.48*k)*(1.-smoothstep(17.,23.8,length(p.xz)))*smoothstep(-.3,.35,p.y);
    p.xz+=cameraPosition.xz;
    vec4 v=viewMatrix*vec4(p,1.);
    fade*=smoothstep(1.7,5.,-v.z);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(pixelHeight*(.033+.047*k)/max(1.,-v.z),1.,pixelHeight*.007);
   }`,
      fragmentShader: `varying float fade;
  void main(){gl_FragColor=vec4(.97,.987,1.,fade*(1.-smoothstep(.17,.5,length(gl_PointCoord-.5))));}`,
    })
  )
  particles.frustumCulled = false
  particles.renderOrder = 6
  scene.add(particles)
  return particles
}

function lighting(scene, u) {
  const points = []
  for (const [x, z] of lamps) points.push(x, 5.21, z, 2.86)
  for (const d of decks) {
    if (d === wharf) continue
    for (const sign of [-1, 1])
      for (const z of [d.start - 0.61, d.end + 0.61]) points.push(d.x + sign * d.half, 2.9, z, 1.64)
  }
  for (const p of pads)
    for (const side of [-1, 1]) points.push(p.x + side * 2.71, 3.21, p.doorZ + 0.54 * p.front, 1.85)
  for (const [x, z, k] of firs) points.push(x, 10.98 * k, z, 3.24)
  // Sample the climbing strand in quayside.py, using the sign of the
  // radius to mark winter-only lights without an extra point batch.
  for (const [x, z, k, yaw] of spruces) {
    points.push(x, 6.146 * k, z, -2.31)
    for (let i = 0; i < 240; i += 4) {
      const a = (2 * PI * i) / 48,
        r = (2.067 - (1.63 * i) / 240) * k
      points.push(
        x + r * sin(a + yaw),
        k * (1.49 + (3.91 * i) / 240 + 0.105 * cos(5 * a)),
        z + r * cos(a + yaw),
        -0.68
      )
    }
  }
  const geo = new T.BufferGeometry()
  const pos = [],
    size = []
  for (let i = 0; i < points.length; i += 4) {
    pos.push(...points.slice(i, i + 3))
    size.push(points[i + 3])
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('width', new T.Float32BufferAttribute(size, 1))
  const clouds = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: u,
      vertexShader: `uniform float pixelHeight,night,midwinter;
    attribute float width; varying float energy;
    void main(){
     vec4 p=viewMatrix*vec4(position,1.);
     float d=-p.z;
     energy=night*(1.-smoothstep(31.,53.,d))*smoothstep(1.,4.,d);
     if(width>3.)energy*=midwinter;
     if(width<0.)energy=midwinter*(.63+night*.61)*(1.-smoothstep(24.,46.,d))*smoothstep(1.,3.,d);
     p.z+=abs(width)*.24;
     gl_Position=projectionMatrix*p;
     gl_PointSize=min(230.,abs(width)*pixelHeight*projectionMatrix[1][1]*.5/max(1.,d));
    }`,
      fragmentShader: `varying float energy;void main(){
    float k=max(0.,1.-2.*length(gl_PointCoord-.5));
    gl_FragColor=vec4(1.,.54,.12,k*k*k*energy);
   }`,
    })
  )
  clouds.renderOrder = 3
  scene.add(clouds)
  // Bake lamp footprints in world coordinates so the whole town needs one texture lookup.
  const el = document.createElement('canvas')
  el.height = el.width = 1024
  const c = el.getContext('2d')
  c.scale(1024 / 192, 1024 / 192)
  c.translate(96, 133)
  function glow(x, z, r) {
    const g = c.createRadialGradient(x, z, 0.08, x, z, r)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.45, '#ffffff76')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  for (const [x, z] of lamps) glow(x, z, 5.8)
  for (const p of pads) glow(p.x, p.doorZ + p.front, 6.6)
  for (const d of decks) for (const z of [d.start, d.end]) glow(d.x, z, 4.5)
  const tex = new T.CanvasTexture(el)
  tex.flipY = false
  u.lampPools = { value: tex }
  return clouds
}

export function weather(scene, renderer, light, sky, fill) {
  const u = {
    night: { value: 0 },
    dusk: { value: 0 },
    daylight: { value: 1 },
    midwinter: { value: 1 },
    seconds: { value: 0 },
    pixelHeight: { value: 900 },
    haze: { value: scene.fog.color },
    sunVector: { value: new T.Vector3() },
  }
  const snow = snowfall(scene, u),
    sparkle = lighting(scene, u)
  const dawn = new T.Color('#ffb795'),
    cold = new T.Color('#bfddff')
  const blue = new T.Color(0xd4ecff),
    coral = new T.Color(0xffc3ac),
    diffuse = new T.Color(0xfffcff)
  const sand = new T.Color(0xffdfd6),
    sunlight = new T.Color(0xfff1df),
    rim = new T.Color(0xdfeeff)
  return {
    u,
    update(t, g, overview) {
      const { hour, day, sunset, glow } = skyTime(t, g.dayMode)
      u.seconds.value = t
      u.pixelHeight.value = renderer.domElement.height
      u.midwinter.value = Number(g.winter)
      u.daylight.value = day
      u.night.value = glow
      u.dusk.value = sunset
      snow.visible = g.winter && !overview
      sparkle.visible = (glow > 0.01 || g.winter) && !overview
      const az = ((hour - 12) * PI) / 12
      u.sunVector.value.set(-Math.sin(az), Math.max(0.14, cos(az) * 0.87), -0.56).normalize()
      scene.fog.color
        .setHex(0x435587)
        .lerp(blue, day)
        .lerp(coral, sunset * 0.66)
      sky.color.setHex(0xb0c6ff).lerp(diffuse, day)
      sky.groundColor.setHex(0x837db9).lerp(sand, day)
      sky.intensity = mix(0.82, 1.57, day)
      light.color.copy(cold).lerp(sunlight, day).lerp(dawn, sunset)
      light.intensity = mix(0.77, 2.01, day)
      fill.color.setHex(0x9aafff).lerp(rim, day)
      fill.intensity = mix(0.68, 1.06, day)
      light.position.x += 6 * (0.72 - sin(az))
      light.position.y -= 5 * sunset
    },
  }
}

// Recessed double doors. Moving leaves are independent from the static
// facade, letting the actor walk behind the lintel.
export function hallDoors(scene) {
  const doors = pads.map((p, i) => {
    const root = group(scene, p.x, 0, p.doorZ)
    root.rotation.y = p.yaw
    const panels = [-1, 1].map((s) => {
      const g = group(root)
      const c = 0x193751
      box(g, c, 0, 2.08, 0, 1.938, 4.17, 0.16, 0.042)
      box(g, 0x095361, 0, 2.08, 0.083, 1.708, 3.87, 0.11, 0.04)
      box(g, 0xffc354, 0, 2.53, 0.145, 1.48, 2.36, 0.066, 0.061)
      box(g, 0x396084, 0, 2.53, 0.189, 1.357, 2.24, 0.064, 0.043)
      for (const y of [1.94, 3.22]) box(g, 0xf9cd86, 0, y, 0.23, 1.429, 0.068, 0.061)
      box(g, 0xffdc95, 0, 2.53, 0.233, 0.073, 2.24, 0.049)
      for (const x of [-0.8, 0.8]) box(g, 0xd19b52, x, 2.065, 0.14, 0.07, 3.97, 0.125)
      for (const x of [-0.52, 0, 0.52]) box(g, 0x163f57, x, 0.712, 0.153, 0.414, 0.818, 0.126, 0.062)
      box(g, 0xffc24f, -s * 0.679, 1.69, 0.274, 0.122, 0.77, 0.154, 0.055)
      for (const y of [1.36, 2.02]) oval(g, 0xffdf95, -s * 0.679, y, 0.298, 0.119, 0.119, 0.112, 8)
      return batch(g)
    })
    return { panels, root, i }
  })
  return (g, seen) => {
    for (const { panels, root, i } of doors) {
      root.visible = seen.has(i)
      if (!root.visible) continue
      const open = g.door?.i === i ? g.door.open : 0
      for (let j = 0; j < 2; j++)
        panels[j].position.set((j ? 1 : -1) * (0.975 + 1.87 * open), 0, 0.03 - 0.43 * Math.min(1, open * 5))
    }
  }
}
