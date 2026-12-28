// Standalone interaction preview from the same 3D source and fallback as the app.
const {buildSync}=require('esbuild')
const fs=require('node:fs')
process.chdir(require('node:path').resolve(__dirname,'..'))
const scene=buildSync({entryPoints:['src/terminalScene.ts'],bundle:true,format:'iife',globalName:'scene',write:false,minify:true})
const poster=fs.readFileSync('src/art/terminal.webp').toString('base64')
const page=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Relay · 3D preview</title>
<style>
*{box-sizing:border-box}
body{background:#f6f1e7;color:#172d25;display:grid;min-height:100svh;place-content:center;justify-items:center;font:16px/1.5 Consolas,monospace;margin:0;text-align:center}
h1{font-size:clamp(30px,6vmin,46px);letter-spacing:-.06em;margin:0}
h1 span{color:#ec542b}
main{position:relative;width:min(92vw,78vh,750px);aspect-ratio:110/91;isolation:isolate}
main:before,main:after{content:"";position:absolute;z-index:-1}
main:after{inset:84% 17% 2%;background:radial-gradient(ellipse,#60330244,transparent 68%);filter:blur(5px)}
main:before{inset:0;background:radial-gradient(#baa88a 1px,transparent 1.35px) center/19px 19px;mask-image:radial-gradient(ellipse,#0009 32%,transparent 73%)}
canvas,img{position:absolute;inset:0;width:100%;height:100%}
canvas{cursor:grab;touch-action:pan-y pinch-zoom}
canvas:active{cursor:grabbing}
img{pointer-events:none}
p{padding-inline:16px;color:#605f53;font-size:14px;margin-block:6px 18px}
button{font:inherit;color:#fff;background:#14543f;padding:8px 22px;border:0;border-radius:18px;box-shadow:0 3px #092f26;cursor:pointer}
</style>
<h1><span>///</span> Relay</h1>
<main><canvas aria-hidden="true"></canvas><img alt="A smiling orange support terminal with a headset" src="data:image/webp;base64,${poster}"></main>
<p>3D character preview</p><button hidden>Play animation</button>
<script>${scene.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>
<script>
const canvas=document.querySelector('canvas'),poster=document.querySelector('img'),button=document.querySelector('button'),text=document.querySelector('p')
let stop
function toggle(){
 if(stop){
   stop();stop=null;poster.hidden=false;text.textContent='Animation paused';button.textContent='Play animation'
 }else{
   stop=scene.mount(canvas,false,()=>{
    poster.hidden=true;button.hidden=false;button.textContent='Pause animation';text.textContent='Drag to turn · Tap for a wink'
   })
   if(!stop)button.hidden=true
 }
}
button.onclick=toggle
if(matchMedia('(prefers-reduced-motion: reduce)').matches)button.hidden=false
else toggle()
</script></html>`
fs.mkdirSync('../screens',{recursive:true})
fs.writeFileSync('../screens/Relay-3D.html',page)
