import {makeOrbit,lightStudio} from './orbit'
import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

type Point=[number,number,number]
const pi=Math.PI
const cream='#ffedc8',plastic='#ff5829',ink='#14352f',rubber='#285248',brass='#ffb134'
function finish(color:string){
 return new T.MeshStandardMaterial({color,roughness:.35})
}
function add(parent:T.Object3D,shape:T.BufferGeometry,color:string|T.Material,x:number,y:number,z:number){
 const m=new T.Mesh(shape,typeof color==='string'?finish(color):color)
 m.position.set(x,y,z)
 m.castShadow=m.receiveShadow=true
 parent.add(m)
 return m
}
function box(p:T.Object3D,size:Point,r:number,c:string,pos:Point){
 return add(p,new RoundedBoxGeometry(...size,5,r),c,...pos)
}
// Independent face and edge radii give the case and inset glass a soft lip.
function panel(p:T.Object3D,w:number,h:number,d:number,r:number,b:number,color:string|T.Material,pos:Point){
 const x=w/2-b,y=h/2-b,k=r-b,s=new T.Shape()
 s.moveTo(-x+k,-y);s.lineTo(x-k,-y);s.absarc(x-k,-y+k,k,-pi/2,0,false)
 s.lineTo(x,y-k);s.absarc(x-k,y-k,k,0,pi/2,false)
 s.lineTo(-x+k,y);s.absarc(-x+k,y-k,k,pi/2,pi,false)
 s.lineTo(-x,-y+k);s.absarc(-x+k,-y+k,k,pi,pi*1.5,false)
 const geo=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelSegments:5,bevelThickness:b,bevelSize:b,curveSegments:9})
 geo.translate(0,0,b-d/2)
 geo.deleteAttribute('normal')
 geo.deleteAttribute('uv')
 const smooth=mergeVertices(geo)
 smooth.computeVertexNormals()
 smooth.setAttribute('uv',new T.BufferAttribute(new Float32Array(smooth.attributes.position.count*2),2))
 geo.dispose()
 return add(p,smooth,color,...pos)
}
function disc(p:T.Object3D,r:number,d:number,c:string,pos:Point,axis:'x'|'y'|'z'='z'){
 const m=add(p,new T.CylinderGeometry(r,r,d,48),c,...pos)
 if(axis==='x')m.rotation.z=pi/2
 if(axis==='z')m.rotation.x=pi/2
 return m
}
function wire(p:T.Object3D,pts:Point[],r:number,c:string|T.Material){
 const path=new T.CatmullRomCurve3(pts.map(pt=>new T.Vector3(...pt)))
 add(p,new T.TubeGeometry(path,46,r,12,false),c,0,0,0)
 for(const pos of [pts[0],pts.at(-1)!])add(p,new T.SphereGeometry(r,12,10),c,...pos)
}
function glass(){
 // Curved CRT glass, phosphor rows and a moving specular reflection.
 return new T.ShaderMaterial({
  uniforms:{clock:{value:0},pointer:{value:new T.Vector2()}},
  vertexShader:`
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec2 vUv;
    uniform float clock;
    uniform vec2 pointer;
    void main(){
      vec2 p=vUv*2.-1.;
      vec3 normal=normalize(vec3(p*vec2(.48,.38),1.));
      vec3 ray=reflect(vec3(0.,0.,-1.),normal);
      float scan=sin((p.y+.035*dot(p,p))*155.+clock*.8);
      float edge=pow(1.-normal.z,2.)*4.;
      float streak=ray.y-.34*ray.x-.5+.1*sin(clock*.65)-.13*pointer.y+.05*pointer.x;
      float glow=.13*exp(-streak*streak*13.)+.16*exp(-streak*streak*320.);
      vec3 rgb=vec3(.008,.048,.034)+vec3(.32,.63,.52)*(glow+edge+.005*scan);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
 })
}
function makeTerminal(){
 const body=new T.Group()
 box(body,[3.34,2.62,1.88],.5,plastic,[0,0,0])
 panel(body,3.22,2.52,.37,.5,.14,'#da3d11',[0,0,.694])
 panel(body,3.19,2.5,.36,.49,.14,cream,[0,0,.79])
 panel(body,2.85,1.84,.17,.435,.075,'#c7ac83',[0,.15,.955])
 panel(body,2.8,1.796,.18,.42,.08,ink,[0,.15,.996])
 const display=glass()
 const screen=panel(body,2.63,1.62,.10,.35,.045,display,[0,.15,1.06])
 const uv=screen.geometry.attributes.uv,xyz=screen.geometry.attributes.position
 for(let i=0;i<uv.count;i++)uv.setXY(i,xyz.getX(i)/2.63+.5,xyz.getY(i)/1.62+.5)
 const face=new T.Group()
 face.position.set(0,.16,1.117)
 body.add(face)
 const bright=new T.MeshBasicMaterial({color:'#b7ffda'})
 const eyes=[-1,1].map(i=>{
  const eye=panel(face,.176,.38,.052,.088,.022,bright,[i*.52,.12,0])
  for(let j=0;j<3;j++){
   const dash=panel(face,.042,.10,.02,.018,.009,new T.MeshBasicMaterial({color:'#ffa078'}),[i*(.75+j*.094),-.105,0])
   dash.rotation.z=-.32
  }
  return eye
 })
 wire(face,[[-.214,-.112,0],[-.116,-.21,0],[0,-.238,0],[.116,-.21,0],[.214,-.112,0]],.038,bright)
 // Front speaker grille, raised keys and the three bars of the Relay mark.
 for(let i=0;i<8;i++)panel(body,.046,.164,.026,.023,.009,'#634933',[.52+i*.094,-.941,.972])
 for(let i=0;i<3;i++)panel(body,.072,.22-i*.044,.025,.024,.009,'#e64219',[-1.19+i*.11,-.92-i*.022,.972]).rotation.z=-.36
 for(const i of [-1,1]){
  box(body,[.65,.34,.94],.16,rubber,[i*.94,-1.32,.02])
  box(body,[.59,.1,.82],.048,ink,[i*.94,-1.45,.02])
  disc(body,.5,.19,ink,[i*1.66,.12,.02],'x')
  const ear=add(body,new T.SphereGeometry(.54,44,30),cream,i*1.8,.12,.02)
  ear.scale.x=.51
  disc(body,.31,.10,brass,[i*2.015,.12,.02],'x')
  disc(body,.23,.1,plastic,[i*2.034,.12,.02],'x')
 }
 for(const [x,c] of [[-.46,plastic],[-.18,brass],[.1,rubber]] as const){
  disc(body,.119,.04,'#b19d7d',[x,-.94,.975])
  panel(body,.198,.198,.108,.098,.04,c,[x,-.94,1.026])
 }
 // The headband and mic are curved solid tubes, attached to the ear cups.
 wire(body,[[-1.8,.24,0],[-1.77,1.03,0],[-1.39,1.53,0],[-.76,1.75,0],[0,1.79,0],[.76,1.75,0],[1.39,1.53,0],[1.77,1.03,0],[1.8,.24,0]],.085,rubber)
 wire(body,[[-1.12,1.655,0],[-.64,1.77,0],[0,1.805,0],[.64,1.77,0],[1.12,1.655,0]],.138,ink)
 wire(body,[[1.92,-.08,.34],[1.84,-.41,.86],[1.46,-.54,1.39],[1.01,-.54,1.52]],.052,rubber)
 box(body,[.49,.26,.28],.13,ink,[.95,-.535,1.51]).rotation.y=.2
 for(let j=0;j<5;j++)box(body,[.025,.24,.061],.012,'#ba3818',[1.665,-.687,-.5+j*.141])
 return {body,face,eyes,display}
}
function makeBubble(color:string,check:boolean){
 const b=new T.Group()
 panel(b,1.22,.86,.36,.26,.138,color,[0,0,0])
 const tail=new T.Shape()
 tail.moveTo(-.38,-.32);tail.lineTo(-.38,-.59);tail.lineTo(-.03,-.32)
 add(b,new T.ExtrudeGeometry(tail,{depth:.13,bevelSize:.04,bevelThickness:.045,bevelSegments:6}),color,0,0,-.063)
 if(check)wire(b,[[-.214,0,.18],[-.063,-.141,.18],[.221,.167,.18]],.053,cream)
 else for(const x of [-.26,0,.26])add(b,new T.SphereGeometry(.076,16,16),ink,x,0,.175)
 return b
}

export function mount(canvas:HTMLCanvasElement,compact:boolean,ready:()=>void){
 const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
 if(!ctx)return
 const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2.5,-2.5,.1,40)
 camera.position.z=12
 const {body,face,eyes,display}=makeTerminal()
 const orbit=makeOrbit(scene,compact)
 const release=compact?null:lightStudio(scene)
 const left=makeBubble(brass,false),right=makeBubble('#338962',true)
 scene.add(body,left,right,new T.HemisphereLight('#fff8ec','#e1aa88',1.76))
 left.visible=right.visible=!compact
 const key=new T.DirectionalLight('#fff7ed',2.18)
 key.position.set(-4,7,5);key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:19})
 key.shadow.normalBias=.018
 const rim=new T.DirectionalLight('#ffecce',2.65)
 rim.position.set(4,3,-4);scene.add(key,rim)
 const fill=new T.DirectionalLight('#ecffff',.63)
 fill.position.set(4,1,4);scene.add(fill)
 let shown=false
 let x=0,y=0,aimX=0,aimY=0,last=0,start=0,tap=-10,raf=0,visible=false,drag:number|undefined,spin=0,azimuth=0
 const frame=(ms:number)=>{
  raf=requestAnimationFrame(frame)
  if(ms-last<1000/36)return
  const dt=Math.min(.1,(ms-last)/1000)
  last=ms
  if(!start)start=ms
  const t=(ms-start)*.001
  const blend=1-Math.exp(-8*dt)
  x+=(aimX-x)*blend;y+=(aimY-y)*blend
  if(drag===undefined)spin*=Math.exp(-4*dt)
  azimuth+=(spin-azimuth)*blend
  const jump=Math.max(0,1-(ms-tap)/680)
  body.position.y=-.14+.065*Math.sin(t*1.73)+.33*Math.sin(jump*pi)
  body.rotation.set(.215-y*.13+Math.sin(t*1.4)*.025,-.35+x*.36+azimuth,-.069-.017*Math.sin(t*1.72)+.1*Math.sin(jump*pi*2))
  face.position.x=x*.135;face.position.y=.16+y*.09
  const blink=Math.max(.055,Math.min(1,Math.abs(t%4.1-2.9)*8))
  eyes[0].scale.y=blink;eyes[1].scale.y=jump>.36?.06:blink
  left.position.set(-2.17+x*.2,.94+y*.17+Math.sin(t*1.8)*.115,.92)
  left.rotation.set(.12,.35+x*.2,.22+.08*Math.sin(t*2))
  right.position.set(2.13-x*.22,1.43-y*.13+.12*Math.cos(t*1.52),-.3)
  right.rotation.set(.12,-.25+x*.2,-.21+.065*Math.cos(t*1.7))
  orbit(t,x,y,jump)
  display.uniforms.clock.value=t
  display.uniforms.pointer.value.set(x,y)
  renderer.render(scene,camera)
  if(!shown){shown=true;ready()}
 }
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  const height=Math.max(compact?4.53:5.57,(compact?4.96:6.7)*h/w)
  camera.left=-(camera.right=height*w/(2*h))
  camera.bottom=-(camera.top=height/2);camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,1100/w))
  renderer.setSize(w,h,false)
 }
 function play(){
  cancelAnimationFrame(raf)
  if(visible&&!document.hidden)raf=requestAnimationFrame(frame)
 }
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;play()})
 const size=new ResizeObserver(resize)
 size.observe(canvas);observer.observe(canvas)
 document.addEventListener('visibilitychange',play)
 function move(e:PointerEvent){
  const r=canvas.getBoundingClientRect()
  aimX=T.MathUtils.clamp((e.clientX-r.left)/r.width*2-1,-1,1)
  aimY=T.MathUtils.clamp(1-(e.clientY-r.top)/r.height*2,-1,1)
  if(drag!==undefined)spin=T.MathUtils.clamp((e.clientX-drag)/r.width*4,-2.2,2.2)
 }
 function down(e:PointerEvent){
  drag=e.clientX;tap=performance.now();canvas.setPointerCapture(e.pointerId)
 }
 function reset(){drag=undefined;aimX=aimY=0}
 canvas.addEventListener('pointermove',move)
 canvas.addEventListener('pointerdown',down)
 canvas.addEventListener('lostpointercapture',reset)
 canvas.addEventListener('pointerleave',reset)
 return ()=>{
  cancelAnimationFrame(raf);observer.disconnect();size.disconnect()
  document.removeEventListener('visibilitychange',play)
  canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerdown',down)
  canvas.removeEventListener('lostpointercapture',reset);canvas.removeEventListener('pointerleave',reset)
  scene.traverse(o=>{
   if(o instanceof T.Mesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
  })
  release?.();key.shadow.dispose();renderer.dispose()
 }
}
