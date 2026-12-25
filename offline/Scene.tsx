const shape="M58 0H228Q286 0 286 57V144Q286 201 228 201H100L53 235Q40 244 40 226V198Q0 189 0 143V58Q0 0 58 0"
const palettes=[['#4b8062','#286047','#123626','#0f2c20'],['#fffef8','#fff9e9','#ddceb6','#bdac8d'],['#ff8663','#ef5033','#cb331e','#a7331e'],['#ffda74','#f9b93a','#df8d13','#b16a0b']]
function Bubble({n}:{n:number}){
 const palette=palettes[n]
 return <svg viewBox="-42 -40 380 365" className={'clay clay'+n} aria-hidden>
 <defs>
 <linearGradient id={'tone'+n} x2=".5" y2="1"><stop stopColor={palette[0]}/><stop offset=".4" stopColor={palette[1]}/><stop offset="1" stopColor={palette[2]}/></linearGradient>
 <filter id={'bevel'+n} x="-40%" y="-40%" width="190%" height="190%" colorInterpolationFilters="sRGB">
 <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="blur"/>
 <feOffset in="blur" dx="3" dy="7" result="offset"/>
 <feComposite in="SourceAlpha" in2="offset" operator="out" result="lit"/>
 <feFlood floodColor="#fff6d9" floodOpacity=".63"/><feComposite in2="lit" operator="in" result="shine"/>
 <feOffset in="blur" dx="-5" dy="-8" result="dark"/>
 <feComposite in="SourceAlpha" in2="dark" operator="out" result="edge"/>
 <feFlood floodColor="#481808" floodOpacity=".32"/><feComposite in2="edge" operator="in" result="shade"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="shine"/></feMerge></filter>
 </defs>
 <g style={{filter:'drop-shadow(4px 18px 13px #39180d38)'}}>
 {Array.from({length:17},(_,i)=><path key={i} d={shape} transform={'translate('+((16-i)*(n===0||n===3?-0.75:0.72))+' '+(16-i)*.95+')'} fill={palette[3]}/>)}
 <path d={shape} fill={'url(#tone'+n+')'} filter={'url(#bevel'+n+')'}/>
 {n===2?<g fill="#281911" style={{filter:'drop-shadow(1px 2px 1px #ffaf8955)'}}><ellipse cx="104" cy="79" rx="12" ry="23"/><ellipse cx="185" cy="79" rx="12" ry="23"/><path d="M97 124C116 164 178 164 196 124" stroke="#281911" strokeWidth="14" fill="none" strokeLinecap="round"/></g>:n===3?<g fill="#482715">{[77,143,209].map(x=><circle cx={x} cy="102" r="21" key={x}/>)}</g>:<g fill={n===0?'#f8efd9':'#bfb19c'}><rect x="44" y="54" width="195" height="18" rx="9"/><rect x="44" y="92" width="140" height="18" rx="9"/><rect x="44" y="130" width="178" height="18" rx="9"/></g>}
 </g></svg>
}
export default function Paper(){
 return <div className="claybox">{[0,1,2,3].map(n=><Bubble key={n} n={n}/>)}</div>
}
