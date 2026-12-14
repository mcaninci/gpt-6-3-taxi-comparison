import { flagTex } from './road.js'
import {
  canvas,
  panel,
  scene,
  T,
  C,
  V,
  at,
  X,
  yaw,
  Y,
  add,
  rand,
  random,
  pick,
  Batch,
  basic,
  matte,
  box,
  glow,
} from './common.js'
const B = new Batch()
const facades = ['#e3c5ab', '#f4d2ac', '#ca8874', '#caad95', '#cdbeb1', '#c9896d', '#c5997e', '#ecc9a1']
const treeColors = ['#374537', '#41502b', '#495832', '#435941', '#2f493b', '#586035']
function tree(x, y, z, size, thin = false) {
  const h = size,
    r = h * (thin ? 0.114 : 0.35),
    c = pick(treeColors)
  B.pole('#64442e', V(x, y, z), V(x, y + h * 0.69, z), h * 0.041)
  if (thin) B.push('bush', c, V(x, y + h * 0.57, z), r, h * 0.56, r)
  else
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        d = i * 0.11 * r
      B.push(
        'bush',
        i % 2 ? c : pick(treeColors),
        V(x + d * Math.cos(a), y + h * 0.86 - d * 0.66, z + d * Math.sin(a)),
        r * 0.67,
        r * 0.78,
        r * 0.67,
        a,
      )
    }
}
function home(x, y, z, w, h, d, detail) {
  const p = (dx, dy, dz) => V(x + dx, y + dy, z + dz)
  B.block(pick(facades), p(0, h * 0.5, 0), w, h, d)
  B.block(pick(['#a9553b', '#904838', '#ac6041', '#514454']), p(0, h + 0.26, 0), w + 0.38, 0.57, d + 0.4)
  if (detail) {
    B.block('#e2ccb8', p(0, h - 0.31, 0), w + 0.17, 0.26, d + 0.17)
    B.block('#c2a389', p(0.26 * w, h + 1, 0), 1.2, 2, 0.96)
    for (let v = 1.8; v < h - 0.64; v += 3.1) {
      for (let u = -w / 2 + 1.5; u < w / 2 - 0.54; u += 2.65)
        B.block(random() < 0.13 ? '!#ffca6e' : '#45404a', p(u, v, d / 2), 1.31, 1.72, 0.12)
      if (detail > 1) {
        let a = x < X(-z) ? 1 : -1
        B.block('#ded1bd', p((w / 2) * a, v - 1.2, 0), 0.81, 0.28, d)
        for (let u = 1.4 - d / 2; u < d / 2 - 0.6; u += 2.45)
          B.block(random() < 0.18 ? '!#ffcd72' : '#4e4350', p((w / 2) * a, v, u), 0.16, 1.76, 1.26)
      }
    }
  }
}
function mosque(x, y, z, scale, count) {
  const p = (a, h, b) => V(x + a * scale, y + h * scale, z + b * scale)
  const col = '#ebcdb3',
    roof = '#555164',
    gold = '#e39e4d'
  const block = (c, a, h, b, w, r, d) => B.block(c, p(a, h, b), w * scale, r * scale, d * scale)
  const tower = (a, b, h1, h2, r, c = col) => B.pole(c, p(a, h1, b), p(a, h2, b), r * scale)
  function dome(a, h, b, r) {
    tower(a, b, h - 3, h, r)
    B.push('ball', roof, p(a, h, b), r * scale * 1.04, r * 0.88 * scale, r * scale * 1.04)
    tower(a, b, h, h + r * 1.14, 0.11, gold)
    B.push('ball', gold, p(a, h + r, b), 0.34 * scale, 0.43 * scale, 0.34 * scale)
  }
  block(col, 0, 5, 0, 21, 12, 22)
  block(col, 0, 13, 0, 16, 6, 16)
  dome(0, 17, 0, 8.3)
  for (let a of [-1, 1]) {
    dome(a * 7.5, 11, 0, 4.5)
    dome(0, 11, a * 7.5, 4.5)
    for (let b of [-1, 1]) {
      dome(a * 8.7, 11.4, b * 8.8, 2.35)
      if (count === 2 && b < 0) continue
      let u = a * 13,
        v = b * 10
      tower(u, v, 0, 8, 1.7)
      tower(u, v, 8, 32, 0.84)
      for (let h of [17, 25, 31]) {
        tower(u, v, h - 1, h, 1.19)
        tower(u, v, h, h + 0.48, 1.55)
        tower(u, v, h + 0.48, h + 1.07, 0.94, roof)
      }
      tower(u, v, 31, 34, 0.67)
      B.push('cone', roof, p(u, 37.3, v), 0.9 * scale, 7 * scale, 0.9 * scale)
      tower(u, v, 39, 42, 0.096, gold)
    }
  }
  for (let h of [4, 8, 13])
    for (let u = -6; u <= 6; u += 2) {
      block('#403745', u, h, h < 12 ? 11 : 8, 0.95, 2, 0.16)
      block('#554450', h < 12 ? 10.5 : 8, h, u, 0.16, 2, 0.95)
    }
}
function tower(x, z) {
  const p = (h, a = 0, b = 0) => V(x + a, h, z + b)
  B.block('#87706a', p(0.4), 28, 2, 16)
  B.block('#cf9976', p(3), 18, 5.4, 11)
  B.block('#944532', p(6), 19, 1, 12)
  B.block('#e5bc8c', p(8), 7, 15, 7)
  for (let h of [11.5, 14, 16.4]) B.block('#6e3d37', p(h), 8.2, 0.58, 8.2)
  for (let j = -1; j <= 1; j++) {
    B.block('#312f42', p(12.85, j * 2, 3.52), 1.25, 1.9, 0.21)
    B.block('#312f42', p(12.85, -3.52, j * 2), 0.21, 1.9, 1.25)
  }
  B.push('ball', '#443343', p(16.5), 3.7, 3.6, 3.7)
  B.pole('#e2ab6e', p(18), p(23), 1.14)
  B.push('cone', '#483746', p(23), 1.53, 3, 1.53)
  B.pole('#79565b', p(22), p(29), 0.095)
  panel(scene, flagTex, 4, 2.6, p(27.6, -2), -0.32, true)
  for (let i = -3; i <= 3; i++) {
    B.block('#403541', p(3.2, i * 2.32, 5.57), 1.12, 1.78, 0.18)
    B.block('#403541', p(3.2, -9.08, i * 1.45), 0.2, 1.74, 0.86)
  }
  for (let i = -1; i <= 1; i++) B.block('#654340', p(8.4, 1.9 * i, 3.57), 0.76, 1.71, 0.19)
  glow(scene, p(21, 0, 1.29), '#ffdd80', 7)
}
const boats = []
function ferry(x, z, size, dir) {
  const o = new T.Group()
  scene.add(o)
  o.position.set(x, 0, z)
  o.scale.setScalar(size)
  const milk = matte('#ffedd7'),
    dark = matte('#20263b'),
    ochre = matte('#ffc151'),
    pane = basic('#3e3747')
  box(o, dark, 0, 0.55, 0, 31, 1.8, 6)
  box(o, milk, 0, 2.33, 0, 29, 2.14, 6.25)
  box(o, milk, 0, 4, 0, 24, 2, 5.5)
  box(o, milk, 0, 5, 0, 25, 0.37, 6)
  box(o, milk, 7, 5.63, 0, 5, 1.53, 4.6)
  box(o, pane, 7, 5.92, 0, 5.1, 0.58, 4.73)
  for (let i of [-1, 1]) {
    box(o, pane, 0, 3.99, i * 2.79, 23, 0.96, 0.13)
    box(o, pane, 0, 2.23, i * 3.15, 25, 0.77, 0.13)
    for (let j = -11; j <= 11; j += 2) box(o, milk, j, 3.04, i * 3.23, 0.212, 2.81, 0.16)
    box(o, ochre, i * 3, 6, 0, 2, 2.21, 1.55)
    box(o, dark, i * 3, 7.37, 0, 2.04, 0.65, 1.63)
    box(o, dark, i * 9, 7, 0, 0.11, 6, 0.11)
  }
  o.rotation.y = dir < 0 ? Math.PI - 0.33 : 0.12
  boats.push([o, x, dir])
}
const birds = []
function gulls() {
  let m = basic('#362438', { side: T.DoubleSide })
  for (let i = 0; i < 33; i++) {
    let geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-1, 0.27, 0, -0.4, 0.24, 0.19, 0, -0.05, 0, 0.4, 0.24, 0.19, 1, 0.27, 0, 0, 0.05, 0.4],
        3,
      ),
    )
    geo.setIndex([0, 1, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5])
    let o = add(scene, geo, m, rand(-35, 50), rand(19, 41), -rand(36, 133) - Math.floor(i / 11) * 620)
    o.scale.setScalar(rand(0.55, 1.32))
    o.rotation.z = rand(-0.45, 0.45)
    birds.push([o, o.position.clone()])
  }
}
export function animateCity(t) {
  for (let [i, [o, p]] of birds.entries()) {
    o.position.x = p.x + 24 * Math.sin(t * 0.115 + i)
    o.position.y = p.y + 2 * Math.sin(t * 0.32 + i)
    o.scale.y = 0.52 + Math.sin(t * 3 + i) * 0.82
  }
  for (let [o, x, d] of boats) {
    o.position.x = x + d * (x === 25 ? 25 : 88) * Math.sin(t * 0.027)
    o.position.y = Math.sin(t * 1.6 + x) * 0.087
  }
}
export function city() {
  // The promenade, coastal approach, and opposite bank
  for (let s = -100; s <= 1810; s += 5) {
    for (let a of [-1, 1]) {
      if ((a > 0 && s < 1230) || (a < 0 && s >= 198 && s < 1160)) continue
      let edge = a < 0 ? -18.7 : 6.5
      if (a > 0 && s >= 1560 && s < 1740) {
        B.block('#beaf98', at(s, 13, -Y(s) * 0.5 + 0.055), 13.84, Y(s) + 0.15, 5.3, yaw(s))
        B.block('#e2d1ac', at(s, 6, 0.1), 0.28, 0.26, 5.14, yaw(s))
        B.block('#6c5e55', at(s, 19, 0.61), 0.122, 1.2, 0.122)
        B.block('#475668', at(s, 19, 1.22), 0.11, 0.096, 5.14, yaw(s))
        if (s % 20 === 0 && s !== 1660) tree(X(s) + 16, Y(s), -s, 6.5)
        if (s % 20 === 10) {
          for (let a of [-1, 1]) B.block('#362e31', at(s + a * 0.8, 12, 0.37), 0.63, 0.52, 0.1)
          B.block('#98553c', at(s, 12, 0.65), 0.66, 0.12, 2.3)
          B.block('#98553c', at(s, 11.69, 0.93), 0.11, 0.55, 2.3)
        }
        continue
      }
      B.block('#aa8f7b', at(s, edge + a * 62, -Y(s) / 2 - 0.07), 124, Y(s) - 0.11, 5.22)
      B.block('#797448', at(s, edge + a * 7, -0.08), 8, 0.21, 5.3)
      if (s % 10 === 0) tree(X(s) + edge + a * rand(4.5, 7), Y(s), -s, rand(6, 13), random() < 0.5)
      if (s % 15 === 0 && (s < 50 || s > 126)) {
        const h = rand(9, 24)
        home(X(s) + edge + 18 * a, Y(s), -s, rand(9, 14), h, rand(10, 14), 2)
        if (s % 30 === 0) tree(X(s) + edge + 9 * a, Y(s), -s + 2, rand(4, 7))
        home(X(s) + edge + 35 * a, Y(s), -s, 14, h + rand(3, 12), 14, 1)
      }
    }
    if (s % 100 === 0) B.finish()
  }
  mosque(-52, Y(88), -88, 1.04, 2)
  mosque(X(1410) + 44, Y(1410), -1410, 1.44, 4)
  B.finish()
  // Distant banks rise in layers behind the water.
  for (let i = 0; i < 10; i++) {
    for (let j = -55; j <= 55; j++) {
      let x = j * 16 + rand(-6, 6),
        z = -1280 - i * 38 + 98 * Math.cos(x * 0.011) + Math.max(0, x) * 0.52 + rand(-10, 10)
      if (Math.abs(x - X(-z) + 6) < 66) continue
      const h = 3 + i * (6 + 5 * Math.sin(x * 0.016 + i * 0.22)) + rand(0, 9)
      B.block('#62575a', V(x, h / 2 - 1, z), 24, h + 2, 60)
      home(x, h, z, rand(10, 19), rand(6, 24), 18, i === 0 ? 1 : 0)
    }
    B.finish(false)
  }
  for (let a of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 100; j++) {
        let z = -j * 16,
          x = a * (565 + i * 23 + Math.sin(j * 0.076) * 127) + X(-z)
        if (a < 0) x += Math.max(0, (340 + z) * 0.67)
        let y = 3 + i * (4 + 3 * Math.sin(j * 0.133 + i * 0.27)) + rand(0, 9)
        B.block('#534754', V(x, y * 0.5 - 1, z), 51, y + 2, 20)
        home(x, y, z, 16, rand(6, 20), 14, i === 0 ? 2 : 0)
      }
      B.finish(false)
    }
  }
  // Closer cape to the right, with the mosque above the Bosphorus
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 40; j++) {
      const x = 102 + j * 11,
        z = -530 + j * 4 - i * 19 + Math.sin(j * 0.25) * 12
      let y = 2 + i * (4 + 3 * Math.sin(j * 0.18))
      B.block('#6c645b', V(x, y * 0.5, z), 12, y, 26)
      home(x, y, z, 10, rand(4, 15), 12, 1)
    }
  }
  mosque(244, 36, -478, 1.43, 4)
  mosque(-39, 48, -1340, 1.8, 4)
  B.finish(false)
  tower(77, -106)
  const pier = canvas(768, 152, (c, w, h) => {
    c.fillStyle = '#133758'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#e8d9c0'
    c.lineWidth = 8
    c.strokeRect(6, 6, w - 12, h - 12)
    c.fillStyle = '#ffefdb'
    c.font = 'bold 77px Arial'
    c.textAlign = 'center'
    c.fillText('ÜSKÜDAR İSKELESİ', 384, 107, 702)
  })
  panel(scene, pier, 7.6, 1.52, at(1659, 11.6, 4.1), -0.35, true).material.side = T.FrontSide
  panel(scene, pier, 7.6, 1.52, at(1659.045, 11.6, 4.1), Math.PI - 0.35, true).material.side = T.FrontSide
  for (let x of [8.36, 14.85])
    B.pole('#363443', at(1659 - (x - 11.6) * 0.35, x), at(1659 - (x - 11.6) * 0.35, x, 4.9), 0.093)
  B.finish()
  ferry(25, -93, 0.78, 1)
  ferry(115, -330, 1.13, -1)
  ferry(-199, -603, 1.22, -1)
  ferry(-81, -1027, 0.92, 1)
  gulls()
}
