import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
export const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.09,2450)
export const end=1450
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t)
export const road=s=>54*smooth(s/182)-87*smooth((s-1090)/265)
export const angle=s=>-Math.atan((road(s+1)-road(s-1))/2)
let seed=490
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const pick=a=>a[Math.floor(rand()*a.length)]
export function group(parent=scene,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
const unit=new T.BoxGeometry(), mats=new Map()
function mesh(g,geo,m,x,y,z){
 if(!m.isMaterial){if(!mats.has(m))mats.set(m,new T.MeshStandardMaterial({color:m,roughness:.65}));m=mats.get(m)}
 const a=new T.Mesh(geo,m);a.position.set(x,y,z);g.add(a);return a
}
export function box(g,m,x,y,z,w,h,d){let a=mesh(g,unit,m,x,y,z);a.scale.set(w,h,d);return a}
const tube=(g,m,x,y,z,r,h,t=r,n=12)=>mesh(g,new T.CylinderGeometry(t,r,h,n),m,x,y,z)
function oval(g,m,x,y,z,w,h,d){let a=mesh(g,new T.SphereGeometry(1,12,8),m,x,y,z);a.scale.set(w,h,d);return a}
function beam(g,m,a,b,r){let p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p),o=tube(g,m,...p.lerp(q,.5).toArray(),r,v.length(),r,8);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o}
const flat=color=>new T.MeshBasicMaterial({color})
const lit=flat(0xffe6ad),red=flat(0xff3020),dark=0x171626,steel=0x454358
function batch(g){
 let bins=new Map()
 g.updateWorldMatrix(true,true)
 let inv=g.matrixWorld.clone().invert()
 g.traverse(a=>{
 if(!a.isMesh)return
 let m=a.material,k=mats.get(m.color?.getHex())===m?'solid':m
 if(!bins.has(k))bins.set(k,[])
 let geo=a.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,a.matrixWorld))
 if(k==='solid'){let c=new Float32Array(geo.attributes.position.count*3);for(let i=0;i<c.length;i+=3)m.color.toArray(c,i);geo.setAttribute('color',new T.BufferAttribute(c,3))}
 bins.get(k).push(geo)
 })
 g.clear()
 for(let [m,arr] of bins)mesh(g,mergeGeometries(arr),m==='solid'?new T.MeshStandardMaterial({vertexColors:true}):m,0,0,0)
 return g
}
function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function label(g,x,y,z,w,h,draw){return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(768,Math.round(768*h/w),draw)}),x,y,z)}
scene.fog=new T.FogExp2(0xffb197,.00155)
scene.add(new T.HemisphereLight(0xffeeff,0xb59ec4,1.65))
let sun=new T.DirectionalLight(0xffc078,3.1);sun.position.set(70,37,-100);scene.add(sun)
let env=texture(1024,512,(c,w,h)=>{
 let grad=c.createLinearGradient(0,0,0,h)
 for(let [p,col] of [[0,'#45558b'],[.33,'#b4b0de'],[.46,'#ffb480'],[.49,'#fff0be'],[.5,'#553951'],[.57,'#262036'],[1,'#746476']])grad.addColorStop(p,col)
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 for(let i=0;i<125;i++){c.fillStyle=pick(['#392b46','#62455b','#483552']);c.fillRect(rand()*w,245-rand()*35,rand()*23,53)}
 c.fillStyle='#fff4c1';c.fillRect(140,135,48,93)
});env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
const noise=`
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.5+noise(p*2.1)*.26+noise(p*4.3)*.15+noise(p*8.6)*.09;}
`
const time={value:0}
function surface(geo,frag){
 return mesh(scene,geo,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time},vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`varying vec3 wp;uniform float time;
 ${noise}
 void main(){vec3 v=normalize(wp-cameraPosition);vec3 light=normalize(vec3(.61,.136,-1.));${frag}
 gl_FragColor=vec4(col,1.);}`}),0,0,0)
}
const sky=surface(new T.SphereGeometry(1880,48,32),`
 float h=max(v.y,0.);float d=length(v-light);
 vec3 col=mix(vec3(1.,.57,.36),vec3(.94,.43,.49),smoothstep(.01,.24,h));
 col=mix(col,vec3(.21,.23,.51),smoothstep(.13,.64,h));
 vec2 p=v.xz/(h+.055)*vec2(1.1,3.2);
 float n=fb(p+fb(p*.58)*1.7);
 float clouds=smoothstep(.49,.76,n)*smoothstep(0.,.14,h);
 col=mix(col,mix(vec3(1.,.66,.53),vec3(.51,.32,.53),smoothstep(.55,.8,n)),clouds*.75);
 col+=vec3(.35,.33,.12)*exp(-d*4.)+vec3(.3,.38,.24)*exp(-d*13.);
 col=mix(col,vec3(1.,1.,.86),1.-smoothstep(.042,.044,d));
 col+=.009*(hash(gl_FragCoord.xy)-.5);`)
