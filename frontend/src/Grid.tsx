import {useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,ArrowUpDown,Search} from 'lucide-react'
import {Btn,type Row} from './ui'

type Column={key:string,title:string,render?:(row:Row)=>ReactNode}
type Props={name:string,rows:Row[],columns:Column[],empty?:string,initial?:string,desc?:boolean,children?:ReactNode}
export function Grid({name,rows,columns,initial,desc=false,empty,children}:Props){
 const [query,search]=useState(''),[sort,order]=useState(initial||columns[0].key)
 const [reverse,flip]=useState(desc),[page,jump]=useState(0),[size,resize]=useState(10)
 const term=query.trim().toLowerCase()
 const results=rows.filter(r=>!term||[...columns.map(c=>r[c.key]),r.search].some(v=>String(v??'').toLowerCase().includes(term)))
 results.sort((a,b)=>{
  const x=a[sort]??'',y=b[sort]??''
  const diff=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true,sensitivity:'base'})
  return reverse?-diff:diff
 })
 const total=Math.max(1,Math.ceil(results.length/size)),current=Math.min(page,total-1)
 return <section aria-label={name} className="records">
 <div className="actions gridtools"><label className="gridsearch"><Search size={16}/><input aria-label={'Search '+name} type="search" placeholder={'Search '+name+'…'} value={query} onChange={e=>{search(e.target.value);jump(0)}}/></label>{children}</div>
 <div className="scrolltable" tabIndex={0}><table aria-label={name}><thead><tr>{columns.map(c=><th scope="col" key={c.key} aria-sort={c.key===sort?(reverse?'descending':'ascending'):'none'}>
 <button type="button" title={'Sort by '+c.title} onClick={()=>{order(c.key);flip(c.key===sort?!reverse:false);jump(0)}}>{c.title}{c.key===sort?(reverse?' ↓':' ↑'):<ArrowUpDown size={13}/>}</button></th>)}</tr></thead>
 <tbody>{results.slice(current*size,current*size+size).map(r=><tr id={r.anchor} key={r.id}>{columns.map(c=><td key={c.key}>{c.render?c.render(r):r[c.key]??'—'}</td>)}</tr>)}</tbody></table></div>
 {!results.length&&<p className="no-rows" role="status">{term?'No matches. Try another search.':empty||'No records yet.'}</p>}
 <footer className="line wrap"><small aria-live="polite">{results.length} results · Page {current+1} of {total}</small><div className="actions">
 <select aria-label="Rows per page" value={size} onChange={e=>{resize(+e.target.value);jump(0)}}>{[10,25,50].map(n=><option value={n} key={n}>{n} rows</option>)}</select>
 <Btn icon={ChevronLeft} label="Previous page" disabled={!current} onClick={()=>jump(current-1)}/><Btn icon={ChevronRight} label="Next page" disabled={current+1>=total} onClick={()=>jump(current+1)}/></div></footer>
 </section>
}
