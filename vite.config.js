import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'
import {resolve} from 'node:path'
const offline=process.env.RELAY_OFFLINE==='1'
export default defineConfig({plugins:[react()],resolve:{alias:{'relay-query':resolve(offline?'offline/query.ts':'integrations/query.js'),'relay-scene':resolve(offline?'offline/Scene.tsx':'integrations/Scene.jsx')}},server:{proxy:{"/api":{target:"http://127.0.0.1:8000",ws:true}}}})
