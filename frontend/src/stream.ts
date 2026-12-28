import type {Row} from './ui'
export async function streamChat(data:Row,csrf:string,onText:(part:string)=>void){
 const response=await fetch('/api/chat-stream',{method:'POST',headers:{'Content-Type':'application/json','X-Relay':'1','X-CSRF':csrf},body:JSON.stringify(data)})
 if(response.status===401)location.replace('/login?expired=1')
 if(!response.ok||!response.body){
  const error=await response.json().catch(()=>({}))
  throw Error(error.detail||'Couldn’t reach Relay. Restart the server and try again.')
 }
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 let text=''
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  text+=value
  const records=text.split('\n')
  text=records.pop()||''
  for(const line of records){
   if(!line)continue
   const item=JSON.parse(line)
   if(item.error)throw Error(item.error)
   if(item.delta)onText(item.delta)
   if(item.result)return item.result
  }
 }
 throw Error('The connection ended early. Refresh to check whether your answer was saved.')
}
