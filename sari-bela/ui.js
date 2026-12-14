import { clamp, at } from './common.js'
import { arrival } from './dispatch.js'
import { roadAt, zone, curb, minX } from './route.js'
export const el = (id) => document.getElementById(id)
const map = el('map').getContext('2d'),
  dial = el('dial').getContext('2d')
export const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((v) => String(v).padStart(2, '0')).join(':')
function arc(c, r, a, b, color, w) {
  c.beginPath()
  c.strokeStyle = color
  c.lineWidth = w
  c.arc(0, 0, r, a, b)
  c.stroke()
}
function gauge(v) {
  const c = dial
  c.setTransform(1, 0, 0, 1, 230, 230)
  c.clearRect(-230, -230, 460, 460)
  const a = 0.735 * Math.PI,
    l = 1.53 * Math.PI,
    f = v / 160
  c.lineCap = 'round'
  arc(c, 209, a, a + l, '#ffffff47', 13)
  arc(c, 209, a, a + l * Math.max(f, 0.014), '#ffd031', 13)
  c.lineCap = 'butt'
  for (let i = 0; i <= 40; i++) {
    c.save()
    c.rotate(a + (l * i) / 40)
    c.fillStyle = i / 40 <= f ? '#ffce32' : i % 5 ? '#ffffff93' : '#ffffff'
    c.fillRect(i % 5 ? 180 : 167, -2, i % 5 ? 10 : 23, i % 5 ? 3 : 5)
    c.restore()
  }
}

function mini(g, options, delta) {
  const c = map,
    steer = g.turn
  const { p, angle } = roadAt(g.d, g.x),
    cos = Math.cos(angle),
    sin = Math.sin(angle)
  const point = (v) => [
    (cos * (v.x - p.x) - sin * (v.z - p.z)) * 1.46,
    39 + (sin * (v.x - p.x) + cos * (v.z - p.z)) * 1.46,
  ]
  const pos = (d, x = 0) => point(roadAt(d, x).p)
  function stroke(points, color, w, fill = false) {
    c.beginPath()
    for (const v of points) c.lineTo(...v)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
    if (fill) {
      c.fillStyle = fill === true ? color : fill
      c.fill()
    }
  }
  c.setTransform(1, 0, 0, 1, 200, 200)
  c.fillStyle = '#184c64'
  c.fillRect(-200, -200, 400, 400)
  for (const [start, end] of [
    [-320, 200],
    [1170, 2170],
  ]) {
    const s = roadAt(g.d).s
    if (s < start - 220 || s > end + 220) continue
    const bank = []
    for (let i = Math.max(start, s - 240); i <= Math.min(end, s + 240); i += 6) {
      bank.push(point(at(i, i < 230 ? 9 : i > 1560 && i < 1740 ? 22 : 230)))
    }
    bank.push(point(at(Math.min(end, s + 240), -255)), point(at(Math.max(start, s - 240), -255)))
    c.save()
    stroke(bank, '#283644', 5, true)
    c.clip()
    for (let j = -7; j <= 7; j++) {
      const xx = j * 65 - ((g.d * 0.13) % 65),
        yy = j * 59 + ((g.d * 1.46) % 59)
      stroke(
        [
          [xx - 90, -280],
          [xx + 50, 280],
        ],
        '#435461',
        j % 3 ? 5 : 11,
      )
      stroke(
        [
          [-280, yy - 47],
          [280, yy + 29],
        ],
        '#435461',
        j % 4 ? 5 : 10,
      )
    }
    c.restore()
  }
  const road = [],
    path = []
  for (let i = -194; i < 201; i += 2) road.push(pos(g.d + i, -6.1))
  stroke(road, '#8492a1', 39)
  stroke(road, '#253041', 33)
  for (let t = 0; t < Math.min(200, Math.abs(delta)); t += 2) path.push(pos(g.d + Math.sign(delta) * t))
  if (Math.abs(delta) < 200) path.push(pos(g.d + delta))
  stroke(path, g.ride ? '#ffcd30' : '#63f3c5', 9)
  const dots = g.ride ? [delta] : options.map((o) => o.delta)
  for (const d of dots) {
    if (Math.abs(d) > 190) continue
    const [x, y] = pos(g.d + d, curb)
    c.fillStyle = g.ride ? '#ffce32' : '#63f3c5'
    c.beginPath()
    c.arc(x, y, 14, 0, 7)
    c.fill()
    c.strokeStyle = '#0d1a29'
    c.lineWidth = 4
    c.stroke()
  }
  c.save()
  c.translate(0, 38)
  c.rotate(steer)
  c.shadowColor = '#090f1e'
  c.shadowBlur = 12
  c.lineJoin = 'round'
  stroke(
    [
      [0, -30],
      [22, 23],
      [0, 14],
      [-22, 23],
      [0, -30],
    ],
    '#10223a',
    7,
    '#ffffff',
  )
  c.restore()

  c.save()
  c.rotate(-angle)
  c.fillStyle = '#101827d9'
  c.beginPath()
  c.arc(0, -164, 24, 0, 7)
  c.fill()
  c.translate(0, -164)
  c.rotate(angle)
  c.fillStyle = 'white'
  c.font = '800 27px Manrope'
  c.textAlign = 'center'
  c.fillText('K', 0, 9)
  c.restore()
}
const money = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const cash = (cents) => money.format(cents / 100) + ' ₺'
const metres = (m) =>
  Math.abs(m) >= 1000
    ? (Math.abs(m) / 1000).toFixed(2).replace('.', ',') + ' km'
    : Math.round(Math.abs(m)) + ' m'
