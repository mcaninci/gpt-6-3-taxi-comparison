import { at, yaw, slope, mix, clamp } from './common.js'

// World stations follow the original road. Odometer metres include its curves,
// height profile and both connecting semicircles, and increase through each lap.
export const south = -80,
  north = 1800,
  radius = 6.1,
  arc = Math.PI * radius
const lengths = [0]
for (let s = south; s < north; s++) {
  lengths.push(lengths.at(-1) + at(s).distanceTo(at(s + 1)))
}
const straight = lengths.at(-1)
export const half = straight + arc,
  lap = 2 * half
const origin = lengths[-south]
export const mod = (n, len) => ((n % len) + len) % len
export function metres(s, dir = 1) {
  const z = clamp(s - south, 0, north - south),
    i = Math.floor(z)
  const d = mix(lengths[i], lengths[i + 1] ?? straight, z - i)
  return (dir === 1 ? d : half + straight - d) - origin
}
export function roadAt(d, x = 0) {
  const k = Math.floor((d + origin) / half),
    u = mod(d + origin, half),
    dir = k % 2 === 0 ? 1 : -1
  const bend = u - straight
  if (bend >= 0) {
    const s = dir === 1 ? north : south,
      angle = bend / radius
    const p = at(s, -radius + dir * (radius + x) * Math.cos(angle))
    p.z -= dir * (radius + x) * Math.sin(angle)
    return { p, s, dir, angle: k * Math.PI + angle, grade: 0, bend, edge: 0 }
  }
  const m = dir === 1 ? u : straight - u
  let a = 0,
    b = lengths.length - 1
  while (b - a > 1) {
    const mid = (a + b) >> 1
    if (lengths[mid] > m) b = mid
    else a = mid
  }
  const s = south + a + (m - lengths[a]) / (lengths[b] - lengths[a])
  return {
    p: at(s, dir === 1 ? x : -2 * radius - x),
    s,
    dir,
    angle: yaw(s) + k * Math.PI,
    grade: dir * slope(s),
    bend,
    edge: Math.min(-bend, u),
  }
}
export function pose(o, d, x = 0, turn = 0, h = 0) {
  const frame = roadAt(d, x)
  o.position.copy(frame.p)
  o.position.y += h
  o.rotation.set(frame.grade, frame.angle - turn, 0, 'YXZ')
  return frame
}
export function limit(d) {
  const { edge, bend } = roadAt(d)
  // Slow down gradually ahead of each hairpin; original speeds on the main road.
  return bend >= 0 ? 5.2 : Math.min(43, Math.sqrt(27 + 19 * Math.max(0, edge - 2)))
}
export const stops = [
  // [station, name, destination index, extra demand unlock]
  [26, 'Ortaköy Sahil', 2],
  [65, 'Çırağan', 10, 45],
  [88, 'Ortaköy Meydanı'],
  [114, 'Dereboyu', 4],
  [154, 'Ortaköy Parkı'],
  [182, 'Köprü Girişi', 10],
  [1292, 'Beylerbeyi', 10],
  [1350, 'Kuzguncuk Yolu', 9, 53],
  [1410, 'Kuzguncuk', 9],
  [1520, 'Paşalimanı', 14],
  [1640, 'Üsküdar İskelesi', 13],
  [1710, 'Şemsi Paşa', 15, 30],
  [1754, 'Salacak', 14],
  [1716, 'Üsküdar Meydanı', 16],
  [1610, 'Mihrimah Sultan', 17, 55],
  [1510, 'Fethi Paşa', 20],
  [1410, 'İcadiye', 18, 70],
  [1320, 'Beylerbeyi Parkı', 20],
  [1276, 'Köprü Yolu', 21, 35],
  [164, 'Yıldız', 22],
  [103, 'Ortaköy Çarşı', 23, 60],
  [42, 'Kabataş Yolu', 3],
  [-12, 'Çırağan Yolu', 0],
  [-54, 'Beşiktaş', 2, 80],
].map(([s, name, to, threshold = 0], id) => {
  const dir = id < 13 ? 1 : -1
  return { s, dir, name, to, threshold, id, d: metres(s, dir) }
})
export const zone = 9
export const curb = 6.86,
  minX = 2.6
export function bayAt(s, dir) {
  return stops.some((stop) => stop.dir === dir && Math.abs(stop.s - s) <= 14)
}
export const shortRange = 245,
  mediumRange = 830
export const category = (m) =>
  m <= shortRange ? 'Kısa mesafe' : m <= mediumRange ? 'Orta mesafe' : 'Uzun mesafe'
export const fare = (m) => Math.round(2400 + m * 8.5)
