import {Suspense,lazy,useEffect,useState,useRef} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,ArrowDown,Menu,X} from 'lucide-react'
import {motion,useReducedMotion} from 'framer-motion'
import {Brand,useApp,Btn} from './ui'
import {home} from './util'
import Paper from '../offline/Scene'
const Scene=lazy(()=>import('relay-scene'))
const features=[
 ['Cited replies','Give customers clear answers linked to the exact article they came from.'],
 ['Shared inbox','Keep requests, team notes, and approvals together in one conversation.'],
 ['Live insights','See response times, helpful ratings, and where customers need more help.']
]
const steps=[
 ['Add your knowledge','Upload a PDF or Markdown guide, or write an article directly in Relay.'],
 ['Start a conversation','Customers ask questions in their workspace or through your site’s chat widget.'],
 ['Take it from here','Chat directly, ask about your own files, or choose to contact support for an account decision.']
]
function Hero(){
 const reduced=useReducedMotion()
 const [webgl,set]=useState(false)
 const ref=useRef<HTMLDivElement>(null)
 useEffect(()=>{
 if(reduced)return
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('webgl2')
 if(ctx){set(true);ctx.getExtension('WEBGL_lose_context')?.loseContext()}
 const scroll=()=>ref.current?.style.setProperty('--p',String(Math.min(1,scrollY/450)))
 scroll();window.addEventListener('scroll',scroll);return()=>window.removeEventListener('scroll',scroll)
 },[reduced])
 return <div className="heroart" ref={ref} role="img" aria-label="A stack of sculpted message cards with a smiling vermilion bubble">
 <svg className="orbit" viewBox="0 0 620 540" fill="none" aria-hidden><path d="M103 367C-53 365 108 208 268 166S492 72 550 119C632 185 471 378 235 425C114 449 11 414 66 345" stroke="#5f594e" strokeWidth="1.6" strokeDasharray="5 7"/><path d="M67 362L69 340L51 352" stroke="#171512" strokeWidth="2.8" strokeLinecap="round"/></svg>
 {webgl&&!reduced?<Suspense fallback={<Paper/>}><Scene/></Suspense>:<Paper/>}</div>
}
export function Landing(){
 const {user}=useApp(),[menu,set]=useState(false)
 const dest=user?home(user.role):'/signup',cta=user?'Open workspace':'Get started'
 return <div className="landing"><header className="line"><Brand/><nav className={menu?'show':''} onClick={()=>set(false)}><a href="#features">Features</a><a href="#how">How it works</a>{!user&&<Link className="mobilelogin" to="/login">Log in</Link>}</nav>
 <div className="actions">{!user&&<Link className="desklogin" to="/login">Log in</Link>}<Link className="btn primary" title={cta} to={dest}>{cta}<ArrowUpRight aria-hidden size={18}/></Link><Btn className="hamburger" icon={menu?X:Menu} label="Menu" onClick={()=>set(!menu)}/></div></header>
 <section className="hero"><motion.div className="heroCopy" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{duration:.45}}>
 <div className="eyebrow"><span/>AI customer support</div>
 <h1>Support with<br/>a <em>human</em> touch.</h1>
 <p>AI answers from your knowledge base. A shared inbox for everything that needs a human.</p>
 <div className="actions"><Link className="btn accent" title={cta} to={dest} onPointerMove={e=>{const b=e.currentTarget.getBoundingClientRect();e.currentTarget.style.transform='translate('+((e.clientX-b.left-b.width/2)*.07)+'px,'+((e.clientY-b.top-b.height/2)*.12)+'px)'}} onPointerLeave={e=>e.currentTarget.style.transform=''}>{cta}<ArrowUpRight size={21}/></Link><a href="#how" title="How it works">How it works <ArrowDown size={17}/></a></div></motion.div>
 <Hero/></section>
 <section id="features" className="features">{features.map(([title,description],i)=><article key={title}><small>0{i+1} /</small><h2>{title}</h2><p>{description}</p></article>)}</section>
 <section id="how"><h2>How it works</h2><div>{steps.map(([title,description],i)=><motion.article key={title} initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}}><small>0{i+1}</small><div><h3>{title}</h3><p>{description}</p></div></motion.article>)}</div></section>
 <footer className="line wrap"><Brand/><a href="#features">Features</a><a href="#how">How it works</a><Link to={dest}>{cta}</Link></footer></div>
}