function write(id, value) {
  const e = el(id)
  if (e.textContent !== String(value)) e.textContent = value
}
const markerEls = Array.from({ length: 3 }, () => {
  const node = document.createElement('div')
  node.className = 'marker'
  node.innerHTML =
    '<span></span><svg viewBox="0 0 40 48"><path d="M20 47Q1 30 1 20a19 19 0 1 1 38 0Q39 30 20 47"/><g fill="#101b2b"></g></svg>'
  el('markers').append(node)
  return node
})
function markers(g, mode, items, camera) {
  const dest = !!g.ride,
    rects = []
  markerEls.forEach((el, i) => {
    const item = items[i]
    el.hidden = true
    if (mode !== 'drive' || !item || item.delta < -0.5 || item.delta > 245) return
    const p = roadAt(item.at, curb).p
    p.y += 2.45
    p.project(camera)
    if (p.z > 1 || p.z < 0 || p.x > 1 || p.x < -1 || p.y > 1) return
    const x = clamp(((1 + p.x) * innerWidth) / 2, 37, innerWidth - 37)
    let y = clamp(((1 - p.y) * innerHeight) / 2, 93, innerHeight - 85)
    for (const [u, v] of rects) if (Math.abs(u - x) < 72 && Math.abs(v - y) < 67) y = v - 67
    if (y < 87) return
    rects.push([x, y])
    el.hidden = false
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    el.className = 'marker' + (dest ? ' dest' : '') + (i ? ' far' : '')
    if (el.dataset.kind !== String(dest)) {
      el.dataset.kind = dest
      el.querySelector('g').innerHTML = dest
        ? '<path d="M11 9h3v20h-3zM14 9h16v11H14z"/>'
        : '<circle cx="20" cy="14" r="5"/><path d="M10 29c0-12 20-12 20 0Z"/>'
    }
    el.firstElementChild.textContent = metres(item.metres)
  })
}
let last = -1
export function hud(g, mode, options, camera) {
  if (mode === 'intro' || mode === 'pause') return
  const km = Math.round(Math.abs(g.v) * 3.6)
  if (km !== last) {
    gauge(km)
    write('speed', km)
    last = km
  }
  const ride = g.ride
  const dest = ride ? arrival(g) : null
  const item = ride ? { at: dest, delta: dest - g.d, metres: Math.abs(dest - g.d) } : options[0]
  const delta = item?.delta ?? 0
  const near = Math.abs(delta) <= zone
  mini(g, options, delta)
  markers(g, mode, ride ? [item] : options, camera)
  const f = roadAt(g.d)
  document.querySelector('.trip').classList.toggle('free', !ride)
  write('routeName', ride ? ride.r.target.name : 'Yolcuya')
  write('dist', item ? metres(item.metres) : '—')
  write('time', clock(g.t))
  write(
    'pax',
    mode === 'board'
      ? 'Yolcu biniyor'
      : mode === 'exit'
        ? 'Yolcu iniyor'
        : ride
          ? 'Yolcu araçta'
          : 'Taksi boş',
  )
  write('gear', g.v < -0.05 ? 'R' : 'D')
  el('progress').style.width = clamp(100 * (1 - Math.abs(delta) / (ride ? ride.distance : 160)), 0, 100) + '%'
  write('money', cash(g.total))
  write('trips', g.count)
  write('rep', g.rep)
  if (mode === 'offer') {
    const o = g.offer
    write('place', o.r.target.name)
    write('band', o.label)
    write('approach', 'Yolcuya ' + metres(item.metres))
    write('length', metres(o.distance))
    write('price', cash(o.price))
    write('quote', '“' + o.r.line + '”')
    write('refusal', o.short ? 'Ret yanıtın  “Kısa mesafe, almıyorum.”' : '')
    el('refusal').hidden = !o.short
  }
  const toast = g.flash
  el('result').hidden = !toast || mode === 'offer'
  if (toast) {
    el('result').classList.toggle('bad', !!toast.bad)
    write('headline', toast.title)
    write('outcome', toast.text)
    write('change', toast.detail || '')
    write('gain', toast.paid ? '+' + cash(toast.paid) : '')
  }
  let msg = ''
  if (mode === 'drive' && g.started && !(g.flash?.paid && g.flash.left > 1.1 && g.v === 0)) {
    if (near)
      msg =
        g.x < minX
          ? 'Sağdaki işaretli alana yanaş'
          : ride
            ? 'Yolcuyu indirmek için dur'
            : 'Teklifi görmek için dur'
    else if (delta < 0) msg = 'Durağı geçtin · S ile geri gel'
    else if (f.bend >= -44) msg = 'U dönüşü · Yolu takip et'
    else if (g.hit > 0.2) msg = g.cause
    else if (delta < Math.max(44, (g.v * g.v) / 24 + 36))
      msg = ride ? 'Sarı alanda dur · Sağ şerit' : 'Yeşil alanda dur · Sağ şerit'
  }
  write('notice', msg)
  el('notice').style.opacity = msg ? 1 : 0
  el('tips').style.opacity = !msg && !g.started && mode === 'drive' ? 1 : 0
}
export function dialog(g, mode) {
  el('intro').hidden = mode !== 'intro'
  el('modal').hidden = mode !== 'pause'
  el('hud').hidden = mode === 'intro' || mode === 'pause'
  el('offer').hidden = mode !== 'offer'
  write('summary', g.count + ' yolculuk · ' + cash(g.total) + ' · İtibar ' + g.rep)
}
