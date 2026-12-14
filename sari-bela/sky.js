import { scene, T, V, C, add, rand } from './common.js'
export const sun = V(0.398, 0.155, -1).normalize()
export const key = new T.DirectionalLight(0xffc38a, 3.05)
const noise = `
float hash(vec2 v){
 vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float n(vec2 p){
 vec2 a=floor(p), f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
 float a=.5,v=0.;
 for(int i=0;i<7;i++){v+=a*n(p);a*=.52;p=mat2(1.87,.72,-.72,1.87)*p;}
 return v;
}`
export function setupSky(renderer) {
  const dome = new T.Scene(),
    rt = new T.WebGLCubeRenderTarget(1024, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      colorSpace: T.SRGBColorSpace,
    })
  const cam = new T.CubeCamera(0.1, 5, rt)
  add(
    dome,
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { sun: { value: sun } },
      vertexShader: `
 varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform vec3 sun;
 ${noise}
 void main(){
 vec3 d=normalize(dir);float h=max(d.y,0.);float r=length(d-sun);
 vec3 c=mix(vec3(1.,.72,.49),vec3(1.,.54,.43),smoothstep(.01,.17,h));
 c=mix(c,vec3(.48,.43,.64),smoothstep(.11,.41,h));
 c=mix(c,vec3(.11,.27,.52),smoothstep(.32,.76,h));
 c=mix(c,vec3(.97,.59,.48),.52*exp(-h*4.0));
 vec2 uv=d.xz/(h+.055);uv*=vec2(1.8,3.6);
 float f=fbm(uv*1.5+2.)*.67+.33*fbm(uv*vec2(.48,.83));
 float layer=smoothstep(.475,.61,f)*smoothstep(.01,.12,h);
 vec3 cloud=mix(vec3(1.,.71,.54),vec3(.49,.33,.48),smoothstep(.47,.71,f+.21*h));
 c=mix(c,cloud,layer*.82);
 c+=vec3(1.,.44,.12)*.16*smoothstep(.48,.55,f)*(1.-smoothstep(.56,.6,f));
 c=mix(c,vec3(1.,.84,.50),.9*exp(-r*4.));
 c+=vec3(.45,.31,.13)*exp(-r*12.)+vec3(.42,.4,.24)*exp(-r*37.);
 c=mix(c,vec3(1.,1.,.91),1.-smoothstep(.030,.032,r));
 c+=vec3(hash(gl_FragCoord.xy)-.5)/255.;
 if(d.y<0.) c=mix(c,vec3(.085,.10,.17),smoothstep(0.,.06,-d.y));
 gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  cam.update(renderer, dome)
  scene.background = rt.texture
  scene.environment = rt.texture
  scene.environmentIntensity = 0.55
  scene.fog = new T.Fog(0xf3aa89, 5, 1250)
  scene.add(new T.HemisphereLight(0xfff1ff, 0x9786b4, 1.52), key, key.target)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 240 })
  key.shadow.normalBias = 0.028
  key.shadow.bias = -0.00032
  return rt.texture
}
export function sea() {
  const mat = new T.ShaderMaterial({
    uniforms: { sun: { value: sun }, t: { value: 0 } },
    vertexShader: `
 varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader: `varying vec3 v;uniform vec3 sun;uniform float t;
 ${noise}
 void main(){
 vec3 d=normalize(v-cameraPosition);float dist=length(v-cameraPosition);
 vec2 uv=v.xz;float wave=n(uv*vec2(1.,4.)*.55+vec2(t*.12,-t*.49))*.52+n(uv*vec2(.38,2.)+t*.27)*.33+.15*n(uv*.26-t*.25);
 float r=abs(d.x-sun.x+(wave-.5)*.42);
 vec3 c=mix(vec3(.12,.29,.42),vec3(.53,.54,.66),wave);
 c=mix(c,vec3(1.,.57,.41),clamp(.68-d.y*-.7-abs(d.x-sun.x)*.85,0.,.65));
 c+=vec3(1.,.60,.34)*exp(-r*9.)*(.37+smoothstep(.52,.7,wave)*1.5);
 c+=vec3(.48,.4,.23)*exp(-r*24.)*step(.48,wave);
 c=mix(c,vec3(.96,.66,.52),smoothstep(180.,1150.,dist));
 gl_FragColor=vec4(c,1.);
 }`,
  })
  const water = add(scene, new T.PlaneGeometry(4200, 4600), mat, 0, 0, -810)
  water.rotation.x = -Math.PI / 2
  return water
}
