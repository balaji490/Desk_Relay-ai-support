import {Canvas,useFrame} from '@react-three/fiber'
import {RoundedBox,ContactShadows} from '@react-three/drei'
import {Shape,CatmullRomCurve3,Vector3} from 'three'
import {useMemo,useRef,useEffect} from 'react'
import gsap from 'gsap'
import Paper from '../offline/Scene'
const poses=[ [1.05,1.04,-.8,-.18,.76],[-.95,.66,-.35,.27,.78],[-.32,-.36,.35,.13,1.05],[1.35,-1.1,1,-.22,.51] ]
function Card({n,amount}){
 const ref=useRef()
 const [x,y,z,a,s]=poses[n]
 const shape=useMemo(()=>{
 const p=new Shape()
 p.moveTo(-.96,.94);p.lineTo(.96,.94);p.quadraticCurveTo(1.35,.94,1.35,.51);p.lineTo(1.35,-.52);p.quadraticCurveTo(1.35,-.94,.96,-.94);p.lineTo(-.4,-.94);p.lineTo(-.87,-1.26);p.lineTo(-.87,-.94);p.quadraticCurveTo(-1.35,-.94,-1.35,-.5);p.lineTo(-1.35,.5);p.quadraticCurveTo(-1.35,.94,-.96,.94);return p
 },[])
 const smile=useMemo(()=>new CatmullRomCurve3([[-.44,-.2,.23],[0,-.47,.23],[.44,-.2,.23]].map(v=>new Vector3(...v))),[])
 useFrame(({clock,pointer})=>{
 const m=amount.current.value,k=1-m,t=clock.elapsedTime
 ref.current.position.set(x*k+(n-1.5)*.12*m,y*k+Math.sin(t*1.3+n)*.06*k+(1.5-n)*.32*m,z)
 ref.current.rotation.set(-.12+pointer.y*.09-.55*m,(n%2?.25:-.28)*k+pointer.x*.14,a*k)
 ref.current.scale.setScalar(s*k+.78*m)
 })
 return <group ref={ref}><mesh castShadow receiveShadow><extrudeGeometry args={[shape,{depth:.1,bevelThickness:.13,bevelSize:.13,bevelSegments:12,curveSegments:20}]}/><meshStandardMaterial color={['#1f4d3a','#fff8df','#ed4d31','#eca722'][n]} roughness={.86}/></mesh>
 {n===2?<>{[-.4,.4].map(x=><mesh key={x} position={[x,.25,.23]} scale={[1,1.9,.5]}><sphereGeometry args={[.117]}/><meshStandardMaterial color="#20140e"/></mesh>)}<mesh><tubeGeometry args={[smile,36,.07,12]}/><meshStandardMaterial color="#20140e"/></mesh></>:n===3?[-.66,0,.66].map(x=><mesh key={x} position={[x,0,.25]}><sphereGeometry args={[.2]}/><meshStandardMaterial color="#362012"/></mesh>):[0,1,2].map(i=><RoundedBox key={i} args={[i===2?1.25:1.94,.15,.09]} position={[i===2?-.345:0,.4-i*.39,.25]} radius={.04}><meshStandardMaterial color={n===0?'#f7edcf':'#c4b99f'}/></RoundedBox>)}</group>
}
export default function Scene(){
 const amount=useRef({value:0})
 useEffect(()=>{const target=amount.current;const scroll=()=>gsap.to(target,{value:Math.min(1,window.scrollY/460),duration:.42,overwrite:true});scroll();window.addEventListener('scroll',scroll);return()=>{gsap.killTweensOf(target);window.removeEventListener('scroll',scroll)}},[])
 return <Canvas shadows dpr={[1,1.7]} camera={{position:[0,0,9],fov:35}} fallback={<Paper/>}><ambientLight intensity={1.55}/><directionalLight castShadow position={[-4,7,6]} intensity={2.4} shadow-mapSize={[1024,1024]}/>{poses.map((_,n)=><Card key={n} n={n} amount={amount}/>)}
 <ContactShadows position={[0,-2.18,0]} scale={8} opacity={.28} blur={2.7} far={4} color="#563720"/></Canvas>
}
