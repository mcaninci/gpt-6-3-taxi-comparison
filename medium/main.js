import * as T from 'three'
import {scene,camera,car,road,angle,end,animate,walk,person,brake} from './world.js'
const $=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.append(renderer.domElement)
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.55,1900/innerWidth))
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
resize();onresize=resize
const taxi=car(0xffc000,true), traffic=[]
for(let i=0;i<18;i++){
 let lane=[-4,0,4][i%3],start=([23,68,42][i%3])+Math.floor(i/3)*202+(i*13%27)
 traffic.push({lane,start,s:start,v:[22,16,12][i%3],model:car([0x952833,0xb8becd,0x293457,0x255465,0xe1dedd,0x35273b,0x6d7690][i%7])})
}
let ctx,master,motor,volume,muted=false
function audio(){
 if(!ctx){
 ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination)
 volume=ctx.createGain();volume.gain.value=0;volume.connect(master)
 motor=[1,2.01,3.98].map((n,i)=>{let osc=ctx.createOscillator();osc.type=i?'sine':'triangle';osc.connect(volume);osc.start();return {osc,n}})
 }
 if(ctx.state==='suspended')ctx.resume()
 master.gain.setTargetAtTime(muted||state==='paused'?0:.36,ctx.currentTime,.025)
}
function beep(freqs,length,type='sawtooth'){
 if(!ctx)return
 let t=ctx.currentTime
 for(let f of freqs){let o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;o.connect(g);g.connect(master);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.23,t+.014);g.gain.setTargetAtTime(.0001,t+length,.04);o.start();o.stop(t+length+.3)}
}
let state,s,x,v,lateral,elapsed,t,exitTime,cool,heading,started,stopped,keys=new Set()
let bars=Array.from({length:20},()=>$('bars').appendChild(document.createElement('i')))
function reset(){
 s=x=v=lateral=elapsed=t=exitTime=cool=heading=stopped=0;started=false;state='play'
 traffic.forEach(a=>a.s=a.start);person.visible=false;$('passenger').textContent='Yolcu araçta';$('veil').hidden=true;keys.clear();draw(1)
}
const clock=n=>[Math.floor(n/60),Math.floor(n%60)].map(i=>String(i).padStart(2,'0')).join(':')
function modal(win){
 $('veil').hidden=false;$('headline').textContent=win?'Yolculuk tamamlandı':'Mola'
 $('details').innerHTML=win?'Ortaköy → Üsküdar Sahil<br>1,45 km · '+clock(elapsed)+' · Kazanılan ücret':'W / ↑ Gaz &nbsp; S / ↓ Fren ve geri<br>A D / ← → Direksiyon<br>Boşluk El freni · H Korna · M Ses'
 $('fare').textContent=win?'₺'+(112+Math.min(60,elapsed)*.45).toFixed(2).replace('.',','):''
 $('resume').textContent=win?'Yeniden oyna':'Devam et'
}
function pause(){
 if(state==='play'){state='paused';keys.clear();modal(false)}
 else if(state==='paused'){state='play';$('veil').hidden=true}
 if(ctx)audio()
}
$('pause').onclick=pause
$('resume').onclick=()=>{if(state==='done')reset();else pause();audio()}
$('sound').onclick=()=>{muted=!muted;$('wave').setAttribute('d',muted?'M16 9l6 6M16 15l6-6':'M16 8q4 4 0 8M19 5q7 7 0 14');audio()}
onkeydown=e=>{
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 audio()
 if(['Escape','KeyP'].includes(e.code))pause()
 if(e.code==='KeyM')$('sound').click()
 if(state==='done'&&e.code==='KeyR')reset()
 if(state!=='play')return
 if(e.code==='KeyH')beep([393,491],.24)
 keys.add(e.code)
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();if(state==='play'&&started)pause()}
const down=(...codes)=>codes.some(c=>keys.has(c))
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-dt*k))
function hit(){
 if(cool<=0){beep([57,79,101],.09,'triangle');cool=.45}
}
function step(dt){
 t+=dt
 if(state==='exit'){
 exitTime+=dt
 person.position.x=taxi.position.x+(x>2?-1:1)*(1.14+exitTime*1.9)
 person.rotation.y=x>2?-Math.PI/2:Math.PI/2;walk(exitTime);person.position.y=Math.abs(Math.sin(exitTime*9))*.08
 if(exitTime>1.6){state='done';modal(true);beep([523,659,784],.32,'sine')}
 return
 }
 let gas=down('KeyW','ArrowUp'),back=down('KeyS','ArrowDown'),hand=down('Space')
 if(gas||back)started=true
 if(started)elapsed+=dt
 cool-=dt
 let steer=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'))
 if(hand||(!gas&&!back))v=Math.sign(v)*Math.max(0,Math.abs(v)-dt*(hand?17:1.65+.0016*v*v))
 else if(back)v=Math.max(-7,v-dt*(v>0?11:4))
 else v=Math.min(46,v+dt*(v<0?10:7.4-.0029*v*v))
 lateral=damp(lateral,steer*Math.sign(v)*Math.min(8,Math.abs(v)*.43),hand?2.7:6.5,dt)
 x+=lateral*dt
 if(Math.abs(x)>5.45){x=Math.sign(x)*5.45;lateral=-lateral*.4;if(cool<=0)v*=.67;hit()}
 s+=v*dt*Math.cos(angle(s))
 if(s<0||s>end+55){s=T.MathUtils.clamp(s,0,end+55);v=0;hit()}
 for(let a of traffic){
 let advance=a.v*dt
 if(a.s<s-4.65&&Math.abs(a.lane-x)<2.1)advance=Math.min(advance,Math.max(0,s-7-a.s))
 for(let other of traffic)if(other.lane===a.lane&&other.s>a.s)advance=Math.min(advance,Math.max(0,other.s-a.s-7))
 a.s+=advance
 if(a.s>1580)a.s=-80
 let dz=a.s-s
 if(Math.abs(a.lane-x)<1.98&&Math.abs(dz)<4.65){
 if(Math.abs(dz)<4.21&&lateral*(a.lane-x)>0){
 x=a.lane+Math.sign(x-a.lane)*2;lateral*=-.3;v*=.87;hit();continue
 }
 hit()
 if(dz>0){s=a.s-4.68;v=Math.min(v,a.v*.56)}
 else{a.s=s-5;v=Math.max(0,v)}
 }
 }
 stopped=Math.abs(s-end)<=12&&!gas&&Math.abs(v)<.32?stopped+dt:0
 if(stopped>.38){state='exit';v=lateral=0;person.visible=true;person.position.copy(taxi.position);person.position.z+=.8;$('passenger').textContent='Yolcu indi';keys.clear()}
}
const target=new T.Vector3()
function draw(dt){
 const speed=Math.abs(v)*3.6
 taxi.position.set(road(s)+x,0,-s)
 taxi.rotation.y=damp(taxi.rotation.y,angle(s)-lateral*.031,12,dt)
 taxi.children[0].rotation.z=damp(taxi.children[0].rotation.z,lateral*.005,7,dt)
 brake(down('Space','KeyS','ArrowDown')||state==='exit')
 for(let a of traffic){a.model.position.set(road(a.s)+a.lane,0,-a.s);a.model.rotation.y=angle(a.s);a.model.visible=a.s>s-14&&a.s<s+405}
 heading=damp(heading,angle(s+1.5),6,dt)
 let dist=7.15+speed*.007
 target.set(taxi.position.x+Math.sin(heading)*dist-lateral*.086,3.04+speed*.002,-s+Math.cos(heading)*dist)
 camera.position.lerp(target,1-Math.exp(-dt*20))
 camera.position.z=target.z
 camera.rotation.order='YXZ';camera.rotation.set(-.155,heading-lateral*.008,0)
 camera.fov=55+speed*.042;camera.updateProjectionMatrix()
 animate(t)
 $('velocity').textContent=Math.round(speed);bars.forEach((b,i)=>b.className=i<=speed/8.6?'lit':'')
 let rem=state==="exit"||state==="done"?0:Math.abs(end-s)
 $('progress').style.width=(rem===0?100:Math.min(100,s/end*100))+'%'
 $('distance').textContent=rem>=1000?(rem/1000).toFixed(2).replace('.',',')+' km':Math.ceil(rem)+' m'
 $('timer').textContent=clock(elapsed)
 $('notice').textContent=state==='play'?(s>end+12?'Hedefi geçtin  •  S ile geri git':rem<=12?'Hedefte dur  •  Boşluk':rem<145?'Yavaşla  •  '+Math.ceil(rem)+' m':cool>0?'Çarpışma':''):''
 if(ctx){
 volume.gain.setTargetAtTime(state==='play'?.039+speed*.00029:0,ctx.currentTime,.055)
 motor.forEach(({osc,n})=>osc.frequency.setTargetAtTime(n*(35+speed*.49+(speed%39)*1.15),ctx.currentTime,.085))
 }
 renderer.render(scene,camera)
}
reset()
let last=performance.now()
function loop(now){
 let dt=Math.min(.1,(now-last)/1000);last=now
 if(state==='play'||state==='exit'){
 let n=Math.ceil(dt*100)
 for(let i=0;i<n&&state!=='done';i++)step(dt/n)
 draw(dt)
 }
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
