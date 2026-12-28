import {useReducedMotion} from 'framer-motion'
import type {Model} from './miniatures'
import {createContext,useContext,useRef,useEffect,useState,type ReactNode,type ButtonHTMLAttributes} from 'react'
import {Link} from 'react-router-dom'
import {X,Paperclip,Eye,EyeOff,type LucideIcon} from 'lucide-react'
export type Row=Record<string,any>
export const Context=createContext<any>({})
export const useApp=()=>useContext(Context)
export async function api(path:string,data?:Row,csrf?:string){
 const response=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json','X-Relay':'1','X-CSRF':csrf||''},body:JSON.stringify(data)}:{})
 const result=await response.json().catch(()=>({detail:'Service unavailable. Try again.'}))
 if(response.status===401&&path!=='login')window.location.replace('/login?expired=1')
 if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'Check your entries.')
 return result
}
export function Brand(){return <Link to="/" className="brand" aria-label="Relay home" title="Relay home"><span className="mark" aria-hidden><i/><i/><i/></span>Relay</Link>}
export function Btn({icon:Icon,label,children,className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{icon?:LucideIcon,label?:string}){
 const text=label|| (typeof children==='string'?children:undefined)
 return <button type="button" aria-label={text} title={text} className={'btn '+className} {...props}>{Icon&&<Icon size={18} aria-hidden/>}{children}</button>
}
export function Modal({title,close,children}:{title:string,close:()=>void,children:ReactNode}){
 const {toast}=useApp()
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const d=ref.current!,trigger=document.activeElement
  d.showModal();d.querySelector('input')?.focus()
  return()=>{d.close();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus({preventScroll:true})}
 },[])
 return <dialog ref={ref} onCancel={close} aria-label={title} onClick={e=>{if(e.target===ref.current)close()}}><div className="pad stack"><div className="line"><h2>{title}</h2><Btn icon={X} label="Close" onClick={close}/></div>{children}{toast&&<p role="status">{toast}</p>}</div></dialog>
}
export function Password({fresh=false}){
 const [visible,set]=useState(false)
 return <label>Password<div className="pass"><input name="password" required minLength={fresh?10:1} maxLength={128} type={visible?'text':'password'} autoComplete={fresh?'new-password':'current-password'} placeholder={fresh?'10 or more characters':'Your password'}/><Btn label={visible?'Hide password':'Show password'} icon={visible?EyeOff:Eye} onClick={()=>set(!visible)}/></div></label>
}
export const date=(n:number)=>new Date(n*1000).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
export function Attach({file,set}:{file?:File,set:(file?:File)=>void}){
 const ref=useRef<HTMLInputElement>(null)
 return <><input hidden ref={ref} type="file" accept=".jpg,.jpeg,.png,.txt,.md,.pdf" onChange={e=>{set(e.target.files?.[0]);e.target.value=''}}/><Btn icon={file?X:Paperclip} label={file?'Remove attachment':'Attach file'} onClick={()=>file?set():ref.current?.click()}>{file?.name}</Btn></>
}
export async function upload(file?:File):Promise<Row>{
 if(!file)return {}
 if(file.size>3145728)throw Error('Choose a file under 3 MB.')
 const data=await new Promise<string>((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(',')[1]);reader.onerror=()=>no(Error('Cannot read file'));reader.readAsDataURL(file)})
 return {filename:file.name,data}
}
export function Miniature({kind,children}:{kind:Model,children?:ReactNode}){
 const ref=useRef<HTMLCanvasElement>(null)
 const {quiet}=useApp()
 const reduced=useReducedMotion()||quiet
 useEffect(()=>{
  const el=ref.current
  if(!el||reduced)return
  let current=true,dispose:(()=>void)|undefined
  import('./miniatures').then(({mountIcon})=>{
   if(current)dispose=mountIcon(el,kind)
  }).catch(()=>{/* Keep the static icon or plain heading. */})
  return ()=>{current=false;dispose?.()}
 },[kind,reduced])
 return <span className="miniature" aria-hidden="true">
  {!reduced&&<canvas width="210" height="210" ref={ref}/>}
  {children}
 </span>
}
export function Header({title,sub,children,model}:{title:string,sub?:string,children?:ReactNode,model?:Model}){
 return <header className="line wrap"><div className="header-title">{model&&<Miniature kind={model}/>}<div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div></div>{children}</header>
}
export function Empty({text}:{text:string}){return <div className="empty"><div className="papers" aria-hidden/><h3>{text}</h3></div>}
