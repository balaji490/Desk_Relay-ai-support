import {useReducedMotion} from 'framer-motion'
import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,CalendarDays,Check,Copy,LogOut,Monitor,Ticket,UserRound,Wind} from 'lucide-react'
import {Btn,Modal,useApp,type Row} from './ui'

function Ribbon(){
 const ref=useRef<HTMLCanvasElement>(null)
 const {quiet}=useApp()
 const reduced=useReducedMotion()||quiet
 useEffect(()=>{
  const canvas=ref.current
  if(!canvas||reduced)return
  let current=true,dispose:(()=>void)|undefined
  import('./profileScene').then(({mountBanner})=>{
   if(current)dispose=mountBanner(canvas)
  }).catch(()=>{/* Keep the SVG artwork. */})
  return ()=>{current=false;dispose?.()}
 },[reduced])
 return <>
 {!reduced&&<canvas className="ribbon" width="880" height="400" ref={ref} aria-hidden="true"/>}
 <svg className="ribbon" viewBox="0 0 440 200" fill="none" aria-hidden="true">
  <circle cx="334" cy="92" r="75" fill="#f9c362"/>
  <path d="M0 241C117 231 139 64 235 81S393 220 466 64" stroke="#173c33" strokeWidth="91" opacity=".3"/>
  {['#fff0c7','#f7b04d','#ff7442','#dc4622','#93c9a6'].map((color,i)=><path key={color} d="M0 237C117 227 139 60 235 77S393 216 466 60" stroke={color} strokeWidth="17" transform={'translate(0 '+(i*16-34)+')'}/>)}
  <path d="M187 12Q188 33 209 34Q188 36 187 56Q185 36 165 34Q185 33 187 12M394 31Q395 43 407 44Q395 45 394 57Q393 45 381 44Q393 43 394 31" fill="#fff5d5"/>
 </svg></>
}

export function Profile(){
 const {user,data,staff,busy,run,logout,notify,quiet,setQuiet}=useApp()
 const [name,rename]=useState(user.name as string)
 const [confirm,ask]=useState(false)
 const initials=user.name.trim().split(/\s+/).slice(0,2).map((word:string)=>Array.from(word)[0]).join('').toUpperCase()
 const tickets=data.tickets.filter((t:Row)=>!staff||t.agent===user.id)
 const upcoming=data.calendar.filter((e:Row)=>e.start>=data.clock)
 const changed=name.trim()!==user.name
 return <div className="profile-view">
  <h1>Profile</h1>
  <section className="profile-banner">
   <Ribbon/>
   <div className="profile-monogram" aria-hidden="true">{initials}</div>
   <div className="profile-heading"><h2>{user.name}</h2>
    <div className="actions"><span>{user.role}</span>{data.company.company}</div>
   </div>
  </section>
  <div className="profile-layout">
   <form className="panel profile-form" onSubmit={async e=>{
    e.preventDefault()
    if(!name.trim()||!changed||busy)return
    const r=await run('profile',{name:name.trim()},'Profile saved')
    if(r)rename(name.trim())
   }}>
    <h3><UserRound/>Personal details</h3>
    <label>Display name<input autoComplete="name" name="name" value={name} onChange={e=>rename(e.target.value)} maxLength={70} required/></label>
    <div className="profile-email"><span>Email address</span><div className="line"><span>{user.email}</span>
     <Btn icon={Copy} label="Copy email address" onClick={async()=>{try{await navigator.clipboard.writeText(user.email);notify('Email address copied')}catch{notify('Select your email address to copy it.')}}}/></div>
    </div>
    <div className="actions"><Btn icon={Check} className="primary" type="submit" disabled={busy||!changed||!name.trim()}>Save changes</Btn>
     {changed&&<Btn onClick={()=>rename(user.name)}>Cancel</Btn>}</div>
   </form>
   <div className="profile-side">
    <section className="panel">
     <h3>My activity</h3>
     <Link title={staff?'Assigned to me':'My tickets'} to={staff?'/inbox?owner=Mine':'/tickets'}><Ticket/>{staff?'Assigned to me':'My tickets'}<b>{tickets.length}</b><ArrowUpRight/></Link>
     <Link title="Upcoming dates" to="/calendar"><CalendarDays/>Upcoming dates<b>{upcoming.length}</b><ArrowUpRight/></Link>
    </section>
    <section className="panel">
     <div className="line"><h3><Wind/>Reduce motion</h3><button type="button" className="motion-toggle" role="switch" title="Reduce motion" aria-label="Reduce motion" aria-checked={quiet} onClick={()=>setQuiet(!quiet)}><span/></button></div>
     <p>Limit animations and 3D movement on this browser.</p>
    </section>
   </div>
  </div>
  <section className="panel session-panel line wrap">
   <h3><Monitor/>Sessions</h3>
   <div className="actions"><Btn icon={LogOut} onClick={()=>logout(false)}>Log out</Btn>
    <Btn className="outline" onClick={()=>ask(true)}>Log out all devices</Btn></div>
  </section>
  {confirm&&<Modal title="Log out all devices?" close={()=>ask(false)}><p>You’ll need to sign back in on every device, including this one.</p>
   <div className="actions"><Btn onClick={()=>ask(false)}>Cancel</Btn><Btn className="danger" disabled={busy} onClick={()=>logout(true)}>Log out everywhere</Btn></div></Modal>}
 </div>
}
