const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {parseEnv}=require('node:util')

module.exports=async function signIn(page,role){
 const email=page.locator('input[name=email]')
 await email.waitFor()
 assert.equal(await page.getByText(/local demo · sign in as/i).count(),0)
 assert.equal(await page.getByRole('button',{name:/^(customer|agent|admin)$/i}).count(),0)
 const origin=new URL(page.url()).origin
 assert.match(origin,/^http:\/\/(?:127\.0\.0\.1:\d+|localhost:18417)$/)
 let password='Relay-local-42'
 if(origin==='http://localhost:18417'){
  const config=parseEnv(readFileSync(resolve(__dirname,'../../.env'),'utf8'))
  password=(role==='admin'&&config.RELAY_DEMO_ADMIN_PASSWORD)||config.RELAY_DEMO_PASSWORD
 }
 assert(password,'Missing local password')
 await email.fill(role+'@relay.test')
 await page.locator('input[name=password]').fill(password)
 await page.getByRole('button',{name:'Log in',exact:true}).click()
}
