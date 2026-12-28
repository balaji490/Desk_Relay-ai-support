import {useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {CalendarPlus,Download,Pencil,Trash2,Plus,Send,Megaphone,FileText} from 'lucide-react'
import {useApp,Btn,Modal,Header,type Row} from './ui'
import {DesktopAlerts} from './ReminderAlerts'

import './policies.css'

const kinds=['Deadline','Project','Holiday','Reminder']
const leads=[[0,'At the event'],[15,'15 minutes before'],[60,'1 hour before'],[1440,'1 day before'],[10080,'1 week before']]
const now=()=>Math.floor(Date.now()/1000)
const time=(n:number)=>new Date(n*1000).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST'
const local=(n:number)=>new Date((n+19800)*1000).toISOString().slice(0,16)
const utc=(n:number)=>new Date(n*1000).toISOString().slice(0,19).replace(/[:-]/g,'')+'Z'
function ical(e:Row){
 const clean=(s:string)=>s.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/[\r\n]+/g,'\\n')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Relay//Personal calendar//EN','BEGIN:VEVENT',
  'UID:relay-'+e.id+'-'+e.start+'@relay.local','DTSTAMP:'+utc(now()),'DTSTART:'+utc(e.start),'DTEND:'+utc(e.start+1800),
  'SUMMARY:'+clean(e.title),'DESCRIPTION:'+clean(e.section?'Cedar Lane Labs (fictional) · '+e.kind:e.kind),
  'BEGIN:VALARM','TRIGGER:-PT'+e.lead+'M','ACTION:DISPLAY','DESCRIPTION:'+clean(e.title),'END:VALARM','END:VEVENT','END:VCALENDAR','']
 const enc=new TextEncoder()
 const folded=lines.map(line=>{
  let out='',width=0
  for(const c of line){const n=enc.encode(c).length;if(width+n>74){out+='\r\n ';width=1}out+=c;width+=n}
  return out
 }).join('\r\n')
 const url=URL.createObjectURL(new Blob([folded],{type:'text/calendar;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download='relay-'+e.id+'.ics';a.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function google(e:Row){
 const fields=new URLSearchParams({action:'TEMPLATE',text:e.title,dates:utc(e.start)+'/'+utc(e.start+1800),ctz:'Asia/Kolkata',details:e.section?'Cedar Lane Labs (fictional)':e.kind})
 return 'https://calendar.google.com/calendar/render?'+fields
}
export function Handbook(){
 const {data,admin,run,busy}=useApp(),book=data.handbook
 const [q,set]=useState(''),[adding,add]=useState(false),[deleting,remove]=useState<Row>()
 if(!book)return <p>Restart Relay to load the handbook.</p>
 const rows=book.sections.filter((s:Row)=>(s.title+' '+s.body).toLowerCase().includes(q.trim().toLowerCase()))
 const company=rows.filter((s:Row)=>s.article),samples=rows.filter((s:Row)=>!s.article)
 const card=(s:Row)=><article key={s.id} id={s.id} className="panel stack">
  <div className="line"><h3>{s.title}</h3>
   {admin&&<Btn className="policy-remove" icon={Trash2} label={'Delete '+s.title} onClick={()=>remove(s)}>Delete</Btn>}
  </div>
  <p>{s.body}</p>
  {book.events.filter((ev:Row)=>ev.section===s.id).map((ev:Row)=><div key={ev.title} className="line wrap date-row"><div><b>{ev.title}</b><small>{time(ev.start)}</small></div>
   {ev.start>now()&&<Link className="btn outline" to="/calendar" state={{draft:{...ev,title:'Sample · '+ev.title}}} title={'Review '+ev.title}><CalendarPlus size={17}/>Remind me</Link>}</div>)}
 </article>
 return <div className="stack book">
  <Header model="journal" title="Policies" sub="Customers can ask Relay about these policies in chat.">
   <div className="actions"><Link className="btn outline" to="/calendar">Calendar</Link>
    {admin&&<Btn icon={Plus} className="primary" onClick={()=>add(true)}>Add policy</Btn>}</div>
  </Header>
  <input type="search" aria-label="Search policies" placeholder="Search by title or policy text" value={q} onChange={e=>set(e.target.value)}/>
  {(!q||company.length>0)&&<section className="stack">
   <h2>Company policies <small>{company.length}</small></h2>
   {company.length?company.map(card):<div className="policy-empty line"><FileText/><div><b>No company policies yet</b><p>{admin?'Add your first policy to give Relay a company source for answers.':'An administrator can publish company policies here.'}</p></div></div>}
  </section>}
  {samples.length>0&&<section className="stack">
   <div><h2>Sample policies <small>{samples.length}</small></h2><p>{book.name} · {book.edition} edition</p></div>
   {samples.map(card)}
  </section>}
  {!rows.length&&q&&<p>No matching policies.</p>}
  {adding&&<Modal title="Add policy" close={()=>add(false)}>
   <form className="stack" onSubmit={async e=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    if(await run('addPolicy',{title:form.get('title'),body:form.get('body')},'Policy added')){set('');add(false)}
   }}>
    <label>Policy title<input required name="title" placeholder="Annual leave" maxLength={120}/></label>
    <label>Policy text<textarea name="body" rows={7} placeholder="Include who is covered, the rules and any exceptions." required maxLength={60000}/></label>
    <small>Relay can use this policy in customer answers as soon as you add it.</small>
    <div className="actions"><Btn className="primary" type="submit" disabled={busy}>Add policy</Btn><Btn onClick={()=>add(false)}>Cancel</Btn></div>
   </form>
  </Modal>}
  {deleting&&<Modal title="Delete policy?" close={()=>remove(undefined)}>
   <p>Delete <strong>{deleting.title}</strong> from {deleting.article?'company policies':'the sample handbook'}? Relay will stop using this source in new answers. Previous chats will stay intact.</p>
   <div className="actions"><Btn className="outline" onClick={()=>remove(undefined)}>Cancel</Btn>
    <Btn className="danger" disabled={busy} onClick={async()=>{
     const target=deleting.article?{id:deleting.article}:{section:deleting.id}
     if(await run('deletePolicy',{...target,title:deleting.title,confirmed:true},'Policy deleted'))remove(undefined)
    }}>Delete policy</Btn></div>
  </Modal>}
 </div>
}

function Announce({close}:{close:()=>void}){
 const {data,run,notify,busy}=useApp()
 const count=data.people.filter((p:Row)=>p.role==='customer'&&p.active).length
 const [kind,choose]=useState('Announcement'),[title,setTitle]=useState(''),[body,setBody]=useState(''),[date,setDate]=useState('')
 const [review,preview]=useState<number>()
 const start=date?Date.parse(date+':00+05:30')/1000:undefined
 const audience=(n:number)=>n+' active customer'+(n===1?'':'s')
 return <Modal title={review===undefined?'Notify customers':'Review notification'} close={close}>
  {review===undefined?<form className="stack" onSubmit={e=>{e.preventDefault();preview(count)}}>
   <div className="audience"><Megaphone size={19}/>{count?'To '+audience(count):'No active customers to notify'}</div>
   <label>Notification type<select value={kind} onChange={e=>choose(e.target.value)}>
    {['Announcement','Deadline','Party'].map(t=><option key={t}>{t}</option>)}</select></label>
   <label>Title<input required value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="What should customers know?"/></label>
   <label>Message (optional)<textarea rows={3} value={body} onChange={e=>setBody(e.target.value)} maxLength={1500} placeholder="Share details, location or instructions"/></label>
   <label>Date and time (IST){kind==='Announcement'?' · Optional':''}<input type="datetime-local" min={local(now()+60)} required={kind!=='Announcement'} value={date} onChange={e=>setDate(e.target.value)}/></label>
   <small>Customers receive a notification now. Adding a date also puts it on their calendars and alerts them at that time.</small>
   <div className="actions"><Btn className="primary" type="submit" disabled={!count||!title.trim()}>Review notification</Btn><Btn onClick={close}>Cancel</Btn></div>
  </form>:<>
   <div className="notice-preview stack"><small>{kind}{start?' · '+time(start):''}</small><h3>{title}</h3>{body&&<p>{body}</p>}</div>
   <p>{review!==count?'The recipient count changed. Go back and review it again.':'Send now to '+audience(review)+'?'}</p>
   <div className="actions"><Btn icon={Send} className="primary" disabled={busy||review!==count} onClick={async()=>{
    const result=await run('announce',{kind,start,title,body,count:review,confirmed:true})
    if(result){notify('Sent to '+audience(result.sent));close()}
   }}>Send notification</Btn><Btn disabled={busy} onClick={()=>preview(undefined)}>Back</Btn></div>
  </>}
 </Modal>
}

export function Schedule(){
 const [sending,compose]=useState(false)
 const {data,busy,run,staff,admin}=useApp(),loc=useLocation(),go=useNavigate()
 const [draft,edit]=useState<Row|undefined>(loc.state?.draft)
 const [deleting,remove]=useState<Row>()
 const [kind,filter]=useState("All"),[past,include]=useState(false)
 if(!data.calendar)return <p>Restart Relay to load your calendar.</p>
 const close=()=>{edit(undefined);if(loc.state)go('/calendar',{replace:true})}
 const clock=data.clock??now()
 const rows=data.calendar.filter((e:Row)=>loc.hash==='#event'+e.id||((kind==='All'||kind===e.kind)&&(past||e.start>=clock||!e.seen)))
 return <div className="stack agenda">
 <Header model="calendar" title="Calendar" sub="Your dates · India Standard Time"><div className="actions">
 {admin&&<Btn icon={Megaphone} className="outline" onClick={()=>compose(true)}>Notify customers</Btn>}
 <Btn icon={CalendarPlus} className="primary" onClick={()=>edit({})}>New reminder</Btn></div></Header>
 {sending&&<Announce close={()=>compose(false)}/>}
 <DesktopAlerts/>
 <div className="actions">{['All',...kinds,...['Party','Announcement'].filter(t=>data.calendar.some((e:Row)=>e.kind===t))].map(x=><Btn className="outline" key={x} aria-pressed={x===kind} onClick={()=>filter(x)}>{x}</Btn>)}</div>
 <div className="line wrap"><h2>{past?'All dates':'Due & upcoming'}</h2><Btn onClick={()=>include(!past)}>{past?'Hide past dates':'Show past dates'}</Btn></div>
 {!rows.length&&<div className="panel stack"><h3>No matching dates</h3><p>Add a reminder for a date you want to remember.</p>{staff&&<Link to="/policies#dates">View sample dates</Link>}</div>}
 {rows.map((e:Row)=><article id={'event'+e.id} key={e.id} className="panel stack">
 <div className="line wrap"><small>{e.kind}{e.broadcast?' · From admin':''}{e.section?' · Fictional example':''}</small><small className={e.due<=clock&&!e.seen?'badge':''}>{e.start<=clock?(e.seen?'Past':'Reminder due'):!e.broadcast&&e.alert<=clock?'Coming up':'Reminder set'}</small></div>
 <div><h2>{e.title}</h2><p>{time(e.start)}</p>{e.details&&<p className="event-details">{e.details}</p>}<small>{e.lead?'Advance alert · '+time(e.alert):'Alert at event time'}</small></div>
 <div className="actions">
 <Btn icon={Download} className="outline" onClick={()=>ical(e)}>Export .ics</Btn>
 <a target="_blank" rel="noopener noreferrer" className="btn outline" href={google(e)} title="Review in Google Calendar">Google Calendar</a>
 {!e.broadcast&&<><Btn icon={Pencil} label={'Edit '+e.title} onClick={()=>edit(e)}/>
 <Btn icon={Trash2} label={'Remove '+e.title} onClick={()=>remove(e)}/></>}
 </div>
 </article>)}
 <p>For alerts when Relay is closed, save a copy in Google Calendar or import the .ics file and check your calendar’s notification settings. Copies do not sync changes.</p>
 {draft&&<Modal title={draft.id?'Edit reminder':'New reminder'} close={close}>
 <form className="stack" onSubmit={async event=>{
   event.preventDefault()
   const form=new FormData(event.currentTarget)
   const start=Date.parse(String(form.get('date'))+':00+05:30')/1000
   const r=await run('reminder',{id:draft.id,section:draft.section,title:form.get('title'),start,kind:form.get('kind'),lead:Number(form.get('lead'))},'Reminder saved')
   if(r){filter('All');close()}
 }}>
 {draft.section&&<p className="notice">This date comes from the fictional handbook. Save only if you want a personal reminder.</p>}
 <label>Event name<input name="title" required maxLength={120} defaultValue={draft.title}/></label>
 <label>Type<select name="kind" defaultValue={draft.kind||'Reminder'}>{kinds.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Date and time (IST)<input required name="date" type="datetime-local" min={local(now())} defaultValue={draft.start?local(draft.start):''}/></label>
 <label>Notify me<select name="lead" defaultValue={draft.lead??0}>{leads.map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></label>
 <small>Relay alerts you at the event time. If you choose an advance alert, you’ll also hear from Relay earlier. An overdue advance alert appears immediately.</small>
 <Btn type="submit" className="primary" disabled={busy}>Save reminder</Btn>
 </form></Modal>}
 {deleting&&<Modal title="Remove this reminder?" close={()=>remove(undefined)}>
 <p>{deleting.title} will be removed from Relay. Calendar copies are separate.</p>
 <Btn className="danger" disabled={busy} onClick={async()=>{if(await run('removeReminder',{id:deleting.id},'Reminder removed'))remove(undefined)}}>Remove reminder</Btn>
 </Modal>}
 </div>
}
