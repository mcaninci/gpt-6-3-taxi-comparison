import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
let p=await b.newPage({viewport:{width:1240,height:740}})
let errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
// Expose a fixed simulation clock only in this browser test.
await p.route('**/main.js*',async r=>{
 let res=await r.fetch()
 let body=(await res.text()).split('let last=performance.now()')[0]+ `
 window.tick=(seconds)=>{
 for(let i=0;i<Math.round(seconds*100)&&['play','exit'].includes(state);i++)step(.01);
 draw(1)
 return {s,x,v,state,elapsed,cool,muted,audio:ctx?.state}
 }`
 await r.fulfill({response:res,body})
})
await p.goto('http://127.0.0.1:5186')
console.log(errors);const tick=async n=>{let a=await p.evaluate(n=>window.tick(n),n);console.log(a.state,a.s.toFixed(1),a.v.toFixed(1));return a}
const snap=name=>p.screenshot({path:'/tmp/'+name+'.jpg',quality:94})
const key=k=>p.keyboard.press(k),hold=k=>p.keyboard.down(k),release=k=>p.keyboard.up(k)
await snap('start')
await hold('w');await key('h');await key('m');assert((await tick(2)).muted);await key('m')
await key('p');assert.equal((await tick(2)).elapsed.toFixed(1),'2.0');await key('p')
await hold('ArrowUp');await hold('ArrowRight')
assert((await tick(1.4)).cool>0);await release('ArrowRight')
await hold('Space');assert.equal((await tick(1)).v,0);await release('Space')
await tick(5)
await snap('turn')
assert((await tick(12)).v<19)
await snap('bridge')
for(let i=0;i<12;i++){
 let a=await tick(10)
 if(a.s>1450){assert.equal(a.state,'play');break}
}
await release('ArrowUp')
await hold('s');await tick(7.6);await release('s')
await hold('Space')
await tick(1.25);await snap('exit')
await tick(2);await release('Space')
await snap('done')
assert(await p.locator('#fare').innerText())
await p.click('#resume');assert.equal((await tick(0)).s,0)
await p.close();p=await b.newPage();p.on('pageerror',e=>errors.push(e.message))
await p.goto(new URL('./Bogaz-Taksi.html',import.meta.url).href);console.log(await p.evaluate(()=>typeof window.tick),errors)
await p.waitForTimeout(550)
await hold('ArrowUp')
await p.waitForTimeout(2200)
await release('ArrowUp')
let speed=Number(await p.locator('#velocity').innerText())
console.log('Real time km/h',speed)
assert(speed>5)
await key('h')
await hold('Space')
await p.waitForTimeout(1700)
assert.equal(await p.locator('#velocity').innerText(),'0')
assert.deepEqual(errors,[])
}finally{await b.close()}
