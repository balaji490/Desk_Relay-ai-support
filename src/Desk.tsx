import {useEffect,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ThumbsUp,ThumbsDown,Headset,Send,ListFilter,Ticket,Paperclip,Pencil,X,LogOut,MessageSquare} from 'lucide-react'
import {motion} from 'framer-motion'
import {useApp,Btn,Modal,Attach,upload,Header,Empty,date,type Row} from './ui'

function Rate({m}:{m:Row}){
 const {run,busy}=useApp()
 return <span className="actions">{[1,-1].map(n=><Btn key={n} disabled={busy} icon={n===1?ThumbsUp:ThumbsDown} label={n===1?'Helpful':'Not helpful'} aria-pressed={m.score===n} onClick={()=>run('rate',{id:m.id,score:n},'Rating saved')}/>)}</span>
}
export function Chat(){
 const {data,run,busy,notify,logout}=useApp(),go=useNavigate()
 const [q,set]=useState('')
 const [file,attach]=useState<File>()
 const [selected,pick]=useState<number|null>(()=>Number(new URLSearchParams(location.search).get("file"))||null)
 const [dialog,show]=useState('')
 const [waiting,wait]=useState('')
 const bottom=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null)
 const files:Row[]=data.files||[]
 const current=files.find(f=>f.id===selected)
 const last=data.history.at(-1)?.id
 useEffect(()=>{
   const thread=bottom.current?.parentElement
   if(!thread)return
   const end=()=>{thread.scrollTop=thread.scrollHeight}
   end()
   const observer=new ResizeObserver(end)
   observer.observe(thread)
   return ()=>observer.disconnect()
 },[last,waiting])
 function choose(id:number|null){
   attach(undefined);pick(id);show('')
   if(location.search)go('/chat',{replace:true})
 }
 async function send(){
   if(waiting||busy||(!q.trim()&&!file))return
   const question=q.trim()||'Summarize this file'
   wait(question)
   try{
     const r=await run('chat',{mode:'auto',body:question,file:file?undefined:current?.id,...await upload(file)})
     if(r){set('');if(r.file)choose(r.file)}
   }catch(e){notify((e as Error).message)}finally{wait('')}
 }
 function actions(s:Row){
   if(s?.action==='logout')return <Btn icon={LogOut} onClick={()=>show('logout')}>Log out</Btn>
   if(s?.action==='reply')return <Link to="/tickets" className="btn outline">My tickets</Link>
   if(s?.action==='profile')return <Link to="/profile" className="btn outline">Open profile</Link>
   if(s?.action==='review'||s?.action==='ticket')return <Link to="/new" state={{body:s.question||''}} className="btn outline">{s.action==='review'?'Request review':'New ticket'}</Link>
   if(s?.action==='file')return <Btn icon={Paperclip} onClick={()=>input.current?.click()}>Choose a file</Btn>
 }
 if(!data.chatEngine)return <Empty text="Restart Relay using start-relay.cmd, then use the new browser window for file chat."/>
 return <div className="chat stack">
 <Header title="Chat with Relay" sub={data.chatEngine}><Btn icon={Headset} className="outline" onClick={()=>go('/new',{state:{body:q}})}>Ask a human</Btn></Header>
 <div className="thread stack" aria-live="polite">
 {!data.history.length&&!waiting&&<div className="welcome stack"><div className="papers"/><h2>What’s on your mind?</h2><p>Ask a question or bring a document.</p><div className="actions examples">
 <Btn icon={Paperclip} className="outline" onClick={()=>input.current?.click()}>Read a file</Btn>
 {['How do I log out?','How do I reply to a ticket?'].map(x=><Btn className="outline" key={x} onClick={()=>set(x)}>{x}</Btn>)}</div></div>}
 {data.history.map((m:Row)=>{
   const s=m.source
   return <article className={'bubble '+(m.mine?'mine':'')} key={m.id}>
   {m.mine&&s?.file&&<small className="actions"><Paperclip size={14}/>{s.title}</small>}
   {m.body}
   {!m.mine&&s&&<>
   {s.id&&<div><Link to={'/knowledge/'+s.id}>Source · {s.title}</Link></div>}
   {s.file&&<div className="doc-source"><a href={'/api/files/'+s.file}>{s.title}</a>
     {s.pages?.length>0&&s.title.toLowerCase().endsWith('.pdf')&&<span> · Page {s.pages.join(', ')}</span>}
     {s.quote&&<details><summary>View passage</summary><p>{s.quote}</p></details>}
     {current?.id!==s.file&&<Btn onClick={()=>choose(s.file)}>Ask about this file</Btn>}
   </div>}
   {actions(s)}
   <footer className="line wrap"><small>{s.engine||'Knowledge base'}</small><Rate m={m}/></footer></>}
   </article>})}
 {waiting&&<><article className="bubble mine">{waiting}</article><small role="status">{file||current?'Reading your file…':'Preparing an answer…'}</small></>}
 <div ref={bottom}/></div>
 <form className="chat-form" onSubmit={e=>{e.preventDefault();send()}}>
 <div className="file-line actions">
 {file||current?<><small>Using <b>{file?.name||current?.name}</b></small><Btn disabled={!!waiting} icon={X} label="Detach file" onClick={()=>choose(null)}/></>:<small>PDF, image, DOCX, CSV, TXT or MD · 3 MB</small>}
 {files.length>0&&<Btn disabled={!!waiting} icon={Paperclip} onClick={()=>show('files')}>My uploads</Btn>}
 </div>
 <div className="composer actions">
 <input ref={input} type="file" hidden accept=".pdf,.txt,.md,.csv,.docx,.png,.jpg,.jpeg" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f){if(f.size>3145728){notify('Choose a file up to 3 MB.');return}pick(null);attach(f)}}}/>
 <Btn icon={Paperclip} label="Attach file" disabled={!!waiting} onClick={()=>input.current?.click()}/>
 <input aria-label="Message" placeholder={file||current?'Ask about this file…':'Message Relay…'} value={q} disabled={!!waiting} onChange={e=>set(e.target.value)} maxLength={3000}/>
 <Btn type="submit" disabled={busy||!!waiting||(!q.trim()&&!file)} icon={Send} label="Send" className="primary"/></div>
 </form>
 {dialog==='files'&&<Modal title="My uploads" close={()=>show('')}><p>Choose a file from your chats or tickets. Detach it to return to general chat.</p><div className="options">{files.map(f=><Btn icon={Paperclip} key={f.id} onClick={()=>choose(f.id)}>{f.name}</Btn>)}</div></Modal>}
 {dialog==='logout'&&<Modal title="Log out?" close={()=>show('')}><Btn className="primary" onClick={()=>logout(false)}>This device</Btn><Btn className="outline" onClick={()=>logout(true)}>All devices</Btn></Modal>}
 </div>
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
 {t&&<div className="thread stack">{messages.map((m:Row)=><article key={m.id} className={'bubble '+(m.internal?'note':m.author===user.id?'mine':'')}><small>{m.name} · {date(m.created)} {m.internal?'· Private note':''}</small><p>{m.body}</p>{m.file&&<a className="actions" title="Download attachment" href={'/api/files/'+m.file.id}><Paperclip size={16}/>{m.file.name}</a>}{!staff&&m.author===user.id&&m.file&&/\.(pdf|md|txt|png|jpe?g)$/i.test(m.file.name)&&<Link to={'/chat?file='+m.file.id} className="btn outline"><MessageSquare size={16}/>Ask Relay about this file</Link>}{!staff&&m.author!==user.id&&<Rate m={m}/>}</article>)}<div ref={bottom}/></div>}
 <form className="stack panel" onSubmit={e=>{e.preventDefault();submit()}}>
 {!t&&<label>Subject<input required value={subject} onChange={e=>title(e.target.value)} maxLength={120}/></label>}
 {staff&&<div className="actions"><Btn aria-pressed={!note} onClick={()=>toggle(false)}>Reply</Btn><Btn aria-pressed={note} onClick={()=>toggle(true)}>Internal note</Btn><Btn icon={Pencil} disabled={busy||!!body} onClick={suggest}>Suggest reply</Btn></div>}
 <label>{note?'Private note · staff only':t?'Your reply':'Description'}<textarea rows={t?3:6} required maxLength={6000} placeholder="Write a message…" value={body} onChange={e=>set(e.target.value)}/></label>
 {draft&&<small>Edit the suggested reply before sending.</small>}
 <div className="line wrap"><Attach file={file} set={attach}/><Btn type="submit" className="primary" icon={Send} disabled={busy||!body.trim()||body.trim()===draft.trim()}>{note?'Save note':t?'Send reply':'Submit ticket'}</Btn></div></form></div>
}
