import {Link} from 'react-router-dom'
import {ArrowUpRight,ArrowRight,BookOpen,CalendarDays,MessagesSquare} from 'lucide-react'
import {Brand,useApp,Miniature} from './ui'
import {home} from './util'
import {Terminal} from './Terminal'
import {useEffect,useRef} from 'react'
import {useReducedMotion} from 'framer-motion'

const places=[
 {name:'Conversations',text:'Ask a question or pick up a ticket.',icon:MessagesSquare,path:'/chat',kind:'chat'},
 {name:'Knowledge base',text:'Find answers in published guides.',icon:BookOpen,path:'/knowledge',kind:'journal'},
 {name:'Calendar',text:'Check deadlines and set reminders.',icon:CalendarDays,path:'/calendar',kind:'calendar'}
] as const
export function Landing(){
 const {user,quiet}=useApp()
 const reduced=useReducedMotion()
 const studio=useRef<HTMLElement>(null)
 useEffect(()=>{
  if(reduced||quiet)return
  const root=studio.current!
  let cancelled=false,cleanup:(()=>void)|undefined
  Promise.all([import('gsap'),import('lenis')]).then(([{gsap},{default:Lenis}])=>{
   if(cancelled)return
   const smooth=new Lenis({autoRaf:true,lerp:.14,syncTouch:false})
   const motion=gsap.context(()=>{
    gsap.from('.intro-text > *, footer a',{y:14,duration:.52,stagger:.045,ease:'power3.out'})
    gsap.from('.showcase',{scale:.94,rotation:-3,duration:.85,ease:'power3.out'})
   },root)
   cleanup=()=>{motion.revert();smooth.destroy()}
  }).catch(()=>{/* Native scrolling remains available. */})
  return ()=>{cancelled=true;cleanup?.()}
 },[quiet,reduced])
 const dest=user?home(user.role):'/login'
 return <main className="studio" ref={studio}>
  <header className="line"><Brand/><div className="actions">
   {!user&&<Link to="/login">Log in</Link>}
   <Link title={user?'Workspace':'Get started'} className="btn primary" to={user?dest:'/signup'}>{user?'Workspace':'Get started'}<ArrowUpRight size={17}/></Link></div>
  </header>
  <section className="intro">
   <div className="intro-text">
    <div className="eyebrow"><span/>Relay support desk</div>
    <h1>Ask away.<br/><em>We’re here.</em></h1>
    <p>Get answers from your guides and files, track a request or talk to someone on the team.</p>
    <div className="actions"><Link title={user?'Open workspace':'Log in to Relay'} className="btn accent" to={dest}>{user?'Open workspace':'Log in to Relay'}<ArrowRight size={21}/></Link>
    {!user&&<Link to="/signup">Create account</Link>}</div>
   </div>
   <div className="showcase"><div className="studio-grid"/><Terminal/></div>
  </section>
  <footer>{places.map(({name,text,icon:Icon,path,kind})=><Link to={user?(path==='/chat'?dest:path):dest} key={path} title={name}>
   <Miniature kind={kind}><span className="tile-icon"><Icon size={22}/></span></Miniature><div><h3>{name}</h3><p>{text}</p></div><ArrowUpRight size={17}/>
  </Link>)}</footer>
 </main>
}
