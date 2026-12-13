import { goal, X, clamp } from './common.js'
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
function mini(s, x, steer) {
  const c = map
  c.setTransform(1, 0, 0, 1, 200, 200)
  c.fillStyle = '#184c64'
  c.fillRect(-200, -200, 400, 400)
  const row = (t, a = 0) => [(X(t) - X(s) + a - x) * 1.55, 39 + (s - t) * 1.55]
  function stroke(points, color, w, fill = false) {
    c.beginPath()
    for (let p of points) c.lineTo(...p)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
  }
  for (let i = -1; i < 2; i += 2) {
    let t = i < 0 ? 203 : 1160
    if ((t - s) * i > 190) continue
    c.save()
    let pts =
      i < 0
        ? [
            [-400, -20],
            row(204, -140),
            row(190, -42),
            row(157, -6),
            row(80, -2),
            row(40, 14),
            row(-45, 15),
            [112, 400],
            [-400, 400],
          ]
        : [
            [-400, -400],
            row(1085, -174),
            row(1133, -72),
            row(1200, -8),
            row(1231, 54),
            row(1170, 174),
            [400, 400],
            [400, -400],
          ]
    stroke(pts, '#659597', 6, '#263341')
    c.clip()
    for (let j = -7; j < 9; j++) {
      const xx = j * 61 - ((s * 0.13) % 61),
        yy = j * 59 + ((s * 1.55) % 59)
      stroke(
        [
          [xx - 90, -280],
          [xx + 50, 280],
        ],
        '#435461',
        j % 3 ? 6 : 12,
      )
      stroke(
        [
          [-280, yy - 47],
          [280, yy + 29],
        ],
        '#435461',
        j % 4 ? 6 : 10,
      )
    }
    c.restore()
  }
  if (s > 1360) {
    const shore = []
    for (let t = 1560; t < 1740; t += 6) shore.push(row(t, 20))
    stroke([...shore, [360, shore.at(-1)[1]], [360, shore[0][1]]], '#78a1ab', 4, '#184c64')
  }
  const pts = [],
    end = []
  for (let t = s - 190; t < s + 210; t += 4) {
    pts.push(row(t))
    if (t >= s && t < goal) end.push(row(t))
  }
  if (s + 210 > goal) end.push(row(goal))
  stroke(pts, '#768291', 34)
  stroke(pts, '#293544', 26)
  stroke(end, '#ffcd30', 12)
  if (goal - s < 166) {
    let [dx, dy] = row(goal)
    c.fillStyle = '#ffd139'
    c.beginPath()
    c.arc(dx, dy, 16, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#142034'
    c.fillRect(dx - 6, dy - 6, 12, 12)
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
  c.fillStyle = '#101827d9'
  c.beginPath()
  c.arc(0, -162, 25, 0, 7)
  c.fill()
  c.fillStyle = 'white'
  c.font = '800 28px Manrope'
  c.textAlign = 'center'
  c.fillText('K', 0, -152)
}
let last = -1
export function hud(g) {
  const km = Math.round(Math.abs(g.v) * 3.6),
    m = Math.max(0, Math.round(goal - 16 - g.s))
  if (km !== last) {
    gauge(km)
    el('speed').textContent = km
    last = km
  }
  mini(g.s, g.x, g.turn)
  el('dist').textContent = m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : m + ' m'
  el('time').textContent = clock(g.t)
  el('gear').textContent = g.v < -0.05 ? 'R' : 'D'
  el('progress').style.width = clamp((g.s / (goal - 16)) * 100, 0, 100) + '%'
  el('tips').style.opacity = g.t < 4 && g.s < 24 ? 1 : 0
  el('pax').textContent = g.exit > 0.85 ? 'Yolcu indi' : 'Yolcu araçta'
  const msg = g.end
    ? g.exit > 0.85
      ? 'Yolcu indi'
      : 'Yolcu iniyor'
    : m <= 0
      ? 'İndirme alanı · Durmak için fren yap'
      : m < 125
        ? 'Üsküdar · Yavaşla'
        : g.hit > 0.2
          ? g.cause
          : ''
  el('notice').textContent = msg
  el('notice').style.opacity = msg ? 1 : 0
}
export function dialog(g, mode) {
  el('modal').hidden = mode === 'drive' || mode === 'exit'
  el('hud').style.visibility = el('modal').hidden ? 'visible' : 'hidden'
  const done = mode === 'done'
  el('heading').textContent = done ? 'Yolculuk tamamlandı' : 'Oyun duraklatıldı'
  el('receipt').hidden = !done
  el('again').hidden = done
  el('summary').textContent = 'Ortaköy → Üsküdar  ·  ' + clock(g.t)
  el('fare').textContent =
    (Math.round((65 + 1.64 * 39 + g.t * 0.2) * 100) / 100).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
    }) + ' ₺'
  el('go').textContent = done ? 'Tekrar oyna' : 'Devam et'
}
