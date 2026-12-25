const {chromium}=require('playwright')
const assert=require("node:assert/strict")
;(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined})
 try{
 const page=await browser.newPage()
 const errors=[]
 page.on("pageerror",e=>errors.push(e.message))
 await page.goto(process.env.BASE_URL||"http://127.0.0.1:8193")
 await page.getByText('Relay',{exact:true}).first().waitFor({timeout:8000})
 await page.goto(new URL('/login',page.url()).href)
 page.setDefaultTimeout(12000)
 await page.getByRole("button",{name:"customer",exact:true}).click()
 await page.getByRole("heading",{name:'Chat with Relay'}).waitFor()
 assert.deepEqual(errors,[])
 console.log("Playwright passed")
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

