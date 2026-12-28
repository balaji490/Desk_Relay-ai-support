import {Terminal} from './Terminal'
import {useRef,useState,useEffect} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {Btn,Brand,Password,Miniature,useApp,type Row} from './ui'
import {Mail,ArrowUpRight} from 'lucide-react'
import {home} from './util'
const titles:Row={login:'Welcome back.',signup:'Create your account',forgot:'Forgot password?',reset:'Reset password',verify:'Verify your email',invite:'Join the team'}
function Google({id,login}:{id:string,login:(d:Row)=>void}){
 const ref=useRef<HTMLDivElement>(null)
 const [fail,set]=useState(false)
 useEffect(()=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=()=>{const g=(window as any).google.accounts.id;g.initialize({client_id:id,callback:login});g.renderButton(ref.current,{theme:'outline'})};s.onerror=()=>set(true);document.head.append(s);return()=>s.remove()},[id,login])
 return <div ref={ref}>{fail&&'Google sign-in unavailable'}</div>
}
function Inbox(){
 return <a className="local-inbox" href="http://localhost:8025" target="_blank" rel="noreferrer">Open local inbox <ArrowUpRight size={15} aria-hidden/></a>
}
function CodeEntry({sent,submit,back}:{sent:Row,submit:(data:Row,action:string)=>void,back:()=>void}){
 const {busy}=useApp()
 const [seconds,tick]=useState<number>(sent.resendAfter)
 useEffect(()=>{
  const timer=window.setInterval(()=>tick(n=>Math.max(0,n-1)),1000)
  return ()=>window.clearInterval(timer)
 },[])
 return <div className="stack code-entry">
  <header><Miniature kind="mail"><Mail size={46}/></Miniature><h1>Enter your code</h1></header>
  <p role="status">{sent.mailpit?'Check the local inbox for':'We sent a code to'} <strong>{sent.email}</strong>. The code expires in 10 minutes.</p>
  {sent.mailpit&&<Inbox/>}
  <form className="stack" onSubmit={e=>{
   e.preventDefault()
   submit({challenge:sent.challenge,code:new FormData(e.currentTarget).get('code')},'loginCode')
  }}>
   <label>6-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} autoFocus placeholder="000000"/></label>
   <Btn type="submit" className="primary" disabled={busy}>Verify and sign in</Btn>
  </form>
  <div className="line wrap">
   <Btn disabled={busy} onClick={back}>Start again</Btn>
   <Btn disabled={busy||seconds>0} onClick={()=>submit({challenge:sent.challenge},'resendCode')}>Resend code{seconds?' ('+seconds+'s)':''}</Btn>
  </div>
 </div>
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
 return <main className="auth"><aside><Brand/><Terminal/><div className="auth-title"><h2>Good to see you.</h2><p>Your chats, guides and reminders are here.</p></div></aside>
 <section>{sent?.challenge?<CodeEntry key={sent.challenge} sent={sent} submit={submit} back={()=>{set(undefined);if(kind!=='login')go('/login')}}/>:<div className="stack"><h1>{sent?'Check your email':titles[kind]}</h1>
 {sent?<><p>{sent.preview||'If eligible, you’ll receive a one-time link valid for 30 minutes.'}</p>{sent.mailpit&&<Inbox/>}{sent.link&&<a className="btn primary" href={sent.link}>Local mock email · Open link</a>}</>:<>
 {location.search.includes('expired')&&<p role="alert">Your session expired. Please sign in again.</p>}
 <form className="stack" onSubmit={e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.currentTarget)))}}>
 {['signup','invite'].includes(kind)&&<label>Full name<input name="name" required maxLength={70} autoComplete="name"/></label>}
 {['login','signup','forgot'].includes(kind)&&<label>Email address<input name="email" required type="email" autoComplete="email" placeholder="you@company.com"/></label>}
 {!['forgot','verify'].includes(kind)&&<Password fresh={fresh}/>}
 {kind==='login'&&<Link to="/forgot">Forgot password?</Link>}
 <Btn type="submit" className="primary" disabled={busy}>{busy?'Please wait…':({login:'Log in',signup:'Sign up',forgot:'Send reset link',reset:'Save password',invite:'Accept invite',verify:'Verify email'} as Row)[kind]}</Btn></form>
 {kind==='login'&&me.google&&<Google id={me.google} login={d=>submit({credential:d.credential},'google')}/>}
 </>}
 {kind==='login'&&!sent?<p>New to Relay? <Link to="/signup">Create account</Link></p>:<Link to="/login">Back to log in</Link>}</div>}</section></main>
}
