import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {gsap} from 'gsap'

const red='#ff5828',pine='#12634e',paper='#fff6db',gold='#ffb122',dark='#103e32'
type Size=[number,number,number]
function part(parent:T.Group,shape:T.BufferGeometry,color:string,pos:Size,metal=false){
 const material=new T.MeshStandardMaterial({color,metalness:metal?.52:.02,roughness:metal?.2:.36})
 const obj=new T.Mesh(shape,material)
 obj.position.set(...pos)
 parent.add(obj)
 return obj
}
function block(group:T.Group,size:Size,pos:Size,color:string,r=.06){
 return part(group,new RoundedBoxGeometry(...size,3,r),color,pos)
}
function sphere(group:T.Group,size:number,pos:Size,color:string){
 return part(group,new T.SphereGeometry(size,20,14),color,pos)
}
function chat(){
 const group=new T.Group()
 for(const back of [true,false]){
  const bubble=new T.Group(),color=back?pine:red
  block(bubble,[1.75,1.18,.56],[0,0,0],color,.28)
  const tail=new T.Shape()
  tail.moveTo(-.56,-.41);tail.lineTo(-.56,-.78);tail.lineTo(-.12,-.41);tail.closePath()
  part(bubble,new T.ExtrudeGeometry(tail,{depth:.17,bevelSegments:4,bevelSize:.055,bevelThickness:.055}),color,[0,0,-.1]).scale.x=back?-1:1
  for(const x of [-.39,0,.39])sphere(bubble,.115,[x,0,.27],paper)
  bubble.position.set(back?.35:-.22,back?.36:-.15,back?-.32:.29)
  bubble.rotation.z=back?-.13:.08
  group.add(bubble)
 }
 return group
}
function journal(){
 const g=new T.Group()
 for(const z of [-.28,.28])block(g,[1.62,2.02,.14],[0,0,z],pine,.07)
 block(g,[1.52,1.85,.47],[0,0,0],paper)
 block(g,[.42,2.02,.7],[-.63,0,0],pine,.21)
 block(g,[.062,1.98,.024],[-.39,0,.355],dark)
 block(g,[.37,.58,.07],[.31,-.83,.07],red)
 block(g,[.83,.51,.065],[.12,.28,.36],paper)
 for(const y of [.35,.21])block(g,[.54,.053,.04],[.12,y,.4],pine)
 const pencil=new T.Group()
 part(pencil,new T.CylinderGeometry(.13,.13,1.42,8),gold,[0,0,0])
 part(pencil,new T.CylinderGeometry(.136,.136,.2,16),red,[0,.79,0])
 part(pencil,new T.CylinderGeometry(.14,.14,.12,16),paper,[0,.64,0],true)
 part(pencil,new T.ConeGeometry(.134,.36,8),paper,[0,-.89,0]).rotation.z=Math.PI
 part(pencil,new T.ConeGeometry(.045,.13,8),dark,[0,-1.025,0]).rotation.z=Math.PI
 pencil.position.set(.96,0,.24)
 pencil.rotation.z=-.22
 g.add(pencil)
 return g
}
function calendar(){
 const g=new T.Group()
 block(g,[2.07,1.78,.42],[0,-.08,-.13],red,.2)
 block(g,[1.98,1.63,.38],[0,-.1,.09],paper,.17)
 block(g,[2.04,.49,.53],[0,.51,.075],red,.14)
 for(const x of [-.53,.53]){
  part(g,new T.TorusGeometry(.21,.078,12,30),dark,[x,.79,0],true).rotation.y=Math.PI/2
 }
 for(let i=0;i<8;i++)block(g,[.28,.29,.095],[(i%4-1.5)*.427,i<4?-.07:-.54,.31],i===5?red:i===2?gold:'#c1af88',.045)
 return g
}
function ticket(){
 const g=new T.Group()
 for(const back of [true,false]){
  const card=new T.Group()
  const color=back?pine:gold
  const path=new T.Shape()
  path.moveTo(-1.1,.16);path.lineTo(-1.1,.61);path.lineTo(1.1,.61);path.lineTo(1.1,.16)
  path.absarc(1.1,0,.16,Math.PI/2,Math.PI*1.5)
  path.lineTo(1.1,-.61);path.lineTo(-1.1,-.61);path.lineTo(-1.1,-.16)
  path.absarc(-1.1,0,.16,-Math.PI/2,Math.PI/2)
  part(card,new T.ExtrudeGeometry(path,{depth:.12,bevelSize:.055,bevelThickness:.055,bevelSegments:4}),color,[0,0,0])
  for(let i=0;i<5;i++)block(card,[.05,.12,.04],[.56,.45-.225*i,.18],paper)
  for(let i=0;i<3;i++)block(card,[.1,.6-i*.12,.07],[-.57+.21*i,0,.18],dark).rotation.z=-.32
  card.rotation.z=back?.19:-.12
  card.position.set(0,back?.28:-.16,back?-.21:.16)
  g.add(card)
 }
 return g
}
function chart(){
 const g=new T.Group()
 block(g,[2.3,.25,.96],[0,-.84,0],paper,.125)
 for(const [i,h] of [.72,1.27,1.87].entries()){
  block(g,[.53,h,.63],[(i-1)*.69,h/2-.72,0],[red,gold,pine][i],.13)
 }
 return g
}
function mail(){
 const g=new T.Group()
 block(g,[2.21,1.44,.3],[0,-.22,-.25],pine,.16)
 const letter=new T.Group()
 block(letter,[1.82,1.53,.16],[0,0,0],paper,.09)
 for(let i=0;i<3;i++)block(letter,[.16,.42-i*.09,.05],[-.22+i*.23,.44-i*.045,.095],red).rotation.z=-.36
 letter.position.y=.14
 letter.name='letter'
 g.add(letter)
 for(const side of [-1,1]){
  const fold=new T.Shape()
  fold.moveTo(side*1.06,.37);fold.lineTo(side*1.06,-.88)
  fold.lineTo(-side*.97,-.88);fold.closePath()
  part(g,new T.ExtrudeGeometry(fold,{depth:.1,bevelSegments:4,bevelSize:.055,bevelThickness:.05}),side<0?'#218563':pine,[0,0,side<0?.17:.32])
 }
 part(g,new T.CylinderGeometry(.25,.25,.16,32),gold,[0,-.38,.49],true).rotation.x=Math.PI/2
 return g
}
function clock(){
 const g=new T.Group()
 for(const [r,h,z,c] of [[1.06,.5,0,red],[.9,.1,.24,paper],[.13,.17,.41,red]] as const)
  part(g,new T.CylinderGeometry(r,r,h,56),c,[0,0,z]).rotation.x=Math.PI/2
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  block(g,[.061,i%3?.095:.16,.055],[.74*Math.sin(a),.74*Math.cos(a),.306],dark).rotation.z=-a
 }
 const hand=new T.Group()
 block(hand,[.11,.61,.074],[0,.28,.38],pine)
 hand.name='hand'
 g.add(hand)
 block(g,[.14,.45,.074],[-.16,.1,.37],dark).rotation.z=1
 return g
}
function people(){
 const g=new T.Group()
 for(const [x,y,z,c] of [[-.57,.24,-.26,red],[.37,-.05,.28,pine]] as const){
  sphere(g,.47,[x,y+.42,z],gold)
  block(g,[1.42,.86,.89],[x,y-.55,z],c,.42)
 }
 return g
}
function controls(){
 const g=new T.Group()
 block(g,[2.12,2,.45],[0,0,0],pine,.23)
 for(let i=0;i<3;i++){
  const y=.57-i*.57
  block(g,[1.65,.11,.1],[0,y,.231],dark)
  const dial=part(g,new T.CylinderGeometry(.211,.211,.22,36),[gold,paper,red][i],[0,y,.35])
  dial.rotation.x=Math.PI/2
  dial.name='dial'+i
 }
 return g
}
function star(){
 const g=new T.Group(),path=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,r=i%2?.55:1.08
  const x=Math.sin(a)*r,y=Math.cos(a)*r
  if(i)path.lineTo(x,y);else path.moveTo(x,y)
 }
 path.closePath()
 part(g,new T.ExtrudeGeometry(path,{depth:.32,bevelSegments:6,bevelSize:.12,bevelThickness:.11}),gold,[0,0,-.17],true)
 for(const x of [-.21,.21])block(g,[.105,.25,.11],[x,.065,.28],dark)
 part(g,new T.TorusGeometry(.16,.038,12,36,Math.PI),dark,[0,-.15,.28]).rotation.z=Math.PI
 return g
}
function chip(){
 const g=new T.Group()
 for(let i=-2;i<=2;i++)for(const s of [-1,1]){
  block(g,[.15,.38,.15],[i*.33,s*.99,0],gold)
  block(g,[.38,.15,.15],[s*.99,i*.33,0],gold)
 }
 block(g,[1.94,1.94,.6],[0,0,0],dark,.21)
 block(g,[1.62,1.62,.22],[0,0,.29],pine,.11)
 const center=new T.Mesh(new T.OctahedronGeometry(.63),new T.ShaderMaterial({
  vertexShader:`varying vec3 n;
   void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n;
   void main(){
    vec3 v=normalize(n);
    float l=clamp(dot(v,normalize(vec3(-.55,.7,.7))),0.,1.);
    vec3 tint=mix(vec3(.94,.09,.012),vec3(1.,.76,.18),l);
    gl_FragColor=vec4(tint+pow(l,16.)*.45,1.);
    #include <colorspace_fragment>
   }`
 }))
 center.name='crystal';center.position.z=.5
 g.add(center)
 return g
}
const models={chat,journal,calendar,ticket,chart,mail,clock,people,controls,star,chip}
export type Model=keyof typeof models

