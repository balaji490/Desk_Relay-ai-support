import {useEffect,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ThumbsUp,ThumbsDown,Headset,Send,ListFilter,Ticket,Paperclip,Pencil} from 'lucide-react'
import {motion} from 'framer-motion'
import {useApp,Btn,Attach,upload,Header,Empty,date,type Row} from './ui'

function Rate({m}:{m:Row}){
 const {run,busy}=useApp()
 return <span className="actions">{[1,-1].map(n=><Btn key={n} disabled={busy} icon={n===1?ThumbsUp:ThumbsDown} label={n===1?'Helpful':'Not helpful'} aria-pressed={m.score===n} onClick={()=>run('rate',{id:m.id,score:n},'Rating saved')}/>)}</span>
}
export function Chat(){
 const {data,run,busy}=useApp(),go=useNavigate()
 const [q,set]=useState('')
 const bottom=useRef<HTMLDivElement>(null)
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'})},[data.history.length])
 async function send(){
 const r=await run('chat',{body:q})
 if(r?.ticket)go('/tickets/'+r.ticket,{state:r.body})
 if(r)set('')
 }
 return <div className="chat stack"><Header title="Chat with Relay" sub={data.mock?'Local mock AI · Answers from the knowledge base':'Answers from the knowledge base'}><Btn icon={Headset} className="outline" onClick={()=>go('/new',{state:{body:q}})}>Ask a human</Btn></Header>
 <div className="thread stack" aria-live="polite">
 {!data.history.length&&<div className="welcome stack"><div className="papers"/><h2>How can we help?</h2><p>Try a question or choose a topic.</p>{['How do I reset my password?','How can I download an invoice?','What are your shipping times?'].map(x=><Btn className="outline" key={x} onClick={()=>set(x)}>{x}</Btn>)}</div>}
 {data.history.map((m:Row)=><article className={'bubble '+(m.mine?'mine':'')} key={m.id}>{m.body}{m.source&&<><div><Link to={'/knowledge/'+m.source.id}>Source · {m.source.title}</Link></div><Rate m={m}/></>}</article>)}<div ref={bottom}/></div>
 <form className="composer actions" onSubmit={e=>{e.preventDefault();send()}}><input aria-label="Message" placeholder="Ask a question…" value={q} onChange={e=>set(e.target.value)} maxLength={3000}/><Btn type="submit" disabled={busy||!q.trim()} icon={Send} label="Send" className="primary"/></form></div>
}
const statuses=['Open','Pending','Resolved'],priorities=['Low','Normal','High','Urgent']
function select(label:string,items:string[],value:string,set:(x:string)=>void){
 return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>{items.map(x=><option key={x}>{x}</option>)}</select></label>
}
export function List(){
 const {data,staff,user}=useApp(),[filters,show]=useState(false),[status,set]=useState('All'),[priority,pick]=useState('Any'),[query,search]=useState(''),[owner,assign]=useState('Everyone')
 const customer=new URLSearchParams(location.search).get("customer")
 const rows=data.tickets.filter((t:Row)=>(!customer||String(t.customer)===customer)&&(status==='All'||t.status===status)&&(priority==='Any'||t.priority===priority)&&(owner==='Everyone'||(owner==='Mine'?t.agent===user.id:!t.agent))&&('#'+t.id+' '+t.subject+' '+data.people.find((x:Row)=>x.id===t.customer)?.name).toLowerCase().includes(query.toLowerCase()))
 return <div className="stack"><Header title={staff?'Inbox':'My tickets'} sub={rows.length+' conversations'}>{!staff&&<Link className="btn primary" to="/new" title="New ticket"><Ticket size={18}/>New ticket</Link>}</Header>
 <div className="actions"><input aria-label="Find tickets" className="flex-1" value={query} onChange={e=>search(e.target.value)} placeholder="Find a ticket…"/><Btn icon={ListFilter} className="outline" aria-expanded={filters} onClick={()=>show(!filters)}>Filters</Btn></div>
 {filters&&<div className="actions">{select('Status',['All',...statuses],status,set)}{select('Priority',['Any',...priorities],priority,pick)}{staff&&select('Assignment',['Everyone','Mine','Unassigned'],owner,assign)}</div>}
 {!rows.length&&<Empty text="No matching tickets"/>}
 <div>{rows.map((t:Row,i:number)=><motion.div key={t.id} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{delay:Math.min(i,8)*.032}}><Link className="ticket" to={'/tickets/'+t.id}><span className="flip">#{t.id}</span><div className="flex-1"><h3>{t.subject}</h3><small>{staff?data.people.find((p:Row)=>p.id===t.customer)?.name+' · ':''}{date(t.updated)}</small></div><small className={'priority '+t.priority}>{t.priority}</small><span className={'badge '+t.status}>{t.status}</span></Link></motion.div>)}</div></div>
}
export function Conversation({id,state}:{id?:number,state:any}){
 const {run,data,staff,busy,user,notify}=useApp(),go=useNavigate()
 const t=data.tickets.find((x:Row)=>x.id===id)
 const [body,set]=useState<string>(state?.body||''),[file,attach]=useState<File>(),[note,toggle]=useState(false),[subject,title]=useState(''),[draft,save]=useState('')
 const bottom=useRef<HTMLDivElement>(null)
 const messages=data.messages.filter((m:Row)=>m.ticket===id)
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'})},[messages.length])
 if(id&&!t)return <Empty text="Ticket unavailable"/>
 const update=(d:Row)=>run('update',{...d,id},'Ticket updated')
 async function submit(){
 try{
 const r=await run(t?'reply':'ticket',{id,body,subject,internal:note,...await upload(file)},note?'Note saved':t?'Reply sent':'Ticket opened')
 if(r){set('');save('');attach(undefined);if(!id)go('/tickets/'+r.id)}
 }catch(e){notify(String(e))}
 }
 async function suggest(){
 const r=await run('suggest',{id})
 if(r){set(r.body);save(r.body);toggle(false);if(r.uncertain)notify('No matching source. Review this holding reply.')}
 }
 return <div className="stack"><Link to={staff?'/inbox':'/tickets'}>Back to {staff?'inbox':'my tickets'}</Link>
 <Header title={t?t.subject:'New ticket'} sub={t?'#'+id+' · '+t.status+' · '+t.priority+' priority':'Send your question to our support team.'}/>
 {typeof state==='string'&&<p className="notice">{state}</p>}
 {t&&staff&&<div className="actions">{select('Status',statuses,t.status,status=>update({status}))}{select('Priority',priorities,t.priority,priority=>update({priority}))}
 <label>Assigned to<select value={t.agent||''} onChange={e=>update({agent:Number(e.target.value)||null})}><option value="">Unassigned</option>{data.people.filter((p:Row)=>p.role!=='customer').map((p:Row)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>}
 {t?.approval&&<div className="notice actions">Agent approval · {t.approval}{staff&&t.approval==='Pending'&&['Approved','Declined'].map(x=><Btn key={x} onClick={()=>update({approval:x})} className="outline">{x==='Approved'?'Approve':'Decline'}</Btn>)}</div>}
 {t&&<div className="thread stack">{messages.map((m:Row)=><article key={m.id} className={'bubble '+(m.internal?'note':m.author===user.id?'mine':'')}><small>{m.name} · {date(m.created)} {m.internal?'· Private note':''}</small><p>{m.body}</p>{m.file&&<a className="actions" title="Download attachment" href={'/api/files/'+m.file.id}><Paperclip size={16}/>{m.file.name}</a>}{!staff&&m.author!==user.id&&<Rate m={m}/>}</article>)}<div ref={bottom}/></div>}
 <form className="stack panel" onSubmit={e=>{e.preventDefault();submit()}}>
 {!t&&<label>Subject<input required value={subject} onChange={e=>title(e.target.value)} maxLength={120}/></label>}
 {staff&&<div className="actions"><Btn aria-pressed={!note} onClick={()=>toggle(false)}>Reply</Btn><Btn aria-pressed={note} onClick={()=>toggle(true)}>Internal note</Btn><Btn icon={Pencil} disabled={busy||!!body} onClick={suggest}>Suggest reply</Btn></div>}
 <label>{note?'Private note · staff only':t?'Your reply':'Description'}<textarea rows={t?3:6} required maxLength={6000} placeholder="Write a message…" value={body} onChange={e=>set(e.target.value)}/></label>
 {draft&&<small>Edit the suggested reply before sending.</small>}
 <div className="line wrap"><Attach file={file} set={attach}/><Btn type="submit" className="primary" icon={Send} disabled={busy||!body.trim()||body.trim()===draft.trim()}>{note?'Save note':t?'Send reply':'Submit ticket'}</Btn></div></form></div>
}
