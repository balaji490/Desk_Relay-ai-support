import full from './art/terminal.webp'
import small from './art/terminal-small.webp'
import {useEffect,useRef} from 'react'
import {useApp} from './ui'
import {useReducedMotion} from 'framer-motion'

export function Terminal({compact=false}:{compact?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 const {quiet}=useApp()
 const reduced=useReducedMotion()||quiet
 useEffect(()=>{
  const canvas=ref.current
  if(!canvas||reduced)return
  let active=true,dispose:(()=>void)|undefined
  function fallback(){canvas?.removeAttribute('data-live')}
  canvas.addEventListener('webglcontextlost',fallback)
  import('./terminalScene').then(scene=>{
   if(active)dispose=scene.mount(canvas,compact,()=>canvas.setAttribute('data-live',''))
  }).catch(fallback)
  return ()=>{
   active=false
   canvas.removeEventListener('webglcontextlost',fallback)
   dispose?.()
   fallback()
  }
 },[compact,reduced])
 return <div className={'terminal'+(compact?' mini':'')} aria-hidden="true">
  {!reduced&&<canvas ref={ref}/>}
  <img alt="" draggable="false" src={compact?small:full}/>
 </div>
}
