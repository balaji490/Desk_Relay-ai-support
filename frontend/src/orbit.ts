import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import studio from './art/studio_small_08_1k.hdr?url'

// Keep the warm key and fill usable while the environment map loads.
export function lightStudio(scene:T.Scene){
 let disposed=false
 const map=new HDRLoader().load(studio,texture=>{
  if(disposed){texture.dispose();return}
  texture.mapping=T.EquirectangularReflectionMapping
  scene.environment=texture
  scene.environmentIntensity=.32
 },undefined,()=>map.dispose())
 return ()=>{disposed=true;scene.environment=null;map.dispose()}
}

function star(size:number,color:string){
 const s=new T.Shape()
 s.moveTo(0,1)
 s.quadraticCurveTo(.11,.12,.78,0)
 s.quadraticCurveTo(.11,-.12,0,-1)
 s.quadraticCurveTo(-.11,-.12,-.78,0)
 s.quadraticCurveTo(-.11,.12,0,1)
 const geo=new T.ExtrudeGeometry(s,{depth:.18,bevelSize:.06,bevelThickness:.09,bevelSegments:3})
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.26,metalness:.19}))
 mesh.scale.setScalar(size)
 return mesh
}

export function makeOrbit(scene:T.Scene,compact:boolean){
 const orbit=new T.Group()
 const time={value:0}
 // A tilted track wraps around the terminal, passing behind the headset.
 const point=(a:number,r=1)=>new T.Vector3(3.03*r*Math.cos(a),1.93*r*Math.sin(a),-3.1*Math.sin(a))
 const tracks=[['#e98135',1,.019],['#ffbd56',1.044,.009]] as const
 for(const [color,radius,thickness] of compact?[]:tracks){
  const path=new T.CatmullRomCurve3(Array.from({length:96},(_,i)=>point(Math.PI*i/48,radius)),true)
  const geo=new T.TubeGeometry(path,192,thickness,8,true)
  const material=new T.ShaderMaterial({
   uniforms:{time,tint:{value:new T.Color(color)}},
   vertexShader:`
    varying float along;
    varying vec3 n;
    void main(){
     along=uv.x;
     n=normalMatrix*normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform float time;
    uniform vec3 tint;
    varying float along;
    varying vec3 n;
    void main(){
     float wave=cos((along*3.-time*.24)*6.283185);
     float glint=pow(max(wave,0.),24.);
     float diffuse=.7+.35*max(0.,dot(normalize(n),normalize(vec3(-.4,.9,.5))));
     gl_FragColor=vec4(mix(tint*diffuse,vec3(1.,.83,.45),glint),1.);
     #include <colorspace_fragment>
    }`
  })
  orbit.add(new T.Mesh(geo,material))
 }
 const beads=compact?[]:['#f4622e','#1d7058','#ffb933','#fff1bf'].map((color,i)=>{
  const bead=new T.Mesh(new T.SphereGeometry([.16,.125,.09,.073][i],28,18),new T.MeshStandardMaterial({color,metalness:.24,roughness:.22}))
  orbit.add(bead)
  return bead
 })
 const stars=[star(.255,'#ffb02b'),star(.15,'#ed6332'),star(.19,'#ffbb38')]
 stars[0].position.set(-1.65,1.86,.12)
 stars[1].position.set(-1.24,2.14,.2)
 stars[2].position.set(2.54,-.88,.3)
 if(!compact)scene.add(orbit)
 scene.add(...stars)
 return (t:number,x:number,y:number,jump:number)=>{
  time.value=t
  orbit.rotation.set(.033*Math.sin(t*.72)+.05*y,.06*x,.26+.035*Math.sin(t*.7))
  orbit.position.y=-.12+.055*Math.cos(t*1.73)
  orbit.scale.setScalar(1+.035*Math.sin(jump*Math.PI))
  beads.forEach((b,i)=>b.position.copy(point(t*.31+[3.7,5.9,.65,3.55][i],i===2?1.044:1)))
  stars.forEach((star,i)=>{
   star.rotation.set(0,.44*Math.sin(t*1.8+i),.28*Math.sin(t*1.3+i))
   star.position.y=[compact?1.52:1.86,compact?1.8:2.14,-.55][i]+.045*Math.sin(t*2+i)+.08*y
   star.position.x=[-1.65,-1.24,compact?2.13:2.65][i]+x*.1
  })
 }
}
