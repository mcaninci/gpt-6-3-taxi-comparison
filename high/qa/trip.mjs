import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  timeout: 15000,
  args: ['--enable-unsafe-swiftshader', '--no-first-run', '--disable-extensions'],
})
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 768 } })
  let errors = []
  page.on('pageerror', (e) => console.log(e))
  page.on('console', (m) => console.log(m.text().slice(0, 350)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/main.js*', async (route) => {
    console.log(route.request().url())
    const response = await route.fetch()
    const body =
      (await response.text()).replaceAll('requestAnimationFrame(frame)', 'void 0') +
      `
 window.qa={
 get:()=>({...g,mode}),
 sim:seconds=>{
  for(let i=0;i<seconds*100;i++){
   if(mode==='drive'){move(.01);worldTime+=.01}
   else if(mode==='exit'){g.exit+=.01;if(g.exit>2.75)setMode('done')}
  }
  draw(2)
 },
 reset
 };draw(1)`
    await route.fulfill({ response, body })
  })
  await page.goto('http://127.0.0.1:5187')
  await page.waitForFunction(() => window.qa != null, null, { timeout: 12000 })
  await page.evaluate(() => document.fonts.ready)
  const sim = async (t) => {
    let g = await page.evaluate((t) => {
      qa.sim(t)
      return qa.get()
    }, t)
    console.log(g.mode, Math.round(g.s), Math.round(g.v * 3.6), g.x.toFixed(2), g.cause, g.t.toFixed(2))
    return g
  }
  const snap = (name) => page.screenshot({ path: 'qa/' + name + '.jpg', quality: 94 })
  const down = (k) => page.keyboard.down(k),
    up = (k) => page.keyboard.up(k)
  await sim(0)
  await snap('initial')
  await down('ArrowUp')
  await down('ArrowRight')
  let g = await sim(2.2)
  assert.match(g.cause, /Bariyer/)
  await up('ArrowRight')
  await up('ArrowUp')
  await down('Space')
  assert.equal((await sim(1.3)).v, 0)
  await up('Space')
  await down('ArrowDown')
  assert.ok((await sim(1)).v < 0)
  await up('ArrowDown')
  await page.keyboard.press('Escape')
  assert.equal((await sim(0.3)).mode, 'pause')
  await page.click('#again')
  await down('w')
  g = await sim(6.3)
  await snap('approach')
  await sim(5.3)
  await snap('bridge')
  g = await sim(13)
  await snap('sea')
  assert.match(g.cause, /Trafi/)
  g = await sim(38)
  await snap('last')
  while (g.s < 1595 && g.t < 165) g = await sim(Math.min(9, Math.max(0.2, (1600 - g.s) / Math.max(18, g.v))))
  await snap('arrival')
  while (g.s < 1628 && g.t < 165) g = await sim(0.3)
  await up('w')
  await down('Space')
  g = await sim(2)
  await snap('passenger')
  g = await sim(3)
  await snap('done')
  assert.equal(g.mode, 'done')
  await page.click('#go')
  assert.equal((await sim(0.1)).s, 0)
  assert.deepEqual(errors, [])
  console.log('All checks passed')
} finally {
  await b.close()
}
