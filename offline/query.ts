import {useCallback,useEffect,useState} from 'react'
export function useData(path:string,load:(path:string)=>Promise<any>){
 const [data,set]=useState<any>(),[error,fail]=useState<Error>()
 const refetch=useCallback(async()=>{
 if(!path)return
 try{const result=await load(path);set(result);fail(undefined);return result}
 catch(e){fail(e as Error)}
 },[path,load])
 useEffect(()=>{void refetch();if(path.startsWith('state')){const timer=setInterval(refetch,30000);return ()=>clearInterval(timer)}},[refetch,path])
 return {data,error,refetch}
}
