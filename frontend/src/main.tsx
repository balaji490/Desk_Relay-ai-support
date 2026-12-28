import {Component,useState,useEffect,useRef,lazy,Suspense,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,useLocation,Navigate} from 'react-router-dom'
import {MotionConfig,motion} from 'framer-motion'
import {LayoutDashboard,BookOpenCheck,SlidersHorizontal,Bell,Search,LogOut,Inbox,Ticket,MessageSquare,BookOpen,ChartColumn,Users,Settings as Cog,Menu,X,ScrollText,Code2,CalendarDays,FileText,UserRound,type LucideIcon} from 'lucide-react'
import {useData} from 'relay-query'
import {api,Brand,Btn,Empty,Modal,Context,useApp,type Row} from './ui'
import {Auth} from './Auth'
import {Chat,List,Conversation} from './Desk'
import {Landing} from './Landing'
import {Schedule,Handbook} from './Schedule'
import {ReminderAlerts} from './ReminderAlerts'
import {home} from './util'
import './style.css'
import './operations.css'
import './desk.css'
import './profile.css'
import {Profile} from './Profile'
import {useWorkspaceMotion} from './workspaceMotion'

function screen(key:string){return lazy<React.ComponentType<Row>>(async()=>({default:(await import('./Admin') as any)[key]}))}
const Report=lazy(()=>import('./Reports').then(m=>({default:m.Report})))
const Gaps=screen('Gaps'),Company=screen('Company')
const Knowledge=screen('Knowledge'),Settings=screen('Settings'),Widget=screen('Widget'),Team=screen('Team'),Analytics=screen('Analytics')
type Page=[string,string,LucideIcon]
const pages:Page[]=[['overview','Overview',LayoutDashboard],['chat','Chat',MessageSquare],['calendar','Calendar',CalendarDays],['policies','Policies',FileText],['new','New ticket',Ticket],['tickets','My tickets',Ticket],['inbox','Tickets',Inbox],['knowledge','Knowledge base',BookOpen],['gaps','Knowledge gaps',BookOpenCheck],['analytics','Analytics',ChartColumn],['team','Users',Users],['audit','Audit log',ScrollText],['settings','AI settings',Cog],['embed','Chat widget',Code2],['company','Settings',SlidersHorizontal],['profile','Profile',UserRound]]
function Problem({text='Something went wrong'}:{text?:string}){return <main className="welcome stack"><Brand/><h1>{text}</h1><a href="/">Go home</a><Btn className="outline" onClick={()=>location.reload()}>Reload</Btn></main>}
class Boundary extends Component<{children:ReactNode}>{
 state={broken:false}
 static getDerivedStateFromError(){return {broken:true}}
 render(){return this.state.broken?<Problem/>:this.props.children}
}
function SearchPanel({links,close}:{links:Page[],close:()=>void}){
 const {data,admin,staff}=useApp(),[q,set]=useState('')
 const hits=[...(staff?data.handbook?.sections||[]:[]).map((s:Row)=>[s.title,"/policies#"+s.id,s.article?"Company policy":"Sample policy",s.body]),...(data.calendar||[]).map((e:Row)=>[e.title,"/calendar#event"+e.id,e.kind]),...links.map(([key,label])=>[label,'/'+key,'Page']),...data.tickets.map((t:Row)=>['#'+t.id+' '+t.subject,'/tickets/'+t.id,'Ticket']),...data.articles.map((a:Row)=>[a.title,'/knowledge/'+a.id,'Article',a.body]),...(staff?data.people.filter((p:Row)=>admin||p.role==='customer').map((p:Row)=>[p.name+' · '+p.email,admin?'/team#person'+p.id:'/inbox?customer='+p.id,p.role]):[])].filter(x=>(x[0]+' '+(x[3]||'')).toLowerCase().includes(q.toLowerCase()))
 return <Modal title="Search Relay" close={close}><input autoFocus placeholder="Search pages, tickets and articles…" aria-label="Search" value={q} onChange={e=>set(e.target.value)}/><div className="options">{hits.map(([label,path,kind])=><Link key={path} to={path} onClick={close}><small>{kind}</small> {label}</Link>)}{!hits.length&&<Empty text="No matches"/>}</div></Modal>
}
function Workspace({page,id}:{page:string,id?:number}){
 const {me,user,admin,staff,logout,run,notify,quiet:quiet}=useApp(),[panel,open]=useState(''),loc=useLocation()
 const {data,error,refetch}=useData('state?viewer='+user.id,api)
 useWorkspaceMotion(page,!!data&&!error)
 const links=pages.filter(([k])=>['knowledge','profile','analytics','calendar'].includes(k)||(staff?['inbox','analytics','policies'].includes(k)||admin&&['overview','team','audit','settings','embed','gaps','company'].includes(k):['new','chat','tickets'].includes(k)))
 useEffect(()=>{
 const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open('search')}if(e.key==='Escape')open('')}
 window.addEventListener('keydown',key)
 const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/events')
 ws.onmessage=()=>refetch()
 ws.onclose=e=>{if(e.code===4401)location.replace('/login?expired=1')}
 return()=>{window.removeEventListener('keydown',key);ws.onclose=null;ws.close()}
 },[refetch])
 useEffect(()=>{open('');if(loc.hash)document.getElementById(loc.hash.slice(1))?.scrollIntoView()},[loc,!!data])
 if(error)return <main className="stack pad" role="alert"><h2>Couldn’t load workspace</h2><p>{error.message}</p><Btn className="outline" onClick={()=>refetch()}>Retry</Btn></main>
 if(!data)return <Loading/>
 if(!staff&&page==='policies')return <Navigate to="/chat" replace/>
 const close=()=>open('')
 const show=()=>{switch(page){
 case 'chat':return <Chat/>
 case 'calendar':return <Schedule/>
 case 'policies':return <Handbook/>
 case 'new':return <Conversation state={loc.state}/>
 case 'tickets':return id?<Conversation id={id} state={loc.state}/>:<List/>
 case 'inbox':return <List/>
 case 'profile':return <Profile/>
 case 'knowledge':return <Knowledge id={id}/>
 case 'team':case 'audit':return <Team audit={page==='audit'}/>
 case 'overview':return <Report overview/>
 case 'analytics':return admin?<Report/>:<Analytics/>
 case 'gaps':return <Gaps/>
 case 'company':return <Company/>
 case 'settings':return <Settings/>
 case 'embed':return <Widget/>
 }}
 const allowed=links.some(([k])=>k===page)||page==='tickets'&&id&&staff
 return <DeskProvider value={{data,refetch,run:async(a:string,d:Row={},msg?:string)=>{const r=await run(a,d,msg);if(r)await refetch();return r}}}>
 <div className={admin?"shell admin-shell":"shell"}><aside className={panel==='menu'?'expanded':''}><Brand/>{admin&&<small className="workspace-name">{data.company.company} · Admin</small>}<nav>{links.map(([key,label,Icon])=><NavLink to={'/'+key} key={key} title={label}><Icon size={18}/>{label}</NavLink>)}</nav><div className="identity"><Link to="/profile"><b>{user.name}</b><small>{user.role}{me.demo?' · Local demo':''}</small></Link><Btn icon={LogOut} label="Log out" onClick={()=>open('logout')}/></div></aside>
 <main><div className="toolbar line"><Btn className="hamburger" icon={panel==='menu'?X:Menu} label="Menu" onClick={()=>open(panel?'':'menu')}/><Btn icon={Search} className="search" onClick={()=>open('search')} label="Search">Search <kbd>Ctrl K</kbd></Btn><div className="actions"><Link to="/profile" title="Profile" className="top-profile"><UserRound size={17}/>{user.name}</Link><Btn icon={Bell} label="Notifications" className={data.notifications.some((n:Row)=>!n.seen)?'unread':''} onClick={()=>open('notifications')}/></div></div>
 <ReminderAlerts refetch={refetch} openInbox={()=>open("notifications")}/>
 <motion.div className="content" key={page==='chat'?loc.pathname:loc.pathname+loc.search} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:quiet?0:.22}}><Suspense fallback={<Loading/>}>{allowed?show():<Problem text="Page unavailable"/>}</Suspense></motion.div></main></div>
 {panel==='logout'&&<Modal title="Log out?" close={close}><Btn className="primary" onClick={()=>logout(false)}>This device</Btn><Btn className="outline" onClick={()=>logout(true)}>All devices</Btn></Modal>}
 {panel==='search'&&<SearchPanel links={links} close={close}/>}
 {panel==='notifications'&&<Modal title="Notifications" close={close}>{data.notifications.length?<><Btn onClick={async()=>{if(await run('read',{})){refetch();notify('Marked as read')}}}>Mark all read</Btn>{data.notifications.map((n:Row)=>n.announcement?
 <article key={n.id} className={'stack announcement-item'+(n.seen?'':' unseen')}>
  <small>From your admin · {new Date(n.created*1000).toLocaleString()}</small>
  <h3>{n.text}</h3>{n.details&&<p>{n.details}</p>}
  {!n.seen&&<Btn className="outline" onClick={async()=>{if(await run('read',{id:n.id}))await refetch()}}>Mark as read</Btn>}
 </article>:<Link key={n.id} className={n.seen?'':'font-bold'} to={n.schedule?'/calendar#event'+n.id:'/tickets/'+n.ticket}>{n.text}</Link>)}</>:<Empty text="All caught up"/>}</Modal>}
 </DeskProvider>
}
function DeskProvider({value,children}:{value:Row,children:ReactNode}){const ctx=useApp();return <Context.Provider value={{...ctx,...value}}>{children}</Context.Provider>}
function Loading(){return <div role="status" className="pad">Loading Relay…</div>}
function Embedded(){
 const {run,busy,me}=useApp(),[question,set]=useState(''),[reply,save]=useState<Row>()
 const w=me.widget
 const send=async(body:string)=>{
  const r=await run('chat',{mode:'auto',body})
  if(r){save(r);set('')}
 }
 const rate=async(score:number)=>{
  if(!reply)return
  const r=await run('rate',{id:reply.id,score})
  if(r)save({...reply,ticket:r.ticket,source:{...reply.source,outcome:r.outcome}})
 }
 return <main className="widget stack" style={{borderTop:'6px solid '+w.color}}>
 <a href="/" target="_blank" rel="noreferrer">{w.company}</a><h2>{w.welcome}</h2>
 {me.user?.role==='customer'?<>
 {reply&&<div className="stack" role="status"><p>{reply.body}</p>
 {reply.source?.companyPolicy?<small>Company policy · {reply.source.title}</small>:reply.source?.id&&<a target="_blank" rel="noreferrer" href={'/knowledge/'+reply.source.id}>Source · {reply.source.title}</a>}
 {reply.source?.kind==="policy"&&<small>Sample handbook · {reply.source.title} · {reply.source.label}</small>}
 {reply.ticket&&<a target="_blank" rel="noreferrer" href={'/tickets/'+reply.ticket}>View ticket #{reply.ticket}</a>}
 {reply.source?.outcome==='pending'&&<div className="actions">Did it help?<Btn disabled={busy} onClick={()=>rate(1)}>Yes</Btn><Btn disabled={busy} onClick={()=>rate(-1)}>No</Btn></div>}
 {reply.source?.outcome==='resolved'&&<small>Question closed</small>}
 {reply.source?.outcome==='unhelpful'&&<small>Feedback saved</small>}</div>}
 <form className="stack" onSubmit={e=>{e.preventDefault();send(question)}}><label>Message<input maxLength={3000} value={question} onChange={e=>set(e.target.value)} required/></label><Btn className="primary" type="submit" disabled={busy||!question.trim()}>Send</Btn></form>
 <a href="/new" target="_blank" rel="noreferrer">Ask a human</a></>:<a className="btn primary" target="_blank" rel="noreferrer" href="/chat">Open secure chat</a>}
 {w.supportEmail&&<a href={'mailto:'+w.supportEmail}>{w.supportEmail}</a>}</main>
}
function App(){
 const [quiet,setQuiet]=useState(()=>{try{return localStorage.getItem('relay.reduceMotion')==='on'}catch{return false}})
 useEffect(()=>{
  document.documentElement.classList.toggle('reduce-motion',quiet)
  try{localStorage.setItem('relay.reduceMotion',quiet?'on':'off')}catch{/* session only */}
 },[quiet])
 const loc=useLocation(),[toast,show]=useState(''),[busy,set]=useState(false),timer=useRef(0)
 const {data:me,error,refetch}=useData('me',api)
 const notify=(msg:string)=>{show(msg);clearTimeout(timer.current);timer.current=window.setTimeout(()=>show(''),4600)}
 const run=async(action:string,d:Row={},msg?:string)=>{
 set(true)
 try{const r=await api(action,d,me?.csrf);if(r.user||action==='profile'||action==='push')await refetch()
 if(msg)notify(msg);return r}catch(e){notify((e as Error).message)}finally{set(false)}
 }
 const logout=async(all:boolean)=>{if(await run(all?'logoutAll':'logout'))location.replace('/login')}
 if(error)return <Problem text="Unable to connect"/>
 if(!me)return <Loading/>
 if(me.version!==5)return <Problem text="This server is running a different version of Relay. Start Relay with start-relay.cmd and use the new window."/>
 const user=me.user,[page,num,extra]=loc.pathname.slice(1).split('/'),id=num?Number(num):undefined
 const render=()=>{
 if(!page)return <Landing/>
 if(page==='widget')return <Embedded/>
 if(page==='error')return <Problem/>
 if(['signup','login','forgot','reset','verify','invite'].includes(page))return user&&page==='login'?<Navigate to={home(user.role)} replace/>:<Auth key={page} kind={page}/>
 if(extra||num&&(!id||!['knowledge','tickets'].includes(page))||!pages.some(x=>x[0]===page))return <Problem text="404 · Page not found"/>
 if(!user)return <Navigate to="/login" replace/>
 return <Workspace key={user.id} page={page} id={id}/>
 }
 return <MotionConfig reducedMotion={quiet?"always":"user"}><Context.Provider value={{quiet,setQuiet,me,user,admin:user?.role==='admin',staff:user?.role!=='customer',busy,run,logout,notify,toast}}>{render()}{toast&&<div role="status" className="toast">{toast}</div>}{busy&&<div className="pending" role="status">Working…</div>}</Context.Provider></MotionConfig>
}
createRoot(document.getElementById('root')!).render(<Boundary><MotionConfig reducedMotion="user"><BrowserRouter><App/></BrowserRouter></MotionConfig></Boundary>)
