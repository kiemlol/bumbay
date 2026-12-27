import * as T from 'three'
import {
  group,
  oval,
  ring,
  cyl,
  tube,
  box,
  white,
  red,
  sun,
  blue,
  navy,
  lifering,
  rnd,
  batch,
} from './art.js'
const TAU = Math.PI * 2
const surface = `
varying vec2 pos;
uniform float t;
uniform vec2 deck;
uniform float dockOffset;
uniform vec2 scroll;
float hash(vec2 p){
 vec3 p3=fract(p.xyx*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 x){
 vec2 i=floor(x), f=fract(x);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float sdBox(vec2 p,vec2 r){
 vec2 d=abs(p)-r;
 return length(max(d,0.))+min(max(d.x,d.y),0.);
}
void main(){
 vec2 uv=pos+scroll;
 float n=noise(uv*.19+vec2(0.,t*.04))+.42*noise(uv*.69-vec2(t*.045,0.));
 float f=noise(uv*vec2(1.5,3.2)+vec2(t*.11,t*.29)+n*.8);
 float r=noise(uv*vec2(1.1,4.3)-vec2(t*.11,t*.23)+f*.68);
 float v=.57*f+.43*r;
 float shore=pos.y-dockOffset*(2.*smoothstep(-2.5,2.5,pos.y)-1.);
 float deep=clamp(.26+(n-.5)*.78+shore*.032+(v-.5)*.21,0.,1.);
 vec3 c=mix(vec3(.04,.67,.89),vec3(.08,.885,.87),deep);
 c=mix(c,vec3(.43,.975,.875),smoothstep(.76,1.26,deep+v*.18));
 float dist=sdBox(vec2(pos.x,abs(pos.y)-dockOffset),deck);
 c=mix(c,vec3(.02,.345,.535),.56*(1.-smoothstep(-.5,1.3,dist))+.17*(1.-smoothstep(.2,2.2,dist)));
 float bright=smoothstep(.64,.67,v)*.075+smoothstep(.745,.767,v)*.30+smoothstep(.83,.84,v)*.48;
 c=mix(c,vec3(.34,.82,.96),1.-smoothstep(-54.,-20.,shore));
 c+=smoothstep(-36.,-11.,shore)*bright*vec3(.88,.72,.4);
 c+=.011*sin(v*18.+n*4.);
 float foam=abs(dist-.18-.22*sin(pos.x*2.3+t)*sin(pos.y*3.+t*.6)-f*.31);
 float a=.94*(1.-smoothstep(.04,.1,foam+v*.21-.1));
 a+=.61*(1.-smoothstep(.3,.75,foam))*smoothstep(.53,.68,v);
 a+=.59*(1.-smoothstep(.05,.32,abs(foam-.52)))*smoothstep(.58,.73,v);
 c=mix(c,vec3(.81,1.,1.),clamp(a,0.,1.));
 gl_FragColor=vec4(c,1.);
}`
function palm(g, x, z, size, a) {
  const p = group(g, x, -0.15, z)
  p.rotation.y = a
  p.scale.setScalar(size)
  tube(
    p,
    0xb96834,
    [
      [0, 0, 0],
      [0.18, 1.34, 0],
      [0.69, 2.54, 0],
      [0.8, 3.4, 0],
    ],
    0.18
  )
  for (let i = 0; i < 9; i++)
    cyl(
      p,
      i % 2 ? 0xd08035 : 0xe0984b,
      0.028 + 0.096 * i - 0.09 * Math.sin(i * 0.74),
      0.38 * i,
      0,
      0.15,
      0.37,
      0.232,
      9
    ).rotation.z = -0.23
  const top = group(p, 0.8, 3.34, 0)
  for (let j = 0; j < 10; j++) {
    const l = group(top)
    l.rotation.y = j * 2.39996
    l.rotation.z = (j < 6 ? 0 : 0.4) + rnd() * 0.25
    l.scale.setScalar(0.8 + rnd() * 0.35)
    const colors = [
      0x009759, 0x18ae48, 0x56ca36, 0x31b53a, 0x12b54f, 0x0d993f, 0x99d72f, 0x55c838, 0x57c928, 0x8fd22e,
    ]
    const h = tube(
      l,
      colors[j],
      Array.from({ length: 10 }, (_, i) => [i * 0.256, 0.85 * Math.sin(i * 0.34) - i * i * 0.011, 0]),
      0.38,
      14,
      8
    )
    const v = h.geometry.attributes.position
    for (let i = 0; i < v.count; i++) {
      const t = Math.floor(i / 9) / 14
      const q = Math.max(0.018, Math.sin(Math.PI * t) ** 0.55)
      v.setXYZ(
        i,
        2.45 * t,
        0.85 * Math.sin(t * 3.06) -
          t * t * 0.91 +
          (v.getY(i) - (0.85 * Math.sin(t * 3.06) - t * t * 0.91)) * 0.29 * q -
          Math.abs(v.getZ(i)) * 0.57 * q,
        v.getZ(i) * q * 1.34
      )
    }
    h.geometry.computeVertexNormals()
  }
  for (let i = 0; i < 3; i++)
    oval(top, 0x9a4e26, Math.cos(i * 2.1) * 0.26, -0.11, Math.sin(i * 2.1) * 0.26, 0.24, 0.27, 0.24)
}
function island(g, x, z, s, a) {
  const i = group(g, x, 0, z)
  i.rotation.y = a
  i.scale.setScalar(s)
  oval(i, 0x74e5d8, 0, -1.21, 0, 4.69, 0.525, 3.08, 36)
  oval(i, 0xfffdde, 0, -1.16, 0, 4.35, 0.54, 2.82, 36)
  oval(i, 0xf5bc69, 0, -1, 0, 4.19, 0.73, 2.75, 36)
  oval(i, 0xffde8e, -0.13, -0.82, -0.16, 3.98, 0.85, 2.5, 40)
  palm(i, -1.66, -0.24, 0.98, 3.36)
  palm(i, -0.2, -0.75, 0.68, -0.72)
  for (let k = 0; k < 16; k++) {
    const r = 0.28 + rnd() * 0.5
    oval(
      i,
      [0x61bd27, 0x008d58, 0x169941, 0x8ecf29][k % 4],
      -2.71 + rnd() * 3.3,
      -0.03,
      -0.11 - rnd() * 1.6,
      r,
      0.42 + rnd() * 0.7,
      r,
      11
    )
  }
  for (let k = 0; k < 7; k++) {
    const r = 0.3 + rnd() * 0.6
    oval(i, k % 2 ? 0x7c849e : 0x8396a7, 3 + rnd() * 0.73, -0.44, rnd() * 2.6 - 1.8, r, r * 1.41, r, 8)
  }
  for (const [x, z] of [
    [0, 0.85],
    [1.77, 0.37],
    [-2.1, 1.38],
  ]) {
    for (let j = 0; j < 5; j++)
      oval(
        i,
        0xff622e,
        x + Math.cos(j * 1.257) * 0.13,
        -0.04,
        z + Math.sin(j * 1.257) * 0.13,
        0.095,
        0.059,
        0.166
      ).rotation.y = 1.571 - j * 1.257
  }
  // striped parasol
  const p = group(i, 1.63, -0.1, -0.45)
  p.rotation.z = -0.16
  cyl(p, white, 0, 0.74, 0, 0.04, 1.82)
  for (let k = 0; k < 10; k++) {
    const q = group(p)
    q.rotation.y = (k * TAU) / 10
    oval(q, k % 2 ? white : red, 0.485, 1.56, 0, 0.62, 0.118, 0.328).rotation.z = -0.415
  }
  oval(p, red, 0, 1.845, 0, 0.125, 0.11, 0.125)
}
function buoy(p) {
  cyl(p, red, 0, 0.24, 0, 0.13, 0.684, 0.31)
  cyl(p, white, 0, 0.21, 0, 0.175, 0.26, 0.248)
  cyl(p, red, 0, -0.008, 0, 0.37, 0.157, 0.35)
  cyl(p, navy, 0, 0.73, 0, 0.047, 0.4)
  oval(p, sun, 0, 0.94, 0, 0.12, 0.12, 0.12)
  ring(p, 0xd6ffff, 0, -0.047, 0, 0.57, 0.034).rotation.x = 1.571
}
export function ocean(scene) {
  const root = group(scene),
    g = group(root),
    float = [],
    fish = []
  const uniforms = {
    t: { value: 0 },
    deck: { value: new T.Vector2(6.8, 4.14) },
    dockOffset: { value: 0 },
    scroll: { value: new T.Vector2() },
  }
  const plane = new T.Mesh(
    new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        'varying vec2 pos; void main(){pos=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: surface,
    })
  )
  plane.position.y = -0.73
  root.add(plane)
  island(g, -12.4, -10.2, 1.14, -0.54)
  island(g, 13.7, -9.8, 1.19, 0.51)
  const far = group(root, 1.3, 0, -23)
  island(far, 0, 0, 1.65, 0)
  batch(far)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const r = 0.38 + rnd() * 0.68,
        x = sign * (13.7 + Math.cos(i) * 0.87)
      oval(g, 0x52dce4, x, -0.94, i + 1, r * 1.7, 0.25, r * 1.6)
      oval(g, i % 2 ? 0x778aa1 : 0x607f9c, x, -0.65, i + 1, r, r * 1.32, r, 8)
    }
    palm(g, sign * 10.8, 10.4, 1.12, sign > 0 ? 3.77 : -0.68)
  }
  batch(g)
  for (const [x, z, type] of [
    [-9.9, -1.18, 0],
    [9.2, 1.3, 0],
    [-6.4, -9.1, 0],
    [7.48, -7.61, 0],
    [-8, 4, 1],
    [11, -3.62, 2],
    [4.6, 7.93, 2],
    [-12.1, 1.8, 2],
  ]) {
    const p = group(root, x, -0.71, z)
    float.push(p)
    if (!type) buoy(p)
    else lifering(p, 0, 0.08, 0, 1.08, type === 1 ? sun : 0xf65078).rotation.x = 1.571
    batch(p)
  }
  for (let i = 0; i < 9; i++) {
    const f = group(root, 0, -0.71, 0)
    oval(f, 0x008cad, 0, 0, 0, 0.28, 0.01, 0.105, 9)
    cyl(f, 0x008cad, -0.28, 0, 0, 0.027, 0.16, 0.13, 4).rotation.z = -Math.PI / 2
    f.scale.setScalar(0.64 + rnd() * 0.39)
    batch(f)
    f.children[0].castShadow = false
    fish.push(f)
  }
  const glints = []
  for (let i = 0; i < 66; i++) {
    const p = group(root, (rnd() - 0.5) * 27, -0.68, (rnd() - 0.5) * 19)
    for (let j of [0, 1]) {
      const m = oval(p, white, 0, 0, 0, 0.035, 0.001, 0.19 + j * 0.09, 6)
      m.rotation.y = j * 1.571
    }
    batch(p)
    p.children[0].castShadow = false
    p.children[0].material = new T.MeshBasicMaterial({ color: 0xfaffff })
    glints.push(p)
  }
  return {
    root,
    uniforms,
    update(t, z = 0, festival = true) {
      root.children.forEach((o) => (o.visible = o === plane || festival || glints.includes(o)))
      root.position.z = z
      uniforms.t.value = t
      uniforms.scroll.value.y = z
      float.forEach((m, i) => {
        m.rotation.set(Math.sin(t * 1.44 + i) * 0.18, i * 1.71 + t * 0.11, 0.13 * Math.sin(t * 1.56 + i))
        m.position.y = -0.69 + 0.072 * Math.sin(t * 2 + i * 2)
      })
      glints.forEach((m, i) => m.scale.setScalar(0.0001 + Math.max(0, Math.cos(t * 2.2 + i * 18.12)) ** 8))
      fish.forEach((m, i) => {
        m.position.x = ((t * 1.06 + Math.sin(i * 22) * 1.1 + Math.floor(i / 3) * 10) % 30) - 15
        m.position.z = Math.cos(i * 8) * 0.54 + Math.floor(i / 3) * 6 - 5.62 + Math.sin(t * 0.75) * 0.46
        m.rotation.y = Math.sin(i + t * 5) * 0.19
      })
    },
  }
}
