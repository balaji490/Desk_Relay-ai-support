const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.BASE_URL
assert.equal(process.env.QA_LOCAL,'1')
;(async()=>{
 const browser=await chromium.launchPersistentContext('',{channel:process.env.CHANNEL,permissions:['notifications']})
 try{
  const background=browser
  const app=await background.newPage()
  await app.goto(base+'/login')
  await app.evaluate(async()=>{await navigator.serviceWorker.register('/relay-worker.js');await navigator.serviceWorker.ready})
  const sw=background.serviceWorkers()[0]
  await sw.evaluate(()=>{const show=self.registration.showNotification.bind(self.registration);self.registration.showNotification=async(...args)=>{try{await show(...args);self.status='ok';self.displayed=(await self.registration.getNotifications()).map(n=>[n.title,n.tag,n.data.path])}catch(e){self.status=e.message;throw e}};self.addEventListener('push',e=>{self.didReceive=e.data?.text()});self.addEventListener('unhandledrejection',e=>{self.failure=e.reason.message})})
  const observer=await background.newPage()
  const cdp=await background.newCDPSession(observer)
  let registration
  cdp.on('ServiceWorker.workerRegistrationUpdated',e=>{
   registration=e.registrations.find(x=>x.scopeURL===base+'/')||registration
  })
  await cdp.send('ServiceWorker.enable')
  await app.close()
  for(let i=0;i<30&&!registration;i++)await observer.waitForTimeout(100)
  assert(registration)
  await cdp.send('ServiceWorker.deliverPushMessage',{origin:base,registrationId:registration.registrationId,data:JSON.stringify({type:'calendar',tag:'qa',path:'/calendar#event1'})})
  await sw.evaluate(async()=>{for(let i=0;i<80;i++){if(self.displayed?.length)break;await new Promise(resolve=>setTimeout(resolve,25))}})
  const worker=background.serviceWorkers()[0]
  const notifications=await worker.evaluate(()=>self.displayed)
  console.log('received',await worker.evaluate(()=>[self.didReceive,self.failure,self.status]),'permission',await worker.evaluate(()=>Notification.permission))
  assert.equal(await worker.evaluate(()=>self.status),'ok')
  assert.deepEqual(notifications,[['Relay','qa','/calendar#event1']])
  console.log("Background push verified")
  await background.close()
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
