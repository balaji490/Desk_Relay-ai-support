import * as T from 'three'
import {gsap} from 'gsap'

// Each strand follows the same spine, with the cross section twisting along X.
export function mountBanner(canvas:HTMLCanvasElement){
 const host=canvas.closest('section')!
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!gl)return
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
 renderer.setSize(880,400,false)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.2,2.2,1,-1,.01,20)
 camera.position.z=7
 const group=new T.Group()
 const phase={value:0}
 const colors=['#80cca2','#ef481e','#ff8652','#ffb434','#fff0c5']
 colors.forEach((color,i)=>{
  const tube=new T.CylinderGeometry(.095,.095,5.6,18,110,true)
  const surface=new T.ShaderMaterial({
   uniforms:{phase,tint:{value:new T.Color(color)},lane:{value:i-2}},
   vertexShader:`
    uniform float phase;
    uniform float lane;
    varying vec3 vPosition;
    void main(){
     float x=position.y;
     float angle=.91*sin(x*1.6+phase)+.11;
     float y=lane*.191+position.x;
     float z=position.z;
     vec3 p=vec3(x,cos(angle)*y-sin(angle)*z,sin(angle)*y+cos(angle)*z);
     p.y+=.38*cos(x*2.75+phase*.65+.5)+.29*x-.23;
     p.z+=.34*sin(x*2.75+phase*.65+.5);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     vPosition=mv.xyz;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform vec3 tint;
    varying vec3 vPosition;
    void main(){
     vec3 n=normalize(cross(dFdx(vPosition),dFdy(vPosition)));
     vec3 light=normalize(vec3(-.43,.63,.7));
     float gloss=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),32.);
     vec3 rgb=tint*(.44+.62*max(dot(n,light),0.))+vec3(.18,.14,.11)*gloss;
     gl_FragColor=vec4(rgb,1.);
     #include <colorspace_fragment>
    }`,
   side:T.DoubleSide
  })
  group.add(new T.Mesh(tube,surface))
 })
 const sun=new T.Mesh(new T.SphereGeometry(.64,48,32),new T.MeshStandardMaterial({color:'#ffc456',roughness:.32}))
 sun.position.set(1.12,.18,-1.4)
 const key=new T.DirectionalLight('#fff6eb',2.6)
 key.position.set(-3,5,3)
 scene.add(key,new T.HemisphereLight('#fff4e4','#e28441',1.55),sun,group)
 for(const [x,y,r,color] of [[-.94,.6,.117,'#ff7043'],[-1.23,.34,.054,'#ffe3a5'],[1.78,.51,.104,'#94dda8']] as const){
  const bead=new T.Mesh(new T.SphereGeometry(r,22,16),new T.MeshStandardMaterial({color,roughness:.23}))
  bead.position.set(x,y,1)
  group.add(bead)
 }
 function render(){
  sun.position.x=1.12-phase.value*.12
  group.rotation.y=phase.value*.11
  renderer.render(scene,camera)
 }
 const wave=(value:number)=>gsap.to(phase,{value,duration:.9,ease:'power2.out',overwrite:true,onUpdate:render})
 function move(e:PointerEvent){
  const rect=host.getBoundingClientRect()
  wave(((e.clientX-rect.left)/rect.width-.5)*2.6)
 }
 function reset(){wave(0)}
 phase.value=-1
 render()
 canvas.dataset.live=''
 reset()
 host.addEventListener('pointermove',move)
 host.addEventListener('pointerleave',reset)
 return ()=>{
  host.removeEventListener('pointermove',move)
  host.removeEventListener('pointerleave',reset)
  gsap.killTweensOf(phase)
  scene.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();node.material.dispose()}})
  renderer.dispose()
 }
}
