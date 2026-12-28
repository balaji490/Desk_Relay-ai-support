import {useState} from 'react'
import {Link} from 'react-router-dom'
import {Download,ArrowUpRight} from 'lucide-react'
import {BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts'
import {Grid} from './Grid'
import {Btn,Header,Miniature,useApp,type Row} from './ui'

function localDay(d:Date){
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
const day=(n:number)=>localDay(new Date(n*1000))
const ratio=(n:number,d:number)=>d?Math.round(n*100/d)+'%':'—'
const avg=(numbers:number[])=>numbers.length?Math.round(numbers.reduce((a,b)=>a+b,0)/numbers.length):null
function duration(n:number|null){
 if(n===null)return '—'
 return n<60?n+'s':n<3600?Math.round(n/60)+'m':(n/3600).toFixed(1)+'h'
}
function download(rows:(string|number)[][]){
 const encode=(v:string|number)=>{
  const value=String(v)
  return '"'+(/^\s*[=+\-@]/.test(value)?"'":"")+value.replaceAll('"','""')+'"'
 }
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(encode).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download='relay-report.csv';a.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),5000)
}
export function Report({overview=false}:{overview?:boolean}){
 const {data}=useApp()
 const today=new Date(),first=new Date()
 first.setDate(today.getDate()-(overview?6:29))
 const [from,start]=useState(localDay(first)),[to,end]=useState(localDay(today))
 const inRange=(r:Row)=>day(r.created)>=from&&day(r.created)<=to
 const tickets:Row[]=data.tickets.filter(inRange),scores:Row[]=data.scores.filter(inRange)
 const activity:Row[]=data.activity.filter(inRange)
 const cases=activity.filter(r=>r.outcome&&r.outcome!=='clarifying')
 const resolved=cases.filter(r=>r.outcome==='resolved').length
 const rated=scores.filter(r=>r.score===1).length
 const response=avg(tickets.filter(t=>t.first_reply).map(t=>t.first_reply-t.created))
 const open=(overview?data.tickets:tickets).filter((t:Row)=>t.status==='Open').length
 const metrics=[['Open tickets',String(open)],['AI resolution',ratio(resolved,cases.length)],['First response',duration(response)],['Positive ratings',ratio(rated,scores.length)]]
 const priced=activity.filter(a=>a.cost!=null)
 const cost=priced.length?'$'+priced.reduce((sum,a)=>sum+a.cost,0).toFixed(5):'—'
 const agents=data.people.filter((u:Row)=>u.role!=='customer').map((u:Row)=>{
  const assigned=tickets.filter(t=>t.agent===u.id)
  const replies=data.messages.filter((m:Row)=>m.author===u.id&&!m.internal&&inRange(m))
  const ratings=scores.filter(s=>s.ticket&&s.author===u.id)
  return {id:u.id,name:u.name,assigned:assigned.length,closed:assigned.filter(t=>t.status==='Resolved').length,replies:replies.length,
    positive:ratings.length?Math.round(100*ratings.filter(s=>s.score===1).length/ratings.length):null}
 })
 const volume=new Map<string,number>()
 const cursor=new Date(from+'T12:00:00')
 const grouped=Date.parse(to)-Date.parse(from)>62*86400000
 if(grouped)cursor.setDate(1)
 for(let i=0;i<1200&&Number.isFinite(+cursor)&&localDay(cursor)<=to;i++){
  volume.set(localDay(cursor).slice(0,grouped?7:10),0)
  if(grouped)cursor.setMonth(cursor.getMonth()+1)
  else cursor.setDate(cursor.getDate()+1)
 }
 tickets.forEach(t=>{const k=day(t.created).slice(0,grouped?7:10);volume.set(k,(volume.get(k)||0)+1)})
 const chart=[...volume].sort().map(([date,count])=>({date,count}))
 const valid=from&&to&&from<=to
 function exportReport(){
  download([['From',from,'To',to],...metrics,['Confirmed AI resolutions',resolved,'Questions',cases.length],['Estimated generation cost',cost,'Priced calls',priced.length],[],
   ['Agent','Current assignments','Resolved','Public replies','Positive %'],...agents.map((a:Row)=>[a.name,a.assigned,a.closed,a.replies,a.positive??'']),[],
   ['Period','Tickets'],...chart.map(d=>[d.date,d.count])])
 }
 const gaps=data.gaps.filter((g:Row)=>!data.articles.some((a:Row)=>a.id===g.article&&a.published)).length
 return <div className="stack report">
 <Header model="chart" title={overview?'Overview':'Analytics'} sub={overview?data.company.company+' · Last 7 days and current queue':'Activity by date in your local time'}>
 {overview?<Link className="btn outline" to="/analytics" title="Full report">Full report <ArrowUpRight size={16}/></Link>:<Btn disabled={!valid} className="primary" icon={Download} onClick={exportReport}>Export CSV</Btn>}</Header>
 {!overview&&<div className="actions"><label>From<input type="date" value={from} max={to} onChange={e=>start(e.target.value)}/></label><label>Through<input type="date" min={from} value={to} onChange={e=>end(e.target.value)}/></label></div>}
 {!valid?<p role="alert">Choose a valid date range.</p>:<>
 <div className="metrics">{metrics.map(([label,value],i)=><section className="panel" key={label}><small>{label}</small><div className="metric-value"><h2>{value}</h2><Miniature kind={(['ticket','chip','clock','star'] as const)[i]}/></div></section>)}</div>
 <div className="report-pair"><section className="panel stack"><h3>Ticket volume</h3>
 {tickets.length?<ResponsiveContainer width="100%" height={220}><BarChart data={chart}><CartesianGrid vertical={false} stroke="#e1dbcf"/><XAxis dataKey="date" tickFormatter={s=>String(s).slice(5)} minTickGap={24} tick={{fontSize:12}}/><YAxis allowDecimals={false} width={30}/><Tooltip/><Bar name="Tickets" dataKey="count" fill="#1f4d3a" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>:<p>No tickets opened in this period.</p>}</section>
 <section className="panel stack"><h3>{overview?'Needs attention':'AI usage'}</h3>
 {overview?<><Link className="line" to="/gaps">Open knowledge gaps <b>{gaps}</b></Link><Link className="line" to="/inbox?queue=unassigned">Unassigned tickets <b>{data.tickets.filter((t:Row)=>!t.agent&&t.status!=='Resolved').length}</b></Link><Link className="line" to="/inbox?queue=approval">Awaiting approval <b>{data.tickets.filter((t:Row)=>t.approval==='Pending').length}</b></Link></>:<>
 <div>Estimated cost (USD)<h2>{cost}</h2></div><p>{priced.length} priced calls · {activity.reduce((sum,r)=>sum+(r.tokens||0),0).toLocaleString()} reported tokens</p><small>Includes calls with a saved generation rate and reported usage. Embeddings excluded.</small></>}
 </section></div>
 <small>{resolved} of {cases.length} questions confirmed helpful. Clarifications and legacy chats excluded. First response averages replied tickets opened in the period. Ratings cover {scores.length} rated messages sent in the period.</small>
 {!overview&&<><h2>Agent performance</h2><p>Assignments use current ownership of tickets opened in the period. Replies and ratings use message dates.</p>
 <Grid name="agents" rows={agents} columns={[{key:'name',title:'Agent'},{key:'assigned',title:'Assigned'},{key:'closed',title:'Resolved'},{key:'replies',title:'Public replies'},{key:'positive',title:'Positive ratings',render:a=>a.positive==null?'—':a.positive+'%'}]}/></>}
 </>}
 </div>
}
