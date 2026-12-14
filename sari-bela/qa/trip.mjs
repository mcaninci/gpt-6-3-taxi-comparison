import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { metres, lap, stops, north, arc, roadAt, fare } from '../route.js'
import { startDispatch, nearby, supply, findOffer, decide, settle, eligible, cooldown } from '../dispatch.js'

const availability = []
for (const rep of [0, 50, 100]) {
  const g = { ...startDispatch(), rep, d: 0 }
  const rider = nearby(g)[0].r
  availability.push(g.riders.filter((r) => eligible(r, g)).length)
  rider.used = true
  rider.wait = 0
  g.d = 160
  supply(g, cooldown(rep) - 0.01)
  assert.equal(rider.used, true)
  assert(!nearby(g).some((item) => item.r.stop === rider.stop))
  supply(g, 0.02)
  assert(nearby(g).some((item) => item.r.stop === rider.stop && item.r.serial !== rider.serial))
}
console.log('Available pickups at 0/50/100', availability, 'cooldowns', [0, 50, 100].map(cooldown))
assert(availability[0] > 0 && availability[0] < availability[1] && availability[1] < availability[2])
for (const initial of [0, 99]) {
  const g = { ...startDispatch(), rep: initial, d: stops[0].d, x: 3.7, v: 0 }
  assert(findOffer(g) && decide(g, true))
  assert(!settle(g))
  g.d = g.ride.end
  assert(settle(g) && !settle(g))
  assert.equal(g.rep, Math.min(100, initial + 3))
}
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  timeout: 18000,
  args: ['--no-first-run', '--disable-extensions'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  await page.route('**/main.js*', async (route) => {
    const response = await route.fetch()
    const body =
      (await response.text()).replaceAll('requestAnimationFrame(frame)', 'void 0') +
      `
   window.qa={sim(t){
    for(let j=0;j<Math.round(t*100);j++){tick(.01)}
    draw(t+.01)
    const {v,d,x,count,total,rep,ride,offer,flash,cause}=g
    return {mode,v,d,x,count,total,rep,ride,offer,flash,cause,angle:camera.rotation.y}
   }}
   draw(1)`
    await route.fulfill({ response, body })
  })
  await page.goto('http://127.0.0.1:5187/')
  await page.waitForFunction(() => window.qa)
  const sim = (t) => page.evaluate((t) => qa.sim(t), t)
  const snap = async (name) => {
    await page.waitForTimeout(170)
    await page.screenshot({ path: 'qa/' + name + '.jpg', quality: 93 })
  }
  const down = (k) => page.keyboard.down(k),
    up = (k) => page.keyboard.up(k),
    press = (k) => page.keyboard.press(k)
  const state = async (label, t = 0) => {
    const g = await sim(t)
    console.log(
      label,
      g.mode,
      Math.round(g.d),
      g.v.toFixed(1),
      g.x.toFixed(2),
      g.rep,
      g.count,
      g.total,
      g.offer?.label ?? '',
    )
    return g
  }
  await press('Enter')
  await sim(0)
  await snap('initial')
  await press('e')
  assert(!(await sim(0.1)).ride)
  await down('w')
  await down('d')
  let g = await sim(1.57)
  await up('d')
  g = await state('rolling', 0.99)
  assert(Math.abs(g.d - stops[0].d) < 9 && g.v > 0)
  await press('e')
  assert(!(await sim(0.01)).ride)
  await up('w')
  await down('Space')
  g = await state('offer', 1.75)
  await snap('offer')
  assert.equal(g.mode, 'offer')
  assert.equal(g.offer.short, true)
  assert.equal(g.offer.distance, Math.round(stops[2].d - g.d))
  const gap = await page.locator('#dist').innerText()
  assert.equal(gap, Math.round(Math.hypot(stops[0].d - g.d, 6.86 - g.x)) + ' m')
  assert.equal(await page.locator('#length').innerText(), g.offer.distance + ' m')
  assert.notEqual(gap, g.offer.distance + ' m')
  const quote = g.offer
  await up('Space')
  await down('w')
  await press('e')
  await sim(0.88)
  await snap('boarding')
  g = await state('accepted', 1.5)
  assert.equal(g.v, 0)
  assert.equal(g.ride.r.target.id, quote.r.target.id)
  await up('w')
  await press('r')
  await press('e')
  assert((await sim(0.01)).ride)
  // Accelerate and brake through the actual driving code, without changing position or velocity.
  async function stopAt(d, name) {
    let g = await sim(0.01)
    await down('ArrowUp')
    for (let i = 0; i < 150; i++) {
      let left = d - g.d - (g.v * g.v) / 34
      if (left <= 0.6) break
      const seconds = Math.min(8, Math.max(0.05, left / (Math.max(10, g.v) * 1.48 + 8)))
      g = await sim(seconds)
    }
    await up('ArrowUp')
    await down('Space')
    g = await state(name, g.v / 17 + 0.46)
    await up('Space')
    assert(Math.abs(g.d - d) <= 9 && g.v === 0)
    return g
  }
  g = await stopAt(quote.end, 'short drop')
  await sim(0.67)
  await snap('passenger')
  g = await state('paid', 2)
  await snap('paid')
  assert.equal(g.total, quote.price)
  assert.equal(g.count, 1)
  assert.equal(g.rep, 53)
  assert.equal(await page.locator('#gain').innerText(), '+' + (await page.locator('#price').textContent()))
  assert.equal((await sim(6)).total, quote.price)
  g = await stopAt(stops[3].d, 'short refusal')
  assert(g.offer.short)
  await press('r')
  g = await state('reaction', 0.33)
  await snap('reject')
  assert.equal(g.rep, 51)
  assert(g.flash.text)
  for (let i = 0; i < 4; i++) await press('r')
  await press('e')
  g = await sim(6)
  assert(!g.ride && !g.offer && g.rep === 51)
  g = await stopAt(stops[4].d, 'empty drop')
  assert.equal(g.total, quote.price)
  assert.equal(g.count, 1)
  g = await stopAt(stops[5].d, 'bridge pickup')
  assert.equal(g.offer.label, 'Uzun mesafe')
  await page.click('#yes')
  g = await sim(2)
  const end2 = g.ride.end,
    price2 = g.ride.price
  await down('w')
  await sim(4)
  await snap('approach')
  g = await state('bridge drive', 10.4)
  await snap('bridge')
  await up('w')
  await stopAt(end2, 'second drop')
  await snap('arrival')
  g = await state('second paid', 2.4)
  assert(g.flash?.paid && g.mode === 'drive')
  assert.equal(g.count, 2)
  assert.equal(g.total, quote.price + price2)
  await snap('second')
  g = await state('third pickup', 5)
  assert(g.offer)
  assert.equal(g.offer.label, 'Orta mesafe')
  await snap('medium')
  const end3 = g.offer.end,
    price3 = g.offer.price
  // This destination is across the median, so a straight line is too short.
  const chord = roadAt(g.d).p.distanceTo(roadAt(end3).p)
  let length = 0
  for (let d = g.d; d < end3; d += 0.5) length += roadAt(d).p.distanceTo(roadAt(Math.min(d + 0.5, end3)).p)
  console.log(
    'Third trip: direct / driven / displayed',
    chord.toFixed(1),
    length.toFixed(1),
    g.offer.distance,
  )
  assert(length > chord + 150)
  assert(Math.abs(length - g.offer.distance) < 0.51)
  assert.equal(fare(g.offer.distance), price3)
  await press('e')
  await sim(2)
  g = await stopAt(metres(north) + arc / 2, 'turn')
  assert(Math.abs(g.angle - Math.PI / 2) < 0.5)
  await snap('turn')
  await stopAt(end3, 'third drop')
  g = await state('third paid', 2.4)
  await snap('third')
  assert.equal(g.count, 3)
  assert.equal(g.total, quote.price + price2 + price3)
  assert(g.d > metres(north) + arc)
  g = await state('regular refusal', 5)
  assert(g.offer && !g.offer.short)
  await page.click('#no')
  let h = await sim(4.6)
  assert.equal(h.rep, g.rep)
  assert.equal(h.total, g.total)
  await down('w')
  await sim(8)
  await snap('return')
  await sim(16)
  await snap('returnBridge')
  await up('w')
  await stopAt(lap + stops[0].d, 'next lap')
  g = await sim(0.2)
  assert(g.offer && g.offer.r.serial > 0)
  assert.equal(g.count, 3)
  await press('Escape')
  await page.click('#again')
  await press('Enter')
  await down('ArrowUp')
  await down('ArrowLeft')
  g = await sim(2.5)
  assert.match(g.cause, /Bariyer/)
  await up('ArrowUp')
  await up('ArrowLeft')
  await down('Space')
  assert.equal((await sim(2)).v, 0)
  await up('Space')
  await down('s')
  assert((await sim(0.85)).v < 0)
  await up('s')
  await press('Escape')
  assert.equal((await sim(0.2)).mode, 'pause')
  await page.click('#again')
  await press('Enter')
  await down('w')
  g = await state('collision', 11)
  assert.match(g.cause, /Trafiğe/)
  assert.deepEqual(errors, [])

  console.log('All checks passed')
} finally {
  await browser.close()
}
