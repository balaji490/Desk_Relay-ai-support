const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const base=process.env.BASE_URL
assert.equal(process.env.QA_LOCAL,'1')
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const report={screens:[],issues:[],manual:[],keyboard:[]}
const evidence='../docs/qa/accessibility.json'
;(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL,args:['--disable-webgl']})
 try{
  for(const [role,paths] of Object.entries({
   public:['/','/login','/signup','/forgot','/reset','/verify','/invite','/widget','/error','/missing'],
   customer:['/chat','/new','/tickets','/tickets/1','/calendar','/profile','/knowledge','/knowledge/1','/analytics'],
   agent:['/inbox','/tickets/4','/policies'],
   admin:['/overview','/analytics','/team','/gaps','/audit','/company','/settings','/embed','/policies']
  })){
   const p=await browser.newPage({reducedMotion:'reduce'})
   p.setDefaultTimeout(10000)
   if(role!=='public'){
    await p.goto(base+'/login')
    await require('./sign-in.cjs')(p,role)
    await p.locator('nav').waitFor()
   }
   async function audit(path,width){
    await p.setViewportSize({width,height:860})
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)).map(a=>a.finished))})
    await p.waitForTimeout(200)
    const screen=role+' '+path+' '+width
    const results=await p.evaluate(async()=>{
     const a=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
     const simplify=arr=>arr.map(v=>({rule:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,why:n.failureSummary?.slice(0,190)}))}))
     return {issues:simplify(a.violations),manual:simplify(a.incomplete)}
    })
    report.screens.push(screen)
    for(const key of ['issues','manual'])for(const issue of results[key])report[key].push({screen,...issue})
    fs.writeFileSync(evidence,JSON.stringify(report,null,2))
   }
   for(const path of paths){
    await p.goto(base+path)
    await p.locator('h1:visible,h2:visible').first().waitFor()
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
    await audit(path,1440)
    if(path==='/login')assert.equal(await p.locator('script[src*="accounts.google.com"]').count(),0)
    if(path==='/chat'){
     await p.keyboard.press('Control+k')
     await p.locator('dialog input:focus').waitFor()
     await p.keyboard.type('calendar')
     await p.keyboard.press('Tab')
     await p.keyboard.press('Enter')
     await p.waitForURL(base+'/calendar')
     report.keyboard.push('Search and navigate to calendar')
     await p.goto(base+path)
     await p.locator('h1').waitFor()
     await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
    }
    await audit(path,360)
    if(path==='/inbox'){
     await p.keyboard.press('Tab')
     await p.getByRole('button',{name:'Menu'}).focus()
     await p.keyboard.press('Enter')
     await p.locator('aside.expanded').waitFor()
     await p.keyboard.press('Escape')
     await p.locator('aside.expanded').waitFor({state:'hidden'})
     report.keyboard.push('Mobile navigation open and close')
    }
   }
   if(role==='admin'){
    await p.setViewportSize({width:1440,height:900})
    await p.getByRole('button',{name:'Add policy'}).focus()
    await p.keyboard.press('Enter')
    await p.getByLabel('Policy title').waitFor()
    await audit('Add policy dialog',1440)
    for(let i=0;i<7;i++){
     await p.keyboard.press('Tab')
     assert(await p.evaluate(()=>document.activeElement===document.body||!!document.activeElement.closest('dialog')))
    }
    await p.keyboard.press('Escape')
    await p.locator('dialog').waitFor({state:'hidden'})
    assert.equal(await p.locator(':focus').innerText(),'Add policy')
    report.keyboard.push('Policy dialog focus containment and return')
   }
   await p.close()
  }

  fs.writeFileSync(evidence,JSON.stringify(report,null,2))
  console.log(report.screens.length,'axe scans',report.issues.length,'violations',report.manual.length,'manual checks')
  assert.equal(report.issues.length,0)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
