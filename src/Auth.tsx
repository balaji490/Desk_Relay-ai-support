import {useRef,useState,useEffect} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {Btn,Brand,Password,useApp,type Row} from './ui'
import {home} from './util'
const titles:Row={login:'Welcome back.',signup:'Create your account',forgot:'Forgot password?',reset:'Reset password',verify:'Verify your email',invite:'Join the team'}
function Google({id,login}:{id:string,login:(d:Row)=>void}){
 const ref=useRef<HTMLDivElement>(null)
 const [fail,set]=useState(false)
 useEffect(()=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=()=>{const g=(window as any).google.accounts.id;g.initialize({client_id:id,callback:login});g.renderButton(ref.current,{theme:'outline'})};s.onerror=()=>set(true);document.head.append(s);return()=>s.remove()},[id,login])
 return <div ref={ref}>{fail&&'Google sign-in unavailable'}</div>
}
export function Auth({kind}:{kind:string}){
 const {run,me,busy}=useApp(),go=useNavigate()
 const [sent,set]=useState<Row>()
 const fresh=['signup','reset','invite'].includes(kind)
 const submit=async(d:Row,action=kind)=>{
 const r=await run(action,{...d,token:location.hash.slice(1)})
 if(r?.user)go(home(r.user.role),{replace:true})
 else if(r)set(r)
 }
 return <main className="auth"><aside><Brand/><div className="envelope" onPointerMove={e=>{const box=e.currentTarget.getBoundingClientRect();e.currentTarget.style.transform='perspective(700px) rotateY('+((e.clientX-box.left)/box.width*32-16)+'deg) rotateX(12deg)'}} onPointerLeave={e=>e.currentTarget.style.transform=''}><i/><b/></div><p>Customer support, in good hands.</p></aside>
 <section><div className="stack"><h1>{sent?'Check your email':titles[kind]}</h1>
 {sent?<><p>If eligible, you’ll receive a one-time link valid for 30 minutes.</p>{sent.link&&<a className="btn primary" href={sent.link}>Local mock email · Open link</a>}</>:<>
 {location.search.includes('expired')&&<p role="alert">Your session expired. Please sign in again.</p>}
 <form className="stack" onSubmit={e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.currentTarget)))}}>
 {['signup','invite'].includes(kind)&&<label>Full name<input name="name" required maxLength={70} autoComplete="name"/></label>}
 {['login','signup','forgot'].includes(kind)&&<label>Email address<input name="email" required type="email" autoComplete="email" placeholder="you@company.com"/></label>}
 {!['forgot','verify'].includes(kind)&&<Password fresh={fresh}/>}
 {kind==='login'&&<Link to="/forgot">Forgot password?</Link>}
 <Btn type="submit" className="primary" disabled={busy}>{busy?'Please wait…':({login:'Log in',signup:'Sign up',forgot:'Send reset link',reset:'Save password',invite:'Accept invite',verify:'Verify email'} as Row)[kind]}</Btn></form>
 {kind==='login'&&me.google&&<Google id={me.google} login={d=>submit({credential:d.credential},'google')}/>}
 {kind==='login'&&me.demo&&<div className="demo"><small>Local demo · Sign in as</small><div className="actions">{['customer','agent','admin'].map(role=><Btn className="outline capitalize" disabled={busy} key={role} onClick={()=>submit({demoRole:role})}>{role}</Btn>)}</div></div>}
 </>}
 {kind==='login'&&!sent?<p>New to Relay? <Link to="/signup">Create account</Link></p>:<Link to="/login">Back to log in</Link>}</div></section></main>
}