// Share a single small WebGL context. Only draw on mount or during interaction.
let renderer:T.WebGLRenderer|undefined
let count=0
export function mountIcon(canvas:HTMLCanvasElement,kind:Model){
 const target=canvas.getContext('2d')
 const trigger=canvas.closest('a,header,button,.panel')
 if(!target||!trigger)return
 if(!renderer){
  const surface=document.createElement('canvas')
  const gl=surface.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)return
  renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true})
  renderer.setSize(210,210,false)
 }
 count++
 const scene=new T.Scene()
 const camera=new T.OrthographicCamera(-1.57,1.57,1.57,-1.57,.1,20)
 camera.position.z=6
 const obj=models[kind]()
 const key=new T.DirectionalLight('#fff6e5',2.55)
 key.position.set(-3,6,4)
 const rim=new T.DirectionalLight('#ffdfbc',2.1)
 rim.position.set(5,1,-2)
 scene.add(obj,key,rim,new T.HemisphereLight('#fffcf1','#edb598',1.64))
 const pose={lift:0,entry:0}
 function articulate(a:number,t:number){
  switch(kind){
   case 'mail':obj.getObjectByName('letter')!.position.y=.14+.25*a-.35*(1-t);break
   case 'clock':obj.getObjectByName('hand')!.rotation.z=-.75-2.8*a+3*(1-t);break
   case 'controls':
    for(let i=0;i<3;i++)obj.getObjectByName('dial'+i)!.position.x=[-.43,.48,-.18][i]*(t-1.8*a)
    break
   case 'chip':obj.getObjectByName('crystal')!.rotation.set(.24,t*1.2+a*2.1,.05);break
   case 'chart':
    obj.children.slice(1).forEach((bar,i)=>{
     bar.scale.y=Math.max(.05,Math.min(1,t*1.4-i*.2))*(1+a*[.55,.23,.09][i])
     bar.position.y=[.72,1.27,1.87][i]*bar.scale.y/2-.72
    })
    break
   case 'ticket':obj.children[1].rotation.z=-.12-.23*a;break
   case 'journal':obj.children.at(-1)!.rotation.z=-.22-.29*a;break
   case 'calendar':obj.children[10].position.z=.31+.21*a;break
   case 'star':obj.rotation.z+=a*.35;break
  }
 }
 function draw(){
  if(!renderer||!target)return
  const a=pose.lift
  obj.rotation.set(.27-.18*a,(kind==='calendar'?.31:-.34)*(1-2*a),(kind==='journal'?-.17:.12)*(1-a))
  obj.position.y=a*.09
  obj.scale.setScalar(.78+.22*pose.entry)
  obj.rotation.y-=(1-pose.entry)*.8
  articulate(a,pose.entry)
  renderer.render(scene,camera)
  target.clearRect(0,0,210,210)
  target.drawImage(renderer.domElement,0,0)
 }
 draw()
 canvas.dataset.live=''
 gsap.to(pose,{entry:1,duration:.84,ease:'back.out(1.45)',onUpdate:draw})
 const animate=(lift:number)=>{gsap.to(pose,{lift,duration:.54,ease:'back.out(1.3)',overwrite:'auto',onUpdate:draw})}
 const up=()=>animate(1),down=()=>animate(0)
 trigger.addEventListener('pointerenter',up)
 trigger.addEventListener('pointerleave',down)
 trigger.addEventListener('focus',up)
 trigger.addEventListener('blur',down)
 return ()=>{
  gsap.killTweensOf(pose)
  trigger.removeEventListener('pointerenter',up)
  trigger.removeEventListener('pointerleave',down)
  trigger.removeEventListener('focus',up)
  trigger.removeEventListener('blur',down)
  obj.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();node.material.dispose()}})
  if(!--count){renderer?.dispose();renderer?.forceContextLoss();renderer=undefined}
 }
}
