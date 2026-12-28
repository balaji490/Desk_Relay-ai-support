const {chromium}=require('playwright')
const fs=require('node:fs')
process.chdir(require('node:path').resolve(__dirname,'..'))
;(async()=>{
 const {build}=require('esbuild')
 const bundle=await build({entryPoints:['src/terminalScene.ts'],bundle:true,format:'iife',globalName:'scene',write:false})
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined})
 try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  fs.mkdirSync('src/art',{recursive:true})
  for(const compact of [false,true]){
   await page.setViewportSize(compact?{width:680,height:570}:{width:1100,height:910})
   await page.setContent('<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>')
   await page.addScriptTag({content:bundle.outputFiles[0].text})
   await page.evaluate(async compact=>{
    const scene=window.scene
    const canvas=document.querySelector('canvas')
    await new Promise((resolve,reject)=>{
     setTimeout(()=>reject(Error("Render timeout")),15000)
     let done=false
     if(!scene.mount(canvas,compact,()=>{
      if(done)return
      done=true
      window.poster=canvas.toDataURL('image/webp',.94)
      resolve()
     }))reject(Error('Need WebGL2 to render the poster'))
    })
   },compact)
   const data=await page.evaluate(()=>window.poster)
   fs.writeFileSync('src/art/terminal'+(compact?'-small':'')+'.webp',Buffer.from(data.split(',')[1],'base64'))
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
