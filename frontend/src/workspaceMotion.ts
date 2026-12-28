import {useEffect} from 'react'
import {useReducedMotion} from 'framer-motion'
import {useApp} from './ui'
import './workspaceMotion.css'

// Leave native wheel handling on chat threads, dialogs, tables and mobile.
export function useWorkspaceMotion(page:string,ready:boolean){
 const {quiet}=useApp()
 const reduced=useReducedMotion()
 useEffect(()=>{
  if(!ready||quiet||reduced)return
  let closed=false,cleanup:(()=>void)|undefined
  Promise.all([import('gsap'),import('lenis')]).then(([{gsap},{default:Lenis}])=>{
   if(closed)return
   const smooth=['overview','analytics','settings','company','knowledge','profile','policies'].includes(page)
     && matchMedia('(min-width: 981px) and (pointer: fine)').matches
    ? new Lenis({autoRaf:true,lerp:.16,allowNestedScroll:true,prevent:el=>el.matches('dialog,textarea,select,input,aside')})
    : null
   const cards='.metrics .panel,.shortcuts button,.report-pair > section'
   const root=document.querySelector<HTMLElement>('.shell .content')
   const point=(e:PointerEvent)=>{
    if(e.pointerType!=='mouse'||!(e.target instanceof Element))return
    const el=e.target.closest<HTMLElement>(cards)
    if(!el)return
    const rect=el.getBoundingClientRect()
    el.style.setProperty('--gleam-x',(e.clientX-rect.left)+'px')
    el.style.setProperty('--gleam-y',(e.clientY-rect.top)+'px')
   }
   root?.addEventListener('pointermove',point)
   const entry=gsap.context(()=>{
    const items=root?.querySelectorAll(cards)
    if(items?.length)gsap.from(items,{y:15,rotationX:-8,transformPerspective:580,duration:.56,stagger:.055,ease:'power3.out',clearProps:'transform'})
   })
   cleanup=()=>{entry.revert();smooth?.destroy();root?.removeEventListener('pointermove',point)}
  }).catch(()=>{/* Page content and native scrolling stay available. */})
  return ()=>{closed=true;cleanup?.()}
 },[page,ready,quiet,reduced])
}
