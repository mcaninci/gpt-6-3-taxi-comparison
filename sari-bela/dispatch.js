import { clamp } from './common.js'
import { stops, curb, zone, minX, mod, lap, category, fare, shortRange, mediumRange } from './route.js'

const lines = {
  short: [
    'İki sokak ilerisi abi.',
    'Yakın ama şu poşetler ağır sıklet!',
    'Şuracıkta ineceğim, simit soğumasın.',
    'Yokuşu görünce fikrimi değiştirdim.',
  ],
  medium: [
    'Vapura yetişirsek çaylar benden!',
    'Camı açalım mı? Boğaz havası bedava.',
    'Kestirmeyi bilsem zaten yürürdüm.',
    'Arkadaşa “geldim” dedim, daha buradayım.',
  ],
  long: [
    'Köprüden geçelim, manzaraya hasret kaldım.',
    'Karşıya geçelim. Trafik de bize eşlik eder artık.',
    'Martılardan önce varır mıyız dersin?',
  ],
  protest: [
    'Yürüyebilsem taksi çevirmezdim!',
    'O zaman bavulu al, ben yürürüm!',
    'İki sokak da yol sayılır be abi!',
    'Taksimetre kısa mesafede küser mi?',
  ],
  no: ['Peki, bir sonrakine sorarım.', 'Canın sağ olsun, bol kazançlar.', 'Kısmet başka taksiye artık.'],
}
export const cooldown = (rep) => 70 - 0.35 * rep
export const eligible = (r, g) => !g.ride && r && !r.used && r.stop.threshold <= g.rep
// Allow reversing into a missed bay. A driver continuing around the loop
// still reaches the same physical stop, at the original quoted fare.
export function arrival(g) {
  const remaining = mod(g.ride.end - g.d + 112, lap) - 112
  return g.d + remaining
}
export function close(g, d) {
  return Math.abs(g.d - d) <= zone && g.x >= minX && g.x <= 4.85 && g.v === 0
}
export function travelTo(stop, d) {
  return d + mod(stop.d - d + 18, lap) - 18
}
export function nearby(g) {
  const all = []
  for (const r of g.riders) {
    if (!eligible(r, g)) continue
    const at = travelTo(r.stop, g.d),
      delta = at - g.d
    all.push({ r, at, delta, metres: Math.hypot(delta, curb - g.x) })
  }
  return all.sort((a, b) => a.metres - b.metres)
}
function issue(stop, serial) {
  const target = stops[stop.to],
    distance = mod(target.d - stop.d, lap)
  const type = distance <= shortRange ? 'short' : distance <= mediumRange ? 'medium' : 'long'
  const list = lines[type]
  return { stop, serial, target, used: false, line: list[(stop.id + serial) % list.length] }
}
export function startDispatch() {
  return {
    riders: stops.filter((s) => s.to != null).map((s) => issue(s, 0)),
    rep: 50,
    total: 0,
    count: 0,
    ride: null,
    offer: null,
    flash: null,
    hold: 0,
    t: 0,
  }
}
export function supply(g, dt) {
  if (g.flash && (g.flash.left -= dt) <= 0) g.flash = null
  for (const [i, r] of g.riders.entries()) {
    if (!r.used) continue
    r.wait += dt
    const far = Math.abs(mod(r.stop.d - g.d + lap / 2, lap) - lap / 2) > 65
    if (far && r.wait >= cooldown(g.rep)) g.riders[i] = issue(r.stop, r.serial + 1)
  }
}
export function findOffer(g) {
  if (g.ride || g.offer || g.v !== 0) return false
  const item = nearby(g)[0]
  if (!item || !close(g, item.at)) return false
  const { r, at } = item
  const end = at + mod(r.target.d - r.stop.d, lap)
  const distance = Math.round(end - g.d)
  g.offer = {
    r,
    at,
    end,
    distance,
    price: fare(distance),
    label: category(distance),
    short: distance <= shortRange,
  }
  return true
}
function change(g, by) {
  const prev = g.rep
  g.rep = clamp(prev + by, 0, 100)
  const delta = g.rep - prev
  return delta === 0 ? 'İtibar ' + g.rep : 'İtibar ' + (delta > 0 ? '+' : '−') + Math.abs(delta)
}
export function decide(g, yes) {
  const o = g.offer
  if (!o || !eligible(o.r, g) || !close(g, o.at)) return false
  g.offer = null
  const r = o.r
  r.used = true
  r.wait = 0
  g.hold = 0
  g.reverse = 0
  if (yes) {
    g.ride = o
    g.t = 0
    g.flash = null
  } else {
    const reaction = o.short ? lines.protest : lines.no
    const quote = reaction[(r.stop.id + r.serial) % reaction.length]
    g.flash = {
      title: o.short ? '“Kısa mesafe, almıyorum.”' : 'Yolculuğu reddettin',
      text: '“' + quote + '”',
      detail: o.short ? 'Kısa mesafe reddi · ' + change(g, -2) : '',
      left: 4.45,
      bad: true,
    }
  }
  return true
}
export function settle(g) {
  const o = g.ride
  if (!o || !close(g, arrival(g))) return false
  g.ride = null
  g.total += o.price
  g.count++
  const reason = o.short ? 'Kısa mesafe tamamlandı' : 'Yolculuk tamamlandı'
  g.flash = {
    title: o.r.target.name,
    text: reason + ' · ' + change(g, o.short ? 3 : 1),
    paid: o.price,
    left: 4.45,
  }
  g.t = 0
  g.hold = 0
  g.reverse = 0
  return true
}
