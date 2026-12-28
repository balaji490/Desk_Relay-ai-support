import {Link,useNavigate,useLocation} from 'react-router-dom'
import {Grid} from './Grid'
import {useState,useEffect} from 'react'
import {UserPlus,Cpu,Pencil,Trash2,Upload} from 'lucide-react'
import {BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts'
import {Btn,Header,Miniature,Modal,Empty,upload,date,useApp,type Row,api} from './ui'

export function Knowledge({id}:{id?:number}){
 const {staff,run,data,notify,busy}=useApp(),go=useNavigate(),loc=useLocation()
 const gap=data.gaps?.find((g:Row)=>g.id===loc.state?.gap)
 const [edit,set]=useState<Row|undefined>(gap?{gap:gap.id}:undefined),[confirm,ask]=useState(false)
 const a=data.articles.find((x:Row)=>x.id===id)
 const status=(x:Row)=>!x.published?'Draft':x.chunks?'Indexed':'Needs indexing'
 const publish=(x:Row)=>(!x.published||window.confirm('Unpublish “'+x.title+'” and remove it from future answers?'))&&run('publish',{id:x.id,published:!x.published},x.published?'Article unpublished':'Published and indexed')
 const close=()=>{set(undefined);if(gap)go('/knowledge',{replace:true})}
 if(id&&!a)return <Empty text="This article is no longer available"/>
 return <div className="stack">{a&&<Link to="/knowledge">All articles</Link>}
 <Header model={a?undefined:'journal'} title={a?a.title:'Knowledge base'} sub={a?'Updated '+date(a.updated)+(staff?' · '+status(a):''):staff?'Publish guides for chat and agent replies. Drafts are visible to staff only.':'Browse guides your support team uses to answer questions.'}>
 {staff&&<div className="actions">{a?<><Btn className="outline" icon={Pencil} onClick={()=>set(a)}>Edit</Btn><Btn disabled={busy} onClick={()=>publish(a)}>{a.published?'Unpublish':'Publish'}</Btn><Btn icon={Trash2} label="Delete article" onClick={()=>ask(true)}/></>:<><Btn disabled={busy} onClick={()=>run('index',{},'Index rebuilt')}>Re-index</Btn><Btn className="outline" icon={Upload} onClick={()=>set({upload:true})}>Upload</Btn><Btn className="primary" onClick={()=>set({})}>New article</Btn></>}</div>}</Header>
 {a?<div className="panel whitespace-pre-wrap">{a.body}</div>:<Grid name="articles" initial="updated" desc empty={staff?'Write or upload a guide to get started.':'No published articles yet.'}
 rows={data.articles.map((x:Row)=>({...x,search:x.body,state:status(x)}))}
 columns={[{key:'title',title:'Article',render:x=><Link to={'/knowledge/'+x.id}>{x.title}</Link>},
 {key:'updated',title:'Updated',render:x=>date(x.updated)},
 ...(staff?[{key:'state',title:'Index status',render:(x:Row)=><span className={'badge '+(x.chunks?'Resolved':'')}>{x.state}</span>},
 {key:'published',title:'Visibility',render:(x:Row)=><Btn className="outline" disabled={busy} onClick={()=>publish(x)}>{x.published?'Unpublish':'Publish'}</Btn>}]:[])]}/>}
 {edit&&<Modal title={edit.upload?'Upload article':a?'Edit article':'New article'} close={close}><form className="stack" onSubmit={async e=>{
 e.preventDefault()
 const d=new FormData(e.currentTarget),published=d.get('publish')==='yes'
 try{
 if(a?.published&&!published&&!window.confirm('Move this published article to drafts and remove it from future answers?'))return
 const r=await run('article',{id:a?.id,gap:edit.gap,published,title:d.get('title'),body:d.get('body'),...await upload(d.get('file') as File)},published?'Published and indexed':'Draft saved')
 if(r){set(undefined);go('/knowledge/'+r.id,{replace:!!gap})}
 }catch(err){notify(String(err))}
 }}>
 {edit.gap&&<p className="notice">Question for review · {gap?.question}</p>}
 <label>Title<input name="title" maxLength={120} required={!edit.upload} defaultValue={edit.title}/></label>
 {edit.upload?<label>PDF or Markdown · up to 3 MB<input name="file" required type="file" accept=".pdf,.md"/></label>:<label>Content<textarea name="body" rows={8} required maxLength={60000} defaultValue={edit.body}/></label>}
 <label>Visibility<select name="publish" defaultValue={edit.published?'yes':'no'}><option value="no">Draft · Staff only</option><option value="yes">Publish and index</option></select></label>
 <Btn className="primary" type="submit" disabled={busy}>Save article</Btn></form></Modal>}
 {confirm&&<Modal title="Delete this article?" close={()=>ask(false)}><p>“{a.title}” will be removed from the library and future answers.</p><Btn className="danger" disabled={busy} onClick={async()=>{if(await run('delete',{id},'Article deleted')){ask(false);go('/knowledge')}}}>Delete permanently</Btn></Modal>}</div>
}

export function Gaps(){
 const {data}=useApp(),[filter,set]=useState('Open')
 const rows=data.gaps.map((g:Row)=>{
  const a=data.articles.find((x:Row)=>x.id===g.article)
  return {...g,state:a?.published?'Published':a?'Draft':'Open'}
 }).filter((g:Row)=>filter==='All'||(filter==='Open'?g.state!=='Published':g.state==='Published'))
 return <div className="stack"><Header model="journal" title="Knowledge gaps" sub="Review missed questions and publish a guide to close each gap."/>
 <Grid name="gaps" initial="created" desc rows={rows} empty="No questions in this view." columns={[
 {key:'question',title:'Question'},{key:'reason',title:'Reason'},{key:'created',title:'Received',render:g=>date(g.created)},
 {key:'ticket',title:'Ticket',render:g=>g.ticket?<Link to={'/tickets/'+g.ticket}>#{g.ticket}</Link>:'Chat only'},
 {key:'state',title:'Article',render:g=>g.article?<Link to={'/knowledge/'+g.article}>{g.state} →</Link>:<Link className="btn outline" to="/knowledge" state={{gap:g.id}}>Write article</Link>}]}>
 <select value={filter} onChange={e=>set(e.target.value)} aria-label="Gap status"><option>Open</option><option>Published</option><option>All</option></select></Grid></div>
}
export function Analytics(){
 const {staff,data:{tickets,stats:s}}=useApp()
 const days=Array.from({length:7},(_,i)=>{const day=new Date();day.setDate(day.getDate()-6+i);return {name:day.toLocaleDateString('en-US',{weekday:'short'}),tickets:tickets.filter((x:Row)=>new Date(x.created*1000).toDateString()===day.toDateString()).length}})
 const replies=tickets.filter((t:Row)=>t.first_reply)
 const percent=(a:number,b:number)=>b?Math.round(a/b*100)+'%':'—'
 const stats=[['Tickets',tickets.length],['Answered in chat',percent(s.answered,s.total)],['First response',replies.length?Math.round(replies.reduce((n:number,t:Row)=>n+t.first_reply-t.created,0)/replies.length)+' sec':'—'],['Helpful ratings',percent(s.ratings.filter((n:number)=>n>0).length,s.ratings.length)],['Reported tokens',s.tokens||'—']]
 return <div className="stack"><Header model="chart" title="Analytics" sub={(staff?"Workspace":"Your activity")+" · Updated "+date(s.updated)}/><div className="metrics">{stats.map(([k,v],i)=><div className="panel" key={k}><small>{k}</small><div className="metric-value"><h2>{v}</h2><Miniature kind={(['ticket','chat','clock','star','chip'] as const)[i]}/></div></div>)}</div><section className="panel stack"><h3>Ticket volume · last 7 days</h3>{days.some(d=>d.tickets)?<ResponsiveContainer width="100%" height={260} debounce={30}><BarChart data={days}><CartesianGrid vertical={false} stroke="#ddd6ca"/><XAxis dataKey="name" tick={{fontSize:12,fill:'#514b42'}}/><YAxis tick={{fontSize:12,fill:'#514b42'}} width={28} allowDecimals={false}/><Tooltip cursor={{fill:'#f4efe6'}}/><Bar isAnimationActive={false} dataKey="tickets" fill="#1f4d3a" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer>:<p>No tickets in the last seven days.</p>}</section><p>Relay answered {s.answered} of {s.total} questions. First response measures the time to a public staff reply. Only reported generation tokens are counted. Billing data is unavailable.</p></div>
}
export function Team({audit=false}){
 const {user,data,run,busy}=useApp(),[open,set]=useState(false),[link,show]=useState('')
 const [target,choose]=useState<Row>(),[actor,who]=useState(''),[from,since]=useState(''),[to,until]=useState('')
 const selected=location.hash.slice(7)
 if(audit){
  const rows=data.audit.filter((x:Row)=>(!actor||x.actor===+actor)&&(!from||x.created>=Date.parse(from+'T00:00')/1000)&&(!to||x.created<=Date.parse(to+'T23:59:59')/1000))
  return <div className="stack"><Header model="clock" title="Audit log" sub="Account, ticket and workspace changes"/>
  <Grid name="actions" initial="created" desc rows={rows.map((x:Row)=>({...x,who:data.people.find((p:Row)=>p.id===x.actor)?.name,search:new Date(x.created*1000).toLocaleString()}))} columns={[
  {key:'created',title:'When',render:x=>new Date(x.created*1000).toLocaleString()},{key:'who',title:'Who'},{key:'action',title:'Action'}]}>
  <select aria-label="Filter by user" value={actor} onChange={e=>who(e.target.value)}><option value="">Everyone</option>{data.people.map((p:Row)=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
  <label>From<input type="date" value={from} max={to} onChange={e=>since(e.target.value)}/></label><label>Through<input type="date" min={from} value={to} onChange={e=>until(e.target.value)}/></label>
  </Grid></div>
 }
 return <div className="stack"><Header model="people" title="Users" sub="Manage access for customers and staff."><Btn className="primary" icon={UserPlus} onClick={()=>{show('');set(true)}}>Invite staff</Btn></Header>
 {selected&&<Link to="/team">All users</Link>}
 <Grid name="users" rows={data.people.filter((p:Row)=>!selected||p.id===+selected).map((p:Row)=>({...p,state:p.active?'Active':'Inactive',anchor:'person'+p.id}))}
 columns={[{key:'name',title:'Name'},{key:'email',title:'Email'},{key:'role',title:'Role',render:p=><select aria-label={p.name+' role'} value={p.role} disabled={p.id===user.id||busy} onChange={e=>run('role',{id:p.id,role:e.target.value},'Role changed. Existing sessions revoked.')}>{['customer','agent','admin'].map(r=><option key={r}>{r}</option>)}</select>},
 {key:'state',title:'Status',render:p=><div className="actions">{p.state}{p.id!==user.id&&<Btn className="outline" disabled={busy} onClick={()=>p.active?choose(p):run('active',{id:p.id,active:true},'Account activated')}>{p.active?'Deactivate':'Reactivate'}</Btn>}</div>}]} />
 {target&&<Modal title="Deactivate account?" close={()=>choose(undefined)}><p>{target.name} ({target.email}) will be signed out. Their assigned tickets will return to the unassigned queue.</p><div className="actions"><Btn onClick={()=>choose(undefined)}>Cancel</Btn><Btn className="danger" disabled={busy} onClick={async()=>{if(await run('active',{id:target.id,active:false},'Account deactivated'))choose(undefined)}}>Deactivate account</Btn></div></Modal>}
 {open&&<Modal title="Invite staff" close={()=>set(false)}>{link?<a href={link}>Local mock email · Accept invite</a>:<form className="stack" onSubmit={async e=>{e.preventDefault();const r=await run('inviteStaff',Object.fromEntries(new FormData(e.currentTarget)),'Invitation created');if(r?.link)show(r.link);else if(r)set(false)}}><label>Work email<input type="email" required name="email"/></label><label>Role<select name="role"><option>agent</option><option>admin</option></select></label><Btn type="submit" className="primary" disabled={busy}>Send invite</Btn></form>}</Modal>}</div>
}
function Picker({form,set,embed=false}:{form:Row,set:(d:Row)=>void,embed?:boolean}){
 const {me}=useApp(),p=embed?'embed':'provider',m=embed?'embedding':'model'
 const [models,save]=useState<string[]>([]),[status,report]=useState(''),[attempt,retry]=useState(0),[open,toggle]=useState(false)
 const name=form[p]
 useEffect(()=>{let alive=true;report('Connecting…');save([])
 api('models',{provider:name,embed},me.csrf).then(r=>{if(alive){save(r.models);report('Connected · '+r.models.length+' models')}}).catch(e=>{if(alive)report(e.message)})
 return()=>{alive=false}},[name,attempt,embed,me.csrf])
 return <section className="panel stack"><h3>{embed?'Embeddings':'Assistant'}</h3><label>Provider<select value={name} onChange={e=>{set({...form,[p]:e.target.value,[m]:'',price:embed?form.price:0});toggle(true)}}>{['Mock','Gemini','OpenAI','Anthropic','Ollama'].filter(x=>!embed||x!=='Anthropic').map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Model<div className="pass"><input value={form[m]} required onFocus={()=>toggle(true)} placeholder="Search models…" onChange={e=>{set({...form,[m]:e.target.value,price:embed?form.price:0});toggle(true)}}/><Btn icon={Cpu} label="Choose model" onClick={()=>toggle(!open)}/></div></label>
 {open&&<div className="options">{models.filter(x=>x.toLowerCase().includes(form[m].toLowerCase())||models.includes(form[m])).map(x=><Btn key={x} onClick={()=>{set({...form,[m]:x,price:embed||x===form[m]?form.price:0});toggle(false)}}>{x}</Btn>)}</div>}
 <small role="status">{status}</small><Btn className="outline" onClick={()=>retry(attempt+1)}>Test connection</Btn></section>
}
export function Settings(){
 const {data,run,busy}=useApp(),[form,set]=useState<Row>({...data.settings,threshold:data.options.threshold,instructions:data.options.instructions})
 return <form className="stack" onSubmit={e=>{e.preventDefault();run('settings',form,'Settings saved')}}><Header model="chip" title="AI settings" sub="Test connection checks the provider’s model list. Changing embeddings rebuilds the index."/>
 <div className="grid gap-4 md:grid-cols-2"><Picker form={form} set={set}/><Picker form={form} set={set} embed/></div>
 <section className="panel stack"><h3>Answer preferences</h3>
 <label>Confidence threshold · {Math.round(form.threshold*100)}%<input type="range" min={0} max={100} value={Math.round(form.threshold*100)} onChange={e=>set({...form,threshold:+e.target.value/100})}/></label>
 <small>Minimum article match score. Higher values send more questions to support.</small>
 <label>Instructions for generated answers<textarea rows={4} value={form.instructions} maxLength={2500} onChange={e=>set({...form,instructions:e.target.value})}/></label>
 <label>Estimated USD per million generation tokens<input type="number" min="0" max="100000" step="any" value={form.price||''} placeholder="Leave blank for unknown" onChange={e=>set({...form,price:+e.target.value})}/></label>
 </section><Btn type="submit" className="primary" disabled={busy||!form.model||!form.embedding}>Save settings</Btn></form>
}
export function Company(){
 const {data:{options:o},run,busy}=useApp()
 return <form className="stack" onSubmit={e=>{
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  const list=String(fields.categories).split('\n').map(x=>x.trim())
  const removed=o.categories.filter((x:string)=>!list.includes(x))
  if(removed.length&&!window.confirm('Remove these categories from new tickets? '+removed.join(', ')))return
  run('company',fields,'Workspace updated')
 }}>
 <Header model="controls" title="Settings" sub="Company profile and support preferences"/>
 <section className="panel stack"><label>Company name<input name="company" defaultValue={o.company} maxLength={80} required/></label>
 <label>Support email<input type="email" name="supportEmail" defaultValue={o.supportEmail}/></label>
 <label>Ticket categories · one per line<textarea required rows={5} name="categories" defaultValue={o.categories.join('\n')}/></label><small>The first category is selected on new ticket forms. Existing tickets keep their categories.</small></section>
 <section className="panel stack"><h3>Email templates</h3><p>Use {'{company}'} for the company name and include {'{link}'} in each message.</p>
 {['verify','invite','reset'].map((key,i)=><label key={key}>{['Verify email','Staff invitation','Reset password'][i]}<textarea rows={3} required name={key+'Mail'} defaultValue={o[key+'Mail']}/></label>)}</section>
 <Btn className="primary" type="submit" disabled={busy}>Save workspace</Btn></form>
}
export function Widget(){
 const code='<iframe src="'+location.origin+'/widget" title="Relay support" width="360" height="560" style="border:0;max-width:100%"></iframe>'
 const {notify,data,run,busy}=useApp(),o=data.options
 const [welcome,greet]=useState(o.welcome),[color,paint]=useState(o.color)
 return <div className="stack"><Header model="chat" title="Chat widget" sub="Embed the chat on approved sites. Visitors sign in to ask a question."/>
 <div className="report-pair">
 <form className="panel stack" onSubmit={e=>{
  e.preventDefault()
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  const list=String(fields.origins).split(/\s+/)
  const removed=o.origins.filter((x:string)=>!list.includes(x))
  if(removed.length&&!window.confirm('Remove these websites from the embed list? '+removed.join(', ')))return
  run('widget',fields,'Widget updated')
 }}>
 <label>Accent colour<input type="color" name="color" value={color} onChange={e=>paint(e.target.value)}/></label>
 <label>Welcome message<input name="welcome" value={welcome} required maxLength={160} onChange={e=>greet(e.target.value)}/></label>
 <label>Allowed websites<textarea name="origins" rows={4} placeholder="https://support.example.org" defaultValue={o.origins.join('\n')}/></label>
 <small>One HTTPS origin per line. Leave blank for this site only.</small><Btn className="primary" type="submit" disabled={busy}>Save widget</Btn></form>
 <section className="panel stack"><h3>Preview</h3><div className="widget stack" style={{borderTop:'6px solid '+color}}><strong>{o.company}</strong><h2>{welcome}</h2><span style={{background:color,height:8,borderRadius:8}}/></div></section></div>
 <label>Embed code<textarea readOnly value={code} aria-label="Embed code" rows={4}/></label><Btn className="outline" onClick={()=>navigator.clipboard.writeText(code).then(()=>notify('Copied')).catch(()=>notify('Select the code to copy it manually.'))}>Copy embed code</Btn></div>
}
