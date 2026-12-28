import avatar from './art/terminal-small.webp'
import {Terminal} from './Terminal'
import {useEffect,useRef,useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {streamChat} from './stream'
import {Copy,ThumbsUp,ThumbsDown,Headset,Send,Globe2,Plus,Clock3,BookOpen,CalendarDays,ListFilter,Ticket,Paperclip,Pencil,X,LogOut,MessageSquare} from 'lucide-react'
import {Grid} from './Grid'
import {useApp,Btn,Modal,Attach,upload,Header,Empty,Miniature,date,type Row} from './ui'

export function Rate({m}:{m:Row}){
 const {run,busy}=useApp()
 const src=m.source
 if(src?.ticket)return <small>Previous chat request</small>
 if(src?.outcome==='unhelpful')return <small>Feedback saved</small>
 if(src?.outcome==='resolved')return <small>✓ Closed · Helpful</small>
 if(src?.outcome && src.outcome!=='pending')return null
 if(src?.outcome==='pending')return <div className="actions"><b>Did it help?</b>{[1,-1].map(score=><Btn className="outline" key={score} disabled={busy} onClick={()=>run('rate',{id:m.id,score},score===1?'Question closed':'Feedback saved')}>{score===1?'Yes':'No'}</Btn>)}</div>
 return <span className="actions">{[1,-1].map(n=><Btn key={n} disabled={busy} icon={n===1?ThumbsUp:ThumbsDown} label={n===1?'Helpful':'Not helpful'} aria-pressed={m.score===n} onClick={()=>run('rate',{id:m.id,score:n},'Rating saved')}/>)}</span>
}
export function Chat(){
 const {data,busy,notify,logout,me,refetch,user}=useApp(),go=useNavigate()
 const loc=useLocation()
 const [q,set]=useState<string>(loc.state?.question||'')
 const [file,attach]=useState<File>()
 const [selected,pick]=useState<number|null>(()=>Number(new URLSearchParams(location.search).get("file"))||null)
 const [dialog,show]=useState('')
 const [waiting,wait]=useState('')
 const [partial,append]=useState(''),[online,lookup]=useState(false),[fresh,reset]=useState(false)
 const [older,expand]=useState(false)
 const draft=useRef<HTMLTextAreaElement>(null)
 const history:Row[]=data.history
 // Keep old auto-ticket replies available under Show earlier messages.
 const boundary=history.reduce((pos,m,i)=>m.mine&&m.source?.fresh?i:!m.mine&&m.source?.ticket?i+1:pos,0)
 const messages=fresh?[]:older?history:history.slice(boundary)
 const empty=!messages.length&&!waiting
 const [error,fail]=useState('')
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
 },[last,waiting,partial,fresh])
 function choose(id:number|null){
   attach(undefined);pick(id);show('');lookup(false)
   if(loc.search)go('/chat',{replace:true})
 }
 async function send(){
   if(waiting||busy||(!q.trim()&&!file))return
   const question=q.trim()||'Summarize this file'
   wait(question);append('');fail('')
   try{
     const r=await streamChat({mode:'auto',body:question,fresh,online:online&&!file&&!current,file:file?undefined:current?.id,...await upload(file)},me.csrf,(chunk)=>append(prev=>prev+chunk))
     if(r){await refetch();set('');reset(false);lookup(false);if(r.file)choose(r.file)}
   }catch(e){fail((e as Error).message)}finally{wait('');append('');window.setTimeout(()=>draft.current?.focus(),0)}
 }
 function actions(s:Row){
   if(s?.caseId&&!data.tickets.some((t:Row)=>t.id===s.caseId))return null
   if(s?.caseId)return <Link to={'/tickets/'+s.caseId} className="btn outline">View ticket #{s.caseId}</Link>
   if(s?.action==='knowledge')return <Link to="/knowledge" className="btn outline">Open Knowledge</Link>
   if(s?.action==='schedule')return <Link to="/calendar" state={{draft:s.suggestion}} className="btn outline">Review reminder</Link>
   if(s?.action==='calendar')return <Link to="/calendar" className="btn outline">Open calendar</Link>
   if(s?.action==='logout')return <Btn icon={LogOut} onClick={()=>show('logout')}>Log out</Btn>
   if(s?.action==='reply')return <Link to="/tickets" className="btn outline">My tickets</Link>
   if(s?.action==='profile')return <Link to="/profile" className="btn outline">Open profile</Link>
   if(s?.action==='review'||s?.action==='ticket')return <Link to="/new" state={{body:s.question||''}} className="btn outline">{s.action==='review'?'Request review':'New ticket'}</Link>
   if(s?.action==='file')return <Btn icon={Paperclip} onClick={()=>input.current?.click()}>Choose a file</Btn>
 }
 if(!data.chatEngine)return <Empty text="Restart Relay using start-relay.cmd, then use the new browser window for file chat."/>
 return <div className="chat stack">
 <header className="desk-head line wrap"><div className="chat-title">
 {!empty&&<img alt="" className={waiting?'responding':''} src={avatar}/>}
 <h1>Chat with Relay</h1><small>{data.chatEngine}</small></div><div className="actions">
 <Btn icon={Plus} disabled={!!waiting} onClick={()=>{reset(true);expand(false);set('');choose(null);lookup(false);fail('');draft.current?.focus()}}>New chat</Btn>
 <Btn icon={Headset} className="outline" disabled={busy||!!waiting} onClick={()=>go('/new',{state:{body:file||current?'':q.trim()}})}>Ask a human</Btn></div></header>
 <div className="thread stack" aria-live="polite">
 {(fresh||boundary>0)&&history.length>0&&!waiting&&!older&&<Btn className="earlier" icon={Clock3} onClick={()=>{reset(false);expand(true)}}>Show earlier messages</Btn>}
 {empty&&<div className="start-chat">
 <Terminal compact/>
 <h2>Hi, {user.name.split(' ')[0]}. <span>How can I help?</span></h2>
 <p>Ask a question or bring a document.</p>
 <div className="shortcuts">
 <Btn label="Read a file" onClick={()=>input.current?.click()}><Miniature kind="mail"><Paperclip size={18}/></Miniature>Read a file</Btn>
 <Btn label="Deadlines" onClick={()=>{set('What are my upcoming deadlines?');draft.current?.focus()}}><Miniature kind="calendar"><CalendarDays size={18}/></Miniature>Deadlines</Btn>
 <Btn label="Guides" onClick={()=>go('/knowledge')}><Miniature kind="journal"><BookOpen size={18}/></Miniature>Guides</Btn>
 <Btn label="My tickets" onClick={()=>go('/tickets')}><Miniature kind="ticket"><MessageSquare size={18}/></Miniature>My tickets</Btn></div>
 </div>}
 {messages.map((m:Row)=>{

   const s=m.source
   return <article className={'bubble '+(m.mine?'mine':'')} key={m.id}>
   {!m.mine&&<div className="byline"><span className="relay-sign" aria-hidden/>Relay<Btn icon={Copy} className="copy-answer" label="Copy answer" onClick={async()=>{try{await navigator.clipboard.writeText(m.body);notify('Answer copied')}catch{notify('Select the answer text to copy it.')}}}/></div>}
   {m.mine&&s?.file&&<small className="actions"><Paperclip size={14}/>{s.title}</small>}
   {m.body}
   {!m.mine&&s&&<>
   {s.url&&<div><a href={s.url} target="_blank" rel="noreferrer">Source · {s.title} ↗</a></div>}
   {s.kind==='policy'&&<div className="policy-source">Sample handbook · {s.title}</div>}
   {s.companyPolicy?<div className="policy-source">Company policy · {s.title}</div>:s.id&&<div><Link to={'/knowledge/'+s.id}>Source · {s.title}</Link></div>}
   {!s.file&&s.quote&&s.quote!==m.body&&<div className="doc-source"><details><summary>View passage</summary><p>{s.quote}</p></details></div>}
   {s.file&&<div className="doc-source"><a href={'/api/files/'+s.file}>{s.title}</a>
     {s.pages?.length>0&&s.title.toLowerCase().endsWith('.pdf')&&<span> · Page {s.pages.join(', ')}</span>}
     {s.quote&&<details><summary>View passage</summary><p>{s.quote}</p></details>}
     {current?.id!==s.file&&<Btn onClick={()=>choose(s.file)}>Ask about this file</Btn>}
   </div>}
   {actions(s)}
   <footer className="line wrap"><small>{s.engine||'Knowledge base'}{s.checked?' · '+date(s.checked):''}</small><Rate m={m}/></footer></>}
   </article>})}
 {waiting&&<><article className="bubble mine">{waiting}</article><article className="bubble sending"><div className="byline"><span className="relay-sign"/>Relay <span aria-hidden="true" className="thinking"><i/><i/><i/></span></div>{partial||<small role="status">{file||current?'Reading your file…':online?'Looking up the source…':'Working on it…'}</small>}</article></>}
 <div ref={bottom}/></div>
 <form className="chat-form" onSubmit={e=>{e.preventDefault();send()}}>
 {error&&<p role="alert" className="notice">{error}</p>}
 {file||current?<div className="file-line actions"><small>Using <b>{file?.name||current?.name}</b></small><Btn disabled={!!waiting} icon={X} label="Detach file" onClick={()=>choose(null)}/></div>:null}
 {online&&!file&&!current&&<small className="public-tip">Public topics go to Wikipedia and current weather to Open-Meteo. Leave personal details out.</small>}
 <textarea ref={draft} rows={2} aria-label="Message" placeholder={file||current?'Ask about this file…':online?'Look up a topic or ask for weather in a city…':'Message Relay…'} value={q} disabled={!!waiting} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}} onChange={e=>set(e.target.value)} maxLength={3000}/>
 <div className="composer actions">
 <input ref={input} type="file" hidden accept=".pdf,.txt,.md,.csv,.docx,.png,.jpg,.jpeg" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f){if(f.size>3145728){notify('Choose a file up to 3 MB.');return}lookup(false);pick(null);attach(f)}}}/>
 <Btn icon={Paperclip} label="Attach file" disabled={!!waiting} onClick={()=>input.current?.click()}/>
 {!file&&!current&&<Btn icon={Globe2} aria-pressed={online} disabled={!!waiting} onClick={()=>lookup(!online)}>Public lookup</Btn>}
 {files.length>0&&<Btn disabled={!!waiting} className="uploads" onClick={()=>show('files')}>My uploads</Btn>}
 <Btn type="submit" disabled={busy||!!waiting||(!q.trim()&&!file)} icon={Send} label="Send" className="primary"/></div>
 </form>
 <small className="chat-note">{waiting?'You can continue when the reply is ready.':'Only submitted tickets go to My tickets.'}</small>
 {dialog==='files'&&<Modal title="My uploads" close={()=>show('')}><p>Choose a file from your chats or tickets. Detach it to return to general chat.</p><div className="options">{files.map(f=><Btn icon={Paperclip} key={f.id} onClick={()=>choose(f.id)}>{f.name}</Btn>)}</div></Modal>}
 {dialog==='logout'&&<Modal title="Log out?" close={()=>show('')}><Btn className="primary" onClick={()=>logout(false)}>This device</Btn><Btn className="outline" onClick={()=>logout(true)}>All devices</Btn></Modal>}
 </div>
}
const statuses=['Open','Pending','Resolved'],priorities=['Low','Normal','High','Urgent']
function select(label:string,items:string[],value:string,set:(x:string)=>void){
 return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>{items.map(x=><option key={x}>{x}</option>)}</select></label>
}
export function List(){
 const {data,staff,user}=useApp(),mine=staff&&new URLSearchParams(location.search).get('owner')==='Mine',[filters,show]=useState(mine),[status,set]=useState('All'),[priority,pick]=useState('Any'),[owner,assign]=useState(mine?'Mine':'Everyone')
 const customer=new URLSearchParams(location.search).get("customer")
 const [category,selectCategory]=useState('All')
 const queue=new URLSearchParams(location.search).get("queue")
 const rows=data.tickets.filter((t:Row)=>(category==='All'||t.category===category)&&(queue==="approval"?t.approval==="Pending":queue==="unassigned"?!t.agent&&t.status!=="Resolved":true)&&(!customer||String(t.customer)===customer)&&(status==='All'||t.status===status)&&(priority==='Any'||t.priority===priority)&&(owner==='Everyone'||(owner==='Mine'?t.agent===user.id:!t.agent)))
 return <div className="stack"><Header model="ticket" title={staff?'Tickets':'My tickets'} sub={staff?rows.length+' tickets':'Only tickets you submit appear here.'}>{!staff&&<Link className="btn primary" to="/new" title="New ticket"><Ticket size={18}/>New ticket</Link>}</Header>
 {(queue||customer)&&<Link to="/inbox">Show all tickets</Link>}
 <Btn icon={ListFilter} className="outline" aria-expanded={filters} onClick={()=>show(!filters)}>Filters</Btn>
 {filters&&<div className="actions">{select('Status',['All',...statuses],status,set)}{select('Category',['All',...data.company.categories],category,selectCategory)}{select('Priority',['Any',...priorities],priority,pick)}{staff&&select('Assignment',['Everyone','Mine','Unassigned'],owner,assign)}</div>}
 <Grid name="tickets" initial="updated" desc empty="No matching tickets" rows={rows.map((t:Row)=>({...t,number:'#'+t.id,customerName:data.people.find((p:Row)=>p.id===t.customer)?.name,owner:data.people.find((p:Row)=>p.id===t.agent)?.name||'Unassigned',search:'#'+t.id+' '+date(t.updated)}))} columns={[
 {key:'subject',title:'Ticket',render:t=><Link to={'/tickets/'+t.id}>{t.number} · {t.subject}</Link>},
 {key:'category',title:'Category'},...(staff?[{key:'customerName',title:'Customer'},{key:'owner',title:'Assigned to'}]:[]),
 {key:'priority',title:'Priority',render:t=><b className={t.priority}>{t.priority}</b>},
 {key:'status',title:'Status',render:t=><span className={'badge '+t.status}>{t.status}</span>},
 {key:'updated',title:'Updated',render:t=>date(t.updated)}]} /></div>
}
export function Conversation({id,state}:{id?:number,state:any}){
 const {run,data,staff,busy,user,notify}=useApp(),go=useNavigate()
 const t=data.tickets.find((x:Row)=>x.id===id)
 const [body,set]=useState<string>(state?.body||''),[file,attach]=useState<File>(),[note,toggle]=useState(false),[subject,title]=useState(''),[draft,save]=useState('')
 const [category,categorize]=useState(data.company.categories[0])
 const bottom=useRef<HTMLDivElement>(null)
 const messages=data.messages.filter((m:Row)=>m.ticket===id)
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'})},[messages.length])

 const update=(d:Row)=>run('update',{...d,id},'Ticket updated')
 const submitting=useRef(false)
 if(id&&!t)return <Empty text="Ticket unavailable"/>
 async function submit(){
 if(submitting.current||busy)return
 submitting.current=true
 try{
 const r=await run(t?'reply':'ticket',{id,body,subject,category,internal:note,...await upload(file)},note?'Note saved':t?'Reply sent':'Ticket opened')
 if(r){set('');save('');attach(undefined);if(!id)go('/tickets/'+r.id)}
 }catch(e){notify(String(e))}finally{submitting.current=false}
 }
 async function suggest(){
 const r=await run('suggest',{id})
 if(r){set(r.body);save(r.body);toggle(false);if(r.uncertain)notify('No matching source. Review this holding reply.')}
 }
 return <div className="stack"><Link to={staff?'/inbox':'/tickets'}>Back to {staff?'inbox':'my tickets'}</Link>
 <Header model={t?undefined:'ticket'} title={t?t.subject:'New ticket'} sub={t?'#'+id+' · '+t.status+' · '+t.priority+' priority':'Review the details below. Only what you submit is sent to support.'}/>
 {typeof state==='string'&&<p className="notice">{state}</p>}
 {t&&staff&&<div className="actions">{select('Status',statuses,t.status,status=>update({status}))}{select('Priority',priorities,t.priority,priority=>update({priority}))}
 {select("Category",data.company.categories,t.category,category=>update({category}))}<label>Assigned to<select value={t.agent||''} onChange={e=>update({agent:Number(e.target.value)||null})}><option value="">Unassigned</option>{data.people.filter((p:Row)=>p.role!=='customer'&&p.active).map((p:Row)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>}
 {t?.approval&&<div className="notice actions">Agent approval · {t.approval}{staff&&t.approval==='Pending'&&['Approved','Declined'].map(x=><Btn key={x} onClick={()=>update({approval:x})} className="outline">{x==='Approved'?'Approve':'Decline'}</Btn>)}</div>}
 {t&&<div className="thread stack">{messages.map((m:Row)=><article key={m.id} className={'bubble '+(m.internal?'note':m.author===user.id?'mine':'')}><small>{m.name} · {date(m.created)} {m.internal?'· Private note':''}</small><p>{m.body}</p>{m.file&&<a className="actions" title="Download attachment" href={'/api/files/'+m.file.id}><Paperclip size={16}/>{m.file.name}</a>}{!staff&&m.author===user.id&&m.file&&/\.(pdf|md|txt|png|jpe?g)$/i.test(m.file.name)&&<Link to={'/chat?file='+m.file.id} title="Ask Relay about this file" className="btn outline"><MessageSquare size={16}/>Ask Relay about this file</Link>}{!staff&&m.author!==user.id&&<Rate m={m}/>}</article>)}<div ref={bottom}/></div>}
 <form className="stack panel" onSubmit={e=>{e.preventDefault();submit()}}>
 {!t&&select("Category",data.company.categories,category,categorize)}
 {!t&&<label>Subject<input required value={subject} onChange={e=>title(e.target.value)} maxLength={120}/></label>}
 {staff&&<div className="actions"><Btn aria-pressed={!note} onClick={()=>toggle(false)}>Reply</Btn><Btn aria-pressed={note} onClick={()=>toggle(true)}>Internal note</Btn><Btn icon={Pencil} disabled={busy||!!body} onClick={suggest}>Suggest reply</Btn></div>}
 <label>{note?'Private note · staff only':t?'Your reply':'Description'}<textarea rows={t?3:6} required maxLength={6000} placeholder="Write a message…" value={body} onChange={e=>set(e.target.value)}/></label>
 {draft&&<small>Edit the suggested reply before sending.</small>}
 <div className="line wrap"><Attach file={file} set={attach}/><Btn type="submit" className="primary" icon={Send} disabled={busy||!body.trim()||body.trim()===draft.trim()}>{note?'Save note':t?'Send reply':'Submit ticket'}</Btn></div></form></div>
}
