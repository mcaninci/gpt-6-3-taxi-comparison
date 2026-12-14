import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'

// Serve only the built files inside this browser context. The normal dev
// server stays online and no second listening port is needed.
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  timeout: 18000,
  args: ['--no-first-run', '--disable-extensions'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  const errors = []
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('http://127.0.0.1:5187/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/' || /^\/assets\/[\w.-]+$/.test(path))
      return route.fulfill({ path: resolve('dist' + (path === '/' ? '/index.html' : path)) })
    return route.abort()
  })
  // Supply deterministic browser frames for repeatable braking, without
  // access to internal game state or any changes to the generated bundle.
  await page.addInitScript(() => {
    let queue = [],
      now
    window.requestAnimationFrame = (fn) => queue.push(fn)
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        now = (now || performance.now()) + 100
        const current = queue
        queue = []
        current.forEach((fn) => fn(now))
      }
    }
  })
  await page.goto('http://127.0.0.1:5187/')
  const go = async (n) => page.evaluate((n) => advance(n), n)
  const text = (id) => page.locator('#' + id).innerText()
  const press = (k) => page.keyboard.press(k),
    down = (k) => page.keyboard.down(k),
    up = (k) => page.keyboard.up(k)
  await go(2)
  assert.equal(await page.title(), 'Sarı Bela')
  await press('Enter')
  await go(1)
  assert.equal(await text('rep'), '50')
  assert.equal(await text('dist'), '27 m')
  await press('e')
  await down('d')
  await down('w')
  await go(16)
  await up('d')
  await go(9)
  await press('e')
  await go(1)
  assert(await page.locator('#offer').isHidden())
  await up('w')
  await down('Space')
  await go(15)
  await up('Space')
  assert(await page.locator('#offer').isVisible())
  const place = await text('place'),
    price = await text('price')
  console.log('Built offer', await text('approach'), place, await text('length'), price)
  assert.equal(await text('band'), 'Kısa mesafe')
  assert.notEqual(await text('dist'), await text('length'))
  await press('e')
  await go(21)
  assert.equal(await text('routeName'), place)
  await down('w')
  await go(36)
  await up('w')
  await down('Space')
  await go(42)
  await up('Space')
  console.log('Built payment', await text('trips'), await text('money'), await text('rep'))
  assert.equal(await text('money'), price)
  assert.equal(await text('trips'), '1')
  assert.equal(await text('rep'), '53')
  await go(55)
  await down('w')
  await go(25)
  await up('w')
  await down('Space')
  await go(17)
  await up('Space')
  assert(await page.locator('#offer').isVisible())
  await press('r')
  await go(3)
  console.log('Built reaction', await text('outcome'), await text('change'))
  await press('r')
  await press('e')
  await go(10)
  assert.equal(await text('rep'), '51')
  assert.equal(await text('money'), price)
  assert.equal(await text('trips'), '1')
  assert.deepEqual(errors, [])
  console.log('Distribution checks passed')
} finally {
  await browser.close()
}