sky.material.depthWrite=false;sky.renderOrder=-99
const sea=surface(new T.PlaneGeometry(3300,3400),`
 vec2 p=wp.xz*vec2(.7,4.);float f=fb(p+vec2(time*.55,time));
 float a=abs(v.x-light.x+(f-.5)*.24);
 vec3 col=mix(vec3(.09,.18,.34),vec3(.97,.52,.53),clamp(f*1.35+v.y,0.,1.));
 col+=vec3(.55,.31,.1)*exp(-a*9.)+vec3(.95,.9,.65)*smoothstep(.47,.67,f)*exp(-a*14.);
 col=mix(col,vec3(1.,.64,.52),smoothstep(150.,850.,length(wp-cameraPosition)));`)
sea.rotation.x=-Math.PI/2;sea.position.set(0,-3.6,-700)
function strip(offset,width){
 let geo=new T.PlaneGeometry(width,1650,1,825),p=geo.attributes.position
 for(let i=0;i<p.count;i++){let s=p.getY(i)+745;p.setXYZ(i,p.getX(i)+road(s)+offset,s,0)}
 geo.computeBoundingSphere();return geo
}
let shader=Reflector.ReflectorShader
const asphalt=new Reflector(strip(0,13.6),{textureWidth:768,textureHeight:432,multisample:0,shader:{...shader,vertexShader:shader.vertexShader.replace('void main()', 'varying vec2 xy;void main()').replace('vUv =','xy=position.xy;vUv ='),fragmentShader:`
 uniform sampler2D tDiffuse;varying vec4 vUv;varying vec2 xy;
 ${noise}
 void main(){
 float g=noise(xy*115.);float f=fb(xy*vec2(3.,.78));float wet=fb(xy*vec2(.61,.16));
 vec2 uv=vUv.xy/vUv.w;
 vec2 jitter=vec2(g-.5,f-.5)*vec2(.018,.19);
 vec3 ref=texture2D(tDiffuse,uv+jitter).rgb;
 ref=(ref+texture2D(tDiffuse,uv-jitter*.6).rgb+texture2D(tDiffuse,uv+jitter*.35).rgb)/3.;
 vec3 col=vec3(.041,.037,.059)*(.46+g*.56+f*.5)+ref*(.07+smoothstep(.28,.83,wet)*.32)*(.45+g);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`}})
