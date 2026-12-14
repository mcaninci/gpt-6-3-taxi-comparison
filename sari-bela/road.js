import { T, V, scene, add, canvas, at, Batch, rand, random, panel, glow, yaw, Y, basic } from './common.js'
import { north, south, radius, stops, zone, bayAt, roadAt } from './route.js'
const B = new Batch()
export const mirror = new T.WebGLRenderTarget(640, 360, {
  colorSpace: T.SRGBColorSpace,
  generateMipmaps: true,
  minFilter: T.LinearMipMapLinearFilter,
})
const refCam = new T.PerspectiveCamera(),
  proj = new T.Matrix4()
export function reflect(renderer, camera, { p, grade }) {
  const h = p.y,
    a = grade
  refCam.copy(camera)
  refCam.layers.set(1)
  refCam.position.y = 2 * h - camera.position.y
  refCam.rotation.x = -camera.rotation.x + 2 * a
  refCam.rotation.z = -camera.rotation.z
  refCam.updateMatrixWorld()
  proj.multiplyMatrices(refCam.projectionMatrix, refCam.matrixWorldInverse)
  renderer.shadowMap.autoUpdate = false
  renderer.setRenderTarget(mirror)
  renderer.render(scene, refCam)
  renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate = true
}
function asphalt() {
  const grit = canvas(1024, 1024, (c, w, h) => {
    let img = c.createImageData(w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      let n = rand(44, 186) + rand(-32, 32)
      img.data.set([n, n, n, 255], i)
    }
    c.putImageData(img, 0, 0)
    for (let i = 0; i < 2800; i++) {
      c.fillStyle = random() < 0.5 ? '#0d0f1e25' : '#c3c7e022'
      c.fillRect(rand(0, w), rand(0, h), rand(0.5, 2.2), rand(10, 145))
    }
  })
  grit.wrapS = grit.wrapT = T.RepeatWrapping
  grit.colorSpace = T.NoColorSpace
  const mat = new T.MeshPhongMaterial({ color: '#383645', shininess: 32, specular: 0x171112 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mirrorMap: { value: mirror.texture },
      projector: { value: proj },
      grit: { value: grit },
    })
    shader.vertexShader =
      'varying vec2 vRoad;varying vec4 vRefl;uniform mat4 projector;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vRoad=uv;vRefl=projector*vec4(position,1.);`,
      )
    shader.fragmentShader =
      'varying vec2 vRoad;varying vec4 vRefl;uniform sampler2D mirrorMap,grit;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   vec2 road=vRoad;
   float grain=texture2D(grit,road*.115).r;
   float gritPatch=texture2D(grit,road*vec2(.014,.003)).r;
   float groove=abs(fract((road.x+1.8)/3.6)-.5);
   float track=1.-smoothstep(.013,.06,abs(groove-.22));
   float stripe=smoothstep(1.72-fwidth(road.x)*.45,1.72+fwidth(road.x)*.45,groove*3.6)*step(mod(road.y+2.,9.),3.8);
   stripe=max(stripe,step(abs(abs(road.x)-5.62),.082));
   vec3 paint=vec3(.95,.88,.74);
   if(road.x < -6.0){stripe=max(step(abs(road.x+17.82),.08),step(abs(fract((road.x+12.2)/3.6)-.5),.021)*step(mod(road.y,9.),3.8));}
   diffuseColor.rgb=mix(diffuseColor.rgb,paint,stripe*.86);
   diffuseColor.rgb*=.44+grain*1.05+gritPatch*.25-track*.12;
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   vec2 rr=vRefl.xy/vRefl.w*.5+.5;
   float wet=clamp(.25+(gritPatch-.46)*.58+track*.09,0.,.76);
   rr+=vec2((grain-.47)*.018,(grain-.47)*.087+(gritPatch-.45)*.028);
   vec3 ref=texture2D(mirrorMap,clamp(rr,.002,.998),.75).rgb;
   float mask=smoothstep(0.,.14,rr.y)*smoothstep(0.,.1,min(rr.x,1.-rr.x))*(1.-smoothstep(60.,120.,vRefl.w));
   outgoingLight=mix(outgoingLight,ref,wet*mask*(1.-stripe*.8)*.47);
   outgoingLight+=vec3(.026,.028,.04)*grain;
   float glint=pow(max(0.,dot(reflect(normalize(vViewPosition)*-1.,normal),normalize((viewMatrix*vec4(.4,.138,-1.,0.)).xyz))),42.);
   outgoingLight+=vec3(1.,.48,.16)*glint*(.08+smoothstep(.4,.78,grain)*.64)*(.35+wet);
   #include <opaque_fragment>`,
        )
  }
  const pos = [],
    uv = [],
    index = []
  for (let s = south, i = 0; s <= north; s += 2, i += 2) {
    for (let x of [-18.55, 6.24]) {
      pos.push(...at(s, x).toArray())
      uv.push(x, s)
    }
    if (i) index.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  for (const dir of [1, -1]) {
    const s = dir === 1 ? north : south
    let a = pos.length / 3
    for (let i = 0; i <= 72; i++) {
      const theta = (i * Math.PI) / 72
      for (let r of [0.04, 12.37]) {
        const p = at(s, -radius + dir * r * Math.cos(theta))
        p.z -= dir * r * Math.sin(theta)
        pos.push(...p.toArray())
        uv.push(r - radius, s + radius * theta)
      }
      if (i) index.push(a - 2, a - 1, a, a, a - 1, a + 1)
      a += 2
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const road = add(scene, geo, mat)
  road.receiveShadow = true
}
const steel = '#667087'
function lamp(s, x, side) {
  const p = (dx, h) => at(s, x + side * dx, h)
  B.pole(steel, p(0, 0.1), p(0, 8.25), 0.085)
  B.pole(steel, p(0, 7.2), p(0.92, 8.43), 0.046)
  B.pole(steel, p(0, 8.2), p(2.46, 8.85), 0.06)
  B.block('#434557', p(2.55, 8.85), 1.28, 0.13, 0.37)
  B.block('!#fff2c3', p(2.55, 8.77), 1.14, 0.06, 0.33)
  glow(scene, p(2.55, 8.7), '#ffbb61', 3.6, 2, 0.57)
}
function bridge() {
  for (let s of [212, 1092]) {
    for (let x of [-19.55, 7.35]) {
      const p = (a, h, b = 0) => at(s, x + a, h).add(V(0, 0, b))
      B.block('#736673', p(0, -Y(s) / 2), 4.9, Y(s) + 0.45, 7.8)
      B.block('#b3a7a0', p(0, -Y(s) + 1.7), 8.3, 5, 11)
      B.block('#bd7761', p(0, 39.4), 3.3, 80.5, 4.7)
      B.block('#d49775', p(0, 39.4, 2.37), 2.86, 80.2, 0.08)
      for (let a of [-1, 1]) {
        B.block('#9b544a', p(1.48 * a, 39, 2.43), 0.19, 80, 0.14)
        B.block('!#ff9551', p(1.31 * a, 39, 2.47), 0.064, 80, 0.06)
      }
      for (let h = 5; h < 80; h += 5) B.block('#854e44', p(0, h, 2.405), 3.14, 0.058, 0.06)
      B.block('#864f4c', p(0, 80), 3.7, 0.73, 5.1)
      B.block('!#ff4630', p(0, 80.6), 0.53, 0.55, 0.53)
      glow(scene, p(0, 80.65, 1), '#ff3322', 5, 5)
    }
    for (let h of [-1.6, 63, 76.8]) {
      B.block('#aa5f4c', at(s, -6.1, h), 25, 3.45, 3.3)
      for (let v of [-1, 1]) B.block('#e9a777', at(s - 1.68, -6.1, h + 1.54 * v), 25, 0.24, 0.15)
      for (let x = -18; x < 6; x += 1.6) B.block('#b8795a', at(s - 1.68, x, h), 0.12, 3, 0.12)
    }
    flag(s - 1.85, -6.1, 70, 7.4)
  }
  const cable = (s) =>
    s < 212
      ? 1 + 79 * Math.pow((s - 42) / 170, 1.28)
      : s > 1092
        ? 1 + 79 * Math.pow((1262 - s) / 170, 1.28)
        : 5 + 75 * Math.pow((s - 652) / 440, 2)
  for (let x of [-19.55, 7.35]) {
    for (let s = 42; s < 1262; s += 5) {
      const p = (t) => at(t, x, cable(t))
      B.pole('#d98556', p(s), p(s + 5), 0.29)
      if ((s - 42) % 10 === 0) {
        B.pole('#9d6756', p(s), at(s, x, 0.05), 0.079)
        B.block('#854538', p(s), 0.83, 0.79, 0.69)
        B.block('!#fff1bf', p(s).add(V(0, 0.42, 0.15)), 0.35, 0.3, 0.35)
        B.block('!#ffba70', at(s, x, 1.2), 0.22, 0.42, 0.22)
      }
    }
  }
  B.finish()
}
export const flagTex = canvas(384, 256, (c) => {
  c.fillStyle = '#df1025'
  c.fillRect(0, 0, 384, 256)
  c.fillStyle = 'white'
  c.beginPath()
  c.arc(140, 128, 65, 0, 7)
  c.fill()
  c.fillStyle = '#df1025'
  c.beginPath()
  c.arc(157, 128, 52, 0, 7)
  c.fill()
  c.fillStyle = 'white'
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    let a = (i * Math.PI) / 5,
      r = i % 2 ? 13 : 33
    c.lineTo(228 - Math.cos(a) * r, 128 + Math.sin(a) * r)
  }
  c.fill()
})
function flag(s, x, y, w) {
  return panel(scene, flagTex, w, (w * 2) / 3, at(s, x, y), 0, true)
}
export function sign(s, x, lines, w = 5.9, green = false) {
  let h = lines.length * 1.04 + 0.55
  const tex = canvas(1024, Math.round((1024 * h) / w), (c, W, H) => {
    c.fillStyle = green ? '#096753' : '#085197'
    c.fillRect(0, 0, W, H)
    c.lineWidth = 10
    c.strokeStyle = '#fff'
    c.beginPath()
    c.roundRect(13, 13, W - 26, H - 26, 24)
    c.stroke()
    c.fillStyle = 'white'
    c.font = 'bold ' + Math.round((125 * 5.9) / w) + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    lines.forEach((l, i) =>
      c.fillText(l, 440, H / 2 + ((i - (lines.length - 1) / 2) * H) / (lines.length + 0.55), 755),
    )
    c.lineWidth = 24
    c.beginPath()
    c.moveTo(900, H / 2 + 80)
    c.lineTo(900, H / 2 - 81)
    c.moveTo(840, H / 2 - 15)
    c.lineTo(900, H / 2 - 85)
    c.lineTo(960, H / 2 - 15)
    c.stroke()
  })
  const ang = yaw(s)
  const center = x > 0 ? 5.99 : -6.11
  B.pole(steel, at(s, center), at(s, center, 6.4 + h / 2), 0.155)
  for (let dh of [-0.64, 0.64])
    B.pole(steel, at(s, center, 6.4 + dh), at(s, x < 0 ? x + w / 2 - 0.2 : x - w / 2 + 0.2, 6.4 + dh), 0.1)
  panel(scene, tex, w, h, at(s - 0.18, x, 6.4), ang, true).material.side = T.FrontSide
  B.block('#666c7a', at(s - 0.1, x, 6.4), w, h, 0.05, ang)
}
export function buildRoad() {
  asphalt()
  const base = new Batch()
  for (let s = south; s < north; s += 4) {
    const beam = (c, x, h, w, d) => B.pole(c, at(s, x, h), at(s + 4.03, x, h), w, true, d)
    base.pole('#4d4b59', at(s, -6, -0.99), at(s + 4.03, -6, -0.99), 26, true, 1.4)
    beam('#b7acaa', -6.08, 0.36, 0.61, 0.8)
    for (let x of [6.06, -18.28]) {
      const dir = x > 0 ? 1 : -1
      if (bayAt(s + 2, dir)) {
        beam('#ffd04d', x, 0.047, 0.28, 0.13)
        continue
      }
      beam('#c2b8b0', x, 0.13, 0.51, 0.34)
      for (let h of [0.49, 0.73, 1.04]) beam(h > 1 ? '#ddd3bb' : '#898694', x, h, 0.14, 0.106)
      B.block(steel, at(s, x, 0.61), 0.125, 0.98, 0.17)
      B.block('!#ff6037', at(s, x, 0.73).add(V(0, 0, 0.1)), 0.114, 0.16, 0.05)
      if (s >= 40 && s < 1270) beam('#af6753', x + (x < 0 ? -1.1 : 1.1), -0.07, 2.24, 0.38)
    }
    if (s % 8 === 0) B.block('!#ffcb83', at(s, -5.74, 0.55), 0.042, 0.13, 0.33)
    if (s % 32 === 0) {
      if (s + 21 < north) lamp(s + 21, -6.08, 1)
      if (!bayAt(s + 28, 1) && s + 28 < north) lamp(s + 28, 6.13, -1)
    }
    if (s % 100 === 0) B.finish()
  }
  base.finish(false, false)
  B.finish()
  bridge()
  connections()
  sign(19, -9.34, ['Boğaz Köprüsü', 'Üsküdar'], 6.7, true)
  sign(154, 3.4, ['Anadolu Yakası'], 6.3)
  sign(678, -3.3, ['Üsküdar', 'Kadıköy'], 6.1, true)
  sign(1140, 3.25, ['Üsküdar', 'Sahil'], 5.9)
  sign(1495, -3.4, ['Üsküdar'], 5.6)
  for (let s of [8, 110, 1270, 1350, 1410, 1470, 1530, 1590, 1680, 1710]) {
    const x = s < 1300 ? -18.2 : bayAt(s, 1) ? 8.65 : 6.2
    B.pole(steel, at(s, x), at(s, x, 7.5), 0.06)
    flag(s, x + 1.05, 6.7, 2.15)
  }
  B.finish()
}
function connections() {
  const chevron = canvas(120, 150, (c, w, h) => {
    c.fillStyle = '#fff2d1'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#bf2c26'
    c.beginPath()
    for (const [x, y] of [
      [69, 0],
      [120, 0],
      [56, 75],
      [120, 150],
      [69, 150],
      [4, 75],
    ])
      c.lineTo(x, y)
    c.fill()
  })
  for (let dir of [1, -1]) {
    const s = dir === 1 ? north : south
    const p = (a, r, h) => at(s, -radius + dir * r * Math.cos(a), h).add(V(0, 0, -dir * r * Math.sin(a)))
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 36,
        b = ((i + 1) * Math.PI) / 36
      B.pole('#665c5b', p(a, 6.2, -0.78), p(b, 6.2, -0.78), 12.4, true, 1.4)
      for (let h of [0.25, 0.78, 1.07])
        B.pole('#beb4ae', p(a, 12.18, h), p(b, 12.18, h), 0.2, true, h === 0.25 ? 0.45 : 0.12)
      B.pole('#686774', p(a, 12.18, 0), p(a, 12.18, 1.1), 0.054)
      if (i % 4 === 2) {
        const ang = (dir < 0 ? Math.PI : 0) + a - Math.PI * 0.38
        panel(scene, chevron, 0.92, 1.15, p(a, 12.17, 1.72), ang, true)
      }
    }
    B.pole('#d9bb82', p(0, 0, 0), p(0, 0, 1.1), 0.36)
    const name = dir === 1 ? 'Ortaköy' : 'Üsküdar'
    const tex = canvas(768, 202, (c, w, h) => {
      c.fillStyle = '#0c508c'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = 'white'
      c.lineWidth = 8
      c.strokeRect(6, 6, w - 12, h - 12)
      c.fillStyle = 'white'
      c.textBaseline = 'middle'
      c.font = 'bold 86px Arial'
      c.fillText(name, 210, 107)
      c.lineWidth = 17
      c.beginPath()
      c.moveTo(153, 158)
      c.lineTo(153, 94)
      c.arc(108, 94, 45, 0, -Math.PI, true)
      c.lineTo(63, 148)
      c.moveTo(31, 119)
      c.lineTo(63, 155)
      c.lineTo(95, 119)
      c.stroke()
    })
    {
      const st = s - dir * 21,
        text = tex
      const x = dir === 1 ? 3.65 : -15.85
      panel(scene, text, 5.75, 1.51, at(st, x, 5.86), dir === 1 ? 0 : Math.PI, true)
      B.pole(steel, at(st, x + dir * 2.32), at(st, x + dir * 2.32, 5.52), 0.095)
    }
  }
  for (const [s, txt] of [
    [1170, 'Ortaköy'],
    [552, 'Beşiktaş'],
  ]) {
    const tx = canvas(650, 160, (c, w, h) => {
      c.fillStyle = '#086353'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = 'white'
      c.lineWidth = 7
      c.strokeRect(6, 6, w - 12, h - 12)
      c.font = 'bold 82px Arial'
      c.fillStyle = 'white'
      c.fillText(txt + '  ↑', 65, 109)
    })
    panel(scene, tx, 6, 1.5, at(s, -9, 6), Math.PI + yaw(s), true).material.side = T.FrontSide
    B.block('#686677', at(s - 0.11, -9, 6), 6, 1.5, 0.05, yaw(s))
    B.pole(steel, at(s, -6.12), at(s, -6.12, 6.5), 0.14)
  }
  for (const stop of stops) {
    const { s, dir } = stop
    const x = dir === 1 ? 6.1 : -18.3
    for (let k = -17; k < 17; k++) {
      const beam = (c, a, h, w, b) =>
        B.pole(c, at(s + k, x + a * dir, h), at(s + k + 1.02, x + a * dir, h), w, true, b)
      beam('#c9b9aa', 1.25, -0.15, 2.8, 0.57)
      beam('#efddbe', 0.05, 0.08, 0.24, 0.19)
      if (dir > 0 && s < 200) beam('#65616b', 2.6, 0.41, 0.075, 0.62)
    }
    const p = at(s + dir * 3, x + dir * 1.44)
    B.pole(steel, p, p.clone().add(V(0, 2.75, 0)), 0.046)
    B.block('#282733', p.clone().add(V(0, 2.49, 0)), 0.82, 0.49, 0.076)
    B.block('!#ffd139', p.clone().add(V(0, 2.49, dir * 0.05)), 0.75, 0.42, 0.042)
    for (let j = 0; j < 6; j++)
      B.block(
        '#202537',
        p.clone().add(V((j - 2.5) * 0.119, 2.49 + 0.06 * (j % 2 ? 1 : -1), dir * 0.083)),
        0.119,
        0.12,
        0.027,
      )
  }
  B.finish()
}

