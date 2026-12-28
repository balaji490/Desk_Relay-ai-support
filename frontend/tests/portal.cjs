// Run only through backend/benchmark_ui.py --portal, with its disposable database.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.env.BASE_URL
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const shot=async(p,name)=>{
 await p.locator('.toast').waitFor({state:'hidden'})
 await p.screenshot({path:'../screens/'+name+'.png',animations:'disabled'})
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
}
;(async()=>{
 assert.equal(process.env.RELAY_FIXTURES,'1')
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/)
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined})
 const errors=[]
 async function login(role){
  const p=await browser.newPage({viewport:{width:1366,height:860}})
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url+'/login')
  await require('./sign-in.cjs')(p,role)
  await p.waitForURL(url+(role==='admin'?'/overview':'/chat'))
  await p.locator('nav').waitFor()
  return p
 }
 try {
  const a=await login('admin'),c=await login('customer')
  assert.equal(await c.locator('nav a[href="/policies"]').count(),0)
  await a.locator('nav a[href="/policies"]').click()
  await button(a,'Add policy').click()
  const modal=a.getByRole('dialog')
  await modal.getByLabel('Policy title').fill('Parking policy')
  await modal.getByLabel('Policy text').fill('Staff can park on level 2. Collect a parking pass from reception.')
  await button(modal,'Add policy').click()
  await button(a,'Delete Parking policy').waitFor()
  await shot(a,'admin-policies')
  await c.getByLabel('Message',{exact:true}).fill('What is the parking policy?')
  await button(c,'Send').click()
  await c.getByText('Company policy · Parking policy').waitFor()
  await c.getByText(/Staff can park on level 2/).first().waitFor()
  await button(a,'Delete Parking policy').click()
  await button(modal,'Cancel').click()
  await button(a,'Delete Parking policy').click()
  await button(modal,'Delete policy').click()
  await button(a,'Delete Parking policy').waitFor({state:'hidden'})
  await a.locator('nav a[href="/calendar"]').click()
  const alert=c.getByRole('region',{name:'Reminder'})
  for(const kind of ['Announcement','Deadline','Party']){
   await button(a,'Notify customers').click()
   await modal.getByLabel('Notification type').selectOption(kind)
   const title={Announcement:'Office update',Deadline:'Submit travel receipts',Party:'Winter garden party'}[kind]
   await modal.getByLabel('Title',{exact:true}).fill(title)
   await modal.getByLabel('Message (optional)').fill('Meet us on the terrace.')
   if(kind!=='Announcement')await modal.locator('input[type=datetime-local]').fill(new Date(Date.now()+86400000).toISOString().slice(0,16))
   if(kind==='Party')await shot(a,'notify-customers')
   await button(modal,'Review notification').click()
   await button(modal,'Send notification').click()
   await alert.getByText(title,{exact:false}).waitFor({timeout:9000})
   if(kind==='Announcement'){
    await alert.getByText(title).click()
    await c.getByRole('dialog').getByText('Meet us on the terrace.').waitFor()
    await button(c,'Mark as read').click()
    await button(c,'Close').click()
   }else{
    if(kind==='Party')await c.setViewportSize({width:390,height:844})
    await alert.getByRole('link').click()
    await c.getByRole('heading',{name:title}).waitFor()
    assert.equal(await button(c,'Edit '+title).count(),0)
    if(kind==='Party'){
     await c.waitForFunction(()=>{
      const target=document.getElementById(location.hash.slice(1))
      if(!target?.innerText.includes('Winter garden party'))return false
      const top=target.getBoundingClientRect().top
      return top>=0&&top<innerHeight-90
     })
     await c.waitForTimeout(500)
     await shot(c,'customer-event')
    }
    await button(alert,'Dismiss').click()
   }
   await alert.waitFor({state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('Policies, confirmation and all three customer notification types passed.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
