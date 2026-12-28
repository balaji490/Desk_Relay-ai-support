import {useEffect,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {BellRing} from 'lucide-react'
import {Btn,useApp,type Row} from './ui'

const preference=(user:number)=>'relay.desktop.'+user
function enabled(user:number){
 try{return 'Notification' in window && Notification.permission==='granted' && localStorage.getItem(preference(user))==='on'}
 catch{return false}
}

export function DesktopAlerts(){
 const {user,notify,me,run}=useApp()
 const [working,pending]=useState(false)
 const background=!!me.pushEnabled
 const canPush=!!me.pushKey&&'serviceWorker' in navigator&&'PushManager' in window
 const [active,setActive]=useState(()=>enabled(user.id))
 const supported='Notification' in window && window.isSecureContext
 const [blocked,setBlocked]=useState(supported && Notification.permission==='denied')
 useEffect(()=>{
  const sync=()=>{
   setActive(enabled(user.id))
   setBlocked(supported && Notification.permission==='denied')
  }
  window.addEventListener('storage',sync)
  window.addEventListener('focus',sync)
  return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('focus',sync)}
 },[user.id,supported])
 async function toggle(){
  pending(true)
  try{
   if(!active){
    const permission=await Notification.requestPermission()
    setBlocked(permission==='denied')
    if(permission!=='granted')return
    if(canPush){
     try{
      await navigator.serviceWorker.register('/relay-worker.js')
      const reg=await navigator.serviceWorker.ready
      const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:me.pushKey})
      await run('push',{subscription:sub.toJSON()})
     }catch{notify('Background delivery unavailable. Keep Relay open for desktop alerts.')}
    }
   }else if(background){
    if(!await run('push',{subscription:null}))return
   }
   localStorage.setItem(preference(user.id),active?'off':'on')
   setActive(enabled(user.id))
   window.dispatchEvent(new Event('relay-preference'))
  }catch{notify('Desktop alerts are unavailable. Reminders still appear in Relay.')}
  finally{pending(false)}
 }
 return <div className="line wrap alert-setting">
  <p>{background?'Background alerts are enabled for this session.':canPush&&!active?'Get alerts even with the Relay tab closed, where supported.':'Keep Relay open for live alerts. Missed reminders appear when you return.'}</p>
  {!supported?<small>This browser only supports alerts inside Relay.</small>:blocked?
   <small>Allow notifications in your browser’s site settings to get desktop alerts.</small>:
   <Btn className="outline" icon={BellRing} disabled={working} onClick={toggle}>{active?'Turn off desktop alerts':'Enable desktop alerts'}</Btn>}
 </div>
}

export function ReminderAlerts({refetch,openInbox}:{refetch:()=>Promise<unknown>,openInbox:()=>void}){
 const {data,user,run,busy,me}=useApp(),go=useNavigate()
 const navigate=useRef(go)
 useEffect(()=>{navigate.current=go},[go])
 const [desktop,enable]=useState(()=>enabled(user.id))
 const due=data.notifications.filter((n:Row)=>(n.schedule||n.announcement)&&!n.seen)
 const latest=due[0]
 const path=latest?.schedule?'/calendar#event'+latest.id:''
 const inbox=useRef(openInbox)
 useEffect(()=>{inbox.current=openInbox},[openInbox])
 const adminNotice=latest?.announcement||latest?.schedule?.broadcast
 useEffect(()=>{
  const sync=()=>enable(enabled(user.id))
  const resume=()=>{if(!document.hidden){sync();void refetch()}}
  window.addEventListener('storage',sync)
  window.addEventListener('relay-preference',sync)
  document.addEventListener('visibilitychange',resume)
  return ()=>{
   window.removeEventListener('storage',sync)
   window.removeEventListener('relay-preference',sync)
   document.removeEventListener('visibilitychange',resume)
  }
 },[user.id,refetch])
 // Refresh at the next boundary even if the WebSocket has disconnected.
 useEffect(()=>{
  const next=Math.min(...(data.calendar||[]).flatMap((e:Row)=>[e.alert,e.start]).filter((t:number)=>t>data.clock))
  if(!Number.isFinite(next))return
  const timer=window.setTimeout(()=>void refetch(),Math.min(2147483647,(next-data.clock)*1000+100))
  return ()=>clearTimeout(timer)
 },[data.calendar,data.clock,refetch])
 const id=latest?.id,at=latest?.created,text=latest?.text
 useEffect(()=>{
  if(!desktop||!id||!enabled(user.id))return
  const tag='relay-'+user.id+'-'+id+'-'+at
  try{
   const key=preference(user.id)+'.shown'
   if(me.pushEnabled)return
   const shown=localStorage.getItem(key)?.split(',')||[]
   if(shown.includes(tag))return
   const notice=new Notification(adminNotice?'From your admin':'Relay reminder',{body:text,tag})
   localStorage.setItem(key,[...shown.slice(-499),tag].join(','))
   notice.onclick=()=>{window.focus();if(path)navigate.current(path);else inbox.current();notice.close()}
   return ()=>notice.close()
  }catch{/* The in-app alert remains available on browsers without desktop support. */}
 },[desktop,user.id,id,at,text,path,adminNotice,me.pushEnabled])
 if(!latest)return null
 return <section className="reminder-alert line wrap" aria-label="Reminder">
  <BellRing size={22}/>
  <div role="alert"><b>{latest.announcement?'From your admin':latest.schedule.start<=data.clock?'Reminder due':adminNotice?'New date from your admin':'Coming up'}{due.length>1?' · '+due.length+' unread':''}</b>
   {path?<Link to={path}>{text}</Link>:<button className="announcement-link" onClick={openInbox}>{text}</button>}</div>
  <Btn className="outline" disabled={busy} onClick={()=>run('read',{id,due:at})}>Dismiss</Btn>
 </section>
}
