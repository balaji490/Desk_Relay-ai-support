import {Link,useNavigate} from 'react-router-dom'
import {useState,useEffect} from 'react'
import {UserPlus,Cpu,Pencil,Trash2,Upload,BookOpen,LogOut} from 'lucide-react'
import {BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts'
import {Btn,Header,Modal,Empty,upload,date,useApp,type Row,api} from './ui'

export function Knowledge({id}:{id?:number}){
 const {staff,run,data,notify,busy}=useApp(),go=useNavigate()
 const [edit,set]=useState<Row>(),[confirm,ask]=useState(false),[query,search]=useState('')
 const a=data.articles.find((x:Row)=>x.id===id)
 const list=data.articles.filter((x:Row)=>(x.title+x.body).toLowerCase().includes(query.toLowerCase()))
 const save=async(d:Row)=>{const r=await run('article',d,'Article indexed');if(r){set(undefined);go('/knowledge/'+r.id)}}
 if(id&&!a)return <Empty text="This article is no longer available"/>
 return <div className="stack">{a&&<Link to="/knowledge">All articles</Link>}<Header title={a?a.title:'Knowledge base'} sub={a?'Updated '+date(a.updated):'Guides and answers used by Relay.'}>
 {staff&&<div className="actions">{a?<><Btn className="outline" icon={Pencil} onClick={()=>set(a)}>Edit</Btn><Btn icon={Trash2} label="Delete article" onClick={()=>ask(true)}/></>:<><Btn disabled={busy} onClick={()=>run('index',{},'Index rebuilt')}>Re-index</Btn><Btn className="outline" icon={Upload} onClick={()=>set({upload:true})}>Upload</Btn><Btn className="primary" onClick={()=>set({})}>New article</Btn></>}</div>}</Header>
 {a?<div className="panel whitespace-pre-wrap">{a.body}</div>:<><input aria-label="Search articles" placeholder="Find an article…" onChange={e=>search(e.target.value)}/><div className="grid gap-4 sm:grid-cols-2">{list.map((x:Row)=><Link className="panel stack card" title={x.title} key={x.id} to={'/knowledge/'+x.id}><h3><BookOpen size={18} className="inline mr-2"/>{x.title}</h3><p>{x.body.slice(0,116)}{x.body.length>116?'…':''}</p></Link>)}</div>{!list.length&&<Empty text="No articles found"/>}</>}
 {edit&&<Modal title={edit.upload?'Upload article':a?'Edit article':'New article'} close={()=>set(undefined)}><form className="stack" onSubmit={async e=>{e.preventDefault();const d=new FormData(e.currentTarget);try{await save({id:a?.id,title:d.get('title'),body:d.get('body'),...await upload(d.get('file') as File)})}catch(e){notify(String(e))}}}>
 <label>Title<input name="title" maxLength={120} required={!edit.upload} defaultValue={edit.title}/></label>{edit.upload?<label>PDF or Markdown · up to 3 MB<input name="file" required type="file" accept=".pdf,.md"/></label>:<label>Content<textarea name="body" rows={10} required maxLength={60000} defaultValue={edit.body}/></label>}<Btn className="primary" type="submit" disabled={busy}>Save and index</Btn></form></Modal>}
 {confirm&&<Modal title="Delete this article?" close={()=>ask(false)}><p>This removes it from future answers.</p><Btn className="danger" onClick={async()=>{if(await run('delete',{id},'Article deleted')){ask(false);go('/knowledge')}}}>Delete permanently</Btn></Modal>}</div>
}
export function Analytics(){
 const {data:{tickets,stats:s}}=useApp()
 const days=Array.from({length:7},(_,i)=>{const day=new Date();day.setDate(day.getDate()-6+i);return {name:day.toLocaleDateString('en-US',{weekday:'short'}),tickets:tickets.filter((x:Row)=>new Date(x.created*1000).toDateString()===day.toDateString()).length}})
 const replies=tickets.filter((t:Row)=>t.first_reply)
 const percent=(a:number,b:number)=>b?Math.round(a/b*100)+'%':'—'
 const stats=[['Tickets',tickets.length],['AI resolution',percent(s.answered,s.total)],['First response',replies.length?Math.round(replies.reduce((n:number,t:Row)=>n+t.first_reply-t.created,0)/60/replies.length)+' min':'—'],['Helpful ratings',percent(s.ratings.filter((n:number)=>n>0).length,s.ratings.length)],['AI cost · est.','$'+s.cost.toFixed(4)]]
 return <div className="stack"><Header title="Analytics" sub="All-time support performance"/><div className="metrics">{stats.map(([k,v])=><div className="panel" key={k}><small>{k}</small><h2>{v}</h2></div>)}</div><section className="panel stack"><h3>Ticket volume · last 7 days</h3><ResponsiveContainer width="100%" height={260} debounce={30}><BarChart data={days}><CartesianGrid vertical={false} stroke="#ddd6ca"/><XAxis dataKey="name" tick={{fontSize:12,fill:'#514b42'}}/><YAxis tick={{fontSize:12,fill:'#514b42'}} width={28} allowDecimals={false}/><Tooltip cursor={{fill:'#f4efe6'}}/><Bar isAnimationActive={false} dataKey="tickets" fill="#1f4d3a" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section><p>AI resolution counts questions answered without immediate handoff. First response is the average time to a public staff reply. Costs use your configured blended token price and exclude embeddings.</p></div>
}
export function Profile(){
 const {user,run,logout}=useApp()
 return <div className="stack"><Header title="Profile"/><form className="panel stack" onSubmit={e=>{e.preventDefault();run('profile',{name:new FormData(e.currentTarget).get('name')},'Profile saved')}}><label>Name<input name="name" defaultValue={user.name} maxLength={70} required/></label><p>{user.email} · {user.role}</p><Btn type="submit" icon={Pencil} className="primary">Save changes</Btn></form><div className="actions"><Btn icon={LogOut} onClick={()=>logout(false)}>Log out</Btn><Btn className="outline" onClick={()=>logout(true)}>Log out all devices</Btn></div></div>
}
export function Team({audit=false}){
 const {user,data,run,busy}=useApp(),[open,set]=useState(false),[link,show]=useState('')
 if(audit)return <div className="stack"><Header title="Audit log" sub="Latest 200 recorded actions"/>{data.audit.map((x:Row)=><div key={x.id} className="ticket"><div><h3>{x.action}</h3><small>{data.people.find((p:Row)=>p.id===x.actor)?.name} · {date(x.created)}</small></div></div>)}</div>
 return <div className="stack"><Header title="Team & customers"><Btn className="primary" icon={UserPlus} onClick={()=>{show('');set(true)}}>Invite staff</Btn></Header>{data.people.map((p:Row)=><div className="ticket" id={'person'+p.id} key={p.id}><div className="flex-1"><h3>{p.name}</h3><small>{p.email}</small></div><select className="w-auto" aria-label={p.name+' role'} value={p.role} disabled={p.id===user.id||busy} onChange={e=>run('role',{id:p.id,role:e.target.value},'Role changed. Existing sessions revoked.')}>{['customer','agent','admin'].map(r=><option key={r}>{r}</option>)}</select></div>)}
 {open&&<Modal title="Invite staff" close={()=>set(false)}>{link?<a href={link}>Local mock email · Accept invite</a>:<form className="stack" onSubmit={async e=>{e.preventDefault();const r=await run('inviteStaff',Object.fromEntries(new FormData(e.currentTarget)),'Invitation created');if(r?.link)show(r.link);else if(r)set(false)}}><label>Work email<input type="email" required name="email"/></label><label>Role<select name="role"><option>agent</option><option>admin</option></select></label><Btn type="submit" className="primary" disabled={busy}>Send invite</Btn></form>}</Modal>}</div>
}
function Picker({form,set,embed=false}:{form:Row,set:(d:Row)=>void,embed?:boolean}){
 const {me}=useApp(),p=embed?'embed':'provider',m=embed?'embedding':'model'
 const [models,save]=useState<string[]>([]),[status,report]=useState(''),[attempt,retry]=useState(0),[open,toggle]=useState(false)
 const name=form[p]
 useEffect(()=>{let alive=true;report('Connecting…');save([])
 api('models',{provider:name,embed},me.csrf).then(r=>{if(alive){save(r.models);report('Connected · '+r.models.length+' models')}}).catch(e=>{if(alive)report(e.message)})
 return()=>{alive=false}},[name,attempt,embed,me.csrf])
 return <section className="panel stack"><h3>{embed?'Embeddings':'Assistant'}</h3><label>Provider<select value={name} onChange={e=>{set({...form,[p]:e.target.value,[m]:''});toggle(true)}}>{['Mock','Gemini','OpenAI','Anthropic','Ollama'].filter(x=>!embed||x!=='Anthropic').map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Model<div className="pass"><input value={form[m]} required onFocus={()=>toggle(true)} placeholder="Search models…" onChange={e=>{set({...form,[m]:e.target.value});toggle(true)}}/><Btn icon={Cpu} label="Choose model" onClick={()=>toggle(!open)}/></div></label>
 {open&&<div className="options">{models.filter(x=>x.toLowerCase().includes(form[m].toLowerCase())||models.includes(form[m])).map(x=><Btn key={x} onClick={()=>{set({...form,[m]:x});toggle(false)}}>{x}</Btn>)}</div>}
 <small role="status">{status}</small><Btn className="outline" onClick={()=>retry(attempt+1)}>Test connection</Btn></section>
}
export function Settings(){
 const {data,run,busy}=useApp(),[form,set]=useState<Row>(data.settings)
 return <div className="stack"><Header title="AI settings" sub="Changing embeddings rebuilds the full index. Provider keys stay on the server."/><div className="grid gap-4 md:grid-cols-2"><Picker form={form} set={set}/><Picker form={form} set={set} embed/></div><label>Estimated USD per million tokens<input type="number" min="0" value={form.price} onChange={e=>set({...form,price:Number(e.target.value)})}/></label><Btn className="primary" disabled={busy||!form.model||!form.embedding} onClick={()=>run('settings',form,'Settings saved')}>Save settings</Btn></div>
}
export function Widget(){
 const code='<iframe src="'+location.origin+'/widget" title="Relay support" width="360" height="560" style="border:0;max-width:100%"></iframe>'
 const {notify}=useApp()
 return <div className="stack"><Header title="Chat widget" sub="Embed on your site. Visitors sign in to open a private support chat."/><textarea readOnly value={code} aria-label="Embed code" rows={5}/><Btn className="primary" onClick={()=>navigator.clipboard.writeText(code).then(()=>notify('Copied')).catch(()=>notify('Select the code to copy it manually.'))}>Copy embed code</Btn><iframe title="Widget preview" src="/widget" width="360" height="560" className="max-w-full"/></div>
}