// A texture follows the actual carriageway, including the sloped waterfront.
export function parkingZone(drop) {
  const color = drop ? '#ffd02c' : '#57f4c4'
  const tex = canvas(160, 896, (c, w, h) => {
    c.fillStyle = color + '49'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = color
    c.lineWidth = 6
    c.strokeRect(4, 4, w - 8, h - 8)
    for (let y = 92; y < h; y += 186) {
      c.beginPath()
      c.moveTo(36, y + 32)
      c.lineTo(80, y)
      c.lineTo(124, y + 32)
      c.lineWidth = 12
      c.stroke()
    }
  })
  const geo = new T.PlaneGeometry(1, 1, 1, 18)
  const obj = add(
    scene,
    geo,
    basic('white', { map: tex, transparent: true, depthWrite: false, side: T.DoubleSide }),
  )
  obj.frustumCulled = false
  obj.visible = false
  let last = null
  return (stop) => {
    obj.visible = !!stop
    if (!stop || last === stop) return
    last = stop
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const { p } = roadAt(stop.d + zone - Math.floor(i / 2), i % 2 ? 5.55 : 2.26)
      pos.setXYZ(i, p.x, p.y + 0.036, p.z)
    }
    pos.needsUpdate = true
    geo.computeBoundingSphere()
  }
}
