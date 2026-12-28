const ts=require('typescript'),fs=require('fs'),path=require('path')
process.chdir(path.resolve(__dirname,'../..'))
let report='# Relay QA inventory\n\nSource declarations, including shared and conditional controls. Repeated controls are listed once per declaration. See TEST_REPORT.md for results.\n\n'
const read=file=>fs.readFileSync(file,'utf8')
const ui=read('frontend/src/main.tsx')
report+='## Pages\n\nPublic and account routes include /, /login, /signup, /forgot, /verify, /reset, /invite, /widget, /error and the unmatched path. Detail routes include /tickets/:id and /knowledge/:id.\n\n'
for(const [,slug,title,icon] of ui.split('const pages:')[1].split('\n')[0].matchAll(/\['(\w+)','([^']+)',(\w+)\]/g))report+='- /'+slug+' · '+title+' · '+icon+'\n'
report+='\n## Server routes\n\n'
for(const file of ['api','tickets']){
 const src=read('backend/'+file+'.py')
 for(const [,method,route] of src.matchAll(/@(?:app|router)\.(get|post|websocket)\("([^"]+)"/g))report+='- '+method.toUpperCase()+' '+route+'\n'
}
report+='- GET /assets/*\n\n### POST actions\n\n'
const actions=new Set()
for(const file of ['api','auth','knowledge','tickets','agenda','workspace']){
 for(const [,list] of read('backend/'+file+'.py').matchAll(/(?:action|guest=action)\s*(?:==|in)\s*(\([^)]+\)|["']\w+["'])/g))for(const [,a] of list.matchAll(/["'](\w+)["']/g))actions.add(a)
}
report+=[...actions].sort().map(a=>'- /api/'+a).join('\n')+'\n'
for(const name of fs.readdirSync('frontend/src').filter(f=>f.endsWith('.tsx'))){
 const source=read('frontend/src/'+name),file=ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true)
 const icons=source.match(/import\s*{([^}\n]+)}\s*from 'lucide-react'/)?.[1]
 report+='\n## '+name+'\n\n'
 if(icons)report+='Icons include '+icons.replaceAll(',',', ')+'.\n\n'
 function walk(n){
  if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){
   const tag=n.tagName.getText(file),attrs=Object.fromEntries(n.attributes.properties.filter(p=>p.name).map(p=>[p.name.getText(file),p.initializer?.getText(file)]))
   if(/^(Btn|button|a|Link|NavLink|form|input|textarea|select|summary|Modal|Grid|Attach|Password|dialog|canvas|details|Header|Brand|Google)$/.test(tag)){
    const children=n.parent.children?.map(c=>c.getText(file)).join(' ').replace(/<[^>]+>/g,' ').trim()
    let label=attrs.label||attrs['aria-label']||attrs.title||attrs.name||attrs.placeholder||children||attrs.to||attrs.href||tag
    report+='- L'+(file.getLineAndCharacterOfPosition(n.getStart()).line+1)+' · '+tag+' · '+(''+label).replace(/\s+/g,' ').replace(/[<>]/g,'').slice(0,100)+(attrs.icon?' · '+attrs.icon:'')+'\n'
   }
  }
  ts.forEachChild(n,walk)
 }
 walk(file)
}
fs.mkdirSync('docs/qa',{recursive:true})
fs.writeFileSync('docs/qa/INVENTORY.md',report)
console.log(actions.size+' API actions, '+(report.split('\n- L').length-1)+' control lines incl. shared declarations')
