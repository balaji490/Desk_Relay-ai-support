const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const origin='http://localhost:18417'
async function enterCode(page,email){
  const input=page.locator('input[name=code]')
  await input.waitFor()
  await page.locator('.code-entry canvas[data-live]').waitFor()
  assert.equal((await page.request.get(origin+'/api/state')).status(),401)
  const mail='http://localhost:8025/api/v1'
  const {messages}=await (await page.request.get(mail+'/messages')).json()
  const message=messages.find(m=>m.To[0].Address===email&&m.Subject.includes('Sign-in code'))
  assert(message)
  const {Text}=await (await page.request.get(mail+'/message/'+message.ID)).json()
  if(email==='admin@relay.test'){
   await page.waitForTimeout(900)
   await page.screenshot({path:'../docs/qa/signin-code.png'})
  }
  const code=Text.match(/code is (\d{6})/)[1]
  if(email==='agent@relay.test'){
   await page.setViewportSize({width:360,height:800})
   await page.waitForTimeout(400)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await page.screenshot({path:'../docs/qa/signin-code-mobile.png'})
   await input.fill(code==='000000'?'000001':'000000')
   await input.press('Enter')
   await page.getByText(/Incorrect code/).waitFor()
   assert.equal((await page.request.get(origin+'/api/state')).status(),401)
   await page.setViewportSize({width:1280,height:720})
  }
  await input.fill(code)
  await page.getByRole('button',{name:'Verify and sign in'}).click()
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text())})
  const me=await (await page.request.get(origin+'/api/me')).json()
  assert(me.demo&&me.local&&!me.google&&me.version===5)
  const light=page.waitForResponse(r=>r.url().endsWith('.hdr'))
  await page.goto(origin)
  await page.locator('.terminal canvas[data-live]').waitFor()
  assert.equal((await light).status(),200)
  const tiles=page.locator('footer canvas[data-live]')
  await tiles.nth(2).waitFor()
  assert.equal(await tiles.count(),3)
  const pixels=()=>tiles.first().evaluate(c=>c.toDataURL())
  const start=await pixels()
  await page.locator('footer a').first().focus()
  await page.waitForTimeout(680)
  assert.notEqual(await pixels(),start)
  await page.mouse.move(10,10)
  await page.locator('header a').first().focus()
  await page.evaluate(()=>window.scrollTo(0,0))
  await page.waitForTimeout(850)
  await page.screenshot({path:'../docs/qa/3d-home.png',fullPage:true})
  await page.locator('html.lenis').waitFor()
  await page.mouse.wheel(0,180)
  await page.waitForTimeout(800)
  assert(await page.evaluate(()=>document.documentElement.scrollHeight===innerHeight||scrollY>0))
  await page.goto(origin+'/login')
  for(const [role,path] of [['customer','chat'],['agent','inbox'],['admin','overview']]){
   await require('./sign-in.cjs')(page,role)
   await enterCode(page,role+'@relay.test')
   await page.waitForURL(origin+'/'+path)
   await page.locator('nav').waitFor()
   if(role==='admin'){
    const cards=page.locator('.metrics canvas[data-live]')
    await cards.nth(3).waitFor()
    await page.locator('html.lenis').waitFor()
    await page.waitForTimeout(1300)
    await page.screenshot({path:'../docs/qa/3d-overview.png'})
    const before=await cards.nth(2).evaluate(el=>el.toDataURL())
    await cards.nth(2).hover()
    await page.waitForTimeout(620)
    assert.notEqual(await cards.nth(2).evaluate(el=>el.toDataURL()),before)
    for(const section of ['team','audit','settings','company','embed','gaps']){
     await page.goto(origin+'/'+section)
     await page.locator('.header-title canvas[data-live]').waitFor()
    }
   }
   if(role==='customer'){
    for(const section of ['tickets','calendar','knowledge','analytics','profile']){
     await page.goto(origin+'/'+section)
     await page.locator(section==='profile'?'canvas.ribbon[data-live]':'.header-title canvas[data-live]').waitFor()
     if(section==='profile'){
      await page.locator('.profile-banner').hover({position:{x:110,y:50}})
      await page.waitForTimeout(480)
      await page.screenshot({path:'../docs/qa/3d-profile.png'})
     }
     await page.setViewportSize({width:360,height:800})
     await page.waitForTimeout(300)
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     if(section==='knowledge')await page.screenshot({path:'../docs/qa/3d-guides.png'})
     await page.setViewportSize({width:1280,height:720})
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.reload()
    await page.locator('svg.ribbon').waitFor()
    assert.equal(await page.locator('canvas.ribbon').count(),0)
    await page.emulateMedia({reducedMotion:'no-preference'})
   }
   await page.locator('aside .identity button').click()
   await page.getByRole('button',{name:'This device'}).click()
   await page.waitForURL(origin+'/login')
  }
  await page.goto(origin+'/signup')
  const email='signup-'+Date.now()+'@example.test'
  const password=require('node:crypto').randomUUID()
  await page.locator('input[name=name]').fill('Local Signup QA')
  for(const action of ['Sign up','Log in']){
   await page.locator('input[name=email]').fill(email)
   await page.locator('input[name=password]').fill(password)
   await page.getByRole('button',{name:action,exact:true}).click()
   await enterCode(page,email)
   await page.waitForURL(origin+'/chat')
   await page.locator('.shortcuts canvas[data-live]').nth(3).waitFor()
   if(action==='Sign up'){
    await page.waitForTimeout(1200)
    await page.screenshot({path:'../docs/qa/3d-chat.png'})
   }
   await page.locator('aside .identity button').click()
   await page.getByRole('button',{name:'This device'}).click()
   await page.waitForURL(origin+'/login')
  }
  await page.getByRole('link',{name:'Forgot password?'}).click()
  await page.locator('input[name=email]').fill(email)
  await page.getByRole('button',{name:'Send reset link'}).click()
  await page.getByRole('link',{name:'Open local inbox'}).waitFor()
  const mail='http://localhost:8025/api/v1'
  const {messages}=await (await page.request.get(mail+'/messages')).json()
  const reset=messages.find(m=>m.To[0].Address===email&&m.Subject.includes('Reset'))
  assert(reset)
  const {Text}=await (await page.request.get(mail+'/message/'+reset.ID)).json()
  const link=Text.match(/http:\/\/localhost:18417\/reset#[\w-]+/)[0]
  await page.goto(link)
  await page.locator('input[name=password]').fill(require('node:crypto').randomUUID())
  await page.getByRole('button',{name:'Save password'}).click()
  await page.waitForURL(origin+'/chat')
  await page.locator('aside .identity button').click()
  await page.getByRole('button',{name:'This device'}).click()
  await page.waitForURL(origin+'/login')
  assert.deepEqual(errors,[])
  fs.writeFileSync('../docs/qa/compose-browser.json',JSON.stringify({status:'PASS',canvas:true,lenis:true,roles:3,emailCode:true,errors}))
  console.log('Docker Chrome smoke passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
