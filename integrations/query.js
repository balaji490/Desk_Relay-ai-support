import {QueryClient,useQuery} from '@tanstack/react-query'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/instrument-sans'
export const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
export function useData(path,load){
 return useQuery({queryKey:[path],queryFn:()=>load(path),enabled:!!path,refetchInterval:path.startsWith('state')?30000:false},client)
}