asphalt.rotation.x=-Math.PI/2;scene.add(asphalt)
const paint=flat(0xffe5c8),gold=flat(0xffb435),concrete=0x948898
function plank(g,m,s,x,y,w,h,d){
 let a=box(g,m,road(s)+x,y,-s,w,h,d);a.rotation.y=angle(s);a.scale.z/=Math.cos(a.rotation.y);return a
}
for(let s0=-60;s0<1540;s0+=100){
 let g=group()
 for(let s=s0;s<s0+100;s+=5){
 for(let side of [-1,1]){
 plank(g,paint,s,side*6.13,.012,.14,.018,5.04)
 if(s%10===0)plank(g,paint,s,side*2,.013,.15,.019,4.5)
 plank(g,concrete,s,side*6.77,.14,.58,.3,5.12)
 for(let h of [.47,.76])plank(g,steel,s,side*6.7,h,.17,.13,5.08)
 plank(g,steel,s,side*6.7,.52,.13,.86,.15)
 plank(g,side===1?red:lit,s,side*6.59,.72,.12,.12,.12)
 if(s%40===0){
 let x=road(s)+side*7
 tube(g,steel,x,4.4,-s,.109,8.8,.064)
 beam(g,steel,[x,8.8,-s],[x-side*2,9.5,-s],.066)
 box(g,lit,x-side*2,9.48,-s,1,.11,.32)
 }
 }
 plank(g,steel,s,0,-.6,14.4,1.17,5.23)
 }
 batch(g)
}
function sign(s,top,bottom){
 let g=group(scene,road(s),0,-s);g.rotation.y=angle(s)
 for(let side of [-1,1])tube(g,steel,side*7,3.8,0,.13,7.6)
 box(g,steel,0,7,0,14,.28,.29)
 label(g,0,6.65,.2,9,2.6,(c,w,h)=>{
 c.fillStyle='#00634e';c.fillRect(0,0,w,h);c.strokeStyle=c.fillStyle='white';c.lineWidth=6;c.beginPath();c.roundRect(6,6,w-12,h-12,15);c.stroke()
 c.textAlign='center';c.font='bold 53px Arial';c.fillText(top,w/2,92,610);c.fillText(bottom,w/2,162,580)
 for(let x of [65,w-65]){c.beginPath();c.lineWidth=12;c.moveTo(x,161);c.lineTo(x,66);c.moveTo(x-27,95);c.lineTo(x,63);c.lineTo(x+27,95);c.stroke()}
 })
}
sign(37,'15 Temmuz Şehitler','Köprüsü');sign(185,'Boğaziçi','Anadolu Yakası');sign(960,'Anadolu Yakası','Üsküdar');sign(1280,'Üsküdar','Sahil')
const bridge=group(),ivory=0xcdadac
for(let s of [217,1027]){
 for(let k of [-1,1]){
 let x=54+k*13
 box(bridge,ivory,x,30,-s,3,76,5)
 box(bridge,steel,x,32,-s+2.52,1.6,70,.1)
 box(bridge,lit,x-k*1.28,34,-s+2.57,.085,67,.08)
 box(bridge,red,x,68.35,-s,.48,.55,.48)
 box(bridge,concrete,x,-2,-s,6,6,10)
 }
 for(let h of [50,64,-1])box(bridge,ivory,54,h,-s,26,2.6,3)
}
for(let k of [-1,1]){
 let prev
 for(let s=81;s<=1163;s+=4){
 let h=s<217?3+(s-81)*65/136:s>1027?68-(s-1027)*65/136:7+61*((s-622)/405)**2
 let x=54+k*11.5+(s<217?(road(81)-54)*(217-s)/136:s>1027?(road(1163)-54)*(s-1027)/136:0)
 let point=[x,h,-s]
 if(prev)beam(bridge,steel,prev,point,.28)
 if((s-217)%12===0){
 beam(bridge,concrete,point,[road(s)+k*7.35,-.65,-s],.081)
 oval(bridge,lit,x,h+.25,-s,.19,.19,.19)
 }
 prev=point
 }
}
batch(bridge)
const windowTex=texture(256,256,(c,w,h)=>{
 c.fillStyle='#c5abba';c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32){c.fillStyle=pick(['#473c59','#644969','#795669','#ffcc81','#443952']);c.fillRect(x+5,y+6,20,18)}
})
const homes=[0x967887,0xecc1a4,0x706179,0xffdebd,0xbb8490].map(color=>new T.MeshStandardMaterial({map:windowTex,color}))
for(let i=0;i<10;i++){
 let g=group()
 for(let j=0;j<145;j++){
 let s=rand()*1850-170,side=pick([-1,1]),dist=side===1?335+rand()*390:145+rand()*440
 let x=side*dist+50
 if(i<3){s=i===0?rand()*140-40:1090+rand()*600;x=road(s)+(i===2?1:-1)*(28+rand()*185)}
 let h=8+rand()*27+(Math.sin(s*.021)+1)*dist*.035
 if(i>2&&rand()<.09)h*=2.3
 let home=pick(homes)
 if(i===0){x-=60;h*=.59}
 if(i===1&&s>1330)x-=190
 box(g,home,x,h*.5-5,-s,10+rand()*17,h,16)
 }
 batch(g)
}
function mosque(x,s,size){
 let g=group(scene,x,0,-s);g.scale.setScalar(size)
 let stone=0xebc5ae,roof=0x514965
 box(g,stone,0,4,0,18,12,17)
 for(let h of [.65,4.95,9.55,10]){
 box(g,0xb78d83,0,h,0,18.64,.31,17.64)
 box(g,stone,0,h+.17,0,18.79,.12,17.8)
 }
 for(let n=-4;n<=4;n++){
 box(g,0xe2a78d,n*2,5,8.56,.27,10,.31)
 box(g,stone,n*2,5,8.71,.17,10,.2)
 if(n===4)continue
 for(let y of [2.5,7]){
 let mat=n%3===0?lit:steel
 box(g,roof,2*n+1,y,8.56,1.23,2.52,.13)
 oval(g,roof,2*n+1,y+1.25,8.56,.62,.68,.08)
 box(g,mat,2*n+1,y,8.65,.94,2.28,.06)
 oval(g,mat,2*n+1,y+1.1,8.65,.47,.54,.05)
 box(g,stone,2*n+1,y,8.7,.082,2.52,.08)
 box(g,stone,2*n+1,y+.45,8.7,1.14,.1,.08)
 }
 }
 for(let n=-1;n<=1;n++){
 box(g,stone,6*n,7.5,7.6,5.6,5,5.2)
 oval(g,roof,6*n,10,7.6,2.84,2.45,2.84)
 for(let j=-1;j<=1;j++){
 box(g,steel,6*n+j*1.47,7.7,10.22,.92,2.12,.1)
 oval(g,steel,6*n+j*1.47,8.74,10.22,.46,.51,.08)
 box(g,lit,6*n+j*1.47,7.7,10.29,.56,1.87,.09)
 }
 box(g,0xb48d90,6*n,9.96,7.6,5.98,.32,5.76)
 box(g,stone,6*n,5,7.6,5.6,10,5.15)
 }
 for(let y of [11,12.65])tube(g,roof,0,y,0,8.17,.23,8.17,28)
 tube(g,stone,0,11,0,8,4,8,24);oval(g,roof,0,13,0,8.1,6.5,8.1)
 tube(g,gold,0,20,0,.24,2,0)
 for(let k of [-1,1]){
 for(let j of [-1,1]){
 let u=k*9,v=j*9
 tube(g,stone,u,12,v,.8,26,.54);tube(g,roof,u,28,v,.76,6,0)
 for(let y of [17,22])tube(g,stone,u,y,v,.69,1,1.17)
 if(j<0)oval(g,roof,k*6,10,j*6,4,3,4)
 }
 for(let n=-3;n<=3;n++){box(g,lit,k*9.03,7,n*2,.1,3,.7);}
 }
 batch(g)
}
mosque(-16,82,.93);mosque(193,1225,2);mosque(-149,628,2);mosque(-11,1526,1.03)
for(let k of [-1,1]){
 let g=group()
 for(let s=-50;s<1610;s+=5){
 if(s>140&&s<1100||s<=140&&k===1||s>1340&&k===-1)continue
 box(g,concrete,road(s)+k*106,-2.5,-s,196,5.13,5.04)
 if(rand()<.6&&!(s>15&&s<85)){
 let x=road(s)+k*(10+rand()*7),h=2+rand()*4
 tube(g,0x493346,x,1.6,-s,.22,3.2)
 for(let i=0;i<3;i++)oval(g,pick([0x313c3a,0x45503c,0x292e39]),x+rand()*2-1,h+rand(),-s+rand()*2,1.8,h*.54,1.9)
 }
 }
 batch(g)
}
let garden=group()
for(let s=-12;s<126;s+=3){
 let x=road(s)-12
 box(garden,0x394335,x-5,.09,-s,14,.1,3.3)
 box(garden,0xaf9691,x+1,.35,-s,1.6,.52,3.24)
 box(garden,0x324634,x+1,.83,-s,1.49,.61,3.23)
 if(s%12===0){
 tube(garden,steel,x+2.2,1.67,-s,.078,3.4)
 oval(garden,lit,x+2.2,3.48,-s,.205,.29,.205)
 tube(garden,steel,x+2.2,3.79,-s,.32,.24,.02)
 }
 if(s%9===0 && s<45){
 tube(garden,0x514045,x-5,2,-s,.21,4)
 for(let j=0;j<7;j++)oval(garden,[0x443f3b,0x344634,0x4e5540][j%3],x-6+Math.cos(j)*1.44,4+Math.sin(j)*1.26,-s+j*.26,1.74,1.97,1.63)
 }
}
batch(garden)
const ferryPier=group()
for(let i=0;i<60;i++){
 let z=-1340-i*4
 box(ferryPier,steel,-42,-2,z,4,4,4)
 box(ferryPier,concrete,-42,.04,z,4,.15,4)
}
batch(ferryPier)
const boats=[]
for(let [x,s] of [[43,65],[128,290],[-38,525],[195,800],[10,965],[-77,1477]]){
 let g=group(scene,x,-3.55,-s);g.rotation.y=-.35
 box(g,dark,0,.45,0,24,1.5,6);box(g,paint,0,1.35,0,25,.48,6)
 for(let y of [2.2,3.8]){
 box(g,ivory,0,y,0,20,1.6,5)
 box(g,paint,0,y+.8,0,22,.2,5.6)
 for(let j=-9;j<=9;j++)box(g,j%4?dark:lit,j,y,0,.77,.83,5.1)
 }
 tube(g,gold,2,5.5,0,1,2);tube(g,dark,2,6.6,0,1,.55);tube(g,steel,-7,6,0,.08,5)
 boats.push(batch(g))
}
const birds=[]
for(let i=0;i<28;i++){
 let g=group(scene,rand()*90-22,8+rand()*22,-rand()*125-32)
 for(let k of [-1,1]){beam(g,dark,[0,0,0],[.58*k,.25,0],.053);beam(g,dark,[.58*k,.25,0],[k*1.1,.14,.1],.033)}
 birds.push(batch(g))
}
export function animate(t){
 sky.position.copy(camera.position);time.value=t
 boats.forEach((b,i)=>{b.position.y=-3.55+Math.sin(t+i)*.12;b.rotation.z=Math.sin(t+i)*.012})
 birds.forEach((b,i)=>{b.rotation.z=Math.sin(t*1.5+i)*.3;b.position.x+=Math.sin(t*.45+i)*.008})
}
const rubber=0x100e17,chrome=new T.MeshStandardMaterial({color:0xcfd2dd,metalness:.8,roughness:.2}),glass=new T.MeshStandardMaterial({color:0x312c49,metalness:.59,roughness:.13,envMapIntensity:1.48})
const shadow=new T.MeshBasicMaterial({map:texture(128,128,c=>{let q=c.createRadialGradient(64,64,10,64,64,64);q.addColorStop(0,'#070410');q.addColorStop(.57,'#090416cb');q.addColorStop(1,'#09041600');c.fillStyle=q;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false})
function shell(g,m,sections){
 let pts=[],idx=[]
 sections.forEach(([y,w,f,b,r],j)=>{
 let ring=[[-w+r,f],[w-r,f],[w-.055,f+r*.32],[w,f+r],[w,b-r],[w-.055,b-r*.32],[w-r,b],[-w+r,b],[-w+.055,b-r*.32],[-w,b-r],[-w,f+r],[-w+.055,f+r*.32]]
 ring.forEach(([x,z],i)=>{
 pts.push(x,y,z)
 let a=j*12+i,k=j*12+(i+1)%12
 if(j)idx.push(a-12,a,k,k,k-12,a-12)
 if(j===sections.length-1&&i>0&&i<11)idx.push(j*12,k,a)
 })
 })
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(pts.length*2/3),2));geo.setIndex(idx);geo.computeVertexNormals();mesh(g,geo,m,0,0,0)
}
const brakes=flat(0xff4936)
export function car(color,taxi=false){
 let root=group(),g=group(root)
 const m=new T.MeshPhysicalMaterial({color,metalness:.23,roughness:.24,clearcoat:1,clearcoatRoughness:.15})
 shell(g,m,[[.22,.82,-2.14,2.09,.29],[.34,.94,-2.29,2.25,.29],[.58,.985,-2.32,2.29,.29],[.81,.965,-2.26,2.24,.24],[.94,.925,-2.13,2.15,.22],[.995,.89,-1.32,1.56,.17]])
 shell(g,glass,[[.97,.9,-1.38,1.64,.16],[1.43,.735,-.58,.96,.18],[1.48,.71,-.48,.85,.19]])
 shell(g,m,[[1.435,.741,-.56,.96,.15],[1.5,.71,-.48,.88,.17],[1.526,.58,-.39,.76,.15]])
 for(let k of [-1,1]){
 for(let z of [-1.45,1.43]){
 for(let [mat,r,x,w] of [[rubber,.35,.894,.225],[chrome,.228,1.01,.02],[dark,.18,1.024,.02],[chrome,.08,1.043,.02]])tube(g,mat,k*x,.35,z,r,w,r,24).rotation.z=Math.PI/2
 for(let i=0;i<5;i++)box(g,chrome,k*1.04,.35,z,.018,.37,.029).rotation.x=i*.628
 }
 beam(g,m,[k*.855,.967,1.57],[k*.67,1.46,.885],.075)
 beam(g,m,[k*.855,.967,-1.31],[k*.68,1.45,-.5],.046)
 beam(g,dark,[k*.89,.98,.16],[k*.73,1.44,.16],.054)
 box(g,steel,k*.966,.39,0,.023,.061,2.18)
 for(let z of [-.08,.91])box(g,chrome,k*.959,.89,z,.036,.038,.21)
 box(g,dark,k*.96,1.05,-.84,.29,.06,.08)
 oval(g,m,k*1.06,1.095,-.83,.165,.082,.117)
 oval(g,glass,k*1.066,1.095,-.765,.138,.064,.065)
 box(g,0x650e1d,k*.65,.755,2.235,.51,.194,.095)
 for(let y of [.721,.791])box(g,taxi?brakes:red,k*.65,y,2.287,.449,.035,.015)
 box(g,red,k*.875,.753,2.291,.036,.102,.012)
 box(g,red,k*.76,.376,2.248,.186,.039,.04)
 box(g,lit,k*.647,.709,-2.29,.49,.138,.06)
 if(taxi){
 for(let i=0;i<24;i++)box(g,0x112863,k*.986,.66+i%2*.08,i*.08-.94,.01,.078,.079)
 for(let i=0;i<8;i++)box(g,0x132559,k*(.456+i*.059),.545+i%2*.06,2.297,.058,.058,.012)
 }
 }
 box(g,dark,0,.32,2.251,1.56,.095,.064)
 box(g,chrome,0,.851,2.247,1.45,.026,.034)
 box(g,dark,0,.55,2.294,.62,.184,.027)
 box(g,dark,0,.54,-2.32,1,.31,.02)
 oval(g,chrome,0,.77,2.269,.077,.046,.022)
 box(g,m,0,.948,2.136,1.62,.034,.105)
 box(g,taxi?brakes:red,0,1.055,1.523,.47,.027,.035)
 for(let k of [-1,1]){
 tube(g,chrome,k*.57,.233,2.18,.061,.19,.061,18).rotation.x=Math.PI/2
 tube(g,rubber,k*.57,.233,2.19,.046,.19,.046,18).rotation.x=Math.PI/2
 }
 if(taxi){
 box(g,dark,0,1.54,.2,.72,.043,.267)
 box(g,gold,0,1.64,.2,.635,.199,.21)
 label(g,0,1.64,.309,.62,.186,(c,w,h)=>{c.fillStyle='#ffd233';c.fillRect(0,0,w,h);c.fillStyle='black';c.textAlign='center';c.font='1000 205px Arial';c.fillText('TAKSİ',w/2,h-20)})
 label(g,0,.55,2.311,.57,.146,(c,w,h)=>{c.fillStyle='white';c.fillRect(0,0,w,h);c.fillStyle='#162ca8';c.fillRect(0,0,75,h);c.fillStyle='white';c.font='bold 41px Arial';c.fillText('TR',9,h-17);c.fillStyle='#101020';c.font='bold 147px Arial';c.fillText('34 TKS 34',92,h-40,660)})
 for(let i=0;i<7;i++)box(g,steel,0,1.04+i*.05,1.547-i*.074,1.28,.007,.007)
 }
 batch(g)
 mesh(root,new T.PlaneGeometry(3.55,7),shadow,0,.032,0).rotation.x=-Math.PI/2
 return root
}
export function brake(active){brakes.color.set(active?0xffb39d:0xff3421)}
const zone=group(scene,road(end),.04,-end)
for(let k of [-1,1]){box(zone,gold,k*6,0,0,.22,.025,24);box(zone,gold,0,0,k*12,12,.025,.25)}
for(let i=-10;i<=10;i+=5)for(let k of [-1,1])box(zone,gold,k*.8,0,i,.21,.02,2).rotation.y=k*.94
let pin=group(zone,0,4,0)
mesh(pin,new T.TorusGeometry(.74,.24,12,36),gold,0,0,0)
tube(pin,gold,0,-1,0,0,1.2,.62)
export const person=group()
oval(person,0xc08765,0,1.56,0,.146,.185,.16);oval(person,dark,0,1.66,0,.157,.125,.17)
tube(person,0x297d81,0,1.07,0,.19,.66,.24)
for(let k of [-1,1]){tube(person,dark,k*.106,.45,0,.088,.86);tube(person,0x297d81,k*.24,1.1,0,.065,.55)}
const legs=person.children.filter(o=>o.position.y===.45)
for(let leg of legs)box(leg,rubber,0,-.37,.04,.18,.16,.31)
export function walk(t){
 legs.forEach((o,i)=>o.rotation.x=Math.sin(t*9+i*Math.PI)*.44)
}
person.visible=false
